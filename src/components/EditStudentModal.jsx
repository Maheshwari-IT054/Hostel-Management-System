import React, { useMemo, useState } from 'react';
import { X, AlertCircle, Save } from 'lucide-react';
import {
  ACADEMIC_YEARS,
  COMMON_DEPARTMENTS,
  FLOOR_OPTIONS,
  GENDERS,
  HOSTEL_BLOCKS,
  ROOM_TYPES,
  formatINR,
  formatStudentId,
  sanitizePhoneInput,
  validateStudentForm,
} from '../utils/validation';

export default function EditStudentModal({
  student,
  rooms,
  onClose,
  onSave,
}) {
  const [formData, setFormData] = useState({
    student_name: student.student_name || '',
    register_number: student.register_number || '',
    department: student.department || '',
    academic_year: student.academic_year || '',
    gender: student.gender || '',
    phone_number: sanitizePhoneInput(student.phone_number || ''),
    hostel_block: student.hostel_block || '',
    floor_number:
      student.floor_number !== null && student.floor_number !== undefined
        ? String(student.floor_number)
        : '',
    room_number: student.room_number || '',
    room_type: student.room_type || '',
    room_id: student.room_id ? String(student.room_id) : '',
    joining_date: student.joining_date || '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  const blocks = useMemo(() => {
    const fromRooms = new Set(rooms.map((r) => r.hostel_block));
    return HOSTEL_BLOCKS.filter((b) => fromRooms.size === 0 || fromRooms.has(b));
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    return rooms.filter((room) => {
      if (formData.hostel_block && room.hostel_block !== formData.hostel_block) {
        return false;
      }
      if (
        formData.floor_number !== '' &&
        Number(room.floor_number) !== Number(formData.floor_number)
      ) {
        return false;
      }
      if (formData.room_type && room.room_type !== formData.room_type) {
        return false;
      }
      return true;
    });
  }, [rooms, formData.hostel_block, formData.floor_number, formData.room_type]);

  function clearFieldError(name) {
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setServerError('');

    if (name === 'hostel_block') {
      const roomsInBlock = rooms.filter((r) => r.hostel_block === value);
      const uniqueTypes = [...new Set(roomsInBlock.map((r) => r.room_type))];
      setFormData((prev) => ({
        ...prev,
        hostel_block: value,
        floor_number: '',
        room_number: '',
        room_id: '',
        room_type: uniqueTypes.length === 1 ? uniqueTypes[0] : '',
      }));
      clearFieldError('hostel_block');
      clearFieldError('room_number');
      clearFieldError('room_type');
      return;
    }

    if (name === 'floor_number') {
      setFormData((prev) => ({
        ...prev,
        floor_number: value,
        room_number: '',
        room_id: '',
      }));
      clearFieldError('room_number');
      return;
    }

    if (name === 'room_type') {
      setFormData((prev) => {
        const currentRoom = rooms.find(
          (r) =>
            r.hostel_block === prev.hostel_block &&
            r.room_number === prev.room_number
        );
        const keepRoom =
          currentRoom && (!value || currentRoom.room_type === value);
        return {
          ...prev,
          room_type: value,
          room_number: keepRoom ? prev.room_number : '',
          room_id: keepRoom ? prev.room_id : '',
        };
      });
      clearFieldError('room_type');
      clearFieldError('room_number');
      return;
    }

    if (name === 'room_number') {
      const matched = rooms.find(
        (r) =>
          (!formData.hostel_block || r.hostel_block === formData.hostel_block) &&
          r.room_number === value
      );
      setFormData((prev) => ({
        ...prev,
        room_number: value,
        room_id: matched ? String(matched.id) : '',
        hostel_block: matched ? matched.hostel_block : prev.hostel_block,
        floor_number:
          matched && matched.floor_number !== null && matched.floor_number !== undefined
            ? String(matched.floor_number)
            : prev.floor_number,
        room_type: matched ? matched.room_type : prev.room_type,
      }));
      clearFieldError('room_number');
      clearFieldError('hostel_block');
      clearFieldError('room_type');
      return;
    }

    if (name === 'phone_number') {
      const digitsOnly = sanitizePhoneInput(value);
      setFormData((prev) => ({ ...prev, phone_number: digitsOnly }));
      clearFieldError('phone_number');
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
    clearFieldError(name);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    const errors = validateStudentForm(formData, rooms, student.room_id);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setServerError('Please fix the highlighted fields before saving.');
      return;
    }

    setSaving(true);
    try {
      await onSave(student.id, {
        ...formData,
        room_id: formData.room_id ? Number(formData.room_id) : undefined,
      });
    } catch (err) {
      setServerError(err.message || 'Failed to update student record.');
      if (err.errors && Object.keys(err.errors).length > 0) {
        setFieldErrors(err.errors);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
      <div className="modal modal--lg">
        <div className="modal__header">
          <div>
            <h2 id="edit-modal-title" className="modal__title">
              Edit Student Record
            </h2>
            <p className="modal__subtitle">
              Student ID: <strong>{formatStudentId(student.id)}</strong>
            </p>
          </div>
          <button
            type="button"
            className="modal__close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal__body" noValidate>
          {serverError && (
            <div className="alert alert--error" role="alert">
              <AlertCircle size={18} />
              <span>{serverError}</span>
            </div>
          )}

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="edit_student_name" className="form-label">
                Student Name <span className="required">*</span>
              </label>
              <input
                id="edit_student_name"
                name="student_name"
                type="text"
                className={`form-input ${fieldErrors.student_name ? 'form-input--error' : ''}`}
                value={formData.student_name}
                onChange={handleChange}
              />
              {fieldErrors.student_name && (
                <span className="field-error">{fieldErrors.student_name}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit_register_number" className="form-label">
                Register Number <span className="required">*</span>
              </label>
              <input
                id="edit_register_number"
                name="register_number"
                type="text"
                className={`form-input ${fieldErrors.register_number ? 'form-input--error' : ''}`}
                value={formData.register_number}
                onChange={handleChange}
              />
              {fieldErrors.register_number && (
                <span className="field-error">{fieldErrors.register_number}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit_department" className="form-label">
                Department <span className="required">*</span>
              </label>
              <input
                id="edit_department"
                name="department"
                type="text"
                list="edit-department-options"
                className={`form-input ${fieldErrors.department ? 'form-input--error' : ''}`}
                value={formData.department}
                onChange={handleChange}
              />
              <datalist id="edit-department-options">
                {COMMON_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept} />
                ))}
              </datalist>
              {fieldErrors.department && (
                <span className="field-error">{fieldErrors.department}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit_academic_year" className="form-label">
                Academic Year <span className="required">*</span>
              </label>
              <select
                id="edit_academic_year"
                name="academic_year"
                className={`form-input ${fieldErrors.academic_year ? 'form-input--error' : ''}`}
                value={formData.academic_year}
                onChange={handleChange}
              >
                <option value="">Select Academic Year</option>
                {ACADEMIC_YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              {fieldErrors.academic_year && (
                <span className="field-error">{fieldErrors.academic_year}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit_gender" className="form-label">
                Gender <span className="required">*</span>
              </label>
              <select
                id="edit_gender"
                name="gender"
                className={`form-input ${fieldErrors.gender ? 'form-input--error' : ''}`}
                value={formData.gender}
                onChange={handleChange}
              >
                <option value="">Select Gender</option>
                {GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              {fieldErrors.gender && (
                <span className="field-error">{fieldErrors.gender}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit_phone_number" className="form-label">
                Phone Number <span className="required">*</span>
              </label>
              <input
                id="edit_phone_number"
                name="phone_number"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                pattern="[0-9]{10}"
                className={`form-input ${fieldErrors.phone_number ? 'form-input--error' : ''}`}
                placeholder="Enter 10-digit phone number"
                value={formData.phone_number}
                onChange={handleChange}
              />
              {fieldErrors.phone_number && (
                <span className="field-error">{fieldErrors.phone_number}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit_hostel_block" className="form-label">
                Hostel Block <span className="required">*</span>
              </label>
              <select
                id="edit_hostel_block"
                name="hostel_block"
                className={`form-input ${fieldErrors.hostel_block ? 'form-input--error' : ''}`}
                value={formData.hostel_block}
                onChange={handleChange}
              >
                <option value="">Select Hostel Block</option>
                {blocks.map((block) => (
                  <option key={block} value={block}>
                    {block}
                  </option>
                ))}
              </select>
              {fieldErrors.hostel_block && (
                <span className="field-error">{fieldErrors.hostel_block}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit_floor_number" className="form-label">
                Floor (Filter)
              </label>
              <select
                id="edit_floor_number"
                name="floor_number"
                className="form-input"
                value={formData.floor_number}
                onChange={handleChange}
              >
                <option value="">All Floors</option>
                {FLOOR_OPTIONS.map((fl) => (
                  <option key={fl.number} value={fl.number}>
                    {fl.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="edit_room_type" className="form-label">
                Room Type <span className="required">*</span>
              </label>
              <select
                id="edit_room_type"
                name="room_type"
                className={`form-input ${fieldErrors.room_type ? 'form-input--error' : ''}`}
                value={formData.room_type}
                onChange={handleChange}
              >
                <option value="">Select Room Type</option>
                {ROOM_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              {fieldErrors.room_type && (
                <span className="field-error">{fieldErrors.room_type}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit_room_number" className="form-label">
                Room Number <span className="required">*</span>
              </label>
              <select
                id="edit_room_number"
                name="room_number"
                className={`form-input ${fieldErrors.room_number ? 'form-input--error' : ''}`}
                value={formData.room_number}
                onChange={handleChange}
              >
                <option value="">Select Room Number</option>
                {filteredRooms.map((room) => {
                  const isCurrentRoom = room.id === student.room_id;
                  const isFull = !isCurrentRoom && room.available_beds <= 0;
                  const feeText =
                    room.effective_yearly_fee !== null &&
                    room.effective_yearly_fee !== undefined
                      ? `${formatINR(room.effective_yearly_fee)}/yr`
                      : '';
                  const acPart = room.supports_ac ? ` · ${room.ac_type}` : '';
                  return (
                    <option
                      key={room.id}
                      value={room.room_number}
                      disabled={isFull}
                    >
                      {formData.hostel_block ? '' : `${room.hostel_block} · `}
                      {room.floor_name ? `${room.floor_name} · ` : ''}
                      Room {room.room_number} ({room.room_type}
                      {acPart}) —{' '}
                      {isCurrentRoom
                        ? 'Current Room'
                        : isFull
                        ? 'Full'
                        : `${room.available_beds}/${room.capacity} free`}
                      {feeText ? ` · ${feeText}` : ''}
                    </option>
                  );
                })}
              </select>
              {fieldErrors.room_number && (
                <span className="field-error">{fieldErrors.room_number}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="edit_joining_date" className="form-label">
                Joining Date <span className="required">*</span>
              </label>
              <input
                id="edit_joining_date"
                name="joining_date"
                type="date"
                className={`form-input ${fieldErrors.joining_date ? 'form-input--error' : ''}`}
                value={formData.joining_date}
                onChange={handleChange}
              />
              {fieldErrors.joining_date && (
                <span className="field-error">{fieldErrors.joining_date}</span>
              )}
            </div>
          </div>

          <div className="modal__footer">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={saving}
            >
              <Save size={16} />
              <span>{saving ? 'Updating...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
