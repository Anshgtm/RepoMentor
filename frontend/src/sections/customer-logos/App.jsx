import {useEffect,useRef,useState} from 'react';
const stacks=[
  {name:'GitHub',slug:'github',href:'/login'},
  {name:'TypeScript',slug:null,href:'/new'},
  {name:'Python',slug:null,href:'/new'},
  {name:'FastAPI',slug:'fastapi',href:'/new'},
  {name:'React',slug:null,href:'/new'},
  {name:'LangChain',slug:'langchain',href:'/new'},
  {name:'FAISS Vector',slug:null,href:'/new'},
  {name:'PostgreSQL',slug:'postgres',href:'#convert-leads'},
  {name:'Next.js',slug:null,href:'/new'},
  {name:'React Flow',slug:null,href:'#build-pipeline'}
];
function Logo({item}) {
  return (
    <span
      role="img"
      aria-label={item.name}
      style={{
        display:'inline-flex',
        alignItems:'center',
        gap:8,
        fontFamily:'InterDisplay,Inter,sans-serif',
        fontSize:16,
        fontWeight:600,
        letterSpacing:'-0.03em',
        color:'currentColor',
        opacity:0.86
      }}
    >
      <span style={{width:7,height:7,borderRadius:99,background:'currentColor',opacity:0.45}}/>
      {item.name}
    </span>
  );
}
function Arrow(){return <svg className="arrow" width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.1" d="M2.25 7h9.5m0 0L8.357 3.5M11.75 7l-3.393 3.5"/></svg>}
function MobileLogos(){
 const ref=useRef(null); const [cycle,setCycle]=useState(0);
 useEffect(()=>{let timer;const observer=new IntersectionObserver(([entry])=>{clearInterval(timer);if(entry.isIntersecting&&!matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setInterval(()=>{if(document.visibilityState==='visible')setCycle(c=>c+1)},4500)});observer.observe(ref.current);return()=>{observer.disconnect();clearInterval(timer)}},[]);
 return <div ref={ref} className="mobile-grid">{Array.from({length:6},(_,slot)=>{const delay=(Math.floor(slot/2)+slot%2)*.12;return <div className="tile mobile-tile" key={slot}>{cycle>0&&<div key={`out-${cycle}`} className="mobile-logo outgoing" style={{animationDelay:`${delay}s`}}><Logo item={stacks[((cycle-1)*6+slot)%stacks.length]}/></div>}<div key={`in-${cycle}`} className={`mobile-logo ${cycle>0?'incoming':''}`} style={{animationDelay:`${delay+.05}s`}}><Logo item={stacks[(cycle*6+slot)%stacks.length]}/></div></div>})}</div>
}
export default function App(){return <main><section className="customer-logos" aria-label="Supported languages and frameworks"><div className="container"><div className="desktop-grid">{stacks.map(item=>item.slug?<a key={item.name} className="tile story" href={item.href} aria-label={`Analyze ${item.name} projects with RepoMentor`}><Logo item={item}/><Arrow/></a>:<div key={item.name} className="tile"><Logo item={item}/></div>)}</div><MobileLogos/></div></section></main>}
