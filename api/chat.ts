const MODEL_ID_REGEX = /^[a-zA-Z0-9._:/-]{2,80}$/;

interface VercelReq {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeMessages(raw: unknown): ChatMessageInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const trimmed = raw.slice(-16);
  const valid: ChatMessageInput[] = [];

  for (const item of trimmed) {
    if (!isPlainObject(item)) return null;
    const role = item.role;
    const content = item.content;
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') {
      return null;
    }
    const cleanContent = content.trim();
    if (!cleanContent || cleanContent.length > 4000) {
      return null;
    }
    valid.push({ role, content: cleanContent });
  }

  return valid;
}

function resolveSafeBaseUrl(): string {
  const defaultUrl = 'https://openrouter.ai/api/v1';
  const configured = process.env.OPENROUTER_BASE_URL?.trim();
  if (!configured) return defaultUrl;

  try {
    const parsed = new URL(configured);
    if (parsed.protocol !== 'https:') return defaultUrl;
    return configured.replace(/\/+$/, '').replace(/\/chat\/completions$/i, '');
  } catch {
    return defaultUrl;
  }
}

function extractMessageText(message: unknown): string {
  if (!isPlainObject(message)) return '';
  const content = message.content;

  if (typeof content === 'string' && content.trim()) {
    return content.trim();
  }

  if (Array.isArray(content)) {
    const joined = content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (isPlainObject(part) && typeof part.text === 'string') return part.text;
        return '';
      })
      .join('')
      .trim();
    if (joined) return joined;
  }

  if (typeof message.reasoning === 'string' && message.reasoning.trim()) {
    return message.reasoning.trim();
  }

  if (typeof message.reasoning_content === 'string' && message.reasoning_content.trim()) {
    return message.reasoning_content.trim();
  }

  return '';
}

