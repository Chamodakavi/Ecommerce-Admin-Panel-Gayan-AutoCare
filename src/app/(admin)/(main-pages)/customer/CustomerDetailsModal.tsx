"use client";

import React from "react";
import { X, Loader2, FileText, Car } from "lucide-react";
import {
  CustomerWithMetrics,
  CustomerVehicle,
  StoredInvoice,
  formatCurrency,
  paymentBadgeClass,
  useModalBehavior,
} from "./customerShared";

interface CustomerDetailsModalProps {
  isOpen: boolean;
  customer: CustomerWithMetrics | null;
  vehicles: CustomerVehicle[];
  invoices: StoredInvoice[];
  loading: boolean;
  onClose: () => void;
}

function LoadingRow() {
  return (
    <div className="flex items-center justify-center py-8">
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      <span className="ml-2 text-xs text-gray-400">Loading...</span>
    </div>
  );
}

export default function CustomerDetailsModal({
  isOpen,
  customer,
  vehicles,
  invoices,
  loading,
  onClose,
}: CustomerDetailsModalProps) {
  const safeClose = () => {
    if (!loading) onClose();
  };

  useModalBehavior(isOpen, safeClose);

  if (!isOpen || !customer) return null;

  return (
    <div
      className="fixed inset-0 z-[99997] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) safeClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-gray-200 bg-white shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl dark:border-gray-800 dark:bg-gray-900"
      >
        {/* HEADER (always visible) */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 px-4 py-3 sm:px-6 sm:py-4 dark:border-gray-800">
          <div className="min-w-0">
            <h3 className="break-words text-base font-bold text-gray-900 sm:text-lg dark:text-white">
              {customer.name}
            </h3>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Vehicles: {vehicles.length} | Bills: {invoices.length}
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
        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {/* VEHICLES */}
          <section>
            <h4 className="mb-3 flex items-center gap-2 font-semibold text-gray-900 dark:text-white">
              <Car className="h-5 w-5 text-blue-600" /> Vehicles ({vehicles.length})
            </h4>
            {loading ? (
              <LoadingRow />
            ) : vehicles.length === 0 ? (
              <p className="py-8 text-center text-xs text-gray-500">No vehicles</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {vehicles.map((veh) => (
                  <div
                    key={veh.id}
                    className="min-w-0 rounded-xl border border-gray-200 p-3 sm:p-4 dark:border-gray-800"
                  >
                    <div className="break-all font-semibold text-gray-900 dark:text-white">
                      {veh.vehicle_number}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {veh.make || ""} {veh.model || ""} {veh.year || ""}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* INVOICES */}
          <section>
            <h4 className="mb-3 flex items-center gap-2 font-semibold text-gray-900 dark:text-white">
              <FileText className="h-5 w-5 text-emerald-600" /> Bills ({invoices.length})
            </h4>
            {loading ? (
              <LoadingRow />
            ) : invoices.length === 0 ? (
              <p className="py-8 text-center text-xs text-gray-500">No bills</p>
            ) : (
              <div className="space-y-3">
                {invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-xl border border-gray-200 p-3 sm:p-4 dark:border-gray-800"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="break-all text-sm font-semibold text-gray-900 dark:text-white">
                        {inv.invoice_number}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${paymentBadgeClass(
                          inv.payment_status
                        )}`}
                      >
                        {inv.payment_status}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                      {formatCurrency(Number(inv.grand_total) || 0)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* FOOTER (always visible) */}
        <div className="flex shrink-0 justify-end border-t border-gray-100 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4 dark:border-gray-800">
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
