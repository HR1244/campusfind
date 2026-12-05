import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Search, UserRoundPlus } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Field, InlineError, Loading } from '../components/ui';
import { useFeedback } from '../context/Feedback';
import { dashboardPath, useSession } from '../context/Session';
import { api, errorMessage } from '../services/api';
import '../entry-pages.css';

export default function Auth({ register = false }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { user, loading, signIn } = useSession();
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const { state } = useLocation();
  const next = typeof state?.next === 'string' && /^\/(?!\/)/.test(state.next) ? state.next : null;

  if (loading) return <Loading label="Checking your session" />;
  if (user) return <Navigate replace to={next || dashboardPath(user)} />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const { data } = await api.post(register ? '/auth/register' : '/auth/login', values);
      signIn(data);
      toast(register ? 'Your account is ready.' : 'Welcome back, ' + data.user.name.split(' ')[0] + '.');
      navigate(next || dashboardPath(data.user), { replace: true });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const AuthIcon = register ? UserRoundPlus : KeyRound;

  return <div className="entry-background">
    <div className="wrap auth-page entry-auth">
      <div className="auth-layout">
        <section className="form-panel auth-form">
          <header className="entry-auth-heading">
            <span className="entry-icon"><AuthIcon size={24} aria-hidden="true" /></span>
            <h1>{register ? 'Create your account' : 'Sign in'}</h1>
            <p>{register ? 'Register with your college email and roll number.' : 'Access your reports, claims, and notifications.'}</p>
          </header>
          <form className="form-stack" onSubmit={submit}>
            {register && <Field label="Full name"><input name="name" autoComplete="name" minLength={2} maxLength={70} required /></Field>}
            <Field label="College email"><input name="email" type="email" autoComplete="email" maxLength={150} required /></Field>
            {register && <Field label="Roll number"><input name="rollNumber" autoComplete="off" pattern="[A-Za-z0-9\-]{3,30}" minLength={3} maxLength={30} required /></Field>}
            <Field label="Password" hint={register ? 'Use at least 8 characters.' : undefined}>
              {control => <div className="password-field">
                <input {...control} name="password" type={visible ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : 1} maxLength={72} required />
                <button type="button" className="icon-button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(value => !value)}>
                  {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>}
            </Field>
            <InlineError message={error} />
            <button type="submit" className="button primary" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
          </form>
          <p className="auth-switch">
            {register ? 'Already have an account?' : 'New to CampusFind?'}{' '}
            <Link className="text-link" to={register ? '/login' : '/register'} state={state}>{register ? 'Sign in' : 'Create an account'}</Link>
          </p>
        </section>
        <aside className="entry-auth-photo">
          <img src="/images/campus-hero.jpg" alt="" />
          <Link to="/items" className="entry-guest-link"><Search size={18} aria-hidden="true" />Browse as a guest</Link>
        </aside>
      </div>
    </div>
  </div>;
}
