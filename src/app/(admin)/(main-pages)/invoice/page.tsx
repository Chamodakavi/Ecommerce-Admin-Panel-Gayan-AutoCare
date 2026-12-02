"use client";

import React, { useState, useEffect, useRef } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import {
  Plus,
  Trash2,
  User,
  CreditCard,
  Download,
  Search,
  RotateCcw,
  Phone,
  Mail,
  UserCheck,
} from "lucide-react";
import {
  generateInvoicePDF,
  InvoiceItemData,
  InvoicePDFPayload,
} from "@/functions/invoiceGenerator";
import { createInvoice } from "@/functions/invoices";
import { getCustomers, createCustomer } from "@/functions/customers";
import { getProducts, reduceProductStock } from "@/functions/products";
import { getVehiclesByCustomer, createVehicle, Vehicle } from "@/functions/vehicles";
import { createClient } from "@/utils/supabase/client";
import { useAlert } from "@/components/common/Alert";

interface CustomerOption {
  id: string;
  name: string;
  company?: string | null;
  phone: string | null;
  email: string | null;
}

interface ProductOption {
  id: string;
  name: string;
  selling_price?: number | null;
  stock_quantity?: number | null;
}

interface FormInvoiceItem {
  id?: string;
  product_id?: string | null;
  name: string;
  quantity: number | "";
  unitPrice: number | "";
}

/** Auto-resizing textarea so long item descriptions wrap and remain 100% readable on mobile */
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
      className="w-full resize-none overflow-hidden rounded-lg border border-gray-200 bg-white px-3 py-2 pr-9 text-base leading-snug text-gray-800 break-words focus:border-blue-500 focus:outline-none sm:py-1.5 sm:text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
    />
  );
}

