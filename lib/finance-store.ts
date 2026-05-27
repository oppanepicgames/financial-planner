"use client";

import { create } from "zustand";
import { supabase } from "./supabase";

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
  loading: boolean;
  isDemo: boolean;
  initializeUser: () => Promise<void>;
  addTransaction: (transaction: Omit<Transaction, "id">) => Promise<void>;
  updateTransaction: (id: string, transaction: Partial<Omit<Transaction, "id">>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  addCategory: (category: Omit<Category, "id">) => Promise<void>;
  updateGoal: (id: string, amount: number) => Promise<void>;
  addGoal: (goal: Omit<FinancialGoal, "id">) => Promise<void>;
  updateGoalDetail: (id: string, goal: Partial<Omit<FinancialGoal, "id">>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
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

// Helper to map DB row to TS types
function mapDbTransaction(dbTx: any): Transaction {
  return {
    id: dbTx.id,
    type: dbTx.type,
    amount: Number(dbTx.amount),
    category: dbTx.category,
    note: dbTx.note || "",
    paymentMethod: dbTx.payment_method || "",
    receiptUrl: dbTx.receipt_url || undefined,
    transactionDate: dbTx.transaction_date,
  };
}

function mapDbGoal(dbGoal: any): FinancialGoal {
  return {
    id: dbGoal.id,
    title: dbGoal.title,
    targetAmount: Number(dbGoal.target_amount),
    currentAmount: Number(dbGoal.current_amount),
    deadline: dbGoal.deadline || "",
  };
}

function mapDbCategory(dbCat: any): Category {
  return {
    id: dbCat.id,
    name: dbCat.name,
    icon: dbCat.icon,
    color: dbCat.color,
    type: dbCat.type || "expense",
  };
}

export const useFinanceStore = create<FinanceState>((set, get) => ({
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
  loading: false,
  isDemo: true,

  initializeUser: async () => {
    if (!supabase) {
      set({ loading: false, isDemo: true });
      return;
    }

    set({ loading: true });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const userId = session.user.id;

        // 1. Fetch categories
        let { data: dbCategories } = await supabase
          .from("categories")
          .select("*")
          .order("created_at", { ascending: true });

        // If categories are empty, seed default ones
        if (!dbCategories || dbCategories.length === 0) {
          const defaultToInsert = defaultCategories.map((cat) => ({
            user_id: userId,
            name: cat.name,
            icon: cat.icon,
            color: cat.color,
            type: cat.type,
          }));

          const { data: inserted } = await supabase
            .from("categories")
            .insert(defaultToInsert)
            .select();

          if (inserted) {
            dbCategories = inserted;
          }
        }

        // 2. Fetch transactions
        const { data: dbTransactions } = await supabase
          .from("transactions")
          .select("*")
          .order("transaction_date", { ascending: false });

        // 3. Fetch goals
        const { data: dbGoals } = await supabase
          .from("financial_goals")
          .select("*")
          .order("created_at", { ascending: true });

        set({
          categories: dbCategories ? dbCategories.map(mapDbCategory) : defaultCategories,
          transactions: dbTransactions ? dbTransactions.map(mapDbTransaction) : [],
          goals: dbGoals ? dbGoals.map(mapDbGoal) : [],
          isDemo: false,
          loading: false,
        });
      } else {
        // Not logged in -> Local Guest Demo
        set({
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
          isDemo: true,
          loading: false,
        });
      }
    } catch (e) {
      console.error("Error initializing user data:", e);
      set({ loading: false });
    }
  },

  addTransaction: async (transaction) => {
    if (supabase && !get().isDemo) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data, error } = await supabase
            .from("transactions")
            .insert({
              user_id: user.id,
              type: transaction.type,
              amount: transaction.amount,
              category: transaction.category,
              note: transaction.note,
              payment_method: transaction.paymentMethod,
              transaction_date: transaction.transactionDate,
            })
            .select();

          if (error) throw error;
          if (data && data[0]) {
            set((state) => ({
              transactions: [mapDbTransaction(data[0]), ...state.transactions],
            }));
            return;
          }
        }
      } catch (e) {
        console.error("Failed to add transaction in Supabase:", e);
      }
    }

    // Local fallback
    set((state) => ({
      transactions: [{ ...transaction, id: crypto.randomUUID() }, ...state.transactions],
    }));
  },

  updateTransaction: async (id, transaction) => {
    if (supabase && !get().isDemo) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data, error } = await supabase
            .from("transactions")
            .update({
              type: transaction.type,
              amount: transaction.amount,
              category: transaction.category,
              note: transaction.note,
              payment_method: transaction.paymentMethod,
              transaction_date: transaction.transactionDate,
            })
            .eq("id", id)
            .select();

          if (error) throw error;
          if (data && data[0]) {
            set((state) => ({
              transactions: state.transactions.map((item) =>
                item.id === id ? mapDbTransaction(data[0]) : item
              ),
            }));
            return;
          }
        }
      } catch (e) {
        console.error("Failed to update transaction in Supabase:", e);
      }
    }

    // Local fallback
    set((state) => ({
      transactions: state.transactions.map((item) =>
        item.id === id ? { ...item, ...transaction } : item
      ),
    }));
  },

  deleteTransaction: async (id) => {
    if (supabase && !get().isDemo) {
      try {
        const { error } = await supabase.from("transactions").delete().eq("id", id);
        if (error) throw error;
      } catch (e) {
        console.error("Failed to delete transaction in Supabase:", e);
      }
    }

    set((state) => ({
      transactions: state.transactions.filter((item) => item.id !== id),
    }));
  },

  addCategory: async (category) => {
    if (supabase && !get().isDemo) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data, error } = await supabase
            .from("categories")
            .insert({
              user_id: user.id,
              name: category.name,
              icon: category.icon,
              color: category.color,
              type: category.type,
            })
            .select();

          if (error) throw error;
          if (data && data[0]) {
            set((state) => ({
              categories: [...state.categories, mapDbCategory(data[0])],
            }));
            return;
          }
        }
      } catch (e) {
        console.error("Failed to add category in Supabase:", e);
      }
    }

    // Local fallback
    set((state) => ({
      categories: [...state.categories, { ...category, id: crypto.randomUUID() }],
    }));
  },

  updateGoal: async (id, amount) => {
    const goal = get().goals.find((g) => g.id === id);
    if (!goal) return;
    const boundedAmount = Math.min(goal.targetAmount, amount);

    if (supabase && !get().isDemo) {
      try {
        const { data, error } = await supabase
          .from("financial_goals")
          .update({ current_amount: boundedAmount })
          .eq("id", id)
          .select();

        if (error) throw error;
        if (data && data[0]) {
          set((state) => ({
            goals: state.goals.map((item) =>
              item.id === id ? mapDbGoal(data[0]) : item
            ),
          }));
          return;
        }
      } catch (e) {
        console.error("Failed to update goal progress in Supabase:", e);
      }
    }

    set((state) => ({
      goals: state.goals.map((g) =>
        g.id === id ? { ...g, currentAmount: boundedAmount } : g
      ),
    }));
  },

  addGoal: async (goal) => {
    if (supabase && !get().isDemo) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data, error } = await supabase
            .from("financial_goals")
            .insert({
              user_id: user.id,
              title: goal.title,
              target_amount: goal.targetAmount,
              current_amount: goal.currentAmount,
              deadline: goal.deadline || null,
            })
            .select();

          if (error) throw error;
          if (data && data[0]) {
            set((state) => ({
              goals: [...state.goals, mapDbGoal(data[0])],
            }));
            return;
          }
        }
      } catch (e) {
        console.error("Failed to add goal in Supabase:", e);
      }
    }

    // Local fallback
    set((state) => ({
      goals: [...state.goals, { ...goal, id: crypto.randomUUID() }],
    }));
  },

  updateGoalDetail: async (id, goal) => {
    if (supabase && !get().isDemo) {
      try {
        const { data, error } = await supabase
          .from("financial_goals")
          .update({
            title: goal.title,
            target_amount: goal.targetAmount,
            current_amount: goal.currentAmount,
            deadline: goal.deadline || null,
          })
          .eq("id", id)
          .select();

        if (error) throw error;
        if (data && data[0]) {
          set((state) => ({
            goals: state.goals.map((item) =>
              item.id === id ? mapDbGoal(data[0]) : item
            ),
          }));
          return;
        }
      } catch (e) {
        console.error("Failed to update goal details in Supabase:", e);
      }
    }

    set((state) => ({
      goals: state.goals.map((item) =>
        item.id === id ? { ...item, ...goal } : item
      ),
    }));
  },

  deleteGoal: async (id) => {
    if (supabase && !get().isDemo) {
      try {
        const { error } = await supabase.from("financial_goals").delete().eq("id", id);
        if (error) throw error;
      } catch (e) {
        console.error("Failed to delete goal in Supabase:", e);
      }
    }

    set((state) => ({
      goals: state.goals.filter((item) => item.id !== id),
    }));
  },
}));
