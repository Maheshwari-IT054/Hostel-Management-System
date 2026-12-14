-- Safe Migration 002:
-- Adds 4 buildings, 16 floors, 320 rooms, AC/Non-AC classification,
-- yearly fee management, and active room allocations while preserving
-- all existing rooms and student records.

BEGIN;

-- 1. Buildings Table
CREATE TABLE IF NOT EXISTS buildings (
    id SERIAL PRIMARY KEY,
    building_number INTEGER UNIQUE NOT NULL,
    name VARCHAR(80) UNIQUE NOT NULL,
    code VARCHAR(20) UNIQUE NOT NULL,
    total_floors INTEGER NOT NULL DEFAULT 4 CHECK (total_floors > 0),
    rooms_per_floor INTEGER NOT NULL DEFAULT 20 CHECK (rooms_per_floor > 0),
    default_capacity INTEGER NOT NULL CHECK (default_capacity > 0),
    has_attached_bathroom BOOLEAN NOT NULL DEFAULT FALSE,
    base_yearly_fee INTEGER NOT NULL CHECK (base_yearly_fee >= 0),
    non_ac_yearly_fee INTEGER CHECK (non_ac_yearly_fee IS NULL OR non_ac_yearly_fee >= 0),
    ac_yearly_fee INTEGER CHECK (ac_yearly_fee IS NULL OR ac_yearly_fee >= 0),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Floors Table
CREATE TABLE IF NOT EXISTS floors (
    id SERIAL PRIMARY KEY,
    building_id INTEGER NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
    floor_number INTEGER NOT NULL CHECK (floor_number >= 0),
    floor_name VARCHAR(60) NOT NULL,
    start_room_number VARCHAR(30),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_building_floor UNIQUE (building_id, floor_number)
);

-- 3. Safely Extend Existing Rooms Table
ALTER TABLE rooms
    DROP CONSTRAINT IF EXISTS rooms_room_type_check;

ALTER TABLE rooms
    ADD CONSTRAINT rooms_room_type_check
    CHECK (room_type IN ('Single', 'Double', 'Triple', '4-Sharing', '5-Sharing'));

ALTER TABLE rooms
    ADD COLUMN IF NOT EXISTS building_id INTEGER REFERENCES buildings(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS floor_id INTEGER REFERENCES floors(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS slot_number INTEGER,
    ADD COLUMN IF NOT EXISTS room_number_configured BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS ac_type VARCHAR(10) NOT NULL DEFAULT 'Non-AC',
    ADD COLUMN IF NOT EXISTS has_attached_bathroom BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS yearly_fee INTEGER,
    ADD COLUMN IF NOT EXISTS is_legacy BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE rooms
    DROP CONSTRAINT IF EXISTS rooms_ac_type_check;

ALTER TABLE rooms
    ADD CONSTRAINT rooms_ac_type_check
    CHECK (ac_type IN ('AC', 'Non-AC'));

ALTER TABLE rooms
    DROP CONSTRAINT IF EXISTS rooms_yearly_fee_check;

ALTER TABLE rooms
    ADD CONSTRAINT rooms_yearly_fee_check
    CHECK (yearly_fee IS NULL OR yearly_fee >= 0);

UPDATE rooms
SET is_legacy = TRUE
WHERE building_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_rooms_building_room_number
    ON rooms (building_id, room_number)
    WHERE building_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_rooms_floor_slot
    ON rooms (floor_id, slot_number)
    WHERE floor_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_rooms_building_floor
    ON rooms (building_id, floor_id);

-- 4. Room Allocations Table (Prevents duplicate active allocations per student)
CREATE TABLE IF NOT EXISTS room_allocations (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Vacated')),
    allocated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    vacated_at TIMESTAMP,
    notes VARCHAR(255)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_allocation_per_student
    ON room_allocations (student_id)
    WHERE status = 'Active';

CREATE INDEX IF NOT EXISTS idx_room_allocations_room_active
    ON room_allocations (room_id)
    WHERE status = 'Active';

ALTER TABLE students
    ALTER COLUMN room_id DROP NOT NULL;

-- Backfill active allocations for existing students without touching their records
INSERT INTO room_allocations (student_id, room_id, status, allocated_at, notes)
SELECT
    s.id,
    s.room_id,
    'Active',
    COALESCE(s.created_at, CURRENT_TIMESTAMP),
    'Initial allocation backfilled from existing student record'
FROM students s
WHERE NOT EXISTS (
    SELECT 1
    FROM room_allocations ra
    WHERE ra.student_id = s.id AND ra.status = 'Active'
);

-- 5. Seed Confirmed 4 Buildings (Do not assume AC fee difference: ac_yearly_fee starts NULL)
INSERT INTO buildings (
    building_number,
    name,
    code,
    total_floors,
    rooms_per_floor,
    default_capacity,
    has_attached_bathroom,
    base_yearly_fee,
    non_ac_yearly_fee,
    ac_yearly_fee
)
VALUES
    (1, 'Building 1', 'B1', 4, 20, 4, FALSE, 75000, 75000, NULL),
    (2, 'Building 2', 'B2', 4, 20, 4, FALSE, 75000, 75000, NULL),
    (3, 'Building 3', 'B3', 4, 20, 3, TRUE,  85000, 85000, NULL),
    (4, 'Building 4', 'B4', 4, 20, 5, TRUE,  95000, 95000, NULL)
ON CONFLICT (building_number) DO NOTHING;

-- 6. Seed Confirmed 16 Floors (4 per building)
INSERT INTO floors (building_id, floor_number, floor_name, start_room_number)
SELECT
    b.id,
    f.floor_number,
    f.floor_name,
    CASE
        WHEN b.building_number = 1 AND f.floor_number = 0 THEN '101'
        WHEN b.building_number = 1 AND f.floor_number = 1 THEN '210'
        WHEN b.building_number = 2 AND f.floor_number = 0 THEN '501'
        ELSE NULL
    END AS start_room_number
FROM buildings b
CROSS JOIN (
    VALUES
        (0, 'Ground Floor'),
        (1, '1st Floor'),
        (2, '2nd Floor'),
        (3, '3rd Floor')
) AS f(floor_number, floor_name)
ON CONFLICT (building_id, floor_number) DO NOTHING;

-- 7. Seed 320 Rooms (20 per floor across 16 floors) without inventing unknown room numbers
INSERT INTO rooms (
    hostel_block,
    room_number,
    room_type,
    capacity,
    building_id,
    floor_id,
    slot_number,
    room_number_configured,
    ac_type,
    has_attached_bathroom,
    yearly_fee,
    is_legacy,
    is_active
)
SELECT
    b.name AS hostel_block,
    CASE
        WHEN b.building_number = 1 AND fl.floor_number = 0 AND slot.n = 1 THEN '101'
        WHEN b.building_number = 1 AND fl.floor_number = 1 AND slot.n = 1 THEN '210'
        WHEN b.building_number = 2 AND fl.floor_number = 0 AND slot.n = 1 THEN '501'
        ELSE 'B' || b.building_number || '-F' || fl.floor_number || '-R' || LPAD(slot.n::text, 2, '0')
    END AS room_number,
    CASE b.default_capacity
        WHEN 3 THEN 'Triple'
        WHEN 4 THEN '4-Sharing'
        WHEN 5 THEN '5-Sharing'
        ELSE 'Triple'
    END AS room_type,
    b.default_capacity AS capacity,
    b.id AS building_id,
    fl.id AS floor_id,
    slot.n AS slot_number,
    CASE
        WHEN (b.building_number = 1 AND fl.floor_number = 0 AND slot.n = 1)
          OR (b.building_number = 1 AND fl.floor_number = 1 AND slot.n = 1)
          OR (b.building_number = 2 AND fl.floor_number = 0 AND slot.n = 1)
        THEN TRUE
        ELSE FALSE
    END AS room_number_configured,
    'Non-AC' AS ac_type,
    b.has_attached_bathroom,
    NULL AS yearly_fee,
    FALSE AS is_legacy,
    TRUE AS is_active
FROM buildings b
INNER JOIN floors fl ON fl.building_id = b.id
CROSS JOIN generate_series(1, 20) AS slot(n)
WHERE NOT EXISTS (
    SELECT 1
    FROM rooms existing
    WHERE existing.floor_id = fl.id AND existing.slot_number = slot.n
);

COMMIT;
