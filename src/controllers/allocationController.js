const { pool, query } = require('../config/db');
const { parsePositiveInt } = require('../utils/validators');

async function getAllocations(req, res, next) {
  try {
    const status = req.query.status === 'All' ? null : req.query.status || 'Active';
    const result = await query(
      `
      SELECT
        ra.id,
        ra.student_id,
        ra.room_id,
        ra.status,
        ra.allocated_at,
        ra.vacated_at,
        ra.notes,
        s.student_name,
        s.register_number,
        s.department,
        s.academic_year,
        s.phone_number,
        r.hostel_block,
        r.room_number,
        r.room_type,
        r.capacity,
        r.ac_type,
        r.has_attached_bathroom,
        r.attached_bathrooms_count,
        r.is_legacy,
        b.name AS building_name,
        COALESCE(b.supports_ac, FALSE) AS supports_ac,
        fl.floor_name,
        CASE
          WHEN r.is_legacy THEN NULL
          WHEN b.supports_ac = FALSE THEN COALESCE(b.non_ac_yearly_fee, b.base_yearly_fee)
          WHEN r.ac_type = 'AC' THEN COALESCE(b.ac_yearly_fee, b.base_yearly_fee)
          ELSE COALESCE(b.non_ac_yearly_fee, b.base_yearly_fee)
        END AS yearly_fee
      FROM room_allocations ra
      INNER JOIN students s ON s.id = ra.student_id
      INNER JOIN rooms r ON r.id = ra.room_id
      LEFT JOIN buildings b ON b.id = r.building_id
      LEFT JOIN floors fl ON fl.id = r.floor_id
      WHERE ($1::text IS NULL OR ra.status = $1)
      ORDER BY ra.status ASC, ra.allocated_at DESC, ra.id DESC
      `,
      [status]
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

async function allocateStudent(req, res, next) {
  const studentId = parsePositiveInt(req.body.student_id);
  const roomId = parsePositiveInt(req.body.room_id);
  const mode = req.body.mode === 'transfer' ? 'transfer' : 'allocate';
  const notes = typeof req.body.notes === 'string' ? req.body.notes.trim().slice(0, 255) : null;

  if (!studentId || !roomId) {
    return res.status(400).json({
      success: false,
      message: 'Valid student_id and room_id are required.',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const studentRes = await client.query(
      'SELECT id, student_name, register_number, room_id FROM students WHERE id = $1 FOR UPDATE',
      [studentId]
    );
    if (studentRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }
    const student = studentRes.rows[0];

    const roomRes = await client.query(
      'SELECT id, hostel_block, room_number, capacity, is_active FROM rooms WHERE id = $1 FOR UPDATE',
      [roomId]
    );
    if (roomRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Target room not found.' });
    }
    const room = roomRes.rows[0];
    if (!room.is_active) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Room ${room.room_number} (${room.hostel_block}) is inactive.`,
      });
    }

    const activeAllocRes = await client.query(
      `SELECT ra.id, ra.room_id, r.hostel_block, r.room_number
       FROM room_allocations ra
       INNER JOIN rooms r ON r.id = ra.room_id
       WHERE ra.student_id = $1 AND ra.status = 'Active'
       FOR UPDATE`,
      [studentId]
    );

    if (activeAllocRes.rows.length > 0) {
      const current = activeAllocRes.rows[0];
      if (current.room_id === roomId) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: `${student.student_name} is already allocated to ${current.hostel_block} Room ${current.room_number}.`,
        });
      }
      if (mode !== 'transfer') {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: `${student.student_name} already has an active allocation in ${current.hostel_block} Room ${current.room_number}. Duplicate active allocations are not allowed — vacate or use Transfer.`,
        });
      }

      await client.query(
        "UPDATE room_allocations SET status = 'Vacated', vacated_at = CURRENT_TIMESTAMP WHERE id = $1",
        [current.id]
      );
    }

    const occRes = await client.query(
      "SELECT COUNT(*)::int AS occupied FROM room_allocations WHERE room_id = $1 AND status = 'Active'",
      [roomId]
    );
    const occupied = occRes.rows[0].occupied;

    if (occupied >= room.capacity) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: `Room ${room.room_number} (${room.hostel_block}) is full (${occupied}/${room.capacity} beds occupied).`,
      });
    }

    const insertAlloc = await client.query(
      `INSERT INTO room_allocations (student_id, room_id, status, notes)
       VALUES ($1, $2, 'Active', $3)
       RETURNING *`,
      [studentId, roomId, notes || (mode === 'transfer' ? 'Transferred room' : 'Room allocated')]
    );

    await client.query('UPDATE students SET room_id = $1 WHERE id = $2', [roomId, studentId]);

    await client.query('COMMIT');
    res.status(201).json({
      success: true,
      message: `${student.student_name} allocated to ${room.hostel_block} Room ${room.room_number}.`,
      data: insertAlloc.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Student already has an active room allocation.',
      });
    }
    next(err);
  } finally {
    client.release();
  }
}

async function vacateAllocation(req, res, next) {
  const allocationId = parsePositiveInt(req.params.id);
  if (!allocationId) {
    return res.status(400).json({ success: false, message: 'Invalid allocation ID.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const allocRes = await client.query(
      "SELECT * FROM room_allocations WHERE id = $1 AND status = 'Active' FOR UPDATE",
      [allocationId]
    );
    if (allocRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Active allocation not found.',
      });
    }
    const alloc = allocRes.rows[0];

    await client.query(
      "UPDATE room_allocations SET status = 'Vacated', vacated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [allocationId]
    );
    await client.query('UPDATE students SET room_id = NULL WHERE id = $1', [
      alloc.student_id,
    ]);

    await client.query('COMMIT');
    res.json({
      success: true,
      message: 'Room vacated successfully. Student can now be allocated to a new room.',
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  getAllocations,
  allocateStudent,
  vacateAllocation,
};
