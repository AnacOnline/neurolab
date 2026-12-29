import { ShieldCheck, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { NAV_GROUPS } from './navigation';
import { BrandMark } from './BrandMark';

export interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <aside className={`sidebar${open ? ' is-open' : ''}`} aria-label="Main navigation">
      <div className="sidebar__brand">
        <BrandMark size={40} />
        <div className="sidebar__brand-text">
          <span className="sidebar__name">NeuroLab</span>
          <span className="sidebar__tagline">AI Vision</span>
        </div>
        <button type="button" className="icon-btn sidebar__close" aria-label="Close navigation" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <nav className="sidebar__nav">
        {NAV_GROUPS.map((group) => (
          <div className="sidebar__group" key={group.label}>
            <p className="sidebar__group-label">{group.label}</p>
            <ul className="sidebar__list">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.path === '/'}
                      title={item.description}
                      className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}
                      onClick={onClose}
                    >
                      <span className="nav-item__icon">
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <span className="nav-item__label">{item.label}</span>
                      <span className="nav-item__marker" aria-hidden="true" />
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="sidebar__footer">
        <div className="sidebar__privacy">
          <span className="sidebar__privacy-icon" aria-hidden="true">
            <ShieldCheck size={17} />
          </span>
          <div>
            <p className="sidebar__privacy-title">100% on-device</p>
            <p className="sidebar__privacy-text">Frames never leave this browser.</p>
          </div>
        </div>
        <p className="sidebar__version">NeuroLab AI Vision · preview</p>
      </div>
    </aside>
  );
}
