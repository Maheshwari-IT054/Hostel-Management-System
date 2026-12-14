-- Safe Migration 004:
-- 1. Standardize block names to Block 1, Block 2, Block 3, Block 4.
-- 2. Reassign existing students from legacy Block A/B/C sample rooms into Block 1/2/3 without deleting any student records.
-- 3. Remove unused legacy Block A/B/C rooms so only Block 1-4 exist.
-- 4. Restrict room_type strictly to '4 Sharing' and '5 Sharing'.

BEGIN;

-- 1. Rename buildings to Block 1..4
UPDATE buildings SET name = 'Block 1', updated_at = CURRENT_TIMESTAMP WHERE building_number = 1;
UPDATE buildings SET name = 'Block 2', updated_at = CURRENT_TIMESTAMP WHERE building_number = 2;
UPDATE buildings SET name = 'Block 3', updated_at = CURRENT_TIMESTAMP WHERE building_number = 3;
UPDATE buildings SET name = 'Block 4', updated_at = CURRENT_TIMESTAMP WHERE building_number = 4;

-- Sync hostel_block on all building rooms
UPDATE rooms r
SET hostel_block = b.name
FROM buildings b
WHERE r.building_id = b.id;

-- 2. Move existing students in legacy Block A/B/C rooms into Block 1/2/3 rooms (idempotent)
-- Block A (1) -> Block 1 Room 101
UPDATE students s
SET room_id = target.id
FROM rooms old_r, rooms target
WHERE s.room_id = old_r.id
  AND old_r.building_id IS NULL
  AND old_r.hostel_block = 'Block A'
  AND target.hostel_block = 'Block 1'
  AND target.room_number = '101';

-- Block B Room 204 -> Block 2 Room 501 (slot 1)
UPDATE students s
SET room_id = target.id
FROM rooms old_r, rooms target, floors fl
WHERE s.room_id = old_r.id
  AND old_r.building_id IS NULL
  AND old_r.hostel_block = 'Block B'
  AND old_r.room_number = '204'
  AND target.floor_id = fl.id
  AND target.hostel_block = 'Block 2'
  AND fl.floor_number = 0
  AND target.slot_number = 1;

-- Other Block B -> Block 2 Floor 0 Slot 2
UPDATE students s
SET room_id = target.id
FROM rooms old_r, rooms target, floors fl
WHERE s.room_id = old_r.id
  AND old_r.building_id IS NULL
  AND old_r.hostel_block = 'Block B'
  AND target.floor_id = fl.id
  AND target.hostel_block = 'Block 2'
  AND fl.floor_number = 0
  AND target.slot_number = 2;

-- Block C Room 302 -> Block 3 Floor 0 Slot 1
UPDATE students s
SET room_id = target.id
FROM rooms old_r, rooms target, floors fl
WHERE s.room_id = old_r.id
  AND old_r.building_id IS NULL
  AND old_r.hostel_block = 'Block C'
  AND old_r.room_number = '302'
  AND target.floor_id = fl.id
  AND target.hostel_block = 'Block 3'
  AND fl.floor_number = 0
  AND target.slot_number = 1;

-- Block C Room 301 -> Block 3 Floor 0 Slot 2
UPDATE students s
SET room_id = target.id
FROM rooms old_r, rooms target, floors fl
WHERE s.room_id = old_r.id
  AND old_r.building_id IS NULL
  AND old_r.hostel_block = 'Block C'
  AND old_r.room_number = '301'
  AND target.floor_id = fl.id
  AND target.hostel_block = 'Block 3'
  AND fl.floor_number = 0
  AND target.slot_number = 2;

-- Any remaining legacy students -> Block 3 Floor 0 Slot 3
UPDATE students s
SET room_id = target.id
FROM rooms old_r, rooms target, floors fl
WHERE s.room_id = old_r.id
  AND old_r.building_id IS NULL
  AND target.floor_id = fl.id
  AND target.hostel_block = 'Block 3'
  AND fl.floor_number = 0
  AND target.slot_number = 3;

-- Keep active room_allocations in sync with updated students.room_id
UPDATE room_allocations ra
SET room_id = s.room_id
FROM students s
WHERE ra.student_id = s.id
  AND ra.status = 'Active'
  AND s.room_id IS NOT NULL
  AND ra.room_id <> s.room_id;

-- 3. Remove unused legacy Block A/B/C rooms now that no student or allocation references them
DELETE FROM room_allocations ra
USING rooms r
WHERE ra.room_id = r.id
  AND r.building_id IS NULL
  AND ra.status = 'Vacated';

DELETE FROM rooms
WHERE building_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM students s WHERE s.room_id = rooms.id)
  AND NOT EXISTS (SELECT 1 FROM room_allocations ra WHERE ra.room_id = rooms.id);

-- 4. Update room_type values and CHECK constraint to ONLY '4 Sharing' and '5 Sharing'
ALTER TABLE rooms
    DROP CONSTRAINT IF EXISTS rooms_room_type_check;

UPDATE rooms
SET room_type = CASE
    WHEN capacity >= 5 THEN '5 Sharing'
    ELSE '4 Sharing'
END;

ALTER TABLE rooms
    ADD CONSTRAINT rooms_room_type_check
    CHECK (room_type IN ('4 Sharing', '5 Sharing'));

COMMIT;
