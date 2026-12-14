const { query } = require('../config/db');

async function getDashboardStats(req, res, next) {
  try {
    const statsResult = await query(`
      WITH room_occupancy AS (
        SELECT
          r.id,
          r.capacity,
          r.is_legacy,
          r.room_number_configured,
          COUNT(ra.id)::int AS occupied_beds
        FROM rooms r
        LEFT JOIN room_allocations ra
          ON ra.room_id = r.id AND ra.status = 'Active'
        GROUP BY r.id, r.capacity, r.is_legacy, r.room_number_configured
      )
      SELECT
        (SELECT COUNT(*)::int FROM students) AS total_students,
        (SELECT COUNT(*)::int FROM buildings) AS total_buildings,
        (SELECT COUNT(*)::int FROM floors) AS total_floors,
        COUNT(*) FILTER (WHERE is_legacy = FALSE)::int AS total_rooms,
        COUNT(*) FILTER (WHERE is_legacy = FALSE AND occupied_beds > 0)::int AS occupied_rooms,
        COUNT(*) FILTER (WHERE is_legacy = FALSE AND occupied_beds < capacity)::int AS available_rooms,
        COUNT(*) FILTER (WHERE is_legacy = FALSE AND occupied_beds >= capacity)::int AS full_rooms,
        COALESCE(SUM(capacity) FILTER (WHERE is_legacy = FALSE), 0)::int AS total_beds,
        COALESCE(SUM(occupied_beds) FILTER (WHERE is_legacy = FALSE), 0)::int AS occupied_beds,
        COALESCE(SUM(GREATEST(capacity - occupied_beds, 0)) FILTER (WHERE is_legacy = FALSE), 0)::int AS available_beds,
        COUNT(*) FILTER (WHERE is_legacy = FALSE AND room_number_configured = FALSE)::int AS unconfigured_room_numbers,
        COUNT(*) FILTER (WHERE is_legacy = TRUE)::int AS legacy_rooms,
        COALESCE(SUM(occupied_beds) FILTER (WHERE is_legacy = TRUE), 0)::int AS legacy_occupied_students,
        (SELECT COUNT(*)::int FROM buildings WHERE supports_ac = TRUE AND ac_yearly_fee IS NULL) AS unconfigured_ac_fees
      FROM room_occupancy
    `);

    const buildingSummariesRes = await query(`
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
        b.default_capacity,
        b.supports_ac,
        b.has_attached_bathroom,
        b.attached_bathrooms_count,
        b.base_yearly_fee,
        b.non_ac_yearly_fee,
        b.ac_yearly_fee,
        COUNT(DISTINCT fl.id)::int AS floors_count,
        COUNT(rs.id)::int AS rooms_count,
        COUNT(rs.id) FILTER (WHERE rs.ac_type = 'AC')::int AS ac_rooms,
        COUNT(rs.id) FILTER (WHERE rs.ac_type = 'Non-AC')::int AS non_ac_rooms,
        COUNT(rs.id) FILTER (WHERE rs.room_number_configured = TRUE)::int AS configured_rooms,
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

    const recentStudentsResult = await query(`
      SELECT
        s.id,
        s.student_name,
        s.register_number,
        s.department,
        s.academic_year,
        s.gender,
        s.phone_number,
        r.hostel_block,
        r.room_number,
        r.room_type,
        r.ac_type,
        r.attached_bathrooms_count,
        b.supports_ac,
        fl.floor_name,
        CASE
          WHEN r.id IS NULL OR r.is_legacy THEN NULL
          WHEN b.supports_ac = FALSE THEN COALESCE(b.non_ac_yearly_fee, b.base_yearly_fee)
          WHEN r.ac_type = 'AC' THEN COALESCE(b.ac_yearly_fee, b.base_yearly_fee)
          ELSE COALESCE(b.non_ac_yearly_fee, b.base_yearly_fee)
        END AS yearly_fee,
        TO_CHAR(s.joining_date, 'YYYY-MM-DD') AS joining_date,
        s.created_at
      FROM students s
      LEFT JOIN rooms r ON s.room_id = r.id
      LEFT JOIN buildings b ON r.building_id = b.id
      LEFT JOIN floors fl ON r.floor_id = fl.id
      ORDER BY s.id DESC
      LIMIT 5
    `);

    const seqResult = await query(
      'SELECT last_value, is_called FROM students_id_seq'
    );
    const seqRow = seqResult.rows[0];
    const nextStudentId = seqRow
      ? Number(seqRow.last_value) + (seqRow.is_called ? 1 : 0)
      : 1;

    const row = statsResult.rows[0];

    res.json({
      success: true,
      data: {
        totalStudents: row.total_students,
        totalBuildings: row.total_buildings,
        totalFloors: row.total_floors,
        totalRooms: row.total_rooms,
        occupiedRooms: row.occupied_rooms,
        availableRooms: row.available_rooms,
        fullRooms: row.full_rooms,
        totalBeds: row.total_beds,
        occupiedBeds: row.occupied_beds,
        availableBeds: row.available_beds,
        unconfiguredRoomNumbers: row.unconfigured_room_numbers,
        unconfiguredAcFees: row.unconfigured_ac_fees,
        legacyRooms: row.legacy_rooms,
        legacyOccupiedStudents: row.legacy_occupied_students,
        nextStudentId,
        buildingSummaries: buildingSummariesRes.rows,
        recentStudents: recentStudentsResult.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboardStats,
};
