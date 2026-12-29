// Pure shift simulation. Rendering, audio and UI are deliberately kept separate.
export const LEVELS = Object.freeze({
  training: { name: 'Orientation', description:'More time to learn each camera', duration:330, grace:32, min:28, max:44, limit:5, warning:14, report:1.8, wrongCooldown:5 },
  normal: { name:'Standard watch', description:'A balanced overnight shift', duration:480, grace:27, min:19, max:33, limit:4, warning:12, report:2.5, wrongCooldown:8 },
  expert: { name:'Containment breach', description:'Frequent anomalies, less tolerance', duration:600, grace:19, min:12, max:24, limit:4, warning:8, report:3.1, wrongCooldown:10 },
});
export const TYPES = Object.freeze([
  {id:'OBJECT MISSING',label:'Object missing',sub:'A familiar item vanished',icon:'−'},
  {id:'OBJECT MOVEMENT',label:'Object movement',sub:'An item changed position',icon:'↔'},
  {id:'EXTRA OBJECT',label:'Extra object',sub:'Something new appeared',icon:'+'},
  {id:'OBJECT CHANGE',label:'Object change',sub:'Size, colour or state changed',icon:'◈'},
  {id:'DOOR',label:'Door / window',sub:'Unexpected open or closed',icon:'▯'},
  {id:'PICTURE',label:'Picture / display',sub:'Artwork or screen altered',icon:'▧'},
  {id:'LIGHT',label:'Lighting',sub:'Unexplained lighting change',icon:'☼'},
  {id:'INTRUDER',label:'Intruder',sub:'An unexplained presence',icon:'♟'},
  {id:'CAMERA MALFUNCTION',label:'Camera malfunction',sub:'Feed shifted or corrupted',icon:'⌁'},
]);

