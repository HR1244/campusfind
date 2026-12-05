import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

const Feedback = createContext(null);

export function FeedbackProvider({ children }) {
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);
  const timer = useRef(null);
  const modal = useRef(null);
  const resolveDialog = useRef(null);

  const toast = useCallback((message, kind = 'success') => {
    window.clearTimeout(timer.current);
    setNotice({ message, kind });
    timer.current = window.setTimeout(() => setNotice(null), 5000);
  }, []);

  const confirm = useCallback(options => new Promise(resolve => {
    resolveDialog.current = resolve;
    setDialog(options);
  }), []);

  function choose(confirmed) {
    modal.current?.close();
    setDialog(null);
    resolveDialog.current?.(confirmed);
    resolveDialog.current = null;
  }

  useEffect(() => {
    if (dialog && !modal.current.open) modal.current.showModal();
  }, [dialog]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return <Feedback.Provider value={{ toast, confirm }}>
    {children}
    {notice && <div className={'toast ' + notice.kind} role="status">
      {notice.kind === 'error' ? <AlertCircle size={21} /> : <CheckCircle2 size={21} />}
      <span>{notice.message}</span>
      <button type="button" className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice(null)}><X size={18} /></button>
    </div>}
    <dialog className="confirm-dialog" ref={modal} aria-labelledby="confirm-title" onCancel={event => { event.preventDefault(); choose(false); }}>
      {dialog && <>
        <h2 id="confirm-title">{dialog.title}</h2>
        <p>{dialog.message}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <button className="button secondary" onClick={() => choose(false)} autoFocus>Cancel</button>
          <button className={'button ' + (dialog.danger ? 'danger' : 'primary')} onClick={() => choose(true)}>{dialog.action || 'Confirm'}</button>
        </div>
      </>}
    </dialog>
  </Feedback.Provider>;
}

export function useFeedback() {
  return useContext(Feedback);
}
