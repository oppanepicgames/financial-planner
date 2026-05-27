import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatShortRupiah(value: number) {
  if (value >= 1_000_000) {
    return `Rp${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}jt`;
  }

  if (value >= 1_000) {
    return `Rp${Math.round(value / 1_000)}rb`;
  }

  return `Rp${value}`;
}

export function toCurrencyNumber(value: string) {
  return Number(value.replace(/\D/g, "")) || 0;
}

export function formatInputCurrency(value: string) {
  const amount = toCurrencyNumber(value);
  return amount ? new Intl.NumberFormat("id-ID").format(amount) : "";
}
