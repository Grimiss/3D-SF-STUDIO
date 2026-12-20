(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.DelometerEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number(v)||0));
  const CONDITIONS=['NEW','OLD','DEGRADED'];

  function headToDelay(head,speed){
    const h=clamp(head),s=clamp(speed/100);
    const tapeSpeed=.62+s*1.38;
    return clamp((.045+h*1.38)/tapeSpeed,.025,1.95);
  }
  function feedbackGain(v){const n=clamp(v/100);return Math.min(.89,.89*Math.pow(n,1.15))}
  function modulationParams(v,speed){
    const n=clamp(v/100),s=clamp(speed/100);
    return {depth:n*.0085,rate:.08+s*.55+n*.42};
  }
  function conditionParams(name){
    const c=CONDITIONS.includes(name)?name:'NEW';
    if(c==='OLD')return {cutoff:9200,drive:1.55,makeup:.88,jitter:.0019,repeatLoss:.975};
    if(c==='DEGRADED')return {cutoff:5600,drive:2.15,makeup:.75,jitter:.0045,repeatLoss:.945};
    return {cutoff:16500,drive:1.12,makeup:.98,jitter:.00045,repeatLoss:.992};
  }
  function envelope(prev,sample,dt){
    const p=Math.max(0,Number(prev)||0),x=Math.max(0,Number(sample)||0),d=Math.max(.001,Math.min(.1,Number(dt)||.016));
    const tau=x>p?.028:.19,a=1-Math.exp(-d/tau);
    return p+(x-p)*a;
  }
  function transient(prevEnv,nextEnv){return Math.max(0,(Number(nextEnv)||0)-(Number(prevEnv)||0))}
  function isActive(send,inputEnv,wetEnv){return clamp(send)>0.0001&&Math.max(Number(inputEnv)||0,Number(wetEnv)||0)>.00045}
  function freshDot(i=0){
    return {x:.22+i*.185,y:.22+i*.145,vx:0,vy:0,env:0,prevEnv:0,wetEnv:0,energy:0,active:false,grabbed:false,trail:[]};
  }
  function stepDot(dot,dt,opt={}){
    const d=Math.max(.001,Math.min(.05,Number(dt)||.016)),out={...dot,trail:Array.isArray(dot.trail)?dot.trail.slice():[]};
    if(out.grabbed)return out;
    const env=clamp(opt.env||0,0,1),tr=clamp(opt.transient||0,0,1),inf=!!opt.inf;
    const tx=clamp(opt.targetX==null?.5:opt.targetX,.06,.94),ty=clamp(opt.targetY==null?.5:opt.targetY,.08,.92);
    const restore=inf?.18:1.7,damp=inf?.10:1.75;
    const phase=Number(opt.phase)||0;
    const audioKick=(env*.22+tr*1.8)*(Number(opt.energyScale)||1);
    out.vx+=((tx-out.x)*restore + Math.sin(phase)*audioKick)*d;
    out.vy+=((ty-out.y)*restore + Math.cos(phase*1.37)*audioKick*.72)*d;
    out.vx*=Math.exp(-d*damp);out.vy*=Math.exp(-d*damp);
    const maxV=inf?1.65:1.25;
    const mag=Math.hypot(out.vx,out.vy);
    if(mag>maxV){out.vx*=maxV/mag;out.vy*=maxV/mag}
    out.x+=out.vx*d;out.y+=out.vy*d;
    const r=.035,bounce=inf?.92:.78;
    if(out.x<r){out.x=r;out.vx=Math.abs(out.vx)*bounce}
    if(out.x>1-r){out.x=1-r;out.vx=-Math.abs(out.vx)*bounce}
    if(out.y<r){out.y=r;out.vy=Math.abs(out.vy)*bounce}
    if(out.y>1-r){out.y=1-r;out.vy=-Math.abs(out.vy)*bounce}
    out.energy=clamp(Math.hypot(out.vx,out.vy)/maxV*.65+env*.7,0,1);
    return out;
  }
  function resolveCollision(a,b){
    const A={...a},B={...b},dx=B.x-A.x,dy=B.y-A.y,dist=Math.hypot(dx,dy),min=.072;
    if(!Number.isFinite(dist)||dist>=min)return [A,B];
    const nx=dist>.00001?dx/dist:1,ny=dist>.00001?dy/dist:0,overlap=(min-(dist||0))/2;
    A.x-=nx*overlap;A.y-=ny*overlap;B.x+=nx*overlap;B.y+=ny*overlap;
    const rel=(B.vx-A.vx)*nx+(B.vy-A.vy)*ny;
    if(rel<0){
      const impulse=-rel*.86;
      A.vx-=impulse*nx;A.vy-=impulse*ny;B.vx+=impulse*nx;B.vy+=impulse*ny;
    }
    for(const o of [A,B]){
      const m=Math.hypot(o.vx,o.vy),max=1.65;if(m>max){o.vx*=max/m;o.vy*=max/m}
      o.x=clamp(o.x,.035,.965);o.y=clamp(o.y,.035,.965);
    }
    return [A,B];
  }
  function pushTrail(trail,point,max=52){
    const arr=Array.isArray(trail)?trail.slice():[];
    const p={x:clamp(point.x),y:clamp(point.y),t:Number(point.t)||0};
    const last=arr[arr.length-1];
    if(!last||Math.hypot(p.x-last.x,p.y-last.y)>.004||p.t-last.t>70)arr.push(p);
    while(arr.length>Math.max(4,max))arr.shift();
    return arr;
  }
  function trimTrail(trail,now,maxAge=1600,max=52){
    return (trail||[]).filter(p=>now-(Number(p.t)||0)<=maxAge).slice(-max);
  }
  function trailAlpha(index,length,feedback=50){
    if(length<=1)return 0;
    const u=(index+1)/length,persist=.55+clamp(feedback/100)*.4;
    return clamp(Math.pow(u,2.0)*persist,0,.95);
  }
  function pointerVelocity(samples,width,height){
    const s=(samples||[]).slice(-5);if(s.length<2)return {vx:0,vy:0};
    const a=s[0],b=s[s.length-1],dt=Math.max(16,Math.min(180,(Number(b.t)||0)-(Number(a.t)||0)));
    const w=Math.max(1,Number(width)||1),h=Math.max(1,Number(height)||1);
    return {vx:clamp((((b.x-a.x)/w)/(dt/1000))*.35,-1.65,1.65),vy:clamp((((b.y-a.y)/h)/(dt/1000))*.35,-1.65,1.65)};
  }
  function perfSample(events,time,key='head'){
    if(!events?.length)return null;
    const t=Math.max(0,Number(time)||0);
    let a=events[0],b=events[events.length-1];
    for(let i=1;i<events.length;i++){if(events[i].t>=t){a=events[i-1];b=events[i];break}}
    if(t>=events[events.length-1].t)return events[events.length-1][key];
    const span=Math.max(1,b.t-a.t),u=clamp((t-a.t)/span);
    const av=Number(a[key])||0,bv=Number(b[key])||0;
    return av+(bv-av)*u;
  }
  return {CONDITIONS,clamp,headToDelay,feedbackGain,modulationParams,conditionParams,envelope,transient,isActive,freshDot,stepDot,resolveCollision,pushTrail,trimTrail,trailAlpha,pointerVelocity,perfSample};
});

