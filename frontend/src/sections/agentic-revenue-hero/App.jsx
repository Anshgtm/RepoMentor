import React, {useEffect,useRef,useState} from 'react';
import askInitial from './ask-initial.json';
import askResponse from './ask-response.json';
import dataView from './data-view.json';
import workflowView from './workflow-view.json';
import reportView from './report-view.json';

// These editable DOM trees hold the original panel geometry and SVG artwork.
// All timing, state transitions, window interactions and layout are local React code.
const panels=[askInitial,dataView,workflowView,reportView];
const durations=[11000,6500,17000,6500];
const question='Where do API routes reach PostgreSQL?';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const camel=s=>s.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
const attrNames={'class':'className','tabindex':'tabIndex','viewbox':'viewBox','fill-rule':'fillRule','clip-rule':'clipRule','stroke-width':'strokeWidth','stroke-linecap':'strokeLinecap','stroke-linejoin':'strokeLinejoin','clip-path':'clipPath','stop-color':'stopColor','stop-opacity':'stopOpacity','stroke-opacity':'strokeOpacity','fill-opacity':'fillOpacity','preserveaspectratio':'preserveAspectRatio'};
function prep(n){if(typeof n==='string')return n; const style={};for(const [k,v]of Object.entries(n.style))style[k.startsWith('--')?k:camel(k)]=v;if(style.backgroundImage!=='none'&&style.color==='rgba(0, 0, 0, 0)'){style.backgroundClip='text';style.WebkitBackgroundClip='text'}const attrs={};for(const [k,v]of Object.entries(n.attrs))if(!k.startsWith('on'))attrs[attrNames[k]||(k.includes('-')&&!k.startsWith('aria-')&&!k.startsWith('data-')?camel(k):k)]=v;return {...n,style,attrs,children:n.children.map(prep)}}
const prepared=panels.map(prep), response=prep(askResponse);
const thinkingResponse=structuredClone(response);let thinkingAnswer=thinkingResponse;for(const i of [3,0,0,0,0,1])thinkingAnswer=thinkingAnswer.children[i];thinkingAnswer.children=['Searching FAISS + BM25 index...'];thinkingAnswer.style.color='#818894';thinkingAnswer.attrs.className='thinking-label';
function PanelNode({node,path='',typed='',view}){
 if(typeof node==='string')return node.startsWith('Where do API routes')&&view===0?typed:node;
 const props={...node.attrs,style:node.style};
 if(node.tag==='img')props.draggable=false;
 if(view===0&&path==='.3.0.0.0.0.1'&&node.attrs.className!=='thinking-label')props.className='response-stream';
 if(view===2&&path==='.3.0.2.0')props.style={...node.style,backgroundImage:'radial-gradient(#d2d6dd .75px,transparent .75px)',backgroundSize:'8px 8px'};
 if(view===2&&path==='.3.0.2.0.0.0.0')props.className='workflow-pan';
 if(view===2&&node.tag==='path'&&node.attrs.stroke)props.className='workflow-line';
 const children=node.children.map((n,i)=><PanelNode key={i} node={n} path={path+'.'+i} typed={typed} view={view}/>);
 return React.createElement(node.tag,props,...children);
}
function Dots(){return <div className="traffic"><i/><i/><i/></div>}
function Window({id,enabled,scale,order,focus,children,className='',origin='center'}){
 const [pos,setPos]=useState({x:0,y:0});const [dragging,setDragging]=useState(false);const drag=useRef(null);
 useEffect(()=>{if(!enabled){setPos({x:0,y:0});setDragging(false);drag.current=null}},[enabled]);
 const down=e=>{if(!enabled||e.button!==0)return;const r=e.currentTarget.getBoundingClientRect(),bounds=e.currentTarget.closest('.scene').getBoundingClientRect();focus(id);drag.current={px:e.clientX,py:e.clientY,x:pos.x,y:pos.y,minX:-r.left+pos.x,maxX:innerWidth-r.right+pos.x,minY:bounds.top-r.top+pos.y,maxY:bounds.bottom-r.bottom+pos.y};e.currentTarget.setPointerCapture(e.pointerId);setDragging(true);};
 const move=e=>{const d=drag.current;if(d)setPos({x:clamp(d.x+e.clientX-d.px,d.minX,d.maxX),y:clamp(d.y+e.clientY-d.py,d.minY,d.maxY)})};
 const up=e=>{drag.current=null;setDragging(false);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)};
 return <div data-window={id} className={'window '+className+(enabled?' interactive':'')+(dragging?' dragging':'')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{zIndex:order,transform:`translate(${pos.x}px,${pos.y}px) scale(${scale})`,transformOrigin:origin,transition:dragging?'box-shadow .22s':`transform ${enabled?'.6s':'.7s'} cubic-bezier(.33,1,.68,1),box-shadow .22s`}}><div className="titlebar"><Dots/></div><div className="window-content">{children}</div></div>
}
const terminalExchanges=[
 {prompt:'Analyze https://github.com/fastapi/fastapi and build reading order.',commands:['scan-ast-tree','map-entry-points','build-reading-path'],answer:'Indexed 142 files, isolated 4 router hubs, and generated the starter reading path.',churn:'3.2s · 0 code executed'},
 {prompt:'Trace how /workspaces requests validate OAuth and query the store.',commands:['trace-route-handler','resolve-imports','read-model-schema'],answer:'Linked routes/workspaces.py -> middleware/oauth.py -> db/models.py in 4 hops.',churn:'1.4s · 4 cited files'},
 {prompt:'Build hybrid FAISS + BM25 vector chunks for grounded Q&A.',commands:['chunk-ast-symbols','embed-faiss-index','sync-bm25-terms'],answer:'Indexed 1,280 symbol chunks with MMR retrieval ready on port 8001.',churn:'2.8s · 1,280 vectors'},
 {prompt:'Summarize circular imports and high fan-in core modules.',commands:['compute-fan-in','rank-coupling-hotspots','write-summary'],answer:'Flagged src/core/state.py (19 dependents) as the #1 file to inspect first.',churn:'0.9s · 19 citations'}];