function formatUpstreamError(status: number, upstreamMsg: string, model: string): string {
  const lower = upstreamMsg.toLowerCase();
  if (status === 401 || lower.includes('invalid') || lower.includes('auth') || lower.includes('user not found')) {
    return `Autentikasi OpenRouter gagal (${upstreamMsg}). Periksa nilai OPENROUTER_API_KEY di Environment Variables Vercel.`;
  }
  if (status === 402 || lower.includes('insufficient') || lower.includes('credit')) {
    return `Kredit OpenRouter tidak mencukupi untuk model "${model}" (${upstreamMsg}). Coba pilih varian gratis seperti meta/muse-ember-1.1:free atau periksa saldo OpenRouter kamu.`;
  }
  if (status === 404 || lower.includes('not a valid model') || lower.includes('no endpoints')) {
    return `Model "${model}" tidak ditemukan di OpenRouter (${upstreamMsg}). Coba gunakan meta/muse-ember, meta/muse-ember-1.1:free, atau meta/muse-ember-1.1.`;
  }
  if (status === 429 || lower.includes('rate limit')) {
    return `Batas permintaan OpenRouter tercapai sementara (${upstreamMsg}). Tunggu sebentar lalu coba kirim ulang.`;
  }
  return `Permintaan ke OpenRouter ("${model}") gagal: ${upstreamMsg}`;
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
    return;
  }

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_OPENROUTER_API_KEY') {
    res.status(503).json({
      code: 'MISSING_API_KEY',
      error:
        'OPENROUTER_API_KEY belum tersedia di server. Tambahkan OPENROUTER_API_KEY di Environment Variables Vercel lalu lakukan Redeploy.',
    });
    return;
  }

  let parsedBody: unknown = req.body;
  if (typeof parsedBody === 'string') {
    try {
      parsedBody = JSON.parse(parsedBody);
    } catch {
      res.status(400).json({ error: 'Format JSON permintaan tidak valid.' });
      return;
    }
  }

  if (!isPlainObject(parsedBody)) {
    res.status(400).json({ error: 'Format permintaan tidak valid.' });
    return;
  }

  const messages = sanitizeMessages(parsedBody.messages);
  if (!messages) {
    res.status(400).json({ error: 'Riwayat pesan harus berupa array valid dan tidak kosong.' });
    return;
  }

  const snapshotRaw = parsedBody.snapshot;
  if (!isPlainObject(snapshotRaw)) {
    res.status(400).json({ error: 'Konteks snapshot dashboard diperlukan.' });
    return;
  }

  const snapshotJson = JSON.stringify(snapshotRaw);
  if (snapshotJson.length > 60000) {
    res.status(400).json({ error: 'Ukuran snapshot dashboard melebihi batas.' });
    return;
  }

  const envModel = process.env.OPENROUTER_MODEL?.trim();
  const rawRequested = typeof parsedBody.model === 'string' ? parsedBody.model.trim() : '';
  const requestedModel =
    rawRequested && rawRequested !== 'auto' && MODEL_ID_REGEX.test(rawRequested)
      ? rawRequested
      : undefined;
  const model = requestedModel || envModel || 'meta/muse-ember';

  const systemPrompt = [
    'Kamu adalah asisten analis bisnis berbahasa Indonesia untuk dashboard NiagaPaket (Manajemen Paket dan Penjualan).',
    'Tugasmu adalah menjawab pertanyaan pengguna dan merangkum kondisi dashboard secara akurat, ringkas, dan terstruktur berdasarkan data JSON snapshot berikut.',
    'Aturan penting:',
    '1. Gunakan hanya angka, nama paket, pelanggan, dan status yang ada di data snapshot di bawah ini. Jangan mengarang angka baru.',
    '2. Format nominal uang dalam Rupiah yang rapi (contoh: Rp 262.700.000 atau Rp 262,7 juta).',
    '3. Jika diminta merangkum dashboard, sajikan poin utama: total pendapatan & laba kotor, paket terlaris, peringatan stok menipis, kategori unggulan, dan sorotan transaksi terbaru.',
    '4. Jawab dengan bahasa Indonesia yang natural, profesional, dan mudah dipahami.',
    '',
    'DATA_DASHBOARD_JSON:',
    snapshotJson,
  ].join('\n');

  const baseUrl = resolveSafeBaseUrl();
  const hostHeader = req.headers?.host;
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const referer = process.env.APP_URL?.trim() || (host ? `https://${host}` : 'https://vercel.app');

  try {
    const upstreamResponse = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': referer,
        'X-Title': 'NiagaPaket Dashboard',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
        temperature: 0.3,
        max_tokens: 4096,
      }),
      signal: AbortSignal.timeout(45000),
    });

    const payload = (await upstreamResponse.json().catch(() => null)) as {
      choices?: Array<{
        message?: Record<string, unknown>;
        finish_reason?: string;
        error?: { message?: string; code?: string };
      }>;
      error?: { message?: string; code?: string };
      message?: string;
    } | null;

    if (!upstreamResponse.ok || payload?.error) {
      const upstreamMsg =
        payload?.error?.message || payload?.message || `HTTP ${upstreamResponse.status}`;
      const statusCode =
        upstreamResponse.status >= 400 && upstreamResponse.status < 500 ? upstreamResponse.status : 502;
      res.status(statusCode).json({
        error: formatUpstreamError(upstreamResponse.status, upstreamMsg, model),
      });
      return;
    }

    const firstChoice = payload?.choices?.[0];
    if (firstChoice?.error?.message) {
      res.status(502).json({
        error: formatUpstreamError(502, firstChoice.error.message, model),
      });
      return;
    }

    const reply = extractMessageText(firstChoice?.message);
    if (!reply) {
      res.status(502).json({
        error: `Model OpenRouter (${model}) mengembalikan jawaban kosong (finish_reason: ${firstChoice?.finish_reason ?? 'unknown'}). Coba ulangi atau pilih varian model lain.`,
      });
      return;
    }

    res.status(200).json({ reply, model });
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'Waktu koneksi ke OpenRouter habis. Silakan coba lagi.'
        : 'Gagal terhubung ke layanan OpenRouter.';
    res.status(502).json({ error: message });
  }
}
