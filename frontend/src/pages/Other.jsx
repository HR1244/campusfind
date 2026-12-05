import { HandHeart, ScanSearch, Search, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeading } from '../components/ui';

export function About() {
  return <div className="wrap page">
    <div className="browse-intro">
      <span className="browse-intro-icon"><ScanSearch size={27} aria-hidden="true" /></span>
      <PageHeading title="About CampusFind">A college lost and found portal built as a seventh-semester B.Tech Computer Science group project.</PageHeading>
    </div>
    <div className="about-layout">
      <article className="form-panel prose-panel">
        <h2>Built for the campus community</h2>
        <p>It can be hard to know where to look when you leave something in a classroom, library, or lab. CampusFind gives students one searchable place to report and recover belongings.</p>
        <h2>How to make a good report</h2>
        <p>Include the campus location, the date, and a clear description. Add a photograph when you have one. Keep distinctive details private so they can help verify ownership during a claim.</p>
        <Link to="/items" className="button primary self-start">Browse campus reports</Link>
      </article>
      <div className="about-notes">
        <article className="step"><span className="square-icon"><ShieldCheck size={24} /></span><h3>Private claim details</h3><p>Ownership proof and handoff notes are visible to the claimant, finder, and campus administrators.</p></article>
        <article className="step"><span className="square-icon"><HandHeart size={24} /></span><h3>Campus handoffs</h3><p>After a claim is accepted, a finder can share pickup instructions for a campus meeting point.</p></article>
      </div>
    </div>
  </div>;
}

export function NotFound() {
  return <div className="wrap page narrow">
    <section className="state-card missing-page">
      <span className="square-icon"><Search size={25} aria-hidden="true" /></span>
      <h1>Page not found</h1>
      <p>This address may have changed. Return home or browse campus reports.</p>
      <div className="missing-actions">
        <Link to="/" className="button primary">Go to homepage</Link>
        <Link to="/items" className="button secondary">Browse items</Link>
      </div>
    </section>
  </div>;
}
