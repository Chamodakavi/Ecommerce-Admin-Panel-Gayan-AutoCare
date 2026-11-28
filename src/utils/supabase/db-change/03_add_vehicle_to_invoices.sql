-- 3. Add Vehicle Number to Invoices Table
-- This migration adds vehicle_number column to invoices table
-- and removes the need for company/shop name on invoices

-- Add vehicle_number column to invoices table
ALTER TABLE public.invoices
ADD COLUMN IF NOT EXISTS vehicle_number VARCHAR(50);

-- Create index for faster vehicle number searches
CREATE INDEX IF NOT EXISTS idx_invoices_vehicle_number ON public.invoices(vehicle_number);

-- Optional: If you want to keep track of which customer the vehicle belongs to
-- (this can be derived from vehicle_number lookup in vehicles table)
-- ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS vehicle_customer_id UUID REFERENCES public.customers(id);

-- Update RLS policy if needed (the existing policy should allow all operations)
-- No changes needed since policy is "Allow all operations on invoices"