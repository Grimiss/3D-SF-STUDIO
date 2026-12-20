/* Procedural algorithm identity artwork. Visual-only: no audio or physics state writes. */
(function(root){'use strict';
const TAU=Math.PI*2;
const palettes={DELAY:['#21090e','#4b151d','#ff596a','#ffb0a3'],REVERB:['#071b13','#123d2a','#53f3a0','#c5ffe0'],MODULATION:['#081326','#142f51','#52baff','#c3ddff'],TEXTURE:['#201807','#49350d','#f4bb43','#fff0a2'],EMPTY:['#171717','#303030','#888','#bbb']};
const keys=['MULTI-DELAY','DELOMETER','MIKROSEQ DELAY','MODULATED HALL','SPRING REVERB','GLOBAL HALL IR','DREAM DATTORRO','CHORUS','PHASER','FLANGER','TREMOLO','FILTOSCILL','TAPE SATURATION','COMPRESSOR','MORPHOSCOPE','TAPE SYNTH SIMULATION','LO-FI'];
const cache=new Map();
function geometry(key){if(cache.has(key))return cache.get(key);const lines=[];const curve=(n,fn,alpha=1)=>{const pts=[];for(let i=0;i<=n;i++)pts.push(fn(i/n));lines.push({pts,alpha});};
const wave=(t,k,p=0)=>Math.sin(TAU*k*t+p);
switch(key){
case 'MULTI-DELAY':for(let j=0;j<19;j++)curve(100,t=>[.08+.84*t,.5+(j-9)*.018+.25*Math.exp(-2.1*t)*wave(t,4,j*.13)*Math.exp(-Math.pow(Math.sin(Math.PI*t*3),2)*.7)],.75-j*.018);break;
case 'DELOMETER':for(let j=0;j<20;j++)curve(120,t=>{const a=TAU*t;return [.5+(.30+j*.004)*Math.cos(a)+.07*Math.cos(3*a+j*.09),.5+(.16+j*.004)*Math.sin(a)+.08*Math.sin(2*a+j*.09)];},.65);break;
case 'MIKROSEQ DELAY':for(let j=0;j<18;j++)curve(100,t=>[.07+.86*t,.5+(j-8.5)*.022+.22*Math.exp(-1.6*t)*wave(t,3,j*.21)*Math.pow(Math.abs(wave(t,1.5)),.5)],.65);break;
case 'MODULATED HALL':for(let j=0;j<22;j++)curve(100,t=>{const a=TAU*t,r=.08+j*.016;return [.5+r*Math.cos(a)*(1+.09*Math.sin(4*a+j*.4)),.51+r*.78*Math.sin(a)+.05*Math.sin(3*a+j*.22)];},.45+j*.015);break;
case 'SPRING REVERB':for(let j=0;j<20;j++)curve(140,t=>[.10+.80*t+.035*wave(t,11,j*.13),.50+(.13+j*.005)*wave(t,11,j*.15)*(.6+.4*Math.sin(Math.PI*t))],.65);break;
case 'GLOBAL HALL IR':for(let j=0;j<20;j++)curve(100,t=>{const a=TAU*t,r=.10+j*.015;return [.5+r*Math.cos(a),.48+r*.65*Math.sin(a)+.12*Math.cos(a)*Math.sin(a)];},.65);break;
case 'DREAM DATTORRO':for(let j=0;j<24;j++)curve(120,t=>[.5+.34*Math.sin(TAU*t+j*.075),.5+.28*Math.sin(TAU*2*t+j*.16)],.54);break;
case 'CHORUS':for(let j=0;j<21;j++)curve(100,t=>[.07+.86*t,.5+(j-10)*.014+.19*wave(t,2.25,j*.12)+.045*wave(t,4.5,j*.2)],.6);break;
case 'PHASER':for(let j=0;j<24;j++)curve(100,t=>[.5+.34*wave(t,1,j*.065),.5+.32*wave(t,2,j*.18)],.6);break;
case 'FLANGER':for(let j=0;j<22;j++)curve(100,t=>[.07+.86*t,.5+(j-10.5)*.027*(.23+.77*Math.pow(Math.cos(TAU*t),2))+.09*wave(t,2,j*.1)],.65);break;
case 'TREMOLO':for(let j=0;j<19;j++)curve(120,t=>[.06+.88*t,.5+(j-9)*.035*(.50+.45*wave(t,2))+.045*wave(t,9,j*.07)],.65);break;
case 'FILTOSCILL':for(let j=0;j<22;j++)curve(100,t=>[.07+.86*t,.78-.53*Math.exp(-Math.pow((t-.50-(j-10)*.008)/(.08+j*.008),2))+(j-10)*.012],.65);break;
case 'TAPE SATURATION':for(let j=0;j<21;j++)curve(120,t=>[.07+.86*t,.5+.32*Math.tanh((1.1+j*.14)*wave(t,1.5,j*.028))+(j-10)*.006],.62);break;
case 'COMPRESSOR':for(let j=0;j<21;j++)curve(100,t=>[.08+.84*t,.5+(j-10)*.031*(.25+.75*Math.exp(-Math.pow((t-.45)*3,2)))+.045*wave(t,3,j*.1)],.62);break;
case 'TAPE SYNTH SIMULATION':for(let j=0;j<20;j++)curve(120,t=>[.08+.84*t,.5+(j-9.5)*.016+.23*wave(t,3,j*.14)+.018*wave(t,31,j*.4)],.58);break;
case 'LO-FI':for(let j=0;j<20;j++)curve(120,t=>[.08+.84*t,.5+(j-9.5)*.018+.23*Math.round(wave(t,3,j*.11)*6)/6],.58);break;
case 'MORPHOSCOPE':for(let j=0;j<24;j++)curve(100,t=>{const a=TAU*t,r=.16+j*.007+.065*wave(t,5,j*.4);return [.5+r*Math.cos(a),.5+r*Math.sin(a)];},.54);break;
}cache.set(key,lines);return lines;}
// A bounded local displacement field, strongest just outside the reel. No cumulative distortion.
function warp(x,y,rx,ry){const dx=x-rx,dy=y-ry,r2=dx*dx+dy*dy,g=Math.exp(-r2/.037),twist=.52*g,stretch=1+.65*g;return [rx+stretch*(dx*Math.cos(twist)-dy*Math.sin(twist)),ry+stretch*(dx*Math.sin(twist)+dy*Math.cos(twist))];}
const trackColours=['#d95757','#5ebf75','#5a8fd8','#d6c24f','#d95757','#5ebf75','#5a8fd8','#d6c24f','#aab0b1'];
function auxLayers(key,sends){const lines=geometry(key);if(!lines.length)return [];const count=sends.length===9?9:8;return Array.from({length:count},(_,i)=>{const send=Math.max(0,Math.min(100,Number(sends[i])||0)),source=lines[Math.round(i*(lines.length-1)/(count-1))],base=lines[Math.floor(lines.length/2)],center=.5+((count-1)/2-i)*.018;return {track:i+1,send,colour:send?trackColours[i]:'#777777',width:send?.55+send*.022:.85,alpha:send?.55+send*.0045:.48,pts:base.pts.map(([x,y],j)=>{const q=source.pts[Math.round(j*(source.pts.length-1)/Math.max(1,base.pts.length-1))];return [x+(q[0]-x)*.12,center+(y-.5)*.84+(q[1]-y)*.12];})};});}
function paintAux(ctx,key,sends,rx,ry,w,h){for(const l of auxLayers(key,sends)){ctx.beginPath();for(const [i,pt] of l.pts.entries()){const [x,y]=warp(pt[0],pt[1],rx,ry);if(i)ctx.lineTo(x*w,y*h);else ctx.moveTo(x*w,y*h);}ctx.strokeStyle=l.colour;ctx.globalAlpha=l.alpha;ctx.lineWidth=l.width*w/240;ctx.stroke();}ctx.globalAlpha=1;}
function paint(canvas,key,family,rx,ry,sends){const ctx=canvas.getContext('2d');if(!ctx)return;const w=canvas.width,h=canvas.height,p=palettes[family]||palettes.EMPTY;ctx.clearRect(0,0,w,h);const lines=geometry(key);if(!lines.length)return;ctx.lineJoin='round';ctx.lineCap='round';if(sends){paintAux(ctx,key,sends,rx,ry,w,h);return;}for(const {pts,alpha} of lines){ctx.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=warp(pts[i][0],pts[i][1],rx,ry);if(i)ctx.lineTo(x*w,y*h);else ctx.moveTo(x*w,y*h);}ctx.strokeStyle=p[2];ctx.globalAlpha=alpha*.13;ctx.lineWidth=5*w/240;ctx.stroke();ctx.globalAlpha=alpha*.65;ctx.lineWidth=1.05*w/240;ctx.stroke();ctx.strokeStyle=p[3];ctx.globalAlpha=alpha*.25;ctx.lineWidth=.45*w/240;ctx.stroke();}ctx.globalAlpha=1;}
root.SFScopeArt={palettes,keys,geometry,warp,paint,auxLayers};
})(typeof window==='undefined'?globalThis:window);

