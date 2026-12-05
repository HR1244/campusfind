import { useState } from 'react';
import { Bell, LayoutDashboard, LogOut, Menu, Plus, ScanSearch, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { dashboardPath, useSession } from '../context/Session';
import { useFeedback } from '../context/Feedback';

export function Brand() {
  return <Link to="/" className="brand"><span className="brand-icon"><ScanSearch size={22} /></span><span>Campus<span>Find</span></span></Link>;
}

function Navigation() {
  const { user, signOut, unread } = useSession();
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const location = useLocation();
  const [menu, setMenu] = useState(null);
  const open = menu === location.key;
  async function logout() {
    navigate('/', { replace: true });
    try {
      await signOut();
      toast('Signed out.');
    } catch (error) {
      if (error.response?.status === 401) toast('Signed out.');
      else toast('Signed out on this device. The server could not be reached.', 'error');
    }
  }

  return <header className="site-header">
    <div className="wrap nav-inner">
      <Brand />
      <button className="icon-button menu-toggle" type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-controls="site-navigation" aria-expanded={open} onClick={() => setMenu(open ? null : location.key)}>{open ? <X /> : <Menu />}</button>
      <div id="site-navigation" className={'nav-content ' + (open ? 'nav-open' : '')}>
        <nav className="nav-links" aria-label="Main navigation">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/items">Browse items</NavLink>
          <NavLink to="/lost">Lost</NavLink>
          <NavLink to="/found">Found</NavLink>
          <NavLink to="/about">About</NavLink>
        </nav>
        <div className="nav-actions">
          {user ? <>
            <NavLink className="nav-account nav-dashboard" to={dashboardPath(user)}><LayoutDashboard size={16} aria-hidden="true" />Dashboard</NavLink>
            <NavLink className="icon-button nav-bell" aria-label={unread ? 'Notifications, ' + unread + ' unread' : 'Notifications'} to="/notifications"><Bell size={21} />{unread > 0 && <span aria-hidden="true">{Math.min(unread, 99)}</span>}</NavLink>
            <button className="icon-button" type="button" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut size={20} /></button>
          </> : <NavLink className="nav-account" to="/login">Sign in</NavLink>}
          {user?.role !== 'admin' && <Link className="button primary nav-report" to="/report"><Plus size={18} />Report an item</Link>}
        </div>
      </div>
    </div>
  </header>;
}

function Footer() {
  return <footer className="site-footer"><div className="wrap footer-inner">
    <div><Brand /><p>College lost and found, all in one place.</p></div>
    <nav aria-label="Footer navigation"><Link to="/items">Browse items</Link><Link to="/report">Report an item</Link><Link to="/about">About us</Link></nav>
    <small>© {new Date().getFullYear()} CampusFind</small>
  </div></footer>;
}

export default function SiteLayout() {
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <Navigation />
    <main id="main" tabIndex={-1}><Outlet /></main>
    <Footer />
  </>;
}
