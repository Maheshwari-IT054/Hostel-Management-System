-- Hostel Room Records Management System
-- PostgreSQL Database Setup Script

-- 1. Create the database (run this separately as a superuser if it doesn't exist):
-- CREATE DATABASE hostel_management;

-- Connect to hostel_management before running the statements below:
-- \c hostel_management;

-- 2. Rooms Table
CREATE TABLE IF NOT EXISTS rooms (
    id SERIAL PRIMARY KEY,
    hostel_block VARCHAR(50) NOT NULL,
    room_number VARCHAR(20) NOT NULL,
    room_type VARCHAR(20) NOT NULL CHECK (room_type IN ('Single', 'Double', 'Triple')),
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    CONSTRAINT unique_block_room UNIQUE (hostel_block, room_number)
);

-- 3. Students Table
CREATE TABLE IF NOT EXISTS students (
    id SERIAL PRIMARY KEY,
    student_name VARCHAR(120) NOT NULL,
    register_number VARCHAR(50) UNIQUE NOT NULL,
    department VARCHAR(100) NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    gender VARCHAR(20) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    joining_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for fast search on student_name and register_number
CREATE INDEX IF NOT EXISTS idx_students_name ON students (LOWER(student_name));
CREATE INDEX IF NOT EXISTS idx_students_register ON students (LOWER(register_number));
CREATE INDEX IF NOT EXISTS idx_students_room_id ON students (room_id);

-- 4. Seed Sample Rooms (no fake student records)
INSERT INTO rooms (hostel_block, room_number, room_type, capacity)
VALUES
    ('Block A', '101', 'Single', 1),
    ('Block A', '102', 'Single', 1),
    ('Block A', '103', 'Double', 2),
    ('Block A', '104', 'Double', 2),
    ('Block B', '201', 'Double', 2),
    ('Block B', '202', 'Double', 2),
    ('Block B', '203', 'Triple', 3),
    ('Block B', '204', 'Triple', 3),
    ('Block C', '301', 'Single', 1),
    ('Block C', '302', 'Double', 2),
    ('Block C', '303', 'Triple', 3),
    ('Block C', '304', 'Triple', 3)
ON CONFLICT (hostel_block, room_number) DO NOTHING;
