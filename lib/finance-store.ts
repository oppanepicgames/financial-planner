"use client";

import { create } from "zustand";

export type TransactionType = "income" | "expense";

export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TransactionType | "both";
};

export type Transaction = {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  paymentMethod: string;
  receiptUrl?: string;
  transactionDate: string;
};

export type FinancialGoal = {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
};

type FinanceState = {
  categories: Category[];
  transactions: Transaction[];
  goals: FinancialGoal[];
  addTransaction: (transaction: Omit<Transaction, "id">) => void;
  updateTransaction: (id: string, transaction: Partial<Omit<Transaction, "id">>) => void;
  deleteTransaction: (id: string) => void;
  addCategory: (category: Omit<Category, "id">) => void;
  updateGoal: (id: string, amount: number) => void;
};

const today = new Date();
const isoDate = (offset: number) => {
  const date = new Date(today);
  date.setDate(today.getDate() - offset);
  return date.toISOString().slice(0, 10);
};

export const defaultCategories: Category[] = [
  { id: "food", name: "Makanan", icon: "utensils", color: "#3b82f6", type: "expense" },
  { id: "transport", name: "Transportasi", icon: "car", color: "#06b6d4", type: "expense" },
  { id: "shopping", name: "Belanja", icon: "shopping-bag", color: "#8b5cf6", type: "expense" },
  { id: "bills", name: "Tagihan", icon: "receipt", color: "#f59e0b", type: "expense" },
  { id: "salary", name: "Gaji", icon: "wallet", color: "#22c55e", type: "income" },
  { id: "health", name: "Kesehatan", icon: "heart-pulse", color: "#ef4444", type: "expense" },
  { id: "entertainment", name: "Hiburan", icon: "gamepad-2", color: "#ec4899", type: "expense" },
  { id: "investment", name: "Investasi", icon: "trending-up", color: "#14b8a6", type: "both" },
];

const seedTransactions: Transaction[] = [
  {
    id: "trx-1",
    type: "income",
    amount: 8_750_000,
    category: "Gaji",
    note: "Gaji bulanan",
    paymentMethod: "Bank BCA",
    transactionDate: isoDate(2),
  },
  {
    id: "trx-2",
    type: "expense",
    amount: 185_000,
    category: "Makanan",
    note: "Belanja makan mingguan",
    paymentMethod: "QRIS",
    transactionDate: isoDate(1),
  },
  {
    id: "trx-3",
    type: "expense",
    amount: 320_000,
    category: "Transportasi",
    note: "Bensin dan parkir",
    paymentMethod: "E-wallet",
    transactionDate: isoDate(3),
  },
  {
    id: "trx-4",
    type: "expense",
    amount: 925_000,
    category: "Tagihan",
    note: "Internet dan listrik",
    paymentMethod: "Bank Mandiri",
    transactionDate: isoDate(5),
  },
  {
    id: "trx-5",
    type: "income",
    amount: 1_450_000,
    category: "Investasi",
    note: "Dividen dan freelance kecil",
    paymentMethod: "Bank Jago",
    transactionDate: isoDate(7),
  },
  {
    id: "trx-6",
    type: "expense",
    amount: 480_000,
    category: "Belanja",
    note: "Kebutuhan rumah",
    paymentMethod: "Kartu debit",
    transactionDate: isoDate(8),
  },
  {
    id: "trx-7",
    type: "expense",
    amount: 150_000,
    category: "Hiburan",
    note: "Streaming dan kopi",
    paymentMethod: "E-wallet",
    transactionDate: isoDate(9),
  },
];

export const useFinanceStore = create<FinanceState>((set) => ({
  categories: defaultCategories,
  transactions: seedTransactions,
  goals: [
    {
      id: "goal-1",
      title: "Dana darurat",
      targetAmount: 20_000_000,
      currentAmount: 11_500_000,
      deadline: "2026-12-31",
    },
    {
      id: "goal-2",
      title: "Laptop kerja",
      targetAmount: 15_000_000,
      currentAmount: 7_250_000,
      deadline: "2026-09-30",
    },
  ],
  addTransaction: (transaction) =>
    set((state) => ({
      transactions: [{ ...transaction, id: crypto.randomUUID() }, ...state.transactions],
    })),
  updateTransaction: (id, transaction) =>
    set((state) => ({
      transactions: state.transactions.map((item) =>
        item.id === id ? { ...item, ...transaction } : item,
      ),
    })),
  deleteTransaction: (id) =>
    set((state) => ({
      transactions: state.transactions.filter((item) => item.id !== id),
    })),
  addCategory: (category) =>
    set((state) => ({
      categories: [{ ...category, id: crypto.randomUUID() }, ...state.categories],
    })),
  updateGoal: (id, amount) =>
    set((state) => ({
      goals: state.goals.map((goal) =>
        goal.id === id ? { ...goal, currentAmount: Math.min(goal.targetAmount, amount) } : goal,
      ),
    })),
}));
