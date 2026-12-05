import { Camera, CheckCircle2, FilePlus2, ImagePlus, MapPin, PackageCheck, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { categories, Field, InlineError, PageHeading, RequestState, today } from '../components/ui';
import { useFeedback } from '../context/Feedback';
import { useSession } from '../context/Session';
import { api, errorMessage, photoUrl } from '../services/api';
import { useApi } from '../services/useApi';
import '../entry-pages.css';

const acceptableTypes = ['image/jpeg', 'image/png', 'image/webp'];
const fileLimit = 5 * 1024 * 1024;
const invalidFileMessage = 'Choose a JPG, PNG, or WebP image up to 5 MB.';
const reportTypes = [
  { value: 'lost', label: 'Lost item', description: 'I’m looking for something', icon: Search },
  { value: 'found', label: 'Found item', description: 'I picked up an item', icon: PackageCheck }
];

function acceptsImage(file) {
  return file.size > 0 && file.size <= fileLimit && acceptableTypes.includes(file.type);
}

function ReportTips() {
  return <aside className="entry-report-tips">
    <span className="entry-icon"><FilePlus2 size={23} aria-hidden="true" /></span>
    <h2>What makes a good report?</h2>
    <ul>
      <li><MapPin size={19} aria-hidden="true" /><span><strong>Use a precise location</strong><span>Include the building, floor, or a nearby landmark.</span></span></li>
      <li><Camera size={19} aria-hidden="true" /><span><strong>Choose a clear photo</strong><span>Show the whole item in good light. You can post without a photo.</span></span></li>
    </ul>
  </aside>;
}

function ReportForm({ item, type }) {
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const [selectedType, setSelectedType] = useState(item?.type || type);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState('');
  const [imageError, setImageError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const imageInput = useRef(null);
  const currentPhoto = item?.imageUrl ? photoUrl(item.imageUrl) : '';

  useEffect(() => {
    if (!image || !acceptsImage(image)) return;
    const objectUrl = URL.createObjectURL(image);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [image]);

  function chooseImage(event) {
    const file = event.target.files[0] || null;
    setPreview('');
    setImage(file);
    setImageError(file && !acceptsImage(file) ? invalidFileMessage : '');
  }

  function clearImage() {
    imageInput.current.value = '';
    setImage(null);
    setPreview('');
    setImageError('');
    imageInput.current.focus();
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    const values = new FormData(event.currentTarget);
    const selectedFile = values.get('image');
    if (!selectedFile?.name) values.delete('image');
    else if (!acceptsImage(selectedFile)) {
      setImageError(invalidFileMessage);
      imageInput.current.focus();
      return;
    }

    setBusy(true);
    try {
      const { data } = item ? await api.put('/items/' + item._id, values) : await api.post('/items', values);
      toast(item ? 'Report updated.' : 'Report posted.');
      navigate('/items/' + data.item._id);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <form className="form-panel form-stack entry-report-form" onSubmit={submit}>
    <fieldset className="report-types entry-report-types">
      <legend>Report type</legend>
      {reportTypes.map(({ value, label, description, icon: Icon }) => <label key={value} className={selectedType === value ? 'selected' : ''}>
        <input type="radio" name="type" value={value} checked={selectedType === value} onChange={() => setSelectedType(value)} aria-label={label} />
        <Icon size={20} aria-hidden="true" />
        <span><strong>{label}</strong><small>{description}</small></span>
      </label>)}
    </fieldset>
    <div className="two-fields">
      <Field label="Item name"><input name="title" minLength={3} maxLength={90} placeholder="e.g. Black wireless headphones" defaultValue={item?.title} required /></Field>
      <Field label="Category"><select name="category" defaultValue={item?.category || ''} required><option value="" disabled>Select a category</option>{categories.map(category => <option key={category}>{category}</option>)}</select></Field>
    </div>
    <div className="two-fields">
      <Field label={selectedType === 'found' ? 'Date found' : 'Date lost'}><input type="date" name="itemDate" max={today()} defaultValue={item?.itemDate.slice(0, 10) || today()} required /></Field>
      <Field label="Campus location"><input name="location" minLength={2} maxLength={100} placeholder="e.g. Central Library, second floor" defaultValue={item?.location} required /></Field>
    </div>
    <Field label="Description" hint="This is public. Keep contact details and private identifying marks out of your report."><textarea name="description" minLength={10} maxLength={1500} rows={5} placeholder="Where did you last see it? What does it look like?" defaultValue={item?.description} required /></Field>
    <div className="entry-upload">
      <label className="entry-upload-control">
        {preview || currentPhoto ? <img className="entry-upload-photo" src={preview || currentPhoto} alt={preview ? 'Selected photo preview' : 'Current report photograph'} /> : <span className="entry-icon"><ImagePlus size={23} aria-hidden="true" /></span>}
        <span className="entry-upload-copy">
          <strong>{image?.name || (currentPhoto ? 'Replace photograph' : 'Choose a photograph')}</strong>
          <small id="upload-help">Optional · JPG, PNG, or WebP · 5 MB max</small>
        </span>
        {preview && <CheckCircle2 className="entry-upload-check" size={19} aria-hidden="true" />}
        <input type="file" name="image" ref={imageInput} accept={acceptableTypes.join(',')} onChange={chooseImage} aria-label="Item photograph" aria-describedby={imageError ? 'upload-help upload-error' : 'upload-help'} aria-invalid={imageError ? true : undefined} />
      </label>
      {image && <button type="button" className="text-link entry-upload-clear" onClick={clearImage}>Clear selected photo</button>}
      {imageError && <div id="upload-error"><InlineError message={imageError} /></div>}
    </div>
    <InlineError message={error} />
    <div className="form-actions"><Link className="button secondary" to={item ? '/my-reports' : '/items'}>Cancel</Link><button className="button primary" type="submit" disabled={busy}><FilePlus2 size={18} />{busy ? 'Saving…' : item ? 'Save changes' : 'Submit report'}</button></div>
  </form>;
}

export default function Report() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const { user } = useSession();
  const item = useApi(id ? '/items/' + id : null);
  const type = search.get('type') === 'found' ? 'found' : 'lost';

  return <div className="entry-background">
    <div className="wrap page entry-report">
      <PageHeading title={id ? 'Edit report' : 'Report an item'}>{id ? 'Update the details of your campus report.' : 'Tell the campus community what you lost or found.'}</PageHeading>
      <div className="entry-report-grid">
        {id ? <RequestState request={item} label="Loading report">
          {({ item: report }) => report.userId === user._id
            ? <ReportForm key={report._id} item={report} />
            : <div className="state-card" role="alert">You can only edit your own reports.<Link to="/my-reports" className="button secondary">My reports</Link></div>}
        </RequestState> : <ReportForm key={type} type={type} />}
        <ReportTips />
      </div>
    </div>
  </div>;
}
