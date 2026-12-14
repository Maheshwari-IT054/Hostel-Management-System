import React, { useMemo, useState } from 'react';
import {
  BedDouble,
  Filter,
  Search,
  Pencil,
  Save,
  X,
  AlertCircle,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import {
  AC_TYPES,
  FLOOR_OPTIONS,
  formatBathroomLabel,
  formatINR,
} from '../utils/validation';

export default function RoomsView({
  rooms,
  buildings,
  loading,
  onUpdateRoom,
}) {
  const [buildingFilter, setBuildingFilter] = useState('AllBuildings');
  const [floorFilter, setFloorFilter] = useState('All');
  const [acFilter, setAcFilter] = useState('All');
  const [vacancyFilter, setVacancyFilter] = useState('All');
  const [roomSearch, setRoomSearch] = useState('');
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);

  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState({
    room_number: '',
    ac_type: 'Non-AC',
    is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [banner, setBanner] = useState(null);

  const selectedFilterBuilding = useMemo(
    () => buildings.find((b) => Number(b.id) === Number(buildingFilter)) || null,
    [buildings, buildingFilter]
  );
  const showAcFilter =
    !selectedFilterBuilding || selectedFilterBuilding.supports_ac;

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return rooms.filter((room) => {
      if (buildingFilter === 'AllBuildings' && room.is_legacy) return false;
      if (buildingFilter === 'Legacy' && !room.is_legacy) return false;
      if (
        buildingFilter !== 'All' &&
        buildingFilter !== 'AllBuildings' &&
        buildingFilter !== 'Legacy' &&
        Number(room.building_id) !== Number(buildingFilter)
      ) {
        return false;
      }

      if (
        floorFilter !== 'All' &&
        Number(room.floor_number) !== Number(floorFilter)
      ) {
        return false;
      }

      if (acFilter !== 'All') {
        if (acFilter === 'AC' && (!room.supports_ac || room.ac_type !== 'AC')) {
          return false;
        }
        if (acFilter === 'Non-AC' && room.supports_ac && room.ac_type !== 'Non-AC') {
          return false;
        }
      }

      if (vacancyFilter === 'Available' && room.available_beds <= 0) return false;
      if (vacancyFilter === 'Vacant' && room.occupied_beds !== 0) return false;
      if (
        vacancyFilter === 'Partial' &&
        !(room.occupied_beds > 0 && room.available_beds > 0)
      ) {
        return false;
      }
      if (vacancyFilter === 'Full' && room.available_beds > 0) return false;

      if (
        q &&
        !room.room_number.toLowerCase().includes(q) &&
        !room.hostel_block.toLowerCase().includes(q)
      ) {
        return false;
      }

      return true;
    });
  }, [
    rooms,
    buildingFilter,
    floorFilter,
    acFilter,
    vacancyFilter,
    roomSearch,
  ]);

  const totalPages =
    pageSize === 'All'
      ? 1
      : Math.max(1, Math.ceil(filteredRooms.length / Number(pageSize)));
  const currentPage = Math.min(page, totalPages);
  const visibleRooms = useMemo(() => {
    if (pageSize === 'All') return filteredRooms;
    const size = Number(pageSize);
    const start = (currentPage - 1) * size;
    return filteredRooms.slice(start, start + size);
  }, [filteredRooms, pageSize, currentPage]);

  const totalBeds = filteredRooms.reduce((sum, r) => sum + Number(r.capacity), 0);
  const occupiedBeds = filteredRooms.reduce(
    (sum, r) => sum + Number(r.occupied_beds),
    0
  );
  const availableBeds = filteredRooms.reduce(
    (sum, r) => sum + Number(r.available_beds),
    0
  );

  function openEditModal(room) {
    setModalError('');
    setEditingRoom(room);
    setRoomForm({
      room_number: room.room_number,
      ac_type: room.supports_ac ? room.ac_type || 'Non-AC' : 'Non-AC',
      is_active: room.is_active !== false,
    });
  }

  async function handleSaveRoom(e) {
    e.preventDefault();
    if (!editingRoom) return;
    setSaving(true);
    setModalError('');
    try {
      const payload = {
        room_number: roomForm.room_number.trim(),
        is_active: roomForm.is_active,
      };
      if (editingRoom.supports_ac) {
        payload.ac_type = roomForm.ac_type;
      }
      await onUpdateRoom(editingRoom.id, payload);
      setBanner({
        type: 'success',
        text: `Room ${roomForm.room_number} updated in PostgreSQL.`,
      });
      setEditingRoom(null);
    } catch (err) {
      setModalError(err.message || 'Failed to update room.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Room Management</h1>
          <p className="page-subtitle">
            Manage room numbers, fixed facilities, AC/Non-AC options (Buildings 3 & 4), and live vacancies.
          </p>
        </div>
        <div className="room-summary-pills">
          <span className="summary-pill">Rooms: {filteredRooms.length}</span>
          <span className="summary-pill">Total Beds: {totalBeds}</span>
          <span className="summary-pill summary-pill--amber">
            Occupied: {occupiedBeds}
          </span>
          <span className="summary-pill summary-pill--green">
            Vacant: {availableBeds}
          </span>
        </div>
      </div>

      {banner && (
        <div className="alert alert--success" role="status">
          <CheckCircle2 size={18} />
          <span>{banner.text}</span>
        </div>
      )}

      <section className="card">
        <div className="toolbar toolbar--wrap">
          <div className="filter-group">
            <Filter size={16} className="text-muted" />
            <select
              className="filter-select"
              value={buildingFilter}
              onChange={(e) => {
                setBuildingFilter(e.target.value);
                setAcFilter('All');
                setPage(1);
              }}
              aria-label="Filter by building"
            >
              <option value="AllBuildings">All 4 Blocks (320 Rooms)</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} (80 Rooms)
                </option>
              ))}
            </select>

            <select
              className="filter-select"
              value={floorFilter}
              onChange={(e) => {
                setFloorFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by floor"
            >
              <option value="All">All Floors</option>
              {FLOOR_OPTIONS.map((fl) => (
                <option key={fl.number} value={fl.number}>
                  {fl.label}
                </option>
              ))}
            </select>

            {showAcFilter && (
              <select
                className="filter-select"
                value={acFilter}
                onChange={(e) => {
                  setAcFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by AC or Non-AC"
              >
                <option value="All">All Rooms (AC & Non-AC)</option>
                {AC_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            )}

            <select
              className="filter-select"
              value={vacancyFilter}
              onChange={(e) => {
                setVacancyFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by vacancy"
            >
              <option value="All">All Vacancy States</option>
              <option value="Available">Has Vacancy (&gt;0 free)</option>
              <option value="Vacant">Completely Vacant (0 occupied)</option>
              <option value="Partial">Partially Occupied</option>
              <option value="Full">Full (0 free)</option>
            </select>
          </div>

          <div className="search-box search-box--sm">
            <Search size={16} className="search-box__icon" />
            <input
              type="text"
              className="search-box__input"
              placeholder="Search room number..."
              value={roomSearch}
              onChange={(e) => {
                setRoomSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Search by room number"
            />
            {roomSearch && (
              <button
                type="button"
                className="search-box__clear"
                onClick={() => setRoomSearch('')}
                aria-label="Clear room search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="loading-state">Loading rooms...</div>
        ) : visibleRooms.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon">
              <BedDouble size={28} />
            </div>
            <h3>No rooms match the selected filters</h3>
            <p>Adjust your building, floor, AC/Non-AC, room number, or vacancy filters.</p>
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Building / Block</th>
                    <th>Floor</th>
                    <th>Room Number</th>
                    <th>Room Facilities</th>
                    <th>Capacity</th>
                    <th>Occupied</th>
                    <th>Vacant Beds</th>
                    <th>Yearly Fee</th>
                    <th>Status</th>
                    <th>Current Occupants</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRooms.map((room) => {
                    const status =
                      room.available_beds === 0
                        ? 'Full'
                        : room.occupied_beds === 0
                        ? 'Vacant'
                        : 'Partial';
                    const statusClass =
                      status === 'Full'
                        ? 'status-badge--full'
                        : status === 'Vacant'
                        ? 'status-badge--vacant'
                        : 'status-badge--partial';

                    return (
                      <tr key={room.id}>
                        <td className="font-medium">{room.hostel_block}</td>
                        <td>{room.floor_name || '—'}</td>
                        <td>
                          <span className="room-num-pill">
                            {room.room_number}
                          </span>
                          {room.room_number_configured === false && (
                            <span className="pending-tag">Pending #</span>
                          )}
                        </td>
                        <td>
                          <div className="action-group">
                            {room.supports_ac ? (
                              <span
                                className={`ac-tag ${
                                  room.ac_type === 'AC' ? 'ac-tag--ac' : ''
                                }`}
                              >
                                {room.ac_type}
                              </span>
                            ) : (
                              !room.is_legacy && (
                                <span className="text-muted">No AC</span>
                              )
                            )}
                            <span className="room-tag">
                              {formatBathroomLabel(room)}
                            </span>
                          </div>
                        </td>
                        <td>
                          {room.capacity} students ({room.room_type})
                        </td>
                        <td>{room.occupied_beds}</td>
                        <td>
                          <strong
                            className={
                              room.available_beds > 0 ? 'text-emerald' : 'text-danger'
                            }
                          >
                            {room.available_beds}
                          </strong>
                        </td>
                        <td>
                          {room.is_legacy ? (
                            <span className="text-muted">Legacy</span>
                          ) : (
                            <div>
                              <strong>
                                {formatINR(room.effective_yearly_fee)} / yr
                              </strong>
                              {room.using_base_for_ac && (
                                <div className="text-muted">Base (AC fee pending)</div>
                              )}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`status-badge ${statusClass}`}>
                            {status}
                          </span>
                        </td>
                        <td>
                          {room.occupants && room.occupants.length > 0 ? (
                            <div className="occupant-list">
                              {room.occupants.map((occ) => (
                                <span key={occ.id} className="occupant-chip">
                                  {occ.student_name} ({occ.register_number})
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted">No occupants</span>
                          )}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn-icon btn-icon--edit"
                            onClick={() => openEditModal(room)}
                          >
                            <Pencil size={14} />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <div className="toolbar__meta">
                Showing {visibleRooms.length} of {filteredRooms.length} rooms
              </div>
              <div className="action-group">
                <select
                  className="filter-select"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Rooms per page"
                >
                  <option value={20}>20 / page (1 Floor)</option>
                  <option value={40}>40 / page</option>
                  <option value={80}>80 / page (1 Building)</option>
                  <option value="All">Show All</option>
                </select>
                {pageSize !== 'All' && totalPages > 1 && (
                  <>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </button>
                    <span className="toolbar__meta">
                      Page {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      {editingRoom && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal modal--sm">
            <div className="modal__header">
              <div>
                <h2 className="modal__title">Edit Room</h2>
                <p className="modal__subtitle">
                  {editingRoom.hostel_block}
                  {editingRoom.floor_name ? ` · ${editingRoom.floor_name}` : ''}
                </p>
              </div>
              <button
                type="button"
                className="modal__close"
                onClick={() => setEditingRoom(null)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveRoom} className="modal__body">
              {modalError && (
                <div className="alert alert--error" role="alert">
                  <AlertCircle size={18} />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="page-stack">
                <div className="form-field">
                  <label className="form-label">Room Number</label>
                  <input
                    type="text"
                    className="form-input"
                    value={roomForm.room_number}
                    onChange={(e) =>
                      setRoomForm((p) => ({ ...p, room_number: e.target.value }))
                    }
                    required
                  />
                </div>

                {/* AC Classification shown ONLY for Buildings 3 & 4 */}
                {editingRoom.supports_ac ? (
                  <div className="form-field">
                    <label className="form-label">AC / Non-AC Option</label>
                    <select
                      className="form-input"
                      value={roomForm.ac_type}
                      onChange={(e) =>
                        setRoomForm((p) => ({ ...p, ac_type: e.target.value }))
                      }
                    >
                      <option value="Non-AC">Non-AC</option>
                      <option value="AC">AC</option>
                    </select>
                  </div>
                ) : (
                  <div className="form-field">
                    <label className="form-label">AC Option</label>
                    <input
                      type="text"
                      className="form-input form-input--readonly"
                      value="No AC Option (Fixed)"
                      readOnly
                    />
                  </div>
                )}

                <div className="form-field">
                  <label className="form-label">
                    Fixed Capacity & Bathroom Facility
                  </label>
                  <input
                    type="text"
                    className="form-input form-input--readonly"
                    value={`${editingRoom.capacity} students/room · ${formatBathroomLabel(
                      editingRoom
                    )}`}
                    readOnly
                  />
                  <span className="field-hint">
                    <Lock size={12} style={{ verticalAlign: 'middle' }} /> Fixed by building policy.
                  </span>
                </div>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={roomForm.is_active}
                    onChange={(e) =>
                      setRoomForm((p) => ({ ...p, is_active: e.target.checked }))
                    }
                  />
                  <span>Room Active for Allocation</span>
                </label>
              </div>

              <div className="modal__footer">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => setEditingRoom(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={saving}
                >
                  <Save size={16} />
                  <span>{saving ? 'Saving...' : 'Save Room'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
