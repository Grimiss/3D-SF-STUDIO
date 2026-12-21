/* Optional high quality renderer. No audio or instrument state is modified.
 * Basic keeps its original shader and vertex packing.
 */
const studioGraphics=(()=>{
 const key='sf-graphics-quality-v1';
 let backend='webgl',quality='basic',resolution=1,available=true,reason='',fps=0,renderFPS=0,renderMs=0,interval=0,frames=0,renders=0,slow=0,lastDraw=-Infinity,lastCost=0,ambientDirty=false,protectedBefore=false,reduced=false;
 try{quality=['high','audio'].includes(localStorage.getItem(key))?localStorage.getItem(key):'basic'}catch{}
 const choice=document.getElementById('graphicsQuality'),stats=document.getElementById('graphicsStats');
 choice.value=quality;
 function set(value,why=''){
  quality=value==='audio'?'audio':value==='high'&&available?'high':'basic';window.sfPerformance?.mode(quality);
  choice.value=quality;resolution=1;slow=0;reduced=false;lastDraw=-Infinity;reason=why;
  try{localStorage.setItem(key,quality)}catch{}
  try{dirty=true}catch{}
  stats.title=why||'Display FPS, rendered frames per second, frame CPU time and graphics resolution.';
 }
 choice.addEventListener('change',()=>set(choice.value));
 function canvasMode(message){backend='canvas';reason=message;stats.title=message}
 function unsupported(message){available=false;if(quality!=='audio')set('basic',message);choice.querySelector('[value=high]').disabled=true}
 // The audio clock runs independently; visual-only animations must never
 // force a full room rebuild while an audio session is competing for CPU.
 function audioPriority(){return typeof audio!=='undefined'&&audio?.state==='running'}
 function focused(){return typeof immersive!=='undefined'&&!!immersive.active}
 function expensive(){return lastCost>22||renderMs>20||backend==='canvas'&&lastCost>12}
 function ambientAllowed(){return quality!=='audio'&&(!audioPriority()||(!focused()&&!expensive()))}
 function markAmbient(){ambientDirty=true}
 function wantsAmbient(t){return ambientDirty&&ambientAllowed()&&t-lastDraw>=(audioPriority()?125:60)}
 function scale(){if(audioPriority()&&expensive())reduced=true;return Math.min(quality==='high'?resolution:.72,audioPriority()&&reduced?.65:1)}
 function sample(t){
  const protectedNow=audioPriority();
  if(protectedNow!==protectedBefore){protectedBefore=protectedNow;if(!protectedNow)reduced=false;dirty=true}

  if(!interval){interval=t;return}
  frames++;
  if(t-interval<1500)return;
  const seconds=(t-interval)/1000;fps=Math.round(frames/seconds);renderFPS=Math.round(renders/seconds);
  if(quality==='high'&&renders>0&&fps<23&&(renderMs>20||renders>6)){if(++slow>=2&&resolution>.64){resolution=Math.max(.64,resolution-.12);slow=0;dirty=true}}
  else slow=0;
  let latency='';
  // Report only browser estimates; this is not a measured round-trip latency.
  if(typeof audio!=='undefined'&&audio?.state==='running'){
   let n=(audio.baseLatency||0)+(audio.outputLatency||0);if(n)latency=' · audio '+Math.round(n*1000)+' ms est.'
  }
  stats.textContent=fps+' FPS · '+renderFPS+' rendered · '+Math.round(renderMs)+' ms'+(quality==='high'?' · '+Math.round(scale()*100)+'% · '+(backend==='canvas'?'Canvas':'GPU'):'')+(audioPriority()?' · Audio priority'+(!ambientAllowed()?' (ambient paused)':''):'');
  stats.title=(reason?reason+' · ':'')+'Display FPS / actual scene draws / CPU submission time'+latency;
  interval=t;frames=renders=0
 }
 function canDraw(t){
  if(quality==='audio')return false;if(audioPriority())return t-lastDraw>=Math.max(1000/(focused()?15:quality==='basic'?20:30),Math.min(250,lastCost*3))-1;
  return t-lastDraw>=1000/(quality==='basic'?24:backend==='canvas'?20:60)-1
 }
 function drawn(t,ms){lastDraw=t;renders++;lastCost=ms;ambientDirty=false;renderMs=renderMs*.72+ms*.28}
 // Map original surface tags and colours to material families without changing geometry.
 const materialCache=new WeakMap();
 function material(o){
  if(o.pedalRing)return o.em?4:0;
  if(materialCache.has(o))return materialCache.get(o);
  const c=o.initialColor||o.c, g=o.gear?.id||'',r=parseInt(c.slice(1,3),16), green=parseInt(c.slice(3,5),16),b=parseInt(c.slice(5,7),16),max=Math.max(r,green,b),min=Math.min(r,green,b);
  let m=0;
  if(o.fabric||g==='sofa'&&max>55&&max-min<15)m=1;
  else if(o.meter)m=4;
  else if(o.em&&max>90&&max-min>25)m=4;
  else if(!g&&o.p.every(p=>Math.abs(p[0])>3.6)||!g&&o.p.every(p=>p[1]>4.55)||!g&&o.p.every(p=>p[2]<-1.79||p[2]>10.0))m=5;
  else if(r>green*1.14&&green>b*1.08&&r>50&&(g==='coffee'||g==='master'||g==='synth'||g==='microseq'||g==='hifi'||g==='drums'||g==='sampler'||!g)&&!(g==='master'&&o.layer===5))m=2;
  else if(max>104&&max-min<35&&g!=='tree'&&g!=='sofa')m=3;
  else if(max<40&&g&&o.layer>=2)m=7;
  else if((g==='hifi'||g==='master')&&r<33&&green>r*1.2&&b>r*1.1)m=6;
  materialCache.set(o,m);return m
 }
 // The original Canvas fallback also gets a distinct high-quality
 // material path, using cached per-face light estimates and tile detail.
 const faceCache=new WeakMap(),patterns=new Map();let sceneKey='',lights=[];
 const fmt=(r,g,b)=>'rgb('+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v)))).join(',')+')';
 function prepareCanvas(){
  const k=lightColors.join()+intensity.join()+look;
  if(k===sceneKey)return;sceneKey=k;
  lights=[[0,4.18,2.5,6,2.7],[-3.45,3.8,1.35,0,1.25],[3.45,3.8,1.35,1,1.25],[0,3.55,-1.45,2,1.0],[-2.44,1.78,9.21,5,look===6?0:1.9]].map(([x,y,z,j,p])=>({x,y,z,col:color(lightColors[j]).map(v=>v/255*intensity[j]*p)}))
 }
 function canvasColor(o){
  const old=faceCache.get(o);if(old&&old.p===o.p&&old.key===sceneKey&&old.col===o.c)return old;
  const m=material(o),base=color(o.c),a=o.p[0],b=o.p[1],c=o.p[2];
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
  const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
  // Some original faces have reverse winding. Use two-sided room illumination.
  const rgb=[.48,.46,.44];
  for(const light of lights){let dx=light.x-x,dy=light.y-y,dz=light.z-z,d2=dx*dx+dy*dy+dz*dz;
   const d=(.25+.75*Math.abs(nx*dx+ny*dy+nz*dz)/Math.sqrt(d2||1))/(1+.38*d2);for(let i=0;i<3;i++)rgb[i]+=light.col[i]*d}
  let shade=m===4?base:base.map((v,i)=>v*Math.sqrt(rgb[i])*(.84+.16*Math.min(1,Math.max(0,y)/.7)));
  if(m===3)shade=shade.map((v,i)=>v+.055*(255-v));
  const result={p:o.p,key:sceneKey,col:o.c,m,shade};faceCache.set(o,result);return result
 }
 function texture(ctx,m){
  if(patterns.has(m))return patterns.get(m);
  const el=document.createElement('canvas');el.width=el.height=96;const c=el.getContext('2d'),im=c.createImageData(96,96);
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){
   const k=(y*96+x)*4,v=((Math.sin(x*127.1+y*311.7)*43758.5453)%1+1)%1;
   let t=m===1?((x%3===0?1:0)+(y%3===0?1:0))*.16+v*.45:m===3?((Math.sin(y*18.2)+1)*.23+v*.26):m===2?(.5+.28*Math.sin(x*2.7+Math.sin(y*.16)*1.5)+v*.18):v;
   im.data[k]=im.data[k+1]=im.data[k+2]=Math.round(t*255);im.data[k+3]=255
  }
  c.putImageData(im,0,0);const pat=ctx.createPattern(el,'repeat');patterns.set(m,pat);return pat
 }
 function canvasPaint(ctx,o,q,rule){
  const f=canvasColor(o),m=f.m;
  if(m===4){ctx.fillStyle=shade(o);ctx.fill(rule||'nonzero');return}
  let [r,g,b]=f.shade;
  // Graduate significant surfaces only; keep micro-controls inexpensive.
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const [x,y] of q){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)}
  const w=Math.min(W,right)-Math.max(0,left),h=Math.min(H,bottom)-Math.max(0,top);
  if(w>12&&h>12&&w*h>850&&Number.isFinite(left+top+right+bottom)){
   const grad=ctx.createLinearGradient(left,top,right,bottom),a=m===3?.38:m===6?.28:.15;
   grad.addColorStop(0,fmt(r*(1+a)+8,g*(1+a)+7,b*(1+a)+6));
   grad.addColorStop(.28,fmt(r*(1+a*.38),g*(1+a*.38),b*(1+a*.38)));
   grad.addColorStop(.62,fmt(r*.90,g*.90,b*.90));grad.addColorStop(1,fmt(r*.73,g*.73,b*.74));
   ctx.fillStyle=grad;ctx.fill(rule||'nonzero');
   if(w*h>5000&&m!==6){ctx.save();ctx.globalAlpha=m===1?.15:m===2?.11:.055;ctx.globalCompositeOperation='overlay';ctx.fillStyle=texture(ctx,m);ctx.fill(rule||'nonzero');ctx.restore()}
  }else{ctx.fillStyle=fmt(r,g,b);ctx.fill(rule||'nonzero')}
 }
 function canvasPanel(ctx,o,clipped){
  if(!o.image||clipped.length<3)return;
  const q=clipped.map(project),xs=q.map(p=>p[0]),ys=q.map(p=>p[1]),left=Math.min(...xs),top=Math.min(...ys),right=Math.max(...xs),bottom=Math.max(...ys);
  if(!Number.isFinite(left+top+right+bottom)||right-left<35||bottom-top<22)return;
  // Low-opacity reflected light across original face artwork, without
  // touching the source raster or any labels and controls.
  ctx.save();ctx.beginPath();ctx.moveTo(...q[0]);for(const p of q.slice(1))ctx.lineTo(...p);ctx.closePath();
  const g=ctx.createLinearGradient(left,top,right,bottom);
  g.addColorStop(0,'rgba(230,223,210,.085)');g.addColorStop(.24,'rgba(200,218,230,.035)');g.addColorStop(.50,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(15,13,11,.055)');
  ctx.fillStyle=g;ctx.fill();ctx.restore()
 }
 function canvasFloor(ctx,i,q){
  const a=q[0],b=q.reduce((p,v)=>v[1]>p[1]?v:p,q[0]);
  const grad=ctx.createLinearGradient(a[0],a[1],b[0],b[1]),variation=(Math.sin(i*17.3)+1)*.5;
  grad.addColorStop(0,fmt(77+variation*17,55+variation*10,43+variation*8));grad.addColorStop(1,fmt(44+variation*15,30+variation*9,24+variation*7));ctx.fillStyle=grad;ctx.fill();
  ctx.save();ctx.globalAlpha=.075;ctx.globalCompositeOperation='overlay';ctx.fillStyle=texture(ctx,2);ctx.fill();ctx.restore()
 }
 function canvasShadows(ctx){
  for(const g of gear.filter(availableGear)){if(g.id==='drone')continue;
   const center=view([g.x,.016,g.z]);if(center[2]<.15)continue;
   const q=project(center),rx=Math.min(W,focal*g.w*.68/center[2]),ry=Math.min(H,focal*g.d*.30/center[2]);if(rx<2||ry<1||q[0]+rx<0||q[0]-rx>W)continue;
   ctx.save();ctx.translate(...q);ctx.scale(rx,ry);const grd=ctx.createRadialGradient(0,0,0,0,0,1);grd.addColorStop(0,'rgba(0,0,0,.62)');grd.addColorStop(.45,'rgba(0,0,0,.36)');grd.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grd;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
 }
 // No shadow maps or additional scene passes. Low-cost, soft analytic contact
 // shadows, surface microscratches and view-dependent specular lighting.
 function highFragment(){return `#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 wp;varying vec3 col;varying vec2 tex;
uniform bool lettering;uniform sampler2D image;uniform float surface;
uniform vec3 eye;uniform float festive;
uniform vec3 upL,upR,lamp,spotsRGB,led,washL,washR,washFront;
uniform vec4 contacts[12];
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}
vec3 normalAt(){vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));return dot(n,eye-wp)<0.?-n:n;}
vec2 plane(vec3 n){vec3 a=abs(n);return a.y>a.x&&a.y>a.z?wp.xz:a.x>a.z?wp.zy:wp.xy;}
float contact(vec2 p,vec4 rect){vec2 d=max(abs(p-rect.xy)-rect.zw,vec2(0.));return exp(-dot(d,d)*15.);}
vec3 lightAt(vec3 pos,vec3 rgb,vec3 n,vec3 v,float rough,float spec){
 vec3 d=pos-wp;float d2=dot(d,d);vec3 l=d*inversesqrt(max(d2,.001));float ndl=max(0.,dot(n,l));
 float h=max(0.,dot(n,normalize(l+v)));float s=pow(h,mix(90.,7.,rough))*spec*ndl;
 return rgb*(ndl+s)/(1.+d2*.44);
}
void main(){
 vec3 n=normalAt(),v=normalize(eye-wp);vec2 p=plane(n);
 if(lettering){
  vec4 px=texture2D(image,tex);if(px.a<.2)discard;
  if(surface<.5){gl_FragColor=px;return;}
  if(surface>1.5){gl_FragColor=vec4(px.rgb*.96,px.a);return;}
  // Existing graphics assets, labels and layouts remain unchanged. The
  // equipment face acquires a very subtle reflected softbox and glass sheen.
  float r=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.25,.84,.42)))),12.);
  float a=clamp(dot(n,normalize(vec3(.2,.8,.5))),0.,1.);
  vec3 c=px.rgb*(.91+.13*a)+vec3(.11,.10,.08)*r;
  gl_FragColor=vec4(c,px.a);return;
 }
 float m=tex.x;
 float tiny=1.-smoothstep(.007,.036,length(fwidth(p)));
 float grain=(hash(floor(p*390.))-.5)*tiny;
 float rough=.64,spec=.13;
 vec3 base=col;
 bool floorSurface=wp.y<.004&&abs(n.y)>.68;
 if(floorSurface){
  float board=floor(wp.x*5.);float offset=hash(vec2(board,9.));
  vec2 uv=fract(vec2(wp.x*5.,wp.z*.48+offset));
  float seam=smoothstep(.008,.025,min(uv.x,1.-uv.x))*smoothstep(.001,.006,min(uv.y,1.-uv.y));
  float wood=noise(vec2(wp.x*190.,wp.z*3.2))+noise(vec2(wp.x*57.,wp.z*.95))*.6;
  base=vec3(.32,.23,.18)*(.72+.21*hash(vec2(board,floor(wp.z*.48+offset)))+.28*wood)*(.52+.48*seam);
  vec2 rug=abs(wp.xz-vec2(-.39,8.45));float edge=max(rug.x-2.14,rug.y-1.07);
  if(edge<0.){float weave=sin(wp.x*740.)*sin(wp.z*730.)*tiny;base=vec3(.21,.17,.22)*(1.+.13*weave+.17*grain)+vec3(.10,.066,.047)*step(.75,cos(edge*150.))*(1.-step(.14,-edge));rough=.98;spec=.025;}
  else{rough=.47;spec=.24;}
 }else if(m==1.){
  float weave=sin(p.x*650.)*sin(p.y*690.)*tiny;
  base*=1.+.23*grain+.105*weave+.10*(noise(p*44.)-.5);rough=.94;spec=.025;
 }else if(m==2.){
  float g=noise(vec2(p.x*105.,p.y*4.))+noise(vec2(p.x*24.,p.y*.8))*.5;
  base*=.77+.34*g+.095*sin(p.x*215.+noise(p*5.)*6.)*tiny;rough=.43;spec=.21;
 }else if(m==3.){
  float brushed=(hash(vec2(floor(p.y*850.),floor(p.x*11.)))-.5)*tiny;
  base*=1.+.13*brushed+.065*grain;rough=.29;spec=.67;
 }else if(m==5.){
  base*=1.+.07*(noise(p*22.)-.5)+.055*grain;rough=.94;spec=.025;
 }else if(m==6.){
  rough=.15;spec=.7;base*=.94;
 }else if(m==7.){
  base*=1.+.20*grain+.06*(noise(p*65.)-.5);rough=.92;spec=.035;
 }else{
  base*=1.+.12*grain+.045*(noise(p*85.)-.5);rough=.63;spec=.15;
 }
 if(m==4.){
  // Preserve the exact scene palette and live LED meter colours.
  float l=max(base.r,max(base.g,base.b));gl_FragColor=vec4(base*(.87+.18*l),1.);return;
 }
 float corner=min(3.69-abs(wp.x),min(wp.z+1.78,9.98-wp.z));
 float ao=.78+.22*smoothstep(0.,.75,max(0.,corner));
 if(floorSurface){
  float occ=0.;for(int i=0;i<12;i++){occ=max(occ,contact(wp.xz,contacts[i]));}
  ao*=1.-.56*occ;
 }else{
  ao*=.76+.24*smoothstep(0.,.8,wp.y);
  if(abs(wp.x)>3.53)ao*=.90+.10*smoothstep(0.,.5,4.6-wp.y);
 }
 vec3 lin=base*base;
 vec3 ambient=vec3(.30,.30,.32)+.13*vec3(.94,.82,.71)*(1.-max(0.,n.y));
 vec3 illumination=ambient;
 illumination+=lightAt(vec3(0.,4.18,2.5),spotsRGB*2.7+vec3(.24,.23,.21),n,v,rough,spec);
 illumination+=lightAt(vec3(-3.45,3.8,1.35),washL*1.20,n,v,rough,spec);
 illumination+=lightAt(vec3(3.45,3.8,1.35),washR*1.20,n,v,rough,spec);
 illumination+=lightAt(vec3(0.,3.55,-1.45),washFront*.92,n,v,rough,spec);
 illumination+=lightAt(vec3(-2.44,1.78,9.21),lamp*1.8*(1.-festive),n,v,rough,spec);
 float side=smoothstep(3.15,3.64,abs(wp.x)),rise=max(0.,wp.y-1.9);
 float cone=side*smoothstep(1.85,2.0,wp.y)*exp(-rise*.86)*exp(-pow((wp.z+.86)/(.19+.55*rise),2.));
 illumination+=cone*(wp.x<0.?upL:upR)*1.8+led*side*exp(-abs(wp.y-4.26)*4.)*.52;
 // Low intensity display bounce from the wall-mounted drone and console.
 illumination+=vec3(.13,.19,.23)*exp(-dot((wp-vec3(0.,2.05,-.3))*vec3(.62,.95,.8),(wp-vec3(0.,2.05,-.3))*vec3(.62,.95,.8)));
 float reflected=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.22,.93,.29)))),mix(30.,4.,rough));
 float fres=pow(1.-clamp(dot(n,v),0.,1.),4.);
 vec3 sheen=vec3(.48,.44,.38)*(reflected*.14+fres*.022)*spec;
 vec3 lit=lin*illumination*ao+sheen;
 vec3 outc=sqrt(max(lit,vec3(0.)));
 outc=outc/(1.+max(outc-vec3(.86),vec3(0.))*.45);
 gl_FragColor=vec4(clamp(outc,0.,1.),1.);
}`;}
 return {get high(){return quality==='high'},get resolution(){return scale()},get quality(){return quality},set,unsupported,canvasMode,sample,canDraw,drawn,markAmbient,wantsAmbient,ambientAllowed,audioPriority,material,highFragment,prepareCanvas,canvasPaint,canvasPanel,canvasFloor,canvasShadows};
})();
