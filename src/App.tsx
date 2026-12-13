import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  BarChart3,
  Braces,
  Download,
  Layers,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { INITIAL_PACKAGES, INITIAL_SALES, PERIOD_SUMMARIES } from './data/dummyData';
import {
  PackageCategory,
  PackageItem,
  PackageStatus,
  PaymentMethod,
  PeriodKey,
  SaleStatus,
  SaleTransaction,
} from './types/dashboard';
import {
  buildChatbotSnapshot,
  downloadSalesCsv,
  formatCompactRupiah,
  formatDateId,
  formatNumber,
  formatRupiah,
} from './utils/format';
import { RevenueChart } from './components/RevenueChart';
import { PackageModal } from './components/PackageModal';
import { SaleModal } from './components/SaleModal';
import { SnapshotModal } from './components/SnapshotModal';
import { ChatbotDrawer } from './components/ChatbotDrawer';

type NavSection = 'ringkasan' | 'analitik' | 'paket' | 'penjualan';
type PackageSortKey = 'revenue' | 'soldCount' | 'price' | 'stock';

const PERIOD_OPTIONS: Array<{ key: PeriodKey; label: string }> = [
  { key: '7d', label: '7 Hari' },
  { key: '30d', label: '30 Hari' },
  { key: '90d', label: '90 Hari' },
  { key: '1y', label: 'Tahun Ini' },
];

const PACKAGE_CATEGORIES: Array<'Semua' | PackageCategory> = [
  'Semua',
  'Bundling',
  'Langganan',
  'Korporat',
  'Ekspres',
  'Add-on',
];

const SALE_STATUS_FILTERS: Array<'Semua' | SaleStatus> = [
  'Semua',
  'Selesai',
  'Diproses',
  'Menunggu',
  'Dibatalkan',
];

const STORAGE_KEY = 'niagapaket_dashboard_v1';

function loadInitialState(): { packages: PackageItem[]; sales: SaleTransaction[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { packages: INITIAL_PACKAGES, sales: INITIAL_SALES };
    const parsed = JSON.parse(raw) as { packages?: PackageItem[]; sales?: SaleTransaction[] };
    if (Array.isArray(parsed.packages) && Array.isArray(parsed.sales)) {
      return { packages: parsed.packages, sales: parsed.sales };
    }
  } catch {
    // Ignore storage read errors and fall back to default dummy data
  }
  return { packages: INITIAL_PACKAGES, sales: INITIAL_SALES };
}

function getPackageStatusClass(status: PackageStatus): string {
  switch (status) {
    case 'Aktif':
      return 'text-emerald-700';
    case 'Stok Menipis':
      return 'text-amber-700';
    case 'Nonaktif':
      return 'text-slate-500';
  }
}

function getSaleStatusClass(status: SaleStatus): string {
  switch (status) {
    case 'Selesai':
      return 'text-emerald-700';
    case 'Diproses':
      return 'text-blue-700';
    case 'Menunggu':
      return 'text-amber-700';
    case 'Dibatalkan':
      return 'text-red-700';
  }
}

