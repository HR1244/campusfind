import { useEffect, useState } from 'react';
import { Bell, CalendarDays, CheckCircle2, ClipboardList, Inbox, MapPin, PackageCheck, Pencil, Plus, ScanSearch, Send, Trash2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Empty, Failure, Field, formatDate, ItemCard, ItemPhoto, Loading, PageHeading, RequestState, Stats } from '../components/ui';
import { useFeedback } from '../context/Feedback';
import { useSession } from '../context/Session';
import { api, errorMessage } from '../services/api';
import { useApi } from '../services/useApi';
import '../workspace.css';

function ReportLink() {
  return <Link className="button primary" to="/report"><Plus size={18} aria-hidden="true" />Report an item</Link>;
}

export function Dashboard() {
  const { user } = useSession();
  const reports = useApi('/items/mine');
  const submitted = useApi('/claims/my-claims');
  const received = useApi('/claims/received');
  const loading = reports.loading || submitted.loading || received.loading;
  const failed = [reports, submitted, received].find(request => request.error);
  const items = reports.data?.items || [];
  const values = [
    { label: 'Total reports', value: items.length, icon: ClipboardList },
    { label: 'Lost items', value: items.filter(item => item.type === 'lost').length, icon: ScanSearch, tone: 'rose' },
    { label: 'Found items', value: items.filter(item => item.type === 'found').length, icon: PackageCheck, tone: 'green' },
    { label: 'Recovered items', value: items.filter(item => item.status === 'recovered').length, icon: CheckCircle2, tone: 'blue' },
    { label: 'Submitted claims', value: submitted.data?.claims.length, icon: Send },
    { label: 'Received claims', value: received.data?.claims.length, icon: Inbox }
  ];

  return <>
    <PageHeading title={'Welcome, ' + user.name.split(' ')[0]} action={<ReportLink />}>Track your reports, claims, and recoveries.</PageHeading>
    {loading ? <Loading label="Loading your dashboard" /> : failed ? <Failure error={failed.error} retry={failed.reload} /> : <Stats values={values} />}
    <section className="dashboard-recent" aria-labelledby="recent-reports-title">
      <div className="section-head"><h2 id="recent-reports-title">Recent reports</h2><Link className="button secondary" to="/my-reports">Manage reports</Link></div>
      <RequestState request={reports} label="Loading reports">{({ items: rows }) => rows.length ? <div className="item-grid">{rows.slice(0, 3).map(item => <ItemCard key={item._id} item={item} />)}</div> : <Empty title="You haven’t reported any items yet" action={<ReportLink />} />}</RequestState>
    </section>
  </>;
}

export function MyReports() {
  const request = useApi('/items/mine');
  const { confirm, toast } = useFeedback();
  const [busy, setBusy] = useState('');

  async function act(item, deleting) {
    const approved = await confirm({
      title: deleting ? 'Delete this report?' : 'Mark this item as recovered?',
      message: deleting ? '“' + item.title + '” and all claims linked to it will be deleted.' : 'The report will close to new claims. An accepted claim will be completed.',
      action: deleting ? 'Delete report' : 'Mark recovered',
      danger: deleting
    });
    if (!approved) return;
    setBusy(item._id);
    try {
      if (deleting) await api.delete('/items/' + item._id);
      else await api.patch('/items/' + item._id + '/recover');
      toast(deleting ? 'Report deleted.' : 'Item marked recovered.');
      request.reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy('');
    }
  }

  return <>
    <PageHeading title="My reports" action={<ReportLink />}>Manage the lost and found items you’ve posted.</PageHeading>
    <RequestState request={request} label="Loading your reports">{({ items }) => items.length ? <div className="record-list">
      {items.map(item => <article className="record-card workspace-report" key={item._id}>
        <div className="workspace-thumb" aria-hidden="true"><ItemPhoto item={item} /></div>
        <div className="workspace-report-details">
          <div className="workspace-statuses"><Badge value={item.type} /><Badge value={item.status} /></div>
          <h2><Link to={'/items/' + item._id}>{item.title}</Link></h2>
          <div className="workspace-meta">
            <span><MapPin size={14} aria-hidden="true" />{item.location}</span>
            <span><CalendarDays size={14} aria-hidden="true" /><time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time></span>
          </div>
        </div>
        <div className="record-actions">
          <Link className="button secondary small" to={'/my-reports/' + item._id + '/edit'}><Pencil size={15} aria-hidden="true" />Edit</Link>
          {item.status === 'open' && <button className="button secondary small" disabled={Boolean(busy)} onClick={() => act(item, false)}><CheckCircle2 size={15} aria-hidden="true" />Mark recovered</button>}
          <button className="button danger-quiet small" disabled={Boolean(busy)} onClick={() => act(item, true)}><Trash2 size={15} aria-hidden="true" />Delete</button>
        </div>
      </article>)}
    </div> : <Empty title="No reports yet" action={<ReportLink />}>Your lost and found reports will appear here.</Empty>}</RequestState>
  </>;
}