function Terminal({active}){
 const[t,setT]=useState(0);useEffect(()=>{if(!active){setT(0);return}const i=setInterval(()=>setT(t=>(t+80)%36000),80);return()=>clearInterval(i)},[active]);
 const exchange=terminalExchanges[Math.floor(t/9000)],phase=t%9000,typed=exchange.prompt.slice(0,Math.max(0,Math.floor((phase-400)/26))),done=phase>3200,answer=exchange.answer.slice(0,Math.max(0,Math.floor((phase-4600)/26)));
 return <div className="terminal"><div className="terminal-body">{done&&<div className="terminal-answer"><p className="command">&gt; {exchange.prompt}</p><p><b>●</b> Ran {exchange.commands.length} passes</p><div className="commands">{exchange.commands.map((command,i)=><div key={command} style={{opacity:phase>3500+i*300?1:0}}>⎿ {command}</div>)}</div><p><b>●</b> {answer}</p><p className="dim" style={{opacity:phase>7200?1:0}}>· Completed ({exchange.churn})</p></div>}<div className="terminal-prompt">&gt; {done?'':typed}<span className="caret"/></div></div><div className="terminal-footer"><b>▶▶ auto</b> Static AST · Hybrid RAG</div></div>
}
const transcript=[['Mentor','Instead of opening 200 files, start in main.py — lines 12-44 wire every FastAPI router.','0:02'],['Dev','Got it. Where does GitHub OAuth check the session token?','0:11'],['Mentor','auth_middleware.py intercepts /api routes and verifies the JWT before any handler runs.','0:24'],['Dev','And what actually creates a new analyzed workspace?','0:38'],['Mentor','POST /workspaces calls ast_scanner.scan_repo() then builds the FAISS vector index.','0:55'],['Dev','Makes complete sense — I can follow the whole request flow now.','1:09']];
function Call({active}){const[sec,setSec]=useState(0);useEffect(()=>{if(!active)return;const i=setInterval(()=>setSec(s=>(s+1)%18),1000);return()=>clearInterval(i)},[active]);return <div className="call"><header>Code Walkthrough · fastapi/fastapi</header><div className="video"><video src="https://assets.21st.dev/42nd/studio/7bbedc405665ea7c96362f6cd16408837b899eb488fbcd6c39b405a3cf3634fe/assets/call.mp4" muted autoPlay playsInline loop/><div className="video-overlay"><div>04:{String(sec).padStart(2,'0')}<span>12:40</span></div><div className="progress"><i style={{width:37+sec/2+'%'}}/></div></div></div><div className="call-tabs"><span>▣ Graph</span><span className="selected">≋ Walkthrough</span><span>♧ Files</span></div><div className="transcript-mask"><div className="transcript" style={{transform:`translateY(-${Math.floor(sec/3)*58}px)`}}>{transcript.map(([name,text,time],i)=><article key={i}><div><b className={name==='Dev'?'blue':'red'}>{name[0]}</b><strong>{name}</strong><time>{time}</time></div><p>{text}</p></article>)}</div></div></div>}
const slackExchanges=[['# onboarding','Aarav','10:24','where should I start reading this repo?','Start with src/server.ts (entry), then routes/api.ts and services/rag.py — full reading guide attached.'],['# architecture','Maya','10:26','how do file changes reach the vector index?','rag_service/indexer.py chunks AST nodes and updates the FAISS + BM25 hybrid store on upload.'],['# debug-flow','Liam','10:31','which handler owns GitHub OAuth callback?','AuthCallbackPage.tsx exchanges the code via /api/auth/github/callback in backend/auth.py.']];
function Slack({active}){const[index,setIndex]=useState(0);useEffect(()=>{if(!active){setIndex(0);return}const i=setInterval(()=>setIndex(n=>(n+1)%3),5000);return()=>clearInterval(i)},[active]);const [channel,name,time,prompt,reply]=slackExchanges[index];return <div className="slack" key={index}><strong>{channel}</strong><div className="slack-message"><span className="person-icon" style={{background:index===0?'#1f9d6b':index===1?'#219b66':'#266df0'}}>{name[0]}</span><div><b>{name}</b> <small>{time}</small><p><em>@RepoMentor</em> {prompt}</p></div></div><div className="slack-message slack-reply"><span className="attio-icon" style={{background:'#1c1d1f',color:'#fff',fontSize:11,fontWeight:700}}>R</span><div><b>RepoMentor</b> <small className="app">RAG</small> <small>{time}</small><p>{reply}</p></div></div></div>}
export default function App(){
 const [scroll,setScroll]=useState(0),[size,setSize]=useState({w:innerWidth,h:innerHeight});const [clock,setClock]=useState(0);const [order,setOrder]=useState(['call','slack','attio','terminal']);
 const hero=useRef(null);useEffect(()=>{const update=()=>{setScroll(window.scrollY);setSize({w:innerWidth,h:innerHeight})};window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);const i=setInterval(()=>{if(document.visibilityState==='visible')setClock(t=>(t+50)%41000)},50);return()=>{clearInterval(i);window.removeEventListener('scroll',update);window.removeEventListener('resize',update)}},[]);
 const revealed=scroll>=8,enabled=scroll>=30;useEffect(()=>{if(!revealed){const t=setTimeout(()=>setOrder(['call','slack','attio','terminal']),700);return()=>clearTimeout(t)}},[revealed]);
 const focus=id=>setOrder(a=>[...a.filter(x=>x!==id),id]);
 let view=0,time=clock;while(time>=durations[view]&&view<3){time-=durations[view];view++}
 const typed=question.slice(0,clamp(Math.floor((time-1200)/40),0,question.length));const responding=view===0&&time>=3640;
 const appWidth=Math.min(size.w*.75,1440),appHeight=Math.min(size.w*.4035,775)+38;
 const scale=revealed?Math.min(.95,size.h/(1.5*appHeight)):1;
 const designScale=(appWidth-14)/1152;const progress=clamp(scroll/305.578,0,1);
 return <main><section id="agentic-hero" ref={hero} className={revealed?'revealed':''}>
 <div className="hero-background"><div className="wash" style={{opacity:.4+.3*clamp(progress/.6,0,1)}}/><div className="stripes"/><div className="white-mask" style={{transform:`scale(${1-progress*3/7},${1-progress*.25})`}}/></div>
 <div className="hero-content"><div className="intro"><a className="announcement" href="/new"><span>Static AST + LangChain FAISS hybrid RAG</span><span>›</span></a><h1>Understand any codebase.</h1><p>RepoMentor turns unfamiliar GitHub repositories into clear<br className="desktop-break"/> architecture maps, reading guides, and grounded RAG answers.</p><div className="ctas"><a className="button outline" href="/my-workspace">My workspaces</a><a className="button primary" href="/new">Analyze a repo</a></div></div>
 <div className="scene"><div className="desktop" style={{width:appWidth,height:appHeight}}>
 <Window id="attio" enabled={enabled} scale={scale} order={order.indexOf('attio')+1} focus={focus} className="crm"><div className={'crm-viewport view-'+view} style={{height:Math.min(size.w*.4035,775)-2}}><div className="design" style={{width:1152,height:625.703,transform:`scale(${designScale})`}}><div className="panel" key={view+(responding?(time<5740?'-thinking':'-response'):'')}><PanelNode node={responding?(time<5740?thinkingResponse:response):prepared[view]} typed={typed} view={view}/></div></div></div></Window>
 <div className="satellites" aria-hidden={!revealed}>
 <Window id="call" enabled={enabled&&revealed} scale={scale} order={order.indexOf('call')+1} focus={focus} className="call-window" origin="0% 100%"><Call active={revealed}/></Window>
 <Window id="slack" enabled={enabled&&revealed} scale={scale} order={order.indexOf('slack')+1} focus={focus} className="slack-window" origin="100% 100%"><Slack active={revealed}/></Window>
 <Window id="terminal" enabled={enabled&&revealed} scale={scale} order={order.indexOf('terminal')+1} focus={focus} className="terminal-window" origin="100% 0%"><Terminal active={revealed}/></Window>
 </div></div></div></div>
 </section></main>
}
