import React from 'react';
import {
  Users,
  Building,
  DoorClosed,
  DoorOpen,
  UserPlus,
  ArrowRight,
  BedDouble,
  AlertTriangle,
  Layers,
  IndianRupee,
} from 'lucide-react';
import { formatBathroomLabel, formatINR, formatStudentId } from '../utils/validation';

export default function DashboardView({
  stats,
  loading,
  onNavigate,
}) {
  const buildingSummaries = stats?.buildingSummaries || [];
  const recentStudents = stats?.recentStudents || [];

  const cards = [
    {
      label: 'Total Students',
      value: stats?.totalStudents ?? 0,
      subtext: `${stats?.occupiedBeds ?? 0} of ${stats?.totalBeds ?? 0} beds occupied`,
      icon: Users,
      accent: 'blue',
    },
    {
      label: 'Buildings & Floors',
      value: `${stats?.totalBuildings ?? 4}`,
      subtext: `${stats?.totalFloors ?? 16} floors total (4 floors/building)`,
      icon: Layers,
      accent: 'indigo',
    },
    {
      label: 'Total Rooms',
      value: stats?.totalRooms ?? 320,
      subtext: `80 rooms/building · ${stats?.totalBeds ?? 1280} total beds`,
      icon: Building,
      accent: 'blue',
    },
    {
      label: 'Occupied Rooms',
      value: stats?.occupiedRooms ?? 0,
      subtext: `${stats?.fullRooms ?? 0} rooms full · ${stats?.occupiedBeds ?? 0} beds filled`,
      icon: DoorClosed,
      accent: 'amber',
    },
    {
      label: 'Available Rooms',
      value: stats?.availableRooms ?? 0,
      subtext: `${stats?.availableBeds ?? 0} vacant beds available`,
      icon: DoorOpen,
      accent: 'emerald',
    },
  ];

  const needsAdminConfig =
    (stats?.unconfiguredRoomNumbers ?? 0) > 0 ||
    (stats?.unconfiguredAcFees ?? 0) > 0;

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Hostel Admin Dashboard</h1>
          <p className="page-subtitle">
            Building-wise rooms, fixed facilities, vacancy, yearly fees, and student records synced with PostgreSQL.
          </p>
        </div>
        <div className="action-group">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => onNavigate('fees')}
          >
            <IndianRupee size={17} />
            <span>Fees Management</span>
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onNavigate('register')}
          >
            <UserPlus size={17} />
            <span>Register Student</span>
          </button>
        </div>
      </div>

      {needsAdminConfig && (
        <div className="alert alert--warning" role="status">
          <AlertTriangle size={18} />
          <div className="alert__content">
            <span>
              <strong>Admin Configuration Pending:</strong>{' '}
              {stats?.unconfiguredRoomNumbers > 0 &&
                `${stats.unconfiguredRoomNumbers} of 320 room numbers are pending configuration. `}
              {stats?.unconfiguredAcFees > 0 &&
                `Buildings 3 & 4 use base yearly fees for AC until exact AC yearly fees are configured.`}
            </span>
            <div className="action-group">
              <button
                type="button"
                className="alert__link"
                onClick={() => onNavigate('buildings')}
              >
                Configure Room # →
              </button>
              <button
                type="button"
                className="alert__link"
                onClick={() => onNavigate('fees')}
              >
                Configure AC Yearly Fees →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <section className="stats-grid stats-grid--five" aria-label="Dashboard statistics">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`stat-card stat-card--${card.accent}`}>
              <div className="stat-card__top">
                <span className="stat-card__label">{card.label}</span>
                <div className={`stat-card__icon stat-card__icon--${card.accent}`}>
                  <Icon size={20} />
                </div>
              </div>
              <div className="stat-card__value">
                {loading && !stats ? '—' : card.value}
              </div>
              <div className="stat-card__subtext">{card.subtext}</div>
            </div>
          );
        })}
      </section>

      {/* Building-Wise Room & Vacancy Summary */}
      <section className="card">
        <div className="card__header">
          <div>
            <h2 className="card__title">Building-Wise Room, Facility & Yearly Fee Summary</h2>
            <p className="card__subtitle">
              4 Buildings · 16 Floors · 320 Rooms total (live counts from PostgreSQL)
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => onNavigate('rooms')}
          >
            <BedDouble size={15} />
            <span>Explore All Rooms</span>
          </button>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Building</th>
                <th>Floors</th>
                <th>Rooms</th>
                <th>Cap / Room</th>
                <th>Bathroom Facility</th>
                <th>AC Option</th>
                <th>Total Beds</th>
                <th>Occupied</th>
                <th>Vacant Beds</th>
                <th>Yearly Fees</th>
              </tr>
            </thead>
            <tbody>
              {buildingSummaries.map((b) => (
                <tr key={b.id}>
                  <td className="font-medium">{b.name}</td>
                  <td>{b.floors_count}</td>
                  <td>
                    {b.rooms_count}
                    {b.configured_rooms < b.rooms_count && (
                      <span className="text-muted"> ({b.configured_rooms} # set)</span>
                    )}
                  </td>
                  <td>{b.default_capacity} students</td>
                  <td>
                    <span
                      className={`type-badge ${
                        b.has_attached_bathroom
                          ? 'type-badge--single'
                          : 'type-badge--triple'
                      }`}
                    >
                      {formatBathroomLabel(b)}
                    </span>
                  </td>
                  <td>
                    {b.supports_ac
                      ? `${b.ac_rooms} AC / ${b.non_ac_rooms} Non-AC`
                      : 'No AC Option'}
                  </td>
                  <td>{b.total_beds}</td>
                  <td>{b.occupied_beds}</td>
                  <td>
                    <strong className="text-emerald">{b.available_beds}</strong>
                  </td>
                  <td>
                    {!b.supports_ac ? (
                      <strong>{formatINR(b.base_yearly_fee)} / year</strong>
                    ) : (
                      <div className="fee-stack">
                        <span>
                          Non-AC: {formatINR(b.non_ac_yearly_fee ?? b.base_yearly_fee)} / yr
                        </span>
                        <span className={b.ac_yearly_fee === null ? 'text-amber' : ''}>
                          AC:{' '}
                          {b.ac_yearly_fee !== null
                            ? `${formatINR(b.ac_yearly_fee)} / yr`
                            : `${formatINR(b.base_yearly_fee)} / yr (Base)`}
                        </span>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent Student Records */}
      <section className="card">
        <div className="card__header">
          <div>
            <h2 className="card__title">Recent Student Records</h2>
            <p className="card__subtitle">
              Latest registrations stored in PostgreSQL
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => onNavigate('records')}
          >
            <span>View All</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {recentStudents.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon">
              <Users size={28} />
            </div>
            <h3>No student records yet</h3>
            <p>
              Register your first student to see live records and occupancy updates here.
            </p>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => onNavigate('register')}
            >
              <UserPlus size={16} />
              <span>Add First Student</span>
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Student Name</th>
                  <th>Register No.</th>
                  <th>Department</th>
                  <th>Allocated Room</th>
                  <th>Yearly Fee</th>
                  <th>Joining Date</th>
                </tr>
              </thead>
              <tbody>
                {recentStudents.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <span className="id-pill">{formatStudentId(student.id)}</span>
                    </td>
                    <td className="font-medium">{student.student_name}</td>
                    <td>
                      <code className="code-tag">{student.register_number}</code>
                    </td>
                    <td>{student.department}</td>
                    <td>
                      {student.room_number ? (
                        <span className="room-tag">
                          {student.hostel_block}
                          {student.floor_name ? ` · ${student.floor_name}` : ''} · Room{' '}
                          {student.room_number}
                          {student.supports_ac ? ` (${student.ac_type})` : ''}
                        </span>
                      ) : (
                        <span className="status-badge status-badge--partial">
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td>
                      {student.yearly_fee !== null && student.yearly_fee !== undefined
                        ? `${formatINR(student.yearly_fee)} / yr`
                        : '—'}
                    </td>
                    <td>{student.joining_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