export class Shift {
  constructor({difficulty='normal',cameras,random=Math.random,onEvent=()=>{}}){
    // Expanded installations have more feeds to memorise and patrol.
    // Keep the original settings for four feeds; scale only additional coverage.
    const base=LEVELS[difficulty]||LEVELS.normal,extra=Math.max(0,cameras.length-4);
    this.level={...base,grace:base.grace+6*extra,min:base.min+extra*(difficulty==='expert'?1:1.5),
      max:base.max+extra*(difficulty==='expert'?1.5:2.5),limit:base.limit+(difficulty==='expert'?0:Math.floor(extra/2))};
    this.difficulty=difficulty;this.cameras=cameras;this.random=random;this.onEvent=onEvent;
    this.elapsed=0;this.active=[];this.correct=0;this.wrong=0;this.total=0;this.pending=null;
    this.nextAt=this.level.grace;this.cooldownUntil=0;this.breachAt=null;this.status='running';this.lastCam=-1;this.lastType=null;
    this.history=[];this.recent=[];this.serial=0;
  }
  emit(event,info={}){this.onEvent({event,elapsed:this.elapsed,...info});}
  nextInterval(){
    const progress=this.elapsed/this.level.duration;
    const acceleration=1-progress*.28;
    return (this.level.min+(this.level.max-this.level.min)*this.random())*acceleration;
  }
  spawn(){
    const candidates=[];
    for(let i=0;i<this.cameras.length;i++){
      const events=this.active.filter(a=>a.cam===i);
      if(events.length>=2)continue;
      for(const item of this.cameras[i].anomalies){
        if(events.some(a=>a.item.target===item.target)||events.some(a=>a.item.type===item.type))continue;
        if(this.recent.includes(item))continue;
        candidates.push({cam:i,item});
      }
    }
    if(!candidates.length){
      this.recent=[];
      return false;
    }
    const preferred=candidates.filter(x=>x.cam!==this.lastCam&&x.item.type!==this.lastType);
    const pool=preferred.length?preferred:candidates;
    // Balance camera selection rather than letting rooms with more props
    // dominate the incident schedule.
    const byCamera=new Map();for(const a of pool){if(!byCamera.has(a.cam))byCamera.set(a.cam,[]);byCamera.get(a.cam).push(a);}
    const groups=[...byCamera.values()],group=groups[Math.floor(this.random()*groups.length)];
    const chosen=group[Math.floor(this.random()*group.length)];
    try { chosen.item.apply(); } catch(error) { try{chosen.item.restore();}catch{} console.warn('Anomaly activation failed',error); return false; }
    const active={...chosen,time:this.elapsed,id:++this.serial};
    this.active.push(active);this.history.push({cam:active.cam,type:active.item.type,label:active.item.label,time:active.time,resolved:false,id:active.id});this.total++;
    this.lastCam=chosen.cam;this.lastType=chosen.item.type;this.recent.push(chosen.item);
    if(this.recent.length>12)this.recent.shift();
    this.emit('spawn',{cam:active.cam,active:this.active.length});
    this.checkBreach();return true;
  }
  report(cam,type){
    if(this.status!=='running'||this.pending||this.elapsed<this.cooldownUntil||!Number.isInteger(cam)||cam<0||cam>=this.cameras.length||!TYPES.some(t=>t.id===type))return false;
    this.pending={cam,type,finish:this.elapsed+this.level.report,start:this.elapsed};
    this.emit('reportPending',{cam,type});return true;
  }
  finishReport(){
    const job=this.pending;if(!job)return;
    this.pending=null;
    const match=this.active.find(a=>a.cam===job.cam&&a.item.type===job.type);
    if(match){
      try{match.item.restore();}catch(error){console.warn('Anomaly restore failed',error);}
      this.active.splice(this.active.indexOf(match),1);this.correct++;
      const record=this.history.find(h=>h.id===match.id);if(record)record.resolved=true;
      this.cooldownUntil=this.elapsed+0.45;
      this.emit('reportCorrect',{cam:match.cam,type:match.item.type,label:match.item.label,correct:this.correct});
    }else{
      this.wrong++;
      this.cooldownUntil=this.elapsed+this.level.wrongCooldown;
      this.emit('reportWrong',{cam:job.cam,type:job.type,wrong:this.wrong});
      // Repeated careless guesses destabilise containment; do not reward brute force.
      if(this.wrong%3===0)this.nextAt=Math.min(this.nextAt,this.elapsed+2);
    }
    this.checkBreach();
  }
  checkBreach(){
    if(this.active.length>=this.level.limit){
      if(this.breachAt===null){this.breachAt=this.elapsed+this.level.warning;this.emit('critical',{remaining:this.level.warning});}
    } else if(this.breachAt!==null){this.breachAt=null;this.emit('stabilised');}
  }
  step(dt){
    if(this.status!=='running')return;
    let remaining=Math.max(0,dt);
    // Fixed substeps make grace periods and report ordering reliable even at low FPS.
    while(remaining>0&&this.status==='running'){
      const slice=Math.min(.20,remaining);remaining-=slice;this.elapsed=Math.min(this.level.duration,this.elapsed+slice);
      if(this.pending&&this.elapsed>=this.pending.finish)this.finishReport();
      if(this.elapsed>=this.nextAt&&this.elapsed<this.level.duration){
        this.spawn();this.nextAt=this.elapsed+this.nextInterval();
      }
      this.checkBreach();
      if(this.breachAt!==null&&this.elapsed>=this.breachAt){this.finish(false);break;}
      if(this.elapsed>=this.level.duration){this.finish(true);break;}
    }
  }
  finish(win){
    if(this.status!=='running')return;
    this.status=win?'won':'lost';this.pending=null;this.emit('end',{win,correct:this.correct,wrong:this.wrong,total:this.total,elapsed:this.elapsed,remaining:this.active.length,history:this.history.slice()});
  }
  dispose(){
    for(const a of this.active){try{a.item.restore();}catch{}}
    this.active.length=0;this.pending=null;this.status='closed';
  }
}
export function shiftClock(elapsed,duration){
  const mins=Math.min(360, Math.floor(Math.max(0,elapsed)/duration*360));
  return String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
}
