import React, {useEffect,useRef,useState} from 'react';
import icons from './icons.json';
const nodes=[
[168,95,'Route triggered','GET /api/workspaces/:id','blue',0],
[541,95,'AST dependency pass','Resolve imports & callers','lavender',2.5624],
[137,291,'Middleware check','Validate GitHub OAuth JWT','green',5.9671],
[416,295,'If','Inspect route handler path','purple',8.5295],
[742,291,'Service & database','Trace handler to SQL model','orange',11.0919],
[742,485,'Static helper','Skip unrelated utility file','orange',Infinity]];
const links=[
['M384 132H541','M536 127L541 132L536 137',2,.32],
['M757 132H789A14 14 0 0 1 803 146V206A14 14 0 0 1 789 220H109A14 14 0 0 0 95 234V314A14 14 0 0 0 109 328H137','M132 323L137 328L132 333',4.5624,970/720],
['M353 328H416','M411 323L416 328L411 333',7.9671,.32],
['M632 376H688A14 14 0 0 0 702 362V342A14 14 0 0 1 716 328H742','M737 323L742 328L737 333',10.5295,.32],
['M632 397H688A14 14 0 0 1 702 411V508A14 14 0 0 0 716 522H742','M737 517L742 522L737 527',Infinity,.32],
['M958 328H1044',null,13.0919,.32],['M958 522H1044',null,Infinity,.32]];
function Node({data,index}){const [x,y,title,description,theme,delay]=data;const branch=index===3;const h=branch?116:74;const active=Number.isFinite(delay);const d=`M215.5 ${branch?81.2:37}V${h-15}A15 15 0 0 1 201 ${h-.5}H15A15 15 0 0 1 .5 ${h-15}V15A15 15 0 0 1 15 .5H201A15 15 0 0 1 215.5 15V${branch?81.2:37}`;
return <div className={`node ${index===0?'trigger':''}`} style={{left:x,top:y,height:h,'--delay':`${delay}s`}}>
{index===0&&<div className="trigger-label">▷ Entry</div>}
{active&&<><div className="badge running"><i/>Tracing</div><div className="badge completed"><span>✓</span>{index===0?'Matched':'Mapped'}</div></>}
<div className="card"><div className="node-heading"><span className={`icon ${theme}`}><svg viewBox="0 0 16 16"><path d={icons[index]}/></svg></span><p>{title}</p></div><div className="description">{description}</div>{branch&&<div className="branches"><div>Traced</div><div>Skipped</div></div>}</div>
{active&&<svg className="border-draw" viewBox={`0 0 216 ${h}`} fill="none"><path d={d} pathLength="1"/></svg>}
<span className={`port ${active?'active':''}`} style={{top:branch?'70%':'50%'}}><b/></span>{branch&&<span className="port" style={{top:'88%'}}><b/></span>}
</div>}
export default function App(){const ref=useRef(null);const [play,setPlay]=useState(false);useEffect(()=>{const observer=new IntersectionObserver(([entry])=>{if(entry.intersectionRatio>=.4){setPlay(true);observer.disconnect()}},{threshold:.4});observer.observe(ref.current);return()=>observer.disconnect()},[]);
return <main className="section-shell"><article id="convert-leads"><div className="intro"><h3>Follow execution from UI to database. <span>Trace a click or API request through middleware, services, and persistence models in seconds.</span></h3></div><div ref={ref} className={`workflow ${play?'play':''}`} aria-label="Execution flow tracing animation"><svg className="dots" width="100%" height="100%" aria-hidden="true"><defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><rect x="8.5" y="8.5" width="1" height="1" fill="#cad0d9"/></pattern></defs><rect width="100%" height="100%" fill="url(#dots)"/></svg><div className="diagram"><div className="content"><svg className="connections" viewBox="0 0 1044 654" fill="none">{links.map(([line,head,delay,duration],i)=><g key={i}><path d={line}/>{head&&<path d={head}/>} {Number.isFinite(delay)&&<><path className="flow" pathLength="1" d={line} style={{animationDelay:`${delay}s`,animationDuration:`${duration}s`}}/>{head&&<path className="flow head" pathLength="1" d={head} style={{animationDelay:`${delay+duration*.82}s`}}/>}</>}</g>)}</svg>{nodes.map((n,i)=><Node key={i} data={n} index={i}/>)}</div></div></div></article></main>
}
