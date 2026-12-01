import type React from "react";
import { useEffect } from "react";
import { Car, Truck, Bike, Fuel, Settings } from "lucide-react";
import type { Vehicle, VehiclePayload } from "@/functions/vehicles";

export interface VehicleWithMetrics extends Vehicle {
  totalInvoices: number;
  totalSpent: number;
  unpaidBalance: number;
}

export const emptyForm: VehiclePayload = {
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

export const formatCurrency = (amount: number) =>
  `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const vehicleTypeIcons: Record<string, React.ElementType> = {
  car: Car,
  truck: Truck,
  motorcycle: Bike,
  van: Truck,
  bus: Truck,
  other: Settings,
};

export const fuelTypeIcons: Record<string, React.ElementType> = {
  petrol: Fuel,
  diesel: Fuel,
  electric: Settings,
  hybrid: Settings,
  cng: Fuel,
  lpg: Fuel,
  other: Settings,
};

/**
 * Shared modal behaviour: locks background scroll while the modal is open
 * and closes it on Escape. Prevents the page behind the modal from
 * scrolling on mobile (which makes modal headers look cut off).
 */
export function useModalBehavior(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);
}
