import React from 'react';
import {
  Search,
  X,
  Pencil,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatINR, formatStudentId } from '../utils/validation';

export default function StudentRecordsView({
  students,
  searchQuery,
  onSearchChange,
  loading,
  onEditStudent,
  onDeleteStudent,
  onNavigateRegister,
}) {
  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Hostel Student Records</h1>
          <p className="page-subtitle">
            Search, update, or remove registered hostel students stored in PostgreSQL.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={onNavigateRegister}
        >
          <UserPlus size={17} />
          <span>Add Student</span>
        </button>
      </div>

      <section className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={17} className="search-box__icon" />
            <input
              type="text"
              className="search-box__input"
              placeholder="Search by Student Name or Register Number..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search students by name or register number"
            />
            {searchQuery && (
              <button
                type="button"
                className="search-box__clear"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <div className="toolbar__meta">
            Showing <strong>{students.length}</strong>{' '}
            {students.length === 1 ? 'record' : 'records'}
          </div>
        </div>

        {loading ? (
          <div className="loading-state">Loading student records...</div>
        ) : students.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon">
              <Users size={28} />
            </div>
            <h3>
              {searchQuery
                ? 'No matching student records found'
                : 'No students registered yet'}
            </h3>
            <p>
              {searchQuery
                ? `No student matched "${searchQuery}". Try another name or register number.`
                : 'Fill out the registration form to add a student to the hostel database.'}
            </p>
            {searchQuery ? (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => onSearchChange('')}
              >
                Clear Search
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={onNavigateRegister}
              >
                <UserPlus size={16} />
                <span>Register Student</span>
              </button>
            )}
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Student Name</th>
                  <th>Register Number</th>
                  <th>Department</th>
                  <th>Year</th>
                  <th>Gender</th>
                  <th>Phone Number</th>
                  <th>Hostel Block</th>
                  <th>Room Number</th>
                  <th>Room Type</th>
                  <th>Yearly Fee</th>
                  <th>Joining Date</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <span className="id-pill">{formatStudentId(student.id)}</span>
                    </td>
                    <td className="font-medium">{student.student_name}</td>
                    <td>
                      <code className="code-tag">{student.register_number}</code>
                    </td>
                    <td>{student.department}</td>
                    <td>{student.academic_year}</td>
                    <td>{student.gender}</td>
                    <td>{student.phone_number}</td>
                    <td>
                      {student.hostel_block ? (
                        <div>
                          <div>{student.hostel_block}</div>
                          {student.floor_name && (
                            <span className="text-muted">{student.floor_name}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted">Unassigned</span>
                      )}
                    </td>
                    <td>
                      {student.room_number ? (
                        <div>
                          <span>{student.room_number}</span>{' '}
                          {student.supports_ac && (
                            <span
                              className={`ac-tag ${
                                student.ac_type === 'AC' ? 'ac-tag--ac' : ''
                              }`}
                            >
                              {student.ac_type}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="status-badge status-badge--partial">
                          Vacated
                        </span>
                      )}
                    </td>
                    <td>
                      {student.room_type ? (
                        <span
                          className={`type-badge type-badge--${student.room_type
                            .toLowerCase()
                            .replace(/[^a-z0-9]/g, '')}`}
                        >
                          {student.room_type}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      {student.yearly_fee !== null && student.yearly_fee !== undefined
                        ? `${formatINR(student.yearly_fee)}/yr`
                        : student.room_id
                        ? 'Base'
                        : '—'}
                    </td>
                    <td>{student.joining_date}</td>
                    <td className="text-right">
                      <div className="action-group">
                        <button
                          type="button"
                          className="btn-icon btn-icon--edit"
                          onClick={() => onEditStudent(student)}
                          title="Edit student"
                          aria-label={`Edit ${student.student_name}`}
                        >
                          <Pencil size={15} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn-icon btn-icon--delete"
                          onClick={() => onDeleteStudent(student)}
                          title="Delete student"
                          aria-label={`Delete ${student.student_name}`}
                        >
                          <Trash2 size={15} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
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
