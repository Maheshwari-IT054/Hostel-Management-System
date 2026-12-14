import React, { useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, RotateCcw, Send } from 'lucide-react';
import {
  ACADEMIC_YEARS,
  COMMON_DEPARTMENTS,
  FLOOR_OPTIONS,
  GENDERS,
  HOSTEL_BLOCKS,
  ROOM_TYPES,
  formatBathroomLabel,
  formatINR,
  formatStudentId,
  getTodayDateString,
  sanitizePhoneInput,
  validateStudentForm,
} from '../utils/validation';

function buildInitialState() {
  return {
    student_name: '',
    register_number: '',
    department: '',
    academic_year: '',
    gender: '',
    phone_number: '',
    hostel_block: '',
    floor_number: '',
    room_number: '',
    room_type: '',
    room_id: '',
    joining_date: getTodayDateString(),
  };
}

export default function StudentForm({
  rooms,
  nextStudentId,
  onSubmitStudent,
  onViewRecords,
}) {
  const [formData, setFormData] = useState(buildInitialState);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const blocks = useMemo(() => {
    const fromRooms = new Set(rooms.map((r) => r.hostel_block));
    return HOSTEL_BLOCKS.filter((b) => fromRooms.size === 0 || fromRooms.has(b));
  }, [rooms]);

  // Filter rooms based on selected building/block, floor, and optional room type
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

  const selectedRoomObj = useMemo(() => {
    if (formData.room_id) {
      return rooms.find((r) => r.id === Number(formData.room_id)) || null;
    }
    if (!formData.hostel_block || !formData.room_number) return null;
    return (
      rooms.find(
        (r) =>
          r.hostel_block === formData.hostel_block &&
          r.room_number === formData.room_number
      ) || null
    );
  }, [rooms, formData.room_id, formData.hostel_block, formData.room_number]);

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
    setSuccessMessage('');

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

  function handleReset() {
    setFormData(buildInitialState());
    setFieldErrors({});
    setServerError('');
    setSuccessMessage('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');
    setSuccessMessage('');

    const errors = validateStudentForm(formData, rooms);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setServerError('Please fix the highlighted fields before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        room_id: formData.room_id ? Number(formData.room_id) : undefined,
      };
      const result = await onSubmitStudent(payload);
      const saved = result?.data;
      setFormData(buildInitialState());
      setFieldErrors({});
      setSuccessMessage(
        `Student "${saved?.student_name || formData.student_name}" (${formatStudentId(
          saved?.id
        )}) registered and saved to PostgreSQL.`
      );
    } catch (err) {
      setServerError(err.message || 'Failed to register student.');
      if (err.errors && Object.keys(err.errors).length > 0) {
        setFieldErrors(err.errors);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Student Registration</h1>
          <p className="page-subtitle">
            Assign a student to an available hostel room and save directly to PostgreSQL.
          </p>
        </div>
      </div>

      {successMessage && (
        <div className="alert alert--success" role="status">
          <CheckCircle2 size={18} />
          <div className="alert__content">
            <span>{successMessage}</span>
            <button
              type="button"
              className="alert__link"
              onClick={onViewRecords}
            >
              View Student Records →
            </button>
          </div>
        </div>
      )}

      {serverError && (
        <div className="alert alert--error" role="alert">
          <AlertCircle size={18} />
          <span>{serverError}</span>
        </div>
      )}

      <form className="card form-card" onSubmit={handleSubmit} noValidate>
        <div className="card__header">
          <div>
            <h2 className="card__title">Hostel Admission Details</h2>
            <p className="card__subtitle">
              All fields marked with <span className="required">*</span> are mandatory.
            </p>
          </div>
          <span className="id-pill id-pill--lg">
            Next ID: {formatStudentId(nextStudentId)}
          </span>
        </div>

        <div className="form-grid">
          {/* 1. Student ID (Auto-generated) */}
          <div className="form-field">
            <label htmlFor="student_id_preview" className="form-label">
              Student ID
            </label>
            <input
              id="student_id_preview"
              type="text"
              className="form-input form-input--readonly"
              value={`${formatStudentId(nextStudentId)} (Auto-generated)`}
              readOnly
              aria-readonly="true"
            />
          </div>

          {/* 2. Student Name */}
          <div className="form-field">
            <label htmlFor="student_name" className="form-label">
              Student Name <span className="required">*</span>
            </label>
            <input
              id="student_name"
              name="student_name"
              type="text"
              className={`form-input ${fieldErrors.student_name ? 'form-input--error' : ''}`}
              placeholder="e.g., Arjun Kumar"
              value={formData.student_name}
              onChange={handleChange}
            />
            {fieldErrors.student_name && (
              <span className="field-error">{fieldErrors.student_name}</span>
            )}
          </div>

          {/* 3. Register Number */}
          <div className="form-field">
            <label htmlFor="register_number" className="form-label">
              Register Number <span className="required">*</span>
            </label>
            <input
              id="register_number"
              name="register_number"
              type="text"
              className={`form-input ${fieldErrors.register_number ? 'form-input--error' : ''}`}
              placeholder="e.g., 21CS1045"
              value={formData.register_number}
              onChange={handleChange}
            />
            {fieldErrors.register_number && (
              <span className="field-error">{fieldErrors.register_number}</span>
            )}
          </div>

          {/* 4. Department */}
          <div className="form-field">
            <label htmlFor="department" className="form-label">
              Department <span className="required">*</span>
            </label>
            <input
              id="department"
              name="department"
              type="text"
              list="department-options"
              className={`form-input ${fieldErrors.department ? 'form-input--error' : ''}`}
              placeholder="Select or type department"
              value={formData.department}
              onChange={handleChange}
            />
            <datalist id="department-options">
              {COMMON_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept} />
              ))}
            </datalist>
            {fieldErrors.department && (
              <span className="field-error">{fieldErrors.department}</span>
            )}
          </div>

          {/* 5. Academic Year */}
          <div className="form-field">
            <label htmlFor="academic_year" className="form-label">
              Academic Year <span className="required">*</span>
            </label>
            <select
              id="academic_year"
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

          {/* 6. Gender */}
          <div className="form-field">
            <label htmlFor="gender" className="form-label">
              Gender <span className="required">*</span>
            </label>
            <select
              id="gender"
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

          {/* 7. Phone Number */}
          <div className="form-field">
            <label htmlFor="phone_number" className="form-label">
              Phone Number <span className="required">*</span>
            </label>
            <input
              id="phone_number"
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

          {/* 8. Hostel Block */}
          <div className="form-field">
            <label htmlFor="hostel_block" className="form-label">
              Hostel Block <span className="required">*</span>
            </label>
            <select
              id="hostel_block"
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

          {/* Optional Floor Filter for easy selection across 320 rooms */}
          <div className="form-field">
            <label htmlFor="floor_number" className="form-label">
              Floor (Filter)
            </label>
            <select
              id="floor_number"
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

          {/* 9. Room Type */}
          <div className="form-field">
            <label htmlFor="room_type" className="form-label">
              Room Type <span className="required">*</span>
            </label>
            <select
              id="room_type"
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

          {/* 10. Room Number */}
          <div className="form-field">
            <label htmlFor="room_number" className="form-label">
              Room Number <span className="required">*</span>
            </label>
            <select
              id="room_number"
              name="room_number"
              className={`form-input ${fieldErrors.room_number ? 'form-input--error' : ''}`}
              value={formData.room_number}
              onChange={handleChange}
            >
              <option value="">
                {filteredRooms.length === 0
                  ? 'No matching rooms available'
                  : 'Select Room Number'}
              </option>
              {filteredRooms.map((room) => {
                const isFull = room.available_beds <= 0;
                const feeText =
                  room.effective_yearly_fee !== null &&
                  room.effective_yearly_fee !== undefined
                    ? `${formatINR(room.effective_yearly_fee)}/yr`
                    : room.is_legacy
                    ? 'Legacy'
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
                    {isFull
                      ? 'Full'
                      : `${room.available_beds}/${room.capacity} beds free`}
                    {feeText ? ` · ${feeText}` : ''}
                  </option>
                );
              })}
            </select>
            {selectedRoomObj && (
              <span className="field-hint">
                {selectedRoomObj.floor_name ? `${selectedRoomObj.floor_name} · ` : ''}
                {selectedRoomObj.supports_ac
                  ? `${selectedRoomObj.ac_type} · `
                  : 'No AC · '}
                {formatBathroomLabel(selectedRoomObj)} · Capacity{' '}
                {selectedRoomObj.capacity} ({selectedRoomObj.available_beds} vacant)
                {!selectedRoomObj.is_legacy &&
                  ` · Yearly Fee: ${formatINR(
                    selectedRoomObj.effective_yearly_fee
                  )}/yr${
                    selectedRoomObj.using_base_for_ac
                      ? ' (Base fee until AC fee set)'
                      : ''
                  }`}
              </span>
            )}
            {fieldErrors.room_number && (
              <span className="field-error">{fieldErrors.room_number}</span>
            )}
          </div>

          {/* 11. Joining Date */}
          <div className="form-field">
            <label htmlFor="joining_date" className="form-label">
              Joining Date <span className="required">*</span>
            </label>
            <input
              id="joining_date"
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

        <div className="form-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={handleReset}
            disabled={submitting}
          >
            <RotateCcw size={16} />
            <span>Reset</span>
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={submitting}
          >
            <Send size={16} />
            <span>{submitting ? 'Saving...' : 'Submit'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
