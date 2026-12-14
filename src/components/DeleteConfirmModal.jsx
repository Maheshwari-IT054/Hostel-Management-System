import React, { useState } from 'react';
import { AlertTriangle, X, Trash2 } from 'lucide-react';
import { formatStudentId } from '../utils/validation';

export default function DeleteConfirmModal({ student, onCancel, onConfirm }) {
  const [deleting, setDeleting] = useState(false);

  async function handleConfirm() {
    setDeleting(true);
    try {
      await onConfirm(student.id);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
      <div className="modal modal--sm">
        <div className="modal__header">
          <div className="modal__title-row">
            <div className="danger-icon">
              <AlertTriangle size={20} />
            </div>
            <h2 id="delete-modal-title" className="modal__title">
              Delete Student Record
            </h2>
          </div>
          <button
            type="button"
            className="modal__close"
            onClick={onCancel}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal__body">
          <p className="confirm-text">
            Are you sure you want to permanently remove{' '}
            <strong>{student.student_name}</strong> ({formatStudentId(student.id)},{' '}
            Register No. <code>{student.register_number}</code>) from{' '}
            <strong>
              {student.hostel_block} · Room {student.room_number}
            </strong>
            ?
          </p>
          <p className="confirm-subtext">
            This deletes the record from PostgreSQL and frees up 1 bed in that room.
          </p>
        </div>

        <div className="modal__footer">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onCancel}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={handleConfirm}
            disabled={deleting}
          >
            <Trash2 size={16} />
            <span>{deleting ? 'Deleting...' : 'Delete Record'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
