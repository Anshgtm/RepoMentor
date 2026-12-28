import React, {useState, useRef, useEffect} from 'react';

/** Newsletter band, isolated from the surrounding changelog section. */
export default function App() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const submitRef = useRef(null);
  const closeRef = useRef(null);
  function closeDialog() { setSubmitted(false); submitRef.current?.focus(); }
  useEffect(()=>{if(!submitted)return;closeRef.current?.focus();function key(e){if(e.key==='Escape')closeDialog();if(e.key==='Tab'){e.preventDefault();closeRef.current?.focus();}}document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[submitted]);
  function subscribe(event) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError(email ? 'Please enter a valid email address' : 'Please enter your email address');
      return;
    }
    setError('');
    setLoading(true);
    setTimeout(()=>{setLoading(false);setSubmitted(true);},700);
  }
  return <main id="newsletter"><section className="newsletter" aria-label="Newsletter subscription">
    <div className="newsletter-inner">
      <div className="copy"><p>Follow RepoMentor releases.</p><p>AST &amp; RAG updates in your inbox.</p></div>
      <div className="form-column">
        <form onSubmit={subscribe} noValidate>
          <div className="field"><input aria-label="Your email address" name="email" type="text" inputMode="email" autoComplete="email" placeholder="developer@github.com" value={email} aria-invalid={!!error} aria-describedby={error ? 'email-error' : undefined} onChange={e=>{setEmail(e.target.value);setSubmitted(false);if(error)setError('');}}/>
          {error && <p id="email-error" className="error" role="alert">{error}</p>}</div>
          <button ref={submitRef} type="submit" disabled={loading}><span style={{opacity:loading?0:1}}>Subscribe</span>{loading && <span className="spinner" aria-label="Loading"/>}</button>

        </form>
      </div>
    </div>
  </section>{submitted && <div className="dialog-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)closeDialog();}}><div className="dialog" role="dialog" aria-modal="true" aria-labelledby="success-title"><button ref={closeRef} className="close-dialog" aria-label="Close" onClick={closeDialog}>×</button><div className="success-content"><div className="success-icon">✓</div><h2 id="success-title">Subscribed to RepoMentor updates</h2><p>You're on the list for RepoMentor changelog notes, AST language support, and hybrid RAG improvements.</p></div><p className="demo-note">Local preview — ready for your backend mailing hook.</p></div></div>}</main>;
}