function ClaimCard({ claim, incoming, onChange, busy }) {
  const [handoffNote, setHandoffNote] = useState('');
  return <article className="record-card claim-card">
    <header className="workspace-claim-heading">
      <div>
        <h2>{claim.itemId ? <Link to={'/items/' + claim.itemId._id}>{claim.itemId.title}</Link> : 'Removed item'}</h2>
        <p>{incoming ? 'From ' + (claim.claimantId?.name || 'a student') + ' · ' : ''}<time dateTime={claim.createdAt}>{formatDate(claim.createdAt)}</time></p>
      </div>
      <Badge value={claim.status} />
    </header>
    <dl className="claim-copy">
      <div><dt>Message</dt><dd>{claim.message}</dd></div>
      <div><dt>Proof of ownership</dt><dd>{claim.ownershipProof}</dd></div>
      <div><dt>Identifying characteristics</dt><dd>{claim.identifyingCharacteristics}</dd></div>
      {claim.handoffNote && <div className="handoff-note"><dt>Handoff note</dt><dd>{claim.handoffNote}</dd></div>}
    </dl>
    {incoming && claim.status === 'pending' && <div className="workspace-claim-review">
      <Field label="Handoff note (optional)" hint="Share a campus meeting point or pickup instructions."><textarea value={handoffNote} onChange={event => setHandoffNote(event.target.value)} maxLength={500} rows={2} /></Field>
      <div className="record-actions">
        <button className="button primary small" disabled={busy} onClick={() => onChange(claim, 'accepted', handoffNote)}>Accept claim</button>
        <button className="button danger-quiet small" disabled={busy} onClick={() => onChange(claim, 'rejected')}>Reject claim</button>
      </div>
    </div>}
    {incoming && claim.status === 'accepted' && <div className="record-actions"><button className="button primary small" disabled={busy} onClick={() => onChange(claim, 'completed')}>Mark returned</button></div>}
  </article>;
}

export function Claims() {
  const [search, setSearch] = useSearchParams();
  const incoming = search.get('tab') === 'received';
  const request = useApi(incoming ? '/claims/received' : '/claims/my-claims');
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);

  async function change(claim, status, handoffNote) {
    const info = {
      accepted: ['Accept this claim?', 'Other pending claims for the same item will be declined.', 'Accept claim'],
      rejected: ['Reject this claim?', 'The claimant will be notified that their request was declined.', 'Reject claim'],
      completed: ['Confirm the item was returned?', 'This completes the claim and marks the item as recovered.', 'Mark returned']
    }[status];
    if (!await confirm({ title: info[0], message: info[1], action: info[2], danger: status === 'rejected' })) return;
    setBusy(true);
    try {
      await api.patch('/claims/' + claim._id + '/status', { status, handoffNote });
      toast(status === 'completed' ? 'Item returned and marked recovered.' : 'Claim ' + status + '.');
      request.reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <PageHeading title="Claim requests">Track claims you sent and review requests on items you found.</PageHeading>
    <nav className="tabs workspace-switcher" aria-label="Claim request views">
      <button type="button" className={!incoming ? 'active' : ''} aria-pressed={!incoming} onClick={() => setSearch({})}><Send size={16} aria-hidden="true" />Submitted claims</button>
      <button type="button" className={incoming ? 'active' : ''} aria-pressed={incoming} onClick={() => setSearch({ tab: 'received' })}><Inbox size={17} aria-hidden="true" />Received claims</button>
    </nav>
    <RequestState request={request} label="Loading claim requests">{({ claims }) => claims.length ? <div className="record-list">
      {claims.map(claim => <ClaimCard key={claim._id} claim={claim} incoming={incoming} onChange={change} busy={busy} />)}
    </div> : <Empty title={incoming ? 'No received claims' : 'No submitted claims'} icon={Inbox} action={!incoming && <Link to="/found" className="button secondary">Browse found items</Link>}>{incoming ? 'Claims made on your found reports will appear here.' : 'When you claim an item, you can track it here.'}</Empty>}</RequestState>
  </>;
}

export function Notifications({ standalone = false }) {
  const request = useApi('/notifications');
  const { setUnread } = useSession();
  const { toast } = useFeedback();
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (request.data) setUnread(request.data.unread);
  }, [request.data, setUnread]);

  async function mark(id) {
    setBusy(id);
    try {
      await api.patch('/notifications/' + id + '/read');
      request.reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy('');
    }
  }

  const content = <>
    <PageHeading title="Notifications">Updates about claim requests and recovered items.</PageHeading>
    <RequestState request={request} label="Loading notifications">{({ notifications }) => notifications.length ? <div className="record-list workspace-notifications">
      {notifications.map(notification => <article className={'record-card notification-card ' + (notification.isRead ? '' : 'unread')} key={notification._id}>
        <span className="square-icon" aria-hidden="true"><Bell size={19} /></span>
        <div><h2>{notification.message}</h2><p><time dateTime={notification.createdAt}>{formatDate(notification.createdAt)}</time>{notification.isRead ? '' : ' · Unread'}</p></div>
        {!notification.isRead && <button className="button secondary small" disabled={Boolean(busy)} onClick={() => mark(notification._id)}>Mark as read</button>}
      </article>)}
    </div> : <Empty title="You’re all caught up" icon={Bell}>CampusFind will show new claim and recovery updates here.</Empty>}</RequestState>
  </>;

  return standalone ? <div className="workspace-surface"><div className="wrap page workspace">{content}</div></div> : content;
}
