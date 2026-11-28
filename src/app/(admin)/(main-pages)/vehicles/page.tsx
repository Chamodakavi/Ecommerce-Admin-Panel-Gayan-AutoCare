"use client";

import React, { useEffect, useMemo, useState } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import {
  Search,
  Plus,
  Car,
  Truck,
  Bike,
  Wrench,
  Fuel,
  Settings,
  Calendar,
  AlertTriangle,
  X,
  Save,
  Loader2,
  Trash2,
  Edit,
  FileText,
  AlertCircle,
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
  VehiclePayload,
  Vehicle,
  VehicleInvoice,
  InvoiceItem,
} from "@/functions/vehicles";

const supabase = createClient();

interface VehicleWithMetrics extends Vehicle {
  totalInvoices: number;
  totalSpent: number;
  unpaidBalance: number;
}

const emptyForm: VehiclePayload = {
  customer_id: "",
  vehicle_number: "",
  vehicle_type: "",
  make: "",
  model: "",
  year: undefined,
  engine_number: "",
  chassis_number: "",
  color: "",
  fuel_type: "",
  mileage: 0,
  notes: "",
};

const formatCurrency = (amount: number) =>
  `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const vehicleTypeIcons: Record<string, React.ElementType> = {
  car: Car,
  truck: Truck,
  motorcycle: Bike,
  van: Truck,
  bus: Truck,
  other: Settings,
};

const fuelTypeIcons: Record<string, React.ElementType> = {
  petrol: Fuel,
  diesel: Fuel,
  electric: Settings,
  hybrid: Settings,
  cng: Fuel,
  lpg: Fuel,
  other: Settings,
};

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<VehicleWithMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleWithMetrics | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [customers, setCustomers] = useState<Array<{ id: string; name: string; phone: string | null }>>([]);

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
            "id, invoice_number, grand_total, remaining_balance, payment_status, created_at, items"
          ),
      ]);

      if (invErr) throw invErr;

      const invoices = invList || [];

      const enriched = (vehicleList || []).map((veh) => {
        const matchedInvoices = invoices.filter((inv) => {
          const matchVehicleNumber =
            inv.items?.some((item: any) =>
              item.product_name?.includes(veh.vehicle_number) ||
              item.name?.includes(veh.vehicle_number) ||
              item.vehicle_number === veh.vehicle_number
            );

          return matchVehicleNumber;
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
      const query = supabase
        .from("invoices")
        .select(
          "id, invoice_number, grand_total, remaining_balance, payment_status, created_at, items"
        )
        .order("created_at", { ascending: false });

      const { data, error } = await query;

      if (error) throw error;

      const vehicleNumber = veh.vehicle_number;
      const registration = vehicleNumber.toLocaleLowerCase();
      const matchedInvoices = (data || []).filter((inv) => {
        const items = Array.isArray(inv.items) ? inv.items : [];
        const inItems = items.some((item: InvoiceItem) =>
          [item.product_name, item.name, item.vehicle_number].some(
            (value) => typeof value === "string" && value.toLocaleLowerCase().includes(registration),
          ),
        );
        return inItems;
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
  const totalMileage = vehicles.reduce((sum, v) => sum + (v.mileage || 0), 0);
  const vehiclesWithInvoices = vehicles.filter((v) => v.totalInvoices > 0).length;
  const totalOutstanding = vehicles.reduce((sum, v) => sum + v.unpaidBalance, 0);

  // MAIN JSX
  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Vehicle Directory" />

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Vehicles</span>
            <div className="rounded-lg bg-blue-50 p-2 dark:bg-blue-900/30"><Car className="h-4 w-4 text-blue-600 dark:text-blue-400" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{totalVehicles}</div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Vehicles with History</span>
            <div className="rounded-lg bg-emerald-50 p-2 dark:bg-emerald-900/30"><FileText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{vehiclesWithInvoices}</div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Mileage</span>
            <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-900/30"><Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{totalMileage.toLocaleString()} km</div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Pending Receivables</span>
            <div className="rounded-lg bg-red-50 p-2 dark:bg-red-900/30"><AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-red-600 dark:text-red-400">{formatCurrency(totalOutstanding)}</div>
        </div>
      </div>

      {/* VEHICLE TABLE */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-xs">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><Search className="h-4 w-4" /></span>
            <input type="text" placeholder="Search by reg no, make, model, customer..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-4 text-xs text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
          </div>
          <button type="button" onClick={handleOpenAddModal} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-blue-700"><Plus className="h-3.5 w-3.5" /> Add Vehicle</button>
        </div>

        <div className="overflow-x-auto">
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
                    className="transition hover:bg-gray-50/50 dark:hover:bg-white/[0.02] cursor-pointer"
                    onClick={() => handleOpenDetailsModal(veh)}
                  >
                    <td className="px-5 py-4 font-semibold text-gray-900 dark:text-white"><div className="flex items-center gap-2"><Hash className="h-4 w-4 text-gray-400" /> <span>{veh.vehicle_number}</span></div></td>
                    <td className="px-5 py-4"><div className="flex flex-col gap-1"><div className="flex items-center gap-2">{veh.vehicle_type && <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">{React.createElement(vehicleTypeIcons[veh.vehicle_type?.toLowerCase()] || Settings, { className: "h-3 w-3" })} {veh.vehicle_type}</span>} <span className="font-medium text-gray-900 dark:text-white">{veh.make || "—"} {veh.model || "—"}</span></div>{veh.year && <span className="text-[11px] text-gray-400"><Calendar className="inline h-3 w-3" /> Year: {veh.year}</span>}{veh.color && <span className="text-[11px] text-gray-400">Color: {veh.color}</span>}</div></td>
                    <td className="px-5 py-4"><div className="flex flex-col gap-0.5"><div className="flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-gray-400" /> <span className="font-medium text-gray-900 dark:text-white">{veh.customer_name || "Unknown Customer"}</span></div>{veh.customer_phone && <span className="text-[11px] text-gray-400 pl-6">{veh.customer_phone}</span>}</div></td>
                    <td className="px-5 py-4 text-[11px] text-gray-600 dark:text-gray-400"><div className="flex flex-col gap-1">{veh.chassis_number && <div className="flex items-center gap-1.5"><MapPin className="h-3 w-3 text-gray-400" /> <span>Chassis: {veh.chassis_number}</span></div>}{veh.engine_number && <div className="flex items-center gap-1.5"><Settings className="h-3 w-3 text-gray-400" /> <span>Engine: {veh.engine_number}</span></div>}{veh.fuel_type && <div className="flex items-center gap-1.5">{React.createElement(fuelTypeIcons[veh.fuel_type?.toLowerCase()] || Settings, { className: "h-3 w-3 text-gray-400" })} <span>Fuel: {veh.fuel_type}</span></div>}{(veh.mileage ?? 0) > 0 && <div className="flex items-center gap-1.5"><Wrench className="h-3 w-3 text-gray-400" /> <span>Mileage: {(veh.mileage ?? 0).toLocaleString()} km</span></div>}{!veh.chassis_number && !veh.engine_number && !veh.fuel_type && !veh.mileage && <span className="text-gray-400">No specs recorded</span>}</div></td>
                    <td className="px-5 py-4"><button type="button" onClick={(e) => { e.stopPropagation(); handleOpenDetailsModal(veh); }} title="View Service History" className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 font-medium text-blue-700 transition hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50"><FileText className="h-3.5 w-3.5" /> {veh.totalInvoices} records</button></td>
                    <td className="px-5 py-4">{veh.unpaidBalance > 0 ? <span className="font-bold text-red-600 dark:text-red-400">{formatCurrency(veh.unpaidBalance)}</span> : veh.totalInvoices > 0 ? <span className="font-medium text-emerald-600 dark:text-emerald-400">Cleared</span> : <span className="text-gray-400">—</span>}</td>
                    <td className="px-5 py-4 text-center"><div className="flex items-center justify-center gap-2"><button type="button" onClick={(e) => { e.stopPropagation(); handleOpenDetailsModal(veh); }} title="View Details" className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-800 dark:hover:text-blue-400"><Eye className="h-4 w-4" /></button><button type="button" onClick={(e) => { e.stopPropagation(); handleOpenEditModal(veh); }} title="Edit Vehicle" className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-800 dark:hover:text-blue-400"><Edit className="h-4 w-4" /></button><button type="button" onClick={(e) => { e.stopPropagation(); handleDelete(veh.id, veh.vehicle_number); }} title="Delete Vehicle" className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-red-600 dark:hover:bg-gray-800 dark:hover:text-red-400"><Trash2 className="h-4 w-4" /></button></div></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT VEHICLE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) closeVehicleModal(); }}>
          <div className="relative w-full max-w-2xl rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4 dark:border-gray-800"><h3 className="text-lg font-bold text-gray-900 dark:text-white">{editingVehicle ? "Edit Vehicle Details" : "Add New Vehicle"}</h3><button type="button" onClick={closeVehicleModal} disabled={isSaving} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"><X className="h-5 w-5" /></button></div>
            <form onSubmit={handleSaveVehicle} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Registration Number <span className="text-red-500">*</span></label><input type="text" required placeholder="e.g. WP CAA-1234" value={formData.vehicle_number} onChange={(e) => setFormData({ ...formData, vehicle_number: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" /></div><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Customer <span className="text-red-500">*</span></label><select required value={formData.customer_id} onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"><option value="">Select Customer</option>{customers.map((cust) => <option key={cust.id} value={cust.id}>{cust.name} {cust.phone ? "(" + cust.phone + ")" : ""}</option>)}</select></div></div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3"><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Vehicle Type</label><select value={formData.vehicle_type || ""} onChange={(e) => setFormData({ ...formData, vehicle_type: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"><option value="">Select Type</option><option value="car">Car</option><option value="truck">Truck</option><option value="motorcycle">Motorcycle</option><option value="van">Van</option><option value="bus">Bus</option><option value="other">Other</option></select></div><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Make / Brand</label><input type="text" placeholder="e.g. Toyota, Honda, BMW" value={formData.make || ""} onChange={(e) => setFormData({ ...formData, make: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" /></div><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Model</label><input type="text" placeholder="e.g. Corolla, Civic, X5" value={formData.model || ""} onChange={(e) => setFormData({ ...formData, model: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" /></div></div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3"><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Year</label><input type="number" min="1900" max={new Date().getFullYear() + 1} placeholder="e.g. 2023" value={formData.year || ""} onChange={(e) => setFormData({ ...formData, year: e.target.value ? parseInt(e.target.value) : undefined })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" /></div><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Color</label><input type="text" placeholder="e.g. White, Black, Red" value={formData.color || ""} onChange={(e) => setFormData({ ...formData, color: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" /></div><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Fuel Type</label><select value={formData.fuel_type || ""} onChange={(e) => setFormData({ ...formData, fuel_type: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"><option value="">Select Fuel</option><option value="petrol">Petrol</option><option value="diesel">Diesel</option><option value="electric">Electric</option><option value="hybrid">Hybrid</option><option value="cng">CNG</option><option value="lpg">LPG</option><option value="other">Other</option></select></div></div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3"><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Chassis Number</label><input type="text" placeholder="e.g. MA3EXMG1001234567" value={formData.chassis_number || ""} onChange={(e) => setFormData({ ...formData, chassis_number: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" /></div><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Engine Number</label><input type="text" placeholder="e.g. 2NZ-FE123456" value={formData.engine_number || ""} onChange={(e) => setFormData({ ...formData, engine_number: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" /></div><div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Mileage (km)</label><input type="number" min="0" placeholder="e.g. 45000" value={formData.mileage || 0} onChange={(e) => setFormData({ ...formData, mileage: e.target.value ? parseInt(e.target.value) : 0 })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" /></div></div>
              <div><label className="mb-1 block font-medium text-gray-700 dark:text-gray-300">Notes</label><textarea rows={3} placeholder="Additional notes, modifications, service reminders..." value={formData.notes || ""} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" /></div>
              <div className="flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-gray-800"><button type="button" onClick={closeVehicleModal} disabled={isSaving} className="rounded-lg border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">Cancel</button><button type="submit" disabled={isSaving} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50">{isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} {isSaving ? "Saving..." : editingVehicle ? "Update Vehicle" : "Save Vehicle"}</button></div>
            </form>
          </div>
        </div>
      )}

      {/* VEHICLE DETAILS / SERVICE HISTORY MODAL */}
      {isDetailsModalOpen && selectedVehicleForDetails && (
        <div className="fixed inset-0 z-[99998] flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) closeDetailsModal(); }}>
          <div className="relative w-full max-w-3xl rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4 dark:border-gray-800"><div><div className="flex items-center gap-3"><h3 className="text-lg font-bold text-gray-900 dark:text-white">{selectedVehicleForDetails.vehicle_number}</h3>{selectedVehicleForDetails.vehicle_type && <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">{React.createElement(vehicleTypeIcons[selectedVehicleForDetails.vehicle_type?.toLowerCase()] || Settings, { className: "h-3 w-3" })} {selectedVehicleForDetails.vehicle_type}</span>}</div><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{selectedVehicleForDetails.make || "—"} {selectedVehicleForDetails.model || "—"} {selectedVehicleForDetails.year && " (" + selectedVehicleForDetails.year + ")"}</p></div><button type="button" onClick={closeDetailsModal} disabled={loadingDetails} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"><X className="h-5 w-5" /></button></div>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs"><div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50"><p className="font-medium text-gray-500 dark:text-gray-400">Owner</p><p className="font-semibold text-gray-900 dark:text-white">{selectedVehicleForDetails.customer_name || "Unknown"}</p>{selectedVehicleForDetails.customer_phone && <p className="text-gray-500 dark:text-gray-400">{selectedVehicleForDetails.customer_phone}</p>}</div><div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50"><p className="font-medium text-gray-500 dark:text-gray-400">Chassis Number</p><p className="font-semibold text-gray-900 dark:text-white">{selectedVehicleForDetails.chassis_number || "—"}</p></div><div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50"><p className="font-medium text-gray-500 dark:text-gray-400">Engine Number</p><p className="font-semibold text-gray-900 dark:text-white">{selectedVehicleForDetails.engine_number || "—"}</p></div><div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50"><p className="font-medium text-gray-500 dark:text-gray-400">Color</p><p className="font-semibold text-gray-900 dark:text-white">{selectedVehicleForDetails.color || "—"}</p></div><div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50"><p className="font-medium text-gray-500 dark:text-gray-400">Fuel Type</p><p className="font-semibold text-gray-900 dark:text-white">{selectedVehicleForDetails.fuel_type || "—"}</p></div><div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50"><p className="font-medium text-gray-500 dark:text-gray-400">Mileage</p><p className="font-semibold text-gray-900 dark:text-white">{(selectedVehicleForDetails.mileage || 0).toLocaleString()} km</p></div></div>
            {selectedVehicleForDetails.notes && (
              <div className="mt-4 rounded-lg bg-gray-50 p-4 dark:bg-gray-800/50">
                <p className="font-medium text-gray-500 dark:text-gray-400">Notes</p>
                <p className="mt-1 text-xs text-gray-700 dark:text-gray-300">{selectedVehicleForDetails.notes}</p>
              </div>
            )}
            <div className="mt-5">
              <h4 className="font-semibold text-gray-900 dark:text-white">Service History</h4>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">View all service invoices and track unpaid or partially paid balances.</p>
              <div className="mt-4 max-h-[55vh] space-y-3 overflow-y-auto pr-1">
                {loadingDetails ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-blue-600" />
                    <p className="text-xs text-gray-400">Loading service history...</p>
                  </div>
                ) : vehicleInvoices.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <FileText className="h-10 w-10 text-gray-300 dark:text-gray-700" />
                    <p className="mt-3 text-xs font-medium text-gray-600 dark:text-gray-400">No service records found for this vehicle.</p>
                  </div>
                ) : (
                  vehicleInvoices.map((inv) => {
                    const isUnpaidOrPartial = inv.payment_status === "Unpaid" || inv.payment_status === "Partial";
                    const badgeClass = inv.payment_status === "Paid"
                      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                      : inv.payment_status === "Partial"
                      ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                      : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
                    const rowClass = "flex flex-col gap-2 rounded-xl border p-4 transition " + (isUnpaidOrPartial
                      ? "border-red-200 bg-red-50/40 dark:border-red-900/40 dark:bg-red-900/10"
                      : "border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-800/40");
                    const statusBadgeClass = "rounded-full px-2 py-0.5 text-[10px] font-semibold " + badgeClass;
                    return (
                      <div key={inv.id} className={rowClass}>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-gray-900 dark:text-white">{inv.invoice_number}</span>
                            <span className={statusBadgeClass}>{inv.payment_status}</span>
                          </div>
                          <span className="shrink-0 text-xs text-gray-400">{new Date(inv.created_at).toLocaleDateString()}</span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-2 text-xs dark:border-gray-800">
                          <div>
                            <span className="text-gray-500 dark:text-gray-400">Total: </span>
                            <span className="font-bold text-gray-800 dark:text-gray-200">{formatCurrency(Number(inv.grand_total) || 0)}</span>
                          </div>
                          {isUnpaidOrPartial && (
                            <div className="flex items-center gap-1.5 font-bold text-red-600 dark:text-red-400">
                              <AlertCircle className="h-3.5 w-3.5" />
                              <span>Due: {formatCurrency(Number(inv.remaining_balance) || 0)}</span>
                            </div>
                          )}
                          {inv.items && inv.items.length > 0 && (
                            <div className="w-full mt-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Services:</p>
                              <div className="flex flex-wrap gap-1.5">
                                {inv.items.map((item, idx) => (
                                  <span key={idx} className="rounded bg-gray-100 px-2 py-0.5 text-[10px] text-gray-600 dark:bg-gray-800 dark:text-gray-300">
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
            <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4 dark:border-gray-800">
              <span className="text-xs text-gray-500 dark:text-gray-400">Total Records: <span className="font-bold text-gray-800 dark:text-white">{vehicleInvoices.length}</span></span>
              <button type="button" onClick={closeDetailsModal} disabled={loadingDetails} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
