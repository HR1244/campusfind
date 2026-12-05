import { useEffect, useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, ClipboardList, Clock3, LayoutGrid, MapPin, ShieldCheck, Tag } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Badge, Field, formatDate, InlineError, ItemPhoto, RequestState } from '../components/ui';
import { useFeedback } from '../context/Feedback';
import { useSession } from '../context/Session';
import { api, errorMessage } from '../services/api';
import { useApi } from '../services/useApi';
import '../entry-pages.css';

function ClaimForm({ item, cancel }) {
  const { toast } = useFeedback();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      await api.post('/claims', { itemId: item._id, ...values });
      setSent(true);
      toast('Claim sent to the finder.');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (sent) return <div className="form-panel form-stack">
    <div role="status">
      <span className="entry-icon entry-icon-success"><CheckCircle2 size={24} aria-hidden="true" /></span>
      <h2>Claim submitted</h2>
      <p>The finder will review your details. You can track updates in Claim requests.</p>
    </div>
    <Link to="/claims" className="button secondary justify-self-start">Track my claims</Link>
  </div>;

  return <form className="form-panel form-stack" onSubmit={submit}>
    <h2>Claim this item</h2>
    <p className="entry-info"><ShieldCheck size={20} aria-hidden="true" />The finder can use these answers to verify your claim. They are visible to you, the finder, and campus administrators.</p>
    <Field label="Message to the finder"><textarea name="message" rows={3} minLength={5} maxLength={500} required placeholder="Briefly explain where you think you left it." /></Field>
    <Field label="Proof of ownership"><textarea name="ownershipProof" rows={3} minLength={10} maxLength={1000} required placeholder="Give a detail you can verify without sharing sensitive documents." /></Field>
    <Field label="Identifying characteristics"><textarea name="identifyingCharacteristics" rows={2} minLength={3} maxLength={500} required placeholder="Describe a mark, attachment, or other hidden detail." /></Field>
    <InlineError message={error} />
    <div className="form-actions"><button className="button secondary" type="button" onClick={cancel}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Sending…' : 'Send claim request'}</button></div>
  </form>;
}

function DetailsBody({ item }) {
  const { user, loading } = useSession();
  const [claimOpen, setClaimOpen] = useState(false);
  const claimSection = useRef(null);
  const claimButton = useRef(null);
  const own = user?._id === item.userId;
  const eligible = !loading && item.canClaim && !own;
  const dateLabel = item.type === 'lost' ? 'Date lost' : 'Date found';

  useEffect(() => {
    if (claimOpen) claimSection.current?.focus();
  }, [claimOpen]);

  function cancelClaim() {
    setClaimOpen(false);
    claimButton.current?.focus();
  }

  return <>
    <header className="entry-detail-heading">
      <div className="flex flex-wrap gap-2"><Badge value={item.type} /><Badge value={item.status} /></div>
      <h1>{item.title}</h1>
    </header>
    <div className="detail-grid">
      <ItemPhoto item={item} detail />
      <section className="detail-copy">
        <h2>Report details</h2>
        <dl className="detail-data">
          <div><Tag size={18} aria-hidden="true" /><dt>Category</dt><dd>{item.category}</dd></div>
          <div><MapPin size={18} aria-hidden="true" /><dt>Location</dt><dd>{item.location}</dd></div>
          <div><CalendarDays size={18} aria-hidden="true" /><dt>{dateLabel}</dt><dd><time dateTime={item.itemDate?.slice(0, 10)}>{formatDate(item.itemDate, true)}</time></dd></div>
          <div><ClipboardList size={18} aria-hidden="true" /><dt>Date reported</dt><dd><time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time></dd></div>
        </dl>
        <div className="entry-detail-description"><h2>Description</h2><p className="preserve">{item.description}</p></div>
        <div className="detail-action">
          {item.status === 'recovered' && <p className="entry-info entry-recovered"><CheckCircle2 size={20} aria-hidden="true" />This item has been recovered.</p>}
          {!loading && own && <Link to="/my-reports" className="button secondary">Manage my report</Link>}
          {eligible && !user && <Link className="button primary" to="/login" state={{ next: '/items/' + item._id }}>Sign in to claim</Link>}
          {eligible && user?.role === 'student' && <button className="button primary" type="button" ref={claimButton} aria-expanded={claimOpen} aria-controls={claimOpen ? 'item-claim' : undefined} onClick={() => claimOpen ? claimSection.current?.focus() : setClaimOpen(true)}>Claim item</button>}
          {item.type === 'found' && item.status === 'open' && !item.canClaim && <p className="entry-info"><Clock3 size={20} aria-hidden="true" />A claim has already been accepted for this item.</p>}
        </div>
      </section>
    </div>
    {claimOpen && user?.role === 'student' && !own && <section className="claim-form" id="item-claim" aria-label="Item claim" ref={claimSection} tabIndex={-1}>
      <ClaimForm item={item} cancel={cancelClaim} />
    </section>}
  </>;
}

export default function Details() {
  const { id } = useParams();
  const request = useApi('/items/' + id);
  return <div className="entry-background">
    <div className="wrap page entry-detail">
      <Link className="text-link back-link entry-back" to="/items"><LayoutGrid size={17} aria-hidden="true" />Back to all items</Link>
      <RequestState request={request} label="Loading item details">{({ item }) => <DetailsBody key={item._id} item={item} />}</RequestState>
    </div>
  </div>;
}
