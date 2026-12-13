import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { DashboardSnapshot } from '../types/dashboard';
import { formatNumber, formatRupiah } from '../utils/format';

interface SnapshotModalProps {
  isOpen: boolean;
  snapshot: DashboardSnapshot;
  onClose: () => void;
}

export function SnapshotModal({ isOpen, snapshot, onClose }: SnapshotModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const jsonPayload = JSON.stringify(snapshot, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonPayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="snapshot-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h3 id="snapshot-modal-title" className="text-base font-semibold text-slate-900">
              Struktur Data Konteks Chatbot
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Payload JSON terstruktur yang diperbarui otomatis sesuai filter dan perubahan data di dashboard.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border border-slate-200 rounded-lg p-4 bg-slate-50">
            <div>
              <div className="text-xs text-slate-500">Total Pendapatan</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatRupiah(snapshot.ringkasanKpi.totalPendapatan)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Paket Terlaris</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                {snapshot.paketTerlaris[0]?.nama ?? '-'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Stok Perlu Perhatian</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-amber-700 mt-0.5">
                {formatNumber(snapshot.peringatanStok.length)} paket (stok &le; 10)
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">
              Payload JSON Siap Baca ({snapshot.periodeAktif})
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Tersalin' : 'Salin JSON'}
            </button>
          </div>

          <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed rounded-lg overflow-x-auto max-h-96">
            {jsonPayload}
          </pre>
        </div>
      </div>
    </div>
  );
}
