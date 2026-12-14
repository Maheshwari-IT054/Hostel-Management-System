const { pool, query } = require('../config/db');
const { validateStudentPayload, parsePositiveInt } = require('../utils/validators');

const STUDENT_SELECT_SQL = `
  SELECT
    s.id,
    s.student_name,
    s.register_number,
    s.department,
    s.academic_year,
    s.gender,
    s.phone_number,
    s.room_id,
    r.hostel_block,
    r.room_number,
    r.room_type,
    r.capacity,
    r.building_id,
    b.name AS building_name,
    b.building_number,
    COALESCE(b.supports_ac, FALSE) AS supports_ac,
    r.floor_id,
    fl.floor_number,
    fl.floor_name,
    r.ac_type,
    r.has_attached_bathroom,
    r.attached_bathrooms_count,
    r.room_number_configured,
    r.is_legacy,
    CASE
      WHEN r.id IS NULL OR r.is_legacy THEN NULL
      WHEN b.supports_ac = FALSE THEN COALESCE(b.non_ac_yearly_fee, b.base_yearly_fee)
      WHEN r.ac_type = 'AC' THEN COALESCE(b.ac_yearly_fee, b.base_yearly_fee)
      ELSE COALESCE(b.non_ac_yearly_fee, b.base_yearly_fee)
    END AS yearly_fee,
    ra.id AS active_allocation_id,
    ra.status AS allocation_status,
    TO_CHAR(s.joining_date, 'YYYY-MM-DD') AS joining_date,
    s.created_at
  FROM students s
  LEFT JOIN rooms r ON s.room_id = r.id
  LEFT JOIN buildings b ON r.building_id = b.id
  LEFT JOIN floors fl ON r.floor_id = fl.id
  LEFT JOIN room_allocations ra ON ra.student_id = s.id AND ra.status = 'Active'
`;

async function lockTargetRoom(client, { room_id, hostel_block, room_number, room_type }) {
  let roomResult;
  if (room_id) {
    roomResult = await client.query(
      `SELECT id, hostel_block, room_number, room_type, capacity, is_active
       FROM rooms
       WHERE id = $1
       FOR UPDATE`,
      [room_id]
    );
  } else {
    roomResult = await client.query(
      `SELECT id, hostel_block, room_number, room_type, capacity, is_active
       FROM rooms
       WHERE hostel_block = $1 AND room_number = $2
       FOR UPDATE`,
      [hostel_block, room_number]
    );
  }

  if (roomResult.rows.length === 0) {
    return {
      error: {
        status: 404,
        message: room_id
          ? 'Selected room does not exist.'
          : `Room ${room_number} in ${hostel_block} does not exist.`,
        errors: {
          room_number: 'Selected room was not found.',
        },
      },
    };
  }

  const room = roomResult.rows[0];
  if (room.is_active === false) {
    return {
      error: {
        status: 400,
        message: `Room ${room.room_number} (${room.hostel_block}) is currently inactive.`,
        errors: { room_number: 'Selected room is inactive.' },
      },
    };
  }

  if (!room_id && room_type && room.room_type !== room_type) {
    return {
      error: {
        status: 400,
        message: `Room ${room.room_number} (${room.hostel_block}) is a ${room.room_type} room, not ${room_type}.`,
        errors: {
          room_type: `Selected room is a ${room.room_type} room.`,
        },
      },
    };
  }

  return { room };
}

async function getAllStudents(req, res, next) {
  try {
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const searchPattern = rawSearch ? `%${rawSearch}%` : null;

    const result = await query(
      `${STUDENT_SELECT_SQL}
       WHERE ($1::text IS NULL OR s.student_name ILIKE $1 OR s.register_number ILIKE $1)
       ORDER BY s.id DESC`,
      [searchPattern]
    );

    res.json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

async function getStudentById(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid student ID.',
      });
    }

    const result = await query(`${STUDENT_SELECT_SQL} WHERE s.id = $1`, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function createStudent(req, res, next) {
  const validation = validateStudentPayload(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      message: validation.message,
      errors: validation.errors,
    });
  }

  const {
    student_name,
    register_number,
    department,
    academic_year,
    gender,
    phone_number,
    room_id,
    hostel_block,
    room_number,
    room_type,
    joining_date,
  } = validation.sanitized;

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Prevent duplicate register numbers (case-insensitive)
    const duplicateCheck = await client.query(
      'SELECT id FROM students WHERE LOWER(register_number) = LOWER($1)',
      [register_number]
    );
    if (duplicateCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: `Register Number "${register_number}" is already registered.`,
        errors: {
          register_number: `Register Number "${register_number}" is already in use.`,
        },
      });
    }

    // 2. Lock and verify target room
    const { room, error: roomError } = await lockTargetRoom(client, {
      room_id,
      hostel_block,
      room_number,
      room_type,
    });
    if (roomError) {
      await client.query('ROLLBACK');
      return res.status(roomError.status).json({
        success: false,
        message: roomError.message,
        errors: roomError.errors,
      });
    }

    // 3. Check room capacity using active allocations
    const occupancyResult = await client.query(
      "SELECT COUNT(*)::int AS occupied FROM room_allocations WHERE room_id = $1 AND status = 'Active'",
      [room.id]
    );
    const occupied = occupancyResult.rows[0].occupied;

    if (occupied >= room.capacity) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: `Room ${room.room_number} (${room.hostel_block}) is already full (${occupied}/${room.capacity} beds occupied).`,
        errors: {
          room_number: 'This room has reached maximum capacity. Please choose another room.',
        },
      });
    }

    // 4. Insert student record
    const insertResult = await client.query(
      `INSERT INTO students (
        student_name,
        register_number,
        department,
        academic_year,
        gender,
        phone_number,
        room_id,
        joining_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id`,
      [
        student_name,
        register_number,
        department,
        academic_year,
        gender,
        phone_number,
        room.id,
        joining_date,
      ]
    );

    const newId = insertResult.rows[0].id;

    // 5. Create active room allocation record
    await client.query(
      `INSERT INTO room_allocations (student_id, room_id, status, notes)
       VALUES ($1, $2, 'Active', 'Assigned during student registration')`,
      [newId, room.id]
    );

    const fullStudent = await client.query(`${STUDENT_SELECT_SQL} WHERE s.id = $1`, [newId]);

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Student registered and room allocated successfully.',
      data: fullStudent.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: `Register Number "${register_number}" is already registered.`,
        errors: {
          register_number: 'Register Number must be unique.',
        },
      });
    }
    next(err);
  } finally {
    client.release();
  }
}

