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
  Car,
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

  // New Customer/Vehicle Creation Modals
  const [showNewCustomerModal, setShowNewCustomerModal] = useState(false);
  const [showNewVehicleModal, setShowNewVehicleModal] = useState(false);
  const [pendingCustomerData, setPendingCustomerData] = useState<{ name: string; email: string; phone: string } | null>(null);
  const [pendingVehicleData, setPendingVehicleData] = useState<{ vehicleNumber: string; customerId: string } | null>(null);
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [creatingVehicle, setCreatingVehicle] = useState(false);

  // Payment & Calculation States
  const [paymentStatus, setPaymentStatus] = useState<
    "Paid" | "Unpaid" | "Partial"
  >("Unpaid");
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
  const [activeItemDropdownId, setActiveItemDropdownId] = useState<string | null>(null);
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

      // 1. Try reading from localStorage['user_session']
      const stored = localStorage.getItem("user_session");
      if (stored) {
        activeUser = JSON.parse(stored);
      } else {
        // 2. Fallback to cookies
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
    setCustomerVehicleNumber(""); // Clear vehicle number when customer changes
    
    // Fetch vehicles for this customer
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
    // Reset customer info
    setCustomerName("");
    setCustomerVehicleNumber("");
    setCustomerEmail("");
    setCustomerPhone("");
    setFilteredCustomers([]);
    setActiveDropdown(null);
    setCustomerVehicles([]);

    // Reset invoice meta (generate new invoice number, keep date as today)
    setInvoiceNumber(generateNewInvoiceNumber());
    setInvoiceDate(new Date().toISOString().split("T")[0]);

    // Reset payment & calculation
    setPaymentStatus("Unpaid");
    setPaidAmount("");
    setTaxRate("");
    setDiscount("");

    // Reset items to single empty item
    setItems([{ id: "1", name: "", quantity: "", unitPrice: "" }]);

    // Reset autocomplete states
    setFilteredProducts([]);
    setActiveItemDropdownId(null);
  };

  const handleFilterItems = (id: string | undefined, query: string) => {
    handleItemChange(id, "name", query);

    const trimmed = query.trim().toLowerCase();
    if (trimmed.length > 0) {
      const matches = allProducts.filter((p) =>
        p.name.toLowerCase().includes(trimmed)
      );
      setFilteredProducts(matches);
      setActiveItemDropdownId(id || null);
    } else {
      setFilteredProducts([]);
      setActiveItemDropdownId(null);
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
    setActiveItemDropdownId(null);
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
        setActiveItemDropdownId(null);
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
    setActiveItemDropdownId(null);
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
      showAlert({ type: "error", title: "Missing Customer", message: "Please enter the customer's name before proceeding." });
      return;
    }

    // Validate at least one item has name and quantity
    const hasValidItem = items.some(
      (item) => item.name.trim() && (Number(item.quantity) || 0) > 0
    );
    if (!hasValidItem) {
      showAlert({ type: "error", title: "Missing Items", message: "Please add at least one item with name and quantity." });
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

    // Check if customer exists
    let existingCustomer = allCustomers.find(
      (c) => c.name.trim().toLowerCase() === customerName.trim().toLowerCase()
    );

    // Check if vehicle exists (if vehicle number provided)
    let existingVehicle = null;
    if (customerVehicleNumber.trim() && existingCustomer) {
      const vehicles = await getVehiclesByCustomer(existingCustomer.id);
      existingVehicle = vehicles.find(
        (v) => v.vehicle_number.toLowerCase() === customerVehicleNumber.trim().toLowerCase()
      );
    }

    // Handle new customer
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
          // Add to local list for future lookups
          setAllCustomers((prev) => [...prev, newCustomer]);
          existingCustomer = newCustomer;
        } catch (err: any) {
          showAlert({ type: "error", title: "Error", message: "Failed to create customer: " + err.message });
          setCreatingCustomer(false);
          return;
        } finally {
          setCreatingCustomer(false);
        }
      }
    }

    // Handle new vehicle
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
          const newVehicle = await createVehicle({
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
          console.log("Created vehicle:", newVehicle);
        } catch (err: any) {
          showAlert({ type: "error", title: "Error", message: "Failed to create vehicle: " + err.message });
          setCreatingVehicle(false);
          return;
        } finally {
          setCreatingVehicle(false);
        }
      }
    }

    const payload: InvoicePDFPayload & { cashierName?: string; cashierId?: string; vehicleNumber?: string } = {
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

    // Create supabase client for stock checks
    const supabase = createClient();

    try {
      setIsSaving(true);

      // Pre-validate stock for all items with product_id before creating invoice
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
              stockErrors.push(`${product.name}: Only ${availableStock} available, requested ${requestedQty}`);
            }
          }
        }
      }

      if (stockErrors.length > 0) {
        showAlert({ type: "error", title: "Insufficient Stock", message: "Cannot create invoice - Insufficient stock:\n" + stockErrors.join("\n") });
        return;
      }

      await createInvoice(payload);

      // Reduce stock for each item that has a product_id
      for (const item of items) {
        if (item.product_id && item.name.trim() && (Number(item.quantity) || 0) > 0) {
          try {
            await reduceProductStock(item.product_id, Number(item.quantity) || 0);
          } catch (stockErr: any) {
            console.error(`Failed to reduce stock for ${item.name}:`, {
              message: stockErr?.message,
              code: stockErr?.code,
              details: stockErr?.details,
              hint: stockErr?.hint,
              name: stockErr?.name,
            });
            // This shouldn't happen since we pre-validated, but log if it does
          }
        }
      }

      generateInvoicePDF(payload);
      showAlert({ type: "success", title: "Success", message: "Invoice generated and saved successfully! Stock updated." });

      // Reset entire form for next invoice
      resetForm();
    } catch (error: any) {
      showAlert({ type: "error", title: "Error", message: "Failed to save invoice: " + (error.message || "Unknown error") });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Create Invoice" />

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
        <div className="space-y-8 p-6">
          {/* Top Meta Info (Invoice #, Date, Cashier) */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-md font-semibold text-gray-700 dark:text-gray-300">
                Invoice Number
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 text-md text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-2 block text-md font-semibold text-gray-700 dark:text-gray-300">
                Invoice Date
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-md text-gray-800 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            {/* Cashier / Issuer Field */}
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-md font-semibold text-gray-700 dark:text-gray-300">
                <UserCheck className="h-4 w-4 text-blue-600" />
                Cashier / Issued By
              </label>
              <input
                type="text"
                readOnly
                value={cashierName}
                title="Current logged-in cashier"
                className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-100 px-3.5 py-2 text-md font-medium text-gray-700 select-none dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
              />
            </div>
          </div>

          {/* Customer Details Container */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/50 p-5 dark:border-gray-800 dark:bg-gray-900/40">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xl font-semibold text-gray-900 dark:text-white">
                <User className="hidden md:block h-4 w-4 text-blue-600" />
                Customer Information
              </h3>

              <button
                type="button"
                onClick={handleResetCustomerData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-xs transition hover:bg-gray-100 hover:text-red-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-red-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Customer Data
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2">
              {/* Customer Name Autocomplete */}
              <div className="relative" ref={nameInputRef}>
                <label className="mb-1 block text-md text-gray-500 dark:text-gray-400">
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
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-md focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                    <Search className="h-4 w-4" />
                  </span>
                </div>

                {/* Name Dropdown */}
                {activeDropdown === "name" && filteredCustomers.length > 0 && (
                  <div className="absolute left-0 top-full z-50 mt-1 max-h-64 w-full min-w-[280px] overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-gray-700 dark:bg-gray-800">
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
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-gray-900 dark:text-white">
                            {cust.name}
                          </span>
                        </div>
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
                <label className="mb-1 block text-md text-gray-500 dark:text-gray-400">
                  Vehicle Registration No.
                </label>
                {loadingVehicles ? (
                  <div className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-md text-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-500">
                    Loading vehicles...
                  </div>
                ) : customerVehicles.length > 0 ? (
                  <select
                    value={customerVehicleNumber}
                    onChange={(e) => setCustomerVehicleNumber(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-md focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  >
                    <option value="">Select a vehicle or type new...</option>
                    {customerVehicles.map((veh) => (
                      <option key={veh.id} value={veh.vehicle_number}>
                        {veh.vehicle_number} {veh.make && `(${veh.make} ${veh.model || ""} ${veh.year || ""})`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder="e.g. WP CAA-1234"
                    value={customerVehicleNumber}
                    onChange={(e) => setCustomerVehicleNumber(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-md focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                )}
              </div>

              {/* Email Address */}
              <div>
                <label className="mb-1 block text-md text-gray-500 dark:text-gray-400">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="customer@example.com"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-md focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>

              {/* Phone Number */}
              <div>
                <label className="mb-1 block text-md text-gray-500 dark:text-gray-400">
                  Phone Number
                </label>
                <input
                  type="tel"
                  placeholder="+94 77 000 0000"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-md focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div>
            <h3 className="mb-3 text-md font-semibold text-gray-900 dark:text-white">
              Invoice Items
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-md">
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
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <div
                          className="relative"
                          ref={(el) => {
                            if (item.id) itemInputRefs.current[item.id] = el;
                          }}
                        >
                          <input
                            type="text"
                            placeholder="Item name / vehicle service..."
                            value={item.name}
                            onChange={(e) =>
                              handleFilterItems(item.id, e.target.value)
                            }
                            onFocus={() => {
                              if (item.name.trim().length > 0 && filteredProducts.length > 0) {
                                setActiveItemDropdownId(item.id || null);
                              }
                            }}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-md focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                            <Search className="h-4 w-4" />
                          </span>

                          {/* Item Dropdown */}
                          {activeItemDropdownId === item.id && filteredProducts.length > 0 && (
                            <div className="absolute left-0 top-full z-[9999] mt-1 max-h-64 w-full min-w-[200px] overflow-y-auto rounded-xl border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-800">
                              {filteredProducts.map((prod) => (
                                <button
                                  key={prod.id}
                                  type="button"
                                  onClick={() => handleSelectItem(item.id, prod)}
                                  className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-blue-50 dark:hover:bg-gray-700"
                                >
                                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                                    {prod.name}
                                  </span>
                                  {prod.selling_price !== null && prod.selling_price !== undefined && (
                                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                                      ${Number(prod.selling_price).toFixed(2)}
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) =>
                            handleItemChange(item.id, "quantity", e.target.value)
                          }
                          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-md placeholder-gray-400 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={item.unitPrice}
                          onChange={(e) =>
                            handleItemChange(item.id, "unitPrice", e.target.value)
                          }
                          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-md placeholder-gray-400 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                        />
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-200">
                        ${((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-center">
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
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={handleAddItem}
              disabled={activeItemDropdownId !== null}
              className={`mt-3 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-1.5 text-md font-medium text-gray-700 transition dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 ${activeItemDropdownId !== null ? "cursor-not-allowed opacity-50" : "hover:bg-gray-50"}`}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Item
            </button>
          </div>

          {/* Payment & Summary */}
          <div className="grid grid-cols-1 gap-8 border-t border-gray-100 pt-6 dark:border-gray-800 md:grid-cols-2">
            <div className="space-y-4 rounded-xl border border-gray-100 bg-gray-50/50 p-5 dark:border-gray-800 dark:bg-gray-900/40">
              <h3 className="flex items-center gap-2 text-md font-semibold text-gray-900 dark:text-white">
                <CreditCard className="h-4 w-4 text-blue-600" />
                Payment Status
              </h3>

              <div>
                <label className="mb-1 block text-md text-gray-500 dark:text-gray-400">
                  Payment Status
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) =>
                    setPaymentStatus(
                      e.target.value as "Paid" | "Unpaid" | "Partial"
                    )
                  }
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-md focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                >
                  <option value="Unpaid">Unpaid</option>
                  <option value="Partial">Partial / Half Payment</option>
                  <option value="Paid">Fully Paid</option>
                </select>
              </div>

              {paymentStatus === "Partial" && (
                <div>
                  <label className="mb-1 block text-md text-gray-500 dark:text-gray-400">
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
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-md placeholder-gray-400 focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:placeholder-gray-600"
                  />
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex justify-between text-md text-gray-600 dark:text-gray-400">
                <span>Subtotal</span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  ${subtotal.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-between text-md text-gray-600 dark:text-gray-400">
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
                  className="w-20 rounded border border-gray-200 bg-white px-2 py-1 text-right text-md placeholder-gray-400 focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                />
              </div>

              <div className="flex items-center justify-between text-md text-gray-600 dark:text-gray-400">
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
                  className="w-24 rounded border border-gray-200 bg-white px-2 py-1 text-right text-md placeholder-gray-400 focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder-gray-600"
                />
              </div>

              <div className="border-t border-gray-200 pt-3 dark:border-gray-700">
                <div className="flex justify-between text-md font-bold text-gray-900 dark:text-white">
                  <span>Grand Total</span>
                  <span>${grandTotal.toFixed(2)}</span>
                </div>
              </div>

              {paymentStatus === "Partial" && (
                <div className="flex justify-between text-md font-medium text-amber-600 dark:text-amber-400">
                  <span>Remaining Due</span>
                  <span>${remainingBalance.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Submission Bar */}
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-6 dark:border-gray-800">
            <button
              type="button"
              className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-md font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={handleGenerateAndSave}
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-md font-medium text-white shadow-md transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-300 disabled:opacity-50 dark:focus:ring-blue-800"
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