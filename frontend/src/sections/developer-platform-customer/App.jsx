import {useEffect,useRef,useState} from 'react';

// The four editable faces and the six directions of the construction grid.
const faces=[[[700,480],[900,480],[600,960],[700,1120],[500,1120],[400,960]],[[900,480],[1000,640],[700,1120],[600,960]],[[900,800],[800,960],[900,1120],[1100,1120],[1000,960],[1100,800]],[[1100,800],[1000,960],[1100,1120],[1200,960]]];
const directions=[[1,0],[-1,0],[5/Math.sqrt(89),8/Math.sqrt(89)],[5/Math.sqrt(89),-8/Math.sqrt(89)],[-5/Math.sqrt(89),8/Math.sqrt(89)],[-5/Math.sqrt(89),-8/Math.sqrt(89)]];
const guides=[[200,0,1200,1600],[600,0,1600,1600],[1000,0,0,1600],[1400,0,400,1600],[0,320,800,1600],[1600,320,800,1600],[0,480,1600,480],[0,1120,1600,1120]];
const entranceOffsets=[[100,160],[200,320],[100,-160],[200,-320],[-100,160],[-200,320],[-100,-160],[-200,-320],[100,0],[200,0],[300,0],[-100,0],[-200,0],[-300,0],[50,80],[50,-80],[-50,80],[-50,-80]];
function scatterTarget(x,y,cursor){
  const rx=x-cursor.x, ry=y-cursor.y, distance=Math.hypot(rx,ry);
  const radius=70+(7*x+13*y)%50+150*Math.exp(-Math.pow(distance/320,2));
  let best=-Infinity, target=[0,0];
  const edge=(d,p,min,max)=>d>0?(max-p)/d:d<0?-(p-min)/d:Infinity;
  for(const [dx,dy] of directions){
    const amount=Math.min(radius,Math.max(Math.min(edge(dx,x,240,1360),edge(dy,y,420,1180)),0));
    const score=amount*Math.max(dx*rx+dy*ry,1);
    if(score>best){best=score;target=[dx*amount,dy*amount];}
  }
  return target;
}
function DeveloperArtwork(){
  const svg=useRef(null), hovered=useRef(false),cursor=useRef({x:0,y:0});
  const [active,setActive]=useState(false),[entered,setEntered]=useState(false),[firstReveal,setFirstReveal]=useState(true);
  const nodes=useRef([]),reduce=useRef(false);
  useEffect(()=>{
    reduce.current=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf,last=0,start=performance.now();
    const timer=setTimeout(()=>setEntered(true),20);
    const revealTimer=setTimeout(()=>setFirstReveal(false),4000);
    function frame(now){
      const dt=Math.min((now-last)/1000||.016, .032);last=now;
      nodes.current.forEach((node,index)=>{
        if(!node)return;
        const face=Number(node.dataset.face), i=Number(node.dataset.index);
        const [x,y]=faces[face][i];
        let target=hovered.current?scatterTarget(x,y,cursor.current):[0,0];
        const age=now-start;
        if(!hovered.current&&age<1000+50*i)target=entranceOffsets[(7*i+5*face)%entranceOffsets.length];
        if(reduce.current)target=[0,0];
        let state=node.motion;
        if(!state)state=node.motion={x:target[0],y:target[1],vx:0,vy:0};
        // Integrate the damped spring in small steps, independent of frame rate.
        const steps=4,h=dt/steps;
        for(let j=0;j<steps;j++){
          state.vx+=((target[0]-state.x)*120-state.vx*14)/.5*h;
          state.vy+=((target[1]-state.y)*120-state.vy*14)/.5*h;
          state.x+=state.vx*h;state.y+=state.vy*h;
        }
        node.setAttribute('transform',`translate(${state.x} ${state.y})`);
      });
      raf=requestAnimationFrame(frame);
    }
    raf=requestAnimationFrame(frame);
    return()=>{cancelAnimationFrame(raf);clearTimeout(timer);clearTimeout(revealTimer)};
  },[]);
  function point(e){const m=svg.current.getScreenCTM();if(m)cursor.current=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());}
  function enter(e){if(reduce.current)return;point(e);hovered.current=true;setActive(true)}
  function leave(){hovered.current=false;setActive(false)}
  const touchTimer=useRef(null),touchStart=useRef(null);
  return <svg ref={svg} viewBox="160 373.333 1280 853.333" className={`artwork ${entered?'entered':''} ${active?'scattered':''} ${firstReveal?'first-reveal':''}`} aria-label="Interactive RepoMentor AST geometry construction" onMouseEnter={enter} onMouseMove={point} onMouseLeave={leave} onTouchStart={e=>{const p=e.touches[0];if(p)touchStart.current={x:p.clientX,y:p.clientY,time:Date.now()}}} onTouchEnd={e=>{let p=e.changedTouches[0],s=touchStart.current;if(p&&s&&Date.now()-s.time<300&&Math.hypot(p.clientX-s.x,p.clientY-s.y)<10){enter(p);clearTimeout(touchTimer.current);touchTimer.current=setTimeout(leave,1000)}}}>
    <g className="art-guides" strokeDasharray="4 6" strokeWidth="1">{guides.map((l,i)=><line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} vectorEffect="non-scaling-stroke"/>)}</g>
    <defs><pattern id="hatching" width="1" height="16" patternUnits="userSpaceOnUse"><line x1="0" y1=".5" x2="1" y2=".5" stroke="var(--art-stroke)" strokeWidth="1" vectorEffect="non-scaling-stroke"/></pattern></defs>
    {faces.map((points,f)=>{const d=points.map(([x,y],i)=>`${i?'L':'M'} ${x} ${y}`).join(' ')+' Z';return <g key={f}>
      <path d={d} className="face-fill"/>
      {(f===0||f===2)&&<path d={d} fill="url(#hatching)" className="face-hatch"/>}
      <path d={d} fill="none" pathLength="1" className="face-outline" vectorEffect="non-scaling-stroke"/>
      <g className="vertices">{points.map(([x,y],i)=><g key={i} ref={n=>nodes.current[f*6+i]=n} data-face={f} data-index={i} className="vertex" style={{animationDelay:`${i*.05}s`}}><line x1={x} y1={y} x2={x+.01} y2={y} strokeWidth="5" strokeLinecap="square" vectorEffect="non-scaling-stroke"/></g>)}</g>
    </g>})}
  </svg>
}
function DeveloperPlatform(){return <section className="developer" aria-labelledby="developer-heading"><div className="developer-container"><div className="developer-panel"><svg className="grid-guides" width="100%" height="100%" aria-hidden="true">{Array.from({length:23},(_,i)=><line key={'v'+i} x1={`${(i+1)/24*100}%`} x2={`${(i+1)/24*100}%`} y1="0" y2="100%"/>)}{Array.from({length:7},(_,i)=><line key={'h'+i} x1="0" x2="100%" y1={`${(i+1)/8*100}%`} y2={`${(i+1)/8*100}%`}/>)}</svg><div className="developer-copy"><div><h2 id="developer-heading">AST. Graph. RAG.<span>Understand any repo cleanly.</span></h2><a className="docs-button" href="/my-workspace">Open workspaces<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.1" d="M2.25 7h9.5m0 0L8.357 3.5M11.75 7l-3.393 3.5"/></svg></a></div></div><div className="artwork-wrap"><DeveloperArtwork/></div></div><div className="developer-footer"/></div></section>}
const words='“When I opened RepoMentor on an unfamiliar repo, I mapped the entire architecture in five minutes instead of five days.”'.split(' ');
function Testimonial(){
  const area=useRef(null);const [lit,setLit]=useState(-1);
  useEffect(()=>{let pending=false;function update(){pending=false;const top=area.current.getBoundingClientRect().top;const distance=area.current.offsetHeight-innerHeight;const progress=Math.max(0,Math.min(1,(-top/distance-.1)/.7));setLit(Math.floor(progress*words.length)-1)}function scroll(){if(!pending){pending=true;requestAnimationFrame(update)}}update();addEventListener('scroll',scroll,{passive:true});addEventListener('resize',scroll);return()=>{removeEventListener('scroll',scroll);removeEventListener('resize',scroll)}},[]);
  return <section className="testimonial" aria-label="Developer testimonial"><div ref={area} className="quote-track"><div className="quote-sticky"><svg className="dots" width="100%" height="100%" aria-hidden="true"><defs><pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse"><rect x="5.5" y="5.5" width="1" height="1" fill="currentColor"/></pattern></defs><rect width="100%" height="100%" fill="url(#dots)"/></svg><div className="quote-decoration"/><div className="quote-content"><blockquote>{words.map((word,i)=><span key={i} className={i>lit?'unread':''}>{word} </span>)}</blockquote><p className="author">Aarav Mehta</p><p className="role">Staff Engineer &amp; Open-Source Maintainer</p></div><div className="quote-decoration"/></div></div></section>
}
export default function App(){return <main id="reconstruction"><DeveloperPlatform/><Testimonial/></main>}
