import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import SiteLayout from './layouts/SiteLayout';
import StudentLayout from './layouts/StudentLayout';
import { FeedbackProvider } from './context/Feedback';
import { Protected, SessionProvider, useSession } from './context/Session';
import Home from './pages/Home';
import Browse from './pages/Browse';
import Auth from './pages/Auth';
import Details from './pages/Details';
import Report from './pages/Report';
import Admin from './pages/Admin';
import { Claims, Dashboard, MyReports, Notifications } from './pages/Student';
import { About, NotFound } from './pages/Other';
import './styles.css';

function RouteEffects() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    const titles = {
      '/items': 'Browse Items', '/lost': 'Lost Items', '/found': 'Found Items',
      '/login': 'Sign In', '/register': 'Register', '/report': 'Report an Item',
      '/dashboard': 'Student Dashboard', '/my-reports': 'My Reports',
      '/claims': 'Claim Requests', '/notifications': 'Notifications',
      '/admin': 'Admin Dashboard', '/about': 'About Us'
    };
    const title = titles[pathname] || (pathname.startsWith('/items/') ? 'Item Details' : pathname.startsWith('/my-reports/') ? 'Edit Report' : 'College Lost & Found');
    document.title = title + ' | CampusFind';
  }, [pathname]);

  return null;
}

function NotificationRoute() {
  const { user } = useSession();
  return user.role === 'student' ? <StudentLayout /> : <Notifications standalone />;
}

function App() {
  return <BrowserRouter>
    <FeedbackProvider>
      <SessionProvider>
        <RouteEffects />
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<Home />} />
            <Route path="items" element={<Browse />} />
            <Route path="lost" element={<Browse fixedType="lost" />} />
            <Route path="found" element={<Browse fixedType="found" />} />
            <Route path="items/:id" element={<Details />} />
            <Route path="login" element={<Auth key="login" />} />
            <Route path="register" element={<Auth key="register" register />} />
            <Route path="about" element={<About />} />
            <Route element={<Protected />}>
              <Route path="notifications" element={<NotificationRoute />}><Route index element={<Notifications />} /></Route>
            </Route>
            <Route element={<Protected role="student" />}>
              <Route path="report" element={<Report />} />
              <Route path="my-reports/:id/edit" element={<Report />} />
              <Route element={<StudentLayout />}>
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="my-reports" element={<MyReports />} />
                <Route path="claims" element={<Claims />} />
              </Route>
            </Route>
            <Route element={<Protected role="admin" />}><Route path="admin" element={<Admin />} /></Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </SessionProvider>
    </FeedbackProvider>
  </BrowserRouter>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
