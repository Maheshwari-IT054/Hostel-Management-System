import React from 'react';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  BedDouble,
  Building2,
  Layers,
  IndianRupee,
  ArrowLeftRight,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'register', label: 'Student Registration', icon: UserPlus },
  { id: 'records', label: 'Student Records', icon: Users },
  { id: 'rooms', label: 'Room Management', icon: BedDouble },
  { id: 'fees', label: 'Fees Management', icon: IndianRupee },
  { id: 'buildings', label: 'Buildings & Floors', icon: Layers },
  { id: 'allocations', label: 'Room Allocations', icon: ArrowLeftRight },
];

export default function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  totalStudents,
  totalRooms,
  dbStatus,
}) {
  const isConnected = dbStatus?.connected === true;
  const isChecking = dbStatus?.checking === true;
  const dotClass = isChecking
    ? 'status-dot status-dot--checking'
    : isConnected
    ? 'status-dot'
    : 'status-dot status-dot--error';
  const statusLabel = isChecking
    ? 'Checking PostgreSQL...'
    : isConnected
    ? 'PostgreSQL Connected'
    : 'PostgreSQL Disconnected';
  const dbSub = dbStatus?.database || 'hostel_management';

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar__brand">
          <div className="sidebar__logo">
            <Building2 size={22} />
          </div>
          <div className="sidebar__brand-text">
            <span className="sidebar__title">HostelHub</span>
            <span className="sidebar__subtitle">Room Records System</span>
          </div>
          <button
            type="button"
            className="sidebar__close-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar__nav" aria-label="Main navigation">
          <div className="sidebar__section-label">Menu</div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const badge =
              item.id === 'records' && typeof totalStudents === 'number'
                ? totalStudents
                : item.id === 'rooms' && typeof totalRooms === 'number'
                ? totalRooms
                : null;

            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile();
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {badge !== null && (
                  <span className="sidebar__badge">{badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__db-status">
            <span className={dotClass} />
            <div>
              <div className="sidebar__db-title">{statusLabel}</div>
              <div className="sidebar__db-sub">{dbSub}</div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
