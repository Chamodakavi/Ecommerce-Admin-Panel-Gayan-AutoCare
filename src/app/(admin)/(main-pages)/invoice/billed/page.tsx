"use client";

import React, { useEffect, useState, useMemo } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import {
  Search,
  Filter,
  Download,
  FileSpreadsheet,
  AlertCircle,
} from "lucide-react";
import { getInvoices, updateInvoice, deleteInvoice } from "@/functions/invoices";
import {
  generateInvoicePDF,
  InvoicePDFPayload,
} from "@/functions/invoiceGenerator";
import { isCurrentUserOwner } from "@/functions/auth";
import { getProducts, reduceProductStock } from "@/functions/products";
import { useAlert } from "@/components/common/Alert";
import EditInvoiceModal from "./EditInvoiceModal";
import { ProductDirectoryItem, StoredInvoice } from "./invoiceTypes";

export default function BilledInvoicesPage() {
  const [invoices, setInvoices] = useState<StoredInvoice[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [isOwner, setIsOwner] = useState<boolean>(false);

  const { showAlert } = useAlert();

  // Modal State
  const [editingInvoice, setEditingInvoice] = useState<StoredInvoice | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Product Directory (for Item autocomplete)
  const [allProducts, setAllProducts] = useState<ProductDirectoryItem[]>([]);

  useEffect(() => {
    fetchInvoices();
    fetchProductDirectory();
    async function loadOwnerStatus() {
      setIsOwner(await isCurrentUserOwner());
    }
    loadOwnerStatus();
  }, []);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const data = await getInvoices();
      setInvoices(data || []);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to load invoices from Supabase.");
    } finally {
      setLoading(false);
    }
  };

  const fetchProductDirectory = async () => {
    try {
      const data = await getProducts();
      setAllProducts(
        (data || []).map((p: any) => ({
          id: p.id,
          name: p.name,
          selling_price: p.selling_price ?? null,
          stock_quantity: p.stock_quantity ?? null,
        }))
      );
    } catch (err: any) {
      console.error("Error loading product directory:", err.message);
    }
  };

  // Search & Filter Logic
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        inv.invoice_number.toLowerCase().includes(q) ||
        inv.customer_name.toLowerCase().includes(q) ||
        (inv.cashier_name && inv.cashier_name.toLowerCase().includes(q)) ||
        (inv.customer_email && inv.customer_email.toLowerCase().includes(q)) ||
        (inv.customer_phone && inv.customer_phone.includes(q));

      const matchesStatus =
        selectedStatus === "All" || inv.payment_status === selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }, [invoices, searchQuery, selectedStatus]);

  // Open Edit Modal
  const handleRowClick = (inv: StoredInvoice) => {
    setEditingInvoice({
      ...inv,
      items:
        Array.isArray(inv.items) && inv.items.length > 0
          ? JSON.parse(JSON.stringify(inv.items))
          : [{ id: "1", name: "", quantity: 1, unitPrice: 0 }],
    });
  };

  // Save Modal Changes to Supabase
  const handleSaveChanges = async () => {
    if (!editingInvoice) return;
    try {
      setIsSaving(true);
      const updated = await updateInvoice(editingInvoice.id, {
        invoiceNumber: editingInvoice.invoice_number,
        invoiceDate: editingInvoice.invoice_date,
        cashierName: editingInvoice.cashier_name || undefined,
        cashierId: editingInvoice.cashier_id || undefined,
        customerName: editingInvoice.customer_name,
        customerEmail: editingInvoice.customer_email || undefined,
        customerPhone: editingInvoice.customer_phone || undefined,
        items: editingInvoice.items,
        paymentStatus: editingInvoice.payment_status,
        paidAmount: Number(editingInvoice.paid_amount),
        taxRate: Number(editingInvoice.tax_rate),
        taxAmount: Number(editingInvoice.tax_amount),
        discount: Number(editingInvoice.discount),
        subtotal: Number(editingInvoice.subtotal),
        grandTotal: Number(editingInvoice.grand_total),
        remainingBalance: Number(editingInvoice.remaining_balance),
      });

      setInvoices((prev) =>
        prev.map((item) => (item.id === editingInvoice.id ? updated : item))
      );
      setEditingInvoice(null);

      // Reduce stock for each item that has a product_id
      for (const item of editingInvoice.items) {
        if (item.product_id && item.name.trim() && (Number(item.quantity) || 0) > 0) {
          try {
            await reduceProductStock(item.product_id, Number(item.quantity) || 0);
          } catch (stockErr: any) {
            console.error(`Failed to reduce stock for ${item.name}:`, stockErr?.message);
          }
        }
      }

      showAlert({
        type: "success",
        title: "Invoice Updated",
        message: "Invoice saved successfully!",
      });
    } catch (err: any) {
      showAlert({
        type: "error",
        title: "Error",
        message: "Failed to update invoice: " + err.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Invoice Handler
  const handleDeleteInvoice = async () => {
    if (!editingInvoice) return;

    if (!isOwner) {
      alert("Unauthorized: Only the Store Owner can delete invoices.");
      return;
    }

    const confirmDelete = window.confirm(
      `Are you sure you want to delete invoice "${editingInvoice.invoice_number}" for ${editingInvoice.customer_name}? This action cannot be undone.`
    );
    if (!confirmDelete) return;

    try {
      setIsDeleting(true);
      await deleteInvoice(editingInvoice.id);
      setInvoices((prev) => prev.filter((item) => item.id !== editingInvoice.id));
      setEditingInvoice(null);
    } catch (err: any) {
      alert("Failed to delete invoice: " + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  // Download PDF Handler
  const handleDownloadPDF = async (e: React.MouseEvent, inv: StoredInvoice) => {
    e.stopPropagation();
    const payload: InvoicePDFPayload & { cashierName?: string } = {
      invoiceNumber: inv.invoice_number,
      invoiceDate: inv.invoice_date,
      cashierName: inv.cashier_name || undefined,
      customerName: inv.customer_name,
      customerEmail: inv.customer_email || undefined,
      customerPhone: inv.customer_phone || undefined,
      items: inv.items || [],
      paymentStatus: inv.payment_status,
      paidAmount: Number(inv.paid_amount) || 0,
      taxRate: Number(inv.tax_rate) || 0,
      taxAmount: Number(inv.tax_amount) || 0,
      discount: Number(inv.discount) || 0,
      subtotal: Number(inv.subtotal) || 0,
      grandTotal: Number(inv.grand_total) || 0,
      remainingBalance: Number(inv.remaining_balance) || 0,
    };

    await generateInvoicePDF(payload);
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Billed Invoices" />

      {/* Main Container Card */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
        {/* Header Actions & Search Bar */}
        <div className="border-b border-gray-100 p-5 dark:border-white/[0.05]">
          <div className="mb-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-xl font-bold text-gray-800 dark:text-white/90">
                Billed Invoices List
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Click any invoice row to view or edit details.
              </p>
            </div>

            <button
              onClick={fetchInvoices}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              <FileSpreadsheet className="h-4 w-4 text-blue-600" />
              Refresh Records
            </button>
          </div>

          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            {/* Search Input */}
            <div className="relative w-full sm:max-w-xs">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                placeholder="Search invoice, client, cashier, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-4 text-xs text-gray-800 placeholder-gray-400 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            {/* Status Filter Dropdown */}
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-3 text-gray-400">
                  <Filter className="h-3.5 w-3.5" />
                </span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="rounded-lg border border-gray-200 bg-white py-2 pl-8 pr-8 text-xs font-medium text-gray-700 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                >
                  <option value="All">All Statuses</option>
                  <option value="Paid">Paid</option>
                  <option value="Partial">Partial</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="m-5 flex items-center gap-2 rounded-lg bg-red-50 p-4 text-xs text-red-700 dark:bg-red-900/30 dark:text-red-400">
            <AlertCircle className="h-4 w-4" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-100 bg-gray-50 uppercase text-gray-500 dark:border-white/[0.05] dark:bg-gray-800/50 dark:text-gray-400">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Invoice No</th>
                <th className="px-5 py-3.5 font-semibold">Customer</th>
                <th className="px-5 py-3.5 font-semibold">Vehicle</th>
                <th className="px-5 py-3.5 font-semibold">Date</th>
                <th className="px-5 py-3.5 font-semibold">Total Amount</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-center font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    Loading invoices...
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500 dark:text-gray-400">
                    No matching billed invoices found.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr
                    key={inv.id}
                    onClick={() => handleRowClick(inv)}
                    className="cursor-pointer transition-colors hover:bg-blue-50/40 dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-4 font-semibold text-blue-600 dark:text-blue-400">
                      {inv.invoice_number}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-gray-800 dark:text-gray-200">
                        {inv.customer_name}
                      </div>
                      <div className="text-[11px] text-gray-400">
                        {inv.customer_phone || inv.customer_email || "No contact"}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                      {inv.vehicle_number || "-"}
                    </td>
                    <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                      {inv.invoice_date}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-gray-900 dark:text-white">
                        ${Number(inv.grand_total).toFixed(2)}
                      </div>
                      {inv.payment_status === "Partial" && (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400">
                          Due: ${Number(inv.remaining_balance).toFixed(2)}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          inv.payment_status === "Paid"
                            ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                            : inv.payment_status === "Partial"
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                            : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                        }`}
                      >
                        {inv.payment_status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <button
                        onClick={(e) => handleDownloadPDF(e, inv)}
                        title="Download PDF"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                      >
                        <Download className="h-3.5 w-3.5 text-blue-600" />
                        PDF
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Separated Edit Invoice Modal */}
      <EditInvoiceModal
        invoice={editingInvoice}
        allProducts={allProducts}
        isOwner={isOwner}
        isSaving={isSaving}
        isDeleting={isDeleting}
        onChange={setEditingInvoice}
        onClose={() => setEditingInvoice(null)}
        onSave={handleSaveChanges}
        onDelete={handleDeleteInvoice}
      />
    </div>
  );
}