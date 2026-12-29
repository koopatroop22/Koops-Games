import * as THREE from './vendor/three.module.min.js';
import {loadMaterials,material,sharedTextures} from './materials.js';
import {dust} from './immersion.js';
import {TerminalAudio} from './audio.js';
import {Shift,LEVELS,TYPES,shiftClock} from './simulation.js';
import {map as residence} from './maps/residence.js';
import {map as clinic} from './maps/clinic.js';
import {map as depot} from './maps/depot.js';
const MAPS=[residence,clinic,depot].map(m=>({...m,cameras:m.cameras.map(c=>({...c,name:c.name.replace(/^CAM\s*\d+\s*[—–:\-]\s*/i,'').replace(/^([A-Z][A-Z &/.-]+)$/,v=>v.toLowerCase().replace(/\b\w/g,x=>x.toUpperCase()))}))}));
const $=id=>document.getElementById(id);
const storage={get(k,fallback){try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}};
const PREF='nightwatch.preferences.v1',RECORD='nightwatch.records.v1';
const prefs=storage.get(PREF,{sound:true,filters:!matchMedia('(prefers-reduced-motion: reduce)').matches,difficulty:'normal'});
if(!LEVELS[prefs.difficulty])prefs.difficulty='normal';
const QUALITY={battery:{name:'PERFORMANCE',pixel:.75,rate:10,shadow:512},balanced:{name:'BALANCED',pixel:1.1,rate:15,shadow:1024},high:{name:'HIGH',pixel:1.65,rate:24,shadow:1536}};
if(!QUALITY[prefs.quality])prefs.quality='balanced';
if(prefs.motion===undefined)prefs.motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const audio=new TerminalAudio(prefs.sound!==false);
let selected=MAPS[0],difficulty=prefs.difficulty,records=storage.get(RECORD,{});
let renderer=null,environment=null,contactTexture=null,feedList=[],shift=null,currentCam=0,reportCam=0,reportType='',paused=false,active=false,loading=false,helpFromGame=false;
let lastFrame=0,lastHud=0,needRender=true,hideFeedTimer=null,feedSwitchTimer=null,overlayKind='',visibleSize={w:0,h:0},resizeObserver=null,scanStatus='idle';
let drawerOpen=false,hudMinimal=false,quickTimer=null,quickMessageSerial=0,staticSerial=0;
const cameraButtons=[],typeButtons=[];
let lastAnimation=-1,lastShadowRefresh=-1;
function writePrefs(){storage.set(PREF,prefs);}
function refreshPreferences(){
 $('sound-toggle').textContent=prefs.sound!==false?'SOUND ON':'SOUND OFF';$('sound-toggle').setAttribute('aria-pressed',String(prefs.sound!==false));
 $('effects-toggle').textContent=prefs.filters!==false?'FILTERS ON':'FILTERS OFF';$('effects-toggle').setAttribute('aria-pressed',String(prefs.filters!==false));
 document.body.classList.toggle('filters-off',prefs.filters===false);audio.setEnabled(prefs.sound!==false);
 $('quality-select').value=prefs.quality;$('motion-toggle').checked=prefs.motion!==false;
}
function buildMenu(){
 $('network-count').textContent=MAPS.length+' LOCATIONS / '+MAPS.reduce((sum,m)=>sum+m.cameras.length,0)+' CAMERA FEEDS';
 $('map-grid').replaceChildren();
 MAPS.forEach((m,index)=>{
  const card=document.createElement('button');card.type='button';card.className='map-card';card.dataset.map=m.id;card.setAttribute('aria-pressed',String(m===selected));
  const visual=document.createElement('div');visual.className='map-visual';visual.style.backgroundImage='linear-gradient(0deg,#08131022,#08131022),url("./assets/preview-'+m.id+'.webp")';
  visual.innerHTML='<span class="map-id">LOC. '+String(index+1).padStart(2,'0')+'</span><span class="map-badge">'+m.difficulty+'</span><span class="map-camera-count">◉ '+m.cameras.length+' SECURE FEEDS</span>';
  const info=document.createElement('div');info.className='map-info';
  const h=document.createElement('h3');h.textContent=m.title;
  const sub=document.createElement('div');sub.className='map-sub';sub.textContent=m.subtitle;
  const desc=document.createElement('p');desc.textContent=m.description;
  const foot=document.createElement('div');foot.className='map-footer';foot.innerHTML='<span>LOCATION '+String(index+1).padStart(2,'0')+'</span><strong>'+ (m===selected?'SELECTED ✓':'SELECT →')+'</strong>';
  info.append(h,sub,desc,foot);card.append(visual,info);card.onclick=()=>{selected=m;audio.click();updateMenu();};$('map-grid').append(card);
 });
 $('difficulty-options').replaceChildren();
 Object.entries(LEVELS).forEach(([key,level])=>{
  const b=document.createElement('button');b.type='button';b.className='diff';b.dataset.difficulty=key;b.setAttribute('aria-pressed',String(key===difficulty));
  b.innerHTML='<b>'+level.name+'</b><small>'+level.description+'</small><span>'+Math.floor(level.duration/60)+' MIN '+(level.duration%60?String(level.duration%60)+' SEC':'SHIFT')+'</span>';
  b.onclick=()=>{difficulty=key;prefs.difficulty=key;writePrefs();audio.click();updateMenu();};$('difficulty-options').append(b);
 });
 updateMenu();
}
function updateMenu(){
 for(const b of $('map-grid').querySelectorAll('button')){const on=b.dataset.map===selected.id;b.setAttribute('aria-pressed',String(on));b.querySelector('.map-footer strong').textContent=on?'SELECTED ✓':'SELECT →';}
 for(const b of $('difficulty-options').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.difficulty===difficulty));
 $('selected-map').textContent=selected.title;
 const r=records[selected.id+'|'+difficulty];
 $('selected-record').textContent=r?.wins?'BEST: '+r.best+' CORRECTED · '+r.wins+' SUCCESSFUL SHIFT'+(r.wins===1?'':'S'):'NO COMPLETED SHIFTS';
}
function initRenderer(){
 if(renderer)return;
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,QUALITY[prefs.quality].pixel));
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.20;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 renderer.domElement.setAttribute('aria-hidden','true');$('scene-container').append(renderer.domElement);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();if(active){pauseGame();$('overlay-title').textContent='GRAPHICS CONNECTION LOST';$('overlay-body').textContent='The browser lost its 3D rendering context. Return to assignments and try restarting the game.';}});
 // Neutral studio-like reflected panels give metal, glass and polished props
 // physically plausible highlights without downloading external environment art.
 const room=new THREE.Scene();room.background=new THREE.Color(0x252d27);
 function panel(x,y,z,w,h,col,rotation){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide}));
  mesh.position.set(x,y,z);mesh.rotation.set(...rotation);room.add(mesh);
 }
 panel(0,4,0,5,4,0xbabeb0,[-Math.PI/2,0,0]);panel(-4,1,0,3,4,0x728179,[0,Math.PI/2,0]);panel(1,1,-4,3,3,0xc4b9a5,[0,0,0]);panel(3,2,0,1.5,2.3,0x829eb0,[0,-Math.PI/2,0]);panel(0,.1,3.9,4,2,0x373a30,[0,Math.PI,0]);
 const pmrem=new THREE.PMREMGenerator(renderer);try{environment=pmrem.fromScene(room,.025).texture;}finally{pmrem.dispose();}
 room.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
 resizeObserver=new ResizeObserver(()=>resize());resizeObserver.observe($('monitor'));
}
function resize(){
 if(!renderer||!active)return;
 const el=$('scene-container'),w=Math.round(el.clientWidth),h=Math.round(el.clientHeight);
 if(w<1||h<1)return;
 if(w!==visibleSize.w||h!==visibleSize.h){
  visibleSize={w,h};renderer.setSize(w,h,false);
  for(const f of feedList){
   const aspect=w/h,base=f.baseFov||f.camera.fov;
   // Widen vertical FOV on portrait displays so no original 16:9 props
   // are cropped out by the viewport-filling camera.
   f.camera.aspect=aspect;f.camera.fov=Math.min(159,THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(base/2))*Math.max(1,(16/9)/aspect))));
   f.camera.updateProjectionMatrix();
  }
  needRender=true;
 }
}
function humanoid(scene,x,y,z,rotation){
 const root=new THREE.Group();root.position.set(x,y,z);root.rotation.y=rotation||0;scene.add(root);
 const cloth=material('fabric',{color:0x161c1a,roughness:1}),coat=material('fabric',{color:0x262a24,roughness:1}),skin=material('default',{color:0x958f7d,roughness:.85}),black=material('default',{color:0x161a18,roughness:.9});
 function mesh(g,m,x,y,z,sx=1,sy=1,sz=1){let o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;root.add(o);return o;}
 mesh(new THREE.CapsuleGeometry(.17,.55,5,12),coat,0,1.17,0,1.34,1,.69);
 mesh(new THREE.CylinderGeometry(.20,.27,.48,14),coat,0,.88,0,1.0,1,.67);
 for(const side of [-1,1]){
  const leg=mesh(new THREE.CapsuleGeometry(.075,.63,5,12),cloth,side*.095,.47,0,1,1,.95);leg.rotation.z=side*.035;
  mesh(new THREE.SphereGeometry(.10,14,10),black,side*.108,.065,.055,1,.64,1.6);
  const arm=mesh(new THREE.CapsuleGeometry(.063,.55,5,12),coat,side*.285,1.12,0,1,1,.93);arm.rotation.z=side*.11;
  mesh(new THREE.SphereGeometry(.06,12,10),skin,side*.32,.78,.022,.76,1.16,.65);
 }
 mesh(new THREE.CylinderGeometry(.053,.062,.13,12),skin,0,1.49,0);
 mesh(new THREE.SphereGeometry(.135,20,16),skin,0,1.665,0,.84,1.12,.86);
 mesh(new THREE.SphereGeometry(.142,20,14,0,Math.PI*2,0,Math.PI*.60),black,0,1.70,-.014,.93,.96,.94);
 for(const side of [-1,1])mesh(new THREE.SphereGeometry(.014,9,7),black,side*.045,1.69,.103,1,.63,.57);
 mesh(new THREE.SphereGeometry(.018,10,8),skin,0,1.652,.125,.68,.87,1.2);
 root.visible=false;return root;
}
function addContactOcclusion(obj){
 // Contact shadow follows its object. Skip wall-mounted, tabletop, unusually
 // large and transparent groups instead of baking stale anomaly shadows.
 if(!obj.isGroup)return;
 obj.updateWorldMatrix(true,true);
 const bounds=new THREE.Box3().setFromObject(obj),size=bounds.getSize(new THREE.Vector3());
 if(bounds.min.y<-.07||bounds.min.y>.075||size.y<.14||size.y>2.8||size.x>3.2||size.z>3.2||size.x<.13||size.z<.13)return;
 if(!contactTexture){
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');let grad=g.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'rgba(0,0,0,.88)');grad.addColorStop(.50,'rgba(0,0,0,.52)');grad.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=grad;g.fillRect(0,0,128,128);contactTexture=new THREE.CanvasTexture(c);sharedTextures.add(contactTexture);
 }
 const center=bounds.getCenter(new THREE.Vector3());center.y=.011;obj.worldToLocal(center);
 const shadow=new THREE.Mesh(new THREE.PlaneGeometry(size.x*1.3,size.z*1.3),new THREE.MeshBasicMaterial({map:contactTexture,transparent:true,opacity:.31,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
 shadow.rotation.x=-Math.PI/2;shadow.position.copy(center);shadow.userData.noShadow=true;shadow.userData.noReceiveShadow=true;obj.add(shadow);
}
function constructFeed(spec,index){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x101715);
 if(environment){scene.environment=environment;scene.environmentIntensity=.46;}
 const camera=new THREE.PerspectiveCamera(68,16/9,.04,100);camera.position.set(3,2.6,4);camera.lookAt(0,1,0);
 const record={spec,scene,camera,anomalies:[],glitch:false,animations:[],ambient:new Set()};
 let uid=0;
 function add(type,label,target,apply,restore){
  if(!TYPES.some(t=>t.id===type))throw new Error('Unknown anomaly type '+type);
  record.anomalies.push({type,label,target,apply,restore});
 }
 const ctx={THREE,scene,camera,mat:material,
  animate(label,fn){record.animations.push({label,fn});},
  ambience(kind){record.ambient.add(kind);},
  register(label,obj,options={}){
   if(!obj||!obj.isObject3D)throw new Error('Invalid prop '+label);
   addContactOcclusion(obj);const target='object-'+obj.uuid;const pos=obj.position.clone(),rot=obj.rotation.clone(),visible=obj.visible;
   const move=Array.isArray(options.move)?options.move:[.35,0,.2],angle=Number.isFinite(options.rotate)?options.rotate:.35;
   add('OBJECT MISSING',label+' disappeared',target,()=>{obj.visible=false;},()=>{obj.visible=visible;});
   add('OBJECT MOVEMENT',label+' moved',target,()=>{obj.position.set(pos.x+move[0],pos.y+move[1],pos.z+move[2]);obj.rotation.y=rot.y+angle;},()=>{obj.position.copy(pos);obj.rotation.copy(rot);});
  },
  extra(label,obj){addContactOcclusion(obj);obj.visible=false;const target='extra-'+obj.uuid;add('EXTRA OBJECT',label+' appeared',target,()=>{obj.visible=true;},()=>{obj.visible=false;});},
  custom(type,label,apply,restore){add(type,label,'custom-'+(++uid),apply,restore);},
  intruder(x,y,z,rot=0){const o=humanoid(scene,x,y,z,rot);add('INTRUDER','Unidentified figure', 'presence',()=>{o.visible=true;},()=>{o.visible=false;});}
 };
 spec.build(ctx);
 // Small, sparse airborne dust remains ordinary ambient movement, never an anomaly.
 if(selected.id!=='depot'||index!==5)dust(ctx,{count:selected.id==='residence'?22:36,range:selected.id==='depot'?6:3.8,height:2.5});
 const lights=[];scene.traverse(o=>{
  if(o.isMesh){o.receiveShadow=!o.userData.noReceiveShadow;o.castShadow=!o.material?.transparent&&!o.userData.noShadow;}
  if(o.isHemisphereLight)o.intensity*=selected.id==='depot'?.77:.84;
  if(o.isAmbientLight)o.intensity*=.77;
  if(o.isDirectionalLight&&!o.castShadow)o.intensity*=.83;
  if(o.isPointLight||o.isSpotLight||o.isDirectionalLight){
   lights.push(o);if(o.castShadow){o.shadow.mapSize.set(QUALITY[prefs.quality].shadow,QUALITY[prefs.quality].shadow);o.shadow.normalBias=.012;o.shadow.radius=2.2;}
  }
 });
 if(selected.id==='depot')record.ambient.add('ventilation');
 if(selected.id==='residence'&&index===5)record.ambient.add('rain');
 if(lights.length){
  let l=lights.reduce((a,b)=>a.intensity>b.intensity?a:b),power=l.intensity,color=l.color.clone();
  add('LIGHT','Primary lighting failed','lighting',()=>{l.intensity=power*.085;l.color.set(0x8fa5b2);},()=>{l.intensity=power;l.color.copy(color);});
 }
 const camRot=camera.rotation.clone(),camPos=camera.position.clone();
 add('CAMERA MALFUNCTION','Camera signal distorted','camera',()=>{record.glitch=true;},()=>{record.glitch=false;});
 add('CAMERA MALFUNCTION','Camera angle displaced','camera',()=>{camera.rotation.y=camRot.y+.115;camera.rotation.x=camRot.x-.05;camera.position.x=camPos.x+.1;},()=>{camera.rotation.copy(camRot);camera.position.copy(camPos);});
 if(record.anomalies.length<7)console.warn('Few anomalies in',spec.name,record.anomalies.length);
 record.anomalies.forEach((a,i)=>a.id=index+'-'+i);
 record.baseFov=camera.fov;camera.updateProjectionMatrix();return record;
}
function disposeFeeds(){
 const textures=new Set(),materials=new Set(),geometries=new Set();
 for(const feed of feedList)feed.scene.traverse(obj=>{
  if(obj.geometry)geometries.add(obj.geometry);
  const mats=Array.isArray(obj.material)?obj.material:obj.material?[obj.material]:[];
  for(const m of mats){if(!m)continue;materials.add(m);for(const v of Object.values(m)){if(v?.isTexture&&!sharedTextures.has(v)&&v!==environment)textures.add(v);}}
 });
 for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();feedList=[];
}
async function startShift(){
 if(loading)return;loading=true;$('loading').hidden=false;$('loading-text').textContent='Preparing '+selected.title+'…';
 closeOverlay();await audio.activate();
 try{
  initRenderer();await loadMaterials();disposeFeeds();
  // Allow the loading screen to repaint between scene builds.
  for(let i=0;i<selected.cameras.length;i++){
   $('loading-text').textContent='Calibrating camera '+(i+1)+' of '+selected.cameras.length+'…';
   await new Promise(resolve=>setTimeout(resolve,20));
   feedList.push(constructFeed(selected.cameras[i],i));
  }
  currentCam=0;reportCam=0;reportType='';paused=false;active=true;scanStatus='idle';lastFrame=performance.now();document.body.classList.add('watch-active');setHudMinimal(false);setReportDrawer(false,false);resetQuickReport();
  $('menu').hidden=true;$('operations').hidden=false;window.scrollTo(0,0);$('assignment').textContent=selected.title.toUpperCase();$('top-status').textContent='ON DUTY';
  $('report-feedback').textContent='Select a camera and anomaly type.';$('report-feedback').className='report-feedback';$('log').replaceChildren();
  shift=new Shift({difficulty,cameras:feedList,onEvent:handleEvent});
  buildControls();resize();switchCamera(0,false);addLog('Terminal online. Familiarise yourself with each room.');
  audio.startAmbient();updateHUD();needRender=true;lastAnimation=-1;lastShadowRefresh=-1;
 }catch(error){
  console.error(error);active=false;document.body.classList.remove('watch-active','hud-minimal');disposeFeeds();$('menu').hidden=false;$('operations').hidden=true;
  showOverlay('error','Unable to initialise cameras','<p>Nightwatch needs WebGL 2. Try a different browser or enable hardware acceleration, then retry.</p>',[{label:'BACK TO ASSIGNMENTS',action:closeOverlay,primary:true}]);
 }finally{loading=false;$('loading').hidden=true;}
}
function buildControls(){
 const nav=$('cameras');nav.replaceChildren();nav.style.setProperty('--camera-count',String(selected.cameras.length));cameraButtons.length=0;
 const sel=$('report-camera');sel.replaceChildren();
 selected.cameras.forEach((spec,i)=>{
  const button=document.createElement('button');button.type='button';button.className='camera-btn';button.title='Camera '+(i+1)+' / '+spec.name;button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed','false');
  const n=document.createElement('span');n.textContent='CAM '+String(i+1).padStart(2,'0');const label=document.createElement('b');label.textContent=spec.name;button.append(n,label);button.onclick=()=>switchCamera(i);nav.append(button);cameraButtons.push(button);
  const op=document.createElement('option');op.value=String(i);op.textContent='CAM '+String(i+1).padStart(2,'0')+' / '+spec.name;sel.append(op);
 });
 $('report-types').replaceChildren();typeButtons.length=0;
 for(const type of TYPES){
  const b=document.createElement('button');b.type='button';b.className='type-btn';b.title=type.sub;b.setAttribute('aria-pressed','false');b.dataset.type=type.id;
  const icon=document.createElement('i');icon.textContent=type.icon;icon.setAttribute('aria-hidden','true');const label=document.createElement('span');label.textContent=type.label;b.append(icon,label);
  b.onclick=()=>{reportType=type.id;if(shift&&shift.elapsed>=shift.cooldownUntil)scanStatus='idle';audio.click();refreshReport();};$('report-types').append(b);typeButtons.push(b);
 }
 sel.onchange=()=>{reportCam=Number(sel.value);if(shift&&shift.elapsed>=shift.cooldownUntil)scanStatus='idle';refreshReport();};refreshReport();
}
function setHudMinimal(on){
 hudMinimal=!!on;
 document.body.classList.toggle('hud-minimal',hudMinimal);
 $('hud-toggle').setAttribute('aria-pressed',String(hudMinimal));
 $('hud-toggle').querySelector('span').textContent=hudMinimal?'SHOW HUD':'HIDE HUD';
 $('hud-toggle').title=(hudMinimal?'Show':'Hide')+' interface (H)';
 for(const el of document.querySelectorAll('#operations .hud-layer'))el.inert=hudMinimal;
 if(hudMinimal)setReportDrawer(false,false);
}
function setReportDrawer(on,focus=true){
 drawerOpen=Boolean(on&&active&&!paused&&shift?.status==='running');
 if(drawerOpen&&hudMinimal)setHudMinimal(false);
 const drawer=$('report-drawer');
 drawer.classList.toggle('is-open',drawerOpen);
 drawer.inert=!drawerOpen;drawer.setAttribute('aria-hidden',String(!drawerOpen));
 $('open-report').setAttribute('aria-expanded',String(drawerOpen));
 if(drawerOpen){
  if(focus)$('close-report').focus({preventScroll:true});
 }else if(focus&&active&&!hudMinimal)$('open-report').focus({preventScroll:true});
 if(shift)refreshReport();
}
function staticTransition(kind='camera'){
 if(!active)return;
 const monitor=$('monitor');clearTimeout(feedSwitchTimer);
 const serial=++staticSerial;
 monitor.classList.remove('static-burst','static-report','switching');
 void monitor.offsetWidth;
 monitor.classList.add('static-burst');if(kind==='report')monitor.classList.add('static-report');
 feedSwitchTimer=setTimeout(()=>{if(serial===staticSerial)monitor.classList.remove('static-burst','static-report');},kind==='report'?480:350);
 // Short non-musical relay/static sound; existing sound preference controls it.
 audio.click();
}
function resetQuickReport(){
 clearTimeout(quickTimer);quickMessageSerial++;
 $('quick-report').hidden=true;$('quick-report').className='quick-report';
 $('quick-progress').hidden=true;$('quick-progress').querySelector('i').style.width='0%';
}
function quickReport(message,kind='',duration=0){
 clearTimeout(quickTimer);const serial=++quickMessageSerial;
 const el=$('quick-report');el.hidden=false;el.className='quick-report'+(kind?' '+kind:'');
 $('quick-report-text').textContent=message;
 $('quick-progress').hidden=kind!=='pending';
 if(kind!=='pending')$('quick-progress').querySelector('i').style.width='0%';
 if(duration>0)quickTimer=setTimeout(()=>{if(serial===quickMessageSerial)resetQuickReport();},duration);
}
function refreshMonitor(){
 const f=feedList[currentCam];if(!f)return;
 $('monitor').classList.toggle('malfunction',f.glitch);$('feed-quality').textContent=f.glitch?'◌ SIGNAL UNSTABLE':'● SIGNAL OK';$('feed-quality').style.color=f.glitch?'#f0c398':'';
 needRender=true;
}
function switchCamera(i,animate=true){
 if(!active||!feedList.length||paused)return;i=(i+feedList.length)%feedList.length;
 currentCam=i;const f=feedList[i];lastAnimation=-1;audio.setProfile([...f.ambient]);$('feed-id').textContent='CAM '+String(i+1).padStart(2,'0');$('feed-name').textContent=f.spec.name.toUpperCase();$('feed-zone').textContent=f.spec.zone.toUpperCase();
 cameraButtons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
 if(!shift?.pending){reportCam=i;$('report-camera').value=String(i);}
 refreshMonitor();refreshReport();
 if(animate)staticTransition('camera');
}
function addLog(message,kind=''){
 const p=document.createElement('p');p.className=kind;const time=document.createElement('time');time.textContent=shift?shiftClock(shift.elapsed,shift.level.duration):'00:00';p.append(time,document.createTextNode(message));$('log').prepend(p);
 while($('log').children.length>14)$('log').lastElementChild.remove();
}
function feedMessage(message,bad=false){
 const el=$('feed-message');el.textContent=message;el.classList.toggle('bad',bad);el.hidden=false;clearTimeout(hideFeedTimer);hideFeedTimer=setTimeout(()=>el.hidden=true,1800);
}
function setReportFeedback(message,kind=''){
 const el=$('report-feedback');el.textContent=message;el.className='report-feedback'+(kind?' '+kind:'');
}
function refreshReport(){
 if(!shift)return;
 const pending=shift.pending,waiting=shift.elapsed<shift.cooldownUntil;
 $('report').disabled=!reportType||!!pending||waiting||paused||shift.status!=='running';
 const reportMarkup=pending?'ANALYSING… <span>⌁</span>':waiting?'TERMINAL COOLDOWN <span>⌛</span>':'SUBMIT REPORT <span>↗</span>';if($('report').innerHTML!==reportMarkup)$('report').innerHTML=reportMarkup;
 $('report-camera').disabled=!!pending;
 $('open-report-text').textContent=drawerOpen?'CLOSE TERMINAL':pending?'ANALYSING REPORT':waiting?'REPORT COOLDOWN':'REPORT ANOMALY';
 typeButtons.forEach(b=>{b.disabled=!!pending;b.setAttribute('aria-pressed',String(b.dataset.type===reportType));});
 if(scanStatus==='idle'&&reportType)setReportFeedback('Ready to report '+TYPES.find(t=>t.id===reportType)?.label.toLowerCase()+'.');
}
function submitReport(){
 if(!shift||paused||!active)return;
 if(shift.report(reportCam,reportType)){audio.signal('pending');setReportDrawer(false,false);refreshReport();}
}
function handleEvent(e){
 if(e.event==='spawn'){if(e.cam===currentCam)refreshMonitor();}
 else if(e.event==='reportPending'){
  scanStatus='pending';const label='ANALYSING CAM '+String(e.cam+1).padStart(2,'0')+'…';setReportFeedback(label);quickReport(label,'pending');staticTransition('report');$('report-progress').hidden=false;addLog('Report transmitted.');
 }else if(e.event==='reportCorrect'){
  scanStatus='good';setReportFeedback('ANOMALY CONFIRMED / CORRECTED','good');quickReport('✓ CAM '+String(e.cam+1).padStart(2,'0')+' / ANOMALY CORRECTED','good',3600);staticTransition('report');audio.signal('good');
  addLog('CAM '+String(e.cam+1).padStart(2,'0')+' corrected. '+e.label+'.','good');
  $('report-progress').hidden=true;if(e.cam===currentCam){refreshMonitor();feedMessage('SIGNAL RESTORED');}
  reportType='';reportCam=currentCam;$('report-camera').value=String(currentCam);refreshReport();
 }else if(e.event==='reportWrong'){
  scanStatus='bad';setReportFeedback('NO MATCH FOUND / COOLDOWN','bad');quickReport('✕ CAM '+String(e.cam+1).padStart(2,'0')+' / NO MATCH','bad',3500);staticTransition('report');audio.signal('wrong');addLog('Report rejected: no matching anomaly.','bad');
  $('report-progress').hidden=true;if(e.cam===currentCam)feedMessage('NO ANOMALY FOUND',true);reportType='';reportCam=currentCam;$('report-camera').value=String(currentCam);refreshReport();
 }else if(e.event==='critical'){
  audio.signal('critical');addLog('WARNING: containment instability critical.','bad');
 }else if(e.event==='stabilised'){addLog('Containment stabilised.','good');}
 else if(e.event==='end')finishShift(e);
}
function updateHUD(){
 if(!shift||!active)return;const s=shift;
 const clk=shiftClock(s.elapsed,s.level.duration);$('shift-clock').textContent=clk;
 const secs=Math.floor((s.elapsed/s.level.duration*21600)%60);$('feed-timestamp').textContent=clk+':'+String(secs).padStart(2,'0');
 $('time-fill').style.width=(100*s.elapsed/s.level.duration)+'%';$('score').textContent=String(s.correct).padStart(2,'0')+' CORRECTED';
 const critical=s.breachAt!==null,warning=s.active.length>=s.level.limit-1;
 const integrity=$('integrity');integrity.classList.toggle('critical',critical);integrity.classList.toggle('warning',!critical&&warning);
 $('integrity-text').textContent=critical?'CRITICAL':warning?'UNSTABLE':'STABLE';
 $('integrity-note').textContent=critical?'BREACH IN '+Math.max(0,Math.ceil(s.breachAt-s.elapsed))+'s':warning?'UNEXPLAINED ACTIVITY DETECTED':difficulty==='training'?s.active.length+' ACTIVE ANOMALIES':'NETWORK MONITORING';
 const fam=$('familiarise');fam.textContent=s.elapsed<s.level.grace?'ORIENTATION / '+Math.ceil(s.level.grace-s.elapsed)+'s UNTIL WATCH':'OBSERVE EVERY ROOM.';
 if(s.pending){const width=(100*Math.max(0,Math.min(1,(s.elapsed-s.pending.start)/(s.pending.finish-s.pending.start))))+'%';$('report-progress').querySelector('i').style.width=width;$('quick-progress').querySelector('i').style.width=width;}
 else if(s.elapsed>=s.cooldownUntil&&scanStatus==='bad'){$('report-feedback').textContent='Terminal available. Review the cameras.';scanStatus='idle';}
 refreshReport();
}
function finishShift(e){
 paused=true;setReportDrawer(false,false);resetQuickReport();audio.stopAmbient();$('top-status').textContent=e.win?'SHIFT COMPLETE':'BREACH';
 if(e.win){const key=selected.id+'|'+difficulty;const old=records[key]||{wins:0,best:0};records[key]={wins:old.wins+1,best:Math.max(old.best,e.correct)};storage.set(RECORD,records);audio.signal('good');}
 else audio.signal('critical');
 const accuracy=e.correct+e.wrong?Math.round(e.correct/(e.correct+e.wrong)*100):0;
 const body=document.createElement('div');
 const p=document.createElement('p');p.textContent=e.win?'06:00. Your watch is over. The facility remains contained.':'Containment failed. Too many unexplained events remained active. Study the incident review before your next watch.';body.append(p);
 const stats=document.createElement('div');stats.className='results';for(const [v,l] of [[e.correct,'CORRECTED'],[e.wrong,'FALSE REPORTS'],[accuracy+'%','ACCURACY']]){const el=document.createElement('div');el.className='result-stat';const b=document.createElement('b');b.textContent=v;const sm=document.createElement('small');sm.textContent=l;el.append(b,sm);stats.append(el);}body.append(stats);
 const review=document.createElement('div');review.className='incident-review';const label=document.createElement('strong');label.textContent='INCIDENT REVIEW / '+e.total+' TOTAL';review.append(label);
 for(const h of e.history.slice(-20)){const line=document.createElement('p');line.textContent=(h.resolved?'✓ ':'✕ ')+selected.cameras[h.cam].name+' — '+h.label;line.style.color=h.resolved?'#9fceaf':'#e9a18f';review.append(line);}body.append(review);
 showOverlay('result',e.win?'SHIFT COMPLETE':'CONTAINMENT BREACHED',body,[{label:'RETRY SHIFT',action:()=>{endToMenu(false);startShift();},primary:true},{label:'ASSIGNMENTS',action:()=>endToMenu()}]);
}
function showOverlay(kind,title,body,actions){
 overlayKind=kind;$('overlay-kicker').textContent=kind==='result'?'INCIDENT DIVISION / SHIFT REPORT':'NIGHTWATCH TERMINAL';$('overlay-title').textContent=title;
 const target=$('overlay-body');target.replaceChildren();
 if(typeof body==='string')target.innerHTML=body;else target.append(body);
 const list=$('overlay-actions');list.replaceChildren();
 for(const a of actions){const b=document.createElement('button');b.type='button';b.textContent=a.label;b.className=a.primary?'primary':'small-btn';b.onclick=a.action;list.append(b);}
 $('overlay').hidden=false;$('operations').inert=active;$('menu').inert=!active;list.querySelector('button')?.focus({preventScroll:true});
}
function closeOverlay(){$('overlay').hidden=true;$('operations').inert=false;$('menu').inert=false;overlayKind='';}
function pauseGame(){
 if(!active||!shift||shift.status!=='running')return;paused=true;setReportDrawer(false,false);audio.stopAmbient();$('top-status').textContent='WATCH PAUSED';
 showOverlay('pause','WATCH PAUSED','<p>Your shift clock and anomaly activity are suspended.</p><p>Return to surveillance when you are ready. Leaving the assignment ends this shift.</p><p class="pause-hint"><strong>R</strong> report &nbsp; / &nbsp; <strong>H</strong> hide HUD &nbsp; / &nbsp; <strong>1–6</strong> camera &nbsp; / &nbsp; <strong>P</strong> pause</p>',[{label:'RESUME WATCH',primary:true,action:resumeGame},{label:'RETURN TO ASSIGNMENTS',action:()=>endToMenu()}]);
 const tools=document.createElement('div');tools.className='pause-tools';
 const sound=document.createElement('button');sound.type='button';sound.className='small-btn';sound.textContent=prefs.sound!==false?'SOUND ON':'SOUND OFF';sound.onclick=async()=>{await toggleSound();sound.textContent=prefs.sound!==false?'SOUND ON':'SOUND OFF';};
 const filters=document.createElement('button');filters.type='button';filters.className='small-btn';filters.textContent=prefs.filters!==false?'FILTERS ON':'FILTERS OFF';filters.onclick=()=>{toggleFilters();filters.textContent=prefs.filters!==false?'FILTERS ON':'FILTERS OFF';};
 const help=document.createElement('button');help.type='button';help.className='small-btn';help.textContent='CONTROLS';help.onclick=showHelp;
 const quality=document.createElement('button');quality.type='button';quality.className='small-btn';quality.textContent='GRAPHICS: '+QUALITY[prefs.quality].name;quality.onclick=()=>{const keys=Object.keys(QUALITY);setQuality(keys[(keys.indexOf(prefs.quality)+1)%keys.length]);quality.textContent='GRAPHICS: '+QUALITY[prefs.quality].name;};
 const motion=document.createElement('button');motion.type='button';motion.className='small-btn';motion.textContent=prefs.motion?'MOTION ON':'MOTION OFF';motion.onclick=()=>{setMotion(!prefs.motion);motion.textContent=prefs.motion?'MOTION ON':'MOTION OFF';};
 tools.append(sound,filters,quality,motion,help);$('overlay-body').append(tools);refreshReport();
}
function resumeGame(){
 if(!active||!shift||shift.status!=='running')return;paused=false;lastFrame=performance.now();closeOverlay();$('top-status').textContent='ON DUTY';audio.activate().then(()=>audio.startAmbient());refreshReport();
}
function endToMenu(show=true){
 closeOverlay();setReportDrawer(false,false);setHudMinimal(false);resetQuickReport();if(shift)shift.dispose();shift=null;active=false;paused=false;audio.stopAmbient();disposeFeeds();$('operations').hidden=true;$('menu').hidden=false;document.body.classList.remove('watch-active','hud-minimal');$('top-status').textContent='OFF DUTY';$('feed-message').hidden=true;clearTimeout(hideFeedTimer);clearTimeout(feedSwitchTimer);$('monitor').classList.remove('malfunction','switching','static-burst','static-report');updateMenu();window.scrollTo(0,0);if(show)$('start').focus({preventScroll:true});
}
function showHelp(){
 helpFromGame=active;if(active&&shift?.status==='running'){paused=true;setReportDrawer(false,false);audio.stopAmbient();}
 const html='<p>Watch the CCTV feeds and memorise each room during the orientation period. Once the shift begins, familiar objects may move, vanish, be replaced, or change. Doors, lights, pictures and cameras can malfunction; an intruder may appear.</p><p><strong>Normal activity:</strong> ticking clocks, gentle curtain or plant movement, dripping water, rain, equipment displays and small indicator lights are ordinary environmental activity. Only report genuinely abnormal changes. Graphics quality and environmental motion can be adjusted at assignments or in the pause menu.</p><p><strong>Report:</strong> select the camera and anomaly classification, then submit. A correct report removes the anomaly. Incorrect reports trigger a short cooldown and frequent guessing increases instability.</p><p><strong>Survive:</strong> complete your watch until 06:00. If too many anomalies remain active, a breach countdown starts. Correct reports restore stability.</p><p><strong>Controls:</strong> arrows / A and D or 1–6 switch cameras. R opens the incident terminal. H toggles the minimal HUD. P or Escape pauses (Escape first closes an open report terminal). All controls also work by tapping.</p>';
 showOverlay('help','OPERATOR BRIEFING',html,[{label:active?'RESUME WATCH':'CLOSE BRIEFING',primary:true,action:()=>{if(helpFromGame&&shift?.status==='running')resumeGame();else closeOverlay();}}]);
}
$('start').onclick=startShift;$('report').onclick=submitReport;$('pause').onclick=pauseGame;$('help-button').onclick=()=>{if(overlayKind!=='result')showHelp();};
$('open-report').onclick=()=>setReportDrawer(!drawerOpen);
$('close-report').onclick=()=>setReportDrawer(false);
$('previous-camera').onclick=()=>switchCamera(currentCam-1);
$('next-camera').onclick=()=>switchCamera(currentCam+1);
$('hud-toggle').onclick=()=>setHudMinimal(!hudMinimal);
$('fullscreen').onclick=async()=>{
 try{
  if(document.fullscreenElement){await document.exitFullscreen();}
  else if(document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen();}
 }catch(e){console.warn('Full-screen unavailable',e);feedMessage('FULL-SCREEN UNAVAILABLE',true);}
};
document.addEventListener('fullscreenchange',()=>{
 $('fullscreen').title=document.fullscreenElement?'Exit full-screen':'Enter full-screen';
 $('fullscreen').setAttribute('aria-label',$('fullscreen').title);resize();
});
if(!document.fullscreenEnabled)$('fullscreen').hidden=true;
window.addEventListener('resize',resize);
$('brand-home').onclick=e=>{e.preventDefault();if(active&&shift?.status==='running')pauseGame();else endToMenu();};
async function toggleSound(){prefs.sound=prefs.sound===false;writePrefs();refreshPreferences();if(prefs.sound!==false){await audio.activate();if(active&&!paused)audio.startAmbient();}else audio.stopAmbient();}
function toggleFilters(){prefs.filters=prefs.filters===false;writePrefs();refreshPreferences();}
function setQuality(value){if(!QUALITY[value])return;prefs.quality=value;writePrefs();refreshPreferences();if(renderer){renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,QUALITY[value].pixel));for(const f of feedList)f.scene.traverse(o=>{if(o.isLight&&o.castShadow&&o.shadow){o.shadow.map?.dispose();o.shadow.map=null;o.shadow.mapSize.set(QUALITY[value].shadow,QUALITY[value].shadow);}});needRender=true;}}
function setMotion(value){prefs.motion=!!value;writePrefs();refreshPreferences();lastAnimation=-1;needRender=true;}
$('quality-select').onchange=e=>setQuality(e.target.value);$('motion-toggle').onchange=e=>setMotion(e.target.checked);
$('sound-toggle').onclick=toggleSound;$('effects-toggle').onclick=toggleFilters;
document.addEventListener('keydown',e=>{
 if(!active||loading||e.repeat)return;
 const key=e.key.toLowerCase();
 if(e.key==='Escape'){
  e.preventDefault();
  if(overlayKind==='pause'||overlayKind==='help')resumeGame();
  else if(drawerOpen)setReportDrawer(false);
  else if(!paused)pauseGame();
  return;
 }
 if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
 if(key==='p'){e.preventDefault();if(overlayKind==='pause'||overlayKind==='help')resumeGame();else if(!paused)pauseGame();return;}
 if(paused)return;
 if(key==='r'){e.preventDefault();setReportDrawer(!drawerOpen);return;}
 if(key==='h'){e.preventDefault();setHudMinimal(!hudMinimal);return;}
 if(e.key==='ArrowLeft'||key==='a'){e.preventDefault();switchCamera(currentCam-1);}
 else if(e.key==='ArrowRight'||key==='d'){e.preventDefault();switchCamera(currentCam+1);}
 else if(/^[1-9]$/.test(e.key)){const n=Number(e.key)-1;if(n<feedList.length)switchCamera(n);}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&!paused&&shift?.status==='running')pauseGame();});
