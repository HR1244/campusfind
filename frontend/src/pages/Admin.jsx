import { useState } from 'react';
import { BarChart3, CheckCircle2, ChevronDown, Clock3, LayoutDashboard, MessageSquareText, PackageCheck, ScanSearch, ShieldCheck, Trash2, Users } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Empty, formatDate, PageHeading, RequestState, Stats, titleCase } from '../components/ui';
import { useFeedback } from '../context/Feedback';
import { api, errorMessage } from '../services/api';
import { useApi } from '../services/useApi';
import '../workspace.css';

function Chart({ title, groups, icon: Icon, label }) {
  const max = Math.max(1, ...groups.map(group => group.count));
  return <section className="chart">
    <div className="workspace-chart-title"><span className="square-icon" aria-hidden="true"><Icon size={19} /></span><h2>{title}</h2></div>
    {groups.length ? <ul>{groups.map(group => <li key={group._id}>
      <span>{label(group._id)}</span>
      <span className="workspace-chart-bar" data-status={group._id} aria-hidden="true"><span style={{ width: (group.count / max) * 100 + '%' }} /></span>
      <strong>{group.count}</strong>
    </li>)}</ul> : <p>No records yet.</p>}
  </section>;
}

function Overview({ stats }) {
  return <RequestState request={stats} label="Loading platform statistics">{data => <>
    <Stats values={[
      { label: 'Registered users', value: data.users, icon: Users },
      { label: 'Lost items', value: data.lost, icon: ScanSearch, tone: 'rose' },
      { label: 'Found items', value: data.found, icon: PackageCheck, tone: 'green' },
      { label: 'Recovered items', value: data.recovered, icon: CheckCircle2, tone: 'blue' },
      { label: 'Pending claims', value: data.pendingClaims, icon: Clock3 }
    ]} />
    <div className="chart-grid">
      <Chart title="Reports by category" groups={data.categoryGroups} icon={BarChart3} label={value => value} />
      <Chart title="Claims by status" groups={['pending', 'accepted', 'rejected', 'completed'].map(status => data.claimGroups.find(group => group._id === status) || { _id: status, count: 0 })} icon={MessageSquareText} label={titleCase} />
    </div>
  </>}</RequestState>;
}

function Table({ label, columns, count, children }) {
  return <section className="workspace-table">
    <header><h2>{label}</h2><span>{count} {count === 1 ? 'record' : 'records'}</span></header>
    <div className="table-shell" tabIndex={0} role="region" aria-label={label}>
      <table><thead><tr>{columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead><tbody>{children}</tbody></table>
    </div>
  </section>;
}

function RemoveButton({ busy, action }) {
  return <button type="button" className="button danger-quiet small" disabled={busy} onClick={action}><Trash2 size={15} aria-hidden="true" />Remove</button>;
}

function AdminTable({ panel, request, remove, busy }) {
  return <RequestState request={request} label={'Loading ' + panel}>{data => {
    if (!data[panel].length) return <Empty title={'No ' + panel + ' yet'} />;
    if (panel === 'users') return <Table label="Registered users" count={data.users.length} columns={['Name', 'College email', 'Roll number', 'Role', 'Joined', 'Action']}>
      {data.users.map(user => <tr key={user._id}><th scope="row">{user.name}</th><td>{user.email}</td><td>{user.rollNumber}</td><td><Badge value={user.role} /></td><td><time dateTime={user.createdAt}>{formatDate(user.createdAt)}</time></td><td>{user.role === 'student' ? <RemoveButton busy={busy} action={() => remove(user)} /> : '—'}</td></tr>)}
    </Table>;
    if (panel === 'items') return <Table label="Item reports" count={data.items.length} columns={['Item', 'Reporter', 'Type', 'Status', 'Location', 'Action']}>
      {data.items.map(item => <tr key={item._id}><th scope="row"><Link className="text-link" to={'/items/' + item._id}>{item.title}</Link></th><td>{item.userId?.name || '—'}</td><td><Badge value={item.type} /></td><td><Badge value={item.status} /></td><td>{item.location}</td><td><RemoveButton busy={busy} action={() => remove(item)} /></td></tr>)}
    </Table>;
    return <Table label="Claim requests" count={data.claims.length} columns={['Item', 'Claimant', 'Status', 'Submitted', 'Claim details']}>
      {data.claims.map(claim => <tr key={claim._id}>
        <th scope="row">{claim.itemId ? <Link className="text-link" to={'/items/' + claim.itemId._id}>{claim.itemId.title}</Link> : 'Removed item'}</th>
        <td>{claim.claimantId?.name || '—'}</td><td><Badge value={claim.status} /></td><td><time dateTime={claim.createdAt}>{formatDate(claim.createdAt)}</time></td>
        <td><details className="workspace-proof"><summary>View claim<ChevronDown size={15} aria-hidden="true" /></summary><dl className="admin-proof"><dt>Message</dt><dd>{claim.message}</dd><dt>Proof of ownership</dt><dd>{claim.ownershipProof}</dd><dt>Identifying characteristics</dt><dd>{claim.identifyingCharacteristics}</dd>{claim.handoffNote && <><dt>Handoff note</dt><dd>{claim.handoffNote}</dd></>}</dl></details></td>
      </tr>)}
    </Table>;
  }}</RequestState>;
}

export default function Admin() {
  const [search, setSearch] = useSearchParams();
  const panel = ['users', 'items', 'claims'].includes(search.get('view')) ? search.get('view') : 'overview';
  const stats = useApi('/admin/stats');
  const request = useApi(panel === 'overview' ? null : '/admin/' + panel);
  const [busy, setBusy] = useState(false);
  const { confirm, toast } = useFeedback();

  async function remove(row) {
    const user = panel === 'users';
    const label = user ? row.name : row.title;
    if (!await confirm({
      title: user ? 'Remove this account?' : 'Remove this report?',
      message: user ? '“' + label + '” will lose access. Their reports, claims, and notifications will be deleted.' : '“' + label + '” and its associated claims will be deleted.',
      action: user ? 'Remove account' : 'Remove report',
      danger: true
    })) return;

    setBusy(true);
    try {
      await api.delete('/admin/' + panel + '/' + row._id);
      request.reload();
      stats.reload();
      toast(user ? 'Account removed.' : 'Report removed.');
    } catch (failure) {
      toast(errorMessage(failure), 'error');
    } finally {
      setBusy(false);
    }
  }

  return <div className="workspace-surface">
    <div className="wrap page workspace workspace-admin">
      <PageHeading title="Admin dashboard" action={<span className="workspace-admin-icon" aria-hidden="true"><ShieldCheck size={29} /></span>}>Monitor platform activity, reports, and accounts.</PageHeading>
      <nav className="tabs workspace-switcher" aria-label="Admin views">
        {[['overview', 'Overview', LayoutDashboard], ['users', 'Users', Users], ['items', 'Reports', PackageCheck], ['claims', 'Claims', MessageSquareText]].map(([key, label, Icon]) => <button type="button" key={key} className={panel === key ? 'active' : ''} aria-pressed={panel === key} onClick={() => setSearch(key === 'overview' ? {} : { view: key })}><Icon size={17} aria-hidden="true" />{label}</button>)}
      </nav>
      {panel === 'overview' ? <Overview stats={stats} /> : <AdminTable panel={panel} request={request} remove={remove} busy={busy} />}
    </div>
  </div>;
}
