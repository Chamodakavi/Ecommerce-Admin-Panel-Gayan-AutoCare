"use client";

import React, { useEffect, useMemo, useState } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import {
  Search,
  UserPlus,
  Users,
  Phone,
  Mail,
  Receipt,
  DollarSign,
  AlertTriangle,
  Loader2,
  Trash2,
  Edit,
  Building2,
  Eye,
} from "lucide-react";

import { createClient } from "@/utils/supabase/client";
import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  CustomerPayload,
} from "@/functions/customers";
import { getVehiclesByCustomer } from "@/functions/vehicles";

import CustomerFormModal from "./CustomerFormModal";
import CustomerInvoicesModal from "./CustomerInvoicesModal";
import CustomerDetailsModal from "./CustomerDetailsModal";
import {
  CustomerWithMetrics,
  CustomerVehicle,
  StoredInvoice,
  formatCurrency,
} from "./customerShared";

const supabase = createClient();

const emptyForm: CustomerPayload = {
  name: "",
  company: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerWithMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerWithMetrics | null>(null);
  const [formData, setFormData] = useState<CustomerPayload>(emptyForm);

  // Invoice History Modal
  const [isInvoicesModalOpen, setIsInvoicesModalOpen] = useState(false);
  const [selectedCustomerForInvoices, setSelectedCustomerForInvoices] =
    useState<CustomerWithMetrics | null>(null);
  const [customerInvoices, setCustomerInvoices] = useState<StoredInvoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  // Customer Details Modal (Vehicles + Invoices)
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedCustomerForDetails, setSelectedCustomerForDetails] =
    useState<CustomerWithMetrics | null>(null);
  const [customerVehicles, setCustomerVehicles] = useState<CustomerVehicle[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // FETCH CUSTOMERS AND INVOICE METRICS
  const fetchCustomersAndMetrics = async () => {
    try {
      setLoading(true);

      const [custList, { data: invList, error: invErr }] = await Promise.all([
        getCustomers(),
        supabase
          .from("invoices")
          .select(
            "id, invoice_number, customer_name, customer_phone, grand_total, remaining_balance, payment_status, created_at"
          ),
      ]);

      if (invErr) throw invErr;

      const invoices = invList || [];

      const enriched: CustomerWithMetrics[] = (custList || []).map((cust: any) => {
        const matchedInvoices = invoices.filter((inv) => {
          const matchName =
            inv.customer_name &&
            inv.customer_name.trim().toLowerCase() === cust.name.trim().toLowerCase();

          const matchPhone =
            cust.phone &&
            inv.customer_phone &&
            inv.customer_phone.trim() === cust.phone.trim();

          return matchName || matchPhone;
        });

        const totalSpent = matchedInvoices.reduce(
          (sum, inv) => sum + (Number(inv.grand_total) || 0),
          0
        );

        const unpaidBalance = matchedInvoices.reduce(
          (sum, inv) => sum + (Number(inv.remaining_balance) || 0),
          0
        );

        return {
          ...cust,
          totalSpent,
          totalInvoices: matchedInvoices.length,
          unpaidBalance,
        };
      });

      setCustomers(enriched);
    } catch (err: any) {
      console.error("Error loading customers:", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomersAndMetrics();
  }, []);

  // SEARCH CUSTOMERS
  const filteredCustomers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    if (!q) return customers;

    return customers.filter((c) => {
      return (
        c.name.toLowerCase().includes(q) ||
        (c.company && c.company.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
      );
    });
  }, [customers, searchQuery]);

  // ADD CUSTOMER
  const handleOpenAddModal = () => {
    setEditingCustomer(null);
    setFormData({ ...emptyForm });
    setIsModalOpen(true);
  };

  // EDIT CUSTOMER
  const handleOpenEditModal = (cust: CustomerWithMetrics) => {
    setEditingCustomer(cust);

    setFormData({
      name: cust.name,
      company: cust.company || "",
      phone: cust.phone || "",
      email: cust.email || "",
      address: cust.address || "",
      notes: cust.notes || "",
    });

    setIsModalOpen(true);
  };

  // SAVE CUSTOMER
  const handleSaveCustomer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      alert("Customer name is required.");
      return;
    }

    try {
      setIsSaving(true);

      const payload = {
        ...formData,
        name: formData.name.trim(),
      };

      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, payload);
      } else {
        await createCustomer(payload);
      }

      setIsModalOpen(false);
      setEditingCustomer(null);
      setFormData({ ...emptyForm });

      await fetchCustomersAndMetrics();
    } catch (err: any) {
      alert("Error saving customer: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // DELETE CUSTOMER
  const handleDelete = async (id: string, name: string) => {
    const confirmed = window.confirm(`Are you sure you want to delete customer "${name}"?`);

    if (!confirmed) return;

    try {
      await deleteCustomer(id);
      setCustomers((prev) => prev.filter((customer) => customer.id !== id));
    } catch (err: any) {
      alert("Error deleting customer: " + err.message);
    }
  };

  // OPEN CUSTOMER INVOICE HISTORY
  const handleOpenInvoicesModal = async (cust: CustomerWithMetrics) => {
    setSelectedCustomerForInvoices(cust);
    setCustomerInvoices([]);
    setIsInvoicesModalOpen(true);
    setLoadingInvoices(true);

    try {
      // Filtering in JavaScript avoids unsafe PostgREST .or() strings.
      const { data, error } = await supabase
        .from("invoices")
        .select(
          "id, invoice_number, customer_name, customer_phone, grand_total, remaining_balance, payment_status, created_at"
        )
        .order("created_at", { ascending: false });

      if (error) throw error;

      const normalizedName = cust.name.trim().toLowerCase();
      const normalizedPhone = cust.phone?.trim();

      const matchedInvoices = (data || []).filter((inv) => {
        const matchName = inv.customer_name?.trim().toLowerCase() === normalizedName;
        const matchPhone = normalizedPhone && inv.customer_phone?.trim() === normalizedPhone;
        return matchName || matchPhone;
      });

      setCustomerInvoices(matchedInvoices as StoredInvoice[]);
    } catch (err: any) {
      console.error("Error fetching customer invoices:", err.message);
      alert("Error loading invoices: " + err.message);
    } finally {
      setLoadingInvoices(false);
    }
  };

  // OPEN CUSTOMER DETAILS (VEHICLES + INVOICES)
  const handleOpenDetailsModal = async (cust: CustomerWithMetrics) => {
    setSelectedCustomerForDetails(cust);
    setCustomerVehicles([]);
    setCustomerInvoices([]);
    setIsDetailsModalOpen(true);
    setLoadingDetails(true);

    try {
      const vehicles = await getVehiclesByCustomer(cust.id);
      setCustomerVehicles(vehicles);

      const { data, error } = await supabase
        .from("invoices")
        .select(
          "id, invoice_number, customer_name, customer_phone, grand_total, remaining_balance, payment_status, created_at, items"
        )
        .order("created_at", { ascending: false });

      if (error) throw error;

      const normalizedName = cust.name.trim().toLowerCase();
      const normalizedPhone = cust.phone?.trim();

      const matchedInvoices = (data || []).filter((inv) => {
        const matchName = inv.customer_name?.trim().toLowerCase() === normalizedName;
        const matchPhone = normalizedPhone && inv.customer_phone?.trim() === normalizedPhone;
        return matchName || matchPhone;
      });

      setCustomerInvoices(matchedInvoices as StoredInvoice[]);
    } catch (err: any) {
      console.error("Error fetching customer details:", err.message);
      alert("Error loading customer details: " + err.message);
    } finally {
      setLoadingDetails(false);
    }
  };

  // CLOSE MODALS
  const closeCustomerModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingCustomer(null);
  };

  const closeInvoicesModal = () => {
    if (loadingInvoices) return;
    setIsInvoicesModalOpen(false);
    setSelectedCustomerForInvoices(null);
    setCustomerInvoices([]);
  };

  const closeDetailsModal = () => {
    if (loadingDetails) return;
    setIsDetailsModalOpen(false);
    setSelectedCustomerForDetails(null);
    setCustomerVehicles([]);
    setCustomerInvoices([]);
  };

  // KPI METRICS
  const totalClients = customers.length;
  const totalRevenue = customers.reduce((sum, c) => sum + c.totalSpent, 0);
  const totalOutstanding = customers.reduce((sum, c) => sum + c.unpaidBalance, 0);

  const actionBtn = "rounded-md p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800";

  const renderOutstanding = (cust: CustomerWithMetrics) =>
    cust.unpaidBalance > 0 ? (
      <span className="font-bold text-red-600 dark:text-red-400">{formatCurrency(cust.unpaidBalance)}</span>
    ) : (
      <span className="font-medium text-emerald-600 dark:text-emerald-400">Cleared</span>
    );

  const renderCompanyBadge = (cust: CustomerWithMetrics) =>
    cust.company ? (
      <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
        <Building2 className="h-3 w-3" />
        {cust.company}
      </span>
    ) : null;

  const renderContact = (cust: CustomerWithMetrics) => (
    <div className="flex flex-col gap-0.5">
      {cust.phone ? (
        <a
          href={`tel:${cust.phone}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
        >
          <Phone className="h-3 w-3" />
          {cust.phone}
        </a>
      ) : (
        <span className="text-gray-400">No phone</span>
      )}
      {cust.email && (
        <a
          href={`mailto:${cust.email}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex min-w-0 items-center gap-1 text-gray-500 hover:underline dark:text-gray-400"
        >
          <Mail className="h-3 w-3 shrink-0" />
          <span className="break-all">{cust.email}</span>
        </a>
      )}
    </div>
  );

  const renderBillsButton = (cust: CustomerWithMetrics) => (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); handleOpenInvoicesModal(cust); }}
      title="View Customer Bills"
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-blue-50 px-2.5 py-1.5 font-medium text-blue-700 transition hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50"
    >
      <Receipt className="h-3.5 w-3.5" />
      {cust.totalInvoices} bills
    </button>
  );

  const renderActions = (cust: CustomerWithMetrics) => (
    <div className="flex items-center justify-center gap-1">
      <button type="button" onClick={(e) => { e.stopPropagation(); handleOpenDetailsModal(cust); }} title="View Details (Vehicles & Bills)" aria-label="View Details" className={actionBtn + " hover:text-blue-600 dark:hover:text-blue-400"}><Eye className="h-4 w-4" /></button>
      <button type="button" onClick={(e) => { e.stopPropagation(); handleOpenEditModal(cust); }} title="Edit Customer" aria-label="Edit Customer" className={actionBtn + " hover:text-blue-600 dark:hover:text-blue-400"}><Edit className="h-4 w-4" /></button>
      <button type="button" onClick={(e) => { e.stopPropagation(); handleDelete(cust.id, cust.name); }} title="Delete Customer" aria-label="Delete Customer" className={actionBtn + " hover:text-red-600 dark:hover:text-red-400"}><Trash2 className="h-4 w-4" /></button>
    </div>
  );

  // MAIN JSX
  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <PageBreadcrumb pageTitle="Customer Directory" />

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Clients</span>
            <div className="rounded-lg bg-blue-50 p-2 dark:bg-blue-900/30"><Users className="h-4 w-4 text-blue-600 dark:text-blue-400" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{totalClients}</div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Client Lifetime Revenue</span>
            <div className="rounded-lg bg-emerald-50 p-2 dark:bg-emerald-900/30"><DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /></div>
          </div>
          <div className="mt-2 break-words text-2xl font-bold text-gray-900 dark:text-white">{formatCurrency(totalRevenue)}</div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Pending Receivables</span>
            <div className="rounded-lg bg-red-50 p-2 dark:bg-red-900/30"><AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" /></div>
          </div>
          <div className="mt-2 break-words text-2xl font-bold text-red-600 dark:text-red-400">{formatCurrency(totalOutstanding)}</div>
        </div>
      </div>

      {/* CUSTOMER LIST */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-5 dark:border-gray-800">
          <div className="relative w-full sm:max-w-xs">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><Search className="h-4 w-4" /></span>
            <input
              type="text"
              placeholder="Search by name, shop, phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-4 text-base text-gray-800 focus:border-blue-500 focus:outline-none sm:py-2 sm:text-xs dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            />
          </div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 sm:w-auto sm:py-2 sm:text-xs"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Customer
          </button>
        </div>

        {/* MOBILE: card list */}
      <div className="divide-y divide-red-800 block sm:hidden dark:divide-red-800">
          {loading ? (
            <div className="py-12 text-center text-xs text-gray-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-600" /> Loading customers...</div>
          ) : filteredCustomers.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-400">No customers found matching your criteria.</div>
          ) : (
            filteredCustomers.map((cust) => (
              <div
                key={cust.id}
                onClick={() => handleOpenDetailsModal(cust)}
                className="cursor-pointer space-y-3 p-4 text-xs transition active:bg-gray-50 dark:active:bg-white/[0.03]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="break-words text-sm font-semibold text-gray-900 dark:text-white">{cust.name}</span>
                      {renderCompanyBadge(cust)}
                    </div>
                    {cust.address && <div className="mt-0.5 text-[11px] text-gray-400">{cust.address}</div>}
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[10px] text-gray-400">Outstanding</div>
                    {renderOutstanding(cust)}
                  </div>
                </div>

                {renderContact(cust)}

                <div className="flex items-center justify-between gap-2 text-gray-500 dark:text-gray-400">
                  <span>Total spent: <span className="font-bold text-gray-900 dark:text-white">{formatCurrency(cust.totalSpent)}</span></span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-2 dark:border-gray-800">
                  {renderBillsButton(cust)}
                  {renderActions(cust)}
                </div>
              </div>
            ))
          )}
        </div>

        {/* DESKTOP / TABLET: table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 uppercase text-gray-500 dark:bg-gray-800/50">
              <tr>
                <th className="px-5 py-3 font-semibold">Customer &amp; Shop</th>
                <th className="px-5 py-3 font-semibold">Contact Info</th>
                <th className="px-5 py-3 font-semibold">Invoices</th>
                <th className="px-5 py-3 font-semibold">Total Spent</th>
                <th className="px-5 py-3 font-semibold">Outstanding Due</th>
                <th className="px-5 py-3 text-center font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-600" />
                    Loading customers...
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No customers found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((cust) => (
                  <tr
                    key={cust.id}
                    className="cursor-pointer transition hover:bg-gray-50/50 dark:hover:bg-white/[0.02]"
                    onClick={() => handleOpenDetailsModal(cust)}
                  >
                    <td className="px-5 py-4 font-semibold text-gray-900 dark:text-white">
                      <div className="flex items-center gap-1.5">
                        <span>{cust.name}</span>
                        {renderCompanyBadge(cust)}
                      </div>
                      {cust.address && (
                        <div className="text-[11px] font-normal text-gray-400">{cust.address}</div>
                      )}
                    </td>
                    <td className="px-5 py-4">{renderContact(cust)}</td>
                    <td className="px-5 py-4">{renderBillsButton(cust)}</td>
                    <td className="whitespace-nowrap px-5 py-4 font-bold text-gray-900 dark:text-white">
                      {formatCurrency(cust.totalSpent)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">{renderOutstanding(cust)}</td>
                    <td className="px-5 py-4 text-center">{renderActions(cust)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODALS (separate files, same folder) */}
      <CustomerFormModal
        isOpen={isModalOpen}
        isEditing={!!editingCustomer}
        isSaving={isSaving}
        formData={formData}
        setFormData={setFormData}
        onClose={closeCustomerModal}
        onSubmit={handleSaveCustomer}
      />

      <CustomerInvoicesModal
        isOpen={isInvoicesModalOpen}
        customer={selectedCustomerForInvoices}
        invoices={customerInvoices}
        loading={loadingInvoices}
        onClose={closeInvoicesModal}
      />

      <CustomerDetailsModal
        isOpen={isDetailsModalOpen}
        customer={selectedCustomerForDetails}
        vehicles={customerVehicles}
        invoices={customerInvoices}
        loading={loadingDetails}
        onClose={closeDetailsModal}
      />
    </div>
  );
}
