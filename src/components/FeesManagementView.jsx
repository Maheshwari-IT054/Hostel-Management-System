import React, { useState } from 'react';
import {
  IndianRupee,
  Save,
  CheckCircle2,
  AlertCircle,
  Lock,
  Pencil,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { formatBathroomLabel, formatINR } from '../utils/validation';

export default function FeesManagementView({ buildings, onDataChanged }) {
  const [editingBuilding, setEditingBuilding] = useState(null);
  const [nonAcFee, setNonAcFee] = useState('');
  const [acFee, setAcFee] = useState('');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(null);

  function openFeeEditor(building) {
    setBanner(null);
    setEditingBuilding(building);
    setNonAcFee(
      building.non_ac_yearly_fee !== null && building.non_ac_yearly_fee !== undefined
        ? String(building.non_ac_yearly_fee)
        : String(building.base_yearly_fee)
    );
    setAcFee(
      building.ac_yearly_fee !== null && building.ac_yearly_fee !== undefined
        ? String(building.ac_yearly_fee)
        : ''
    );
  }

  async function handleSaveFees(e) {
    e.preventDefault();
    if (!editingBuilding) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await api.updateBuilding(editingBuilding.id, {
        non_ac_yearly_fee:
          nonAcFee === '' ? editingBuilding.base_yearly_fee : Number(nonAcFee),
        ac_yearly_fee: acFee === '' ? null : Number(acFee),
      });
      setBanner({ type: 'success', text: res.message });
      setEditingBuilding(null);
      await onDataChanged();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Yearly Fees Management</h1>
          <p className="page-subtitle">
            View fixed yearly fees for Buildings 1 & 2 and configure separate AC and Non-AC yearly fees for Buildings 3 & 4.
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

      {/* Building Fee Cards */}
      <section className="buildings-grid">
        {buildings.map((b) => {
          const isFixed = !b.supports_ac;
          const effectiveNonAc = b.non_ac_yearly_fee ?? b.base_yearly_fee;
          const acConfigured = b.ac_yearly_fee !== null && b.ac_yearly_fee !== undefined;

          return (
            <div key={b.id} className="card">
              <div className="card__header">
                <div>
                  <h2 className="card__title">{b.name} — Yearly Fees</h2>
                  <p className="card__subtitle">
                    {b.default_capacity} students/room · {formatBathroomLabel(b)} ·{' '}
                    {b.supports_ac ? 'AC & Non-AC Options' : 'No AC Option'}
                  </p>
                </div>
                <span className="id-pill id-pill--lg">
                  <IndianRupee size={13} style={{ verticalAlign: 'middle' }} />{' '}
                  Yearly Fee
                </span>
              </div>

              <div className="fee-breakdown">
                <div className="fee-row">
                  <span className="fee-row__label">Yearly Base Fee</span>
                  <strong className="fee-row__amount">
                    {formatINR(b.base_yearly_fee)} / year
                  </strong>
                </div>

                {isFixed ? (
                  <div className="fee-row">
                    <span className="fee-row__label">
                      Standard Yearly Fee (Common Bathroom · No AC)
                    </span>
                    <strong className="fee-row__amount text-emerald">
                      {formatINR(b.base_yearly_fee)} / year
                    </strong>
                  </div>
                ) : (
                  <>
                    <div className="fee-row">
                      <span className="fee-row__label">Non-AC Yearly Fee</span>
                      <strong className="fee-row__amount">
                        {formatINR(effectiveNonAc)} / year
                      </strong>
                    </div>
                    <div className="fee-row">
                      <span className="fee-row__label">AC Yearly Fee</span>
                      <div className="fee-row__right">
                        <strong className="fee-row__amount">
                          {acConfigured
                            ? `${formatINR(b.ac_yearly_fee)} / year`
                            : `${formatINR(b.base_yearly_fee)} / year`}
                        </strong>
                        {!acConfigured && (
                          <span className="pending-tag">
                            Using Base Yearly Fee (AC price not set)
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="building-card__actions">
                {isFixed ? (
                  <span className="fixed-note">
                    <Lock size={14} />
                    <span>Fixed Yearly Fee (No AC Option)</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => openFeeEditor(b)}
                  >
                    <Pencil size={15} />
                    <span>Configure AC & Non-AC Yearly Fees</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Yearly Fee Summary Table */}
      <section className="card">
        <div className="card__header">
          <div>
            <h2 className="card__title">Hostel Yearly Fee Structure Summary</h2>
            <p className="card__subtitle">
              All amounts below represent annual (yearly) hostel fees stored in PostgreSQL.
            </p>
          </div>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Building</th>
                <th>Capacity / Room</th>
                <th>Bathroom Facility</th>
                <th>AC Support</th>
                <th>Base Yearly Fee</th>
                <th>Non-AC Yearly Fee</th>
                <th>AC Yearly Fee</th>
              </tr>
            </thead>
            <tbody>
              {buildings.map((b) => (
                <tr key={b.id}>
                  <td className="font-medium">{b.name}</td>
                  <td>{b.default_capacity} students</td>
                  <td>{formatBathroomLabel(b)}</td>
                  <td>{b.supports_ac ? 'AC & Non-AC' : 'No AC Option'}</td>
                  <td className="font-medium">{formatINR(b.base_yearly_fee)} / year</td>
                  <td>
                    {formatINR(b.non_ac_yearly_fee ?? b.base_yearly_fee)} / year
                  </td>
                  <td>
                    {!b.supports_ac ? (
                      <span className="text-muted">N/A (No AC)</span>
                    ) : b.ac_yearly_fee !== null && b.ac_yearly_fee !== undefined ? (
                      <strong>{formatINR(b.ac_yearly_fee)} / year</strong>
                    ) : (
                      <span className="text-amber">
                        {formatINR(b.base_yearly_fee)} / year (Base until configured)
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {editingBuilding && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal modal--sm">
            <div className="modal__header">
              <div>
                <h2 className="modal__title">
                  {editingBuilding.name} — Yearly Fees
                </h2>
                <p className="modal__subtitle">
                  Base Yearly Fee: {formatINR(editingBuilding.base_yearly_fee)} / year
                </p>
              </div>
              <button
                type="button"
                className="modal__close"
                onClick={() => setEditingBuilding(null)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveFees} className="modal__body">
              <div className="page-stack">
                <div className="form-field">
                  <label className="form-label">
                    Non-AC Yearly Fee (₹ / year)
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    value={nonAcFee}
                    onChange={(e) => setNonAcFee(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">
                    AC Yearly Fee (₹ / year)
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    placeholder={`Leave blank to use Base Fee (${formatINR(
                      editingBuilding.base_yearly_fee
                    )})`}
                    value={acFee}
                    onChange={(e) => setAcFee(e.target.value)}
                  />
                  <span className="field-hint">
                    Leave blank until the exact AC yearly fee is finalized; the base yearly fee will be used without assuming a price difference.
                  </span>
                </div>
              </div>

              <div className="modal__footer">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => setEditingBuilding(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={saving}
                >
                  <Save size={16} />
                  <span>{saving ? 'Saving...' : 'Save Yearly Fees'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
