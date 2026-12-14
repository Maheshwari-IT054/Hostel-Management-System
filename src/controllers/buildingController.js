const { pool, query } = require('../config/db');
const {
  VALID_AC_TYPES,
  parsePositiveInt,
  parseNonNegativeInt,
} = require('../utils/validators');

async function getAllBuildings(req, res, next) {
  try {
    const result = await query(`
      WITH room_stats AS (
        SELECT
          r.id,
          r.building_id,
          r.floor_id,
          r.capacity,
          r.ac_type,
          r.room_number_configured,
          COUNT(ra.id)::int AS occupied_beds
        FROM rooms r
        LEFT JOIN room_allocations ra
          ON ra.room_id = r.id AND ra.status = 'Active'
        WHERE r.building_id IS NOT NULL
        GROUP BY r.id
      )
      SELECT
        b.id,
        b.building_number,
        b.name,
        b.code,
        b.total_floors,
        b.rooms_per_floor,
        b.default_capacity,
        b.supports_ac,
        b.has_attached_bathroom,
        b.attached_bathrooms_count,
        b.base_yearly_fee,
        b.non_ac_yearly_fee,
        b.ac_yearly_fee,
        COUNT(DISTINCT fl.id)::int AS floors_count,
        COUNT(rs.id)::int AS rooms_count,
        COUNT(rs.id) FILTER (WHERE rs.ac_type = 'AC')::int AS ac_rooms_count,
        COUNT(rs.id) FILTER (WHERE rs.ac_type = 'Non-AC')::int AS non_ac_rooms_count,
        COUNT(rs.id) FILTER (WHERE rs.room_number_configured = TRUE)::int AS configured_rooms_count,
        COUNT(rs.id) FILTER (WHERE rs.room_number_configured = FALSE)::int AS pending_rooms_count,
        COALESCE(SUM(rs.capacity), 0)::int AS total_beds,
        COALESCE(SUM(rs.occupied_beds), 0)::int AS occupied_beds,
        COALESCE(SUM(GREATEST(rs.capacity - rs.occupied_beds, 0)), 0)::int AS available_beds,
        COUNT(rs.id) FILTER (WHERE rs.occupied_beds > 0)::int AS occupied_rooms,
        COUNT(rs.id) FILTER (WHERE rs.occupied_beds < rs.capacity)::int AS available_rooms,
        COUNT(rs.id) FILTER (WHERE rs.occupied_beds >= rs.capacity)::int AS full_rooms
      FROM buildings b
      LEFT JOIN floors fl ON fl.building_id = b.id
      LEFT JOIN room_stats rs ON rs.floor_id = fl.id
      GROUP BY b.id
      ORDER BY b.building_number ASC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

async function getBuildingFloors(req, res, next) {
  try {
    const buildingId = parsePositiveInt(req.params.id);
    if (!buildingId) {
      return res.status(400).json({ success: false, message: 'Invalid building ID.' });
    }

    const buildingRes = await query('SELECT * FROM buildings WHERE id = $1', [buildingId]);
    if (buildingRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Building not found.' });
    }

    const floorsRes = await query(
      `
      WITH room_occ AS (
        SELECT
          r.id,
          r.floor_id,
          r.slot_number,
          r.room_number,
          r.room_number_configured,
          r.room_type,
          r.capacity,
          r.ac_type,
          r.has_attached_bathroom,
          r.attached_bathrooms_count,
          r.yearly_fee,
          r.is_active,
          COUNT(ra.id)::int AS occupied_beds
        FROM rooms r
        LEFT JOIN room_allocations ra
          ON ra.room_id = r.id AND ra.status = 'Active'
        WHERE r.building_id = $1
        GROUP BY r.id
      )
      SELECT
        fl.id,
        fl.building_id,
        fl.floor_number,
        fl.floor_name,
        fl.start_room_number,
        COUNT(ro.id)::int AS rooms_count,
        COUNT(ro.id) FILTER (WHERE ro.ac_type = 'AC')::int AS ac_rooms_count,
        COUNT(ro.id) FILTER (WHERE ro.ac_type = 'Non-AC')::int AS non_ac_rooms_count,
        COUNT(ro.id) FILTER (WHERE ro.room_number_configured = TRUE)::int AS configured_rooms_count,
        COALESCE(SUM(ro.capacity), 0)::int AS total_beds,
        COALESCE(SUM(ro.occupied_beds), 0)::int AS occupied_beds,
        COALESCE(SUM(GREATEST(ro.capacity - ro.occupied_beds, 0)), 0)::int AS available_beds,
        COALESCE(
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'id', ro.id,
              'slot_number', ro.slot_number,
              'room_number', ro.room_number,
              'room_number_configured', ro.room_number_configured,
              'room_type', ro.room_type,
              'capacity', ro.capacity,
              'ac_type', ro.ac_type,
              'has_attached_bathroom', ro.has_attached_bathroom,
              'attached_bathrooms_count', ro.attached_bathrooms_count,
              'yearly_fee', ro.yearly_fee,
              'is_active', ro.is_active,
              'occupied_beds', ro.occupied_beds,
              'available_beds', GREATEST(ro.capacity - ro.occupied_beds, 0)
            ) ORDER BY ro.slot_number ASC, ro.id ASC
          ) FILTER (WHERE ro.id IS NOT NULL),
          '[]'::json
        ) AS rooms
      FROM floors fl
      LEFT JOIN room_occ ro ON ro.floor_id = fl.id
      WHERE fl.building_id = $1
      GROUP BY fl.id
      ORDER BY fl.floor_number ASC
      `,
      [buildingId]
    );

    res.json({
      success: true,
      data: {
        building: buildingRes.rows[0],
        floors: floorsRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateBuilding(req, res, next) {
  const buildingId = parsePositiveInt(req.params.id);
  if (!buildingId) {
    return res.status(400).json({ success: false, message: 'Invalid building ID.' });
  }

  // Enforce fixed building capacities and bathroom configurations
  if (
    req.body.default_capacity !== undefined ||
    req.body.has_attached_bathroom !== undefined ||
    req.body.attached_bathrooms_count !== undefined ||
    req.body.supports_ac !== undefined
  ) {
    return res.status(400).json({
      success: false,
      message:
        'Building capacities, AC support, and bathroom configurations are fixed and cannot be modified.',
    });
  }

  const nonAcFee = parseNonNegativeInt(req.body.non_ac_yearly_fee);
  const acFee = parseNonNegativeInt(req.body.ac_yearly_fee);

  if (Number.isNaN(nonAcFee) || Number.isNaN(acFee)) {
    return res.status(400).json({
      success: false,
      message: 'Yearly fee values must be whole non-negative numbers (in ₹).',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existingRes = await client.query(
      'SELECT * FROM buildings WHERE id = $1 FOR UPDATE',
      [buildingId]
    );
    if (existingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Building not found.' });
    }
    const existing = existingRes.rows[0];

    if (!existing.supports_ac) {
      if (req.body.ac_yearly_fee !== undefined && acFee !== null) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `${existing.name} does not have an AC option. Yearly fee is fixed at ₹${existing.base_yearly_fee.toLocaleString('en-IN')}.`,
        });
      }
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `${existing.name} has a fixed yearly fee of ₹${existing.base_yearly_fee.toLocaleString('en-IN')} with Common Bathroom and no AC option.`,
      });
    }

    // Buildings 3 & 4: allow separate AC and Non-AC yearly fees to be configured
    const nextNonAcFee =
      req.body.non_ac_yearly_fee !== undefined
        ? nonAcFee ?? existing.base_yearly_fee
        : existing.non_ac_yearly_fee;
    const nextAcFee =
      req.body.ac_yearly_fee !== undefined ? acFee : existing.ac_yearly_fee;

    const updatedRes = await client.query(
      `UPDATE buildings
       SET
         non_ac_yearly_fee = $1,
         ac_yearly_fee = $2,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [nextNonAcFee, nextAcFee, buildingId]
    );

    await client.query('COMMIT');
    res.json({
      success: true,
      message: `${updatedRes.rows[0].name} yearly fees updated successfully.`,
      data: updatedRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

async function updateFloor(req, res, next) {
  const floorId = parsePositiveInt(req.params.id);
  if (!floorId) {
    return res.status(400).json({ success: false, message: 'Invalid floor ID.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const floorRes = await client.query(
      `SELECT fl.*, b.name AS building_name, b.supports_ac
       FROM floors fl
       INNER JOIN buildings b ON b.id = fl.building_id
       WHERE fl.id = $1 FOR UPDATE`,
      [floorId]
    );
    if (floorRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Floor not found.' });
    }
    const floor = floorRes.rows[0];

    const floorRoomsRes = await client.query(
      'SELECT id, slot_number, room_number FROM rooms WHERE floor_id = $1 ORDER BY slot_number ASC, id ASC FOR UPDATE',
      [floorId]
    );
    const floorRooms = floorRoomsRes.rows;

    const nextFloorName =
      typeof req.body.floor_name === 'string' && req.body.floor_name.trim()
        ? req.body.floor_name.trim()
        : floor.floor_name;

    let nextStartRoom = floor.start_room_number;
    if (typeof req.body.start_room_number === 'string') {
      nextStartRoom = req.body.start_room_number.trim() || null;
    }

    // Bulk AC/Non-AC classification allowed only for Buildings 3 & 4
    if (req.body.ac_type !== undefined) {
      if (!floor.supports_ac) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `${floor.building_name} does not support AC rooms.`,
        });
      }
      if (!VALID_AC_TYPES.includes(req.body.ac_type)) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `ac_type must be one of: ${VALID_AC_TYPES.join(', ')}.`,
        });
      }
      await client.query('UPDATE rooms SET ac_type = $1 WHERE floor_id = $2', [
        req.body.ac_type,
        floorId,
      ]);
    }

    let targetRoomUpdates = null;

    if (Array.isArray(req.body.room_numbers)) {
      targetRoomUpdates = req.body.room_numbers.map((item) => ({
        id: parsePositiveInt(item.id),
        room_number: typeof item.room_number === 'string' ? item.room_number.trim() : '',
      }));
      if (
        targetRoomUpdates.some(
          (u) => !u.id || !u.room_number || u.room_number.length > 30
        )
      ) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: 'Every room number must be non-empty and at most 30 characters.',
        });
      }
    } else if (req.body.auto_sequence === true) {
      const startNum = parsePositiveInt(nextStartRoom);
      if (!startNum) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: 'Starting room number must be a positive whole number to generate sequential room numbers.',
        });
      }
      targetRoomUpdates = floorRooms.map((r, idx) => ({
        id: r.id,
        room_number: String(startNum + idx),
      }));
      nextStartRoom = String(startNum);
    }

    if (targetRoomUpdates && targetRoomUpdates.length > 0) {
      const seen = new Set();
      for (const u of targetRoomUpdates) {
        const key = u.room_number.toLowerCase();
        if (seen.has(key)) {
          await client.query('ROLLBACK');
          return res.status(409).json({
            success: false,
            message: `Duplicate room number "${u.room_number}" found within this floor.`,
          });
        }
        seen.add(key);
      }

      const floorRoomIds = new Set(floorRooms.map((r) => r.id));
      for (const u of targetRoomUpdates) {
        if (!floorRoomIds.has(u.id)) {
          await client.query('ROLLBACK');
          return res.status(400).json({
            success: false,
            message: `Room ID ${u.id} does not belong to this floor.`,
          });
        }
      }

      const newNums = targetRoomUpdates.map((u) => u.room_number);
      const conflictRes = await client.query(
        `SELECT r.room_number, fl.floor_name
         FROM rooms r
         INNER JOIN floors fl ON fl.id = r.floor_id
         WHERE r.building_id = $1
           AND r.floor_id <> $2
           AND LOWER(r.room_number) = ANY($3::text[])
         LIMIT 1`,
        [floor.building_id, floorId, newNums.map((n) => n.toLowerCase())]
      );

      if (conflictRes.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: `Room number "${conflictRes.rows[0].room_number}" already exists in ${floor.building_name} (${conflictRes.rows[0].floor_name}). Room numbers must be unique within each building.`,
        });
      }

      for (const u of targetRoomUpdates) {
        await client.query(
          'UPDATE rooms SET room_number = $1 WHERE id = $2',
          [`__TMP_SWAP_${u.id}`, u.id]
        );
      }

      for (const u of targetRoomUpdates) {
        const isPlaceholder = /^B\d+-F\d+-R\d+$/i.test(u.room_number);
        await client.query(
          `UPDATE rooms
           SET room_number = $1,
               room_number_configured = $2
           WHERE id = $3`,
          [u.room_number, !isPlaceholder, u.id]
        );
      }

      if (targetRoomUpdates[0] && !/^B\d+-F\d+-R\d+$/i.test(targetRoomUpdates[0].room_number)) {
        nextStartRoom = targetRoomUpdates[0].room_number;
      }
    }

    await client.query(
      'UPDATE floors SET floor_name = $1, start_room_number = $2 WHERE id = $3',
      [nextFloorName, nextStartRoom, floorId]
    );

    await client.query('COMMIT');
    res.json({
      success: true,
      message: `${floor.building_name} - ${nextFloorName} updated successfully.`,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Duplicate room number detected within the building.',
      });
    }
    next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  getAllBuildings,
  getBuildingFloors,
  updateBuilding,
  updateFloor,
};
