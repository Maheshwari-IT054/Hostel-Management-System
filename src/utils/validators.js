const VALID_ROOM_TYPES = ['4 Sharing', '5 Sharing'];
const VALID_BLOCKS = ['Block 1', 'Block 2', 'Block 3', 'Block 4'];
const VALID_GENDERS = ['Male', 'Female', 'Other'];
const VALID_AC_TYPES = ['AC', 'Non-AC'];

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return false;
  }
  const [year, month, day] = value.trim().split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function parsePositiveInt(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    return null;
  }
  return num;
}

function parseNonNegativeInt(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    return NaN;
  }
  return num;
}

function deriveRoomTypeFromCapacity(capacity) {
  return Number(capacity) >= 5 ? '5 Sharing' : '4 Sharing';
}

function validateStudentPayload(body = {}) {
  const errors = {};

  const student_name = typeof body.student_name === 'string' ? body.student_name.trim() : '';
  const register_number = typeof body.register_number === 'string' ? body.register_number.trim() : '';
  const department = typeof body.department === 'string' ? body.department.trim() : '';
  const academic_year = typeof body.academic_year === 'string' ? body.academic_year.trim() : '';
  const gender = typeof body.gender === 'string' ? body.gender.trim() : '';
  const phone_number = typeof body.phone_number === 'string' ? body.phone_number : '';
  const room_id = body.room_id ? parsePositiveInt(body.room_id) : null;
  const hostel_block = typeof body.hostel_block === 'string' ? body.hostel_block.trim() : '';
  const room_number = typeof body.room_number === 'string' ? body.room_number.trim() : '';
  const room_type = typeof body.room_type === 'string' ? body.room_type.trim() : '';
  const joining_date = typeof body.joining_date === 'string' ? body.joining_date.trim() : '';

  if (!student_name) {
    errors.student_name = 'Student Name is required.';
  } else if (student_name.length < 2 || student_name.length > 120) {
    errors.student_name = 'Student Name must be between 2 and 120 characters.';
  }

  if (!register_number) {
    errors.register_number = 'Register Number is required.';
  } else if (!/^[A-Za-z0-9/_-]{2,50}$/.test(register_number)) {
    errors.register_number = 'Register Number may only contain letters, numbers, hyphens, underscores, or slashes (2-50 chars).';
  }

  if (!department) {
    errors.department = 'Department is required.';
  } else if (department.length > 100) {
    errors.department = 'Department must be 100 characters or fewer.';
  }

  if (!academic_year) {
    errors.academic_year = 'Academic Year is required.';
  } else if (academic_year.length > 20) {
    errors.academic_year = 'Academic Year must be 20 characters or fewer.';
  }

  if (!gender) {
    errors.gender = 'Gender is required.';
  } else if (!VALID_GENDERS.includes(gender)) {
    errors.gender = `Gender must be one of: ${VALID_GENDERS.join(', ')}.`;
  }

  if (!phone_number) {
    errors.phone_number = 'Phone Number is required.';
  } else if (!/^\d{10}$/.test(phone_number)) {
    errors.phone_number =
      'Phone Number must be exactly 10 numeric digits (0-9) with no letters, spaces, or special characters.';
  }

  if (!room_id) {
    if (!hostel_block) {
      errors.hostel_block = 'Hostel Block is required.';
    } else if (!VALID_BLOCKS.includes(hostel_block)) {
      errors.hostel_block = `Hostel Block must be one of: ${VALID_BLOCKS.join(', ')}.`;
    }
    if (!room_number) {
      errors.room_number = 'Room Number is required.';
    }
    if (room_type && !VALID_ROOM_TYPES.includes(room_type)) {
      errors.room_type = `Room Type must be one of: ${VALID_ROOM_TYPES.join(', ')}.`;
    }
  } else if (room_type && !VALID_ROOM_TYPES.includes(room_type)) {
    errors.room_type = `Room Type must be one of: ${VALID_ROOM_TYPES.join(', ')}.`;
  }

  if (!joining_date) {
    errors.joining_date = 'Joining Date is required.';
  } else if (!isValidDateString(joining_date)) {
    errors.joining_date = 'Joining Date must be a valid date (YYYY-MM-DD).';
  }

  const errorMessages = Object.values(errors);
  return {
    valid: errorMessages.length === 0,
    errors,
    message: errorMessages.length > 0 ? errorMessages[0] : null,
    sanitized: {
      student_name,
      register_number: register_number.toUpperCase(),
      department,
      academic_year,
      gender,
      phone_number,
      room_id,
      hostel_block,
      room_number,
      room_type,
      joining_date,
    },
  };
}

module.exports = {
  VALID_ROOM_TYPES,
  VALID_BLOCKS,
  VALID_GENDERS,
  VALID_AC_TYPES,
  validateStudentPayload,
  parsePositiveInt,
  parseNonNegativeInt,
  deriveRoomTypeFromCapacity,
};
