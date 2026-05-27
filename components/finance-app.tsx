"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Camera,
  CalendarDays,
  Car,
  Check,
  ChevronRight,
  CircleDollarSign,
  Download,
  Gamepad2,
  HeartPulse,
  Home,
  LogOut,
  Moon,
  MoreHorizontal,
  Pencil,
  PieChart,
  Plus,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Target,
  Trash2,
  TrendingUp,
  Utensils,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { Category, Transaction, TransactionType, FinancialGoal } from "@/lib/finance-store";
import { useFinanceStore } from "@/lib/finance-store";
import { cn, formatInputCurrency, formatRupiah, formatShortRupiah, toCurrencyNumber } from "@/lib/utils";

type Tab = "home" | "stats" | "add" | "history" | "profile";

const iconMap: Record<string, LucideIcon> = {
  utensils: Utensils,
  car: Car,
  "shopping-bag": ShoppingBag,
  receipt: Receipt,
  wallet: Wallet,
  "heart-pulse": HeartPulse,
  "gamepad-2": Gamepad2,
  "trending-up": TrendingUp,
};

const navItems: Array<{ id: Tab; label: string; icon: LucideIcon }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "stats", label: "Statistik", icon: BarChart3 },
  { id: "add", label: "Tambah", icon: Plus },
  { id: "history", label: "Riwayat", icon: Receipt },
  { id: "profile", label: "Profil", icon: Settings },
];

const paymentMethods = ["QRIS", "E-wallet", "Bank BCA", "Bank Mandiri", "Kartu debit", "Tunai"];

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function categoryIcon(category?: Category, className?: string) {
  const Icon = category ? iconMap[category.icon] ?? CircleDollarSign : CircleDollarSign;
  return <Icon className={className} aria-hidden="true" />;
}

function makeTrendData(transactions: Transaction[]) {
  return Array.from({ length: 7 }).map((_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toISOString().slice(0, 10);
    const dayTransactions = transactions.filter((item) => item.transactionDate === key);

    return {
      day: date.toLocaleDateString("id-ID", { weekday: "short" }),
      income: dayTransactions.filter((item) => item.type === "income").reduce((sum, item) => sum + item.amount, 0),
      expense: dayTransactions.filter((item) => item.type === "expense").reduce((sum, item) => sum + item.amount, 0),
    };
  });
}

