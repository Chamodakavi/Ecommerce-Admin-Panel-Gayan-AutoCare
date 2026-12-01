"use client";

import React from "react";
import { X, Loader2, FileText, AlertCircle } from "lucide-react";
import {
  CustomerWithMetrics,
  StoredInvoice,
  formatCurrency,
  paymentBadgeClass,
  useModalBehavior,
} from "./customerShared";

interface CustomerInvoicesModalProps {
  isOpen: boolean;
  customer: CustomerWithMetrics | null;
  invoices: StoredInvoice[];
  loading: boolean;
  onClose: () => void;
}

export default function CustomerInvoicesModal({
  isOpen,
  customer,
  invoices,
  loading,
  onClose,
}: CustomerInvoicesModalProps) {
  const safeClose = () => {
    if (!loading) onClose();
  };

  useModalBehavior(isOpen, safeClose);

  if (!isOpen || !customer) return null;

  return (
    <div
      className="fixed inset-0 z-[99998] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) safeClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-gray-200 bg-white shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl dark:border-gray-800 dark:bg-gray-900"
      >
        {/* HEADER (always visible) */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 px-4 py-3 sm:px-6 sm:py-4 dark:border-gray-800">
          <div className="min-w-0">
            <h3 className="break-words text-base font-bold text-gray-900 sm:text-lg dark:text-white">
              Invoices for {customer.name}
            </h3>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              View all billed invoices and track unpaid or partially paid balances.
            </p>
          </div>
          <button
            type="button"
            onClick={safeClose}
            disabled={loading}
            aria-label="Close"
            className="shrink-0 rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* BODY (scrolls) */}
        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-blue-600" />
              <p className="text-xs text-gray-400">Loading customer bills...</p>
            </div>
          ) : invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <FileText className="h-10 w-10 text-gray-300 dark:text-gray-700" />
              <p className="mt-3 text-xs font-medium text-gray-600 dark:text-gray-400">
                No invoices recorded for this customer.
              </p>
            </div>
          ) : (
            invoices.map((inv) => {
              const isUnpaidOrPartial =
                inv.payment_status === "Unpaid" || inv.payment_status === "Partial";

              return (
                <div
                  key={inv.id}
                  className={`flex flex-col gap-2 rounded-xl border p-3 transition sm:p-4 ${
                    isUnpaidOrPartial
                      ? "border-red-200 bg-red-50/40 dark:border-red-900/40 dark:bg-red-900/10"
                      : "border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-800/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="break-all text-xs font-bold text-gray-900 dark:text-white">
                        {inv.invoice_number}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${paymentBadgeClass(
                          inv.payment_status
                        )}`}
                      >
                        {inv.payment_status}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-gray-400">
                      {new Date(inv.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-2 text-xs dark:border-gray-800">
                    <div>
                      <span className="text-gray-500 dark:text-gray-400">Total: </span>
                      <span className="font-bold text-gray-800 dark:text-gray-200">
                        {formatCurrency(Number(inv.grand_total) || 0)}
                      </span>
                    </div>
                    {isUnpaidOrPartial && (
                      <div className="flex items-center gap-1.5 font-bold text-red-600 dark:text-red-400">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>Due: {formatCurrency(Number(inv.remaining_balance) || 0)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* FOOTER (always visible) */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4 dark:border-gray-800">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Total Bills:{" "}
            <span className="font-bold text-gray-800 dark:text-white">{invoices.length}</span>
          </span>
          <button
            type="button"
            onClick={safeClose}
            disabled={loading}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
