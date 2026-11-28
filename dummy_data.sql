-- 1. Insert dummy customers
INSERT INTO public.customers (name, phone, email, address, notes)
VALUES 
('Kasun Perera', '0771234567', 'kasun@example.com', 'Colombo, Sri Lanka', 'VIP Client'),
('Dilshan Silva', '0719876543', 'dilshan@example.com', 'Kandy, Sri Lanka', 'Regular');

-- 2. Insert dummy vehicles
INSERT INTO public.vehicles (customer_id, vehicle_number, vehicle_type, make, model, year, color, fuel_type, mileage)
VALUES
((SELECT id FROM public.customers WHERE name = 'Kasun Perera' LIMIT 1), 'BFO-5857', 'Car', 'Toyota', 'Corolla', 2020, 'White', 'Petrol', 45000),
((SELECT id FROM public.customers WHERE name = 'Kasun Perera' LIMIT 1), 'WP-CAB-1234', 'Van', 'Suzuki', 'Every', 2018, 'Silver', 'Petrol', 60000),
((SELECT id FROM public.customers WHERE name = 'Dilshan Silva' LIMIT 1), 'EP-CB-5555', 'Car', 'Honda', 'Civic', 2022, 'Black', 'Petrol', 12000);