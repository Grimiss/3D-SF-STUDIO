"""Run with Playwright and Chromium after checking out the Drone submodule."""
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from functools import partial
root=Path(os.environ.get("STUDIO_ROOT",Path(__file__).resolve().parents[1]/"dist"))
assert (root/"drone/index.html").is_file()
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
errors=[]

from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
 p=b.new_page()
 p.on('pageerror',lambda e: errors.append(e.stack))
 p.goto(f"http://127.0.0.1:{server.server_port}/")
 p.wait_for_timeout(600)
 print(p.evaluate("typeof bootAudio+' '+typeof inputBus+' '+typeof hardware"))
 p.on('dialog',lambda d:(print('dialog',d.message[:210]),d.accept()))
 p.evaluate("sfTape.open()")
 d=p.frames[-1]
 print(d.url,d.evaluate("typeof dmDeck"))
 print(p.evaluate("""()=>{for(let i=1;i<=4;i++){let o=audio.createOscillator();o.frequency.value=110*i;o.connect(inputBus(i));o.start()}return [sfChannelStrip,document.querySelector('#sfChannelStrip').hidden]}"""))
 print(d.evaluate("""async()=>{state.tos.countIn=false;state.tracks.forEach(t=>t.arm=true);await startTrackRecording();return [state.transport,activeRecorders.size]}"""))
 assert d.evaluate('activeRecorders.size')==4
 p.wait_for_timeout(900)
 print(d.evaluate("""async()=>{await commandStop({skipRamp:true});return trackAudioBuffers.map(b=>b&&[b.length,Math.max(...b.getChannelData(0).slice(5000,15000))])}"""))
 assert d.evaluate('trackAudioBuffers.every(b=>b&&b.getChannelData(0).some(x=>Math.abs(x)>.01))')
 print(d.evaluate("""async()=>{let b=dmDeck.snapshot();await dmDeck.restore(b);return [b.size,trackAudioBuffers.map(b=>b?.length)]}"""))
 p.evaluate("sfTape.save()")
 print(p.evaluate("""()=>{const r=document.querySelector('#sfChannelStrip input');r.value=340;r.dispatchEvent(new Event('input'));return [r.max,meterRows[0].level.value]}"""))
 assert p.evaluate('meterRows[0].level.value')==.34
 assert (p.evaluate("""()=>{let h=sfTape;h.routes[0].id=7;h.routes[1].id=5;h.capture(0);h.capture(1);let a=h.output().gain.value;h.release(0);let b=h.output().gain.value;h.release(1);return [a,b,h.output().gain.value]}"""))==[0,0,1]
 p.evaluate("""()=>{let f=document.querySelector('#dmFollow');f.checked=true;f.onchange();sfTape.clock(250,performance.now(),90)}""")
 p.wait_for_timeout(300)
 assert (d.evaluate("[state.transport,effectiveTapeSpeed()]"))==['PLAYING', 0.75]
 p.evaluate("sfTape.clock(252,performance.now(),90)")
 p.wait_for_timeout(300)
 assert (d.evaluate("[state.transport,effectiveTapeSpeed()]"))==['STOPPED', 0.75]
 p.reload();p.evaluate("sfTape.open()");d=p.frames[-1]
 print(d.evaluate("trackAudioBuffers.map(b=>b&&[b.length,Math.max(...b.getChannelData(0).slice(5000,15000))])"))
 assert d.evaluate('trackAudioBuffers.every(b=>b&&b.getChannelData(0).some(x=>Math.abs(x)>.01))')

 print(d.evaluate("""()=>{document.querySelector('.inputSelect').click();return document.querySelector('#tapePicker').open}"""))
 print(p.evaluate("""()=>{let h=sfTape;let o=audio.createOscillator();o.connect(inputBus(1));o.start();setControl(meterRows[1].level,0);updateStrip();window.probes=[0,1,2,3].map(i=>{h.routes[i]={id:1,fx:!!(i%2),fader:i>1,mix:[1]};let a=audio.createAnalyser();h.tap(i).connect(a);return a});return [meterRows[1].level.value,h.settings()]}"""))
 p.wait_for_timeout(500)
 levels=(p.evaluate("""probes.map(a=>{let v=new Float32Array(2048);a.getFloatTimeDomainData(v);return Math.max(...v)})"""))
 assert min(levels[:2])>.5 and max(levels[2:])<.001
 print(p.evaluate("""()=>{let f=document.querySelector('#dmFollow');f.checked=false;f.onchange();sfTape.clock(250,performance.now(),145);setControl(meterRows[0].level,.56);updateStrip();return sfTape.ratio()}"""))
 p.wait_for_timeout(300)
 assert (d.evaluate("[state.transport,effectiveTapeSpeed()]"))==['STOPPED', 1]
 assert (p.evaluate("document.querySelector('#sfChannelStrip input').value"))=='560'
 print(p.evaluate("""async()=>{await linkLive.onclick();let h=sfTape;let raw=audio.createOscillator();raw.connect(chainFX.wetFX);raw.connect(sendBus);raw.connect(inputBus(2));raw.start();let probes=[6,5,8,9].map((id,i)=>{h.routes[i]={id,fx:id!==6,fader:false,mix:[1,2]};let a=audio.createAnalyser();h.tap(i).connect(a);return a});let t=audio.currentTime,frames=0,peaks=probes.map(()=>0);let start=performance.now();await new Promise(ok=>{function tick(){frames++;probes.forEach((a,i)=>{let v=new Float32Array(2048);a.getFloatTimeDomainData(v);peaks[i]=Math.max(peaks[i],...v)});if(performance.now()-start>2000)ok();else requestAnimationFrame(tick)}tick()});return [frames,performance.now()-start,audio.currentTime-t,peaks]}"""))
 assert not errors,errors
