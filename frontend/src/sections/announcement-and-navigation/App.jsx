import React,{useState,useEffect} from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAppState } from '../../state/AppState';

function BrandMark(){return <img src="/repomentor-logo.png" alt="RepoMentor" style={{display:'block',height:'34px',width:'auto',objectFit:'contain'}} />}
function GithubIcon(){return <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{flexShrink:0}}><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>}
function Arrow(){return <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2.25 7h9.5m0 0L8.357 3.5M11.75 7l-3.393 3.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"/></svg>}

export default function App(){
 const { state, dispatch } = useAppState();
 const navigate = useNavigate();
 const [banner,setBanner]=useState(()=>{try{return Number(localStorage.getItem('repomentor-banner-until')||0)<Date.now()}catch{return true}});
 const [mobile,setMobile]=useState(false);
 const [confirmSignOut,setConfirmSignOut]=useState(false);

 const isLoggedIn = Boolean(
   state.authEmail ||
   state.githubUser ||
   (typeof window !== 'undefined' && localStorage.getItem('repository-guide-token'))
 );

 const workspaceHref = isLoggedIn ? '/my-workspace' : '/login';
 const analyzeHref = isLoggedIn ? '/new' : '/login';

 useEffect(()=>{
   const key=e=>{
     if(e.key==='Escape'){
       setMobile(false);
       setConfirmSignOut(false);
     }
   };
   document.addEventListener('keydown',key);
   return()=>document.removeEventListener('keydown',key);
 },[]);

 const dismiss=()=>{setBanner(false);localStorage.setItem('repomentor-banner-until',String(Date.now()+5*86400000))};

 const handleSignOut=()=>{
   localStorage.removeItem('repository-guide-token');
   localStorage.removeItem('repository-guide-email');
   localStorage.removeItem('repository-guide-github-user');
   dispatch({ type: 'clear-auth' });
   setConfirmSignOut(false);
   setMobile(false);
   navigate('/');
 };

 const handleProtectedNav=(e, target)=>{
   e.preventDefault();
   setMobile(false);
   navigate(isLoggedIn ? target : '/login');
 };

 const userLabel = state.githubUser?.username
   ? `@${state.githubUser.username}`
   : state.authEmail || 'your account';

 return <header className="site-header">
 <div className={`announcement ${banner?'':'dismissed'}`}><div className="banner-inner"><a href={analyzeHref} onClick={e=>handleProtectedNav(e,'/new')}><span>Zero-execution AST mapping &amp; LangChain FAISS hybrid RAG is live</span><Arrow/></a><button aria-label="Dismiss banner" className="dismiss" onClick={dismiss}><svg width="18" height="18" viewBox="0 0 18 18"><path d="m12.5 5.5-7 7m7 0-7-7" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/></svg></button></div></div>
 <div className="navigation">
  <a className="logo" href="/" onClick={e=>{e.preventDefault();navigate('/')}} aria-label="RepoMentor homepage"><BrandMark/></a>
  <nav className="desktop-links">
   <a className="nav-link" href={workspaceHref} onClick={e=>handleProtectedNav(e,'/my-workspace')}>Workspaces</a>
   <a className="nav-link" href={analyzeHref} onClick={e=>handleProtectedNav(e,'/new')}>Analyze</a>
  </nav>
  <div className="account">
   {isLoggedIn ? (
    <button type="button" className="button primary" onClick={()=>setConfirmSignOut(true)}>Sign out</button>
   ) : (
    <a className="button primary" href="/login" onClick={e=>{e.preventDefault();navigate('/login')}} style={{gap:'7px'}}><GithubIcon/><span>Login with GitHub</span></a>
   )}
  </div>
  <button className="mobile-toggle" aria-label="Open menu" onClick={()=>setMobile(true)}><span/><span/></button>
 </div>

 {mobile&&<div className="mobile-menu" role="dialog" aria-label="Menu" aria-modal="true"><div className="mobile-top"><a href="/" onClick={e=>{e.preventDefault();setMobile(false);navigate('/')}} aria-label="RepoMentor homepage"><BrandMark/></a><button aria-label="Close menu" onClick={()=>setMobile(false)}>×</button></div><div className="mobile-body"><a className="mobile-row" href={workspaceHref} onClick={e=>handleProtectedNav(e,'/my-workspace')}>Workspaces</a><a className="mobile-row" href={analyzeHref} onClick={e=>handleProtectedNav(e,'/new')}>Analyze</a>{isLoggedIn ? (<button type="button" className="mobile-row" style={{width:'100%',textAlign:'left',background:'none',border:0,cursor:'pointer'}} onClick={()=>{setMobile(false);setConfirmSignOut(true)}}>Sign out</button>) : (<a className="mobile-row" href="/login" onClick={e=>{e.preventDefault();setMobile(false);navigate('/login')}}>Login with GitHub</a>)}</div></div>}

 {confirmSignOut && typeof document !== 'undefined' && createPortal(
  <div className="rm-signout-backdrop" role="presentation" onClick={()=>setConfirmSignOut(false)}>
   <div className="rm-signout-modal" role="dialog" aria-modal="true" aria-labelledby="rm-signout-title" onClick={e=>e.stopPropagation()}>
    <h2 id="rm-signout-title" className="rm-signout-title">Sign out of RepoMentor?</h2>
    <p className="rm-signout-desc">You are currently signed in as <strong>{userLabel}</strong>. You can sign back in with GitHub anytime.</p>
    <div className="rm-signout-actions">
     <button type="button" className="rm-signout-btn rm-signout-btn-cancel" onClick={()=>setConfirmSignOut(false)}>Cancel</button>
     <button type="button" className="rm-signout-btn rm-signout-btn-confirm" onClick={handleSignOut}>Sign out</button>
    </div>
   </div>
  </div>,
  document.body
 )}
 </header>
}
