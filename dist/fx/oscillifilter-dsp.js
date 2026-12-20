(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.OscillifilterDSP=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number(v)||0));
  const MODELS=['SCAN','VECTOR','CLIP','SWEEP'];
  function cutoffHz(filter,gesture=0,sensitivity=50){
    const base=clamp(filter/100),sens=.35+clamp(sensitivity/100)*1.65;
    const moved=clamp(base+clamp(gesture,-1,1)*.34*sens);
    return 40+Math.pow(moved,2.15)*17960;
  }
  function linkedResonance(filter,resonance,link,invert){
    if(!link)return clamp(resonance,0,100);
    const f=clamp(filter,0,100);
    return invert?100-f:f;
  }
  function modelParams(model,resonance){
    const r=clamp(resonance/100),m=MODELS.includes(model)?model:'SWEEP';
    if(m==='SCAN')return {stages:2,drive:1.8,asym:.055,comp:.72,q1:.72,q2:.8+20*Math.pow(r,1.35),bass:-10*Math.pow(r,1.5),selfThreshold:.86,selfAmount:.055};
    if(m==='VECTOR')return {stages:2,drive:1.25,asym:.015,comp:.96,q1:.78,q2:.85+14*Math.pow(r,1.2),bass:2.4*Math.pow(r,1.25),selfThreshold:2,selfAmount:0};
    if(m==='CLIP')return {stages:1,drive:2.6,asym:.09,comp:.32,q1:.8+28*Math.pow(r,1.15),q2:0,bass:0,selfThreshold:.72,selfAmount:.085};
    return {stages:2,drive:1,asym:0,comp:1,q1:.707,q2:.8+18*Math.pow(r,1.25),bass:0,selfThreshold:.91,selfAmount:.052};
  }
  function blendGains(blend,enabled=true){
    const b=clamp(blend/100);
    if(!enabled)return {dry:1,wet:0};
    return {dry:Math.cos(b*Math.PI/2),wet:Math.sin(b*Math.PI/2)};
  }
  function gestureAmount(deltaY,height,sensitivity){
    const h=Math.max(1,Number(height)||1),sens=.35+clamp(sensitivity/100)*1.65;
    return clamp((-Number(deltaY||0)/h)*2*sens,-1,1);
  }
  function attackSeconds(v){return .025+clamp(v/100)*.42}
  function timeSeconds(v){const u=clamp(v/100);return .25+Math.pow(u,1.55)*9.75}
  function releaseSeconds(v){return .18+clamp(v/100)*.95}

  function sensitivityScale(v){return .45+clamp(v/100)*1.55}
  function linkedPerformanceResonance(baseResonance,gesture,link,invert,sensitivity=50){
    const base=clamp(baseResonance,0,100);
    if(!link)return base;
    // The gesture state has already absorbed Sensitivity in the 2D impulse engine.
    // Do not scale Sensitivity a second time here.
    const amount=clamp(gesture,-1,1)*34;
    return clamp(base+(invert?-amount:amount),0,100);
  }
  function manualLinkedPair(filter,resonance,changed,newValue,link,invert){
    const f0=clamp(filter,0,100),r0=clamp(resonance,0,100),v=clamp(newValue,0,100);
    if(changed!=='filter'&&changed!=='resonance')return {filter:f0,resonance:r0};
    if(!link)return changed==='filter'?{filter:v,resonance:r0}:{filter:f0,resonance:v};
    // Link means linked MOVEMENT from current positions, not absolute equality.
    // Work in normalized 0..1 parameter space (UI percent here) and preserve the existing offset.
    if(changed==='filter'){
      const delta=(v-f0)/100;
      return {filter:v,resonance:clamp(r0+(invert?-delta:delta)*100,0,100)};
    }
    const delta=(v-r0)/100;
    return {filter:clamp(f0+(invert?-delta:delta)*100,0,100),resonance:v};
  }
  function traceY(index,height,yDisplacement=0){
    const h=Math.max(1,Number(height)||1);
    return (Number(index)+1)*h/5-clamp(yDisplacement,-1,1)*h*.12;
  }
  function traceXOffset(width,xDisplacement=0){
    const w=Math.max(1,Number(width)||1);
    return clamp(xDisplacement,-1,1)*w*.12;
  }
  function segmentHitsHorizontalTrace(prev,curr,traceYValue,tolerance=7){
    if(!prev||!curr)return false;
    const y0=Number(prev.y),y1=Number(curr.y),yt=Number(traceYValue),tol=Math.max(0,Number(tolerance)||0);
    if(!Number.isFinite(y0)||!Number.isFinite(y1)||!Number.isFinite(yt))return false;
    const lo=Math.min(y0,y1)-tol,hi=Math.max(y0,y1)+tol;
    return yt>=lo&&yt<=hi;
  }
  function crossedTraceIndices(prev,curr,traceYs,eligible,tolerance=7){
    const out=[];
    for(let i=0;i<traceYs.length;i++){
      if(eligible&&eligible[i]===false)continue;
      if(segmentHitsHorizontalTrace(prev,curr,traceYs[i],tolerance))out.push(i);
    }
    return out;
  }
  function impulseVectorFromSegment(prev,curr,width,height,sensitivity=50){
    if(!prev||!curr)return {x:0,y:0,energy:0};
    const dx=Number(curr.x)-Number(prev.x),dy=Number(curr.y)-Number(prev.y);
    const dt=Math.max(4,Math.min(120,Number(curr.t)-Number(prev.t)||16));
    const w=Math.max(1,Number(width)||1),h=Math.max(1,Number(height)||1);
    const nx=dx/(w*.34),ny=-dy/(h*.34); // right=+, up=+
    const distance=Math.min(1,Math.hypot(nx,ny));
    const velocityPxPerMs=Math.hypot(dx,dy)/dt;
    const velocity=Math.min(1,velocityPxPerMs/1.45);
    const scale=sensitivityScale(sensitivity);
    const energy=(.10+.38*distance+.78*velocity)*scale;
    const mag=Math.hypot(nx,ny)||1;
    // Horizontal is intentionally restrained versus vertical filter performance.
    const ux=nx/mag,uy=ny/mag;
    return {
      x:clamp(ux*energy*.68,-1.15,1.15),
      y:clamp(uy*energy,-1.35,1.35),
      energy
    };
  }
  function freshPerformanceState(offset={x:0,y:0}){
    const ox=typeof offset==='object'&&offset?Number(offset.x)||0:0;
    const oy=typeof offset==='object'&&offset?Number(offset.y)||0:Number(offset)||0;
    return {x:clamp(ox,-1,1),y:clamp(oy,-1,1),vx:0,vy:0,pendingX:0,pendingY:0,attackLeft:0,inertiaLeft:0};
  }
  function applyPerformanceImpulse(state,impulse,attack,time){
    const st={...state},ix=Number(impulse?.x)||0,iy=Number(impulse?.y)||0;
    const atk=attackSeconds(attack),mom=timeSeconds(time);
    st.pendingX=clamp((Number(st.pendingX)||0)+clamp(ix,-1.15,1.15)*4.0,-5,5);
    st.pendingY=clamp((Number(st.pendingY)||0)+clamp(iy,-1.35,1.35)*4.2,-6,6);
    st.attackLeft=Math.max(st.attackLeft||0,atk);
    st.inertiaLeft=Math.max(st.inertiaLeft||0,mom);
    return st;
  }
  function stepPerformance(state,dt,attack,time,release){
    const st={...state},d=Math.max(0,Math.min(.05,Number(dt)||0));
    if(!d)return st;
    const atk=attackSeconds(attack),rel=releaseSeconds(release);
    const a=1-Math.exp(-d/Math.max(.012,atk));
    if(Math.abs(st.pendingX)>1e-5){const tr=st.pendingX*a;st.vx+=tr;st.pendingX-=tr}
    if(Math.abs(st.pendingY)>1e-5){const tr=st.pendingY*a;st.vy+=tr;st.pendingY-=tr}
    st.attackLeft=Math.max(0,(st.attackLeft||0)-d);
    st.inertiaLeft=Math.max(0,(st.inertiaLeft||0)-d);
    const spring=st.inertiaLeft>0 ? 1.0/(rel*4.2) : 6.2/(rel*rel+rel*.55);
    const damping=st.inertiaLeft>0 ? .55 : 4.6/Math.max(.22,rel);
    st.vx+=(-spring*st.x-damping*st.vx)*d;
    st.vy+=(-spring*st.y-damping*st.vy)*d;
    st.x+=st.vx*d; st.y+=st.vy*d;
    if(st.x>1){st.x=1;st.vx=Math.min(0,st.vx)*.35}
    if(st.x<-1){st.x=-1;st.vx=Math.max(0,st.vx)*.35}
    if(st.y>1){st.y=1;st.vy=Math.min(0,st.vy)*.35}
    if(st.y<-1){st.y=-1;st.vy=Math.max(0,st.vy)*.35}
    const done=st.inertiaLeft<=0&&Math.abs(st.x)<.0005&&Math.abs(st.y)<.0005&&Math.abs(st.vx)<.002&&Math.abs(st.vy)<.002&&Math.abs(st.pendingX)<.002&&Math.abs(st.pendingY)<.002;
    if(done){st.x=st.y=st.vx=st.vy=st.pendingX=st.pendingY=0}
    return st;
  }
  function effectiveWetPan(baseTrackPan,xOffset){
    // Track/AUX audio is already post-pan. This is a temporary wet-only spatial offset around that inherited position.
    const base=clamp((Number(baseTrackPan)||0)/100,-1,1);
    return clamp(base+clamp(xOffset,-1,1)*.72,-1,1);
  }

  return {MODELS,cutoffHz,linkedResonance,modelParams,blendGains,gestureAmount,attackSeconds,timeSeconds,releaseSeconds,sensitivityScale,linkedPerformanceResonance,manualLinkedPair,traceY,traceXOffset,segmentHitsHorizontalTrace,crossedTraceIndices,impulseVectorFromSegment,freshPerformanceState,applyPerformanceImpulse,stepPerformance,effectiveWetPan};
});

