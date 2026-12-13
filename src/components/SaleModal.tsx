import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PackageItem, PaymentMethod, SaleStatus } from '../types/dashboard';
import { formatRupiah } from '../utils/format';

interface SaleModalProps {
  isOpen: boolean;
  packages: PackageItem[];
  preselectedPackageId?: string | null;
  onClose: () => void;
  onRecordSale: (payload: {
    packageId: string;
    quantity: number;
    customerName: string;
    customerCompany: string;
    paymentMethod: PaymentMethod;
    status: SaleStatus;
  }) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Transfer BCA', 'QRIS', 'Virtual Account', 'Kartu Kredit'];
const SALE_STATUSES: SaleStatus[] = ['Selesai', 'Diproses', 'Menunggu'];

export function SaleModal({
  isOpen,
  packages,
  preselectedPackageId,
  onClose,
  onRecordSale,
}: SaleModalProps) {
  const availablePackages = packages.filter((p) => p.status !== 'Nonaktif' && p.stock > 0);
  const [packageId, setPackageId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [customerName, setCustomerName] = useState('');
  const [customerCompany, setCustomerCompany] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Transfer BCA');
  const [status, setStatus] = useState<SaleStatus>('Selesai');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const defaultPkg =
      availablePackages.find((p) => p.id === preselectedPackageId)?.id ??
      availablePackages[0]?.id ??
      '';
    setPackageId(defaultPkg);
    setQuantity('1');
    setCustomerName('');
    setCustomerCompany('');
    setPaymentMethod('Transfer BCA');
    setStatus('Selesai');
    setError('');
  }, [isOpen, preselectedPackageId]);

  if (!isOpen) return null;

  const selectedPackage = packages.find((p) => p.id === packageId);
  const qtyNum = Math.max(1, Number(quantity) || 1);
  const totalPreview = selectedPackage ? selectedPackage.price * qtyNum : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPackage) {
      setError('Tidak ada paket aktif dengan stok tersedia.');
      return;
    }
    if (!customerName.trim()) {
      setError('Nama pelanggan wajib diisi.');
      return;
    }
    if (qtyNum < 1 || qtyNum > selectedPackage.stock) {
      setError(`Jumlah unit harus antara 1 dan ${selectedPackage.stock} (sisa stok).`);
      return;
    }

    onRecordSale({
      packageId: selectedPackage.id,
      quantity: qtyNum,
      customerName: customerName.trim(),
      customerCompany: customerCompany.trim(),
      paymentMethod,
      status,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sale-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 id="sale-modal-title" className="text-base font-semibold text-slate-900">
            Catat Penjualan Baru
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="sale-pkg" className="block text-xs font-medium text-slate-700 mb-1.5">
              Pilih Paket
            </label>
            <select
              id="sale-pkg"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              {availablePackages.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.name} — {formatRupiah(pkg.price)} (Stok: {pkg.stock})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sale-customer" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nama Pelanggan
              </label>
              <input
                id="sale-customer"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Contoh: Arif Rahman"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="sale-company" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nama Usaha / Perusahaan
              </label>
              <input
                id="sale-company"
                type="text"
                value={customerCompany}
                onChange={(e) => setCustomerCompany(e.target.value)}
                placeholder="Opsional"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="sale-qty" className="block text-xs font-medium text-slate-700 mb-1.5">
                Jumlah Unit
              </label>
              <input
                id="sale-qty"
                type="number"
                min={1}
                max={selectedPackage?.stock ?? 999}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="sale-method" className="block text-xs font-medium text-slate-700 mb-1.5">
                Metode Bayar
              </label>
              <select
                id="sale-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sale-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                Status Order
              </label>
              <select
                id="sale-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SaleStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {SALE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
            <span className="text-xs font-medium text-slate-600">Total Tagihan</span>
            <span className="text-base font-semibold font-mono tabular-nums text-slate-900">
              {formatRupiah(totalPreview)}
            </span>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Simpan Transaksi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