function dateToLocalISO(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function summarizeByCategory(transactions: Transaction[], categories: Category[]) {
  return categories
    .map((category) => {
      const value = transactions
        .filter((item) => item.type === "expense" && item.category === category.name)
        .reduce((sum, item) => sum + item.amount, 0);

      return { name: category.name, value, color: category.color };
    })
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
}

function buildExportRows(transactions: Transaction[]) {
  return transactions
    .slice()
    .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
    .map((transaction) => ({
      Tanggal: new Date(`${transaction.transactionDate}T00:00:00`).toLocaleDateString("id-ID"),
      Jenis: transaction.type === "income" ? "Pemasukan" : "Pengeluaran",
      Kategori: transaction.category,
      Catatan: transaction.note,
      "Metode Pembayaran": transaction.paymentMethod,
      Nominal: transaction.amount,
    }));
}

function downloadBlob(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportTransactionsToExcel(transactions: Transaction[]) {
  const rows = buildExportRows(transactions);
  const tableRows = rows
    .map(
      (row) => `
        <tr>
          <td>${escapeHtml(row.Tanggal)}</td>
          <td>${escapeHtml(row.Jenis)}</td>
          <td>${escapeHtml(row.Kategori)}</td>
          <td>${escapeHtml(row.Catatan)}</td>
          <td>${escapeHtml(row["Metode Pembayaran"])}</td>
          <td>${row.Nominal}</td>
        </tr>`,
    )
    .join("");
  const html = `
    <html>
      <head><meta charset="utf-8" /></head>
      <body>
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Jenis</th>
              <th>Kategori</th>
              <th>Catatan</th>
              <th>Metode Pembayaran</th>
              <th>Nominal</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </body>
    </html>`;

  downloadBlob(
    `finance-planner-${dateToLocalISO(new Date())}.xls`,
    html,
    "application/vnd.ms-excel;charset=utf-8",
  );
}

function exportTransactionsToPdf(transactions: Transaction[], totals: { income: number; expense: number; balance: number }) {
  const rows = buildExportRows(transactions);
  const tableRows = rows
    .map(
      (row) => `
        <tr>
          <td>${escapeHtml(row.Tanggal)}</td>
          <td>${escapeHtml(row.Jenis)}</td>
          <td>${escapeHtml(row.Kategori)}</td>
          <td>${escapeHtml(row.Catatan)}</td>
          <td>${escapeHtml(row["Metode Pembayaran"])}</td>
          <td class="number">${formatRupiah(row.Nominal)}</td>
        </tr>`,
    )
    .join("");
  const printable = window.open("", "_blank", "width=960,height=720");

  if (!printable) return;

  printable.document.write(`
    <!doctype html>
    <html lang="id">
      <head>
        <meta charset="utf-8" />
        <title>Laporan Finance Planner</title>
        <style>
          * { box-sizing: border-box; }
          body { color: #0f172a; font-family: Arial, sans-serif; margin: 32px; }
          h1 { font-size: 24px; margin: 0 0 6px; }
          p { color: #64748b; margin: 0; }
          .summary { display: grid; gap: 12px; grid-template-columns: repeat(3, 1fr); margin: 24px 0; }
          .card { border: 1px solid #e2e8f0; border-radius: 16px; padding: 14px; }
          .label { color: #64748b; font-size: 12px; margin-bottom: 6px; }
          .value { font-size: 18px; font-weight: 700; }
          table { border-collapse: collapse; width: 100%; }
          th { background: #eff6ff; color: #1d4ed8; font-size: 12px; text-align: left; }
          th, td { border-bottom: 1px solid #e2e8f0; padding: 10px 8px; }
          td { font-size: 12px; }
          .number { text-align: right; white-space: nowrap; }
          @media print { body { margin: 18mm; } }
        </style>
      </head>
      <body>
        <h1>Laporan Finance Planner</h1>
        <p>Dicetak pada ${new Date().toLocaleDateString("id-ID", { dateStyle: "long" })}</p>
        <section class="summary">
          <div class="card"><div class="label">Saldo</div><div class="value">${formatRupiah(totals.balance)}</div></div>
          <div class="card"><div class="label">Pemasukan</div><div class="value">${formatRupiah(totals.income)}</div></div>
          <div class="card"><div class="label">Pengeluaran</div><div class="value">${formatRupiah(totals.expense)}</div></div>
        </section>
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Jenis</th>
              <th>Kategori</th>
              <th>Catatan</th>
              <th>Metode</th>
              <th class="number">Nominal</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
        <script>
          window.onload = () => {
            window.print();
            window.onafterprint = () => window.close();
          };
        </script>
      </body>
    </html>
  `);
  printable.document.close();
}

export function FinanceApp() {
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLocalDemoAllowed, setIsLocalDemoAllowed] = useState(false);
  const [authError, setAuthError] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isGoalsModalOpen, setIsGoalsModalOpen] = useState(false);
  const [chartsReady, setChartsReady] = useState(false);
  const [user, setUser] = useState<any>(null);

  const transactions = useFinanceStore((state) => state.transactions);
  const categories = useFinanceStore((state) => state.categories);
  const goals = useFinanceStore((state) => state.goals);
  const loading = useFinanceStore((state) => state.loading);
  const initializeUser = useFinanceStore((state) => state.initializeUser);
  const addTransaction = useFinanceStore((state) => state.addTransaction);
  const updateTransaction = useFinanceStore((state) => state.updateTransaction);
  const deleteTransaction = useFinanceStore((state) => state.deleteTransaction);
  const addGoal = useFinanceStore((state) => state.addGoal);
  const updateGoalDetail = useFinanceStore((state) => state.updateGoalDetail);
  const deleteGoal = useFinanceStore((state) => state.deleteGoal);
  const updateGoalProgress = useFinanceStore((state) => state.updateGoal);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setChartsReady(true));

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const isLocalhost = window.location.hostname === "localhost";
      setIsLocalDemoAllowed(isLocalhost);

      if (!supabase) {
        const isAuthDemo = isLocalhost && localStorage.getItem("finance-planner-demo-session") === "active";
        setIsAuthenticated(isAuthDemo);
        initializeUser();
        return;
      }

      supabase.auth.getSession().then(({ data }) => {
        setIsAuthenticated(Boolean(data.session));
        setUser(data.session?.user ?? null);
        initializeUser();
      });
    });

    const {
      data: { subscription },
    } = supabase?.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(Boolean(session));
      setUser(session?.user ?? null);
      initializeUser();
    }) ?? { data: { subscription: null } };

    return () => {
      cancelAnimationFrame(frame);
      subscription?.unsubscribe();
    };
  }, [initializeUser]);

  const handleLogin = async () => {
    setAuthError("");

    if (supabase) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (!error) return;

      setAuthError(error.message);
      return;
    }

    if (window.location.hostname === "localhost") {
      localStorage.setItem("finance-planner-demo-session", "active");
      setIsAuthenticated(true);
      return;
    }

    setAuthError("Konfigurasi Supabase belum terbaca. Isi environment variables di Vercel lalu redeploy.");
  };

  const handleLogout = () => {
    localStorage.removeItem("finance-planner-demo-session");
    supabase?.auth.signOut();
    setIsAuthenticated(false);
    setActiveTab("home");
  };

  const totals = useMemo(() => {
    const income = transactions.filter((item) => item.type === "income").reduce((sum, item) => sum + item.amount, 0);
    const expense = transactions.filter((item) => item.type === "expense").reduce((sum, item) => sum + item.amount, 0);
    const highestExpense = summarizeByCategory(transactions, categories)[0];

    return {
      income,
      expense,
      balance: income - expense,
      highestExpense,
    };
  }, [categories, transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((item) => typeFilter === "all" || item.type === typeFilter)
      .filter((item) => {
        const normalized = `${item.category} ${item.note} ${item.paymentMethod}`.toLowerCase();
        return normalized.includes(query.toLowerCase());
      })
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
  }, [query, transactions, typeFilter]);

  const expenseCategories = useMemo(() => summarizeByCategory(transactions, categories), [transactions, categories]);
  const trendData = useMemo(() => makeTrendData(transactions), [transactions]);

  const handleAddTransaction = (transaction: Omit<Transaction, "id">) => {
    addTransaction(transaction);
    setActiveTab("home");
  };

  if (!isAuthenticated) {
    return <LoginScreen authError={authError} canUseDemo={isLocalDemoAllowed} onLogin={handleLogin} />;
  }

  if (loading) {
    return (
      <main className="min-h-dvh bg-[#eef6ff] text-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
          <p className="text-sm font-medium text-slate-500 animate-pulse">Memuat data keuangan...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#eef6ff] text-slate-950">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-white shadow-[0_24px_80px_rgba(15,23,42,0.12)]">
        <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/92 px-5 pb-3 pt-[calc(env(safe-area-inset-top)+14px)] backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Selamat siang</p>
              <h1 className="text-xl font-semibold tracking-tight">Finance Planner</h1>
            </div>
            <div className="flex items-center gap-2">
              <button className="grid h-10 w-10 place-items-center rounded-full bg-slate-50 text-slate-700" aria-label="Notifikasi">
                <Bell size={19} />
              </button>
              {user?.user_metadata?.avatar_url ? (
                <img src={user.user_metadata.avatar_url} alt="Avatar" className="h-10 w-10 rounded-full object-cover" />
              ) : (
                <div className="grid h-10 w-10 place-items-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                  {(user?.user_metadata?.full_name || user?.email || "FP").slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
          </div>
        </header>

        <section className="flex-1 overflow-hidden">
          <div className="h-full overflow-y-auto px-5 pb-28 pt-5">
            {activeTab === "home" && (
              <Dashboard
                categories={categories}
                expenseCategories={expenseCategories}
                goals={goals}
                setActiveTab={setActiveTab}
                totals={totals}
                transactions={transactions}
                trendData={trendData}
                chartsReady={chartsReady}
                onGoalsClick={() => setIsGoalsModalOpen(true)}
              />
            )}
            {activeTab === "stats" && (
              <Stats
                chartsReady={chartsReady}
                expenseCategories={expenseCategories}
                totals={totals}
                transactions={transactions}
                trendData={trendData}
              />
            )}
            {activeTab === "add" && (
              <TransactionForm categories={categories} onSubmit={handleAddTransaction} />
            )}
            {activeTab === "history" && (
              <History
                categories={categories}
                filteredTransactions={filteredTransactions}
                query={query}
                setQuery={setQuery}
                setSelectedTransaction={setSelectedTransaction}
                setTypeFilter={setTypeFilter}
                typeFilter={typeFilter}
                onDelete={deleteTransaction}
                onEditClick={(transaction) => setEditingTransaction(transaction)}
              />
            )}
            {activeTab === "profile" && <Profile user={user} onLogout={handleLogout} />}
          </div>
        </section>

        <button
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+86px)] left-1/2 z-40 grid h-14 w-14 -translate-x-1/2 place-items-center rounded-full bg-blue-600 text-white shadow-[0_18px_38px_rgba(37,99,235,0.36)] transition active:scale-95"
          onClick={() => setActiveTab("add")}
          aria-label="Tambah transaksi"
        >
          <Plus size={28} />
        </button>

        <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 border-t border-slate-100 bg-white/96 px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2 backdrop-blur-xl">
          <div className="grid grid-cols-5 items-end">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  className={cn(
                    "flex h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium text-slate-400 transition",
                    active && "text-blue-600",
                    item.id === "add" && "opacity-0",
                  )}
                  onClick={() => setActiveTab(item.id)}
                  aria-label={item.label}
                >
                  <Icon size={21} strokeWidth={active ? 2.5 : 2} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {selectedTransaction && (
          <TransactionDetail
            categories={categories}
            transaction={selectedTransaction}
            onClose={() => setSelectedTransaction(null)}
            onEdit={(transaction) => setEditingTransaction(transaction)}
          />
        )}

        {editingTransaction && (
          <EditTransactionModal
            categories={categories}
            transaction={editingTransaction}
            onClose={() => setEditingTransaction(null)}
            onSubmit={updateTransaction}
          />
        )}

        {isGoalsModalOpen && (
          <GoalsModal
            goals={goals}
            onClose={() => setIsGoalsModalOpen(false)}
            onAdd={addGoal}
            onUpdate={updateGoalDetail}
            onDelete={deleteGoal}
            onAddProgress={updateGoalProgress}
          />
        )}
      </div>
    </main>
  );
}

