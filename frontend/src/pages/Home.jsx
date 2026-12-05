import { CheckCircle2, ClipboardList, HandHeart, MapPin, PackageCheck, Plus, ScanSearch, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Empty, ItemCard, RequestState, Stats } from '../components/ui';
import { useApi } from '../services/useApi';

const steps = [
  { icon: ClipboardList, title: 'Make a report', text: 'Add a photo, a campus location and a few details about the item.' },
  { icon: ScanSearch, title: 'Find a match', text: 'Search campus reports or submit a claim with details only you would know.' },
  { icon: HandHeart, title: 'Get it back', text: 'Once the finder verifies your claim, arrange a campus handoff.' }
];

export default function Home() {
  const navigate = useNavigate();
  const stats = useApi('/items/stats');
  const recent = useApi('/items?limit=6&sort=newest');

  function search(event) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('q').trim();
    navigate('/items' + (query ? '?' + new URLSearchParams({ q: query }) : ''));
  }

  return <>
    <section className="wrap hero-frame">
      <div className="hero">
        <div className="hero-visual">
          <img src="/images/campus-hero.jpg" alt="A backpack on a bench beside a tree-lined college walkway" width="1448" height="1086" fetchPriority="high" />
        </div>
        <div className="hero-text">
          <p className="hero-label"><MapPin size={16} aria-hidden="true" />Campus lost &amp; found</p>
          <h1>Lost Something? <em>Let’s Find It Together.</em></h1>
          <p className="hero-description">Report a lost or found item, search campus listings, and help your belongings find their way home.</p>
          <div className="hero-actions">
            <Link className="button primary" to="/report?type=lost"><Plus size={20} />Report Lost Item</Link>
            <Link className="button secondary" to="/report?type=found"><PackageCheck size={20} />Report Found Item</Link>
          </div>
          <form className="hero-search" onSubmit={search} role="search">
            <Search size={23} aria-hidden="true" />
            <input name="q" maxLength={100} placeholder="Search campus items" aria-label="Search campus items" />
            <button type="submit" className="button search-button">Search</button>
          </form>
        </div>
      </div>
    </section>

    <div className="wrap home-stats" aria-label="Campus report totals">
      <RequestState request={stats} label="Loading campus totals">{data => <Stats values={[
        { label: 'Lost items reported', value: data.lost, icon: ScanSearch, tone: 'rose' },
        { label: 'Found items reported', value: data.found, icon: PackageCheck, tone: 'green' },
        { label: 'Items recovered', value: data.recovered, icon: CheckCircle2, tone: 'blue' }
      ]} />}</RequestState>
    </div>

    <section className="wrap home-section" id="recent">
      <div className="section-head">
        <h2>Recently reported items</h2>
        <Link to="/items" className="button secondary">Browse all items</Link>
      </div>
      <RequestState request={recent} label="Loading recent reports">{({ items }) => items.length ?
        <div className="item-grid">{items.map(item => <ItemCard key={item._id} item={item} />)}</div> :
        <Empty title="No reports yet" action={<Link to="/report" className="button primary">Report an item</Link>}>New campus reports will appear here.</Empty>
      }</RequestState>
    </section>

    <section className="how-section" id="how">
      <div className="wrap home-section">
        <div className="section-head"><h2>How it works</h2></div>
        <div className="step-grid">{steps.map(({ icon: Icon, title, text }) => <article className="step" key={title}><span className="square-icon"><Icon size={26} /></span><h3>{title}</h3><p>{text}</p></article>)}</div>
      </div>
    </section>
  </>;
}
