import { Bell, ClipboardList, Inbox, LayoutDashboard } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useSession } from '../context/Session';
import '../workspace.css';

const links = [
  ['/dashboard', 'Overview', LayoutDashboard],
  ['/my-reports', 'My reports', ClipboardList],
  ['/claims', 'Claim requests', Inbox],
  ['/notifications', 'Notifications', Bell]
];

export default function StudentLayout() {
  const { user, unread } = useSession();
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(name => name[0]).join('').toUpperCase();

  return <div className="workspace-surface">
    <div className="wrap page workspace student-layout">
      <aside className="workspace-rail">
        <div className="workspace-profile">
          <span className="workspace-avatar" aria-hidden="true">{initials}</span>
          <div><strong>{user.name}</strong><span>Student workspace</span></div>
        </div>
        <nav className="workspace-nav" aria-label="Student workspace">
          {links.map(([to, title, Icon]) => <NavLink end key={to} to={to}>
            <Icon size={18} aria-hidden="true" /><span>{title}</span>
            {to === '/notifications' && unread > 0 && <>
              <span className="workspace-unread" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
              <span className="sr-only">{unread} unread</span>
            </>}
          </NavLink>)}
        </nav>
      </aside>
      <div className="workspace-content"><Outlet /></div>
    </div>
  </div>;
}
