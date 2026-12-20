(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TapeDSP=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const FORMULATIONS={
    NORMAL:{lowGain:3.8,cutBase:12500,cutDrive:3300,threshold:-22,ratio:3.7,knee:14,attack:.0038,release:.24,sat:.37,satBase:.38,satDrive:1.05,hiss:1.85,makeup:.35},
    CHROME:{lowGain:1.6,cutBase:17500,cutDrive:2200,threshold:-16,ratio:2.6,knee:9,attack:.005,release:.18,sat:.22,satBase:.28,satDrive:.82,hiss:1.15,makeup:.30},
    METAL:{lowGain:0,cutBase:20000,cutDrive:650,threshold:-9,ratio:1.65,knee:6,attack:.0065,release:.14,sat:.09,satBase:.18,satDrive:.58,hiss:.62,makeup:.22}
  };
  function formulation(type='NORMAL',gain=35,enabled=true){const key=String(type).toUpperCase(),cfg=FORMULATIONS[key]||FORMULATIONS.NORMAL,drive=clamp(Number(gain)/100),driveDb=(drive-.35)*12;if(!enabled)return {type:key,drive,lowGain:0,cutoff:20000,dry:1,wet:0,inputGain:1,threshold:0,ratio:1,knee:0,attack:cfg.attack,release:cfg.release,satAmount:0,makeupGain:1,hissMult:1,headroomDb:-cfg.threshold};const amount=Math.max(.18,drive);return {type:key,drive,lowGain:cfg.lowGain,cutoff:cfg.cutBase-drive*cfg.cutDrive,dry:Math.cos(amount*Math.PI/2),wet:Math.sin(amount*Math.PI/2),inputGain:Math.pow(10,driveDb/20),threshold:cfg.threshold,ratio:cfg.ratio,knee:cfg.knee,attack:cfg.attack,release:cfg.release,satAmount:cfg.sat*(cfg.satBase+drive*cfg.satDrive),makeupGain:Math.pow(10,(-driveDb*cfg.makeup)/20),hissMult:cfg.hiss,headroomDb:-cfg.threshold};}
  const CONDITIONS={NEW:{trimDb:0,hp:20,drive:0,print:.0,noise:.0},WORN:{trimDb:-2,hp:35,drive:.035,print:.006,noise:.008},DEGRADED:{trimDb:-4,hp:65,drive:.16,print:.040,noise:.028}};
  function condition(name='NEW',enabled=true){const key=String(name).toUpperCase();const c=CONDITIONS[key]||CONDITIONS.NEW;if(!enabled||key==='NEW')return {name:key,damaged:false,trimGain:1,hp:20,drive:0,print:0,noise:0};return {name:key,damaged:true,trimGain:Math.pow(10,c.trimDb/20),hp:c.hp,drive:c.drive,print:c.print,noise:c.noise};}
  function saturationActive(peak,gain,type='NORMAL',enabled=true){if(!enabled)return false;const f=formulation(type,gain,true);const stress=clamp(Number(peak))*f.inputGain*(1+f.satAmount*2.2);const threshold=type==='METAL'?.88:type==='CHROME'?.72:.58;return stress>threshold;}
  function compressionActive(reductionDb,enabled=true){return !!enabled && Math.abs(Number(reductionDb)||0)>.5;}
  return {FORMULATIONS,CONDITIONS,formulation,condition,saturationActive,compressionActive};
});

