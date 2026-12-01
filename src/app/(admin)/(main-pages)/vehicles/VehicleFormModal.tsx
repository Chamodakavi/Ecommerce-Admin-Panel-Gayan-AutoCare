"use client";

import React from "react";
import { X, Save, Loader2 } from "lucide-react";
import type { VehiclePayload } from "@/functions/vehicles";
import { useModalBehavior } from "./vehicleShared";

export interface CustomerOption {
  id: string;
  name: string;
  phone: string | null;
}

interface VehicleFormModalProps {
  isOpen: boolean;
  isEditing: boolean;
  isSaving: boolean;
  formData: VehiclePayload;
  setFormData: React.Dispatch<React.SetStateAction<VehiclePayload>>;
  customers: CustomerOption[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

// text-base on mobile prevents iOS Safari from zooming into inputs
const inputCls =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-800 focus:border-blue-500 focus:outline-none sm:py-2 sm:text-xs dark:border-gray-700 dark:bg-gray-800 dark:text-white";
const labelCls = "mb-1 block font-medium text-gray-700 dark:text-gray-300";

export default function VehicleFormModal({
  isOpen,
  isEditing,
  isSaving,
  formData,
  setFormData,
  customers,
  onClose,
  onSubmit,
}: VehicleFormModalProps) {
  const safeClose = () => {
    if (!isSaving) onClose();
  };

  useModalBehavior(isOpen, safeClose);

  if (!isOpen) return null;

  const set = <K extends keyof VehiclePayload>(key: K, value: VehiclePayload[K]) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) safeClose();
      }}
    >
      {/* Panel: capped to viewport height, header/footer pinned, body scrolls */}
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-gray-200 bg-white shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl dark:border-gray-800 dark:bg-gray-900"
      >
        {/* HEADER (always visible) */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 sm:px-6 sm:py-4 dark:border-gray-800">
          <h3 className="text-base font-bold text-gray-900 sm:text-lg dark:text-white">
            {isEditing ? "Edit Vehicle Details" : "Add New Vehicle"}
          </h3>
          <button
            type="button"
            onClick={safeClose}
            disabled={isSaving}
            aria-label="Close"
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col text-xs">
          {/* BODY (scrolls) */}
          <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>
                  Registration Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. WP CAA-1234"
                  value={formData.vehicle_number}
                  onChange={(e) => set("vehicle_number", e.target.value.toUpperCase())}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>
                  Customer <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={formData.customer_id}
                  onChange={(e) => set("customer_id", e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select Customer</option>
                  {customers.map((cust) => (
                    <option key={cust.id} value={cust.id}>
                      {cust.name} {cust.phone ? "(" + cust.phone + ")" : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Vehicle Type</label>
                <select
                  value={formData.vehicle_type || ""}
                  onChange={(e) => set("vehicle_type", e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select Type</option>
                  <option value="car">Car</option>
                  <option value="truck">Truck</option>
                  <option value="motorcycle">Motorcycle</option>
                  <option value="van">Van</option>
                  <option value="bus">Bus</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Make / Brand</label>
                <input
                  type="text"
                  placeholder="e.g. Toyota, Honda, BMW"
                  value={formData.make || ""}
                  onChange={(e) => set("make", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Model</label>
                <input
                  type="text"
                  placeholder="e.g. Corolla, Civic, X5"
                  value={formData.model || ""}
                  onChange={(e) => set("model", e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Year</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1900"
                  max={new Date().getFullYear() + 1}
                  placeholder="e.g. 2023"
                  value={formData.year || ""}
                  onChange={(e) => set("year", e.target.value ? parseInt(e.target.value) : undefined)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Color</label>
                <input
                  type="text"
                  placeholder="e.g. White, Black, Red"
                  value={formData.color || ""}
                  onChange={(e) => set("color", e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Fuel Type</label>
                <select
                  value={formData.fuel_type || ""}
                  onChange={(e) => set("fuel_type", e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select Fuel</option>
                  <option value="petrol">Petrol</option>
                  <option value="diesel">Diesel</option>
                  <option value="electric">Electric</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="cng">CNG</option>
                  <option value="lpg">LPG</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Chassis Number</label>
                <input
                  type="text"
                  placeholder="e.g. MA3EXMG1001234567"
                  value={formData.chassis_number || ""}
                  onChange={(e) => set("chassis_number", e.target.value.toUpperCase())}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Engine Number</label>
                <input
                  type="text"
                  placeholder="e.g. 2NZ-FE123456"
                  value={formData.engine_number || ""}
                  onChange={(e) => set("engine_number", e.target.value.toUpperCase())}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Mileage (km)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="e.g. 45000"
                  value={formData.mileage || 0}
                  onChange={(e) => set("mileage", e.target.value ? parseInt(e.target.value) : 0)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Notes</label>
              <textarea
                rows={3}
                placeholder="Additional notes, modifications, service reminders..."
                value={formData.notes || ""}
                onChange={(e) => set("notes", e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {/* FOOTER (always visible) */}
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-gray-100 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6 sm:py-4 dark:border-gray-800">
            <button
              type="button"
              onClick={safeClose}
              disabled={isSaving}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 sm:py-2 sm:text-xs dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 sm:py-2 sm:text-xs"
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {isSaving ? "Saving..." : isEditing ? "Update Vehicle" : "Save Vehicle"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
