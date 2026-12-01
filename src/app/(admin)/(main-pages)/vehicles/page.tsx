"use client";

import React, { useEffect, useMemo, useState } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import {
  Search,
  Plus,
  Car,
  Wrench,
  Settings,
  Calendar,
  AlertTriangle,
  Loader2,
  Trash2,
  Edit,
  FileText,
  Eye,
  User,
  MapPin,
  Hash,
} from "lucide-react";

import { createClient } from "@/utils/supabase/client";
import {
  getVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  VehicleInvoice,
  InvoiceItem,
} from "@/functions/vehicles";

import VehicleFormModal, { CustomerOption } from "./VehicleFormModal";
import VehicleDetailsModal from "./VehicleDetailsModal";
import {
  VehicleWithMetrics,
  emptyForm,
  formatCurrency,
  vehicleTypeIcons,
  fuelTypeIcons,
} from "./vehicleShared";

const supabase = createClient();

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<VehicleWithMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleWithMetrics | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);

  // Vehicle Details Modal
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedVehicleForDetails, setSelectedVehicleForDetails] = useState<VehicleWithMetrics | null>(null);
  const [vehicleInvoices, setVehicleInvoices] = useState<VehicleInvoice[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // FETCH CUSTOMERS FOR DROPDOWN
  const fetchCustomers = async () => {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("id, name, phone")
        .order("name", { ascending: true });

      if (error) throw error;
      setCustomers(data || []);
    } catch (err) {
      console.error("Error loading customers:", err instanceof Error ? err.message : String(err));
    }
  };

  // FETCH VEHICLES AND INVOICE METRICS
  const fetchVehiclesAndMetrics = async () => {
    try {
      setLoading(true);

      const [vehicleList, { data: invList, error: invErr }] = await Promise.all([
        getVehicles(),
        supabase
          .from("invoices")
          .select(
            "id, invoice_number, grand_total, remaining_balance, payment_status, created_at, items, vehicle_number"
          ),
      ]);

      if (invErr) throw invErr;

      const invoices = invList || [];

      const enriched = (vehicleList || []).map((veh) => {
        const matchedInvoices = invoices.filter((inv) => {
          if (inv.vehicle_number === veh.vehicle_number) return true;

          const matchInItems = inv.items?.some(
            (item: any) =>
              item.product_name?.toLowerCase().includes(veh.vehicle_number.toLowerCase()) ||
              item.name?.toLowerCase().includes(veh.vehicle_number.toLowerCase()) ||
              item.vehicle_number === veh.vehicle_number
          );

          return matchInItems;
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
          ...veh,
          totalInvoices: matchedInvoices.length,
          totalSpent,
          unpaidBalance,
        };
      });

      setVehicles(enriched);
    } catch (err) {
      console.error("Error loading vehicles:", err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
    fetchVehiclesAndMetrics();
  }, []);

  // SEARCH VEHICLES
  const filteredVehicles = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    if (!q) return vehicles;

    return vehicles.filter((v) => {
      return (
        v.vehicle_number.toLowerCase().includes(q) ||
        (v.customer_name && v.customer_name.toLowerCase().includes(q)) ||
        (v.make && v.make.toLowerCase().includes(q)) ||
        (v.model && v.model.toLowerCase().includes(q)) ||
        (v.vehicle_type && v.vehicle_type.toLowerCase().includes(q)) ||
        (v.color && v.color.toLowerCase().includes(q)) ||
        (v.chassis_number && v.chassis_number.toLowerCase().includes(q)) ||
        (v.engine_number && v.engine_number.toLowerCase().includes(q))
      );
    });
  }, [vehicles, searchQuery]);

  // ADD VEHICLE
  const handleOpenAddModal = () => {
    setEditingVehicle(null);
    setFormData({ ...emptyForm });
    setIsModalOpen(true);
  };

  // EDIT VEHICLE
  const handleOpenEditModal = (veh: VehicleWithMetrics) => {
    setEditingVehicle(veh);

    setFormData({
      customer_id: veh.customer_id,
      vehicle_number: veh.vehicle_number,
      vehicle_type: veh.vehicle_type || "",
      make: veh.make || "",
      model: veh.model || "",
      year: veh.year || undefined,
      engine_number: veh.engine_number || "",
      chassis_number: veh.chassis_number || "",
      color: veh.color || "",
      fuel_type: veh.fuel_type || "",
      mileage: veh.mileage || 0,
      notes: veh.notes || "",
    });

    setIsModalOpen(true);
  };

  // SAVE VEHICLE
  const handleSaveVehicle = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.vehicle_number.trim()) {
      alert("Vehicle number is required.");
      return;
    }

    if (!formData.customer_id.trim()) {
      alert("Customer is required.");
      return;
    }

    try {
      setIsSaving(true);

      const payload = {
        ...formData,
        vehicle_number: formData.vehicle_number.trim(),
      };

      if (editingVehicle) {
        await updateVehicle(editingVehicle.id, payload);
      } else {
        await createVehicle(payload);
      }

      setIsModalOpen(false);
      setEditingVehicle(null);
      setFormData({ ...emptyForm });

      await fetchVehiclesAndMetrics();
    } catch (err) {
      alert("Error saving vehicle: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsSaving(false);
    }
  };

  // DELETE VEHICLE
  const handleDelete = async (id: string, vehicleNumber: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete vehicle \"" + vehicleNumber + "\"?"
    );

    if (!confirmed) return;

    try {
      await deleteVehicle(id);
      setVehicles((prev) => prev.filter((vehicle) => vehicle.id !== id));
    } catch (err) {
      alert("Error deleting vehicle: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  // OPEN VEHICLE DETAILS MODAL
  const handleOpenDetailsModal = async (veh: VehicleWithMetrics) => {
    setSelectedVehicleForDetails(veh);
    setVehicleInvoices([]);
    setIsDetailsModalOpen(true);
    setLoadingDetails(true);

    try {
      const { data, error } = await supabase
        .from("invoices")
        .select(
          "id, invoice_number, grand_total, remaining_balance, payment_status, created_at, items, vehicle_number"
        )
        .order("created_at", { ascending: false });

      if (error) throw error;

      const registration = veh.vehicle_number.toLocaleLowerCase();
      const matchedInvoices = (data || []).filter((inv) => {
        if (inv.vehicle_number && inv.vehicle_number.toLocaleLowerCase() === registration) return true;

        const items = Array.isArray(inv.items) ? inv.items : [];
        return items.some((item: InvoiceItem) =>
          [item.product_name, item.name, item.vehicle_number].some(
            (value) => typeof value === "string" && value.toLocaleLowerCase().includes(registration)
          )
        );
      });

      setVehicleInvoices(matchedInvoices as VehicleInvoice[]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("Error fetching vehicle invoices:", message);
      alert("Error loading invoices: " + message);
    } finally {
      setLoadingDetails(false);
    }
  };

  // CLOSE MODALS
  const closeVehicleModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingVehicle(null);
  };

  const closeDetailsModal = () => {
    if (loadingDetails) return;
    setIsDetailsModalOpen(false);
    setSelectedVehicleForDetails(null);
    setVehicleInvoices([]);
  };

  // KPI METRICS
  const totalVehicles = vehicles.length;
  const totalOutstanding = vehicles.reduce((sum, v) => sum + v.unpaidBalance, 0);

  const actionBtn =
    "rounded-md p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800";

  const renderOutstanding = (veh: VehicleWithMetrics) =>
    veh.unpaidBalance > 0 ? (
      <span className="font-bold text-red-600 dark:text-red-400">{formatCurrency(veh.unpaidBalance)}</span>
    ) : veh.totalInvoices > 0 ? (
      <span className="font-medium text-emerald-600 dark:text-emerald-400">Cleared</span>
    ) : (
      <span className="text-gray-400">—</span>
    );

  const renderTypeBadge = (veh: VehicleWithMetrics) => {
    if (!veh.vehicle_type) return null;
    const Icon = vehicleTypeIcons[veh.vehicle_type.toLowerCase()] || Settings;
    return (
      <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
        <Icon className="h-3 w-3" /> {veh.vehicle_type}
      </span>
    );
  };

  const renderActions = (veh: VehicleWithMetrics) => (
    <div className="flex items-center justify-center gap-1">
      <button type="button" onClick={(e) => { e.stopPropagation(); handleOpenDetailsModal(veh); }} title="View Details" aria-label="View Details" className={actionBtn + " hover:text-blue-600 dark:hover:text-blue-400"}><Eye className="h-4 w-4" /></button>
      <button type="button" onClick={(e) => { e.stopPropagation(); handleOpenEditModal(veh); }} title="Edit Vehicle" aria-label="Edit Vehicle" className={actionBtn + " hover:text-blue-600 dark:hover:text-blue-400"}><Edit className="h-4 w-4" /></button>
      <button type="button" onClick={(e) => { e.stopPropagation(); handleDelete(veh.id, veh.vehicle_number); }} title="Delete Vehicle" aria-label="Delete Vehicle" className={actionBtn + " hover:text-red-600 dark:hover:text-red-400"}><Trash2 className="h-4 w-4" /></button>
    </div>
  );

  // MAIN JSX
  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <PageBreadcrumb pageTitle="Vehicle Directory" />

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Vehicles</span>
            <div className="rounded-lg bg-blue-50 p-2 dark:bg-blue-900/30"><Car className="h-4 w-4 text-blue-600 dark:text-blue-400" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{totalVehicles}</div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Pending Receivables</span>
            <div className="rounded-lg bg-red-50 p-2 dark:bg-red-900/30"><AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" /></div>
          </div>
          <div className="mt-2 break-words text-2xl font-bold text-red-600 dark:text-red-400">{formatCurrency(totalOutstanding)}</div>
        </div>
      </div>

      {/* VEHICLE LIST */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-5 dark:border-gray-800">
          <div className="relative w-full sm:max-w-xs">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><Search className="h-4 w-4" /></span>
            <input
              type="text"
              placeholder="Search reg no, make, model, customer..."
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
            <Plus className="h-3.5 w-3.5" /> Add Vehicle
          </button>
        </div>

        {/* MOBILE: card list */}
       <div className="divide-y divide-red-700 block sm:hidden dark:divide-red-800">
          {loading ? (
            <div className="py-12 text-center text-xs text-gray-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-600" /> Loading vehicles...</div>
          ) : filteredVehicles.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-400">No vehicles found matching your criteria.</div>
          ) : (
            filteredVehicles.map((veh) => (
              <div
                key={veh.id}
                onClick={() => handleOpenDetailsModal(veh)}
                className="cursor-pointer space-y-3 p-4 text-xs transition active:bg-gray-50 dark:active:bg-white/[0.03]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white">
                      <Hash className="h-4 w-4 shrink-0 text-gray-400" />
                      <span className="break-all">{veh.vehicle_number}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {renderTypeBadge(veh)}
                      <span className="font-medium text-gray-900 dark:text-white">{veh.make || "—"} {veh.model || "—"}</span>
                    </div>
                    {(veh.year || veh.color) && (
                      <p className="mt-1 text-[11px] text-gray-400">
                        {veh.year && <><Calendar className="mr-0.5 inline h-3 w-3" />{veh.year}</>}
                        {veh.year && veh.color && " • "}
                        {veh.color && <>Color: {veh.color}</>}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">{renderOutstanding(veh)}</div>
                </div>

                <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300">
                  <User className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span className="font-medium">{veh.customer_name || "Unknown Customer"}</span>
                  {veh.customer_phone && <span className="text-[11px] text-gray-400">• {veh.customer_phone}</span>}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-2 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleOpenDetailsModal(veh); }}
                    className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1.5 font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                  >
                    <FileText className="h-3.5 w-3.5" /> {veh.totalInvoices} records
                  </button>
                  {renderActions(veh)}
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
                <th className="px-5 py-3 font-semibold">Registration</th>
                <th className="px-5 py-3 font-semibold">Vehicle Details</th>
                <th className="px-5 py-3 font-semibold">Owner</th>
                <th className="px-5 py-3 font-semibold">Specs</th>
                <th className="px-5 py-3 font-semibold">Service History</th>
                <th className="px-5 py-3 font-semibold">Outstanding</th>
                <th className="px-5 py-3 text-center font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr><td colSpan={7} className="py-12 text-center text-gray-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-600" /> Loading vehicles...</td></tr>
              ) : filteredVehicles.length === 0 ? (
                <tr><td colSpan={7} className="py-12 text-center text-gray-400">No vehicles found matching your criteria.</td></tr>
              ) : (
                filteredVehicles.map((veh) => (
                  <tr
                    key={veh.id}
                    className="cursor-pointer transition hover:bg-gray-50/50 dark:hover:bg-white/[0.02]"
                    onClick={() => handleOpenDetailsModal(veh)}
                  >
                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-gray-900 dark:text-white"><div className="flex items-center gap-2"><Hash className="h-4 w-4 text-gray-400" /> <span>{veh.vehicle_number}</span></div></td>
                    <td className="px-5 py-4"><div className="flex flex-col gap-1"><div className="flex items-center gap-2">{renderTypeBadge(veh)} <span className="font-medium text-gray-900 dark:text-white">{veh.make || "—"} {veh.model || "—"}</span></div>{veh.year && <span className="text-[11px] text-gray-400"><Calendar className="inline h-3 w-3" /> Year: {veh.year}</span>}{veh.color && <span className="text-[11px] text-gray-400">Color: {veh.color}</span>}</div></td>
                    <td className="px-5 py-4"><div className="flex flex-col gap-0.5"><div className="flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-gray-400" /> <span className="font-medium text-gray-900 dark:text-white">{veh.customer_name || "Unknown Customer"}</span></div>{veh.customer_phone && <span className="pl-6 text-[11px] text-gray-400">{veh.customer_phone}</span>}</div></td>
                    <td className="px-5 py-4 text-[11px] text-gray-600 dark:text-gray-400"><div className="flex flex-col gap-1">{veh.chassis_number && <div className="flex items-center gap-1.5"><MapPin className="h-3 w-3 text-gray-400" /> <span>Chassis: {veh.chassis_number}</span></div>}{veh.engine_number && <div className="flex items-center gap-1.5"><Settings className="h-3 w-3 text-gray-400" /> <span>Engine: {veh.engine_number}</span></div>}{veh.fuel_type && <div className="flex items-center gap-1.5">{React.createElement(fuelTypeIcons[veh.fuel_type?.toLowerCase()] || Settings, { className: "h-3 w-3 text-gray-400" })} <span>Fuel: {veh.fuel_type}</span></div>}{(veh.mileage ?? 0) > 0 && <div className="flex items-center gap-1.5"><Wrench className="h-3 w-3 text-gray-400" /> <span>Mileage: {(veh.mileage ?? 0).toLocaleString()} km</span></div>}{!veh.chassis_number && !veh.engine_number && !veh.fuel_type && !veh.mileage && <span className="text-gray-400">No specs recorded</span>}</div></td>
                    <td className="px-5 py-4"><button type="button" onClick={(e) => { e.stopPropagation(); handleOpenDetailsModal(veh); }} title="View Service History" className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-blue-50 px-2.5 py-1 font-medium text-blue-700 transition hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50"><FileText className="h-3.5 w-3.5" /> {veh.totalInvoices} records</button></td>
                    <td className="whitespace-nowrap px-5 py-4">{renderOutstanding(veh)}</td>
                    <td className="px-5 py-4 text-center">{renderActions(veh)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODALS (separate files, same folder) */}
      <VehicleFormModal
        isOpen={isModalOpen}
        isEditing={!!editingVehicle}
        isSaving={isSaving}
        formData={formData}
        setFormData={setFormData}
        customers={customers}
        onClose={closeVehicleModal}
        onSubmit={handleSaveVehicle}
      />

      <VehicleDetailsModal
        isOpen={isDetailsModalOpen}
        vehicle={selectedVehicleForDetails}
        invoices={vehicleInvoices}
        loading={loadingDetails}
        onClose={closeDetailsModal}
      />
    </div>
  );
}
