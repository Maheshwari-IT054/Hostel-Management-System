import React, { useCallback, useEffect, useState } from 'react';
import { Menu, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from './api/client';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import StudentForm from './components/StudentForm';
import StudentRecordsView from './components/StudentRecordsView';
import BuildingsView from './components/BuildingsView';
import RoomsView from './components/RoomsView';
import FeesManagementView from './components/FeesManagementView';
import AllocationsView from './components/AllocationsView';
import EditStudentModal from './components/EditStudentModal';
import DeleteConfirmModal from './components/DeleteConfirmModal';

const PAGE_TITLES = {
  dashboard: 'Dashboard',
  register: 'Student Registration',
  records: 'Student Records',
  rooms: 'Room Management',
  fees: 'Fees Management',
  buildings: 'Buildings & Floors',
  allocations: 'Room Allocations',
};

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboardStats, setDashboardStats] = useState(null);
  const [buildings, setBuildings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [students, setStudents] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [dbStatus, setDbStatus] = useState({
    checking: true,
    connected: false,
    database: 'hostel_management',
  });
  const [globalError, setGlobalError] = useState('');
  const [toast, setToast] = useState(null);

  const [editingStudent, setEditingStudent] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadCoreData = useCallback(async () => {
    setLoadingDashboard(true);
    setGlobalError('');
    setDbStatus((prev) => ({ ...prev, checking: true }));
    try {
      const healthRes = await api.getHealth();
      setDbStatus({
        checking: false,
        connected: healthRes.postgresql === 'connected',
        database: healthRes.database || 'hostel_management',
      });

      const [dashRes, buildingsRes, roomsRes, allocRes] = await Promise.all([
        api.getDashboard(),
        api.getBuildings(),
        api.getRooms(),
        api.getAllocations('Active'),
      ]);
      setDashboardStats(dashRes.data);
      setBuildings(buildingsRes.data || []);
      setRooms(roomsRes.data || []);
      setAllocations(allocRes.data || []);
    } catch (err) {
      setDbStatus({
        checking: false,
        connected: false,
        database: 'hostel_management',
      });
      setGlobalError(
        err.message ||
          'Unable to connect to the backend server at http://localhost:5000.'
      );
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  const loadStudents = useCallback(async (query = '') => {
    setLoadingStudents(true);
    try {
      const res = await api.getStudents(query);
      setStudents(res.data || []);
    } catch (err) {
      setGlobalError(
        err.message || 'Unable to load student records from the backend.'
      );
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStudents(searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, loadStudents]);

  async function refreshAll() {
    await Promise.all([loadCoreData(), loadStudents(searchQuery)]);
  }

  async function handleCreateStudent(formData) {
    const result = await api.createStudent(formData);
    await refreshAll();
    showToast('Student registered and saved to PostgreSQL.');
    return result;
  }

  async function handleUpdateStudent(id, formData) {
    await api.updateStudent(id, formData);
    setEditingStudent(null);
    await refreshAll();
    showToast('Student record updated in PostgreSQL.');
  }

  async function handleDeleteStudent(id) {
    await api.deleteStudent(id);
    setDeletingStudent(null);
    await refreshAll();
    showToast('Student record deleted from PostgreSQL.');
  }

  async function handleUpdateRoom(roomId, data) {
    await api.updateRoom(roomId, data);
    await refreshAll();
    showToast('Room updated in PostgreSQL.');
  }

  async function handleAllocate(data) {
    const res = await api.allocateStudent(data);
    await refreshAll();
    showToast(res.message);
    return res;
  }

  async function handleVacate(allocationId) {
    const res = await api.vacateAllocation(allocationId);
    await refreshAll();
    showToast(res.message);
    return res;
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        totalStudents={dashboardStats?.totalStudents}
        totalRooms={dashboardStats?.totalRooms}
        dbStatus={dbStatus}
      />

      <div className="app-main">
        <header className="topbar">
          <div className="topbar__left">
            <button
              type="button"
              className="topbar__menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div className="topbar__breadcrumb">
              <span className="topbar__app-name">HostelHub</span>
              <span className="topbar__sep">/</span>
              <span className="topbar__page">{PAGE_TITLES[activePage]}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={refreshAll}
            disabled={loadingDashboard || loadingStudents}
          >
            <RefreshCw
              size={15}
              className={loadingDashboard || loadingStudents ? 'spin' : ''}
            />
            <span>Refresh</span>
          </button>
        </header>

        <main className="app-content">
          {globalError && (
            <div className="alert alert--error" role="alert">
              <AlertCircle size={18} />
              <div className="alert__content">
                <span>{globalError}</span>
                <button
                  type="button"
                  className="alert__link"
                  onClick={refreshAll}
                >
                  Retry Connection
                </button>
              </div>
            </div>
          )}

          {toast && (
            <div
              className={`toast toast--${toast.type}`}
              role="status"
              aria-live="polite"
            >
              <CheckCircle2 size={18} />
              <span>{toast.message}</span>
            </div>
          )}

          {activePage === 'dashboard' && (
            <DashboardView
              stats={dashboardStats}
              loading={loadingDashboard}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'register' && (
            <StudentForm
              rooms={rooms}
              nextStudentId={dashboardStats?.nextStudentId}
              onSubmitStudent={handleCreateStudent}
              onViewRecords={() => setActivePage('records')}
            />
          )}

          {activePage === 'records' && (
            <StudentRecordsView
              students={students}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              loading={loadingStudents}
              onEditStudent={(student) => setEditingStudent(student)}
              onDeleteStudent={(student) => setDeletingStudent(student)}
              onNavigateRegister={() => setActivePage('register')}
            />
          )}

          {activePage === 'buildings' && (
            <BuildingsView
              buildings={buildings}
              onDataChanged={refreshAll}
            />
          )}

          {activePage === 'rooms' && (
            <RoomsView
              rooms={rooms}
              buildings={buildings}
              loading={loadingDashboard}
              onUpdateRoom={handleUpdateRoom}
            />
          )}

          {activePage === 'fees' && (
            <FeesManagementView
              buildings={buildings}
              onDataChanged={refreshAll}
            />
          )}

          {activePage === 'allocations' && (
            <AllocationsView
              students={students}
              rooms={rooms}
              buildings={buildings}
              allocations={allocations}
              onAllocate={handleAllocate}
              onVacate={handleVacate}
            />
          )}
        </main>
      </div>

      {editingStudent && (
        <EditStudentModal
          student={editingStudent}
          rooms={rooms}
          onClose={() => setEditingStudent(null)}
          onSave={handleUpdateStudent}
        />
      )}

      {deletingStudent && (
        <DeleteConfirmModal
          student={deletingStudent}
          onCancel={() => setDeletingStudent(null)}
          onConfirm={handleDeleteStudent}
        />
      )}
    </div>
  );
}