function LoginScreen({
  authError,
  canUseDemo,
  onLogin,
}: {
  authError: string;
  canUseDemo: boolean;
  onLogin: () => void;
}) {
  return (
    <main className="min-h-dvh bg-[#eef6ff] text-slate-950">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col justify-between bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+28px)] shadow-[0_24px_80px_rgba(15,23,42,0.12)]">
        <section className="pt-8">
          <div className="grid h-16 w-16 place-items-center rounded-[1.5rem] bg-blue-600 text-white shadow-[0_18px_38px_rgba(37,99,235,0.28)]">
            <Wallet size={31} />
          </div>
          <h1 className="mt-8 text-4xl font-semibold tracking-tight">Finance Planner</h1>
          <p className="mt-4 max-w-sm text-base leading-7 text-slate-500">
            Catat pemasukan, pengeluaran, target tabungan, dan insight keuangan harian dalam tampilan mobile yang ringan.
          </p>
        </section>

        <section className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              ["Saldo", "Rp8.1jt"],
              ["Bulan ini", "+Rp6.7jt"],
              ["Goals", "57%"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-3xl border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 text-sm font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <button className="flex h-13 w-full items-center justify-center gap-3 rounded-2xl bg-blue-600 px-5 py-4 text-sm font-semibold text-white shadow-[0_16px_34px_rgba(37,99,235,0.24)]" onClick={onLogin}>
            <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-sm font-bold text-blue-600">G</span>
            {isSupabaseConfigured ? "Masuk dengan Google" : canUseDemo ? "Buka demo lokal" : "Konfigurasi login diperlukan"}
          </button>
          <p className={cn("text-center text-xs leading-5", authError ? "text-red-500" : "text-slate-400")}>
            {authError ||
              (isSupabaseConfigured
                ? "Data akan tersinkron dengan akun Google."
                : canUseDemo
                  ? "Mode demo hanya aktif di localhost."
                  : "Supabase belum terbaca. Isi env Vercel lalu redeploy.")}
          </p>
        </section>
      </div>
    </main>
  );
}

