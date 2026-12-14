import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  AlertCircle,
  LogOut,
} from 'lucide-react';
import {
  AC_TYPES,
  FLOOR_OPTIONS,
  formatBathroomLabel,
  formatINR,
  formatStudentId,
} from '../utils/validation';

export default function AllocationsView({
  students,
  rooms,
  buildings,
  allocations,
  onAllocate,
  onVacate,
}) {
  const [studentId, setStudentId] = useState('');
  const [mode, setMode] = useState('allocate');
  const [buildingId, setBuildingId] = useState('');
  const [floorNum, setFloorNum] = useState('');
  const [acType, setAcType] = useState('');
  const [targetRoomId, setTargetRoomId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState(null);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === Number(studentId)) || null,
    [students, studentId]
  );

  const selectedFilterBuilding = useMemo(
    () => buildings.find((b) => Number(b.id) === Number(buildingId)) || null,
    [buildings, buildingId]
  );
  const showAcFilter =
    !selectedFilterBuilding || selectedFilterBuilding.supports_ac;

  const availableRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (r.is_active === false) return false;
      if (buildingId && Number(r.building_id) !== Number(buildingId)) return false;
      if (floorNum !== '' && Number(r.floor_number) !== Number(floorNum)) {
        return false;
      }
      if (acType && r.ac_type !== acType) return false;
      return true;
    });
  }, [rooms, buildingId, floorNum, acType]);

  async function handleSubmit(e) {
    e.preventDefault();
    setBanner(null);
    if (!studentId || !targetRoomId) {
      setBanner({
        type: 'error',
        text: 'Select both a student and a target room.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onAllocate({
        student_id: Number(studentId),
        room_id: Number(targetRoomId),
        mode,
        notes: notes.trim() || undefined,
      });
      setBanner({ type: 'success', text: res.message });
      setTargetRoomId('');
      setNotes('');
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVacateClick(alloc) {
    setBanner(null);
    try {
      const res = await onVacate(alloc.id);
      setBanner({ type: 'success', text: res.message });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Student Room Allocations</h1>
          <p className="page-subtitle">
            Allocate unassigned students, transfer rooms, or vacate active allocations while enforcing capacity and one active room per student.
          </p>
        </div>
      </div>

      {banner && (
        <div
          className={`alert ${
            banner.type === 'error' ? 'alert--error' : 'alert--success'
          }`}
          role={banner.type === 'error' ? 'alert' : 'status'}
        >
          {banner.type === 'error' ? (
            <AlertCircle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      <form className="card" onSubmit={handleSubmit}>
        <div className="card__header">
          <div>
            <h2 className="card__title">Allocate or Transfer Room</h2>
            <p className="card__subtitle">
              "New Allocation" blocks duplicate active allocations; use "Transfer" to move an already-allocated student.
            </p>
          </div>
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label className="form-label">Select Student</label>
            <select
              className="form-input"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            >
              <option value="">Choose a student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {formatStudentId(s.id)} · {s.student_name} ({s.register_number}) —{' '}
                  {s.room_number
                    ? `${s.hostel_block} Room ${s.room_number}`
                    : 'Unassigned'}
                </option>
              ))}
            </select>
            {selectedStudent && (
              <span className="field-hint">
                Current Status:{' '}
                {selectedStudent.room_number
                  ? `Active in ${selectedStudent.hostel_block} Room ${selectedStudent.room_number}`
                  : 'No active allocation'}
              </span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label">Allocation Mode</label>
            <select
              className="form-input"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="allocate">
                New Allocation (Prevents duplicate active rooms)
              </option>
              <option value="transfer">
                Transfer (Vacates old room & assigns new room)
              </option>
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Filter Building</label>
            <select
              className="form-input"
              value={buildingId}
              onChange={(e) => {
                setBuildingId(e.target.value);
                setAcType('');
                setTargetRoomId('');
              }}
            >
              <option value="">All Blocks (Block 1 – Block 4)</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.available_beds} beds free)
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Filter Floor & AC</label>
            <div className="inline-input-row">
              <select
                className="form-input"
                value={floorNum}
                onChange={(e) => {
                  setFloorNum(e.target.value);
                  setTargetRoomId('');
                }}
              >
                <option value="">All Floors</option>
                {FLOOR_OPTIONS.map((fl) => (
                  <option key={fl.number} value={fl.number}>
                    {fl.label}
                  </option>
                ))}
              </select>

              {showAcFilter && (
                <select
                  className="form-input"
                  value={acType}
                  onChange={(e) => {
                    setAcType(e.target.value);
                    setTargetRoomId('');
                  }}
                >
                  <option value="">AC & Non-AC</option>
                  {AC_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Target Room</label>
            <select
              className="form-input"
              value={targetRoomId}
              onChange={(e) => setTargetRoomId(e.target.value)}
            >
              <option value="">Select Room</option>
              {availableRooms.map((r) => {
                const isFull = r.available_beds <= 0;
                const acPart = r.supports_ac ? `${r.ac_type} · ` : '';
                return (
                  <option key={r.id} value={r.id} disabled={isFull}>
                    {r.hostel_block} · {r.floor_name || ''} · Room{' '}
                    {r.room_number} ({acPart}
                    {r.available_beds}/{r.capacity} free)
                    {r.effective_yearly_fee !== null &&
                    r.effective_yearly_fee !== undefined
                      ? ` · ${formatINR(r.effective_yearly_fee)}/yr`
                      : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Notes (Optional)</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Requested AC room transfer"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn--primary"
            disabled={submitting}
          >
            <ArrowLeftRight size={16} />
            <span>
              {submitting
                ? 'Processing...'
                : mode === 'transfer'
                ? 'Transfer Student'
                : 'Allocate Room'}
            </span>
          </button>
        </div>
      </form>

      <section className="card">
        <div className="card__header">
          <div>
            <h2 className="card__title">Active Room Allocations</h2>
            <p className="card__subtitle">
              Each student may hold at most one active room allocation in PostgreSQL.
            </p>
          </div>
          <span className="summary-pill">Active: {allocations.length}</span>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Student Name</th>
                <th>Register No.</th>
                <th>Building / Block</th>
                <th>Floor</th>
                <th>Room</th>
                <th>AC / Bath</th>
                <th>Yearly Fee</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {allocations.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-muted">
                    No active allocations.
                  </td>
                </tr>
              ) : (
                allocations.map((alloc) => (
                  <tr key={alloc.id}>
                    <td>
                      <span className="id-pill">
                        {formatStudentId(alloc.student_id)}
                      </span>
                    </td>
                    <td className="font-medium">{alloc.student_name}</td>
                    <td>
                      <code className="code-tag">{alloc.register_number}</code>
                    </td>
                    <td>{alloc.hostel_block}</td>
                    <td>{alloc.floor_name || '—'}</td>
                    <td>
                      <span className="room-num-pill">
                        Room {alloc.room_number}
                      </span>
                    </td>
                    <td>
                      {alloc.supports_ac ? `${alloc.ac_type} · ` : ''}
                      {formatBathroomLabel(alloc)}
                    </td>
                    <td>
                      {alloc.yearly_fee !== null && alloc.yearly_fee !== undefined
                        ? `${formatINR(alloc.yearly_fee)}/yr`
                        : alloc.is_legacy
                        ? 'Legacy'
                        : 'AC Pending'}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn-icon btn-icon--delete"
                        onClick={() => handleVacateClick(alloc)}
                      >
                        <LogOut size={14} />
                        <span>Vacate</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
