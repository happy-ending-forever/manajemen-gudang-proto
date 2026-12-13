import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  MessageSquare,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { DashboardSnapshot } from '../types/dashboard';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
}

interface ChatbotDrawerProps {
  isOpen: boolean;
  snapshot: DashboardSnapshot;
  onClose: () => void;
}

const OPENROUTER_MODELS = [
  { id: 'meta/muse-ember', label: 'Muse Ember (meta/muse-ember)' },
  { id: 'meta/muse-ember-1.1:free', label: 'Muse Ember 1.1 Free' },
  { id: 'meta/muse-ember-1.1', label: 'Muse Ember 1.1' },
  { id: 'auto', label: 'Default Server (OPENROUTER_MODEL)' },
  { id: '__custom__', label: 'Tulis Nama Model...' },
];

const QUICK_PROMPTS = [
  'Rangkum kondisi dashboard secara menyeluruh',
  'Paket mana yang paling laris dan paling menguntungkan?',
  'Paket apa saja yang stoknya menipis dan perlu ditambah?',
  'Bagaimana tren penjualan dan metode pembayaran teratas?',
];

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function SafeMessageBody({ content }: { content: string }) {
  const lines = content.split('\n');

  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }

        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          const cleanHeading = line.replace(/^#{1,3}\s+/, '');
          return (
            <div key={idx} className="font-semibold text-slate-900 pt-1">
              {renderInlineBold(cleanHeading)}
            </div>
          );
        }

        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-slate-400 select-none" aria-hidden="true">
                •
              </span>
              <span>{renderInlineBold(line.slice(2))}</span>
            </div>
          );
        }

        const numberedMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-xs text-slate-500 pt-0.5 tabular-nums shrink-0">
                {numberedMatch[1]}
              </span>
              <span>{renderInlineBold(numberedMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export function ChatbotDrawer({ isOpen, snapshot, onClose }: ChatbotDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [selectedModel, setSelectedModel] = useState('meta/muse-ember');
  const [customModel, setCustomModel] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [missingKey, setMissingKey] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, errorMsg]);

  const sendMessage = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setErrorMsg(null);
    setMissingKey(false);
    setIsLoading(true);

    const effectiveModel =
      selectedModel === '__custom__' ? customModel.trim() || 'auto' : selectedModel;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: effectiveModel,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          snapshot,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        reply?: string;
        model?: string;
        error?: string;
        code?: string;
      } | null;

      if (!response.ok) {
        if (data?.code === 'MISSING_API_KEY') {
          setMissingKey(true);
        }
        setErrorMsg(
          data?.error ||
            `Terjadi kendala saat menghubungi model OpenRouter (HTTP ${response.status}).`
        );
        return;
      }

      if (!data?.reply) {
        setErrorMsg('Jawaban dari model OpenRouter kosong.');
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        model: data.model ?? selectedModel,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setErrorMsg('Koneksi ke server terputus. Periksa jaringan lalu coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleResetChat = () => {
    setMessages([]);
    setErrorMsg(null);
    setMissingKey(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="chatbot-drawer-title">
      <div
        className="fixed inset-0 bg-slate-900/35 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-md bg-white border-l border-slate-200 h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id="chatbot-drawer-title" className="text-base font-semibold text-slate-900 truncate">
              Asisten Analitik AI
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
              Membaca {snapshot.ringkasanKpi.totalKatalogPaket} paket · {snapshot.transaksiTerbaru.length} transaksi · {snapshot.periodeAktif}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleResetChat}
                title="Mulai percakapan baru"
                aria-label="Mulai percakapan baru"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel chatbot"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Model Toolbar */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="openrouter-model-select" className="text-xs font-medium text-slate-600">
              Model OpenRouter
            </label>
            <select
              id="openrouter-model-select"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="px-2.5 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
            >
              {OPENROUTER_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          {selectedModel === '__custom__' && (
            <input
              type="text"
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              placeholder="Contoh: meta/muse-ember-1.1:free"
              aria-label="Nama model OpenRouter kustom"
              className="w-full px-2.5 py-1.5 text-xs font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          )}
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-5 pt-2">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <MessageSquare className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  <span>Siap merangkum data dashboard</span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Tanyakan apa saja mengenai total pendapatan, paket terlaris, stok yang menipis, atau ringkasan transaksi pelanggan terbaru.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-500">Pertanyaan Cepat</div>
                <div className="space-y-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      disabled={isLoading}
                      className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:bg-blue-50/40 hover:text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-blue-700 text-white text-sm leading-relaxed'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <SafeMessageBody content={msg.content} />
                  )}
                </div>
                {msg.role === 'assistant' && msg.model && (
                  <span className="mt-1 text-[11px] font-mono text-slate-400 px-1">
                    {msg.model}
                  </span>
                )}
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex items-start">
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-500">
                Sedang menganalisis data dashboard...
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{missingKey ? 'API Key OpenRouter Belum Dikonfigurasi' : 'Gagal Memproses Pesan'}</span>
              </div>
              <p className="leading-relaxed text-red-700">{errorMsg}</p>
              {missingKey && (
                <p className="leading-relaxed text-red-700">
                  Tambahkan variabel <code className="font-mono bg-red-100 px-1 py-0.5 rounded">OPENROUTER_API_KEY</code> di panel <strong>Secrets</strong> AI Studio (atau di <strong>Settings &rarr; Environment Variables</strong> Vercel lalu <strong>Redeploy</strong>).
                </p>
              )}
            </div>
          )}

          <div ref={listEndRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 bg-white shrink-0 space-y-2.5">
          {messages.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => void sendMessage('Rangkum kondisi dashboard terbaru secara singkat.')}
                disabled={isLoading}
                className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200/80 rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                Rangkum Dashboard
              </button>
              <button
                type="button"
                onClick={() => void sendMessage('Paket mana yang paling perlu perhatian stoknya?')}
                disabled={isLoading}
                className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200/80 rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                Cek Stok Menipis
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanyakan tentang paket atau penjualan..."
              aria-label="Tulis pesan untuk chatbot OpenRouter"
              disabled={isLoading}
              className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Kirim pesan"
              className="px-3.5 py-2.5 bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
