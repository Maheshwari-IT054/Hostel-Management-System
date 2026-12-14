export const ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'PG 1st Year',
  'PG 2nd Year',
];

export const GENDERS = ['Male', 'Female', 'Other'];

export const HOSTEL_BLOCKS = ['Block 1', 'Block 2', 'Block 3', 'Block 4'];

export const ROOM_TYPES = ['4 Sharing', '5 Sharing'];

export const AC_TYPES = ['Non-AC', 'AC'];

export const FLOOR_OPTIONS = [
  { number: 0, label: 'Ground Floor' },
  { number: 1, label: '1st Floor' },
  { number: 2, label: '2nd Floor' },
  { number: 3, label: '3rd Floor' },
];

export const COMMON_DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical Engineering',
  'Civil Engineering',
  'Artificial Intelligence & Data Science',
  'Business Administration',
];

export function formatStudentId(id) {
  if (!id) return 'Auto-generated';
  return `STU-${String(id).padStart(4, '0')}`;
}

export function formatINR(amount) {
  if (amount === null || amount === undefined || amount === '') {
    return 'Not Configured';
  }
  const num = Number(amount);
  if (Number.isNaN(num)) return 'Not Configured';
  return `₹${num.toLocaleString('en-IN')}`;
}

export function formatBathroomLabel(item) {
  if (!item) return 'Common Bathroom';
  const count = Number(item.attached_bathrooms_count ?? 0);
  if (!item.has_attached_bathroom || count <= 0) {
    return 'Common Bathroom';
  }
  return count === 1 ? '1 Attached Bathroom' : `${count} Attached Bathrooms`;
}

export function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function sanitizePhoneInput(value) {
  return String(value ?? '').replace(/\D/g, '').slice(0, 10);
}

export function validateStudentForm(values, rooms = [], currentRoomId = null) {
  const errors = {};

  if (!values.student_name?.trim()) {
    errors.student_name = 'Student Name is required.';
  } else if (values.student_name.trim().length < 2) {
    errors.student_name = 'Student Name must be at least 2 characters.';
  }

  if (!values.register_number?.trim()) {
    errors.register_number = 'Register Number is required.';
  } else if (!/^[A-Za-z0-9/_-]{2,50}$/.test(values.register_number.trim())) {
    errors.register_number =
      'Use 2-50 letters, numbers, hyphens, underscores, or slashes.';
  }

  if (!values.department?.trim()) {
    errors.department = 'Department is required.';
  }

  if (!values.academic_year?.trim()) {
    errors.academic_year = 'Academic Year is required.';
  }

  if (!values.gender?.trim()) {
    errors.gender = 'Gender is required.';
  }

  const phone = values.phone_number ?? '';
  if (!phone) {
    errors.phone_number = 'Phone Number is required.';
  } else if (!/^\d{10}$/.test(phone)) {
    errors.phone_number =
      'Phone Number must be exactly 10 numeric digits (0–9).';
  }

  if (!values.hostel_block?.trim()) {
    errors.hostel_block = 'Hostel Block is required.';
  } else if (!HOSTEL_BLOCKS.includes(values.hostel_block.trim())) {
    errors.hostel_block = 'Select Block 1, Block 2, Block 3, or Block 4.';
  }

  if (!values.room_number?.trim()) {
    errors.room_number = 'Room Number is required.';
  }

  if (!values.room_type?.trim()) {
    errors.room_type = 'Room Type is required.';
  } else if (!ROOM_TYPES.includes(values.room_type.trim())) {
    errors.room_type = 'Room Type must be 4 Sharing or 5 Sharing.';
  }

  if (!values.joining_date?.trim()) {
    errors.joining_date = 'Joining Date is required.';
  }

  if (values.hostel_block && values.room_number && rooms.length > 0) {
    const matchedRoom = rooms.find(
      (r) =>
        r.hostel_block === values.hostel_block &&
        r.room_number === values.room_number
    );
    if (!matchedRoom) {
      errors.room_number = 'Selected room does not exist in this block.';
    } else {
      if (values.room_type && matchedRoom.room_type !== values.room_type) {
        errors.room_type = `Room ${matchedRoom.room_number} is a ${matchedRoom.room_type} room.`;
      }
      const isSameCurrentRoom =
        currentRoomId !== null && matchedRoom.id === currentRoomId;
      if (!isSameCurrentRoom && matchedRoom.available_beds <= 0) {
        errors.room_number = `Room ${matchedRoom.room_number} (${matchedRoom.hostel_block}) is full.`;
      }
    }
  }

  return errors;
}
