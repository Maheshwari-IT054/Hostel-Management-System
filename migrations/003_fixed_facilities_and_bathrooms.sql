-- Safe Migration 003:
-- Enforces fixed building capacities, AC support flags, and exact attached bathroom counts
-- without deleting or overwriting existing student records or rooms.

BEGIN;

ALTER TABLE buildings
    ADD COLUMN IF NOT EXISTS supports_ac BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS attached_bathrooms_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE buildings
    DROP CONSTRAINT IF EXISTS buildings_attached_bathrooms_check;

ALTER TABLE buildings
    ADD CONSTRAINT buildings_attached_bathrooms_check
    CHECK (attached_bathrooms_count >= 0);

ALTER TABLE rooms
    ADD COLUMN IF NOT EXISTS attached_bathrooms_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE rooms
    DROP CONSTRAINT IF EXISTS rooms_attached_bathrooms_check;

ALTER TABLE rooms
    ADD CONSTRAINT rooms_attached_bathrooms_check
    CHECK (attached_bathrooms_count >= 0);

-- Apply fixed facility configuration per building
UPDATE buildings
SET
    supports_ac = FALSE,
    attached_bathrooms_count = 0,
    has_attached_bathroom = FALSE,
    default_capacity = 4,
    base_yearly_fee = 75000,
    non_ac_yearly_fee = 75000,
    ac_yearly_fee = NULL,
    updated_at = CURRENT_TIMESTAMP
WHERE building_number = 1;

UPDATE buildings
SET
    supports_ac = FALSE,
    attached_bathrooms_count = 0,
    has_attached_bathroom = FALSE,
    default_capacity = 4,
    base_yearly_fee = 75000,
    non_ac_yearly_fee = 75000,
    ac_yearly_fee = NULL,
    updated_at = CURRENT_TIMESTAMP
WHERE building_number = 2;

UPDATE buildings
SET
    supports_ac = TRUE,
    attached_bathrooms_count = 1,
    has_attached_bathroom = TRUE,
    default_capacity = 3,
    base_yearly_fee = 85000,
    non_ac_yearly_fee = COALESCE(non_ac_yearly_fee, 85000),
    updated_at = CURRENT_TIMESTAMP
WHERE building_number = 3;

UPDATE buildings
SET
    supports_ac = TRUE,
    attached_bathrooms_count = 2,
    has_attached_bathroom = TRUE,
    default_capacity = 5,
    base_yearly_fee = 95000,
    non_ac_yearly_fee = COALESCE(non_ac_yearly_fee, 95000),
    updated_at = CURRENT_TIMESTAMP
WHERE building_number = 4;

-- Sync fixed room facilities from each building (preserving room_number and existing students)
UPDATE rooms r
SET
    ac_type = CASE WHEN b.supports_ac THEN r.ac_type ELSE 'Non-AC' END,
    has_attached_bathroom = b.has_attached_bathroom,
    attached_bathrooms_count = b.attached_bathrooms_count,
    capacity = b.default_capacity,
    room_type = CASE b.default_capacity
        WHEN 3 THEN 'Triple'
        WHEN 4 THEN '4-Sharing'
        WHEN 5 THEN '5-Sharing'
        ELSE r.room_type
    END,
    yearly_fee = CASE WHEN b.supports_ac THEN r.yearly_fee ELSE NULL END
FROM buildings b
WHERE r.building_id = b.id;

COMMIT;
