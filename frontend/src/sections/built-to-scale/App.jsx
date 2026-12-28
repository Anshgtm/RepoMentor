import {useEffect,useRef,useState} from 'react';

const metrics=[
  {value:100,suffix:'%',label:'static AST safety (0 code run)'},
  {value:2.8,suffix:'s',decimals:1,label:'avg. repository parse time'},
  {value:100,suffix:'+',label:'modules mapped per workspace'},
  {value:2,suffix:'x',label:'FAISS + BM25 hybrid retrieval'}
];
const points=Array.from({length:121},(_,i)=>{const t=i/120;return `${(1392*t).toFixed(1)} ${(700-700*t**2.4).toFixed(1)}`});
const curve=`M${points.join(' L ')}`;
const cover=`M0 0 L1392 0 L${[...points].reverse().join(' L ')} Z`;
const random=(a,b)=>a+Math.random()*(b-a);
const clamp=x=>Math.max(0,Math.min(1,x));
// Invert the x component of cubic-bezier(0,0,.58,1).
function revealEase(x){let low=0,high=1;for(let i=0;i<20;i++){const t=(low+high)/2;if(1.74*(1-t)*t*t+t*t*t<x)low=t;else high=t}const t=(low+high)/2;return 3*(1-t)*t*t+t*t*t}

function SignalGrid(){
 const host=useRef(null),rays=useRef([]);
 useEffect(()=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  let frame,previous=performance.now(),width=0,height=0,visible=true;
  const resize=new ResizeObserver(([e])=>{width=e.contentRect.width;height=e.contentRect.height});resize.observe(host.current);
  const observer=new IntersectionObserver(([e])=>visible=e.isIntersecting,{rootMargin:'200px'});observer.observe(host.current);
  const spawn=(first=false)=>{const length=random(120,360);return {x:((width/2)%8)+8*Math.floor(random(0,Math.floor(width/8))),length,y:first?random(-length,height):random(height,height+1.5*length),speed:random(.75,1.3)*240,brightness:random(.4,1),wake:first?0:performance.now()+random(260,1500)}};
  let particles=[];
  function tick(now){const dt=Math.min((now-previous)/1000,.05);previous=now;
   if(visible&&width&&height){if(!particles.length)particles=Array.from({length:24},(_,i)=>spawn(i===0));
    particles.forEach((p,i)=>{const el=rays.current[i];if(now<p.wake){el.style.opacity=0;return}p.y-=p.speed*dt;if(p.y+p.length<0){particles[i]=spawn();el.style.opacity=0;return}el.style.transform=`translate3d(${p.x-.5}px,${p.y}px,0) scaleY(${p.length/360})`;el.style.opacity=.55*p.brightness*clamp((height-p.y)/p.length)*clamp((p.y+p.length)/160);});
   }frame=requestAnimationFrame(tick);
  }frame=requestAnimationFrame(tick);return()=>{cancelAnimationFrame(frame);resize.disconnect();observer.disconnect()};
 },[]);
 return <div className="signal-grid" ref={host}><div className="stripes"/>{Array.from({length:24},(_,i)=><i className="ray" key={i} ref={e=>rays.current[i]=e}/>)}</div>
}
function Metric({metric,index,started}){
 const number=useRef(null);
 useEffect(()=>{if(!started)return;let frame;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const start=performance.now()+150+index*100;
 function tick(now){const progress=reduced?1:clamp((now-start)/1000);
 const eased=revealEase(progress);
 number.current.textContent=(metric.value*eased).toFixed(metric.decimals||0)+metric.suffix;
 if(progress<1)frame=requestAnimationFrame(tick);
 }frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[started]);
 return <div className={`metric ${started?'shown':''}`} style={{'--delay':`${150+index*100}ms`}}><p className="value"><span ref={number}>{metric.value}{metric.suffix}</span></p><p className="label">{metric.label}</p></div>
}
export default function App(){
 const section=useRef(null),bottom=useRef(null);const [started,setStarted]=useState(false),[revealed,setRevealed]=useState(false);
 useEffect(()=>{const intro=new IntersectionObserver(([e])=>{if(e.isIntersecting){setStarted(true);intro.disconnect()}},{threshold:.2});intro.observe(section.current);const graph=new IntersectionObserver(([e])=>{if(e.isIntersecting){setRevealed(true);graph.disconnect()}});graph.observe(bottom.current);return()=>{intro.disconnect();graph.disconnect()}},[]);
 return <main><section className="scale-section" id="built-to-scale" ref={section}><div className="scale-inner"><div className={`graph ${revealed?'revealed':''}`} aria-hidden="true"><SignalGrid/><div className="bloom"/><svg viewBox="0 0 1392 760" preserveAspectRatio="none"><path d={cover} fill="white"/></svg><svg viewBox="0 0 1392 760" preserveAspectRatio="none"><path d={curve} className="base-curve"/></svg><svg className="blue-curve" viewBox="0 0 1392 760" preserveAspectRatio="none"><path d={curve}/></svg></div><div className="copy"><p className="badge">Built for real repos</p><h2>Analyze at any scale. <span>Production-grade AST parsing and hybrid RAG for your codebase.</span></h2></div><div className="spacer-first"/><div className="metrics">{metrics.map((metric,index)=><Metric key={metric.label} {...{metric,index,started}}/>)}</div><div className="spacer-last"/><div className="bottom-trigger" ref={bottom}/></div></section></main>
}
