import { cloneElement, useId, useState } from 'react';
import { AlertCircle, Archive, Backpack, BookOpen, CalendarDays, CheckCircle2, Cpu, CreditCard, KeyRound, MapPin, Package, Shirt, Sparkles, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { errorMessage, photoUrl } from '../services/api';

export const categories = ['Electronics', 'Books and Stationery', 'ID Cards', 'Keys', 'Wallets', 'Bags', 'Clothing', 'Accessories', 'Others'];
const categoryIcons = [Cpu, BookOpen, CreditCard, KeyRound, Wallet, Backpack, Shirt, Sparkles, Package];

export function titleCase(value = '') {
  return value ? value[0].toUpperCase() + value.slice(1) : '';
}

export function formatDate(value, utc = false) {
  if (!value) return '–';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', ...(utc ? { timeZone: 'UTC' } : {})
  }).format(new Date(value));
}

export function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function Badge({ value }) {
  return <span className={'badge badge-' + value}><span aria-hidden="true" />{titleCase(value)}</span>;
}

export function ItemPhoto({ item, detail = false }) {
  const Icon = categoryIcons[categories.indexOf(item.category)] || Package;
  const src = photoUrl(item.imageUrl);
  const [unavailable, setUnavailable] = useState('');
  return <div className={'item-media ' + (detail ? 'full-photo' : '')} data-category={item.category}>
    {src && src !== unavailable ? <img src={src} alt={item.title} loading={detail ? 'eager' : 'lazy'} onError={() => setUnavailable(src)} /> : <div className="photo-placeholder"><Icon size={detail ? 68 : 42} strokeWidth={1.35} aria-hidden="true" /><span>No photo available</span></div>}
  </div>;
}

export function ItemCard({ item }) {
  return <article className="item-card">
    <div className="relative">
      <Link to={'/items/' + item._id} tabIndex={-1} aria-hidden="true"><ItemPhoto item={item} /></Link>
      <div className="photo-badge"><Badge value={item.type} /></div>
    </div>
    <div className="item-card-body">
      <p className="item-category">{item.category}</p>
      <h3><Link to={'/items/' + item._id}>{item.title}</Link></h3>
      <div className="item-metadata">
        <div className="item-meta"><MapPin size={16} aria-hidden="true" /><span>{item.location}</span></div>
        <div className="item-meta"><CalendarDays size={16} aria-hidden="true" /><time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time></div>
      </div>
      <div className="card-bottom"><Badge value={item.status} /><Link className="text-link" to={'/items/' + item._id}>View details <span className="sr-only">for {item.title}</span></Link></div>
    </div>
  </article>;
}

export function PageHeading({ title, children, action }) {
  return <header className="page-heading">
    <div><h1>{title}</h1>{children && <p>{children}</p>}</div>
    {action}
  </header>;
}

export function Loading({ label = 'Loading' }) {
  return <div className="state-card" role="status"><span className="spinner" aria-hidden="true" />{label}…</div>;
}

export function Empty({ title, children, action, icon: Icon = Archive }) {
  return <div className="state-card">
    <span className="square-icon"><Icon size={25} /></span>
    <h3>{title}</h3>
    {children && <p>{children}</p>}
    {action}
  </div>;
}

export function Failure({ error, retry }) {
  return <div className="state-card" role="alert">
    <AlertCircle className="text-red-600" size={25} />
    <p>{errorMessage(error)}</p>
    {retry && <button className="button secondary" onClick={retry}>Try again</button>}
  </div>;
}

export function RequestState({ request, children, label }) {
  if (request.loading) return <Loading label={label} />;
  if (request.error) return <Failure error={request.error} retry={request.error.response?.status === 404 ? null : request.reload} />;
  if (!request.data) return null;
  return children(request.data);
}

export function Stats({ values }) {
  return <div className="stat-grid">
    {values.map(({ label, value, icon: Icon = CheckCircle2, tone = 'indigo' }) => <div className="stat" key={label}>
      <span className={'square-icon tone-' + tone}><Icon size={23} /></span>
      <div><strong>{value ?? '–'}</strong><span>{label}</span></div>
    </div>)}
  </div>;
}

export function Field({ label, hint, children }) {
  const id = useId();
  const control = { id, 'aria-describedby': hint ? id + '-hint' : undefined };
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {typeof children === 'function' ? children(control) : cloneElement(children, control)}
    {hint && <small id={id + '-hint'}>{hint}</small>}
  </div>;
}

export function InlineError({ message }) {
  return message ? <p role="alert" className="inline-error"><AlertCircle size={18} />{message}</p> : null;
}
