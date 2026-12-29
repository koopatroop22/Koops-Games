// Original non-musical terminal sounds: soft filtered noise, short beeps and relay clicks.
export class TerminalAudio {
 constructor(enabled=true){this.enabled=enabled;this.ctx=null;this.master=null;this.ambient=null;this.ambientGain=null;this.profile=[];this.lastTick=-1;this.layers=[];}
 async activate(){
  if(!this.enabled)return;
  try{
   if(!this.ctx){this.ctx=new (window.AudioContext||window.webkitAudioContext)();this.master=this.ctx.createGain();this.master.gain.value=.34;this.master.connect(this.ctx.destination);}
   if(this.ctx.state==='suspended')await this.ctx.resume();
  }catch{}
 }
 setEnabled(value){this.enabled=value;if(this.master)this.master.gain.value=value?.34:0;if(value&&this.ctx)this.activate();}
 startAmbient(){
  if(!this.ctx||this.ambient||!this.enabled)return;
  const ac=this.ctx,n=ac.sampleRate*2,buf=ac.createBuffer(1,n,ac.sampleRate),arr=buf.getChannelData(0);
  let prev=0;for(let i=0;i<n;i++){prev=.98*prev+.02*(Math.random()*2-1);arr[i]=prev*2.2;}
  const source=ac.createBufferSource();source.buffer=buf;source.loop=true;
  const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=360;
  const g=ac.createGain();g.gain.value=.13;source.connect(f).connect(g).connect(this.master);source.start();
  this.ambient=source;this.ambientGain=g;this.ambientFilter=f;this.applyProfile();
 }
 setProfile(profile){this.profile=profile;this.lastTick=-1;this.applyProfile();}
 applyProfile(){
  if(!this.ambient||!this.ctx)return;const a=this.ctx,t=a.currentTime;
  this.ambientFilter.frequency.setTargetAtTime(this.profile.includes('rain')?720:this.profile.includes('ventilation')?270:185,t,.22);
  this.ambientGain.gain.setTargetAtTime(this.profile.includes('ventilation')?.20:this.profile.includes('rain')?.22:.10,t,.2);
  this.stopLayers();
  if(this.profile.includes('appliance')||this.profile.includes('ventilation')){
   const osc=a.createOscillator(),gain=a.createGain();osc.type='sine';osc.frequency.value=this.profile.includes('appliance')?50:70;gain.gain.value=0;gain.gain.setTargetAtTime(.018,t,.3);osc.connect(gain).connect(this.master);osc.start();this.layers.push({source:osc,gain});
  }
  if(this.profile.includes('rain')){
   const b=a.createBuffer(1,a.sampleRate*3,a.sampleRate),v=b.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1;const src=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain();src.buffer=b;src.loop=true;filter.type='bandpass';filter.frequency.value=1700;filter.Q.value=.65;gain.gain.value=0;gain.gain.setTargetAtTime(.025,t,.3);src.connect(filter).connect(gain).connect(this.master);src.start();this.layers.push({source:src,gain});
  }
 }
 stopLayers(){if(this.ctx){const t=this.ctx.currentTime;for(const layer of this.layers){try{layer.gain.gain.setTargetAtTime(0,t,.07);layer.source.stop(t+.3)}catch{}}}this.layers=[];}
 stopAmbient(){if(this.ambient){try{this.ambient.stop()}catch{}this.ambient=null;}this.stopLayers();}
 tick(elapsed){
  if(!this.enabled||!this.ctx||!this.ambient||!this.profile.includes('clock'))return;const n=Math.floor(elapsed);if(n===this.lastTick)return;this.lastTick=n;
  // Mechanical tick, not a tone or a musical pattern.
  const a=this.ctx,b=a.createBuffer(1,Math.floor(a.sampleRate*.024),a.sampleRate),v=b.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=(Math.random()*2-1)*Math.exp(-9*i/v.length);
  const src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();src.buffer=b;f.type='bandpass';f.frequency.value=1300;f.Q.value=1.6;g.gain.value=.045;src.connect(f).connect(g).connect(this.master);src.start();
 }
 tone(freq=500,duration=.1,volume=.10,kind='sine'){
  if(!this.enabled||!this.ctx||this.ctx.state==='suspended')return;
  const a=this.ctx,o=a.createOscillator(),g=a.createGain(),t=a.currentTime;o.type=kind;o.frequency.value=freq;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g).connect(this.master);o.start();o.stop(t+duration+.01);
 }
 click(){
  if(!this.enabled||!this.ctx)return;let a=this.ctx,b=a.createBuffer(1,Math.floor(a.sampleRate*.08),a.sampleRate),v=b.getChannelData(0);
  for(let i=0;i<v.length;i++)v[i]=(Math.random()*2-1)*Math.exp(-6*i/v.length);
  const s=a.createBufferSource(),g=a.createGain(),f=a.createBiquadFilter();s.buffer=b;g.gain.value=.08;f.type='highpass';f.frequency.value=600;s.connect(f).connect(g).connect(this.master);s.start();
 }
 signal(status){if(status==='good'){this.tone(620,.13,.13);if(this.ctx)setTimeout(()=>this.tone(850,.13,.09),125);}else if(status==='wrong'){this.tone(180,.24,.11,'triangle');}else if(status==='critical'){this.tone(140,.27,.16,'triangle');}else this.tone(410,.09,.08);}
}
