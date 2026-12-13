import {
  DashboardSnapshot,
  PackageCategory,
  PackageItem,
  PaymentMethod,
  PeriodKey,
  SaleTransaction,
} from '../types/dashboard';
import { PERIOD_SUMMARIES } from '../data/dummyData';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactRupiah(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (amount >= 1_000) {
    return `Rp ${(amount / 1_000).toFixed(0)} rb`;
  }
  return formatRupiah(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('id-ID').format(num);
}

export function formatDateId(isoDate: string): string {
  const parsed = new Date(isoDate + 'T00:00:00');
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function buildChatbotSnapshot(
  packages: PackageItem[],
  sales: SaleTransaction[],
  period: PeriodKey
): DashboardSnapshot {
  const totalPendapatan = packages.reduce((acc, item) => acc + item.revenue, 0);
  const totalBiaya = packages.reduce((acc, item) => acc + item.cost * item.soldCount, 0);
  const estimasiLabaKotor = totalPendapatan - totalBiaya;
  const totalPaketTerjual = packages.reduce((acc, item) => acc + item.soldCount, 0);
  const paketAktif = packages.filter((p) => p.status !== 'Nonaktif').length;

  const validSales = sales.filter((s) => s.status !== 'Dibatalkan');
  const completedSales = sales.filter((s) => s.status === 'Selesai');
  const rataRataNilaiTransaksi =
    validSales.length > 0
      ? Math.round(validSales.reduce((sum, s) => sum + s.totalAmount, 0) / validSales.length)
      : 0;
  const tingkatKeberhasilan =
    sales.length > 0 ? Number(((completedSales.length / sales.length) * 100).toFixed(1)) : 0;

  const paketTerlaris = [...packages]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)
    .map((p) => ({
      nama: p.name,
      sku: p.sku,
      kategori: p.category,
      terjual: p.soldCount,
      pendapatan: p.revenue,
      pertumbuhanPersen: p.growthPct,
    }));

  const peringatanStok = packages
    .filter((p) => p.stock <= 10)
    .map((p) => ({
      nama: p.name,
      sku: p.sku,
      sisaStok: p.stock,
      status: p.status,
    }));

  const categoryMap = new Map<PackageCategory, { pendapatan: number; unitTerjual: number }>();
  for (const pkg of packages) {
    const prev = categoryMap.get(pkg.category) ?? { pendapatan: 0, unitTerjual: 0 };
    categoryMap.set(pkg.category, {
      pendapatan: prev.pendapatan + pkg.revenue,
      unitTerjual: prev.unitTerjual + pkg.soldCount,
    });
  }

  const distribusiKategori = Array.from(categoryMap.entries())
    .map(([kategori, val]) => ({
      kategori,
      pendapatan: val.pendapatan,
      porsiPersen: totalPendapatan > 0 ? Number(((val.pendapatan / totalPendapatan) * 100).toFixed(1)) : 0,
      unitTerjual: val.unitTerjual,
    }))
    .sort((a, b) => b.pendapatan - a.pendapatan);

  const paymentMap = new Map<PaymentMethod, { jumlahTransaksi: number; totalNominal: number }>();
  for (const trx of validSales) {
    const prev = paymentMap.get(trx.paymentMethod) ?? { jumlahTransaksi: 0, totalNominal: 0 };
    paymentMap.set(trx.paymentMethod, {
      jumlahTransaksi: prev.jumlahTransaksi + 1,
      totalNominal: prev.totalNominal + trx.totalAmount,
    });
  }

  const metodePembayaran = Array.from(paymentMap.entries())
    .map(([metode, val]) => ({
      metode,
      jumlahTransaksi: val.jumlahTransaksi,
      totalNominal: val.totalNominal,
    }))
    .sort((a, b) => b.totalNominal - a.totalNominal);

  const periodData = PERIOD_SUMMARIES[period];

  return {
    generatedAt: new Date().toISOString(),
    periodeAktif: periodData.label,
    ringkasanKpi: {
      totalPendapatan,
      estimasiLabaKotor,
      totalPaketTerjual,
      paketAktif,
      totalKatalogPaket: packages.length,
      rataRataNilaiTransaksi,
      tingkatKeberhasilanTransaksiPersen: tingkatKeberhasilan,
    },
    paketTerlaris,
    peringatanStok,
    distribusiKategori,
    metodePembayaran,
    trenPendapatan: periodData.series,
    transaksiTerbaru: sales.slice(0, 8).map((s) => ({
      nomorFaktur: s.invoiceNo,
      tanggal: s.date,
      pelanggan: s.customerCompany ? `${s.customerName} (${s.customerCompany})` : s.customerName,
      paket: s.packageName,
      jumlah: s.quantity,
      total: s.totalAmount,
      status: s.status,
    })),
  };
}

export function downloadSalesCsv(sales: SaleTransaction[]): void {
  const headers = [
    'Nomor Faktur',
    'Tanggal',
    'Pelanggan',
    'Perusahaan',
    'Paket',
    'Kategori',
    'Jumlah',
    'Harga Satuan',
    'Total',
    'Metode Pembayaran',
    'Status',
  ];

  const rows = sales.map((s) => [
    s.invoiceNo,
    s.date,
    `"${s.customerName.replace(/"/g, '""')}"`,
    `"${(s.customerCompany ?? '').replace(/"/g, '""')}"`,
    `"${s.packageName.replace(/"/g, '""')}"`,
    s.category,
    String(s.quantity),
    String(s.unitPrice),
    String(s.totalAmount),
    s.paymentMethod,
    s.status,
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `laporan-penjualan-niagapaket-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