async function updateStudent(req, res, next) {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid student ID.',
    });
  }

  const validation = validateStudentPayload(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      message: validation.message,
      errors: validation.errors,
    });
  }

  const {
    student_name,
    register_number,
    department,
    academic_year,
    gender,
    phone_number,
    room_id,
    hostel_block,
    room_number,
    room_type,
    joining_date,
  } = validation.sanitized;

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Lock existing student
    const existingResult = await client.query(
      'SELECT * FROM students WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (existingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
      });
    }
    const existingStudent = existingResult.rows[0];

    // 2. Check duplicate register number excluding current student
    const duplicateCheck = await client.query(
      'SELECT id FROM students WHERE LOWER(register_number) = LOWER($1) AND id <> $2',
      [register_number, id]
    );
    if (duplicateCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: `Register Number "${register_number}" belongs to another student.`,
        errors: {
          register_number: `Register Number "${register_number}" is already in use.`,
        },
      });
    }

    // 3. Lock and verify target room
    const { room, error: roomError } = await lockTargetRoom(client, {
      room_id,
      hostel_block,
      room_number,
      room_type,
    });
    if (roomError) {
      await client.query('ROLLBACK');
      return res.status(roomError.status).json({
        success: false,
        message: roomError.message,
        errors: roomError.errors,
      });
    }

    // 4. Check room capacity excluding the student being updated
    const occupancyResult = await client.query(
      "SELECT COUNT(*)::int AS occupied FROM room_allocations WHERE room_id = $1 AND status = 'Active' AND student_id <> $2",
      [room.id, id]
    );
    const otherOccupants = occupancyResult.rows[0].occupied;

    if (otherOccupants >= room.capacity) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: `Room ${room.room_number} (${room.hostel_block}) is already full (${otherOccupants}/${room.capacity} beds occupied).`,
        errors: {
          room_number: 'This room has reached maximum capacity. Please choose another room.',
        },
      });
    }

    // 5. Sync active allocation if room changed or student had no active allocation
    if (existingStudent.room_id !== room.id) {
      await client.query(
        "UPDATE room_allocations SET status = 'Vacated', vacated_at = CURRENT_TIMESTAMP WHERE student_id = $1 AND status = 'Active'",
        [id]
      );
      await client.query(
        "INSERT INTO room_allocations (student_id, room_id, status, notes) VALUES ($1, $2, 'Active', 'Room updated via student edit')",
        [id, room.id]
      );
    } else {
      const activeAlloc = await client.query(
        "SELECT id FROM room_allocations WHERE student_id = $1 AND status = 'Active'",
        [id]
      );
      if (activeAlloc.rows.length === 0) {
        await client.query(
          "INSERT INTO room_allocations (student_id, room_id, status, notes) VALUES ($1, $2, 'Active', 'Allocation created on edit')",
          [id, room.id]
        );
      }
    }

    // 6. Update student
    await client.query(
      `UPDATE students
       SET
         student_name = $1,
         register_number = $2,
         department = $3,
         academic_year = $4,
         gender = $5,
         phone_number = $6,
         room_id = $7,
         joining_date = $8
       WHERE id = $9`,
      [
        student_name,
        register_number,
        department,
        academic_year,
        gender,
        phone_number,
        room.id,
        joining_date,
        id,
      ]
    );

    const updatedStudent = await client.query(`${STUDENT_SELECT_SQL} WHERE s.id = $1`, [id]);

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Student record updated successfully.',
      data: updatedStudent.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: `Register Number "${register_number}" is already registered.`,
        errors: {
          register_number: 'Register Number must be unique.',
        },
      });
    }
    next(err);
  } finally {
    client.release();
  }
}

async function deleteStudent(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid student ID.',
      });
    }

    const result = await query(
      'DELETE FROM students WHERE id = $1 RETURNING id, student_name, register_number',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student record not found.',
      });
    }

    res.json({
      success: true,
      message: 'Student record deleted successfully.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAllStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
};
