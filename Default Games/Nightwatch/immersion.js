// Normal environmental motion. Animation functions only manipulate their own
// decorative child meshes, never anomaly roots, visibility or restored poses.
import * as THREE from './vendor/three.module.min.js';
const TAU=Math.PI*2;
export function clockFace(ctx,root,r=.24,{anomaly=false,style='house'}={}){
 const T=ctx.THREE,g=new T.Group();g.position.z=.082;root.add(g);
 const face=document.createElement('canvas');face.width=face.height=512;const a=face.getContext('2d');
 a.fillStyle='#d9d5c9';a.fillRect(0,0,512,512);
 const grad=a.createRadialGradient(240,210,30,256,256,255);grad.addColorStop(0,'#eeeae0');grad.addColorStop(1,'#c5c0ae');a.fillStyle=grad;a.fillRect(0,0,512,512);
 a.fillStyle='#292c29';a.lineCap='round';
 for(let i=0;i<60;i++){const ang=i*TAU/60,major=i%5===0;a.beginPath();a.moveTo(256+Math.sin(ang)*(major?214:223),256-Math.cos(ang)*(major?214:223));a.lineTo(256+Math.sin(ang)*240,256-Math.cos(ang)*240);a.lineWidth=major?6:2;a.strokeStyle='#333731';a.stroke();}
 a.font='500 35px Arial';a.textAlign='center';a.textBaseline='middle';for(let i=1;i<=12;i++){let ang=i*TAU/12;a.fillText(i,256+Math.sin(ang)*182,256-Math.cos(ang)*182);}
 a.font='15px Arial';a.fillText(style==='clinic'?'WARD TIME':style==='depot'?'NORTHLINE':'QUARTZ',256,316);
 const tex=new T.CanvasTexture(face);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const disk=new T.Mesh(new T.CircleGeometry(r*.91,48),new T.MeshStandardMaterial({map:tex,roughness:.82,metalness:0}));disk.position.z=-.002;g.add(disk);
 const black=new T.MeshStandardMaterial({color:0x242826,roughness:.5}),red=new T.MeshStandardMaterial({color:0x9d4438,roughness:.48});
 function hand(len,width,depth,mat){let pivot=new T.Group(),o=new T.Mesh(new T.BoxGeometry(width,len,.006),mat);o.position.y=len*.5-.025;pivot.position.z=depth;pivot.add(o);g.add(pivot);return pivot;}
 const hour=hand(r*.56,.018,.009,black),minute=hand(r*.81,.011,.017,black),second=hand(r*.88,.005,.025,red);
 const pin=new T.Mesh(new T.SphereGeometry(.012,12,8),black);pin.position.z=.035;g.add(pin);
 let stopped=false,backward=false,last=0;
 function update(time,virtual){last=virtual;const v=stopped?7200+900:backward?-virtual:virtual;hour.rotation.z=-v/43200*TAU;minute.rotation.z=-v/3600*TAU;second.rotation.z=-Math.floor(v)/60*TAU;}
 update(0,0);ctx.animate('quartz clock',update);
 if(anomaly)ctx.custom('OBJECT CHANGE',style==='depot'?'Clock runs backward':'Wall clock stopped at a different time',()=>{if(style==='depot')backward=true;else stopped=true;update(0,last);},()=>{stopped=backward=false;update(0,last);});
 ctx.ambience('clock');return g;
}
export function sway(ctx,mesh,amplitude=.025,speed=.8,phase=0){
 const x=mesh.rotation.x,z=mesh.rotation.z;
 ctx.animate('gentle fabric or foliage movement',(t)=>{mesh.rotation.x=x+Math.sin(t*speed+phase)*amplitude;mesh.rotation.z=z+Math.sin(t*speed*.59+phase)*amplitude*.42;});
}
export function display(ctx,parent,x,y,z,w,h,kind='status'){
 const T=ctx.THREE,canvas=document.createElement('canvas');canvas.width=384;canvas.height=Math.round(384*h/w);const a=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.36,roughness:.34,metalness:.02});
 const o=new T.Mesh(new T.PlaneGeometry(w,h),mat);o.position.set(x,y,z);o.userData.noShadow=true;parent.add(o);let old=-1;
 function draw(t,virtual){
  const tick=Math.floor(t*2);if(tick===old)return;old=tick;const W=canvas.width,H=canvas.height;
  a.fillStyle='#142826';a.fillRect(0,0,W,H);
  a.fillStyle='#24443d';a.fillRect(0,0,W,H*.18);a.font='bold 21px monospace';a.fillStyle='#b6d8c8';a.textBaseline='middle';a.fillText(kind==='medical'?'SYSTEM / STANDBY':kind==='depot'?'DEPOT / SYSTEM ONLINE':'TERMINAL / NIGHT SHIFT',12,H*.09);
  a.strokeStyle='#355a4c';a.lineWidth=1;for(let i=1;i<7;i++){a.beginPath();a.moveTo(12,H*.2+i*H*.10);a.lineTo(W-12,H*.2+i*H*.10);a.stroke();}
  a.fillStyle='#89af95';a.font='15px monospace';for(let i=0;i<4;i++){const v=(i*37+Math.floor(t/3))%80+12;a.fillText(['LINK','DATA','STATUS','LOG'][i]+' '+String(v).padStart(2,'0')+'  OK',13,H*.31+i*H*.125);a.fillStyle='#78a694';a.fillRect(W*.58,H*.28+i*H*.125,v*W*.0035,5);}
  a.fillStyle='#c1d9c4';a.font='13px monospace';const mins=Math.floor(virtual/60);a.fillText(String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')+'  • CONNECTED',12,H*.92);
  tex.needsUpdate=true;
 }
 draw(0,0);ctx.animate('powered display refresh',draw);return o;
}
export function led(ctx,mesh,phase=0){
 // Material instances are distinct; an indicator must not affect neighbouring props.
 mesh.material=mesh.material.clone();const base=mesh.material.emissiveIntensity||.45;
 ctx.animate('equipment activity light',(t)=>{mesh.material.emissiveIntensity=base*(.72+.28*Math.sin(t*2.3+phase)**2);});
}
export function rainfall(ctx,parent,w,h,z=.106){
 const T=ctx.THREE,c=document.createElement('canvas');c.width=256;c.height=256;const a=c.getContext('2d');
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const m=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.65,depthWrite:false});const pane=new T.Mesh(new T.PlaneGeometry(w,h),m);pane.position.z=z;pane.userData.noShadow=true;parent.add(pane);
 const rnd=i=>((Math.sin(i*78.233+17)*43758.5453)%1+1)%1;
 const drops=Array.from({length:39},(_,i)=>({x:8+rnd(i)*240,y:rnd(i+140)*256,v:8+rnd(i+420)*24,len:4+rnd(i+810)*19}));let frame=-1;
 ctx.animate('rain tracking down glazing',t=>{
  const f=Math.floor(t*12);if(f===frame)return;frame=f;a.clearRect(0,0,256,256);
  for(const d of drops){let y=(d.y+t*d.v)%280-12,x=d.x+Math.sin(t*.2+d.y)*1.3;let line=a.createLinearGradient(x,y-d.len,x,y+2);line.addColorStop(0,'rgba(160,190,200,0)');line.addColorStop(1,'rgba(205,223,229,.45)');a.strokeStyle=line;a.lineWidth=.8;a.beginPath();a.moveTo(x-1,y-d.len);a.lineTo(x,y);a.stroke();a.fillStyle='rgba(217,231,234,.30)';a.fillRect(x,y,1.8,2);}
  tex.needsUpdate=true;
 });ctx.ambience('rain');
}
export function dust(ctx,{count=28,range=4,height=2.5,center=[0,0,0]}={}){
 const T=ctx.THREE,positions=new Float32Array(count*3);const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));
 const o=new T.Points(g,new T.PointsMaterial({color:0xd1cfba,size:.014,sizeAttenuation:true,transparent:true,opacity:.22,depthWrite:false}));o.position.set(...center);o.frustumCulled=false;ctx.scene.add(o);
 const init=Array.from({length:count},(_,i)=>[Math.sin(i*28.4)*range*.5,Math.abs(Math.sin(i*13.2))*height,Math.cos(i*21.5)*range*.5,i*1.69]);
 ctx.animate('airborne dust',t=>{init.forEach(([x,y,z,p],i)=>{positions[i*3]=x+Math.sin(t*.25+p)*.16;positions[i*3+1]=y+Math.cos(t*.17+p)*.075;positions[i*3+2]=z+Math.sin(t*.14+p)*.12;});g.attributes.position.needsUpdate=true;});
}
export function drip(ctx,parent,x,y,z,bottom){
 const T=ctx.THREE,drop=new T.Mesh(new T.SphereGeometry(.014,10,8),new T.MeshStandardMaterial({color:0xa1cacf,roughness:.16,metalness:.24,transparent:true,opacity:.75}));drop.scale.y=1.7;drop.userData.noShadow=true;parent.add(drop);
 ctx.animate('slow tap drip',t=>{const p=t%3.7;drop.position.set(x,p<.6?y-(y-bottom)*(p/.6)**2:y,z);drop.visible=p<.6;});
}
export function ripple(ctx,parent,w,d){
 const T=ctx.THREE,m=new T.MeshBasicMaterial({color:0xa5bbc0,transparent:true,opacity:.17,depthWrite:false,side:T.DoubleSide});const o=new T.Mesh(new T.RingGeometry(.46,.5,36),m);o.rotation.x=-Math.PI/2;o.position.y=.006;o.userData.noShadow=true;parent.add(o);
 ctx.animate('rain ripple',t=>{const p=((t*.38+parent.position.x*.12)%1+1)%1;o.scale.set(w*p,d*p,1);m.opacity=.15*(1-p);});
}
export function fanGrille(ctx,parent,x,y,z,r=.16,rot=0){
 const T=ctx.THREE,g=new T.Group();g.position.set(x,y,z);g.rotation.y=rot;parent.add(g);
 const plastic=new T.MeshStandardMaterial({color:0x9da29a,roughness:.77}),dark=new T.MeshStandardMaterial({color:0x303936,roughness:.78});
 const plate=new T.Mesh(new T.BoxGeometry(r*2.45,r*2.45,.045),plastic);g.add(plate);
 const recess=new T.Mesh(new T.CircleGeometry(r,32),dark);recess.position.z=.026;g.add(recess);
 const rotor=new T.Group();rotor.position.z=.035;g.add(rotor);
 for(let i=0;i<5;i++){
  const blade=new T.Shape();blade.moveTo(.015,-.018);blade.quadraticCurveTo(r*.56,-r*.66,r*.91,-r*.22);blade.quadraticCurveTo(r*.97,r*.19,r*.66,r*.27);blade.lineTo(.015,.015);blade.closePath();
  const b=new T.Mesh(new T.ShapeGeometry(blade,7),plastic);b.rotation.z=i*TAU/5;rotor.add(b);
 }
 const hub=new T.Mesh(new T.CircleGeometry(r*.19,16),dark);hub.position.z=.048;g.add(hub);
 for(let i=0;i<7;i++){const m=new T.Mesh(new T.TorusGeometry(r*(i+1)/7,.0035,5,36),plastic);m.position.z=.054;g.add(m);}
 ctx.animate('ventilation fan rotation',t=>{rotor.rotation.z=-t*5.9;});ctx.ambience('ventilation');
}
