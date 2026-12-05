import { useId, useState } from 'react';
import { ClipboardList, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { categories, Empty, Field, ItemCard, PageHeading, RequestState } from '../components/ui';
import { useApi } from '../services/useApi';

const filterKeys = ['q', 'category', 'type', 'location', 'status', 'from', 'to', 'sort'];

function Filters({ search, fixedType, submit, clear }) {
  const optionsId = useId();
  const count = filterKeys.filter(key => key !== 'q' && !(key === 'type' && fixedType) && search.has(key)).length;
  const [expanded, setExpanded] = useState(count > 0);

  return <form className="filter-panel" onSubmit={submit}>
    <div className="filter-search">
      <Field label="Keyword">{control => <div className="search-field"><Search size={19} /><input {...control} name="q" maxLength={100} defaultValue={search.get('q') || ''} placeholder="Search by item, category or location" /></div>}</Field>
      <div className="filter-actions">
        <button className="button primary" type="submit">Search</button>
        <button className="button secondary filter-toggle" type="button" aria-expanded={expanded} aria-controls={optionsId} onClick={() => setExpanded(value => !value)}><SlidersHorizontal size={18} aria-hidden="true" />Filters{count > 0 && <span className="filter-count" aria-label={count + ' active'}>{count}</span>}</button>
        {(search.has('q') || count > 0) && <button className="button filter-clear" type="button" onClick={clear}>Clear</button>}
      </div>
    </div>
    <div className="filter-fields" id={optionsId} hidden={!expanded}>
      <Field label="Category"><select name="category" defaultValue={search.get('category') || ''}><option value="">All categories</option>{categories.map(category => <option key={category}>{category}</option>)}</select></Field>
      {!fixedType && <Field label="Report type"><select name="type" defaultValue={search.get('type') || ''}><option value="">All reports</option><option value="lost">Lost</option><option value="found">Found</option></select></Field>}
      <Field label="Location"><input name="location" maxLength={100} placeholder="Any location" defaultValue={search.get('location') || ''} /></Field>
      <Field label="Status"><select name="status" defaultValue={search.get('status') || ''}><option value="">Any status</option><option value="open">Open</option><option value="recovered">Recovered</option></select></Field>
      <Field label="Item date from"><input name="from" type="date" defaultValue={search.get('from') || ''} /></Field>
      <Field label="Item date to"><input name="to" type="date" defaultValue={search.get('to') || ''} /></Field>
      <Field label="Sort by"><select name="sort" defaultValue={search.get('sort') || 'newest'}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Item name</option></select></Field>
      <button className="button primary" type="submit">Apply filters</button>
    </div>
  </form>;
}

export default function Browse({ fixedType }) {
  const [search, setSearch] = useSearchParams();
  const filters = new URLSearchParams();
  for (const key of [...filterKeys, 'page']) {
    if (search.get(key)) filters.set(key, search.get(key));
  }
  if (fixedType) filters.set('type', fixedType);
  const items = useApi('/items?' + filters);
  const title = fixedType === 'lost' ? 'Lost items' : fixedType === 'found' ? 'Found items' : 'Browse items';
  const subtitle = fixedType === 'lost' ? 'See what students are looking for around campus.' : fixedType === 'found' ? 'Search found reports and claim something that belongs to you.' : 'Search or filter lost and found reports from across campus.';

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const [key, value] of form) {
      if (value.trim() && !(key === 'sort' && value === 'newest')) next.set(key, value.trim());
    }
    setSearch(next);
  }

  function go(page) {
    const next = new URLSearchParams(search);
    if (page === 1) next.delete('page');
    else next.set('page', page);
    setSearch(next);
    document.getElementById('results')?.scrollIntoView({ block: 'start' });
  }

  const tabFilters = new URLSearchParams(search);
  tabFilters.delete('type');
  tabFilters.delete('page');
  const tabQuery = tabFilters.size ? '?' + tabFilters : '';

  return <div className="wrap page browse-page">
    <div className="browse-intro">
      <span className="browse-intro-icon"><ClipboardList size={28} strokeWidth={1.75} aria-hidden="true" /></span>
      <PageHeading title={title} action={<Link className="button primary" to={'/report' + (fixedType ? '?type=' + fixedType : '')}><Plus size={18} aria-hidden="true" />Report an item</Link>}>{subtitle}</PageHeading>
    </div>
    <nav className="tabs" aria-label="Report types">
      {[['/items', 'All items', !fixedType], ['/lost', 'Lost items', fixedType === 'lost'], ['/found', 'Found items', fixedType === 'found']].map(([path, name, active]) =>
        <Link key={path} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} to={path + tabQuery}>{name}</Link>
      )}
    </nav>
    <Filters key={String(search) + fixedType} search={search} fixedType={fixedType} submit={submit} clear={() => setSearch({})} />
    <section className="results" id="results" aria-label="Search results">
      <RequestState request={items} label="Loading reports">{({ items: rows, total, page, pages }) => <>
        <p className="result-count">{total} {total === 1 ? 'report' : 'reports'} found</p>
        {rows.length ? <div className="item-grid">{rows.map(item => <ItemCard key={item._id} item={item} />)}</div> : <Empty title="No matching reports" icon={Search} action={<button className="button secondary" onClick={() => setSearch({})}>Clear filters</button>}>Try changing the keyword or widening the filters.</Empty>}
        {(pages > 1 || page > 1) && <nav className="pagination" aria-label="Search result pages">
          <button className="button secondary" disabled={page <= 1} onClick={() => go(page > pages ? Math.max(1, pages) : page - 1)}>Previous</button>
          <span>Page {page} of {Math.max(1, pages)}</span>
          <button className="button secondary" disabled={page >= pages} onClick={() => go(page + 1)}>Next</button>
        </nav>}
      </>}</RequestState>
    </section>
  </div>;
}
