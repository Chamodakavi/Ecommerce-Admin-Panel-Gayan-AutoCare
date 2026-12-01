import { useEffect } from "react";
import type { Vehicle } from "@/functions/vehicles";

export interface StoredInvoice {
  id: string;
  invoice_number: string;
  customer_name: string;
  customer_phone: string;
  grand_total: number;
  remaining_balance: number;
  payment_status: "Paid" | "Unpaid" | "Partial";
  created_at: string;
}

export interface CustomerWithMetrics {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
  totalSpent: number;
  totalInvoices: number;
  unpaidBalance: number;
}

export type CustomerVehicle = Vehicle;

export const formatCurrency = (amount: number) =>
  `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const paymentBadgeClass = (status: StoredInvoice["payment_status"]) =>
  status === "Paid"
    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
    : status === "Partial"
    ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
    : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";

/**
 * Locks background scroll while a modal is open and closes it on Escape.
 */
export function useModalBehavior(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);
}
