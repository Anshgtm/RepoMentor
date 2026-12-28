import React, {useRef, useState} from 'react';

const updates = [
  ['GitHub OAuth Integration', 'One-click Sign in with GitHub with streamlined workspace session flow.', 'github-oauth', '/login'],
  ['Hybrid FAISS + BM25 RAG', 'Hosted FastAPI RAG engine combining vector search, MMR, and BM25 citations.', 'hybrid-rag', '/new'],
  ['Interactive Flow Mapping', 'Visual React Flow dependency graphs linking clicks, API routes, and DB models.', 'flow-mapping', '/my-workspace'],
  ['Guided Beginner Paths', 'Prioritized reading sequence with plain-English module explanations and analogies.', 'reading-paths', '/new'],
];
function Ticks({count=21}) {
  return <div className="ticks" aria-hidden="true">{Array.from({length:count},(_,i)=><span key={i} style={{'--i':i}}><svg width="1" height="100%"><line x1=".5" x2=".5" y1="0" y2="100%" stroke="currentColor" strokeLinecap="round"/></svg></span>)}</div>;
}
export default function App(){
 const scroller=useRef(null);
 const [edges,setEdges]=useState([false,false]);
 const updateEdges=()=>{const e=scroller.current;setEdges([e.scrollLeft>1,e.scrollLeft+e.clientWidth<e.scrollWidth-1]);};
 return <main id="changelog"><section className="changelog" aria-label="Changelog"><div className="frame">
   <header className="section-header"><div className="heading-content"><div className="intro"><p className="badge">Changelog</p><h2><span>Better with every release. </span><span className="muted">Static AST &amp; RAG improvements shipped continuously.</span></h2></div><a className="view-all" href="/new"><span>Try it live</span><svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.1" d="M2.25 7h9.5m0 0L8.357 3.5M11.75 7l-3.393 3.5"/></svg></a></div></header>
   <div className="timeline"><div className="scroll-area" ref={scroller} onScroll={updateEdges}><div className="timeline-grid"><div className="end-ticks"><Ticks count={3}/></div><div className="cards">{updates.map(([title,description,slug,href])=><a className="update-card" href={href} key={slug}><div className="rising-line" aria-hidden="true"/><div className="card-content"><time dateTime="2026-12-27T00:00:00Z">December 2026</time><div className="card-copy"><h3>{title}</h3><p>{description}</p></div></div><Ticks/></a>)}</div><div className="end-ticks right"><Ticks count={3}/></div></div></div><div className={'fade left '+(edges[0]?'shown':'')}/><div className={'fade right '+(edges[1]?'shown':'')}/></div>
 </div></section></main>;
}
