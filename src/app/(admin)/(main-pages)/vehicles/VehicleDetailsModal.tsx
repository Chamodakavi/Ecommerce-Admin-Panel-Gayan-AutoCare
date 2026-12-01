"use client";

import React from "react";
import { X, Loader2, FileText, AlertCircle, Settings } from "lucide-react";
import type { VehicleInvoice } from "@/functions/vehicles";
import {
  VehicleWithMetrics,
  formatCurrency,
  vehicleTypeIcons,
  useModalBehavior,
} from "./vehicleShared";

interface VehicleDetailsModalProps {
  isOpen: boolean;
  vehicle: VehicleWithMetrics | null;
  invoices: VehicleInvoice[];
  loading: boolean;
  onClose: () => void;
}

function InfoTile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50">
      <p className="font-medium text-gray-500 dark:text-gray-400">{label}</p>
      <div className="break-words font-semibold text-gray-900 dark:text-white">{children}</div>
    </div>
  );
}

export default function VehicleDetailsModal({
  isOpen,
  vehicle,
  invoices,
  loading,
  onClose,
}: VehicleDetailsModalProps) {
  const safeClose = () => {
    if (!loading) onClose();
  };

  useModalBehavior(isOpen, safeClose);

  if (!isOpen || !vehicle) return null;

  const TypeIcon = vehicleTypeIcons[vehicle.vehicle_type?.toLowerCase() || ""] || Settings;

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
        className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-gray-200 bg-white shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl dark:border-gray-800 dark:bg-gray-900"
      >
        {/* HEADER (always visible) */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 px-4 py-3 sm:px-6 sm:py-4 dark:border-gray-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h3 className="break-all text-base font-bold text-gray-900 sm:text-lg dark:text-white">
                {vehicle.vehicle_number}
              </h3>
              {vehicle.vehicle_type && (
                <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
                  <TypeIcon className="h-3 w-3" /> {vehicle.vehicle_type}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {vehicle.make || "—"} {vehicle.model || "—"} {vehicle.year && " (" + vehicle.year + ")"}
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
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          <div className="grid grid-cols-2 gap-3 text-xs sm:gap-4 lg:grid-cols-3">
            <InfoTile label="Owner">
              {vehicle.customer_name || "Unknown"}
              {vehicle.customer_phone && (
                <span className="block font-normal text-gray-500 dark:text-gray-400">
                  {vehicle.customer_phone}
                </span>
              )}
            </InfoTile>
            <InfoTile label="Chassis Number">{vehicle.chassis_number || "—"}</InfoTile>
            <InfoTile label="Engine Number">{vehicle.engine_number || "—"}</InfoTile>
            <InfoTile label="Color">{vehicle.color || "—"}</InfoTile>
            <InfoTile label="Fuel Type">{vehicle.fuel_type || "—"}</InfoTile>
            <InfoTile label="Mileage">{(vehicle.mileage || 0).toLocaleString()} km</InfoTile>
          </div>

          {vehicle.notes && (
            <div className="mt-4 rounded-lg bg-gray-50 p-4 dark:bg-gray-800/50">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Notes</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-xs text-gray-700 dark:text-gray-300">
                {vehicle.notes}
              </p>
            </div>
          )}

          <div className="mt-5">
            <h4 className="font-semibold text-gray-900 dark:text-white">Service History</h4>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              View all service invoices (paid, unpaid, partial).
            </p>

            <div className="mt-4 space-y-3">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-blue-600" />
                  <p className="text-xs text-gray-400">Loading service history...</p>
                </div>
              ) : invoices.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <FileText className="h-10 w-10 text-gray-300 dark:text-gray-700" />
                  <p className="mt-3 text-xs font-medium text-gray-600 dark:text-gray-400">
                    No service records found for this vehicle.
                  </p>
                </div>
              ) : (
                invoices.map((inv) => {
                  const isUnpaidOrPartial =
                    inv.payment_status === "Unpaid" || inv.payment_status === "Partial";
                  const badgeClass =
                    inv.payment_status === "Paid"
                      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                      : inv.payment_status === "Partial"
                      ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                      : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
                  const rowClass =
                    "flex flex-col gap-2 rounded-xl border p-3 transition sm:p-4 " +
                    (isUnpaidOrPartial
                      ? "border-red-200 bg-red-50/40 dark:border-red-900/40 dark:bg-red-900/10"
                      : "border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-800/40");

                  return (
                    <div key={inv.id} className={rowClass}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="break-all text-xs font-bold text-gray-900 dark:text-white">
                            {inv.invoice_number}
                          </span>
                          <span
                            className={
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold " + badgeClass
                            }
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
                        {inv.items && inv.items.length > 0 && (
                          <div className="mt-2 w-full border-t border-gray-100 pt-2 dark:border-gray-800">
                            <p className="mb-1 text-xs font-medium text-gray-500 dark:text-gray-400">
                              Services:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {inv.items.map((item, idx) => (
                                <span
                                  key={idx}
                                  className="rounded bg-gray-100 px-2 py-0.5 text-[14px] text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                                >
                                  {item.product_name || item.name || "Service"} x {item.quantity || 1}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* FOOTER (always visible) */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4 dark:border-gray-800">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Total Records:{" "}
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
