import { InvoiceItemData } from "@/functions/invoiceGenerator";

export interface StoredInvoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  cashier_name?: string | null;
  cashier_id?: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  vehicle_number?: string | null;
  items: InvoiceItemData[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  discount: number;
  grand_total: number;
  payment_status: "Paid" | "Unpaid" | "Partial";
  paid_amount: number;
  remaining_balance: number;
  created_at: string;
}

export interface ProductDirectoryItem {
  id: string;
  name: string;
  selling_price?: number | null;
  stock_quantity?: number | null;
}