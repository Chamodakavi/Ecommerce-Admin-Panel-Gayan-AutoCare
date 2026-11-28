import { createClient } from "@/utils/supabase/client";

const supabase = createClient();

export interface VehiclePayload {
  customer_id: string;
  vehicle_number: string;
  vehicle_type?: string;
  make?: string;
  model?: string;
  year?: number;
  engine_number?: string;
  chassis_number?: string;
  color?: string;
  fuel_type?: string;
  mileage?: number;
  notes?: string;
}

export interface Vehicle {
  id: string;
  customer_id: string;
  vehicle_number: string;
  vehicle_type: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  engine_number: string | null;
  chassis_number: string | null;
  color: string | null;
  fuel_type: string | null;
  mileage: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  customer_name?: string;
  customer_phone?: string;
}

export interface InvoiceItem {
  id?: string | number;
  product_name?: string;
  name?: string;
  quantity?: number;
  price?: number;
  total?: number;
  vehicle_number?: string;
}

export interface VehicleInvoice {
  id: string;
  invoice_number: string;
  grand_total: number;
  remaining_balance: number;
  payment_status: "Paid" | "Unpaid" | "Partial";
  created_at: string;
  items: InvoiceItem[];
}

export interface VehicleWithInvoices extends Vehicle {
  invoices: VehicleInvoice[];
}

type VehicleRow = Vehicle & {
  customers?: { name?: string | null; phone?: string | null } | null;
};

const vehicleSelect = `*, customers!inner (name, phone)`;

function withCustomer(row: VehicleRow): Vehicle {
  const { customers, ...vehicle } = row;
  return {
    ...vehicle,
    customer_name: customers?.name ?? undefined,
    customer_phone: customers?.phone ?? undefined,
  };
}

export async function getVehicles(): Promise<Vehicle[]> {
  const { data, error } = await supabase
    .from("vehicles")
    .select(vehicleSelect)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as VehicleRow[]).map(withCustomer);
}

export async function getVehicleById(id: string): Promise<VehicleWithInvoices | null> {
  const { data: row, error } = await supabase
    .from("vehicles")
    .select(vehicleSelect)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!row) return null;

  const vehicle = withCustomer(row as VehicleRow);
  const { data: invoiceRows, error: invoiceError } = await supabase
    .from("invoices")
    .select("id, invoice_number, grand_total, remaining_balance, payment_status, created_at, items, notes")
    .order("created_at", { ascending: false });
  if (invoiceError) throw invoiceError;

  // Match by registration number only. Customer-only matching incorrectly mixes
  // invoices when a customer owns more than one vehicle.
  const registration = vehicle.vehicle_number.toLocaleLowerCase();
  const matchingInvoices = (invoiceRows ?? []).filter((invoice: any) => {
    const items = Array.isArray(invoice.items) ? invoice.items : [];
    const inItems = items.some((item: InvoiceItem) =>
      [item.product_name, item.name, item.vehicle_number].some(
        (value) => typeof value === "string" && value.toLocaleLowerCase().includes(registration),
      ),
    );
    return inItems || (typeof invoice.notes === "string" && invoice.notes.toLocaleLowerCase().includes(registration));
  });

  return {
    ...vehicle,
    invoices: matchingInvoices.map((invoice: any) => ({
      id: String(invoice.id),
      invoice_number: invoice.invoice_number ?? "",
      grand_total: Number(invoice.grand_total) || 0,
      remaining_balance: Number(invoice.remaining_balance) || 0,
      payment_status: invoice.payment_status,
      created_at: invoice.created_at,
      items: Array.isArray(invoice.items) ? invoice.items : [],
    })),
  };
}

export async function searchVehicles(query: string): Promise<Vehicle[]> {
  const trimmed = query.trim();
  if (!trimmed) return getVehicles();
  const { data, error } = await supabase
    .from("vehicles")
    .select(vehicleSelect)
    .ilike("vehicle_number", `%${trimmed}%`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as VehicleRow[]).map(withCustomer);
}

export async function getVehiclesByCustomer(customerId: string): Promise<Vehicle[]> {
  const { data, error } = await supabase
    .from("vehicles")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Vehicle[];
}

export async function createVehicle(payload: VehiclePayload): Promise<Vehicle> {
  const { data, error } = await supabase.from("vehicles").insert(payload).select().single();
  if (error) throw error;
  return data as Vehicle;
}

export async function updateVehicle(id: string, payload: Partial<VehiclePayload>): Promise<Vehicle> {
  const { data, error } = await supabase
    .from("vehicles")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as Vehicle;
}

export async function deleteVehicle(id: string): Promise<boolean> {
  const { error } = await supabase.from("vehicles").delete().eq("id", id);
  if (error) throw error;
  return true;
}
