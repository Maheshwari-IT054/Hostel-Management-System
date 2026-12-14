import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  AlertCircle,
  Save,
  Sparkles,
  Snowflake,
  Wind,
  Lock,
} from 'lucide-react';
import { api } from '../api/client';
import { formatBathroomLabel, formatINR } from '../utils/validation';

export default function BuildingsView({ buildings, onDataChanged }) {
  const [selectedBuildingId, setSelectedBuildingId] = useState(
    buildings[0]?.id || null
  );
  const [floorsData, setFloorsData] = useState([]);
  const [activeFloorId, setActiveFloorId] = useState(null);
  const [loadingFloors, setLoadingFloors] = useState(false);

  const [startNumInput, setStartNumInput] = useState('');
  const [slotInputs, setSlotInputs] = useState([]);
  const [savingFloor, setSavingFloor] = useState(false);

  const [banner, setBanner] = useState(null);

  useEffect(() => {
    if (!selectedBuildingId && buildings.length > 0) {
      setSelectedBuildingId(buildings[0].id);
    }
  }, [buildings, selectedBuildingId]);

  const loadFloors = useCallback(async (bId) => {
    if (!bId) return;
    setLoadingFloors(true);
    try {
      const res = await api.getBuildingFloors(bId);
      const floors = res.data?.floors || [];
      setFloorsData(floors);
      setActiveFloorId((prev) =>
        floors.some((f) => f.id === prev) ? prev : floors[0]?.id || null
      );
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setLoadingFloors(false);
    }
  }, []);

  useEffect(() => {
    loadFloors(selectedBuildingId);
  }, [selectedBuildingId, loadFloors]);

  const selectedBuilding =
    buildings.find((b) => b.id === selectedBuildingId) || buildings[0] || null;
  const activeFloor =
    floorsData.find((f) => f.id === activeFloorId) || floorsData[0] || null;

  useEffect(() => {
    if (!activeFloor) return;
    setStartNumInput(activeFloor.start_room_number || '');
    setSlotInputs(
      (activeFloor.rooms || []).map((r) => ({
        id: r.id,
        slot_number: r.slot_number,
        room_number: r.room_number,
        room_number_configured: r.room_number_configured,
        ac_type: r.ac_type,
        occupied_beds: r.occupied_beds,
        capacity: r.capacity,
      }))
    );
  }, [activeFloor]);

  function handlePreviewSequential() {
    const start = Number(startNumInput);
    if (!Number.isInteger(start) || start <= 0) {
      setBanner({
        type: 'error',
        text: 'Enter a valid positive starting room number (for example 101, 210, or 501).',
      });
      return;
    }
    setBanner(null);
    setSlotInputs((prev) =>
      prev.map((slot, idx) => ({
        ...slot,
        room_number: String(start + idx),
      }))
    );
  }

  async function handleSaveFloorNumbers(e) {
    e.preventDefault();
    if (!activeFloor) return;
    setSavingFloor(true);
    setBanner(null);
    try {
      const res = await api.updateFloor(activeFloor.id, {
        start_room_number: startNumInput.trim() || slotInputs[0]?.room_number || '',
        room_numbers: slotInputs.map((s) => ({
          id: s.id,
          room_number: s.room_number,
        })),
      });
      setBanner({ type: 'success', text: res.message });
      await loadFloors(selectedBuildingId);
      await onDataChanged();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSavingFloor(false);
    }
  }

  async function handleBulkFloorAc(acType) {
    if (!activeFloor || !selectedBuilding?.supports_ac) return;
    setSavingFloor(true);
    setBanner(null);
    try {
      const res = await api.updateFloor(activeFloor.id, { ac_type: acType });
      setBanner({
        type: 'success',
        text: `${res.message} All 20 rooms set to ${acType}.`,
      });
      await loadFloors(selectedBuildingId);
      await onDataChanged();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSavingFloor(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Buildings & Floors</h1>
          <p className="page-subtitle">
            Fixed building capacities and bathroom facilities with floor-by-floor room number configuration (20 rooms/floor).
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

      {/* 4 Buildings Cards (Fixed Capacities & Bathrooms) */}
      <section className="buildings-grid">
        {buildings.map((b) => (
          <div
            key={b.id}
            className={`card building-card ${
              selectedBuildingId === b.id ? 'building-card--selected' : ''
            }`}
          >
            <div className="card__header">
              <div>
                <h2 className="card__title">{b.name}</h2>
                <p className="card__subtitle">
                  {b.floors_count} Floors · {b.rooms_count} Rooms · {b.default_capacity} students/room (Fixed)
                </p>
              </div>
              <span
                className={`type-badge ${
                  b.has_attached_bathroom ? 'type-badge--single' : 'type-badge--triple'
                }`}
              >
                {formatBathroomLabel(b)}
              </span>
            </div>

            <div className="building-card__metrics">
              <div className="metric-item">
                <span className="metric-label">Total / Vacant Beds</span>
                <strong>
                  {b.total_beds} /{' '}
                  <span className="text-emerald">{b.available_beds} free</span>
                </strong>
              </div>
              <div className="metric-item">
                <span className="metric-label">AC Option</span>
                <strong>
                  {b.supports_ac
                    ? `${b.ac_rooms_count} AC · ${b.non_ac_rooms_count} Non-AC`
                    : 'No AC Option'}
                </strong>
              </div>
              <div className="metric-item">
                <span className="metric-label">Yearly Base Fee</span>
                <strong>{formatINR(b.base_yearly_fee)} / yr</strong>
              </div>
              <div className="metric-item">
                <span className="metric-label">Room Numbers Set</span>
                <strong>
                  {b.configured_rooms_count} / {b.rooms_count}
                </strong>
              </div>
              <div className="metric-item">
                <span className="metric-label">Bathroom Facility</span>
                <strong>{formatBathroomLabel(b)}</strong>
              </div>
              <div className="metric-item">
                <span className="metric-label">Fixed Capacity</span>
                <strong>{b.default_capacity} students/room</strong>
              </div>
            </div>

            <div className="building-card__actions">
              <span className="fixed-note">
                <Lock size={14} />
                <span>Capacity & Bathroom Fixed</span>
              </span>
              <button
                type="button"
                className={`btn btn--sm ${
                  selectedBuildingId === b.id ? 'btn--primary' : 'btn--ghost'
                }`}
                onClick={() => setSelectedBuildingId(b.id)}
              >
                <Building2 size={15} />
                <span>Configure Floors</span>
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Floor & Room Numbering Configurator */}
      <section className="card">
        <div className="card__header">
          <div>
            <h2 className="card__title">
              {selectedBuilding ? `${selectedBuilding.name} — ` : ''}
              Floor Room Numbering
              {selectedBuilding?.supports_ac ? ' & AC/Non-AC Classification' : ''}
            </h2>
            <p className="card__subtitle">
              Configure the 20 room numbers on each floor (unique within the building).
              {!selectedBuilding?.supports_ac &&
                ' This building has Common Bathroom only and no AC option.'}
            </p>
          </div>
        </div>

        <div className="floor-tabs">
          {floorsData.map((fl) => (
            <button
              key={fl.id}
              type="button"
              className={`floor-tab ${
                activeFloor?.id === fl.id ? 'floor-tab--active' : ''
              }`}
              onClick={() => setActiveFloorId(fl.id)}
            >
              <span>{fl.floor_name}</span>
              <span className="floor-tab__meta">
                {fl.configured_rooms_count}/{fl.rooms_count} set · {fl.available_beds} free
              </span>
            </button>
          ))}
        </div>

        {loadingFloors ? (
          <div className="loading-state">Loading floor rooms...</div>
        ) : activeFloor ? (
          <form onSubmit={handleSaveFloorNumbers} className="floor-editor">
            <div className="floor-toolbar">
              <div className="floor-toolbar__group">
                <label htmlFor="start_room_num" className="form-label">
                  Starting Room Number
                </label>
                <div className="inline-input-row">
                  <input
                    id="start_room_num"
                    type="text"
                    className="form-input form-input--sm"
                    placeholder="e.g. 101, 210, 501"
                    value={startNumInput}
                    onChange={(e) => setStartNumInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={handlePreviewSequential}
                  >
                    <Sparkles size={15} />
                    <span>Preview 20 Sequential</span>
                  </button>
                </div>
              </div>

              {selectedBuilding?.supports_ac ? (
                <div className="floor-toolbar__group">
                  <span className="form-label">Bulk Floor AC Classification</span>
                  <div className="action-group">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => handleBulkFloorAc('AC')}
                      disabled={savingFloor}
                    >
                      <Snowflake size={15} />
                      <span>Set Floor AC</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => handleBulkFloorAc('Non-AC')}
                      disabled={savingFloor}
                    >
                      <Wind size={15} />
                      <span>Set Floor Non-AC</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="floor-toolbar__group">
                  <span className="form-label">Fixed Facilities</span>
                  <span className="fixed-note">
                    <Lock size={14} />
                    <span>Common Bathroom · No AC Option</span>
                  </span>
                </div>
              )}
            </div>

            <div className="room-slots-grid">
              {slotInputs.map((slot, idx) => (
                <div key={slot.id} className="room-slot-box">
                  <div className="room-slot-box__top">
                    <span className="room-slot-box__idx">Slot #{slot.slot_number}</span>
                    {selectedBuilding?.supports_ac && (
                      <span
                        className={`ac-tag ${
                          slot.ac_type === 'AC' ? 'ac-tag--ac' : ''
                        }`}
                      >
                        {slot.ac_type}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    className={`form-input ${
                      /^B\d+-F\d+-R\d+$/i.test(slot.room_number)
                        ? 'form-input--pending'
                        : ''
                    }`}
                    value={slot.room_number}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSlotInputs((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, room_number: val } : item
                        )
                      );
                    }}
                    aria-label={`Room number for slot ${slot.slot_number}`}
                    required
                  />
                  <div className="room-slot-box__meta">
                    {slot.occupied_beds}/{slot.capacity} beds
                  </div>
                </div>
              ))}
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn--primary"
                disabled={savingFloor}
              >
                <Save size={16} />
                <span>
                  {savingFloor
                    ? 'Saving...'
                    : `Save ${activeFloor.floor_name} Room Numbers`}
                </span>
              </button>
            </div>
          </form>
        ) : null}
      </section>
    </div>
  );
}
