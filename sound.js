'use strict';
// Original, locally synthesized horror score and spatial sound effects.
let soundCtx=null,masterGain=null,windGain=null,rainGain=null,noiseBuffer=null;
let scoreGain=null,stalkerGain=null,stalkerPan=null,nextBeat=0,nextWhisper=8,nextScore=0,scoreNote=0,nextCreak=12;
function audioStart(){
 if(soundCtx){if(soundCtx.state==='suspended')soundCtx.resume().catch(()=>{});return}
 try{
  soundCtx=new (window.AudioContext||window.webkitAudioContext)();
  let c=soundCtx;
  masterGain=c.createGain();masterGain.gain.value=.55;masterGain.connect(c.destination);
  noiseBuffer=c.createBuffer(1,c.sampleRate*4,c.sampleRate);
  let d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  for(let [freq,vol,which] of [[170,.10,'wind'],[1600,.034,'rain']]){
   let src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
   src.buffer=noiseBuffer;src.loop=true;f.type='lowpass';f.frequency.value=freq;g.gain.value=vol;
   src.connect(f);f.connect(g);g.connect(masterGain);src.start();
   if(which==='wind')windGain=g;else rainGain=g;
  }
  // Slow, detuned minor-second drones form a continuous horror bed.
  scoreGain=c.createGain();scoreGain.gain.value=.09;scoreGain.connect(masterGain);
  let filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=420;filter.Q.value=.8;filter.connect(scoreGain);
  for(let [freq,detune,shape] of [[43.65,-4,'sine'],[46.25,3,'triangle'],[65.41,-6,'sine'],[69.30,5,'triangle']]){
   let o=c.createOscillator(),g=c.createGain(),lfo=c.createOscillator(),lg=c.createGain();
   o.type=shape;o.frequency.value=freq;o.detune.value=detune;g.gain.value=.19;
   lfo.frequency.value=.09+freq*.001;lg.gain.value=.055;lfo.connect(lg);lg.connect(g.gain);
   o.connect(g);g.connect(filter);o.start();lfo.start();
  }
  // Slowly bending upper voices make the score continually change shape.
  for(let [freq,rate,depth] of [[110,.071,4.8],[116.54,.093,5.2],[164.81,.047,3.7]]){
   let voice=c.createOscillator(),bend=c.createOscillator(),amount=c.createGain(),level=c.createGain();
   voice.type='triangle';voice.frequency.value=freq;bend.frequency.value=rate;amount.gain.value=depth;level.gain.value=.055;
   bend.connect(amount);amount.connect(voice.frequency);voice.connect(level);level.connect(filter);voice.start();bend.start();
  }
  // The Stalker's breath and low growl swell with proximity.
  stalkerPan=c.createStereoPanner();stalkerPan.connect(masterGain);
  stalkerGain=c.createGain();stalkerGain.gain.value=0;stalkerGain.connect(stalkerPan);
  let breath=c.createBufferSource(),bf=c.createBiquadFilter();
  breath.buffer=noiseBuffer;breath.loop=true;bf.type='bandpass';bf.frequency.value=340;bf.Q.value=1.8;
  breath.connect(bf);bf.connect(stalkerGain);breath.start();
  let growl=c.createOscillator(),gg=c.createGain(),gf=c.createBiquadFilter();
  growl.type='sawtooth';growl.frequency.value=38;gg.gain.value=.16;gf.type='lowpass';gf.frequency.value=150;
  growl.connect(gf);gf.connect(gg);gg.connect(stalkerGain);growl.start();
 }catch(e){}
}
function audioTone(freq,end,dur,level,dest,shape='sine'){
 if(!soundCtx||!dest)return;
 let c=soundCtx,t=c.currentTime,o=c.createOscillator(),g=c.createGain();
 o.type=shape;o.frequency.setValueAtTime(freq,t);
 if(end)o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level),t+.018);
 g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(dest);o.start(t);o.stop(t+dur+.02);
}
function noiseFx(freq,q,dur,level,dest,endFreq=null,delay=0){
 if(!soundCtx||!noiseBuffer)return;
 let c=soundCtx,t=c.currentTime+delay,src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
 src.buffer=noiseBuffer;f.type='bandpass';f.frequency.setValueAtTime(freq,t);f.Q.value=q;
 if(endFreq)f.frequency.exponentialRampToValueAtTime(endFreq,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level),t+Math.min(.05,dur*.18));
 g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 src.connect(f);f.connect(g);g.connect(dest);src.start(t,Math.random()*2,dur+.02);
}
function audioFx(kind,pan=0,volume=1){
 if(!soundCtx)return;
 let p=soundCtx.createStereoPanner();p.pan.value=MC.clamp(pan,-1,1);p.connect(masterGain);
 let v=MC.clamp(volume,0,1.4);
 if(kind==='step'){
  audioTone(110,38,.19,.52*v,p);
  noiseFx(1050,1.1,.14,.48*v,p,320);
  noiseFx(640,1,.10,.18*v,p,260,.075);
 }else if(kind==='heartbeat'){
  audioTone(63,32,.18,.45*v,p);noiseFx(110,1,.13,.14*v,p);
  audioTone(54,30,.19,.34*v,p);
 }else if(kind==='stalker'){
  audioTone(85,29,.82,.32*v,p,'triangle');
  noiseFx(650,2,.92,.66*v,p,170);
  noiseFx(1800,4,.58,.28*v,p,390,.10);
 }else if(kind==='wardrobeHide'){
  noiseFx(610,7,.85,.66*v,p,170);audioTone(116,60,.43,.20*v,p,'triangle');
  noiseFx(1400,1,.32,.24*v,p,480,.35);
 }else if(kind==='bedHide'){
  noiseFx(370,5,.72,.54*v,p,145);audioTone(92,42,.27,.28*v,p,'triangle');
  noiseFx(880,1,.42,.28*v,p,330,.14);
 }else if(kind==='clothHide'){
  noiseFx(950,1,.65,.50*v,p,300);audioTone(83,38,.20,.23*v,p);
 }else if(kind==='door'){
  noiseFx(580,5,.67,.50*v,p,190);audioTone(102,48,.22,.18*v,p);
 }else if(kind==='whisper'){
  noiseFx(1150,3,1.7,.20*v,p,620);noiseFx(2100,4,1.2,.10*v,p,950,.18);
 }else if(kind==='scare'){
  // Layered, bounded effects. The master volume setting controls the level.
  audioTone(158,43,.82,.30*v,p,'triangle');audioTone(420,103,.67,.14*v,p,'sine');
  audioTone(447,116,.72,.12*v,p,'triangle');noiseFx(1450,2,.64,.38*v,p,310);
  noiseFx(680,5,.94,.28*v,p,220,.10);
 }else if(kind==='ward'){
  audioTone(260,520,.45,.18*v,p,'sine');audioTone(390,195,.85,.12*v,p,'triangle');
  noiseFx(850,2,.5,.18*v,p,320);
 }else{
  audioTone(580,370,.18,.18*v,p);noiseFx(1600,2,.13,.15*v,p,700);
 }
}
function audioTick(dist,playing,hidden,vol,pan=0,music=55){
 if(!soundCtx)return;
 let c=soundCtx,t=c.currentTime,near=playing?MC.clamp((17-dist)/15,0,1):0;
 masterGain.gain.setTargetAtTime(vol/100*.82,t,.15);
 windGain.gain.setTargetAtTime(playing?.10:.06,t,.3);rainGain.gain.setTargetAtTime(playing?.035:.018,t,.3);
 scoreGain.gain.setTargetAtTime(music/100*(playing?.34:.18),t,.5);
 stalkerGain.gain.setTargetAtTime(near*near*.48,t,.25);
 stalkerPan.pan.setTargetAtTime(MC.clamp(pan,-1,1),t,.15);
 if(playing&&near>.16&&t>nextBeat){
  audioFx('heartbeat',0,near*(hidden?1.1:.85));nextBeat=t+MC.mix(1.0,.32,near);
 }
 if(playing&&near>.3&&Math.random()<.007*(near+.2))audioFx('stalker',pan,near);
 if(t>nextWhisper&&playing){audioFx('whisper',Math.random()*2-1,.65);nextWhisper=t+12+Math.random()*17}
 if(playing&&t>nextCreak){
  noiseFx(310,9,2.3,.20,scoreGain,160);noiseFx(780,7,1.5,.10,scoreGain,410,.35);
  nextCreak=t+9+Math.random()*13;
 }
 // Sparse detuned bell notes over the drone, with long decays.
 if(t>nextScore){
  let notes=[220,207.65,164.81,196,185,164.81,146.83,155.56,233.08,185],f=notes[scoreNote++%notes.length];
  audioTone(f,f*.989,3.1,.23,scoreGain,'sine');audioTone(f*2.01,f*1.98,2.1,.085,scoreGain,'sine');
  nextScore=t+1.8+Math.random()*3.2;
 }
}
