import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PackageCategory, PackageItem, PackageStatus } from '../types/dashboard';

interface PackageModalProps {
  isOpen: boolean;
  editingPackage: PackageItem | null;
  onClose: () => void;
  onSave: (data: Omit<PackageItem, 'id' | 'soldCount' | 'revenue' | 'growthPct' | 'updatedAt'> & { id?: string }) => void;
}

const CATEGORIES: PackageCategory[] = ['Bundling', 'Langganan', 'Korporat', 'Ekspres', 'Add-on'];
const STATUSES: PackageStatus[] = ['Aktif', 'Stok Menipis', 'Nonaktif'];

export function PackageModal({ isOpen, editingPackage, onClose, onSave }: PackageModalProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<PackageCategory>('Bundling');
  const [price, setPrice] = useState('1500000');
  const [cost, setCost] = useState('900000');
  const [stock, setStock] = useState('25');
  const [status, setStatus] = useState<PackageStatus>('Aktif');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingPackage) {
      setName(editingPackage.name);
      setSku(editingPackage.sku);
      setCategory(editingPackage.category);
      setPrice(String(editingPackage.price));
      setCost(String(editingPackage.cost));
      setStock(String(editingPackage.stock));
      setStatus(editingPackage.status);
      setDescription(editingPackage.description);
    } else {
      setName('');
      setSku(`PKT-NEW-${Math.floor(10 + Math.random() * 89)}`);
      setCategory('Bundling');
      setPrice('1500000');
      setCost('900000');
      setStock('30');
      setStatus('Aktif');
      setDescription('');
    }
    setError('');
  }, [isOpen, editingPackage]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price);
    const numericCost = Number(cost);
    const numericStock = Number(stock);

    if (!name.trim() || !sku.trim()) {
      setError('Nama paket dan kode SKU wajib diisi.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError('Harga jual harus lebih besar dari Rp 0.');
      return;
    }
    if (!Number.isFinite(numericCost) || numericCost < 0) {
      setError('Harga pokok tidak boleh negatif.');
      return;
    }
    if (!Number.isFinite(numericStock) || numericStock < 0) {
      setError('Stok tidak boleh negatif.');
      return;
    }

    onSave({
      id: editingPackage?.id,
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      category,
      price: numericPrice,
      cost: numericCost,
      stock: numericStock,
      status: numericStock === 0 ? 'Nonaktif' : numericStock <= 10 && status === 'Aktif' ? 'Stok Menipis' : status,
      description: description.trim() || 'Paket layanan niaga terintegrasi.',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="package-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 id="package-modal-title" className="text-base font-semibold text-slate-900">
            {editingPackage ? 'Ubah Detail Paket' : 'Tambah Paket Baru'}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="pkg-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nama Paket
              </label>
              <input
                id="pkg-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Paket Akselerasi Retail"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="pkg-sku" className="block text-xs font-medium text-slate-700 mb-1.5">
                Kode SKU
              </label>
              <input
                id="pkg-sku"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pkg-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                Kategori
              </label>
              <select
                id="pkg-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as PackageCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pkg-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                Status Paket
              </label>
              <select
                id="pkg-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as PackageStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pkg-price" className="block text-xs font-medium text-slate-700 mb-1.5">
                Harga Jual (Rp)
              </label>
              <input
                id="pkg-price"
                type="number"
                min={0}
                step={1000}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="pkg-cost" className="block text-xs font-medium text-slate-700 mb-1.5">
                Biaya Pokok (Rp)
              </label>
              <input
                id="pkg-cost"
                type="number"
                min={0}
                step={1000}
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="pkg-stock" className="block text-xs font-medium text-slate-700 mb-1.5">
                Stok / Kuota
              </label>
              <input
                id="pkg-stock"
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pkg-desc" className="block text-xs font-medium text-slate-700 mb-1.5">
              Ringkasan Paket
            </label>
            <textarea
              id="pkg-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cakupan fitur atau benefit utama paket..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
            />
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
              {editingPackage ? 'Simpan Perubahan' : 'Simpan Paket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