export default function GenerateInvoicePage() {
  const [isSaving, setIsSaving] = useState(false);
  const { showAlert, showConfirm } = useAlert();

  // Cashier / Staff Identity States
  const [cashierName, setCashierName] = useState("");
  const [cashierId, setCashierId] = useState("");

  // Customer Information States
  const [customerName, setCustomerName] = useState("");
  const [customerVehicleNumber, setCustomerVehicleNumber] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  // Vehicle Directory States
  const [customerVehicles, setCustomerVehicles] = useState<Vehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  // Invoice Meta
  const [invoiceNumber, setInvoiceNumber] = useState(
    `INV-${Date.now().toString().slice(-6)}`
  );
  const [invoiceDate, setInvoiceDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  // New Customer/Vehicle Creation States
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [creatingVehicle, setCreatingVehicle] = useState(false);

  // Payment & Calculation States
  const [paymentStatus, setPaymentStatus] = useState<(
    | "Paid"
    | "Unpaid"
    | "Partial"
  ) | null>(null);
  const [paidAmount, setPaidAmount] = useState<number | "">("");
  const [taxRate, setTaxRate] = useState<number | "">("");
  const [discount, setDiscount] = useState<number | "">("");

  // Items
  const [items, setItems] = useState<FormInvoiceItem[]>([
    { id: "1", name: "", quantity: "", unitPrice: "" },
  ]);

  // Autocomplete States
  const [allCustomers, setAllCustomers] = useState<CustomerOption[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<CustomerOption[]>([]);
  const [activeDropdown, setActiveDropdown] = useState<"name" | null>(null);
  const nameInputRef = useRef<HTMLDivElement>(null);

  // Product Directory (for Item autocomplete)
  const [allProducts, setAllProducts] = useState<ProductOption[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<ProductOption[]>([]);
  const [activeItemDropdownKey, setActiveItemDropdownKey] = useState<string | null>(null);
  const itemInputRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Read logged-in user and fetch customers on mount
  useEffect(() => {
    fetchCustomerDirectory();
    loadActiveCashier();
    fetchProductDirectory();
  }, []);

  const loadActiveCashier = () => {
    try {
      let activeUser: any = null;

      const stored = localStorage.getItem("user_session");
      if (stored) {
        activeUser = JSON.parse(stored);
      } else {
        const match = document.cookie.match(new RegExp("(^| )user_session=([^;]+)"));
        if (match) {
          activeUser = JSON.parse(decodeURIComponent(match[2]));
        }
      }

      if (activeUser) {
        const displayName =
          activeUser.display_name ||
          `${activeUser.first_name || ""} ${activeUser.last_name || ""}`.trim() ||
          activeUser.email ||
          "Staff Member";

        setCashierName(displayName);
        setCashierId(activeUser.id || "");
      } else {
        setCashierName("Admin / Cashier");
      }
    } catch (err) {
      console.error("Error reading cashier identity:", err);
      setCashierName("Admin / Cashier");
    }
  };

  const fetchCustomerDirectory = async () => {
    try {
      const data = await getCustomers();
      setAllCustomers(data || []);
    } catch (err: any) {
      console.error("Error loading customer directory:", err.message);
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

  const handleFilterCustomers = (query: string) => {
    setCustomerName(query);

    const trimmed = query.trim().toLowerCase();
    if (trimmed.length > 0) {
      const matches = allCustomers.filter(
        (c) =>
          c.name.toLowerCase().includes(trimmed) ||
          (c.phone && c.phone.includes(trimmed)) ||
          (c.email && c.email.toLowerCase().includes(trimmed))
      );
      setFilteredCustomers(matches);
      setActiveDropdown("name");
    } else {
      setFilteredCustomers([]);
      setActiveDropdown(null);
    }
  };

  const handleSelectCustomer = (customer: CustomerOption) => {
    setCustomerName(customer.name || "");
    setCustomerEmail(customer.email || "");
    setCustomerPhone(customer.phone || "");
    setActiveDropdown(null);
    setFilteredCustomers([]);
    setCustomerVehicleNumber("");

    setLoadingVehicles(true);
    getVehiclesByCustomer(customer.id)
      .then((vehicles) => {
        setCustomerVehicles(vehicles);
        setLoadingVehicles(false);
      })
      .catch((err) => {
        console.error("Error fetching vehicles:", err);
        setLoadingVehicles(false);
      });
  };

  const handleResetCustomerData = () => {
    setCustomerName("");
    setCustomerVehicleNumber("");
    setCustomerEmail("");
    setCustomerPhone("");
    setFilteredCustomers([]);
    setActiveDropdown(null);
    setCustomerVehicles([]);
  };

  const resetForm = () => {
    setCustomerName("");
    setCustomerVehicleNumber("");
    setCustomerEmail("");
    setCustomerPhone("");
    setFilteredCustomers([]);
    setActiveDropdown(null);
    setCustomerVehicles([]);

    setInvoiceNumber(generateNewInvoiceNumber());
    setInvoiceDate(new Date().toISOString().split("T")[0]);

    setPaymentStatus(null);
    setPaidAmount("");
    setTaxRate("");
    setDiscount("");

    setItems([{ id: "1", name: "", quantity: "", unitPrice: "" }]);

    setFilteredProducts([]);
    setActiveItemDropdownKey(null);
  };

  const handleFilterItems = (
    dropdownKey: string,
    id: string | undefined,
    query: string
  ) => {
    handleItemChange(id, "name", query);

    const trimmed = query.trim().toLowerCase();
    if (trimmed.length > 0) {
      const matches = allProducts.filter((p) =>
        p.name.toLowerCase().includes(trimmed)
      );
      setFilteredProducts(matches);
      setActiveItemDropdownKey(dropdownKey);
    } else {
      setFilteredProducts([]);
      setActiveItemDropdownKey(null);
    }
  };

  const handleSelectItem = (id: string | undefined, product: ProductOption) => {
    setItems(
      items.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          product_id: product.id,
          name: product.name,
          unitPrice:
            product.selling_price !== null && product.selling_price !== undefined
              ? product.selling_price
              : "",
        };
      })
    );
    setFilteredProducts([]);
    setActiveItemDropdownKey(null);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const clickedOutsideName =
        nameInputRef.current && !nameInputRef.current.contains(target);

      if (clickedOutsideName) {
        setActiveDropdown(null);
      }

      const clickedOutsideItem = Object.values(itemInputRefs.current).every(
        (ref) => !ref || !ref.contains(target)
      );
      if (clickedOutsideItem) {
        setActiveItemDropdownKey(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const numTaxRate = Number(taxRate) || 0;
  const numDiscount = Number(discount) || 0;
  const numPaidAmount = Number(paidAmount) || 0;

  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0
  );
  const taxAmount = (subtotal * numTaxRate) / 100;
  const grandTotal = Math.max(0, subtotal + taxAmount - numDiscount);
  const remainingBalance =
    paymentStatus === "Paid"
      ? 0
      : paymentStatus === "Unpaid"
      ? grandTotal
      : Math.max(0, grandTotal - numPaidAmount);

  const handleAddItem = () => {
    setItems([
      ...items,
      { id: Date.now().toString(), product_id: null, name: "", quantity: "", unitPrice: "" },
    ]);
    setActiveItemDropdownKey(null);
  };

  const handleRemoveItem = (id?: string) => {
    if (items.length > 1) {
      setItems(items.filter((item) => item.id !== id));
    }
  };

  const handleItemChange = (
    id: string | undefined,
    field: keyof FormInvoiceItem,
    value: string
  ) => {
    setItems(
      items.map((item) => {
        if (item.id !== id) return item;

        if (field === "name") {
          return { ...item, name: value };
        }

        if (value === "") {
          return { ...item, [field]: "" };
        }

        const parsed = parseFloat(value);
        return { ...item, [field]: isNaN(parsed) ? "" : parsed };
      })
    );
  };

  const generateNewInvoiceNumber = () => {
    const now = new Date();
    const timestamp = now.getTime().toString().slice(-8);
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `INV-${timestamp}-${random}`;
  };

  const handleGenerateAndSave = async () => {
    if (!customerName.trim()) {
      showAlert({
        type: "error",
        title: "Missing Customer",
        message: "Please enter the customer's name before proceeding.",
      });
      return;
    }

    const hasValidItem = items.some(
      (item) => item.name.trim() && (Number(item.quantity) || 0) > 0
    );
    if (!hasValidItem) {
      showAlert({
        type: "error",
        title: "Missing Items",
        message: "Please add at least one item with name and quantity.",
      });
      return;
    }

    const currentInvoiceNumber = generateNewInvoiceNumber();
    const formattedCustomerName = customerVehicleNumber.trim()
      ? `${customerName.trim()} (${customerVehicleNumber.trim()})`
      : customerName.trim();

    const formattedItems: InvoiceItemData[] = items
      .filter((item) => item.name.trim() && (Number(item.quantity) || 0) > 0)
      .map((item) => ({
        id: item.id,
        product_id: item.product_id || null,
        name: item.name,
        quantity: Number(item.quantity) || 0,
        unitPrice: Number(item.unitPrice) || 0,
      }));

    let existingCustomer = allCustomers.find(
      (c) => c.name.trim().toLowerCase() === customerName.trim().toLowerCase()
    );

    let existingVehicle = null;
    if (customerVehicleNumber.trim() && existingCustomer) {
      const vehicles = await getVehiclesByCustomer(existingCustomer.id);
      existingVehicle = vehicles.find(
        (v) => v.vehicle_number.toLowerCase() === customerVehicleNumber.trim().toLowerCase()
      );
    }

    if (!existingCustomer) {
      const confirmed = await new Promise<boolean>((resolve) => {
        showConfirm({
          title: "Create New Customer",
          message: `Customer "${customerName.trim()}" doesn't exist. Create new customer record?\n\nClick OK to create with current details (email/phone), or Cancel to skip and create later.`,
          onConfirm: () => resolve(true),
          onCancel: () => resolve(false),
          confirmText: "Create",
          cancelText: "Cancel",
        });
      });
      if (confirmed) {
        try {
          setCreatingCustomer(true);
          const newCustomer = await createCustomer({
            name: customerName.trim(),
            email: customerEmail || undefined,
            phone: customerPhone || undefined,
            company: "",
            address: "",
            notes: "Auto-created from invoice",
          });
          setAllCustomers((prev) => [...prev, newCustomer]);
          existingCustomer = newCustomer;
        } catch (err: any) {
          showAlert({
            type: "error",
            title: "Error",
            message: "Failed to create customer: " + err.message,
          });
          setCreatingCustomer(false);
          return;
        } finally {
          setCreatingCustomer(false);
        }
      }
    }

    if (customerVehicleNumber.trim() && existingCustomer && !existingVehicle) {
      const confirmed = await new Promise<boolean>((resolve) => {
        showConfirm({
          title: "Create New Vehicle",
          message: `Vehicle "${customerVehicleNumber.trim()}" not found for this customer. Create new vehicle record?\n\nClick OK to create basic vehicle record, or Cancel to skip and create later.`,
          onConfirm: () => resolve(true),
          onCancel: () => resolve(false),
          confirmText: "Create",
          cancelText: "Cancel",
        });
      });
      if (confirmed) {
        try {
          setCreatingVehicle(true);
          await createVehicle({
            customer_id: existingCustomer.id,
            vehicle_number: customerVehicleNumber.trim().toUpperCase(),
            vehicle_type: "",
            make: "",
            model: "",
            year: undefined,
            engine_number: "",
            chassis_number: "",
            color: "",
            fuel_type: "",
            mileage: 0,
            notes: "Auto-created from invoice",
          });
        } catch (err: any) {
          showAlert({
            type: "error",
            title: "Error",
            message: "Failed to create vehicle: " + err.message,
          });
          setCreatingVehicle(false);
          return;
        } finally {
          setCreatingVehicle(false);
        }
      }
    }

    if (!paymentStatus) {
      showAlert({
        type: "error",
        title: "Payment Status Required",
        message: "Please select a payment status before generating the invoice.",
      });
      return;
    }

    const payload: InvoicePDFPayload & {
      cashierName?: string;
      cashierId?: string;
      vehicleNumber?: string;
    } = {
      invoiceNumber: currentInvoiceNumber,
      invoiceDate,
      cashierName,
      cashierId,
      customerName: formattedCustomerName,
      customerEmail,
      customerPhone,
      vehicleNumber: customerVehicleNumber.trim() || undefined,
      items: formattedItems,
      paymentStatus,
      paidAmount: numPaidAmount,
      taxRate: numTaxRate,
      discount: numDiscount,
      subtotal,
      taxAmount,
      grandTotal,
      remainingBalance,
    };

    const supabase = createClient();

    try {
      setIsSaving(true);

      const stockErrors: string[] = [];
      for (const item of items) {
        if (item.product_id && item.name.trim() && (Number(item.quantity) || 0) > 0) {
          const { data: product, error: stockCheckError } = await supabase
            .from("products")
            .select("stock_quantity, name")
            .eq("id", item.product_id)
            .single();
          if (stockCheckError || !product) {
            stockErrors.push(`${item.name}: Product not found`);
          } else {
            const availableStock = product.stock_quantity || 0;
            const requestedQty = Number(item.quantity) || 0;
            if (availableStock < requestedQty) {
              stockErrors.push(
                `${product.name}: Only ${availableStock} available, requested ${requestedQty}`
              );
            }
          }
        }
      }

      if (stockErrors.length > 0) {
        showAlert({
          type: "error",
          title: "Insufficient Stock",
          message: "Cannot create invoice - Insufficient stock:\n" + stockErrors.join("\n"),
        });
        return;
      }

      await createInvoice(payload);

      for (const item of items) {
        if (item.product_id && item.name.trim() && (Number(item.quantity) || 0) > 0) {
          try {
            await reduceProductStock(item.product_id, Number(item.quantity) || 0);
          } catch (stockErr: any) {
            console.error(`Failed to reduce stock for ${item.name}:`, stockErr?.message);
          }
        }
      }

      await generateInvoicePDF(payload);
      showAlert({
        type: "success",
        title: "Success",
        message: "Invoice generated and saved successfully! Stock updated.",
      });

      resetForm();
    } catch (error: any) {
      showAlert({
        type: "error",
        title: "Error",
        message: "Failed to save invoice: " + (error.message || "Unknown error"),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const renderProductDropdown = (dropdownKey: string, itemId?: string) => {
    if (activeItemDropdownKey !== dropdownKey || filteredProducts.length === 0) {
      return null;
    }

    return (
      <div className="absolute left-0 top-full z-[9999] mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-gray-700 dark:bg-gray-800">
        {filteredProducts.map((prod) => (
          <button
            key={prod.id}
            type="button"
            onClick={() => handleSelectItem(itemId, prod)}
            className="flex w-full items-start justify-between gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-blue-50 dark:hover:bg-gray-700"
          >
            <span className="break-words text-sm font-medium text-gray-900 dark:text-white">
              {prod.name}
            </span>
            {prod.selling_price !== null && prod.selling_price !== undefined && (
              <span className="shrink-0 text-xs font-semibold text-blue-600 dark:text-blue-400">
                ${Number(prod.selling_price).toFixed(2)}
              </span>
            )}
          </button>
        ))}
      </div>
    );
  };

  const inputCls =
    "w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-base text-gray-800 focus:border-blue-500 focus:outline-none sm:py-2 sm:text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white";

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageBreadcrumb pageTitle="Create Invoice" />

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
        <div className="space-y-6 p-4 sm:space-y-8 sm:p-6">
          {/* Top Meta Info (Invoice #, Date, Cashier) */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                Invoice Number
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-base text-gray-800 focus:border-blue-500 focus:outline-none sm:py-2 sm:text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                Invoice Date
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-base text-gray-800 focus:border-blue-500 focus:outline-none sm:py-2 sm:text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-gray-700 dark:text-gray-300">
                <UserCheck className="h-4 w-4 text-blue-600" />
                Cashier / Issued By
              </label>
              <input
                type="text"
                readOnly
                value={cashierName}
                title="Current logged-in cashier"
                className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-100 px-3.5 py-2.5 text-base font-medium text-gray-700 select-none sm:py-2 sm:text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
              />
            </div>
          </div>

          {/* Customer Details Container */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/50 p-4 sm:p-5 dark:border-gray-800 dark:bg-gray-900/40">
            <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 sm:text-lg dark:text-white">
                <User className="h-4 w-4 text-blue-600" />
                Customer Information
              </h3>

              <button
                type="button"
                onClick={handleResetCustomerData}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-600 shadow-xs transition hover:bg-gray-100 hover:text-red-600 sm:w-auto sm:py-1.5 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-red-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Customer Data
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Customer Name Autocomplete */}
              <div className="relative" ref={nameInputRef}>
                <label className="mb-1 block text-xs font-medium text-gray-600 sm:text-sm dark:text-gray-400">
                  Customer Name *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="Search or type name..."
                    value={customerName}
                    onChange={(e) => handleFilterCustomers(e.target.value)}
                    onFocus={() => {
                      if (customerName.trim().length > 0 && filteredCustomers.length > 0) {
                        setActiveDropdown("name");
                      }
                    }}
                    className={`${inputCls} pr-9`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                    <Search className="h-4 w-4" />
                  </span>
                </div>

                {activeDropdown === "name" && filteredCustomers.length > 0 && (
                  <div className="absolute left-0 top-full z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-gray-700 dark:bg-gray-800">
                    <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                      Matching Customers
                    </div>
                    {filteredCustomers.map((cust) => (
                      <button
                        key={cust.id}
                        type="button"
                        onClick={() => handleSelectCustomer(cust)}
                        className="flex w-full flex-col items-start rounded-lg px-3 py-2 text-left transition hover:bg-blue-50 dark:hover:bg-gray-700"
                      >
                        <span className="text-sm font-semibold text-gray-900 dark:text-white">
                          {cust.name}
                        </span>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                          {cust.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {cust.phone}
                            </span>
                          )}
                          {cust.email && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {cust.email}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Vehicle Number */}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 sm:text-sm dark:text-gray-400">
                  Vehicle Registration No.
                </label>
                {loadingVehicles ? (
                  <div className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-500">
                    Loading vehicles...
                  </div>
                ) : customerVehicles.length > 0 ? (
                  <select
                    value={customerVehicleNumber}
                    onChange={(e) => setCustomerVehicleNumber(e.target.value.toUpperCase())}
                    className={inputCls}
                  >
                    <option value="">Select a vehicle or type new...</option>
                    {customerVehicles.map((veh) => (
                      <option key={veh.id} value={veh.vehicle_number}>
                        {veh.vehicle_number}{" "}
                        {veh.make && `(${veh.make} ${veh.model || ""} ${veh.year || ""})`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="e.g. WP CAA-1234"
                    value={customerVehicleNumber}
                    onChange={(e) => setCustomerVehicleNumber(e.target.value.toUpperCase())}
                    className={inputCls}
                  />
                )}
              </div>

              {/* Email Address */}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 sm:text-sm dark:text-gray-400">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="customer@example.com"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className={inputCls}
                />
              </div>

              {/* Phone Number */}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 sm:text-sm dark:text-gray-400">
                  Phone Number
                </label>
                <input
                  type="tel"
                  placeholder="+94 77 000 0000"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div>
            <h3 className="mb-3 text-base font-semibold text-gray-900 dark:text-white">
              Invoice Items
            </h3>

            {/* MOBILE VIEW: Stacked cards so full Item Description wraps and is 100% visible */}
            <div className="space-y-3 md:hidden">
              {items.map((item, idx) => {
                const mobileKey = `mobile-${item.id || idx}`;
                return (
                  <div
                    key={mobileKey}
                    className="rounded-xl border border-gray-200 bg-gray-50/60 p-3.5 dark:border-gray-800 dark:bg-gray-900/40"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        Item #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        disabled={items.length === 1}
                        aria-label="Remove item"
                        className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-900/20 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Full-width multi-line Item Description */}
                    <div
                      className="relative mb-3"
                      ref={(el) => {
                        itemInputRefs.current[mobileKey] = el;
                      }}
                    >
                      <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                        Item Description
                      </label>
                      <div className="relative">
                        <AutoResizeTextarea
                          placeholder="Item name / vehicle service..."
                          value={item.name}
                          onChange={(val) =>
                            handleFilterItems(mobileKey, item.id, val)
                          }
                          onFocus={() => {
                            if (
                              item.name.trim().length > 0 &&
                              filteredProducts.length > 0
                            ) {
                              setActiveItemDropdownKey(mobileKey);
                            }
                          }}
                        />
                        <span className="pointer-events-none absolute right-3 top-2.5 text-gray-400">
                          <Search className="h-4 w-4" />
                        </span>
                      </div>
                      {renderProductDropdown(mobileKey, item.id)}
                    </div>

                    {/* Qty, Unit Price & Total */}
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                          Qty
                        </label>
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) =>
                            handleItemChange(item.id, "quantity", e.target.value)
                          }
                          className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-base text-gray-800 placeholder-gray-400 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                          Price ($)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={item.unitPrice}
                          onChange={(e) =>
                            handleItemChange(item.id, "unitPrice", e.target.value)
                          }
                          className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-base text-gray-800 placeholder-gray-400 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                          Total ($)
                        </label>
                        <div className="flex h-[42px] items-center rounded-lg border border-gray-200 bg-gray-100 px-2.5 text-sm font-semibold text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white">
                          $
                          {(
                            (Number(item.quantity) || 0) *
                            (Number(item.unitPrice) || 0)
                          ).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* DESKTOP VIEW: Standard Table */}
            <div className="hidden overflow-visible md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 uppercase text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
                  <tr>
                    <th className="min-w-[200px] px-4 py-3">Item Description</th>
                    <th className="w-28 px-4 py-3">Quantity</th>
                    <th className="w-36 px-4 py-3">Unit Price ($)</th>
                    <th className="w-32 px-4 py-3">Total ($)</th>
                    <th className="w-12 px-4 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {items.map((item, idx) => {
                    const desktopKey = `desktop-${item.id || idx}`;
                    return (
                      <tr key={desktopKey}>
                        <td className="px-4 py-3 align-top">
                          <div
                            className="relative"
                            ref={(el) => {
                              itemInputRefs.current[desktopKey] = el;
                            }}
                          >
                            <AutoResizeTextarea
                              placeholder="Item name / vehicle service..."
                              value={item.name}
                              onChange={(val) =>
                                handleFilterItems(desktopKey, item.id, val)
                              }
                              onFocus={() => {
                                if (
                                  item.name.trim().length > 0 &&
                                  filteredProducts.length > 0
                                ) {
                                  setActiveItemDropdownKey(desktopKey);
                                }
                              }}
                            />
                            <span className="pointer-events-none absolute right-3 top-2 text-gray-400">
                              <Search className="h-4 w-4" />
                            </span>
                            {renderProductDropdown(desktopKey, item.id)}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <input
                            type="number"
                            min="1"
                            placeholder="Qty"
                            value={item.quantity}
                            onChange={(e) =>
                              handleItemChange(item.id, "quantity", e.target.value)
                            }
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm placeholder-gray-400 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                          />
                        </td>
                        <td className="px-4 py-3 align-top">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            value={item.unitPrice}
                            onChange={(e) =>
                              handleItemChange(item.id, "unitPrice", e.target.value)
                            }
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm placeholder-gray-400 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                          />
                        </td>
                        <td className="px-4 py-3 pt-4 align-top font-semibold text-gray-800 dark:text-gray-200">
                          $
                          {(
                            (Number(item.quantity) || 0) *
                            (Number(item.unitPrice) || 0)
                          ).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 pt-4 text-center align-top">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            disabled={items.length === 1}
                            className="text-gray-400 hover:text-red-600 disabled:opacity-30 dark:hover:text-red-400"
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
              disabled={activeItemDropdownKey !== null}
              className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-700 transition sm:w-auto sm:py-1.5 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 ${
                activeItemDropdownKey !== null
                  ? "cursor-not-allowed opacity-50"
                  : "hover:bg-gray-50"
              }`}
            >
              <Plus className="h-4 w-4" />
              Add Item
            </button>
          </div>

          {/* Payment & Summary */}
          <div className="grid grid-cols-1 gap-6 border-t border-gray-100 pt-6 sm:gap-8 md:grid-cols-2 dark:border-gray-800">
            <div className="space-y-4 rounded-xl border border-gray-100 bg-gray-50/50 p-4 sm:p-5 dark:border-gray-800 dark:bg-gray-900/40">
              <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 dark:text-white">
                <CreditCard className="h-4 w-4 text-blue-600" />
                Payment Status
              </h3>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 sm:text-sm dark:text-gray-400">
                  Payment Status
                </label>
                <select
                  value={paymentStatus ?? ""}
                  onChange={(e) =>
                    setPaymentStatus(
                      (e.target.value as
                        | "Paid"
                        | "Unpaid"
                        | "Partial") || null
                    )
                  }
                  className={inputCls}
                >
                  <option value="">Select Status</option>
                  <option value="Unpaid">Unpaid</option>
                  <option value="Partial">Partial / Half Payment</option>
                  <option value="Paid">Fully Paid</option>
                </select>
              </div>

              {paymentStatus === "Partial" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600 sm:text-sm dark:text-gray-400">
                    Paid Amount ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={paidAmount}
                    onChange={(e) =>
                      setPaidAmount(
                        e.target.value === "" ? "" : parseFloat(e.target.value) || 0
                      )
                    }
                    className={`${inputCls} placeholder-gray-400 dark:placeholder-gray-600`}
                  />
                </div>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-gray-100 bg-gray-50/30 p-4 sm:border-0 sm:bg-transparent sm:p-0 dark:border-gray-800">
              <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400">
                <span>Subtotal</span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  ${subtotal.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                <span>Tax Rate (%)</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={taxRate}
                  onChange={(e) =>
                    setTaxRate(
                      e.target.value === "" ? "" : parseFloat(e.target.value) || 0
                    )
                  }
                  className="w-24 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-right text-base placeholder-gray-400 focus:border-blue-500 focus:outline-none sm:w-20 sm:py-1 sm:text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                />
              </div>

              <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                <span>Discount ($)</span>
                <input
                  type="number"
                  min="0"
                  placeholder="0.00"
                  value={discount}
                  onChange={(e) =>
                    setDiscount(
                      e.target.value === "" ? "" : parseFloat(e.target.value) || 0
                    )
                  }
                  className="w-28 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-right text-base placeholder-gray-400 focus:border-blue-500 focus:outline-none sm:w-24 sm:py-1 sm:text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                />
              </div>

              <div className="border-t border-gray-200 pt-3 dark:border-gray-700">
                <div className="flex justify-between text-base font-bold text-gray-900 dark:text-white">
                  <span>Grand Total</span>
                  <span>${grandTotal.toFixed(2)}</span>
                </div>
              </div>

              {paymentStatus === "Partial" && (
                <div className="flex justify-between text-sm font-medium text-amber-600 dark:text-amber-400">
                  <span>Remaining Due</span>
                  <span>${remainingBalance.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Submission Bar */}
          <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-6 sm:flex-row sm:justify-end dark:border-gray-800">
            <button
              type="button"
              className="w-full rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto sm:py-2.5 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={handleGenerateAndSave}
              disabled={isSaving || creatingCustomer || creatingVehicle}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white shadow-md transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-300 disabled:opacity-50 sm:w-auto sm:py-2.5 dark:focus:ring-blue-800"
            >
              <Download className="h-4 w-4" />
              {isSaving ? "Saving..." : "Generate & Download PDF"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}