function Dashboard({
  categories,
  expenseCategories,
  goals,
  setActiveTab,
  totals,
  transactions,
  trendData,
  chartsReady,
  onGoalsClick,
}: {
  categories: Category[];
  expenseCategories: Array<{ name: string; value: number; color: string }>;
  goals: FinancialGoal[];
  setActiveTab: (tab: Tab) => void;
  totals: {
    income: number;
    expense: number;
    balance: number;
    highestExpense?: { name: string; value: number; color: string };
  };
  transactions: Transaction[];
  trendData: Array<{ day: string; income: number; expense: number }>;
  chartsReady: boolean;
  onGoalsClick: () => void;
}) {
  return (
    <div className="space-y-5 animate-rise-in">
      <section className="rounded-[2rem] bg-blue-600 p-5 text-white shadow-[0_18px_48px_rgba(37,99,235,0.24)]">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-blue-100">Total saldo</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">{formatRupiah(totals.balance)}</h2>
          </div>
          <ShieldCheck className="text-blue-100" size={24} />
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <MetricPill label="Pemasukan" value={formatShortRupiah(totals.income)} tone="income" />
          <MetricPill label="Pengeluaran" value={formatShortRupiah(totals.expense)} tone="expense" />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <InsightTile
          icon={PieChart}
          label="Terbesar"
          value={totals.highestExpense?.name ?? "Belum ada"}
          caption={totals.highestExpense ? formatRupiah(totals.highestExpense.value) : "Mulai catat"}
        />
        <InsightTile
          icon={Target}
          label="Target aktif"
          value={`${goals.length} target`}
          caption={goals.length > 0
            ? `${Math.round((goals[0].currentAmount / goals[0].targetAmount) * 100)}% ${goals[0].title}`
            : "Belum ada target aktif"
          }
          onClick={onGoalsClick}
        />
      </section>

      <section className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-semibold">Cashflow 7 hari</h3>
            <p className="text-xs text-slate-500">Pemasukan vs pengeluaran</p>
          </div>
          <button className="grid h-9 w-9 place-items-center rounded-full bg-slate-50 text-slate-500" aria-label="Lihat statistik" onClick={() => setActiveTab("stats")}>
            <ArrowRight size={18} />
          </button>
        </div>
        <div className="h-44">
          {chartsReady ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="income" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expense" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                <Tooltip formatter={(value) => formatRupiah(Number(value ?? 0))} contentStyle={{ borderRadius: 16, borderColor: "#e2e8f0" }} />
                <Area type="monotone" dataKey="income" stroke="#22c55e" strokeWidth={3} fill="url(#income)" />
                <Area type="monotone" dataKey="expense" stroke="#3b82f6" strokeWidth={3} fill="url(#expense)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full rounded-2xl bg-slate-50" />
          )}
        </div>
      </section>

      <section className="space-y-3">
        <SectionTitle title="Transaksi terbaru" action="Lihat semua" onClick={() => setActiveTab("history")} />
        {transactions.slice(0, 4).map((transaction) => (
          <TransactionRow key={transaction.id} categories={categories} transaction={transaction} />
        ))}
      </section>

      <section className="space-y-3">
        <SectionTitle title="Kategori pengeluaran" action="Analisis" onClick={() => setActiveTab("stats")} />
        <div className="space-y-3 rounded-3xl border border-slate-100 bg-white p-4 shadow-sm">
          {expenseCategories.slice(0, 4).map((item) => {
            const percent = totals.expense ? Math.round((item.value / totals.expense) * 100) : 0;
            return (
              <div key={item.name}>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-slate-500">{percent}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: item.color }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function TransactionForm({
  categories,
  onSubmit,
}: {
  categories: Category[];
  onSubmit: (transaction: Omit<Transaction, "id">) => void;
}) {
  const [type, setType] = useState<TransactionType>("expense");
  const [amountInput, setAmountInput] = useState("");
  const [category, setCategory] = useState("Makanan");
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("QRIS");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);

  const availableCategories = categories.filter((item) => item.type === type || item.type === "both");
  const displayDate = new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const submit = () => {
    const amount = toCurrencyNumber(amountInput);
    if (!amount) return;

    onSubmit({
      type,
      amount,
      category,
      note: note || (type === "income" ? "Pemasukan baru" : "Pengeluaran baru"),
      paymentMethod,
      transactionDate: date,
    });

    setAmountInput("");
    setNote("");
  };

  return (
    <div className="space-y-5 animate-rise-in">
      <div>
        <p className="text-sm font-medium text-blue-600">Input cepat</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Tambah transaksi</h2>
      </div>

      <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
          {(["expense", "income"] as TransactionType[]).map((item) => (
            <button
              key={item}
              className={cn(
                "h-11 rounded-[14px] text-sm font-semibold transition",
                type === item ? "bg-white text-blue-600 shadow-sm" : "text-slate-500",
              )}
              onClick={() => {
                setType(item);
                setCategory(item === "expense" ? "Makanan" : "Gaji");
              }}
            >
              {item === "expense" ? "Pengeluaran" : "Pemasukan"}
            </button>
          ))}
        </div>

        <label className="mt-5 block text-sm font-medium text-slate-600" htmlFor="amount">
          Nominal
        </label>
        <div className="mt-2 flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-4">
          <span className="text-sm font-semibold text-slate-500">Rp</span>
          <input
            id="amount"
            className="h-16 min-w-0 flex-1 bg-transparent px-3 text-3xl font-semibold tracking-tight outline-none placeholder:text-slate-300"
            inputMode="numeric"
            placeholder="0"
            value={amountInput}
            onChange={(event) => setAmountInput(formatInputCurrency(event.target.value))}
          />
        </div>

        <div className="mt-5 grid grid-cols-4 gap-2">
          {availableCategories.slice(0, 8).map((item) => (
            <button
              key={item.id}
              className={cn(
                "flex h-[78px] flex-col items-center justify-center gap-2 rounded-2xl border text-xs font-medium transition",
                category === item.name ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-100 bg-white text-slate-600",
              )}
              onClick={() => setCategory(item.name)}
            >
              <span className="grid h-8 w-8 place-items-center rounded-full" style={{ backgroundColor: `${item.color}18`, color: item.color }}>
                {categoryIcon(item, "h-4 w-4")}
              </span>
              <span className="max-w-full truncate px-1">{item.name}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-3">
          <input
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-blue-300"
            placeholder="Catatan"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <button
              className="flex h-12 min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-left text-sm font-medium text-slate-700 outline-none transition active:scale-[0.99]"
              onClick={() => setPaymentSheetOpen(true)}
              type="button"
            >
              <span className="truncate">{paymentMethod}</span>
              <ChevronRight className="shrink-0 rotate-90 text-slate-400" size={17} />
            </button>
            <button
              className="flex h-12 min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-left text-sm font-medium text-slate-700 outline-none transition active:scale-[0.99]"
              onClick={() => setDateSheetOpen(true)}
              type="button"
            >
              <span className="truncate">{displayDate}</span>
              <CalendarDays className="shrink-0 text-slate-500" size={17} />
            </button>
          </div>
        </div>

        <button className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-50 text-sm font-semibold text-slate-500">
          <Camera size={18} />
          Foto struk opsional
        </button>

        <button className="mt-4 h-13 w-full rounded-2xl bg-blue-600 px-5 py-4 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(37,99,235,0.22)] active:scale-[0.99]" onClick={submit}>
          Simpan transaksi
        </button>
      </div>

      {paymentSheetOpen && (
        <OptionSheet
          title="Metode pembayaran"
          options={paymentMethods}
          selected={paymentMethod}
          onClose={() => setPaymentSheetOpen(false)}
          onSelect={(method) => {
            setPaymentMethod(method);
            setPaymentSheetOpen(false);
          }}
        />
      )}

      {dateSheetOpen && (
        <DateSheet
          selectedDate={date}
          onClose={() => setDateSheetOpen(false)}
          onSelect={(nextDate) => {
            setDate(nextDate);
            setDateSheetOpen(false);
          }}
        />
      )}
    </div>
  );
}

function OptionSheet({
  title,
  options,
  selected,
  onClose,
  onSelect,
}: {
  title: string;
  options: string[];
  selected: string;
  onClose: () => void;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 px-4 pb-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="w-full max-w-[398px] rounded-[2rem] bg-white p-4 shadow-2xl animate-rise-in" onClick={(event) => event.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200" />
        <h3 className="px-1 text-lg font-semibold tracking-tight">{title}</h3>
        <div className="mt-4 space-y-2">
          {options.map((option) => {
            const active = option === selected;

            return (
              <button
                key={option}
                className={cn(
                  "flex h-12 w-full items-center justify-between rounded-2xl px-4 text-left text-sm font-semibold transition",
                  active ? "bg-blue-50 text-blue-700" : "bg-slate-50 text-slate-700 active:bg-slate-100",
                )}
                onClick={() => onSelect(option)}
                type="button"
              >
                {option}
                {active && <Check size={18} />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DateSheet({
  selectedDate,
  onClose,
  onSelect,
}: {
  selectedDate: string;
  onClose: () => void;
  onSelect: (value: string) => void;
}) {
  const selected = new Date(`${selectedDate}T00:00:00`);
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const monthLabel = selected.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const cells = [
    ...Array.from({ length: startOffset }, (_, index) => ({ key: `empty-${index}`, day: 0 })),
    ...Array.from({ length: daysInMonth }, (_, index) => ({ key: `day-${index + 1}`, day: index + 1 })),
  ];
  const quickDates = [
    { label: "Hari ini", offset: 0 },
    { label: "Kemarin", offset: -1 },
    { label: "7 hari lalu", offset: -7 },
  ].map((item) => {
    const date = new Date();
    date.setDate(date.getDate() + item.offset);
    return { label: item.label, value: dateToLocalISO(date) };
  });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 px-4 pb-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="w-full max-w-[398px] rounded-[2rem] bg-white p-4 shadow-2xl animate-rise-in" onClick={(event) => event.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200" />
        <div className="flex items-center justify-between px-1">
          <div>
            <p className="text-xs font-medium text-blue-600">Tanggal transaksi</p>
            <h3 className="mt-1 text-lg font-semibold tracking-tight">{monthLabel}</h3>
          </div>
          <CalendarDays className="text-slate-400" size={22} />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {quickDates.map((item) => (
            <button
              key={item.label}
              className={cn(
                "h-10 rounded-2xl text-xs font-semibold",
                item.value === selectedDate ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600",
              )}
              onClick={() => onSelect(item.value)}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-400">
          {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((day) => (
            <span key={day} className="py-1">
              {day}
            </span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            if (!cell.day) return <span key={cell.key} className="h-10" />;

            const value = dateToLocalISO(new Date(year, month, cell.day));
            const active = value === selectedDate;

            return (
              <button
                key={cell.key}
                className={cn(
                  "grid h-10 place-items-center rounded-2xl text-sm font-semibold transition",
                  active ? "bg-blue-600 text-white shadow-[0_10px_20px_rgba(37,99,235,0.22)]" : "text-slate-700 active:bg-slate-100",
                )}
                onClick={() => onSelect(value)}
                type="button"
              >
                {cell.day}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function History({
  categories,
  filteredTransactions,
  query,
  setQuery,
  setSelectedTransaction,
  setTypeFilter,
  typeFilter,
  onDelete,
  onEditClick,
}: {
  categories: Category[];
  filteredTransactions: Transaction[];
  query: string;
  setQuery: (query: string) => void;
  setSelectedTransaction: (transaction: Transaction) => void;
  setTypeFilter: (type: "all" | TransactionType) => void;
  typeFilter: "all" | TransactionType;
  onDelete: (id: string) => void;
  onEditClick: (transaction: Transaction) => void;
}) {
  return (
    <div className="space-y-5 animate-rise-in">
      <div>
        <p className="text-sm font-medium text-blue-600">Realtime search</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Riwayat transaksi</h2>
      </div>

      <div className="sticky top-0 z-20 space-y-3 bg-white pb-2">
        <div className="flex h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4">
          <Search className="text-slate-400" size={18} />
          <input className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Cari kategori, catatan, metode" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            ["all", "Semua"],
            ["income", "Masuk"],
            ["expense", "Keluar"],
          ].map(([id, label]) => (
            <button key={id} className={cn("h-10 rounded-2xl text-sm font-semibold", typeFilter === id ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500")} onClick={() => setTypeFilter(id as "all" | TransactionType)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filteredTransactions.map((transaction) => (
          <div key={transaction.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-3xl border border-slate-100 bg-white p-3 shadow-sm">
            <button className="min-w-0 text-left" onClick={() => setSelectedTransaction(transaction)}>
              <TransactionRow categories={categories} transaction={transaction} compact />
            </button>
            <button className="grid h-10 w-10 place-items-center rounded-full bg-blue-50 text-blue-600" aria-label="Edit transaksi" onClick={() => onEditClick(transaction)}>
              <Pencil size={17} />
            </button>
            <button className="grid h-10 w-10 place-items-center rounded-full bg-red-50 text-red-500" aria-label="Hapus transaksi" onClick={() => onDelete(transaction.id)}>
              <Trash2 size={17} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stats({
  chartsReady,
  expenseCategories,
  totals,
  transactions,
  trendData,
}: {
  chartsReady: boolean;
  expenseCategories: Array<{ name: string; value: number; color: string }>;
  totals: { income: number; expense: number; balance: number };
  transactions: Transaction[];
  trendData: Array<{ day: string; income: number; expense: number }>;
}) {
  const averageExpense = trendData.reduce((sum, item) => sum + item.expense, 0) / Math.max(1, trendData.length);

  return (
    <div className="space-y-5 animate-rise-in">
      <div>
        <p className="text-sm font-medium text-blue-600">Report bulanan</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Statistik</h2>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <InsightTile icon={ArrowUpRight} label="Pemasukan" value={formatShortRupiah(totals.income)} caption="Bulan berjalan" />
        <InsightTile icon={ArrowDownLeft} label="Rata-rata" value={formatShortRupiah(averageExpense)} caption="Pengeluaran harian" />
      </div>

      <section className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm">
        <h3 className="font-semibold">Tren pengeluaran</h3>
        <div className="mt-4 h-48">
          {chartsReady ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                <Tooltip formatter={(value) => formatRupiah(Number(value ?? 0))} cursor={{ fill: "#f1f5f9" }} contentStyle={{ borderRadius: 16, borderColor: "#e2e8f0" }} />
                <Bar dataKey="expense" radius={[10, 10, 4, 4]} fill="#3b82f6" />
                <Bar dataKey="income" radius={[10, 10, 4, 4]} fill="#22c55e" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full rounded-2xl bg-slate-50" />
          )}
        </div>
      </section>

      <section className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm">
        <h3 className="font-semibold">Kategori paling boros</h3>
        <div className="mt-4 h-56">
          {chartsReady ? (
            <ResponsiveContainer width="100%" height="100%">
              <RechartsPieChart>
                <Pie data={expenseCategories} dataKey="value" innerRadius={54} outerRadius={86} paddingAngle={4}>
                  {expenseCategories.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatRupiah(Number(value ?? 0))} contentStyle={{ borderRadius: 16, borderColor: "#e2e8f0" }} />
              </RechartsPieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full rounded-2xl bg-slate-50" />
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {expenseCategories.slice(0, 4).map((item) => (
            <div key={item.name} className="flex items-center gap-2 text-xs text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="truncate">{item.name}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <button
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-slate-100 text-sm font-semibold text-slate-600 transition active:scale-[0.99]"
          onClick={() => exportTransactionsToPdf(transactions, totals)}
          type="button"
        >
          <Download size={17} />
          PDF
        </button>
        <button
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-slate-100 text-sm font-semibold text-slate-600 transition active:scale-[0.99]"
          onClick={() => exportTransactionsToExcel(transactions)}
          type="button"
        >
          <Download size={17} />
          Excel
        </button>
      </div>
    </div>
  );
}

function Profile({ user, onLogout }: { user: any; onLogout: () => void }) {
  const isSupabase = isSupabaseConfigured;
  const fullName = user?.user_metadata?.full_name || user?.email || "Finance Planner User";
  const avatarUrl = user?.user_metadata?.avatar_url;

  return (
    <div className="space-y-5 animate-rise-in">
      <section className="rounded-3xl bg-slate-950 p-5 text-white">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Avatar" className="h-16 w-16 rounded-full object-cover" />
          ) : (
            <div className="grid h-16 w-16 place-items-center rounded-full bg-blue-600 text-lg font-semibold">
              {fullName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-semibold">{fullName}</h2>
            <p className="mt-1 text-sm text-slate-300">
              {isSupabase && user ? "Terhubung dengan Google" : "Demo lokal, set Supabase env untuk sinkronisasi"}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <SettingRow icon={ShieldCheck} title="Login Google" caption="Session persistence via Supabase" active />
        <SettingRow icon={Moon} title="Dark mode" caption="Preferensi tema aplikasi" />
        <SettingRow icon={Download} title="Backup dan export data" caption="PDF, Excel, dan salinan data" />
        <SettingRow icon={LogOut} title="Logout" caption="Keluar dari akun Google" danger onClick={onLogout} />
      </section>
    </div>
  );
}

function TransactionDetail({
  categories,
  transaction,
  onClose,
  onEdit,
}: {
  categories: Category[];
  transaction: Transaction;
  onClose: () => void;
  onEdit: (transaction: Transaction) => void;
}) {
  const category = categories.find((item) => item.name === transaction.category);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 px-4 pb-4" onClick={onClose}>
      <div className="w-full max-w-[398px] rounded-[2rem] bg-white p-5 shadow-2xl animate-rise-in" onClick={(event) => event.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200" />
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl" style={{ backgroundColor: `${category?.color ?? "#3b82f6"}18`, color: category?.color ?? "#3b82f6" }}>
            {categoryIcon(category, "h-5 w-5")}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-semibold">{transaction.note}</h3>
            <p className="text-sm text-slate-500">{transaction.category}</p>
          </div>
          <button className="grid h-9 w-9 place-items-center rounded-full bg-slate-100" onClick={onClose} aria-label="Tutup detail">
            <Check size={17} />
          </button>
        </div>
        <dl className="mt-5 space-y-3 text-sm">
          <DetailLine label="Nominal" value={formatRupiah(transaction.amount)} />
          <DetailLine label="Jenis" value={transaction.type === "income" ? "Pemasukan" : "Pengeluaran"} />
          <DetailLine label="Metode" value={transaction.paymentMethod} />
          <DetailLine label="Tanggal" value={new Date(transaction.transactionDate).toLocaleDateString("id-ID", { dateStyle: "long" })} />
        </dl>
        <button 
          className="mt-5 w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition active:scale-[0.98]"
          onClick={() => {
            onEdit(transaction);
            onClose();
          }}
        >
          Edit Transaksi
        </button>
      </div>
    </div>
  );
}

function MetricPill({ label, value, tone }: { label: string; value: string; tone: "income" | "expense" }) {
  const Icon = tone === "income" ? ArrowUpRight : ArrowDownLeft;

  return (
    <div className="rounded-2xl bg-white/12 p-3">
      <div className="mb-2 flex items-center gap-2 text-xs text-blue-100">
        <Icon size={15} />
        {label}
      </div>
      <p className="text-lg font-semibold">{value}</p>
    </div>
  );
}

function InsightTile({ 
  icon: Icon, 
  label, 
  value, 
  caption, 
  onClick 
}: { 
  icon: LucideIcon; 
  label: string; 
  value: string; 
  caption: string; 
  onClick?: () => void; 
}) {
  const Component = onClick ? "button" : "div";
  return (
    <Component 
      className={cn(
        "rounded-3xl border border-slate-100 bg-white p-4 shadow-sm text-left w-full",
        onClick && "transition active:scale-[0.98] hover:bg-slate-50 cursor-pointer"
      )}
      onClick={onClick}
      type={onClick ? "button" : undefined}
    >
      <div className="mb-4 grid h-10 w-10 place-items-center rounded-2xl bg-blue-50 text-blue-600">
        <Icon size={19} />
      </div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <h3 className="mt-1 truncate text-lg font-semibold">{value}</h3>
      <p className="mt-1 truncate text-xs text-slate-400">{caption}</p>
    </Component>
  );
}

function SectionTitle({ title, action, onClick }: { title: string; action: string; onClick: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="font-semibold">{title}</h3>
      <button className="flex items-center gap-1 text-xs font-semibold text-blue-600" onClick={onClick}>
        {action}
        <ChevronRight size={14} />
      </button>
    </div>
  );
}

function TransactionRow({ categories, transaction, compact = false }: { categories: Category[]; transaction: Transaction; compact?: boolean }) {
  const category = categories.find((item) => item.name === transaction.category);

  return (
    <div className={cn("flex items-center gap-3 rounded-3xl border border-slate-100 bg-white p-3 shadow-sm", compact && "border-0 p-0 shadow-none")}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${category?.color ?? "#3b82f6"}18`, color: category?.color ?? "#3b82f6" }}>
        {categoryIcon(category, "h-5 w-5")}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{transaction.note}</p>
        <p className="truncate text-xs text-slate-500">{transaction.category} - {transaction.paymentMethod}</p>
      </div>
      <div className="text-right">
        <p className={cn("text-sm font-semibold", transaction.type === "income" ? "text-emerald-600" : "text-slate-950")}>
          {transaction.type === "income" ? "+" : "-"}{formatRupiah(transaction.amount)}
        </p>
        <p className="text-xs text-slate-400">{new Date(transaction.transactionDate).toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}</p>
      </div>
    </div>
  );
}

function SettingRow({ icon: Icon, title, caption, active, danger, onClick }: { icon: LucideIcon; title: string; caption: string; active?: boolean; danger?: boolean; onClick?: () => void }) {
  return (
    <button className="flex w-full items-center gap-3 rounded-3xl border border-slate-100 bg-white p-4 text-left shadow-sm" onClick={onClick}>
      <span className={cn("grid h-11 w-11 place-items-center rounded-2xl bg-slate-100 text-slate-600", active && "bg-blue-50 text-blue-600", danger && "bg-red-50 text-red-500")}>
        <Icon size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="mt-1 block truncate text-xs text-slate-500">{caption}</span>
      </span>
      <MoreHorizontal className="text-slate-300" size={19} />
    </button>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

// Appended Helper Components for New Features
function EditTransactionModal({
  categories,
  transaction,
  onClose,
  onSubmit,
}: {
  categories: Category[];
  transaction: Transaction;
  onClose: () => void;
  onSubmit: (id: string, updated: Omit<Transaction, "id">) => Promise<void>;
}) {
  const [type, setType] = useState<TransactionType>(transaction.type);
  const [amountInput, setAmountInput] = useState(formatInputCurrency(String(transaction.amount)));
  const [category, setCategory] = useState(transaction.category);
  const [note, setNote] = useState(transaction.note);
  const [paymentMethod, setPaymentMethod] = useState(transaction.paymentMethod);
  const [date, setDate] = useState(transaction.transactionDate);
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);

  const availableCategories = categories.filter((item) => item.type === type || item.type === "both");
  const displayDate = new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const submit = async () => {
    const amount = toCurrencyNumber(amountInput);
    if (!amount) return;

    await onSubmit(transaction.id, {
      type,
      amount,
      category,
      note: note || (type === "income" ? "Pemasukan" : "Pengeluaran"),
      paymentMethod,
      transactionDate: date,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 px-4 pb-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="w-full max-w-[398px] rounded-[2rem] bg-white p-5 shadow-2xl animate-rise-in max-h-[90dvh] overflow-y-auto" onClick={(event) => event.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200" />
        
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold tracking-tight text-slate-900 font-sans">Edit Transaksi</h3>
          <button className="text-sm font-semibold text-slate-400 hover:text-slate-600" onClick={onClose}>
            Batal
          </button>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-2 shadow-sm space-y-4">
          <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
            {(["expense", "income"] as TransactionType[]).map((item) => (
              <button
                key={item}
                className={cn(
                  "h-11 rounded-[14px] text-sm font-semibold transition",
                  type === item ? "bg-white text-blue-600 shadow-sm" : "text-slate-500",
                )}
                onClick={() => {
                  setType(item);
                  setCategory(item === "expense" ? "Makanan" : "Gaji");
                }}
              >
                {item === "expense" ? "Pengeluaran" : "Pemasukan"}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1" htmlFor="edit-amount">Nominal</label>
            <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-4">
              <span className="text-sm font-semibold text-slate-500">Rp</span>
              <input
                id="edit-amount"
                className="h-14 min-w-0 flex-1 bg-transparent px-3 text-2xl font-semibold tracking-tight outline-none placeholder:text-slate-300"
                inputMode="numeric"
                placeholder="0"
                value={amountInput}
                onChange={(event) => setAmountInput(formatInputCurrency(event.target.value))}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Kategori</label>
            <div className="grid grid-cols-4 gap-2">
              {availableCategories.slice(0, 8).map((item) => (
                <button
                  key={item.id}
                  className={cn(
                    "flex h-[74px] flex-col items-center justify-center gap-1.5 rounded-2xl border text-[11px] font-medium transition",
                    category === item.name ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-100 bg-white text-slate-600",
                  )}
                  onClick={() => setCategory(item.name)}
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full" style={{ backgroundColor: `${item.color}18`, color: item.color }}>
                    {categoryIcon(item, "h-3.5 w-3.5")}
                  </span>
                  <span className="max-w-full truncate px-1">{item.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1" htmlFor="edit-note">Catatan</label>
              <input
                id="edit-note"
                className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-blue-300"
                placeholder="Catatan transaksi"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Metode</label>
                <button
                  className="flex h-12 w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-left text-sm font-medium text-slate-700 outline-none transition active:scale-[0.99]"
                  onClick={() => setPaymentSheetOpen(true)}
                  type="button"
                >
                  <span className="truncate">{paymentMethod}</span>
                  <ChevronRight className="shrink-0 rotate-90 text-slate-400" size={17} />
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Tanggal</label>
                <button
                  className="flex h-12 w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-left text-sm font-medium text-slate-700 outline-none transition active:scale-[0.99]"
                  onClick={() => setDateSheetOpen(true)}
                  type="button"
                >
                  <span className="truncate">{displayDate}</span>
                  <CalendarDays className="shrink-0 text-slate-500" size={17} />
                </button>
              </div>
            </div>
          </div>

          <button className="h-13 w-full rounded-2xl bg-blue-600 px-5 py-4 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(37,99,235,0.22)] active:scale-[0.99] mt-4" onClick={submit}>
            Simpan Perubahan
          </button>
        </div>

        {paymentSheetOpen && (
          <OptionSheet
            title="Metode pembayaran"
            options={paymentMethods}
            selected={paymentMethod}
            onClose={() => setPaymentSheetOpen(false)}
            onSelect={(method) => {
              setPaymentMethod(method);
              setPaymentSheetOpen(false);
            }}
          />
        )}

        {dateSheetOpen && (
          <DateSheet
            selectedDate={date}
            onClose={() => setDateSheetOpen(false)}
            onSelect={(nextDate) => {
              setDate(nextDate);
              setDateSheetOpen(false);
            }}
          />
        )}
      </div>
    </div>
  );
}

function GoalsModal({
  goals,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
  onAddProgress,
}: {
  goals: FinancialGoal[];
  onClose: () => void;
  onAdd: (goal: Omit<FinancialGoal, "id">) => Promise<void>;
  onUpdate: (id: string, goal: Partial<Omit<FinancialGoal, "id">>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAddProgress: (id: string, amount: number) => Promise<void>;
}) {
  const [formMode, setFormMode] = useState<"list" | "add" | "edit" | "deposit">("list");
  const [selectedGoal, setSelectedGoal] = useState<FinancialGoal | null>(null);

  // Form Fields
  const [title, setTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [currentAmount, setCurrentAmount] = useState("");
  const [deadline, setDeadline] = useState("");
  const [depositAmount, setDepositAmount] = useState("");

  const resetForm = () => {
    setTitle("");
    setTargetAmount("");
    setCurrentAmount("");
    setDeadline("");
    setDepositAmount("");
    setSelectedGoal(null);
  };

  const handleOpenAdd = () => {
    resetForm();
    setFormMode("add");
  };

  const handleOpenEdit = (goal: FinancialGoal) => {
    setSelectedGoal(goal);
    setTitle(goal.title);
    setTargetAmount(formatInputCurrency(String(goal.targetAmount)));
    setCurrentAmount(formatInputCurrency(String(goal.currentAmount)));
    setDeadline(goal.deadline);
    setFormMode("edit");
  };

  const handleOpenDeposit = (goal: FinancialGoal) => {
    setSelectedGoal(goal);
    setDepositAmount("");
    setFormMode("deposit");
  };

  const handleSubmitAdd = async () => {
    const target = toCurrencyNumber(targetAmount);
    const current = toCurrencyNumber(currentAmount);
    if (!title || !target) return;

    await onAdd({
      title,
      targetAmount: target,
      currentAmount: current,
      deadline,
    });
    setFormMode("list");
    resetForm();
  };

  const handleSubmitEdit = async () => {
    if (!selectedGoal) return;
    const target = toCurrencyNumber(targetAmount);
    const current = toCurrencyNumber(currentAmount);
    if (!title || !target) return;

    await onUpdate(selectedGoal.id, {
      title,
      targetAmount: target,
      currentAmount: current,
      deadline,
    });
    setFormMode("list");
    resetForm();
  };

  const handleSubmitDeposit = async () => {
    if (!selectedGoal) return;
    const amount = toCurrencyNumber(depositAmount);
    if (!amount) return;

    const newAmount = selectedGoal.currentAmount + amount;
    await onAddProgress(selectedGoal.id, newAmount);
    setFormMode("list");
    resetForm();
  };

  const handleDelete = async (id: string) => {
    if (confirm("Apakah Anda yakin ingin menghapus target ini?")) {
      await onDelete(id);
      if (selectedGoal?.id === id) {
        resetForm();
        setFormMode("list");
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 px-4 pb-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="w-full max-w-[398px] rounded-[2rem] bg-white p-5 shadow-2xl animate-rise-in max-h-[85dvh] flex flex-col" onClick={(event) => event.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full bg-slate-200" />
        
        {formMode === "list" && (
          <div className="flex flex-col flex-1 overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold tracking-tight text-slate-900">Target Tabungan (Goals)</h3>
              <button 
                className="flex h-8 items-center gap-1 rounded-full bg-blue-50 px-3 text-xs font-semibold text-blue-600"
                onClick={handleOpenAdd}
              >
                <Plus size={14} />
                Tambah
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {goals.length === 0 ? (
                <div className="py-8 text-center text-slate-400">
                  <Target className="mx-auto text-slate-300 mb-2" size={32} />
                  <p className="text-sm">Belum ada target tabungan.</p>
                  <p className="text-xs">Buat target pertama Anda untuk mulai menabung!</p>
                </div>
              ) : (
                goals.map((goal) => {
                  const percent = goal.targetAmount ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0;
                  return (
                    <div key={goal.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold text-sm text-slate-900">{goal.title}</h4>
                          <p className="text-xs text-slate-500">
                            Tenggat: {goal.deadline ? new Date(goal.deadline).toLocaleDateString("id-ID", { dateStyle: "medium" }) : "Tidak ada"}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <button 
                            className="grid h-7 w-7 place-items-center rounded-full bg-white text-slate-500 shadow-sm transition hover:text-blue-600" 
                            title="Edit"
                            onClick={() => handleOpenEdit(goal)}
                          >
                            <Pencil size={12} />
                          </button>
                          <button 
                            className="grid h-7 w-7 place-items-center rounded-full bg-white text-slate-500 shadow-sm transition hover:text-red-500" 
                            title="Hapus"
                            onClick={() => handleDelete(goal.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-600">{formatRupiah(goal.currentAmount)}</span>
                          <span className="text-slate-400">dari {formatRupiah(goal.targetAmount)}</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-blue-600 transition-all duration-300" style={{ width: `${percent}%` }} />
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>Progress</span>
                          <span>{percent}%</span>
                        </div>
                      </div>

                      <button 
                        className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition active:scale-[0.98]"
                        onClick={() => handleOpenDeposit(goal)}
                      >
                        + Tambah Tabungan
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <button 
              className="mt-4 w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-sm font-semibold transition"
              onClick={onClose}
            >
              Tutup
            </button>
          </div>
        )}

        {(formMode === "add" || formMode === "edit") && (
          <div className="flex flex-col">
            <h3 className="text-lg font-semibold tracking-tight text-slate-900 mb-4">
              {formMode === "add" ? "Tambah Target Baru" : "Edit Target Tabungan"}
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1" htmlFor="goal-title">Nama Target</label>
                <input
                  id="goal-title"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-300"
                  placeholder="Contoh: Dana Darurat, Beli HP"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1" htmlFor="goal-target">Nominal Sasaran (Target)</label>
                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3">
                  <span className="text-xs font-semibold text-slate-400">Rp</span>
                  <input
                    id="goal-target"
                    className="h-11 min-w-0 flex-1 bg-transparent px-2 text-sm font-semibold outline-none"
                    inputMode="numeric"
                    placeholder="0"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(formatInputCurrency(e.target.value))}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1" htmlFor="goal-current">Tabungan Saat Ini (Saldo Awal)</label>
                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3">
                  <span className="text-xs font-semibold text-slate-400">Rp</span>
                  <input
                    id="goal-current"
                    className="h-11 min-w-0 flex-1 bg-transparent px-2 text-sm font-semibold outline-none"
                    inputMode="numeric"
                    placeholder="0"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(formatInputCurrency(e.target.value))}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1" htmlFor="goal-deadline">Tenggat Waktu</label>
                <input
                  id="goal-deadline"
                  type="date"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-300"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button 
                className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition"
                onClick={() => setFormMode("list")}
              >
                Batal
              </button>
              <button 
                className="py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition"
                onClick={formMode === "add" ? handleSubmitAdd : handleSubmitEdit}
              >
                Simpan
              </button>
            </div>
          </div>
        )}

        {formMode === "deposit" && selectedGoal && (
          <div className="flex flex-col">
            <h3 className="text-lg font-semibold tracking-tight text-slate-900 mb-2">Tambah Tabungan</h3>
            <p className="text-xs text-slate-500 mb-4">Masukkan nominal uang yang ingin Anda tabung untuk target: <strong className="text-slate-700">{selectedGoal.title}</strong></p>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1" htmlFor="goal-deposit">Nominal Tabungan</label>
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3">
                <span className="text-xs font-semibold text-slate-400">Rp</span>
                <input
                  id="goal-deposit"
                  className="h-12 min-w-0 flex-1 bg-transparent px-2 text-base font-semibold outline-none"
                  inputMode="numeric"
                  placeholder="0"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(formatInputCurrency(e.target.value))}
                  autoFocus
                />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button 
                className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition"
                onClick={() => setFormMode("list")}
              >
                Batal
              </button>
              <button 
                className="py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition"
                onClick={handleSubmitDeposit}
              >
                Simpan
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
