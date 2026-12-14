const { pool, query } = require('../config/db');
const {
  VALID_AC_TYPES,
  parsePositiveInt,
} = require('../utils/validators');

async function getAllRooms(req, res, next) {
  try {
    const buildingId = req.query.building_id ? parsePositiveInt(req.query.building_id) : null;
    const floorId = req.query.floor_id ? parsePositiveInt(req.query.floor_id) : null;
    const floorNumber =
      req.query.floor_number !== undefined && req.query.floor_number !== ''
        ? Number(req.query.floor_number)
        : null;
    const acType =
      typeof req.query.ac_type === 'string' && VALID_AC_TYPES.includes(req.query.ac_type)
        ? req.query.ac_type
        : null;
    const vacancy = typeof req.query.vacancy === 'string' ? req.query.vacancy.trim().toLowerCase() : '';
    const search = typeof req.query.search === 'string' && req.query.search.trim()
      ? `%${req.query.search.trim()}%`
      : null;
    const includeLegacy = req.query.include_legacy === 'true';
    const onlyConfigured =
      req.query.configured === 'true'
        ? true
        : req.query.configured === 'false'
        ? false
        : null;

    const result = await query(
      `
      WITH room_agg AS (
        SELECT
          r.id,
          r.hostel_block,
          r.room_number,
          r.room_type,
          r.capacity,
          r.building_id,
          b.building_number,
          b.name AS building_name,
          COALESCE(b.supports_ac, FALSE) AS supports_ac,
          r.floor_id,
          fl.floor_number,
          fl.floor_name,
          r.slot_number,
          r.room_number_configured,
          r.ac_type,
          r.has_attached_bathroom,
          r.attached_bathrooms_count,
          b.base_yearly_fee,
          b.non_ac_yearly_fee,
          b.ac_yearly_fee,
          (b.supports_ac = TRUE AND r.ac_type = 'AC' AND b.ac_yearly_fee IS NULL) AS using_base_for_ac,
          CASE
            WHEN r.is_legacy THEN NULL
            WHEN b.supports_ac = FALSE THEN COALESCE(b.non_ac_yearly_fee, b.base_yearly_fee)
            WHEN r.ac_type = 'AC' THEN COALESCE(b.ac_yearly_fee, b.base_yearly_fee)
            ELSE COALESCE(b.non_ac_yearly_fee, b.base_yearly_fee)
          END AS effective_yearly_fee,
          r.is_legacy,
          r.is_active,
          COUNT(ra.id)::int AS occupied_beds,
          GREATEST(r.capacity - COUNT(ra.id)::int, 0) AS available_beds,
          COALESCE(
            JSON_AGG(
              JSON_BUILD_OBJECT(
                'id', s.id,
                'allocation_id', ra.id,
                'student_name', s.student_name,
                'register_number', s.register_number,
                'department', s.department
              ) ORDER BY s.student_name
            ) FILTER (WHERE s.id IS NOT NULL),
            '[]'::json
          ) AS occupants
        FROM rooms r
        LEFT JOIN buildings b ON r.building_id = b.id
        LEFT JOIN floors fl ON r.floor_id = fl.id
        LEFT JOIN room_allocations ra ON ra.room_id = r.id AND ra.status = 'Active'
        LEFT JOIN students s ON s.id = ra.student_id
        WHERE ($1::int IS NULL OR r.building_id = $1)
          AND ($2::int IS NULL OR r.floor_id = $2)
          AND ($3::int IS NULL OR fl.floor_number = $3)
          AND ($4::text IS NULL OR r.ac_type = $4)
          AND ($5::text IS NULL OR r.room_number ILIKE $5 OR r.hostel_block ILIKE $5)
          AND ($6::boolean = TRUE OR r.is_legacy = FALSE)
          AND ($7::boolean IS NULL OR r.room_number_configured = $7)
        GROUP BY r.id, b.id, fl.id
      )
      SELECT *
      FROM room_agg
      WHERE (
        $8 = ''
        OR ($8 = 'available' AND available_beds > 0)
        OR ($8 = 'vacant' AND occupied_beds = 0)
        OR ($8 = 'partial' AND occupied_beds > 0 AND available_beds > 0)
        OR ($8 = 'full' AND available_beds = 0)
      )
      ORDER BY
        is_legacy ASC,
        COALESCE(building_number, 999) ASC,
        COALESCE(floor_number, 999) ASC,
        COALESCE(slot_number, 999) ASC,
        room_number ASC
      `,
      [
        buildingId,
        floorId,
        Number.isInteger(floorNumber) ? floorNumber : null,
        acType,
        search,
        includeLegacy,
        onlyConfigured,
        vacancy,
      ]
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

async function updateRoom(req, res, next) {
  const roomId = parsePositiveInt(req.params.id);
  if (!roomId) {
    return res.status(400).json({ success: false, message: 'Invalid room ID.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existingRes = await client.query(
      `SELECT r.*, b.supports_ac
       FROM rooms r
       LEFT JOIN buildings b ON b.id = r.building_id
       WHERE r.id = $1
       FOR UPDATE OF r`,
      [roomId]
    );
    if (existingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }
    const existing = existingRes.rows[0];

    // Prevent changing fixed capacities or bathroom settings on Building 1-4 rooms
    if (
      existing.building_id &&
      (req.body.capacity !== undefined ||
        req.body.has_attached_bathroom !== undefined ||
        req.body.attached_bathrooms_count !== undefined)
    ) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message:
          'Room capacity and bathroom configurations are fixed per building and cannot be modified.',
      });
    }

    const nextRoomNumber =
      typeof req.body.room_number === 'string' && req.body.room_number.trim()
        ? req.body.room_number.trim()
        : existing.room_number;

    if (nextRoomNumber.length > 30) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Room number must be 30 characters or fewer.',
      });
    }

    let nextAcType = existing.ac_type;
    if (req.body.ac_type !== undefined) {
      if (!existing.supports_ac && req.body.ac_type !== 'Non-AC') {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `${existing.hostel_block} does not have an AC option.`,
        });
      }
      if (!VALID_AC_TYPES.includes(req.body.ac_type)) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `AC Type must be one of: ${VALID_AC_TYPES.join(', ')}.`,
        });
      }
      nextAcType = existing.supports_ac ? req.body.ac_type : 'Non-AC';
    }

    const nextIsActive =
      typeof req.body.is_active === 'boolean' ? req.body.is_active : existing.is_active;

    if (existing.building_id && nextRoomNumber.toLowerCase() !== existing.room_number.toLowerCase()) {
      const dupRes = await client.query(
        `SELECT id FROM rooms
         WHERE building_id = $1 AND id <> $2 AND LOWER(room_number) = LOWER($3)`,
        [existing.building_id, roomId, nextRoomNumber]
      );
      if (dupRes.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: `Room number "${nextRoomNumber}" already exists in ${existing.hostel_block}. Room numbers must be unique within a building.`,
        });
      }
    }

    const isPlaceholder = /^B\d+-F\d+-R\d+$/i.test(nextRoomNumber);

    const updatedRes = await client.query(
      `UPDATE rooms
       SET
         room_number = $1,
         room_number_configured = $2,
         ac_type = $3,
         is_active = $4
       WHERE id = $5
       RETURNING *`,
      [
        nextRoomNumber,
        existing.is_legacy ? true : !isPlaceholder,
        nextAcType,
        nextIsActive,
        roomId,
      ]
    );

    await client.query('COMMIT');
    res.json({
      success: true,
      message: `Room ${updatedRes.rows[0].room_number} updated successfully.`,
      data: updatedRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Room number must be unique within the building.',
      });
    }
    next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  getAllRooms,
  updateRoom,
};
