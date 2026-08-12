-- Development seed data. Never run against production.
-- Baseline reference data (roles, permissions, categories, features, fees,
-- settings, default location) is created by migrations; this file adds
-- realistic sample records for local development.

-- Deterministic UUIDs make cross-references and manual testing easier.
-- Trailers:  a0000000-0000-0000-0000-0000000000XX
-- Customers: c0000000-0000-0000-0000-0000000000XX
-- Leads:     d0000000-0000-0000-0000-0000000000XX
-- Quotes:    e0000000-0000-0000-0000-0000000000XX

do $$
declare
  v_location_id uuid;
  v_cat_food uuid;
  v_cat_concession uuid;
  v_cat_kitchen uuid;
  v_cat_beverage uuid;
  v_cat_specialty uuid;
begin
  select id into v_location_id from public.locations where code = 'MAIN';
  select id into v_cat_food from public.trailer_categories where slug = 'food-trailer';
  select id into v_cat_concession from public.trailer_categories where slug = 'concession-trailer';
  select id into v_cat_kitchen from public.trailer_categories where slug = 'commercial-kitchen-trailer';
  select id into v_cat_beverage from public.trailer_categories where slug = 'beverage-trailer';
  select id into v_cat_specialty from public.trailer_categories where slug = 'specialty-trailer';

  -- -------------------------------------------------------------------------
  -- Trailers (10)
  -- -------------------------------------------------------------------------
  insert into public.trailers (
    id, location_id, trailer_category_id, unit_number, slug, name,
    short_description, description,
    vin, manufacturer, model, model_year,
    length, width, height, empty_weight, gvwr, axle_count,
    electrical_service, generator_required,
    water_capacity, wastewater_capacity, propane_configuration, hitch_type,
    status, rental_enabled, sale_enabled, featured, website_visible,
    daily_rate, weekly_rate, monthly_rate, security_deposit, cleaning_fee,
    minimum_rental_days, sale_price
  ) values
  (
    'a0000000-0000-0000-0000-000000000001', v_location_id, v_cat_food,
    'FT-101', 'the-workhorse-16ft-food-trailer', 'The Workhorse — 16ft Food Trailer',
    'Our most popular 16ft kitchen with fryers, flat top and full hood system.',
    'A fully equipped 16-foot mobile kitchen built for high-volume service. Includes a double fryer, 36-inch flat top, commercial hood with fire suppression, three-compartment sink and generous prep space. Ready for health inspection from day one.',
    '1F9US1620MduMMY01', 'Cargo Craft', 'CK-16', 2023,
    16, 8.5, 10.5, 4200, 7000, 2,
    '50A / 240V', false,
    40, 60, 'Dual 40lb tanks', 'Bumper pull 2 5/16"',
    'available', true, false, true, true,
    275, 1500, 4800, 750, 175, 2, null
  ),
  (
    'a0000000-0000-0000-0000-000000000002', v_location_id, v_cat_food,
    'FT-102', 'big-tex-24ft-kitchen', 'Big Tex — 24ft Commercial Kitchen',
    '24ft heavy-duty kitchen with walk-in style cold storage and dual fryers.',
    'Our largest rental kitchen. 24 feet of commercial cooking capacity: dual fryers, 48-inch flat top, 6-burner range, double-door reach-in refrigerator plus chest freezer. Ideal for festivals and high-volume catering.',
    '1F9US2420MduMMY02', 'Freedom Trailers', 'FK-24', 2024,
    24, 8.5, 11, 6800, 9900, 2,
    '50A / 240V', false,
    65, 90, 'Dual 100lb tanks', 'Gooseneck',
    'rented', true, false, true, true,
    395, 2200, 7200, 1000, 225, 3, null
  ),
  (
    'a0000000-0000-0000-0000-000000000003', v_location_id, v_cat_concession,
    'CT-201', 'fairway-14ft-concession', 'Fairway — 14ft Concession Trailer',
    'Classic concession setup for fairs and events: fryers, warmers, big serving window.',
    'A 14-foot concession trailer configured for fair-style menus: corn dogs, funnel cakes, fried favorites. Double serving windows, dual fryers, warming cabinet and plenty of dry storage.',
    '1F9US1420MduMMY03', 'Cargo Craft', 'CN-14', 2022,
    14, 8, 10, 3600, 7000, 2,
    '30A / 120V', true,
    30, 45, 'Single 40lb tank', 'Bumper pull 2"',
    'available', true, false, false, true,
    225, 1250, 4000, 500, 150, 2, null
  ),
  (
    'a0000000-0000-0000-0000-000000000004', v_location_id, v_cat_beverage,
    'BT-301', 'daily-grind-12ft-coffee', 'Daily Grind — 12ft Coffee & Beverage Trailer',
    'Compact espresso and smoothie trailer with under-counter refrigeration.',
    'A nimble 12-foot beverage trailer with espresso-ready electrical, under-counter refrigeration, blender station, hand wash and three-compartment sinks. Perfect for coffee, smoothies, aguas frescas or cocktail service (where permitted).',
    '1F9US1220MduMMY04', 'Sierra Builders', 'BV-12', 2023,
    12, 7, 9.5, 2800, 5200, 1,
    '30A / 120V', true,
    35, 50, 'None', 'Bumper pull 2"',
    'available', true, false, true, true,
    195, 1050, 3400, 400, 125, 1, null
  ),
  (
    'a0000000-0000-0000-0000-000000000005', v_location_id, v_cat_kitchen,
    'KT-401', 'commissary-28ft-production-kitchen', 'Commissary — 28ft Production Kitchen',
    'Full production kitchen trailer for commissary and disaster-relief scale cooking.',
    'A 28-foot production kitchen with a full hood line: 6-burner range, double convection oven, tilt skillet, dual fryers, plus walk-in style refrigeration. Designed for commissary operations, disaster relief and large-scale catering.',
    '1F9US2820MduMMY05', 'Freedom Trailers', 'PK-28', 2024,
    28, 8.5, 11.5, 8900, 14000, 3,
    '100A / 240V', false,
    100, 150, 'Dual 100lb tanks', 'Gooseneck',
    'maintenance', true, false, false, true,
    495, 2800, 9500, 1500, 300, 3, null
  ),
  (
    'a0000000-0000-0000-0000-000000000006', v_location_id, v_cat_food,
    'FT-103', 'starter-14ft-food-trailer', 'Starter — 14ft Food Trailer',
    'Budget-friendly 14ft kitchen, great for first-time operators.',
    'A clean, simple 14-foot kitchen for operators getting started: flat top, single fryer, two-door prep fridge, full sink package and hood. Easy to tow, easy to run.',
    '1F9US1420MduMMY06', 'Cargo Craft', 'CK-14', 2021,
    14, 8, 10, 3400, 7000, 2,
    '50A / 240V', false,
    30, 45, 'Single 40lb tank', 'Bumper pull 2"',
    'reserved', true, false, false, true,
    185, 1000, 3200, 500, 150, 2, null
  ),
  (
    'a0000000-0000-0000-0000-000000000007', v_location_id, v_cat_food,
    'FS-501', 'turnkey-18ft-taco-rig-for-sale', 'Turnkey 18ft Taco Rig — For Sale',
    'Fully built 18ft taco trailer, lightly used, ready to operate.',
    'A 2023-built 18-foot taco trailer with a 48-inch flat top, steamer, dual reach-in refrigerators and premium finish-out. One owner, meticulously maintained, health-inspection ready. Sold with all equipment shown.',
    '1F9US1820MduMMY07', 'Sierra Builders', 'TC-18', 2023,
    18, 8.5, 10.5, 5200, 9900, 2,
    '50A / 240V', false,
    45, 65, 'Dual 40lb tanks', 'Bumper pull 2 5/16"',
    'for_sale', false, true, true, true,
    null, null, null, null, null, 1, 68500
  ),
  (
    'a0000000-0000-0000-0000-000000000008', v_location_id, v_cat_concession,
    'FS-502', 'shaved-ice-10ft-for-sale', 'Shaved Ice 10ft Trailer — For Sale',
    'Compact shaved-ice/snow cone trailer, perfect seasonal business.',
    'A 10-foot shaved ice trailer with two Southern Snow shavers, syrup rail, chest freezer and bright, eye-catching graphics package. A proven seasonal money-maker.',
    '1F9US1020MduMMY08', 'Cargo Craft', 'SI-10', 2020,
    10, 7, 9, 2100, 3500, 1,
    '30A / 120V', true,
    20, 25, 'None', 'Bumper pull 2"',
    'for_sale', false, true, false, true,
    null, null, null, null, null, 1, 24900
  ),
  (
    'a0000000-0000-0000-0000-000000000009', v_location_id, v_cat_specialty,
    'ST-601', 'mobile-boutique-20ft', 'Mobile Boutique — 20ft Specialty Trailer',
    'Custom retail/boutique trailer with display walls and AC.',
    'A 20-foot specialty trailer built out as a mobile boutique: display walls, changing room, LED lighting and rooftop AC. Also suitable as a mobile office or pop-up showroom.',
    '1F9US2020MduMMY09', 'Sierra Builders', 'SP-20', 2022,
    20, 8.5, 11, 4800, 7000, 2,
    '30A / 120V', true,
    null, null, 'None', 'Bumper pull 2 5/16"',
    'available', true, true, false, true,
    245, 1350, 4400, 600, 100, 2, 42000
  ),
  (
    'a0000000-0000-0000-0000-000000000010', v_location_id, v_cat_food,
    'FT-104', 'retired-12ft-unit', 'Retired 12ft Unit',
    'Former rental unit, retired from the fleet.',
    'A retired 12-foot unit kept for parts and internal use. Not available to customers.',
    '1F9US1220MduMMY10', 'Cargo Craft', 'CK-12', 2016,
    12, 7, 9.5, 2600, 5200, 1,
    '30A / 120V', true,
    25, 35, 'Single 20lb tank', 'Bumper pull 2"',
    'inactive', false, false, false, false,
    null, null, null, null, null, 1, null
  );

  -- -------------------------------------------------------------------------
  -- Feature assignments
  -- -------------------------------------------------------------------------
  insert into public.trailer_feature_assignments (trailer_id, feature_id, value)
  select t.trailer_id, f.id, t.value
  from (
    values
      ('a0000000-0000-0000-0000-000000000001'::uuid, 'fryer', 'Double basket'),
      ('a0000000-0000-0000-0000-000000000001', 'flat-top', '36"'),
      ('a0000000-0000-0000-0000-000000000001', 'hood', null),
      ('a0000000-0000-0000-0000-000000000001', 'fire-suppression', null),
      ('a0000000-0000-0000-0000-000000000001', 'refrigerator', 'Two-door reach-in'),
      ('a0000000-0000-0000-0000-000000000001', 'three-compartment-sink', null),
      ('a0000000-0000-0000-0000-000000000001', 'hand-wash-sink', null),
      ('a0000000-0000-0000-0000-000000000001', 'water-heater', null),
      ('a0000000-0000-0000-0000-000000000001', 'serving-window', null),
      ('a0000000-0000-0000-0000-000000000002', 'fryer', 'Dual double-basket'),
      ('a0000000-0000-0000-0000-000000000002', 'flat-top', '48"'),
      ('a0000000-0000-0000-0000-000000000002', 'grill', '6-burner range'),
      ('a0000000-0000-0000-0000-000000000002', 'hood', null),
      ('a0000000-0000-0000-0000-000000000002', 'fire-suppression', null),
      ('a0000000-0000-0000-0000-000000000002', 'refrigerator', 'Double-door reach-in'),
      ('a0000000-0000-0000-0000-000000000002', 'freezer', 'Chest freezer'),
      ('a0000000-0000-0000-0000-000000000002', 'air-conditioning', null),
      ('a0000000-0000-0000-0000-000000000002', 'three-compartment-sink', null),
      ('a0000000-0000-0000-0000-000000000002', 'hand-wash-sink', null),
      ('a0000000-0000-0000-0000-000000000003', 'fryer', 'Dual'),
      ('a0000000-0000-0000-0000-000000000003', 'serving-window', 'Double'),
      ('a0000000-0000-0000-0000-000000000003', 'hood', null),
      ('a0000000-0000-0000-0000-000000000003', 'hand-wash-sink', null),
      ('a0000000-0000-0000-0000-000000000003', 'generator', 'Included'),
      ('a0000000-0000-0000-0000-000000000004', 'refrigerator', 'Under-counter x2'),
      ('a0000000-0000-0000-0000-000000000004', 'three-compartment-sink', null),
      ('a0000000-0000-0000-0000-000000000004', 'hand-wash-sink', null),
      ('a0000000-0000-0000-0000-000000000004', 'water-heater', null),
      ('a0000000-0000-0000-0000-000000000004', 'serving-window', null),
      ('a0000000-0000-0000-0000-000000000004', 'air-conditioning', null),
      ('a0000000-0000-0000-0000-000000000005', 'fryer', 'Dual'),
      ('a0000000-0000-0000-0000-000000000005', 'grill', '6-burner range'),
      ('a0000000-0000-0000-0000-000000000005', 'hood', 'Full line'),
      ('a0000000-0000-0000-0000-000000000005', 'fire-suppression', null),
      ('a0000000-0000-0000-0000-000000000005', 'refrigerator', 'Walk-in style'),
      ('a0000000-0000-0000-0000-000000000005', 'freezer', null),
      ('a0000000-0000-0000-0000-000000000005', 'air-conditioning', null),
      ('a0000000-0000-0000-0000-000000000005', 'prep-table', 'Dual stations'),
      ('a0000000-0000-0000-0000-000000000006', 'flat-top', '24"'),
      ('a0000000-0000-0000-0000-000000000006', 'fryer', 'Single'),
      ('a0000000-0000-0000-0000-000000000006', 'hood', null),
      ('a0000000-0000-0000-0000-000000000006', 'refrigerator', 'Prep fridge'),
      ('a0000000-0000-0000-0000-000000000006', 'three-compartment-sink', null),
      ('a0000000-0000-0000-0000-000000000006', 'hand-wash-sink', null),
      ('a0000000-0000-0000-0000-000000000007', 'flat-top', '48"'),
      ('a0000000-0000-0000-0000-000000000007', 'refrigerator', 'Dual reach-in'),
      ('a0000000-0000-0000-0000-000000000007', 'hood', null),
      ('a0000000-0000-0000-0000-000000000007', 'fire-suppression', null),
      ('a0000000-0000-0000-0000-000000000007', 'three-compartment-sink', null),
      ('a0000000-0000-0000-0000-000000000007', 'serving-window', null),
      ('a0000000-0000-0000-0000-000000000008', 'freezer', 'Chest freezer'),
      ('a0000000-0000-0000-0000-000000000008', 'serving-window', null),
      ('a0000000-0000-0000-0000-000000000008', 'hand-wash-sink', null),
      ('a0000000-0000-0000-0000-000000000009', 'air-conditioning', 'Rooftop'),
      ('a0000000-0000-0000-0000-000000000009', 'generator', 'Optional add-on')
  ) as t(trailer_id, feature_slug, value)
  join public.trailer_features f on f.slug = t.feature_slug;

  -- -------------------------------------------------------------------------
  -- Equipment
  -- -------------------------------------------------------------------------
  insert into public.trailer_equipment (trailer_id, name, manufacturer, model, quantity, notes) values
    ('a0000000-0000-0000-0000-000000000001', '40lb Double Fryer', 'Pitco', 'SG14', 1, null),
    ('a0000000-0000-0000-0000-000000000001', '36" Flat Top Griddle', 'Vulcan', 'MSA36', 1, null),
    ('a0000000-0000-0000-0000-000000000001', 'Two-Door Reach-In Refrigerator', 'True', 'T-49', 1, null),
    ('a0000000-0000-0000-0000-000000000002', 'Double-Basket Fryer', 'Frymaster', 'MJ45', 2, null),
    ('a0000000-0000-0000-0000-000000000002', '48" Flat Top Griddle', 'Vulcan', 'MSA48', 1, null),
    ('a0000000-0000-0000-0000-000000000002', '6-Burner Range', 'Imperial', 'IR-6', 1, null),
    ('a0000000-0000-0000-0000-000000000004', 'Espresso Machine', 'La Marzocco', 'Linea Mini', 1, 'Requires 20A dedicated circuit'),
    ('a0000000-0000-0000-0000-000000000004', 'Commercial Blender', 'Vitamix', 'Quiet One', 2, null),
    ('a0000000-0000-0000-0000-000000000005', 'Tilt Skillet', 'Groen', 'BPM-30', 1, null),
    ('a0000000-0000-0000-0000-000000000005', 'Double Convection Oven', 'Blodgett', 'DFG-100', 1, null),
    ('a0000000-0000-0000-0000-000000000007', 'Steam Table', 'APW Wyott', 'ST-3', 1, null),
    ('a0000000-0000-0000-0000-000000000008', 'Ice Shaver', 'Southern Snow', 'SS-1', 2, null);

  -- -------------------------------------------------------------------------
  -- Photos (placeholder storage paths; upload real images via admin later)
  -- -------------------------------------------------------------------------
  insert into public.trailer_photos (trailer_id, storage_path, alt_text, photo_type, sort_order, is_primary) values
    ('a0000000-0000-0000-0000-000000000001', 'seed/ft-101-exterior.jpg', 'The Workhorse 16ft food trailer exterior', 'exterior', 0, true),
    ('a0000000-0000-0000-0000-000000000001', 'seed/ft-101-interior.jpg', 'The Workhorse kitchen interior with flat top and fryers', 'interior', 1, false),
    ('a0000000-0000-0000-0000-000000000002', 'seed/ft-102-exterior.jpg', 'Big Tex 24ft commercial kitchen exterior', 'exterior', 0, true),
    ('a0000000-0000-0000-0000-000000000002', 'seed/ft-102-interior.jpg', 'Big Tex cook line with dual fryers and range', 'interior', 1, false),
    ('a0000000-0000-0000-0000-000000000003', 'seed/ct-201-exterior.jpg', 'Fairway 14ft concession trailer exterior', 'exterior', 0, true),
    ('a0000000-0000-0000-0000-000000000004', 'seed/bt-301-exterior.jpg', 'Daily Grind 12ft coffee trailer exterior', 'exterior', 0, true),
    ('a0000000-0000-0000-0000-000000000005', 'seed/kt-401-exterior.jpg', 'Commissary 28ft production kitchen exterior', 'exterior', 0, true),
    ('a0000000-0000-0000-0000-000000000006', 'seed/ft-103-exterior.jpg', 'Starter 14ft food trailer exterior', 'exterior', 0, true),
    ('a0000000-0000-0000-0000-000000000007', 'seed/fs-501-exterior.jpg', 'Turnkey 18ft taco trailer for sale', 'exterior', 0, true),
    ('a0000000-0000-0000-0000-000000000007', 'seed/fs-501-interior.jpg', 'Taco trailer interior cook line', 'interior', 1, false),
    ('a0000000-0000-0000-0000-000000000008', 'seed/fs-502-exterior.jpg', 'Shaved ice 10ft trailer for sale', 'exterior', 0, true),
    ('a0000000-0000-0000-0000-000000000009', 'seed/st-601-exterior.jpg', 'Mobile boutique 20ft specialty trailer', 'exterior', 0, true);

  -- -------------------------------------------------------------------------
  -- Pricing rules, mileage, delivery zones
  -- -------------------------------------------------------------------------
  insert into public.pricing_rules (name, rule_type, trailer_category_id, location_id, start_date, end_date, day_of_week, minimum_days, adjustment_type, adjustment_value, priority, stackable) values
    ('Summer festival season +15%', 'seasonal', null, v_location_id, date_trunc('year', now())::date + interval '5 months', date_trunc('year', now())::date + interval '8 months', null, null, 'percentage', 15, 50, true),
    ('Weekend premium +10%', 'weekend', null, null, null, null, array[5, 6], null, 'percentage', 10, 60, true),
    ('7+ day rental -10%', 'long_term_discount', null, null, null, null, null, 7, 'percentage', -10, 40, true),
    ('28+ day rental -20%', 'long_term_discount', null, null, null, null, null, 28, 'percentage', -20, 30, false);

  insert into public.mileage_rates (location_id, rate_per_mile, minimum_charge, effective_from) values
    (v_location_id, 2.50, 50, date_trunc('year', now())::date);

  insert into public.delivery_zones (location_id, name, radius_from, radius_to, flat_fee, per_mile_fee, minimum_fee) values
    (v_location_id, 'Zone 1 — Metro (0-25 mi)', 0, 25, 100, 0, 100),
    (v_location_id, 'Zone 2 — Regional (25-75 mi)', 25, 75, 0, 3.00, 150),
    (v_location_id, 'Zone 3 — Extended (75-200 mi)', 75, 200, 0, 3.50, 300);

  -- -------------------------------------------------------------------------
  -- Customers (8)
  -- -------------------------------------------------------------------------
  insert into public.customers (id, customer_type, first_name, last_name, company_name, email, phone, status, source, lead_source, internal_notes) values
    ('c0000000-0000-0000-0000-000000000001', 'individual', 'Maria', 'Gonzalez', null, 'maria.gonzalez@example.com', '(713) 555-0111', 'active', 'website', 'website', 'Repeat renter, prefers weekend pickups.'),
    ('c0000000-0000-0000-0000-000000000002', 'business', 'James', 'Carter', 'Carter BBQ Co.', 'james@carterbbq.example.com', '(832) 555-0122', 'active', 'referral', 'referral', 'Runs 3 BBQ pits; interested in buying a custom rig.'),
    ('c0000000-0000-0000-0000-000000000003', 'individual', 'Aisha', 'Thompson', null, 'aisha.t@example.com', '(281) 555-0133', 'active', 'facebook', 'facebook', null),
    ('c0000000-0000-0000-0000-000000000004', 'business', 'Daniel', 'Nguyen', 'Pho Wheels LLC', 'daniel@phowheels.example.com', '(713) 555-0144', 'active', 'website', 'website', 'Currently renting FT-102 (Big Tex).'),
    ('c0000000-0000-0000-0000-000000000005', 'individual', 'Sarah', 'Miller', null, 'sarah.miller@example.com', '(346) 555-0155', 'lead', 'website', 'organic', null),
    ('c0000000-0000-0000-0000-000000000006', 'business', 'Robert', 'Okafor', 'Okafor Events', 'robert@okaforevents.example.com', '(713) 555-0166', 'active', 'phone', 'phone', 'Event company; rents multiple units for festivals.'),
    ('c0000000-0000-0000-0000-000000000007', 'individual', 'Linda', 'Ramirez', null, 'linda.ramirez@example.com', '(832) 555-0177', 'inactive', 'walk_in', 'walk_in', null),
    ('c0000000-0000-0000-0000-000000000008', 'individual', 'Kevin', 'Park', null, 'kevin.park@example.com', '(281) 555-0188', 'active', 'instagram', 'instagram', 'Reserved FT-103 for next month.');

  insert into public.customer_addresses (customer_id, address_type, label, address_line_1, city, state, postal_code, is_primary) values
    ('c0000000-0000-0000-0000-000000000001', 'home', 'Home', '2204 Maple St', 'Houston', 'TX', '77004', true),
    ('c0000000-0000-0000-0000-000000000002', 'business', 'Pit HQ', '8800 Smokehouse Rd', 'Katy', 'TX', '77449', true),
    ('c0000000-0000-0000-0000-000000000004', 'business', 'Commissary', '4501 Bellaire Blvd', 'Houston', 'TX', '77401', true),
    ('c0000000-0000-0000-0000-000000000006', 'business', 'Office', '1200 Event Plaza', 'Houston', 'TX', '77002', true);

  insert into public.customer_contacts (customer_id, first_name, last_name, title, email, phone, is_primary) values
    ('c0000000-0000-0000-0000-000000000002', 'Tanya', 'Carter', 'Operations Manager', 'tanya@carterbbq.example.com', '(832) 555-0123', true),
    ('c0000000-0000-0000-0000-000000000006', 'Grace', 'Lee', 'Logistics Coordinator', 'grace@okaforevents.example.com', '(713) 555-0167', true);

  -- -------------------------------------------------------------------------
  -- Leads (8)
  -- -------------------------------------------------------------------------
  insert into public.leads (id, first_name, last_name, company_name, email, phone, lead_type, lead_source, campaign, landing_page, message, status, customer_id) values
    ('d0000000-0000-0000-0000-000000000001', 'Carlos', 'Mendez', null, 'carlos.mendez@example.com', '(713) 555-0211', 'rental', 'website', null, '/rentals/the-workhorse-16ft-food-trailer', 'Need a trailer for a 3-day church festival in October.', 'new', null),
    ('d0000000-0000-0000-0000-000000000002', 'Emily', 'Watson', 'Watson Catering', 'emily@watsoncatering.example.com', '(832) 555-0222', 'rental', 'facebook', 'fall-festival-2026', '/rentals', 'Looking for monthly rental with delivery.', 'contacted', null),
    ('d0000000-0000-0000-0000-000000000003', 'Marcus', 'Hill', null, 'marcus.hill@example.com', '(281) 555-0233', 'trailer_sale', 'website', null, '/sales/turnkey-18ft-taco-rig-for-sale', 'Is the taco rig still available? Cash buyer.', 'qualified', null),
    ('d0000000-0000-0000-0000-000000000004', 'Sophie', 'Tran', 'Banh Mi Babes', 'sophie@banhmibabes.example.com', '(346) 555-0244', 'custom_build', 'instagram', null, '/custom-builds', 'Want a custom 20ft build with steam table and double flat top.', 'new', null),
    ('d0000000-0000-0000-0000-000000000005', 'Tom', 'Bradley', null, 'tom.bradley@example.com', '(713) 555-0255', 'general', 'organic', null, '/contact', 'Do you rent generators separately?', 'contacted', null),
    ('d0000000-0000-0000-0000-000000000006', 'Nina', 'Petrova', null, 'nina.petrova@example.com', '(832) 555-0266', 'rental', 'paid_search', 'google-brand', '/rentals', 'Weekend rental for a wedding.', 'unqualified', null),
    ('d0000000-0000-0000-0000-000000000007', 'Sarah', 'Miller', null, 'sarah.miller@example.com', '(346) 555-0155', 'rental', 'website', null, '/quote', 'Interested in the coffee trailer for a farmers market season.', 'converted', 'c0000000-0000-0000-0000-000000000005'),
    ('d0000000-0000-0000-0000-000000000008', 'Andre', 'Johnson', 'AJ''s Wings', 'andre@ajswings.example.com', '(281) 555-0277', 'custom_build', 'referral', null, '/custom-builds', 'Referred by James Carter. Wants a wing-focused build, budget ~$85k.', 'qualified', null);

  insert into public.lead_activities (lead_id, activity_type, notes) values
    ('d0000000-0000-0000-0000-000000000002', 'call', 'Spoke with Emily; needs 24ft unit with delivery to Sugar Land. Sending quote.'),
    ('d0000000-0000-0000-0000-000000000002', 'status_change', 'Status changed from new to contacted.'),
    ('d0000000-0000-0000-0000-000000000003', 'email', 'Confirmed taco rig availability; buyer wants walkthrough Friday.'),
    ('d0000000-0000-0000-0000-000000000003', 'status_change', 'Status changed from new to qualified.'),
    ('d0000000-0000-0000-0000-000000000005', 'note', 'Generator add-on is $45/day. Left voicemail.'),
    ('d0000000-0000-0000-0000-000000000006', 'status_change', 'Wedding is out of state; outside service area. Marked unqualified.'),
    ('d0000000-0000-0000-0000-000000000007', 'status_change', 'Converted to customer.'),
    ('d0000000-0000-0000-0000-000000000008', 'follow_up', 'Follow up after custom build consultation slot opens.');

  -- -------------------------------------------------------------------------
  -- Quotes
  -- -------------------------------------------------------------------------
  insert into public.quotes (id, quote_number, customer_id, lead_id, location_id, quote_type, trailer_id, requested_start_date, requested_end_date, subtotal, fees_total, deposit_amount, total, status, customer_message) values
    ('e0000000-0000-0000-0000-000000000001', 'Q-2026-000001', 'c0000000-0000-0000-0000-000000000004', null, v_location_id, 'rental',
      'a0000000-0000-0000-0000-000000000002', current_date - 10, current_date + 20,
      11850, 225, 1000, 13075, 'accepted', 'Monthly rental for Pho Wheels, includes cleaning fee.'),
    ('e0000000-0000-0000-0000-000000000002', 'Q-2026-000002', 'c0000000-0000-0000-0000-000000000008', null, v_location_id, 'rental',
      'a0000000-0000-0000-0000-000000000006', current_date + 14, current_date + 21,
      1295, 150, 500, 1945, 'sent', 'One-week rental of the Starter 14ft.'),
    ('e0000000-0000-0000-0000-000000000003', 'Q-2026-000003', null, 'd0000000-0000-0000-0000-000000000001', v_location_id, 'rental',
      'a0000000-0000-0000-0000-000000000001', current_date + 45, current_date + 48,
      0, 0, 0, 0, 'requested', 'Need a trailer for a 3-day church festival in October.'),
    ('e0000000-0000-0000-0000-000000000004', 'Q-2026-000004', null, 'd0000000-0000-0000-0000-000000000003', v_location_id, 'sale',
      'a0000000-0000-0000-0000-000000000007', null, null,
      68500, 0, 0, 68500, 'preparing', 'Is the taco rig still available? Cash buyer.'),
    ('e0000000-0000-0000-0000-000000000005', 'Q-2026-000005', null, 'd0000000-0000-0000-0000-000000000004', v_location_id, 'custom_build',
      null, null, null,
      0, 0, 0, 0, 'requested', 'Custom 20ft build with steam table and double flat top. Budget $70-90k.');

  -- Keep the quote number sequence ahead of the seeded numbers.
  perform setval('public.quote_number_seq', 5);

  insert into public.quote_items (quote_id, item_type, trailer_id, description, quantity, unit_price, total, sort_order) values
    ('e0000000-0000-0000-0000-000000000001', 'rental', 'a0000000-0000-0000-0000-000000000002', 'Big Tex 24ft — 30-day rental (monthly rate + prorated)', 1, 11850, 11850, 0),
    ('e0000000-0000-0000-0000-000000000001', 'fee', null, 'Cleaning fee', 1, 225, 225, 1),
    ('e0000000-0000-0000-0000-000000000002', 'rental', 'a0000000-0000-0000-0000-000000000006', 'Starter 14ft — 7-day rental (weekly rate + 2 days)', 1, 1295, 1295, 0),
    ('e0000000-0000-0000-0000-000000000002', 'fee', null, 'Cleaning fee', 1, 150, 150, 1),
    ('e0000000-0000-0000-0000-000000000004', 'sale', 'a0000000-0000-0000-0000-000000000007', 'Turnkey 18ft Taco Rig — purchase', 1, 68500, 68500, 0);

  -- -------------------------------------------------------------------------
  -- Availability blocks
  -- -------------------------------------------------------------------------
  insert into public.trailer_availability_blocks (trailer_id, start_at, end_at, block_type, related_entity_type, related_entity_id, status, reason) values
    -- Big Tex currently rented (matches accepted quote)
    ('a0000000-0000-0000-0000-000000000002', now() - interval '10 days', now() + interval '20 days', 'confirmed_rental', 'quote', 'e0000000-0000-0000-0000-000000000001', 'active', 'Pho Wheels monthly rental'),
    -- Starter reserved in two weeks (matches sent quote)
    ('a0000000-0000-0000-0000-000000000006', now() + interval '14 days', now() + interval '21 days', 'reservation', 'quote', 'e0000000-0000-0000-0000-000000000002', 'active', 'Kevin Park one-week rental'),
    -- Commissary in maintenance
    ('a0000000-0000-0000-0000-000000000005', now() - interval '2 days', now() + interval '5 days', 'maintenance', null, null, 'active', 'Hood system service and fire suppression recertification'),
    -- Workhorse internal hold next month
    ('a0000000-0000-0000-0000-000000000001', now() + interval '30 days', now() + interval '32 days', 'internal_hold', null, null, 'active', 'Company demo event'),
    -- A cancelled block (should not affect availability)
    ('a0000000-0000-0000-0000-000000000003', now() + interval '7 days', now() + interval '9 days', 'reservation', null, null, 'cancelled', 'Customer cancelled');

  -- -------------------------------------------------------------------------
  -- Activity log samples
  -- -------------------------------------------------------------------------
  insert into public.activity_logs (entity_type, entity_id, activity_type, description) values
    ('trailer', 'a0000000-0000-0000-0000-000000000005', 'status_change', 'Trailer status changed from Available to Maintenance.'),
    ('trailer', 'a0000000-0000-0000-0000-000000000002', 'status_change', 'Trailer status changed from Available to Rented.'),
    ('quote', 'e0000000-0000-0000-0000-000000000001', 'status_change', 'Quote status changed from Sent to Accepted.'),
    ('lead', 'd0000000-0000-0000-0000-000000000007', 'converted', 'Lead converted to customer Sarah Miller.');
end $$;
