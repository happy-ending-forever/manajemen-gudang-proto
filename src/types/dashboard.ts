export type PackageCategory = 'Bundling' | 'Langganan' | 'Korporat' | 'Ekspres' | 'Add-on';

export type PackageStatus = 'Aktif' | 'Stok Menipis' | 'Nonaktif';

export type SaleStatus = 'Selesai' | 'Diproses' | 'Menunggu' | 'Dibatalkan';

export type PaymentMethod = 'Transfer BCA' | 'QRIS' | 'Virtual Account' | 'Kartu Kredit';

export type PeriodKey = '7d' | '30d' | '90d' | '1y';

export interface PackageItem {
  id: string;
  sku: string;
  name: string;
  category: PackageCategory;
  price: number;
  cost: number;
  stock: number;
  soldCount: number;
  revenue: number;
  growthPct: number;
  status: PackageStatus;
  description: string;
  updatedAt: string;
}

export interface SaleTransaction {
  id: string;
  invoiceNo: string;
  date: string;
  customerName: string;
  customerCompany?: string;
  packageId: string;
  packageName: string;
  category: PackageCategory;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
}

export interface RevenuePoint {
  label: string;
  revenue: number;
  units: number;
  orders: number;
}

export interface PeriodSummary {
  label: string;
  comparisonLabel: string;
  revenueGrowthPct: number;
  unitsGrowthPct: number;
  avgOrderGrowthPct: number;
  series: RevenuePoint[];
}

export interface DashboardSnapshot {
  generatedAt: string;
  periodeAktif: string;
  ringkasanKpi: {
    totalPendapatan: number;
    estimasiLabaKotor: number;
    totalPaketTerjual: number;
    paketAktif: number;
    totalKatalogPaket: number;
    rataRataNilaiTransaksi: number;
    tingkatKeberhasilanTransaksiPersen: number;
  };
  paketTerlaris: Array<{
    nama: string;
    sku: string;
    kategori: PackageCategory;
    terjual: number;
    pendapatan: number;
    pertumbuhanPersen: number;
  }>;
  peringatanStok: Array<{
    nama: string;
    sku: string;
    sisaStok: number;
    status: PackageStatus;
  }>;
  distribusiKategori: Array<{
    kategori: PackageCategory;
    pendapatan: number;
    porsiPersen: number;
    unitTerjual: number;
  }>;
  metodePembayaran: Array<{
    metode: PaymentMethod;
    jumlahTransaksi: number;
    totalNominal: number;
  }>;
  trenPendapatan: RevenuePoint[];
  transaksiTerbaru: Array<{
    nomorFaktur: string;
    tanggal: string;
    pelanggan: string;
    paket: string;
    jumlah: number;
    total: number;
    status: SaleStatus;
  }>;
}