export default function App() {
  const initialState = useMemo(() => loadInitialState(), []);

  const [packages, setPackages] = useState<PackageItem[]>(initialState.packages);
  const [sales, setSales] = useState<SaleTransaction[]>(initialState.sales);
  const [period, setPeriod] = useState<PeriodKey>('30d');
  const [activeNav, setActiveNav] = useState<NavSection>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Filters & sorting
  const [pkgSearch, setPkgSearch] = useState('');
  const [pkgCategory, setPkgCategory] = useState<'Semua' | PackageCategory>('Semua');
  const [pkgSortKey, setPkgSortKey] = useState<PackageSortKey>('revenue');
  const [pkgSortAsc, setPkgSortAsc] = useState(false);

  const [saleSearch, setSaleSearch] = useState('');
  const [saleStatusFilter, setSaleStatusFilter] = useState<'Semua' | SaleStatus>('Semua');

  // Modals
  const [isPackageModalOpen, setIsPackageModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<PackageItem | null>(null);
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [preselectedPkgId, setPreselectedPkgId] = useState<string | null>(null);
  const [isSnapshotModalOpen, setIsSnapshotModalOpen] = useState(false);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ packages, sales }));
    } catch {
      // Ignore storage quota errors
    }
  }, [packages, sales]);

  const periodSummary = PERIOD_SUMMARIES[period];

  const kpis = useMemo(() => {
    const totalRevenue = packages.reduce((sum, p) => sum + p.revenue, 0);
    const totalCost = packages.reduce((sum, p) => sum + p.cost * p.soldCount, 0);
    const grossProfit = totalRevenue - totalCost;
    const grossMarginPct = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
    const totalSold = packages.reduce((sum, p) => sum + p.soldCount, 0);
    const activeCount = packages.filter((p) => p.status !== 'Nonaktif').length;
    const lowStockCount = packages.filter((p) => p.stock <= 10 && p.status !== 'Nonaktif').length;

    const validOrders = sales.filter((s) => s.status !== 'Dibatalkan');
    const completedOrders = sales.filter((s) => s.status === 'Selesai');
    const avgOrderValue =
      validOrders.length > 0
        ? Math.round(validOrders.reduce((sum, s) => sum + s.totalAmount, 0) / validOrders.length)
        : 0;
    const completionRate =
      sales.length > 0 ? (completedOrders.length / sales.length) * 100 : 0;

    return {
      totalRevenue,
      grossProfit,
      grossMarginPct,
      totalSold,
      activeCount,
      lowStockCount,
      avgOrderValue,
      completionRate,
      totalOrders: sales.length,
    };
  }, [packages, sales]);

  const categoryBreakdown = useMemo(() => {
    const totalRev = packages.reduce((sum, p) => sum + p.revenue, 0);
    const grouped = new Map<PackageCategory, { revenue: number; units: number; count: number }>();

    for (const pkg of packages) {
      const prev = grouped.get(pkg.category) ?? { revenue: 0, units: 0, count: 0 };
      grouped.set(pkg.category, {
        revenue: prev.revenue + pkg.revenue,
        units: prev.units + pkg.soldCount,
        count: prev.count + 1,
      });
    }

    return Array.from(grouped.entries())
      .map(([category, data]) => ({
        category,
        revenue: data.revenue,
        units: data.units,
        count: data.count,
        sharePct: totalRev > 0 ? (data.revenue / totalRev) * 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [packages]);

  const paymentBreakdown = useMemo(() => {
    const validSales = sales.filter((s) => s.status !== 'Dibatalkan');
    const grouped = new Map<PaymentMethod, { count: number; total: number }>();
    for (const s of validSales) {
      const prev = grouped.get(s.paymentMethod) ?? { count: 0, total: 0 };
      grouped.set(s.paymentMethod, {
        count: prev.count + 1,
        total: prev.total + s.totalAmount,
      });
    }
    return Array.from(grouped.entries())
      .map(([method, data]) => ({ method, ...data }))
      .sort((a, b) => b.total - a.total);
  }, [sales]);

  const filteredPackages = useMemo(() => {
    const q = pkgSearch.trim().toLowerCase();
    return [...packages]
      .filter((pkg) => {
        const matchesCat = pkgCategory === 'Semua' || pkg.category === pkgCategory;
        const matchesQuery =
          !q ||
          pkg.name.toLowerCase().includes(q) ||
          pkg.sku.toLowerCase().includes(q) ||
          pkg.category.toLowerCase().includes(q);
        return matchesCat && matchesQuery;
      })
      .sort((a, b) => {
        const diff = a[pkgSortKey] - b[pkgSortKey];
        return pkgSortAsc ? diff : -diff;
      });
  }, [packages, pkgSearch, pkgCategory, pkgSortKey, pkgSortAsc]);

  const filteredSales = useMemo(() => {
    const q = saleSearch.trim().toLowerCase();
    return sales.filter((trx) => {
      const matchesStatus = saleStatusFilter === 'Semua' || trx.status === saleStatusFilter;
      const matchesQuery =
        !q ||
        trx.invoiceNo.toLowerCase().includes(q) ||
        trx.customerName.toLowerCase().includes(q) ||
        (trx.customerCompany ?? '').toLowerCase().includes(q) ||
        trx.packageName.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [sales, saleSearch, saleStatusFilter]);

  const chatbotSnapshot = useMemo(
    () => buildChatbotSnapshot(packages, sales, period),
    [packages, sales, period]
  );

  const handleSortPackages = (key: PackageSortKey) => {
    if (pkgSortKey === key) {
      setPkgSortAsc(!pkgSortAsc);
    } else {
      setPkgSortKey(key);
      setPkgSortAsc(false);
    }
  };

  const handleSavePackage = (
    payload: Omit<PackageItem, 'id' | 'soldCount' | 'revenue' | 'growthPct' | 'updatedAt'> & {
      id?: string;
    }
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    if (payload.id) {
      setPackages((prev) =>
        prev.map((item) =>
          item.id === payload.id
            ? {
                ...item,
                name: payload.name,
                sku: payload.sku,
                category: payload.category,
                price: payload.price,
                cost: payload.cost,
                stock: payload.stock,
                status: payload.status,
                description: payload.description,
                updatedAt: today,
              }
            : item
        )
      );
    } else {
      const newPkg: PackageItem = {
        id: `pkg-${Date.now()}`,
        name: payload.name,
        sku: payload.sku,
        category: payload.category,
        price: payload.price,
        cost: payload.cost,
        stock: payload.stock,
        soldCount: 0,
        revenue: 0,
        growthPct: 0,
        status: payload.status,
        description: payload.description,
        updatedAt: today,
      };
      setPackages((prev) => [newPkg, ...prev]);
    }
  };

  const handleDeletePackage = (id: string) => {
    setPackages((prev) => prev.filter((p) => p.id !== id));
  };

  const handleRecordSale = (payload: {
    packageId: string;
    quantity: number;
    customerName: string;
    customerCompany: string;
    paymentMethod: PaymentMethod;
    status: SaleStatus;
  }) => {
    const targetPkg = packages.find((p) => p.id === payload.packageId);
    if (!targetPkg) return;

    const today = new Date().toISOString().slice(0, 10);
    const totalAmount = targetPkg.price * payload.quantity;
    const nextNumber = 1209 + sales.length;

    const newTransaction: SaleTransaction = {
      id: `trx-${Date.now()}`,
      invoiceNo: `INV-2026-${nextNumber}`,
      date: today,
      customerName: payload.customerName,
      customerCompany: payload.customerCompany || undefined,
      packageId: targetPkg.id,
      packageName: targetPkg.name,
      category: targetPkg.category,
      quantity: payload.quantity,
      unitPrice: targetPkg.price,
      totalAmount,
      paymentMethod: payload.paymentMethod,
      status: payload.status,
    };

    setSales((prev) => [newTransaction, ...prev]);
    setPackages((prev) =>
      prev.map((pkg) => {
        if (pkg.id !== targetPkg.id) return pkg;
        const remainingStock = Math.max(0, pkg.stock - payload.quantity);
        let nextStatus = pkg.status;
        if (remainingStock === 0) {
          nextStatus = 'Nonaktif';
        } else if (remainingStock <= 10) {
          nextStatus = 'Stok Menipis';
        }
        return {
          ...pkg,
          stock: remainingStock,
          soldCount: pkg.soldCount + payload.quantity,
          revenue: pkg.revenue + totalAmount,
          status: nextStatus,
          updatedAt: today,
        };
      })
    );
  };

  const handleUpdateSaleStatus = (saleId: string, nextStatus: SaleStatus) => {
    setSales((prev) =>
      prev.map((trx) => (trx.id === saleId ? { ...trx, status: nextStatus } : trx))
    );
  };

  const handleResetDemoData = () => {
    setPackages(INITIAL_PACKAGES);
    setSales(INITIAL_SALES);
    setPkgSearch('');
    setPkgCategory('Semua');
    setSaleSearch('');
    setSaleStatusFilter('Semua');
  };

  const scrollToSection = (section: NavSection, elementId: string) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navItems: Array<{ id: NavSection; target: string; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'ringkasan', target: 'section-ringkasan', label: 'Ringkasan Utama', icon: LayoutDashboard },
    { id: 'analitik', target: 'section-analitik', label: 'Analitik Penjualan', icon: BarChart3 },
    { id: 'paket', target: 'section-paket', label: 'Katalog Paket', icon: Package },
    { id: 'penjualan', target: 'section-penjualan', label: 'Riwayat Transaksi', icon: ReceiptText },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200">
            <a
              href="#section-ringkasan"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('ringkasan', 'section-ringkasan');
              }}
              className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              <Layers className="w-5 h-5 text-blue-700" aria-hidden="true" />
              <span>NiagaPaket</span>
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup navigasi"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg lg:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-4 space-y-1" aria-label="Navigasi Dashboard">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id, item.target)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mx-4 my-2 border-t border-slate-200 pt-4 space-y-1">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setIsChatbotOpen(true);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-blue-700 bg-blue-50/70 hover:bg-blue-100/70 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Chatbot AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setIsSnapshotModalOpen(true);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100/70 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Braces className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span>Konteks Data Chatbot</span>
            </button>
          </div>
        </div>

        <div className="p-4 border-t border-slate-200">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div
              className="w-9 h-9 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              RP
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">Raka Pratama</div>
              <div className="text-xs text-slate-500 truncate">Manajer Operasional</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, primary actions on right */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">Dashboard</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                Manajemen Paket &amp; Penjualan
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPreselectedPkgId(null);
                setIsSaleModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Catat Penjualan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingPackage(null);
                setIsPackageModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah Paket</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
          {/* Page Intro & Workspace Toolbar */}
          <section id="section-ringkasan" className="scroll-mt-24 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight text-balance">
                  Ringkasan Paket &amp; Performa Penjualan
                </h1>
                <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                  Pantau perolehan pendapatan, pergerakan stok paket, dan riwayat transaksi pelanggan dalam satu tampilan terstruktur.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
                  {PERIOD_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setPeriod(opt.key)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        period === opt.key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => downloadSalesCsv(sales)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsChatbotOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tanya Chatbot AI</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsSnapshotModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Braces className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lihat JSON Chatbot</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetDemoData}
                  title="Kembalikan data dummy ke kondisi awal"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* 4-Column Hairline-Divided KPI Strip */}
            <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="p-6">
                <div className="text-xs font-medium text-slate-500">Total Pendapatan Paket</div>
                <div className="mt-2 text-2xl font-semibold text-slate-900 tracking-tight font-mono tabular-nums">
                  {formatRupiah(kpis.totalRevenue)}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                  <span className="font-medium text-emerald-700">
                    +{periodSummary.revenueGrowthPct.toFixed(1).replace('.', ',')}%
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{periodSummary.comparisonLabel}</span>
                </div>
              </div>

              <div className="p-6">
                <div className="text-xs font-medium text-slate-500">Estimasi Laba Kotor</div>
                <div className="mt-2 text-2xl font-semibold text-slate-900 tracking-tight font-mono tabular-nums">
                  {formatRupiah(kpis.grossProfit)}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                  <span className="font-medium text-slate-900">
                    Margin {kpis.grossMarginPct.toFixed(1).replace('.', ',')}%
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Dari {formatNumber(kpis.totalSold)} unit terjual</span>
                </div>
              </div>

              <div className="p-6">
                <div className="text-xs font-medium text-slate-500">Total Paket Terjual</div>
                <div className="mt-2 text-2xl font-semibold text-slate-900 tracking-tight font-mono tabular-nums">
                  {formatNumber(kpis.totalSold)} Unit
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                  <span className="font-medium text-emerald-700">
                    +{periodSummary.unitsGrowthPct.toFixed(1).replace('.', ',')}%
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {kpis.activeCount} paket aktif
                    {kpis.lowStockCount > 0 ? ` · ${kpis.lowStockCount} stok menipis` : ''}
                  </span>
                </div>
              </div>

              <div className="p-6">
                <div className="text-xs font-medium text-slate-500">Rata-rata Nilai Transaksi</div>
                <div className="mt-2 text-2xl font-semibold text-slate-900 tracking-tight font-mono tabular-nums">
                  {formatRupiah(kpis.avgOrderValue)}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                  <span className="font-medium text-slate-900">
                    {kpis.completionRate.toFixed(1).replace('.', ',')}% selesai
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatNumber(kpis.totalOrders)} faktur tercatat</span>
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Chart + Category & Payment Breakdown */}
          <section id="section-analitik" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 flex flex-col">
              <RevenueChart
                series={periodSummary.series}
                periodLabel={periodSummary.label}
                comparisonLabel={periodSummary.comparisonLabel}
                growthPct={periodSummary.revenueGrowthPct}
              />
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Kontribusi Kategori</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Porsi pendapatan per jenis paket</p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {categoryBreakdown.length} kategori
                  </span>
                </div>

                <div className="mt-5 space-y-4">
                  {categoryBreakdown.map((item) => (
                    <div key={item.category}>
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="font-medium text-slate-800">{item.category}</span>
                        <span className="font-mono tabular-nums text-slate-900 font-medium">
                          {formatCompactRupiah(item.revenue)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-700 rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(4, item.sharePct)}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                        <span>{formatNumber(item.units)} unit · {item.count} paket</span>
                        <span className="font-mono">{item.sharePct.toFixed(1).replace('.', ',')}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-2.5">
                  Metode Pembayaran Teratas
                </div>
                <div className="space-y-2">
                  {paymentBreakdown.slice(0, 3).map((pm) => (
                    <div key={pm.method} className="flex items-center justify-between text-xs">
                      <span className="text-slate-700">
                        {pm.method} · <span className="text-slate-500">{pm.count}x</span>
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {formatCompactRupiah(pm.total)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Package Management Table */}
          <section id="section-paket" className="scroll-mt-24 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Katalog &amp; Manajemen Paket</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Kelola harga, margin, kuota stok, dan catat penjualan langsung dari daftar paket.
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={pkgSearch}
                    onChange={(e) => setPkgSearch(e.target.value)}
                    placeholder="Cari nama paket atau SKU..."
                    aria-label="Cari paket"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {PACKAGE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPkgCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      pkgCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredPackages.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-medium text-slate-900">Tidak ada paket yang cocok</p>
                <p className="text-xs text-slate-500 mt-1">
                  Ubah kata kunci pencarian atau pilih kategori lain untuk melihat katalog paket.
                </p>
                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPkgSearch('');
                      setPkgCategory('Semua');
                    }}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Reset Filter
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPackage(null);
                      setIsPackageModalOpen(true);
                    }}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                  >
                    Tambah Paket Baru
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-6">Paket &amp; SKU</th>
                      <th className="py-3 px-4">Kategori</th>
                      <th className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleSortPackages('price')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          <span>Harga</span>
                          <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleSortPackages('stock')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          <span>Stok</span>
                          <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleSortPackages('soldCount')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          <span>Terjual</span>
                          <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleSortPackages('revenue')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          <span>Pendapatan</span>
                          <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-6 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredPackages.map((pkg) => {
                      const marginPct =
                        pkg.price > 0 ? Math.round(((pkg.price - pkg.cost) / pkg.price) * 100) : 0;
                      return (
                        <tr key={pkg.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-6 max-w-xs">
                            <div className="font-medium text-slate-900 truncate">{pkg.name}</div>
                            <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                              {pkg.sku} · Margin {marginPct}%
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                            {pkg.category}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                            {formatRupiah(pkg.price)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                            <span className={pkg.stock <= 10 ? 'text-amber-700 font-medium' : 'text-slate-700'}>
                              {formatNumber(pkg.stock)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {formatNumber(pkg.soldCount)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                            {formatRupiah(pkg.revenue)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className={`text-xs font-medium ${getPackageStatusClass(pkg.status)}`}>
                              {pkg.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={pkg.stock === 0 || pkg.status === 'Nonaktif'}
                                onClick={() => {
                                  setPreselectedPkgId(pkg.id);
                                  setIsSaleModalOpen(true);
                                }}
                                title="Catat penjualan paket ini"
                                className="px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                Jual
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPackage(pkg);
                                  setIsPackageModalOpen(true);
                                }}
                                aria-label={`Ubah ${pkg.name}`}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePackage(pkg.id)}
                                aria-label={`Hapus ${pkg.name}`}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Section 4: Recent Sales Ledger */}
          <section id="section-penjualan" className="scroll-mt-24 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Riwayat Penjualan Terbaru</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Daftar faktur pembelian paket pelanggan beserta status penyelesaian pesanan.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative w-full sm:w-72">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={saleSearch}
                      onChange={(e) => setSaleSearch(e.target.value)}
                      placeholder="Cari faktur, pelanggan, paket..."
                      aria-label="Cari transaksi"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {SALE_STATUS_FILTERS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSaleStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      saleStatusFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredSales.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-medium text-slate-900">Tidak ada transaksi ditemukan</p>
                <p className="text-xs text-slate-500 mt-1">
                  Sesuaikan filter status atau catat transaksi penjualan baru.
                </p>
                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSaleSearch('');
                      setSaleStatusFilter('Semua');
                    }}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Tampilkan Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreselectedPkgId(null);
                      setIsSaleModalOpen(true);
                    }}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                  >
                    Catat Penjualan
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-6">Faktur</th>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Pelanggan</th>
                      <th className="py-3 px-4">Paket Dibeli</th>
                      <th className="py-3 px-4 text-right">Qty</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4">Pembayaran</th>
                      <th className="py-3 px-6">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredSales.map((trx) => (
                      <tr key={trx.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-6 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                          {trx.invoiceNo}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateId(trx.date)}
                        </td>
                        <td className="py-3.5 px-4 max-w-[200px]">
                          <div className="font-medium text-slate-900 truncate">{trx.customerName}</div>
                          {trx.customerCompany && (
                            <div className="text-xs text-slate-500 truncate">{trx.customerCompany}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 max-w-[220px]">
                          <div className="text-slate-800 truncate">{trx.packageName}</div>
                          <div className="text-xs text-slate-500">{trx.category}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {trx.quantity}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatRupiah(trx.totalAmount)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {trx.paymentMethod}
                        </td>
                        <td className="py-3.5 px-6 whitespace-nowrap">
                          <select
                            aria-label={`Ubah status untuk ${trx.invoiceNo}`}
                            value={trx.status}
                            onChange={(e) => handleUpdateSaleStatus(trx.id, e.target.value as SaleStatus)}
                            className={`text-xs font-medium bg-transparent border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-600/20 cursor-pointer ${getSaleStatusClass(
                              trx.status
                            )}`}
                          >
                            <option value="Selesai" className="text-emerald-700">
                              Selesai
                            </option>
                            <option value="Diproses" className="text-blue-700">
                              Diproses
                            </option>
                            <option value="Menunggu" className="text-amber-700">
                              Menunggu
                            </option>
                            <option value="Dibatalkan" className="text-red-700">
                              Dibatalkan
                            </option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
      </div>

      {/* Modals */}
      <PackageModal
        isOpen={isPackageModalOpen}
        editingPackage={editingPackage}
        onClose={() => setIsPackageModalOpen(false)}
        onSave={handleSavePackage}
      />

      <SaleModal
        isOpen={isSaleModalOpen}
        packages={packages}
        preselectedPackageId={preselectedPkgId}
        onClose={() => setIsSaleModalOpen(false)}
        onRecordSale={handleRecordSale}
      />

      <SnapshotModal
        isOpen={isSnapshotModalOpen}
        snapshot={chatbotSnapshot}
        onClose={() => setIsSnapshotModalOpen(false)}
      />

      <ChatbotDrawer
        isOpen={isChatbotOpen}
        snapshot={chatbotSnapshot}
        onClose={() => setIsChatbotOpen(false)}
      />
    </div>
  );
}
