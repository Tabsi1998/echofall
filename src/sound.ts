let context,master
export let enabled=true,voices=true
export function audio(){
 try{
 if(!context){
  context=new AudioContext();master=context.createGain();master.connect(context.destination)
  const n=context.sampleRate*3,b=context.createBuffer(1,n,context.sampleRate),d=b.getChannelData(0)
  for(let i=0;i<n;i++)d[i]=(Math.random()-.5)*.064
  const src=context.createBufferSource(),filter=context.createBiquadFilter()
  filter.type='lowpass';filter.frequency.value=950;src.buffer=b;src.loop=true;src.connect(filter);filter.connect(master);src.start()
  for(const f of [55,82.4,110.3]){const o=context.createOscillator(),v=context.createGain();v.gain.value=.018;o.frequency.value=f;o.connect(v);v.connect(master);o.start()}
 }
 context.resume();master.gain.value=enabled?.65:0
 }catch{}
}
export function settings(on,speak){enabled=on;voices=speak;if(master)master.gain.value=on?.65:0;if(!speak||!on)window.speechSynthesis?.cancel()}
export function mute(){if(master)master.gain.value=0;window.speechSynthesis?.cancel()}
export function ping(f=550,len=.17){
 if(!context||!master)return
 const o=context.createOscillator(),gain=context.createGain(),t=context.currentTime
 o.connect(gain);gain.connect(master);gain.gain.setValueAtTime(.085,t);gain.gain.exponentialRampToValueAtTime(.0001,t+len)
 o.frequency.value=f;o.start();o.stop(t+len)
}
export function speak(who,line){
 const syn=window.speechSynthesis
 if(!syn||!voices||!enabled)return
 const available=syn.getVoices().filter(v=>v.localService&&v.lang.startsWith('de'))
 if(!available.length)return
 syn.cancel()
 const u=new SpeechSynthesisUtterance(line);u.lang='de-DE';u.voice=available[who==='Marcus'?1%available.length:0];u.rate=1.02;u.pitch=who==='Marcus'?.86:1.05
 syn.speak(u)
}

// Schritt der Maschine: tiefer, gedämpfter Aufprall, leiser mit Entfernung
export function thud(dist=10){
 if(!context||!master)return
 const t=context.currentTime,v=Math.max(0,1-dist/40)
 if(v<=0)return
 const n=context.sampleRate*.5,b=context.createBuffer(1,n,context.sampleRate),d=b.getChannelData(0)
 for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(n*.12))
 const src=context.createBufferSource(),f=context.createBiquadFilter(),g=context.createGain()
 f.type='lowpass';f.frequency.value=180;src.buffer=b;src.connect(f);f.connect(g);g.connect(master)
 g.gain.setValueAtTime(.9*v*v,t);src.start(t)
 const o=context.createOscillator(),og=context.createGain();o.frequency.setValueAtTime(70,t);o.frequency.exponentialRampToValueAtTime(32,t+.35)
 og.gain.setValueAtTime(.35*v*v,t);og.gain.exponentialRampToValueAtTime(.0001,t+.4);o.connect(og);og.connect(master);o.start(t);o.stop(t+.45)
}
