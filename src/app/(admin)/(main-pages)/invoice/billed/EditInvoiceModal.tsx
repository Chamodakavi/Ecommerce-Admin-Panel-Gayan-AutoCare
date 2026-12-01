"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  X,
  Plus,
  Trash2,
  Save,
  UserCheck,
} from "lucide-react";
import { InvoiceItemData } from "@/functions/invoiceGenerator";
import { ProductDirectoryItem, StoredInvoice } from "./invoiceTypes";

interface EditInvoiceModalProps {
  invoice: StoredInvoice | null;
  allProducts: ProductDirectoryItem[];
  isOwner: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  onChange: (updated: StoredInvoice) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
}

/** Auto-resizing textarea so long item descriptions are 100% readable on mobile without clipping */
function AutoResizeTextarea({
  value,
  onChange,
  onFocus,
  placeholder,
}: {
  value: string;
  onChange: (val: string) => void;
  onFocus?: () => void;
  placeholder?: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    ref.current.style.height = "auto";
    ref.current.style.height = `${ref.current.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      className="w-full resize-none overflow-hidden rounded-lg border border-gray-200 bg-white px-3 py-2 pr-8 text-sm leading-snug text-gray-800 break-words focus:border-blue-500 focus:outline-none sm:px-2.5 sm:py-1.5 sm:text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
    />
  );
}

export default function EditInvoiceModal({
  invoice,
  allProducts,
  isOwner,
  isSaving,
  isDeleting,
  onChange,
  onClose,
  onSave,
  onDelete,
}: EditInvoiceModalProps) {
  const [filteredProducts, setFilteredProducts] = useState<ProductDirectoryItem[]>([]);
  const [activeDropdownKey, setActiveDropdownKey] = useState<string | null>(null);
  const dropdownRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const clickedOutside = Object.values(dropdownRefs.current).every(
        (ref) => !ref || !ref.contains(target)
      );
      if (clickedOutside) {
        setActiveDropdownKey(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!invoice) return null;

  const recalculateTotals = (
    items: InvoiceItemData[],
    taxRate: number,
    discount: number,
    paymentStatus: "Paid" | "Unpaid" | "Partial",
    paidAmount: number
  ) => {
    const subtotal = items.reduce(
      (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
      0
    );
    const taxAmount = (subtotal * (Number(taxRate) || 0)) / 100;
    const grandTotal = Math.max(0, subtotal + taxAmount - (Number(discount) || 0));
    const remainingBalance =
      paymentStatus === "Paid"
        ? 0
        : paymentStatus === "Unpaid"
        ? grandTotal
        : Math.max(0, grandTotal - (Number(paidAmount) || 0));

    onChange({
      ...invoice,
      items,
      subtotal,
      tax_rate: taxRate,
      tax_amount: taxAmount,
      discount,
      grand_total: grandTotal,
      payment_status: paymentStatus,
      paid_amount: paidAmount,
      remaining_balance: remainingBalance,
    });
  };

  const handleItemChange = (
    index: number,
    field: keyof InvoiceItemData,
    value: string | number
  ) => {
    const updatedItems = invoice.items.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    );
    recalculateTotals(
      updatedItems,
      invoice.tax_rate,
      invoice.discount,
      invoice.payment_status,
      invoice.paid_amount
    );
  };

  const handleFilterItems = (dropdownKey: string, index: number, query: string) => {
    handleItemChange(index, "name", query);

    const trimmed = query.trim().toLowerCase();
    if (trimmed.length > 0) {
      const matches = allProducts.filter((p) =>
        p.name.toLowerCase().includes(trimmed)
      );
      setFilteredProducts(matches);
      setActiveDropdownKey(dropdownKey);
    } else {
      setFilteredProducts([]);
      setActiveDropdownKey(null);
    }
  };

  const handleSelectItem = (index: number, product: ProductDirectoryItem) => {
    const price =
      product.selling_price !== null && product.selling_price !== undefined
        ? Number(product.selling_price)
        : 0;

    const updatedItems = invoice.items.map((item, i) =>
      i === index
        ? {
            ...item,
            product_id: product.id,
            name: product.name,
            unitPrice: price,
          }
        : item
    );

    recalculateTotals(
      updatedItems,
      invoice.tax_rate,
      invoice.discount,
      invoice.payment_status,
      invoice.paid_amount
    );
    setFilteredProducts([]);
    setActiveDropdownKey(null);
  };

  const handleAddItem = () => {
    const updatedItems = [
      ...invoice.items,
      { id: Date.now().toString(), name: "", quantity: 1, unitPrice: 0 },
    ];
    recalculateTotals(
      updatedItems,
      invoice.tax_rate,
      invoice.discount,
      invoice.payment_status,
      invoice.paid_amount
    );
  };

  const handleRemoveItem = (index: number) => {
    if (invoice.items.length <= 1) return;
    const updatedItems = invoice.items.filter((_, i) => i !== index);
    recalculateTotals(
      updatedItems,
      invoice.tax_rate,
      invoice.discount,
      invoice.payment_status,
      invoice.paid_amount
    );
  };

  const renderProductDropdown = (dropdownKey: string, idx: number) => {
    if (activeDropdownKey !== dropdownKey || filteredProducts.length === 0) {
      return null;
    }

    return (
      <div className="absolute left-0 top-full z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white p-1 shadow-xl dark:border-gray-700 dark:bg-gray-800">
        <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          Matching Products
        </div>
        {filteredProducts.map((prod) => (
          <button
            key={prod.id}
            type="button"
            onClick={() => handleSelectItem(idx, prod)}
            className="flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-blue-50 dark:hover:bg-gray-700"
          >
            <span className="break-words text-xs font-medium text-gray-900 dark:text-white">
              {prod.name}
            </span>
            {prod.stock_quantity !== null && prod.stock_quantity !== undefined && (
              <span className="shrink-0 text-[10px] text-gray-500">
                Stock: {prod.stock_quantity}
              </span>
            )}
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="relative my-auto w-full max-w-4xl rounded-2xl border border-gray-200 bg-white p-4 shadow-2xl dark:border-gray-800 dark:bg-gray-900 sm:p-8">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-2 border-b border-gray-100 pb-4 dark:border-gray-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-gray-900 sm:text-lg dark:text-white">
                Edit Invoice #{invoice.invoice_number}
              </h3>
              <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                <UserCheck className="h-3 w-3" />
                Billed by: {invoice.cashier_name || "Admin"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              Update customer data, line items, or payment balance.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="mt-4 max-h-[75vh] space-y-6 overflow-y-auto pr-1 sm:mt-6">
          {/* Meta & Customer Fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                Invoice Date
              </label>
              <input
                type="date"
                value={invoice.invoice_date}
                onChange={(e) =>
                  onChange({
                    ...invoice,
                    invoice_date: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                Customer Name
              </label>
              <input
                type="text"
                value={invoice.customer_name}
                onChange={(e) =>
                  onChange({
                    ...invoice,
                    customer_name: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                Email
              </label>
              <input
                type="email"
                value={invoice.customer_email || ""}
                onChange={(e) =>
                  onChange({
                    ...invoice,
                    customer_email: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                Phone
              </label>
              <input
                type="tel"
                value={invoice.customer_phone || ""}
                onChange={(e) =>
                  onChange({
                    ...invoice,
                    customer_phone: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
            </div>
          </div>

          {/* Line Items */}
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">
              Line Items
            </h4>

            {/* MOBILE VIEW: Stacked cards so full Item Description wraps and is 100% visible */}
            <div className="space-y-3 md:hidden">
              {invoice.items.map((item, idx) => {
                const mobileKey = `mobile-${item.id || idx}`;
                return (
                  <div
                    key={mobileKey}
                    className="rounded-xl border border-gray-200 bg-gray-50/60 p-3 dark:border-gray-800 dark:bg-gray-800/40"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        Item #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        disabled={invoice.items.length === 1}
                        aria-label="Remove item"
                        className="rounded p-1 text-gray-400 hover:text-red-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Full-width multi-line Item Description */}
                    <div
                      className="relative mb-3"
                      ref={(el) => {
                        dropdownRefs.current[mobileKey] = el;
                      }}
                    >
                      <label className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-400">
                        Item Description
                      </label>
                      <div className="relative">
                        <AutoResizeTextarea
                          value={item.name}
                          placeholder="Search or enter full item description..."
                          onChange={(val) => handleFilterItems(mobileKey, idx, val)}
                          onFocus={() => {
                            if (item.name.trim().length > 0 && filteredProducts.length > 0) {
                              setActiveDropdownKey(mobileKey);
                            }
                          }}
                        />
                        <span className="pointer-events-none absolute right-2.5 top-2.5 text-gray-400">
                          <Search className="h-3.5 w-3.5" />
                        </span>
                      </div>
                      {renderProductDropdown(mobileKey, idx)}
                    </div>

                    {/* Qty, Unit Price & Total Row */}
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-400">
                          Qty
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) =>
                            handleItemChange(
                              idx,
                              "quantity",
                              parseFloat(e.target.value) || 0
                            )
                          }
                          className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-400">
                          Price ($)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) =>
                            handleItemChange(
                              idx,
                              "unitPrice",
                              parseFloat(e.target.value) || 0
                            )
                          }
                          className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-400">
                          Total ($)
                        </label>
                        <div className="flex h-[38px] items-center rounded-lg border border-gray-200 bg-gray-100 px-2.5 text-sm font-semibold text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white">
                          ${((item.quantity || 0) * (item.unitPrice || 0)).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* DESKTOP VIEW: Standard Table */}
            <div className="hidden overflow-visible rounded-lg border border-gray-200 md:block dark:border-gray-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-500 dark:bg-gray-800/50">
                  <tr>
                    <th className="p-3">Item Description</th>
                    <th className="w-24 p-3">Qty</th>
                    <th className="w-28 p-3">Price ($)</th>
                    <th className="w-28 p-3">Total ($)</th>
                    <th className="w-12 p-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {invoice.items.map((item, idx) => {
                    const desktopKey = `desktop-${item.id || idx}`;
                    return (
                      <tr key={desktopKey}>
                        <td className="relative p-2">
                          <div
                            ref={(el) => {
                              dropdownRefs.current[desktopKey] = el;
                            }}
                          >
                            <div className="relative">
                              <AutoResizeTextarea
                                value={item.name}
                                onChange={(val) =>
                                  handleFilterItems(desktopKey, idx, val)
                                }
                                onFocus={() => {
                                  if (
                                    item.name.trim().length > 0 &&
                                    filteredProducts.length > 0
                                  ) {
                                    setActiveDropdownKey(desktopKey);
                                  }
                                }}
                              />
                              <span className="pointer-events-none absolute right-2 top-2 text-gray-400">
                                <Search className="h-3 w-3" />
                              </span>
                            </div>
                            {renderProductDropdown(desktopKey, idx)}
                          </div>
                        </td>
                        <td className="p-2 align-top">
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) =>
                              handleItemChange(
                                idx,
                                "quantity",
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                          />
                        </td>
                        <td className="p-2 align-top">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(e) =>
                              handleItemChange(
                                idx,
                                "unitPrice",
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                          />
                        </td>
                        <td className="p-2 pt-3 align-top font-semibold text-gray-800 dark:text-gray-200">
                          ${((item.quantity || 0) * (item.unitPrice || 0)).toFixed(2)}
                        </td>
                        <td className="p-2 pt-2.5 text-center align-top">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            disabled={invoice.items.length === 1}
                            className="text-gray-400 hover:text-red-600 disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={handleAddItem}
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              Add item
            </button>
          </div>

          {/* Payment & Totals */}
          <div className="grid grid-cols-1 gap-6 rounded-xl bg-gray-50/50 p-4 md:grid-cols-2 dark:bg-gray-800/40">
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                  Payment Status
                </label>
                <select
                  value={invoice.payment_status}
                  onChange={(e) => {
                    const newStatus = e.target.value as "Paid" | "Unpaid" | "Partial";
                    recalculateTotals(
                      invoice.items,
                      invoice.tax_rate,
                      invoice.discount,
                      newStatus,
                      invoice.paid_amount
                    );
                  }}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                >
                  <option value="Paid">Paid</option>
                  <option value="Partial">Partial</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>

              {invoice.payment_status === "Partial" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                    Paid Amount ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={invoice.paid_amount}
                    onChange={(e) => {
                      const newPaid = parseFloat(e.target.value) || 0;
                      recalculateTotals(
                        invoice.items,
                        invoice.tax_rate,
                        invoice.discount,
                        invoice.payment_status,
                        newPaid
                      );
                    }}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-gray-500">
                <span>Subtotal:</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  ${Number(invoice.subtotal).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-gray-500">
                <span>Tax Rate (%):</span>
                <input
                  type="number"
                  min="0"
                  value={invoice.tax_rate}
                  onChange={(e) => {
                    const newTax = parseFloat(e.target.value) || 0;
                    recalculateTotals(
                      invoice.items,
                      newTax,
                      invoice.discount,
                      invoice.payment_status,
                      invoice.paid_amount
                    );
                  }}
                  className="w-20 rounded border border-gray-200 bg-white px-2 py-1 text-right text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                />
              </div>
              <div className="flex items-center justify-between text-gray-500">
                <span>Discount ($):</span>
                <input
                  type="number"
                  min="0"
                  value={invoice.discount}
                  onChange={(e) => {
                    const newDisc = parseFloat(e.target.value) || 0;
                    recalculateTotals(
                      invoice.items,
                      invoice.tax_rate,
                      newDisc,
                      invoice.payment_status,
                      invoice.paid_amount
                    );
                  }}
                  className="w-20 rounded border border-gray-200 bg-white px-2 py-1 text-right text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                />
              </div>
              <div className="border-t border-gray-200 pt-2 dark:border-gray-700">
                <div className="flex justify-between font-bold text-gray-900 dark:text-white">
                  <span>Grand Total:</span>
                  <span>${Number(invoice.grand_total).toFixed(2)}</span>
                </div>
              </div>
              {invoice.payment_status === "Partial" && (
                <div className="flex justify-between font-medium text-amber-600 dark:text-amber-400">
                  <span>Remaining Due:</span>
                  <span>${Number(invoice.remaining_balance).toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
          <div>
            {isOwner && (
              <button
                type="button"
                onClick={onDelete}
                disabled={isDeleting || isSaving}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100 hover:text-red-700 disabled:opacity-50 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isDeleting ? "Deleting..." : "Delete Invoice"}
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={isSaving || isDeleting}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}