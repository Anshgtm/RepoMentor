import {useEffect, useRef} from 'react';

// Six independent light signals travel along the eight-pixel background grid.
function SignalRays() {
  const host = useRef(null);
  useEffect(() => {
    const node = host.current;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let frame, last = 0, particles = [];
    const random = (a,b) => a + Math.random()*(b-a);
    const clamp = x => Math.max(0,Math.min(1,x));
    function spawn(initial) {
      const length=random(120,360);
      return {x:8*Math.round(random(0,Math.max(1,Math.floor(node.clientWidth/8)))),y:initial?random(-length,node.clientHeight):random(node.clientHeight,node.clientHeight+1.5*length),length,width:random(1,2),brightness:random(.4,1),speed:random(.75,1.3),wake:0};
    }
    function tick(time) {
      const dt=Math.min((time-last)/1000,.05);last=time;
      if (!media.matches) {
        if (!particles.length) particles=Array.from({length:6},()=>spawn(true));
        particles.forEach((p,i)=>{
          const el=node.children[i];
          if(time<p.wake){el.style.opacity=0;return;}
          p.y-=240*p.speed*dt;
          if(p.y+p.length<0){particles[i]={...spawn(false),wake:time+random(260,1500)};el.style.opacity=0;return;}
          el.style.transform=`translate3d(${p.x-p.width/2}px,${p.y}px,0) scaleX(${p.width/2}) scaleY(${p.length/360})`;
          el.style.opacity=(.26*p.brightness*clamp((node.clientHeight-p.y)/p.length)*clamp((p.y+p.length)/160)).toFixed(3);
        });
      } else Array.from(node.children).forEach(e=>e.style.opacity=0);
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[]);
  return <div ref={host} className="signals">{Array.from({length:6},(_,i)=><i key={i}/>)}</div>;
}

export default function App() {
  return <main><section className="final-cta" aria-labelledby="cta-title">
    <div className="pattern-container" aria-hidden="true"><div className="pattern"><div className="stripes"/><SignalRays/></div></div>
    <div className="content-container"><div className="content">
      <h2 id="cta-title">Codebase clarity starts on RepoMentor.</h2>
      <div className="actions">
        <a className="button outline" href="/my-workspace">My workspaces<svg className="mobile-arrow" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2.25 7h9.5m0 0L8.357 3.5M11.75 7l-3.393 3.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"/></svg></a>
        <a className="button primary" href="/new">Analyze a repository</a>
        <form className="mobile-form" onSubmit={e=>{e.preventDefault();const input=e.currentTarget.elements.repo;if(input.value.trim()){window.location.assign('/new');}else{input.setCustomValidity('Please enter a GitHub repository URL.');input.reportValidity();}}}>
          <input name="repo" aria-label="GitHub repository URL" placeholder="https://github.com/owner/repo" onChange={e=>e.target.setCustomValidity('')}/><button className="button primary" type="submit">Analyze repo</button>
        </form>
      </div>
    </div></div>
  </section></main>;
}