function loop(t){
 requestAnimationFrame(loop);
 if(!active||!shift)return;
 const dt=lastFrame?Math.min(.25,Math.max(0,(t-lastFrame)/1000)):0;lastFrame=t;
 if(!paused&&shift.status==='running'){shift.step(dt);if(t-lastHud>90){lastHud=t;updateHUD();}}
 const f=feedList[currentCam];
 if(renderer&&f){
  // Only the selected camera is rendered; ambient poses are absolute functions
  // of shift time so unseen feeds naturally progress. Pausing freezes everything.
  const virtual=shift.elapsed/shift.level.duration*21600;
  const animated=!paused&&t-lastAnimation>=(prefs.motion?1000/QUALITY[prefs.quality].rate:1000);
  if(needRender||animated){
   if(animated||needRender){for(const anim of f.animations)anim.fn(prefs.motion?shift.elapsed:0,virtual);}
   if(animated)lastAnimation=t;
   if(needRender||t-lastShadowRefresh>3000){renderer.shadowMap.needsUpdate=true;lastShadowRefresh=t;}
   renderer.render(f.scene,f.camera);needRender=false;
  }
  if(!paused)audio.tick(shift.elapsed);
 }
}
refreshPreferences();buildMenu();requestAnimationFrame(loop);
// Local development diagnostics are not available on the published website.
if(['127.0.0.1','localhost'].includes(location.hostname)&&new URLSearchParams(location.search).has('qa')){
 window.__nightwatchQA={maps:MAPS,selectMap(id){selected=MAPS.find(m=>m.id===id)||selected;updateMenu();},start:startShift,end:endToMenu,camera:switchCamera,
  get shift(){return shift;},get feeds(){return feedList;},get renderer(){return renderer;},
  advance(dt){if(shift){shift.step(dt);updateHUD();needRender=true;}},report,spawn(){if(shift){shift.spawn();updateHUD();}},render(){needRender=true;},
  apply(cam,index){const a=feedList[cam].anomalies[index];a.apply();refreshMonitor();},restore(cam,index){feedList[cam].anomalies[index].restore();refreshMonitor();}
 };
 function report(cam,type){return shift?.report(cam,type);}
}
