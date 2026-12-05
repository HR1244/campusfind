import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { api, session } from '../services/api';
import { Loading } from '../components/ui';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(session.get()));
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const expire = () => {
      setUser(null);
      setUnread(0);
    };
    window.addEventListener('campusfind:expired', expire);
    if (session.get()) {
      api.get('/auth/me', { signal: controller.signal }).then(({ data }) => setUser(data.user)).catch(() => {}).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    }
    return () => {
      controller.abort();
      window.removeEventListener('campusfind:expired', expire);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const refresh = () => {
      api.get('/notifications', { signal: controller.signal }).then(({ data }) => setUnread(data.unread)).catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 25000);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [user]);

  function signIn({ token, user: account }) {
    session.set(token);
    setUser(account);
    setLoading(false);
  }

  async function signOut() {
    try {
      await api.post('/auth/logout');
    } finally {
      session.clear();
      setUser(null);
      setUnread(0);
    }
  }

  return <SessionContext.Provider value={{ user, loading, signIn, signOut, unread, setUnread }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}

export function Protected({ role }) {
  const { user, loading } = useSession();
  const location = useLocation();
  if (loading) return <Loading label="Checking your session" />;
  if (!user) return <Navigate to="/login" replace state={{ next: location.pathname + location.search }} />;
  if (role && user.role !== role) return <Navigate to={dashboardPath(user)} replace />;
  return <Outlet />;
}

export function dashboardPath(user) {
  return user?.role === 'admin' ? '/admin' : '/dashboard';
}
