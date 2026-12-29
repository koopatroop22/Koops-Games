import {clockFace,display,sway,led} from '../immersion.js';
// St. Orison Clinic — original abandoned medical facility, fixed CCTV views.
const C={wall:0xb8bdaf,lower:0x748a83,white:0xc7c8bd,steel:0x879597,green:0x537c77,dark:0x263638,wood:0x8a7862,red:0x843b38,blue:0x627d91,rubber:0x303532};
function kit(ctx) {
 const {THREE:T,scene,camera}=ctx;
 const mats=new Map();
 const mat=(type,color,opts={})=>{let k=JSON.stringify([type,color,opts]);if(!mats.has(k))mats.set(k,ctx.mat(type,{color,roughness:.84,...opts}));return mats.get(k);};
 const g=(x=0,y=0,z=0,parent=scene)=>{let o=new T.Group();o.position.set(x,y,z);parent.add(o);return o};
 const mesh=(geometry,m,x,y,z,p=scene)=>{let o=new T.Mesh(geometry,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o};
 const box=(p,x,y,z,w,h,d,m)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p);
 const cyl=(p,x,y,z,r,h,m,r2=r,n=18)=>mesh(new T.CylinderGeometry(r,r2,h,n),m,x,y,z,p);
 const tor=(p,x,y,z,r,t,m)=>mesh(new T.TorusGeometry(r,t,8,24),m,x,y,z,p);
 const ball=(p,x,y,z,r,m)=>mesh(new T.SphereGeometry(r,14,10),m,x,y,z,p);
 const metal=mat('steel',C.steel,{roughness:.48,metalness:.6}), white=mat('paintedMetal',C.white), rubber=mat('darkRubber',C.rubber), dark=mat('paintedMetal',C.dark), green=mat('vinyl',C.green), paper=mat('default',0xdfddd0), wood=mat('wood',C.wood), red=mat('paintedMetal',C.red), blue=mat('fabric',C.blue);
 function text(p,x,y,z,w,h,lines,{bg='#d3d8ca',fg='#25443c',size=56,angle=0,border=true}={}){
   let m=paper;
   if(typeof document!=='undefined'){
     let c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);let a=c.getContext('2d');a.fillStyle=bg;a.fillRect(0,0,c.width,c.height);
     if(border){a.strokeStyle=fg;a.lineWidth=12;a.strokeRect(18,18,c.width-36,c.height-36)}
     a.fillStyle=fg;a.font='600 '+size+'px Arial';a.textAlign='center';a.textBaseline='middle';
     lines.forEach((s,i)=>a.fillText(s,c.width/2,c.height*(i+1)/(lines.length+1),c.width-80));
     let tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;m=new T.MeshStandardMaterial({map:tx,roughness:.85});
   }
   let o=box(p,x,y,z,w,h,.018,m);o.rotation.y=angle;return o;
 }
 // Orthogonal polygon shells with matching non-overlapping floor/ceiling zones.
 // The polygon runs clockwise in world x/z; each boundary has inward-facing trim.
 function room({w=8.4,d=8.2,h=3.4,cam=[3.75,3.12,3.62],target=[-.4,1.0,-1],tint=0xb4c8ba,dim=.88,fov=65,poly=null,zones=null,lamps=null}={}){
   poly=poly||[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
   zones=zones||[[-w/2,w/2,-d/2,d/2]];
   const plaster=mat('plaster',C.wall,{repeat:[3,1]}), skirting=mat('paintedMetal',C.lower);
   for(const [x0,x1,z0,z1] of zones){
     const dx=x1-x0,dz=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;
     box(scene,x,-.09,z,dx,.18,dz,mat('tile',0xa0aaa1,{repeat:[dx*.84,dz*.84]}));
     box(scene,x,h+.07,z,dx,.14,dz,mat('ceiling',0xc5c7b7,{repeat:[dx*.6,dz*.6]}));
     for(let xx=x0+.6;xx<x1;xx+=1.2)box(scene,xx,h-.018,z,.02,.025,dz,metal);
     for(let zz=z0+.6;zz<z1;zz+=1.2)box(scene,x,h-.02,zz,dx,.025,.023,metal);
   }
   for(let i=0;i<poly.length;i++){
     const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,len=Math.abs(dx)+Math.abs(dz);
     const nx=-dz/len,nz=dx/len,wallW=dx!==0?len+.16:.18,wallD=dz!==0?len+.16:.18;
     box(scene,x,h/2,z,wallW,h,wallD,plaster);
     const strip=(y,height,depth,offset,m)=>box(scene,x+nx*offset,y,z+nz*offset,dx!==0?len+.08:depth,height,dz!==0?len+.08:depth,m);
     strip(.52,1.04,.03,.11,skirting);strip(1.05,.045,.11,.14,white);strip(.075,.15,.16,.15,dark);
     // Real wall scuffs, vents, and wall protection rails follow each return.
     if(len>1.6){strip(.035,.025,.055,.19,metal);for(let j=0;j<Math.min(7,Math.floor(len));j++){
       const q=(j+.5)/Math.min(7,Math.floor(len));let ox=a[0]+dx*q+nx*.128,oz=a[1]+dz*q+nz*.128;
       box(scene,ox,.15+(j*.173)%1.1,oz,dx!==0?.15+(j%3)*.1:.006,.05+(j%4)*.035,dz!==0?.15+(j%3)*.1:.006,mat('plaster',0x77867b,{transparent:true,opacity:.24}));
     }}
   }
   // Ceiling ventilation and emergency detector detail. Position within camera's original room footprint.
   const vent=g(target[0]-.45,h-.028,target[2]+.72);box(vent,0,0,0,.62,.045,.43,metal);
   for(let i=0;i<7;i++)box(vent,0,-.027,(i-3)*.05,.55,.012,.021,dark);
   const detector=g(target[0]+.55,h-.055,target[2]-.52);cyl(detector,0,0,0,.093,.045,white);cyl(detector,0,-.032,0,.071,.025,metal);
   let diode=ball(detector,.025,-.047,.011,.008,mat('default',0x687953,{emissive:0x7f9d5c,emissiveIntensity:.32}));led(ctx,diode);
   ctx.ambience('ventilation');
   // Individually positioned fluorescent fixtures and point lights illuminate
   // alcoves rather than leaving newly extended rooms unlit.
   for(const [x,z,power=1] of lamps||[[-2.15,-.55,1],[1.8,-.55,1]]){
     const f=g(x,h-.13,z);box(f,0,0,0,1.45,.16,.38,dark);
     const glow=mat('ceiling',0xd8e9d0,{emissive:0xdcefd7,emissiveIntensity:.85});
     box(f,0,-.09,-.09,1.27,.028,.09,glow);box(f,0,-.09,.09,1.27,.028,.09,glow);
     const l=new T.PointLight(tint,dim*16*power,10,2);l.position.set(x,h-.32,z);l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.001;scene.add(l);
   }
   const spare=new T.PointLight(0xb9d8e2,2.5,10,2);spare.position.set(cam[0]*-.5,h-.75,cam[2]*.64);scene.add(spare);
   scene.add(new T.HemisphereLight(0xc3d5d0,0x39413a,1.1));
   camera.fov=fov;camera.position.set(...cam);camera.lookAt(...target);camera.updateProjectionMatrix();
 }
 function door(x,z,label,angle=0){
    let o=g(x,0,z);o.rotation.y=angle;box(o,0,1.23,.018,1.37,2.46,.07,dark);
    // Black recess gives the open door a visibly unlit space.
    box(o,0,1.22,.08,1.17,2.35,.035,mat('default',0x101a1b));
    for(let s of [-1,1])box(o,s*.68,1.22,.12,.1,2.43,.13,white);
    box(o,0,2.47,.12,1.45,.12,.13,white);
    let hinge=g(-.59,.03,.16,o);box(hinge,.59,1.19,0,1.17,2.36,.085,mat('paintedMetal',0x8c9c95));
    box(hinge,.59,1.73,.053,.53,.59,.022,dark);box(hinge,.59,1.73,.069,.46,.52,.016,mat('glass',0x526966,{roughness:.24,metalness:.12}));
    for(let y of [.24,2.04])cyl(hinge,.012,y,.054,.014,.15,metal);box(hinge,1.0,1.03,.055,.19,.25,.025,metal);box(hinge,1.0,1.03,.075,.15,.055,.12,metal);box(hinge,.59,.2,.057,1.1,.29,.02,metal);
    text(o,0,2.73,.12,1.2,.25,[label],{size:79});
    ctx.custom('DOOR',label+' door',()=>{hinge.rotation.y=-1.13},()=>{hinge.rotation.y=0});
    return o;
 }
 function chair(x,z,angle=0,color=green){
   let o=g(x,0,z);o.rotation.y=angle;box(o,0,.48,0,.53,.09,.53,color);box(o,0,.88,-.23,.53,.46,.08,color);
   for(let a of [-1,1])for(let b of [-1,1])box(o,a*.215,.23,b*.215,.037,.46,.037,metal);
   for(let a of [-1,1])box(o,a*.235,.7,-.23,.035,.49,.035,metal);
   return o;
 }
 function cart(x,z,angle=0){
   let o=g(x,0,z);o.rotation.y=angle;
   for(let y of [.28,.66,1.04]){box(o,0,y,0,.74,.06,.52,metal);for(let s of [-1,1])box(o,s*.35,y+.04,0,.035,.09,.52,metal)}
   for(let a of [-1,1])for(let b of [-1,1]){box(o,a*.32,.55,b*.21,.038,1.09,.038,metal);let c=cyl(o,a*.32,.08,b*.21,.08,.05,rubber);c.rotation.z=Math.PI/2}
   return o;
 }
 function bottle(p,x,z,y=.1,col=white,r=.055,h=.19){
   let o=g(x,y,z,p);cyl(o,0,h/2,0,r,h,col);cyl(o,0,h+.018,0,r*.66,.04,dark);box(o,0,h/2,r+.003,r*1.35,h*.4,.008,paper);return o
 }
 function clipboard(p,x,y,z,angle=0){
   let o=g(x,y,z,p);o.rotation.y=angle;box(o,0,0,0,.26,.027,.36,wood);box(o,0,.017,.007,.22,.008,.3,paper);box(o,0,.033,-.14,.12,.025,.035,metal);
   for(let zz=-.09;zz<.12;zz+=.05)box(o,0,.024,zz,.16,.003,.008,dark);return o
 }
 function cabinet(x,z,w=1.5,h=2,angle=0){
   let o=g(x,0,z);o.rotation.y=angle;box(o,0,h/2,0,w,h,.55,white);
   for(let y of [h*.23,h*.72]){for(let s of [-1,1]){box(o,s*w*.25,y,.287,w*.47,h*.43,.03,mat('paintedMetal',0x9aa9a1));box(o,s*.08,y,.322,.04,.16,.05,metal)}}
   return o;
 }
 function tray(p,x,y,z){let o=g(x,y,z,p);box(o,0,0,0,.47,.025,.34,metal);for(let s of [-1,1]){box(o,s*.224,.035,0,.025,.07,.34,metal);box(o,0,.035,s*.158,.47,.07,.025,metal)}return o}
 function bin(x,z,col=white){let o=g(x,0,z);cyl(o,0,.32,0,.22,.62,col,.185);cyl(o,0,.64,0,.23,.055,dark);box(o,0,.08,.23,.16,.035,.1,metal);return o}
 function extinguisher(x,z){let o=g(x,0,z);cyl(o,0,.31,0,.12,.55,red);cyl(o,0,.62,0,.06,.1,metal);box(o,.09,.69,0,.19,.035,.055,dark);let hose=tor(o,.12,.49,.015,.13,.015,rubber);hose.rotation.y=.1;return o}
 function clock(x,y,z){let o=g(x,y,z);let face=cyl(o,0,0,0,.26,.045,white);face.rotation.x=Math.PI/2;tor(o,0,0,.029,.242,.025,metal);clockFace(ctx,o,.26,{style:'clinic'});return o}
 function register(label,o,move=[.42,0,.32],rotate=.55){ctx.register(label,o,{move,rotate});return o}
 function extra(label,o){ctx.extra(label,o);return o}
 return {T,g,box,cyl,tor,ball,mat,metal,white,rubber,dark,green,paper,wood,red,blue,text,room,door,chair,cart,bottle,clipboard,cabinet,tray,bin,extinguisher,clock,register,extra};
}

export const map={id:'clinic',title:'St. Orison Clinic',subtitle:'WARD 04 // CCTV NIGHT SHIFT',description:'The clinic closed decades ago. Six cameras still feed the security room. Monitor reception, the patient ward, examination room, service corridor, pharmacy and operating theatre for changes.',difficulty:'ADVANCED',cameras:[
{name:'CAM 01 — RECEPTION',zone:'Main entrance / reception',build(ctx){
 const k=kit(ctx),{g,box,mat,text,door,chair,bin,clock,register,extra,white,dark,metal,wood,paper,cyl}=k;
 k.room({cam:[3.75,3.1,3.65],target:[-.25,1.12,-1.05],fov:66,h:3.65,
   poly:[[-4.2,-4.1],[1.9,-4.1],[1.9,-6],[4.2,-6],[4.2,4.1],[-1.5,4.1],[-1.5,3.4],[-4.2,3.4]],
   zones:[[-4.2,4.2,-4.1,3.4],[-1.5,4.2,3.4,4.1],[1.9,4.2,-6,-4.1]],
   lamps:[[-2.15,-.55,1],[1.8,-.55,1],[3.05,-4.9,.75]]});
 door(2.95,-5.82,'OUTPATIENTS');
 // Recessed entrance vestibule: side returns, distinct soffit and threshold.
 box(ctx.scene,3.05,3.17,-4.28,2.26,.28,.30,dark);
 box(ctx.scene,3.05,.018,-4.22,2.12,.02,.12,metal);
 text(ctx.scene,3.05,3.05,-4.10,1.38,.19,['OUTPATIENT WING'],{size:78});
 let vest=g(3.05,.018,-4.75);box(vest,0,0,0,1.47,.03,.82,mat('darkRubber',0x45534d));for(let i=0;i<8;i++)box(vest,0,.02,-.36+i*.10,1.38,.009,.025,mat('darkRubber',0x59635d));
 let vestPanel=g(4.03,1.82,-4.85);vestPanel.rotation.y=-Math.PI/2;box(vestPanel,0,0,0,.73,.93,.06,wood);text(vestPanel,0,0,.043,.66,.85,['OUTPATIENT','DIRECTORY','01  CONSULTING','02  TREATMENT','03  DIAGNOSTICS'],{size:57});
 const counter=g(-1.55,0,-2.3);box(counter,0,.54,0,3.0,1.08,.8,mat('wood',0x9d927d));box(counter,0,1.12,0,3.22,.13,.91,white);
 for(let x of [-1.1,-.35,.4,1.12])box(counter,x,.55,.42,.65,.91,.035,mat('wood',0x817662));
 text(counter,0,.78,.456,1.56,.27,['RECEPTION'],{bg:'#a9b2a3',size:80});
 const monitor=register('reception monitor',g(-2.22,1.19,-2.3),[.7,0,0],.65);box(monitor,0,.27,0,.52,.43,.19,dark);box(monitor,0,.27,.104,.43,.32,.012,mat('glass',0x253e3b));box(monitor,0,.035,0,.35,.06,.37,metal);display(ctx,monitor,0,.27,.115,.40,.29,"medical");
 let phone=register('desk telephone',g(-.75,1.22,-2.23),[-.55,0,0],.9);box(phone,0,.035,0,.28,.07,.31,dark);box(phone,-.075,.085,0,.08,.065,.3,dark);for(let i=0;i<9;i++)box(phone,.04+(i%3)*.043,.074,-.085+Math.floor(i/3)*.055,.029,.013,.03,paper);
 let files=register('patient file stack',g(-1.43,1.22,-2.25),[.38,0,.08]);for(let i=0;i<4;i++)box(files,0,i*.035,0,.42,.029,.3,i%2?paper:mat('default',0x9c8c68));
 let seats=g(-2.55,0,.35);for(let i=0;i<3;i++){let s=chair(-2.8+i*.64,.45,.1);if(i===1)register('middle waiting chair',s,[.15,0,.8],.8)}
 register('reception office chair',chair(.42,-2.92,Math.PI),[.53,0,.22],1.0);
 register('waste basket',bin(.35,-2.25),[.5,0,.5],0.4);
 let clk=clock(-2.6,2.56,-3.98);register('wall clock',clk,[.74,0,0],.6);
 const board=g(-.7,2.48,-3.96);let normal=text(board,0,0,0,1.85,.68,['ST. ORISON CLINIC','PLEASE WAIT TO BE CALLED'],{size:45});let bad=text(board,0,0,.023,1.85,.68,['ST. ORISON CLINIC','NO ONE IS COMING'],{size:49,bg:'#c7c3a9',fg:'#5c2726'});bad.visible=false;ctx.custom('PICTURE','reception notice',()=>{bad.visible=true},()=>{bad.visible=false});
 extra('unattended suitcase',(()=>{let o=g(.85,0,.9);box(o,0,.27,0,.53,.54,.27,dark);box(o,0,.58,0,.21,.07,.065,metal);return o})());
 extra('second telephone',(()=>{let o=g(-.25,1.22,-2.2);box(o,0,.06,0,.28,.12,.27,dark);box(o,0,.15,0,.1,.08,.25,metal);return o})());
 // Additional waiting bay, low magazine table and wall-mounted directories.
 const bay=g(-2.55,0,2.1);for(let i=0;i<3;i++){let c=chair(-3.12+i*.64,2.28,Math.PI);if(i===1)register('front waiting chair',c,[.28,0,-.4],.75)}
 let table=g(-1.2,0,1.8);box(table,0,.48,0,1.02,.075,.6,wood);for(let a of [-1,1])for(let b of [-1,1])box(table,a*.44,.24,b*.23,.055,.48,.055,metal);
 let mag=register('waiting room magazines',g(-1.2,.53,1.8),[.28,0,.06],.65);for(let i=0;i<3;i++){let b=box(mag,0,i*.023,0,.28,.024,.36,i%2?paper:mat('default',0x476b72));b.rotation.y=i*.18}
 let pot=g(2.7,0,1.7);cyl(pot,0,.21,0,.26,.42,mat('default',0x8a7a65),.19);for(let i=0;i<9;i++){let a=i*2.39;let leaf=box(pot,Math.cos(a)*.13,.59+i*.027,Math.sin(a)*.13,.11,.39,.025,mat('fabric',0x54694d));leaf.rotation.z=.45*Math.cos(a);leaf.rotation.x=.45*Math.sin(a)}
 for(let i=0;i<3;i++){let o=g(-4.02,1.88+i*.06,-.95+i*.94);o.rotation.y=Math.PI/2;box(o,0,0,0,.83,.66,.035,wood);text(o,0,0,.027,.75,.58,[['VISITOR HOURS','14:00 — 17:00'],['PATIENT RIGHTS','ASK AT RECEPTION'],['APPOINTMENTS','CHECK IN HERE']][i],{size:62})}
 let water=g(2.35,0,.38);box(water,0,.45,0,.38,.9,.42,white);cyl(water,0,1.14,0,.145,.49,mat('glass',0x83a4a9,{transparent:true,opacity:.72}));box(water,0,.6,.25,.22,.12,.035,dark);
 // Worn entrance mat and subtle queue markings visually organize the open waiting area.
 let entryMat=g(.65,.012,2.85);box(entryMat,0,0,0,1.35,.025,.98,mat('darkRubber',0x3a4946));for(let i=0;i<10;i++)box(entryMat,0,.015,-.43+i*.095,1.29,.009,.024,mat('darkRubber',0x53615a));
 for(let i=0;i<3;i++)box(ctx.scene,.77,.017,-.15+i*.53,.68,.008,.035,mat('paintedMetal',0x9e9a78));
 let rack=register('leaflet display',g(1.25,0,-.65),[.25,0,.42],.6);box(rack,0,.06,0,.48,.08,.41,metal);box(rack,0,.66,-.11,.045,1.25,.05,metal);
 for(let i=0;i<3;i++){let shelf=box(rack,0,.56+i*.25,.03,.39,.04,.23,metal);shelf.rotation.x=-.2;for(let j=0;j<3;j++){let f=box(rack,-.12+j*.12,.67+i*.25,.06,.11,.18,.025,mat('default',[0xd6c6ab,0x9aac9e,0xa9b7c8][j]));f.rotation.x=-.22}}
 let bulletin=g(-4.015,2.05,2.34);bulletin.rotation.y=Math.PI/2;box(bulletin,0,0,0,1.14,.83,.06,wood);box(bulletin,0,0,.04,1.04,.73,.025,mat('fabric',0x8a8876));for(let i=0;i<5;i++){let note=box(bulletin,-.35+(i%3)*.34,.19-Math.floor(i/3)*.34,.06,.25,.25,.012,paper);note.rotation.z=(i-2)*.07;for(let j=0;j<4;j++)box(bulletin,-.35+(i%3)*.34,.25-Math.floor(i/3)*.34-j*.04,.073,.16,.012,.006,dark)}
 let radiator=g(-4.01,.48,-2.67);radiator.rotation.y=Math.PI/2;box(radiator,0,0,0,1.03,.61,.13,white);for(let i=0;i<11;i++)box(radiator,-.45+i*.09,0,.08,.045,.52,.055,metal);
 let trash=register('discarded appointment envelope',g(-.06,.026,2.28),[.45,0,-.17],.9);box(trash,0,0,0,.32,.023,.21,paper);box(trash,0,.014,.03,.24,.009,.014,mat('default',0x92978a));
 // Sanitation station under a small health poster near outpatient route.
 let hygiene=g(1.78,1.31,-3.94);box(hygiene,0,0,0,.24,.33,.14,white);box(hygiene,0,.03,.081,.11,.13,.012,mat('glass',0x536e6b));box(hygiene,0,-.19,.075,.1,.06,.1,metal);text(hygiene,0,.48,.025,.52,.38,['HAND','SANITIZER'],{size:85});
 ctx.intruder(2.65,0,-2.6,Math.PI*.2);
}},
{name:'CAM 02 — PATIENT WARD',zone:'Inpatient ward / beds 04–06',build(ctx){
 const k=kit(ctx),{g,box,mat,text,door,cyl,metal,white,dark,blue,green,paper,register,extra,chair,bin,bottle,clock}=k;
 k.room({cam:[3.74,3.16,3.66],target:[-.8,1.02,-1.25],dim:.87,fov:67,h:3.35,
   poly:[[-4.2,-6.1],[-1.75,-6.1],[-1.75,-4.1],[-1.45,-4.1],[-1.45,-6.1],[1.1,-6.1],[1.1,-4.1],[1.5,-4.1],[1.5,-5.35],[4.2,-5.35],[4.2,4.1],[-4.2,4.1]],
   zones:[[-4.2,4.2,-4.1,4.1],[-4.2,-1.75,-6.1,-4.1],[-1.45,1.1,-6.1,-4.1],[1.5,4.2,-5.35,-4.1]],
   lamps:[[-2.15,-.55,1],[1.8,-.55,1],[-2.97,-5.15,.65],[-.18,-5.15,.65],[2.85,-4.64,.5]]});
 door(2.75,-5.17,'WARD EXIT');
 // Deep twin bed alcoves built into the ward's end, with structural headers.
 for(let x of [-2.975,-.175]){box(ctx.scene,x,3.01,-4.12,2.42,.26,.32,white);text(ctx.scene,x,2.85,-3.94,1.22,.17,[x< -1.5?'BED BAY 04':'BED BAY 05'],{size:82});
 let headwall=g(x,1.45,-5.93);box(headwall,0,0,0,1.35,.25,.12,white);for(let j=0;j<5;j++){let outlet=cyl(headwall,-.48+j*.24,0,.08,.065,.06,j%2?green:metal);outlet.rotation.x=Math.PI/2}
 box(headwall,0,.43,0,.51,.12,.08,metal);box(headwall,0,.43,.05,.43,.065,.03,mat('default',0xb5c8c1,{emissive:0x9cb7ad,emissiveIntensity:.25}));}

 function bed(x,z,label){
  let o=g(x,0,z);box(o,0,.56,0,1.12,.12,2.13,metal);box(o,0,.73,0,1.04,.24,2.04,mat('fabric',0xd4d2c1));box(o,0,.89,-.65,.8,.16,.46,white);box(o,0,.88,.41,1.05,.09,1.36,blue);
  for(let s of [-1,1])for(let a of [-1,1]){box(o,s*.42,.3,a*.81,.07,.58,.07,metal);let w=cyl(o,s*.42,.09,a*.81,.09,.055,dark);w.rotation.z=Math.PI/2}
  for(let z2 of [-1.04,1.04]){box(o,0,1.0,z2,1.14,.55,.07,white);box(o,0,1.32,z2,1.14,.07,.09,metal)}text(o,0,1.02,1.085,.37,.13,[label],{size:105});return o;
 }
 register('bed 04',bed(-2.72,-3.76,'04'),[.42,0,.72],.16);
 register('bed 05',bed(-.55,-3.76,'05'),[.35,0,.74],-.2);
 let stand=register('IV stand',g(.48,0,-3.35),[.65,0,.32],.8);cyl(stand,0,1.0,0,.027,2.0,metal);for(let i=0;i<4;i++){let a=i*Math.PI/2;let arm=box(stand,Math.sin(a)*.17,.08,Math.cos(a)*.17,.045,.045,.36,metal);arm.rotation.y=a}box(stand,0,2.02,0,.34,.033,.035,metal);box(stand,.14,1.77,0,.15,.25,.075,mat('glass',0xb0ccbf,{transparent:true,opacity:.55}));
 let night=register('bedside cabinet',g(-1.55,0,-3.1),[.24,0,.6],.8);box(night,0,.39,0,.57,.78,.55,white);box(night,0,.6,.29,.46,.25,.03,metal);box(night,0,.6,.33,.17,.03,.04,dark);bottle(night,0,0,.8);
 register('visitors chair',chair(1.6,-1.1,-.5),[.5,0,.44],.85);register('clinical waste bin',bin(3,-1.28),[-.65,0,.64],.4);
 const curtains=g(-3.34,0,-.75);box(curtains,0,3.05,.1,.045,.035,2.8,metal);
 let panels=g(0,0,0,curtains);for(let i=0;i<15;i++){let fold=box(panels,Math.sin(i*1.7)*.055,1.99,-1.23+i*.12,.035,1.95,.15,mat('fabric',0x758b83));sway(ctx,fold,.014,.65,i*.4);}
 ctx.custom('OBJECT CHANGE','privacy curtain',()=>{panels.scale.z=.38;panels.position.z=-.78},()=>{panels.scale.z=1;panels.position.z=0});
 text(ctx.scene,-2.95,2.52,-5.96,1.5,.31,['QUIET PLEASE'],{size:78});
 extra('third bedside IV bag',(()=>{let o=g(-.15,0,.9);cyl(o,0,1.0,0,.025,2,metal);box(o,0,.11,0,.55,.06,.12,metal);box(o,.10,1.8,0,.16,.26,.09,green);return o})());
 extra('folded blanket on floor',(()=>{let o=g(1.35,.1,.55);box(o,0,0,0,.65,.2,.45,blue);box(o,0,.1,0,.52,.08,.35,green);return o})());
 // Third bed foreground, oxygen outlets, linens and low overbed table.
 let third=bed(-2.3,1.52,'06');third.rotation.y=Math.PI/2;register('bed 06',third,[.5,0,.48],.22);
 for(let i=0;i<3;i++){let rail=g(-3.98,1.35,-2.72+i*1.26);rail.rotation.y=Math.PI/2;box(rail,0,0,0,1.0,.24,.09,white);for(let j=0;j<4;j++){let o=cyl(rail,-.35+j*.23,0,.072,.052,.07,j===0?green:metal);o.rotation.x=Math.PI/2}}
 let linen=g(1.35,0,1.7);box(linen,0,.52,0,.78,1.04,.6,white);box(linen,0,1.06,0,.85,.07,.65,metal);
 for(let i=0;i<3;i++){let towel=box(linen,0,1.12+i*.09,0,.63,.09,.46,i===2?blue:paper);towel.rotation.y=i*.065}
 let table=g(-.25,0,.85);box(table,0,.09,0,.54,.045,.09,metal);box(table,-.21,.64,0,.06,1.06,.06,metal);box(table,0,1.17,0,.72,.075,.46,white);bottle(table,.15,0,1.22,white,.045,.18);
 let notice=g(-4.00,2.38,.98);notice.rotation.y=Math.PI/2;text(notice,0,0,.02,1.28,.43,['OXYGEN SUPPLY','KEEP AREA CLEAR'],{size:52});
 // Forward ward bay: mobility aid parked in the remaining open aisle edge.
 let wheelchair=register('parked wheelchair',g(-.23,0,2.46),[.33,0,-.45],.55);wheelchair.rotation.y=-.32;box(wheelchair,0,.56,0,.57,.09,.53,blue);box(wheelchair,0,.88,-.23,.55,.58,.09,blue);for(let a of [-1,1]){let rim=k.tor(wheelchair,a*.35,.34,-.08,.3,.032,metal);rim.rotation.y=Math.PI/2;let tyre=k.tor(wheelchair,a*.35,.34,-.08,.31,.045,dark);tyre.rotation.y=Math.PI/2;for(let j=0;j<8;j++){let q=box(wheelchair,a*.35,.34+Math.sin(j*Math.PI/4)*.14,-.08+Math.cos(j*Math.PI/4)*.14,.018,.30,.015,metal);q.rotation.x=j*Math.PI/4+Math.PI/2}box(wheelchair,a*.27,.72,0,.05,.055,.47,metal);let caster=cyl(wheelchair,a*.23,.10,.26,.085,.04,dark);caster.rotation.z=Math.PI/2}
 let chartBoard=g(-.08,2.07,-5.95);box(chartBoard,0,0,0,1.15,.75,.06,metal);text(chartBoard,0,0,.041,1.05,.64,['WARD 04','BED    OBS.    STATUS','04       18:00       —','05       18:20       —','06       18:40       —'],{size:56});
 let supplies=g(-3.97,1.9,2.57);supplies.rotation.y=Math.PI/2;box(supplies,0,0,0,.58,.28,.22,white);box(supplies,0,-.03,.13,.38,.075,.026,dark);box(supplies,0,-.11,.19,.29,.11,.02,paper);
 let bp=register('blood pressure monitor',g(1.35,1.35,1.7),[.17,0,.1],.7);box(bp,0,.04,0,.25,.09,.18,white);box(bp,0,.095,0,.17,.018,.105,mat('glass',0x466160));let cuff=k.tor(bp,.12,.045,.15,.075,.035,blue);cuff.rotation.x=Math.PI/2;
 let dispenser=g(1.73,1.45,-5.19);box(dispenser,0,0,0,.23,.33,.16,white);box(dispenser,0,.05,.09,.12,.13,.015,green);box(dispenser,0,-.17,.035,.08,.075,.12,metal);
 // Very low-profile bed boundary markers and a floor drain.
 for(let x of [-2.7,-.53])for(let z of [-3.3,-1.2])box(ctx.scene,x,.016,z,.81,.008,.032,mat('paintedMetal',0xa9a58b));
 let drain=g(2.48,.023,.6);box(drain,0,0,0,.22,.018,.22,metal);for(let i=0;i<5;i++)box(drain,0,.012,-.07+i*.035,.17,.008,.014,dark);
 ctx.intruder(2.7,0,-2.15,-.25);
}},
{name:'CAM 03 — EXAMINATION',zone:'Diagnostics / procedure room',build(ctx){
 const k=kit(ctx),{g,box,mat,text,door,cyl,tor,metal,white,dark,green,paper,red,register,extra,cart,bottle,clipboard,cabinet,tray,bin,chair}=k;
 k.room({cam:[3.65,2.97,3.45],target:[-.62,1.12,-.45],tint:0xc5ddd8,dim:1.05,fov:66,h:3.18,
   poly:[[-4.2,-4.1],[4.2,-4.1],[4.2,3.75],[-4.2,3.75],[-4.2,3.2],[-5.2,3.2],[-5.2,.35],[-4.2,.35]],
   zones:[[-4.2,4.2,-4.1,3.75],[-5.2,-4.2,.35,3.2]],
   lamps:[[-2.15,-.55,1],[1.8,-.55,1],[-4.35,1.95,.6]]});
 // Wash alcove is a true recess off the compact examination chamber.
 box(ctx.scene,-4.22,2.93,1.775,.28,.26,2.82,white);
 box(ctx.scene,-4.19,.015,1.775,.09,.02,2.78,metal);
 let storage=g(-5.01,1.45,2.19);storage.rotation.y=Math.PI/2;box(storage,0,0,0,.48,.31,.16,white);box(storage,0,-.08,.09,.36,.06,.035,dark);box(storage,0,-.17,.12,.23,.09,.025,paper);
 let washFloor=g(-4.58,.019,2.37);box(washFloor,0,0,0,.58,.01,.91,mat('darkRubber',0x65726b));

 door(2.85,-3.92,'DIAGNOSTICS');
 let exam=g(-1.15,0,-1.22);box(exam,0,.43,0,.61,.86,1.18,white);box(exam,0,.88,0,.9,.10,2.1,metal);box(exam,0,.98,.34,.86,.18,1.35,green);let head=box(exam,0,1.12,-.65,.86,.17,.76,green);head.rotation.x=-.38;
 box(exam,0,.32,.72,.44,.08,.38,metal);
 register('procedure stool',(()=>{let o=g(-.38,0,.5);cyl(o,0,.51,0,.24,.12,green);cyl(o,0,.28,0,.035,.45,metal);for(let i=0;i<5;i++){let a=i*Math.PI*2/5;let b=box(o,Math.sin(a)*.16,.085,Math.cos(a)*.16,.05,.04,.32,metal);b.rotation.y=a}return o})(),[.48,0,.25],.8);
 let trolley=register('instrument trolley',cart(.3,-2.26),[.6,0,.64],.35);let tools=register('instrument tray',tray(trolley,0,1.11,0),[.08,0,.1],.4);box(tools,-.12,.055,0,.15,.026,.04,metal);box(tools,.12,.045,.02,.035,.033,.2,metal);
 register('medicine cabinet',cabinet(-3.16,-3.47,1.4,2.1),[.43,0,.22],.23);
 let desk=g(-2.92,0,.45);box(desk,0,.72,0,1.02,1.42,.65,white);box(desk,0,1.44,0,1.12,.09,.74,metal);register('medicine bottle',bottle(desk,.21,.1,1.5,red,.07,.22),[-.18,0,.15],.3);register('patient clipboard',clipboard(desk,-.22,1.5,0),[.22,0,.09],.9);
 register('medical waste bin',bin(2.4,-1.12,red),[-.55,0,.47],.3);
 let light=g(-.95,0,-1.4);let arm=g(0,2.85,0,light);box(arm,0,.25,0,.07,.5,.07,metal);box(arm,.34,0,0,.7,.055,.055,metal);let disk=cyl(arm,.68,-.12,0,.37,.14,white);let inner=cyl(arm,.68,-.205,0,.29,.035,mat('default',0xc5dfca,{emissive:0xc7ddcc,emissiveIntensity:.22}));
 ctx.custom('OBJECT CHANGE','examination lamp',()=>{arm.rotation.y=2.2},()=>{arm.rotation.y=0});
 let n=text(ctx.scene,-1.32,2.65,-3.96,1.56,.40,['HAND HYGIENE','BEFORE EVERY PROCEDURE'],{size:49});
 let extra1=g(1.1,0,-.05);box(extra1,0,.3,0,.54,.57,.45,red);box(extra1,0,.58,0,.57,.09,.46,white);extra('biohazard container',extra1);
 extra('additional medicine vial',bottle(desk,.15,-.15,1.5,green,.07,.24));
 // Hand-wash station and standalone diagnostic monitor, viewed from foreground.
 let sink=g(-4.35,0,1.65);box(sink,0,.43,0,1.12,.86,.58,white);box(sink,0,.89,0,1.22,.07,.68,metal);box(sink,0,.938,0,.56,.035,.36,dark);
 let bowl=tor(sink,0,.958,0,.235,.025,metal);bowl.rotation.x=Math.PI/2;box(sink,0,1.08,-.22,.04,.27,.045,metal);box(sink,0,1.211,-.12,.045,.035,.23,metal);bottle(sink,.42,-.12,.94,white,.065,.16);
 let station=g(1.98,0,1.65);box(station,0,.52,0,.66,.99,.52,white);box(station,0,1.035,0,.74,.075,.6,metal);let crt=register('diagnostic display',g(1.98,1.08,1.65),[.25,0,.1],.5);box(crt,0,.27,0,.54,.47,.27,dark);box(crt,0,.28,.15,.45,.33,.018,mat('glass',0x293e3c));for(let i=0;i<5;i++)box(crt,-.18+i*.09,.07,.16,.04,.02,.014,green);
 let chart=g(-5.01,2.18,1.05);chart.rotation.y=Math.PI/2;box(chart,0,0,0,.76,1.05,.035,metal);text(chart,0,0,.026,.7,.98,['VISUAL ACUITY','E','F P','T O Z','L P E D','P E C F D'],{size:100});
 let consumables=g(-3.98,1.72,-.05);consumables.rotation.y=Math.PI/2;box(consumables,0,0,0,.63,.4,.2,white);box(consumables,0,-.09,.11,.43,.08,.02,dark);
 // X-ray illuminator on long side wall, stainless supply wall rack and exam consumables.
 let xr=g(-4.00,2.24,-2.65);xr.rotation.y=Math.PI/2;box(xr,0,0,0,1.18,.83,.12,metal);box(xr,0,0,.071,1.05,.72,.016,mat('default',0xb4c7c0));
 for(let sign of [-1,1]){let plate=g(sign*.26,0,.088,xr);box(plate,0,0,0,.43,.62,.012,mat('glass',0x2b4248));for(let i=0;i<5;i++){let rib=tor(plate,0,.17-i*.075,.011,.085+i*.01,.009,white);rib.scale.y=.4}box(plate,0,0,.014,.024,.43,.014,white)}
 let scope=register('portable diagnostic case',g(-.26,0,2.5),[.46,0,-.21],.52);box(scope,0,.23,0,.62,.46,.34,dark);box(scope,0,.49,0,.24,.07,.065,metal);box(scope,0,.31,.18,.32,.11,.025,white);for(let x of [-.2,.2])box(scope,x,.41,.18,.06,.06,.018,metal);
 let supplyCart=cart(-1.56,2.67,Math.PI/2);register('supply cart',supplyCart,[.36,0,-.28],.45);box(supplyCart,0,.74,0,.53,.12,.38,white);for(let i=0;i<3;i++)box(supplyCart,-.17+i*.17,1.12,0,.15,.14,.24,mat('default',0xa8bbab));let swabs=box(supplyCart,0,.34,0,.42,.08,.29,paper);
 let sharps=g(1.63,1.49,-3.95);box(sharps,0,0,0,.3,.4,.18,mat('paintedMetal',0xb0a066));box(sharps,0,.19,.025,.33,.09,.2,red);text(sharps,0,-.025,.101,.24,.16,['SHARPS'],{size:97,fg:'#6f332d'});
 let pad=g(-.2,.016,1.04);box(pad,0,0,0,.7,.024,.49,mat('darkRubber',0x64706c));for(let i=0;i<6;i++)box(pad,-.29+i*.116,.014,0,.027,.009,.42,mat('darkRubber',0x4b5854));
 let gloveBox=g(-5.01,1.75,2.64);gloveBox.rotation.y=Math.PI/2;box(gloveBox,0,0,0,.49,.24,.2,mat('default',0xb6c2bc));text(gloveBox,0,0,.111,.43,.18,['EXAM','GLOVES'],{size:90});box(gloveBox,0,-.045,.125,.15,.028,.025,paper);
 ctx.intruder(2.5,0,-2.33,.25);
}},
{name:'CAM 04 — SERVICE CORRIDOR',zone:'Basement / records and laundry',build(ctx){
 const k=kit(ctx),{g,box,mat,text,door,cyl,metal,white,dark,green,blue,wood,paper,red,register,extra,cart,bin,extinguisher,cabinet}=k;
 k.room({cam:[3.35,2.87,4.35],target:[-.25,1.0,-1.45],tint:0xb6cbd1,dim:.82,fov:68,h:3.08,
   poly:[[-3.85,-4.1],[-.7,-4.1],[-.7,-5.65],[3.85,-5.65],[3.85,4.85],[-.7,4.85],[-.7,3.05],[-3.85,3.05]],
   zones:[[-.7,3.85,-5.65,4.85],[-3.85,-.7,-4.1,3.05]],
   lamps:[[1.75,-4.4,.7],[1.75,-.6,1],[1.75,3.4,.6],[-2.35,-.55,.9]]});
 door(2.1,-5.47,'RESTRICTED');door(-3.67,-.8,'LAUNDRY',Math.PI/2);
 // Long axial service hall with two actual end extensions and a side laundry bay.
 box(ctx.scene,-.68,2.86,-.525,.26,.25,7.08,metal);
 box(ctx.scene,-.67,.014,-.525,.085,.02,7.03,metal);
 text(ctx.scene,.03,2.68,3.03,1.22,.18,['SIDE SERVICE BAY'],{size:76,angle:Math.PI/2});
 let serviceRack=g(3.49,0,-4.67);serviceRack.rotation.y=-Math.PI/2;for(let x of [-.38,.38])for(let z of [-.12,.12])box(serviceRack,x,.76,z,.05,1.52,.055,metal);for(let y of [.22,.65,1.08,1.49])box(serviceRack,0,y,0,.83,.055,.32,metal);
 for(let j=0;j<3;j++)k.bottle(serviceRack,-.23+j*.23,0,1.12,white,.06,.2);
 for(let i=0;i<2;i++)box(serviceRack,0,.72+i*.1,0,.54,.09,.25,blue);
 let floorRoute=g(2.1,.013,-4.3);box(floorRoute,0,0,0,.08,.01,1.7,mat('paintedMetal',0xa59d73));


 const shelf=g(-2.32,0,-3.22);for(let x of [-.77,.77])for(let z of [-.25,.25])box(shelf,x,1.16,z,.075,2.32,.065,metal);for(let y of [.2,.72,1.24,1.78,2.29])box(shelf,0,y,0,1.64,.065,.65,metal);
 for(let i=0;i<7;i++){let b=g(-2.78+(i%3)*.45,.24+Math.floor(i/3)*.52,-3.2);box(b,0,.18,0,.39,.36,.5,wood);box(b,0,.36,0,.4,.035,.51,paper);box(b,0,.18,.26,.21,.1,.01,white);if(i===4)register('archive carton',b,[.1,0,.65],.45)}
 let laundry=register('laundry hamper',g(-1.92,0,.1),[.65,0,.38],.65);box(laundry,0,.42,0,.76,.7,.65,blue);for(let a of [-1,1])for(let b of [-1,1]){box(laundry,a*.37,.58,b*.31,.04,1.16,.04,metal);let w=cyl(laundry,a*.36,.09,b*.3,.08,.048,dark);w.rotation.z=Math.PI/2}
 register('maintenance cart',cart(.3,-2.14),[.52,0,.58],.4);
 register('fire extinguisher',extinguisher(.9,-4.86),[-.3,0,.4],.4);
 register('service locker',cabinet(2.95,-.65,1.0,1.9,-Math.PI/2),[-.4,0,.4],.24);
 let mop=register('mop bucket',g(.6,0,.85),[.56,0,-.44],.8);cyl(mop,0,.22,0,.23,.44,green,.19);let pole=cyl(mop,.1,.85,0,.018,1.6,wood);pole.rotation.z=.13;
 let sign=g(.23,2.53,-5.50);let a=text(sign,0,0,0,1.85,.42,['← LAUNDRY    /    RECORDS →'],{size:40});let b=text(sign,0,0,.025,1.85,.42,['← DONT TURN AROUND →'],{size:48,bg:'#c2bba9',fg:'#672b26'});b.visible=false;ctx.custom('PICTURE','basement direction board',()=>{b.visible=true},()=>{b.visible=false});
 // Exposed conduit and chipped safety stripe.
 for(let x of [-3.1,2.98]){box(ctx.scene,x,2.89,-1.55,.12,.12,4.9,metal);box(ctx.scene,x,2.84,-3.84,.08,.08,.08,dark)}
 extra('abandoned wheelchair',(()=>{let o=g(.5,0,-.35);box(o,0,.59,0,.59,.10,.57,green);box(o,0,.94,-.25,.59,.62,.075,green);for(let s of [-1,1]){let r=k.tor(o,s*.39,.36,-.1,.32,.042,dark);r.rotation.y=Math.PI/2;let h=cyl(o,s*.39,.36,-.1,.055,.12,metal);h.rotation.z=Math.PI/2;box(o,s*.28,.73,0,.055,.07,.46,metal)}return o})());
 extra('dripping pipe collection pail',bin(.85,.0,red));
 // Deep foreground storage crates, exposed pipework and a laundry workbench.
 let bench=g(-2.72,0,1.65);box(bench,0,.89,0,1.58,.1,.71,metal);for(let a of [-1,1])for(let b of [-1,1])box(bench,a*.72,.44,b*.29,.055,.88,.055,metal);box(bench,0,.29,0,1.44,.045,.61,metal);
 let boxset=register('laundry detergent box',g(-3.13,.95,1.65),[.28,0,.1],.55);box(boxset,0,.16,0,.32,.32,.37,mat('default',0xa8b3a3));text(boxset,0,.17,.195,.28,.18,['LAUNDRY','POWDER'],{size:104});
 for(let i=0;i<4;i++)box(bench,.38,.95+i*.065,0,.58,.065,.43,i%2?blue:paper);
 for(let i=0;i<3;i++){let c=g(-2.99+i*.54,0,2.55);box(c,0,.25,0,.48,.5,.47,wood);box(c,0,.515,0,.49,.03,.49,metal);box(c,0,.3,.248,.23,.10,.01,paper)}
 let pipe=g(-3.50,0,-1.9);cyl(pipe,0,1.5,0,.09,2.9,metal);let bend=cyl(pipe,.68,2.86,0,.10,1.38,metal);bend.rotation.z=Math.PI/2;
 for(let y of [.5,1.1,2.1,2.78])cyl(pipe,0,y,0,.13,.08,dark);
 let sign2=g(-3.64,2.03,1.17);sign2.rotation.y=Math.PI/2;text(sign2,0,0,.02,.94,.5,['SERVICE ONLY','AUTHORIZED STAFF'],{size:68,bg:'#c8bd8c',fg:'#3c3927'});
 let folded=g(1.67,0,1.62);box(folded,0,.54,0,.62,1.04,.47,white);box(folded,0,1.09,0,.68,.09,.52,metal);box(folded,0,.64,.25,.4,.28,.025,dark);
 // Utility bay on the foreground edge, electrical junctions and stained protective mat.
 let floorMat=g(.05,.014,2.64);box(floorMat,0,0,0,1.5,.026,.86,mat('darkRubber',0x485451));for(let i=0;i<9;i++)box(floorMat,0,.016,-.37+i*.09,1.38,.009,.02,mat('darkRubber',0x586460));
 let caddy=register('cleaning caddy',g(-.12,0,2.34),[.34,0,-.32],.65);box(caddy,0,.14,0,.58,.28,.36,green);box(caddy,0,.31,0,.57,.055,.36,metal);box(caddy,0,.48,0,.065,.3,.065,metal);box(caddy,0,.63,0,.35,.06,.07,metal);k.bottle(caddy,-.18,.05,.31,white,.055,.24);k.bottle(caddy,.18,.05,.31,red,.06,.2);
 let breaker=g(-3.65,1.8,2.52);breaker.rotation.y=Math.PI/2;box(breaker,0,0,0,.73,.59,.15,metal);box(breaker,0,0,.09,.59,.46,.05,dark);text(breaker,0,.12,.124,.49,.14,['ELECTRICAL'],{size:100});for(let i=0;i<6;i++)box(breaker,-.2+i*.08,-.08,.13,.047,.1,.022,white);box(breaker,0,.67,-.01,.045,.8,.075,metal);
 let spools=g(-1.05,0,.82);cyl(spools,0,.064,0,.18,.12,dark);cyl(spools,0,.128,0,.15,.04,metal);let coil=k.tor(spools,0,.16,0,.12,.037,dark);coil.rotation.x=Math.PI/2;register('coiled maintenance cable',spools,[.34,0,.2],.6);
 for(let i=0;i<4;i++){box(ctx.scene,-.5+i*.25,2.16,-5.50,.21,.45,.06,metal);for(let j=0;j<4;j++)box(ctx.scene,-.5+i*.25,2.025+j*.09,-5.45,.17,.022,.035,dark)}
 let pipe2=g(-3.65,2.92,1.14);let tube=cyl(pipe2,0,0,0,.095,4.6,metal);tube.rotation.x=Math.PI/2;for(let i=0;i<5;i++){let collar=cyl(pipe2,0,0,-1.8+i*.9,.132,.09,dark);collar.rotation.x=Math.PI/2;}
 let hook=g(-3.63,1.39,2.05);hook.rotation.y=Math.PI/2;box(hook,0,0,0,.46,.09,.04,metal);for(let i=0;i<3;i++)box(hook,-.15+i*.15,-.05,.06,.035,.13,.09,metal);box(hook,-.14,-.22,.11,.12,.33,.06,blue);
 ctx.intruder(1.7,0,-2.65,.05);
}}
,
{name:'CAM 05 — PHARMACY & RECORDS',zone:'Dispensary / prescription archive',build(ctx){
 const k=kit(ctx),{g,box,cyl,tor,mat,text,door,chair,cart,bottle,clipboard,bin,metal,white,dark,wood,paper,green,blue,red,register,extra}=k;
 // Long dispensary with a narrow stockroom extension and front service alcove.
 k.room({cam:[3.55,3.12,4.38],target:[-.65,.99,-.75],fov:68,h:3.44,dim:1.0,
   poly:[[-4.15,-4.05],[-2.35,-4.05],[-2.35,-5.65],[1.15,-5.65],[1.15,-4.05],[4.0,-4.05],[4.0,4.8],[-.8,4.8],[-.8,3.15],[-4.15,3.15]],
   zones:[[-4.15,4.0,-4.05,3.15],[-2.35,1.15,-5.65,-4.05],[-.8,4.0,3.15,4.8]],
   lamps:[[-2.35,-.4,1],[1.6,-.3,1],[-.5,-4.9,.7],[1.8,3.55,.5]]});
 door(.15,-5.47,'CONTROLLED STOCK');
 // Deep left wall archive racks with mixed binders and prescription cartons.
 const archive=g(-3.54,0,-1.25);archive.rotation.y=Math.PI/2;
 const shelfMat=mat('paintedMetal',0x87958e);
 for(let x of [-1.87,-.62,.62,1.87])for(let z of [-.21,.21])box(archive,x,1.31,z,.06,2.62,.06,metal);
 for(let y of [.17,.63,1.09,1.55,2.01,2.47])box(archive,0,y,0,3.84,.055,.51,shelfMat);
 const binderMats=[mat('fabric',0x657c83),mat('fabric',0x7e685e),mat('fabric',0xa7aa8d),mat('fabric',0x7d8f78)];
 for(let row=0;row<4;row++)for(let i=0;i<12;i++){
   let x=-1.68+i*.299,y=.24+row*.46;let bind=g(x,y,0,archive);let h=.30+(i%3)*.035;
   box(bind,0,h/2,0,.22,h,.35,binderMats[(i+row)%4]);box(bind,0,h*.65,.18,.17,.085,.009,paper);
   let ring=cyl(bind,0,.07,.185,.022,.014,metal);ring.rotation.x=Math.PI/2;
   if(row===2&&i===7)register('green patient record binder',bind,[.18,0,.30],.45);
 }
 for(let i=0;i<7;i++){let b=g(-1.57+i*.52,2.06,0,archive);box(b,0,.18,0,.42,.35,.39,wood);box(b,0,.21,.201,.25,.10,.008,paper)}
 text(archive,0,2.78,.20,1.72,.26,['PATIENT RECORDS  /  A–Z'],{size:62});
 // Back right medicine shelves and labelled inventory bottles.
 let med=g(2.65,0,-3.48);
 for(let x of [-.83,.83])for(let z of [-.23,.23])box(med,x,1.25,z,.055,2.50,.055,metal);
 for(let y of [.21,.71,1.21,1.71,2.26])box(med,0,y,0,1.76,.06,.57,white);
 for(let r=0;r<3;r++)for(let i=0;i<5;i++){let p=bottle(med,-.65+i*.30,.06,.765+r*.50,[white,green,mat('paintedMetal',0xab8c61)][(r+i)%3],.067,.19+(i%2)*.055);if(r===1&&i===3)register('amber medicine bottle',p,[.10,0,.16],.65);}
 for(let i=0;i<3;i++){let b=g(-.58+i*.56,.25,.01,med);box(b,0,.19,0,.43,.38,.46,mat('default',0x9daaa0));box(b,0,.385,0,.44,.03,.47,white);text(b,0,.21,.24,.32,.15,['MEDICAL','STOCK'],{size:89});}
 text(med,0,2.69,.24,1.64,.27,['DISPENSARY STOCK'],{size:67});
 // L-shaped service counter with pass-through partition and practical work surface.
 let counter=g(-.66,0,-1.53);box(counter,0,.54,0,2.55,1.08,.74,mat('wood',0x93917e));box(counter,0,1.13,0,2.64,.12,.84,white);box(counter,-1.06,.54,.52,.44,1.08,.64,mat('wood',0x93917e));
 for(let x of [-.85,0,.85]){box(counter,x,.64,.39,.73,.65,.036,mat('paintedMetal',0xa1aaa2));box(counter,x,.72,.43,.20,.035,.06,metal)}
 for(let x of [-1.27,1.27])box(counter,x,1.84,-.31,.07,1.38,.07,metal);
 box(counter,0,2.51,-.31,2.55,.09,.08,metal);
 box(counter,0,2.19,-.31,2.50,.56,.035,mat('glass',0x9aada4,{transparent:true,opacity:.23,roughness:.3}));
 text(counter,0,.80,.425,1.30,.26,['PRESCRIPTION DESK'],{size:75});
 let printer=register('prescription label printer',g(-1.27,1.20,-1.38),[.42,0,.12],.6);box(printer,0,.14,0,.45,.28,.37,dark);box(printer,0,.17,.193,.29,.045,.02,metal);box(printer,0,.11,.24,.26,.025,.10,paper);box(printer,.15,.29,0,.055,.012,.05,green);
 let script=register('prescription clipboard',clipboard(ctx.scene,-.49,1.205,-1.31,.22),[.35,0,.05],.85);
 let vials=register('dispensing tray of vials',k.tray(ctx.scene,.31,1.215,-1.37),[-.37,0,.14],.58);for(let i=0;i<3;i++)bottle(vials,-.14+i*.14,0,.055,white,.043,.13);
 register('dispensing stool',chair(.94,-2.18,.25),[.6,0,.45],.6);
 // Foreground staging rack with shipping cartons and lockable transport cart.
 let pack=g(-2.60,0,1.72);for(let a of [-1,1])for(let b of [-1,1])box(pack,a*.64,.48,b*.24,.055,.96,.055,metal);box(pack,0,.95,0,1.38,.075,.59,metal);box(pack,0,.28,0,1.29,.055,.52,white);
 let parcel=register('sealed delivery carton',g(-2.84,1.0,1.73),[.34,0,.08],.56);box(parcel,0,.16,0,.48,.32,.41,wood);box(parcel,0,.325,0,.075,.012,.42,paper);text(parcel,0,.16,.211,.34,.14,['PHARMACY','DELIVERY'],{size:87});
 let traybox=g(-2.28,1.0,1.73);box(traybox,0,.10,0,.40,.20,.43,green);box(traybox,0,.19,.22,.28,.055,.025,white);box(pack,0,.37,0,.8,.14,.40,mat('fabric',0x9da9a1));
 let c=register('inventory transport trolley',cart(1.76,1.56,-.25),[-.45,0,.48],.55);box(c,0,.80,0,.57,.18,.39,white);for(let j=0;j<3;j++)box(c,-.17+j*.17,1.15,0,.145,.18,.23,binderMats[j]);
 let tote=register('prescription collection basket',g(-.45,0,2.28),[.38,0,-.35],.7);box(tote,0,.17,0,.57,.34,.39,blue);box(tote,0,.35,0,.58,.055,.41,white);for(let x of [-.18,0,.18])box(tote,x,.19,.205,.12,.13,.02,metal);
 register('pharmacy waste bin',bin(2.79,-1.56,white),[-.4,0,.43],.5);
 let chart=g(-3.98,2.14,1.89);chart.rotation.y=Math.PI/2;box(chart,0,0,0,.82,.62,.035,metal);text(chart,0,0,.027,.76,.56,['STOCK CHECK','MON  /  WED  /  FRI','USE FIRST IN FIRST OUT'],{size:48});
 let notice=g(-2.82,2.52,-3.88);let n=text(notice,0,0,0,1.42,.50,['PRESCRIPTIONS','COLLECT AT THE DESK'],{size:57});let bad=text(notice,0,0,.025,1.42,.50,['PRESCRIPTIONS','COLLECT YOURSELF'],{size:57,bg:'#cbb5a4',fg:'#653737'});bad.visible=false;ctx.custom('PICTURE','prescription collection notice',()=>bad.visible=true,()=>bad.visible=false);
 // Human-scale floor detail (threshold and worn dispenser queue strip).
 let matFloor=g(.32,.016,3.35);box(matFloor,0,0,0,1.3,.023,.85,mat('darkRubber',0x44524d));for(let i=0;i<8;i++)box(matFloor,0,.014,-.35+i*.1,1.23,.009,.02,mat('darkRubber',0x53615e));
 for(let i=0;i<3;i++)box(ctx.scene,.56,.016,-.37+i*.41,.76,.008,.045,mat('paintedMetal',0xa0a084));
 let boxExtra=g(.45,0,.55);box(boxExtra,0,.21,0,.52,.42,.44,wood);box(boxExtra,0,.428,0,.09,.012,.44,paper);extra('unclaimed prescription delivery',boxExtra);
 extra('extra stock trolley',cart(-1.20,0.20,.25));
 ctx.intruder(1.54,0,-2.90,-.2);
}},
{name:'CAM 06 — OPERATING THEATRE',zone:'Sterile theatre / observation window',build(ctx){
 const k=kit(ctx),{g,box,cyl,tor,ball,mat,text,door,chair,cart,bottle,clipboard,bin,cabinet,metal,white,dark,green,blue,paper,red,register,extra}=k;
 // Shaped, taller sterile suite: octagonal-like stepped corners and a prep recess.
 k.room({cam:[3.68,3.46,3.66],target:[-.38,1.2,-.75],fov:68,h:3.92,dim:1.1,tint:0xc7ddd8,
   poly:[[-3.25,-4.45],[3.25,-4.45],[3.25,-3.45],[4.20,-3.45],[4.20,4.15],[-2.85,4.15],[-2.85,3.35],[-4.20,3.35],[-4.20,-3.45],[-3.25,-3.45]],
   zones:[[-4.2,4.2,-3.45,3.35],[-3.25,3.25,-4.45,-3.45],[-2.85,4.2,3.35,4.15]],
   lamps:[[-2.15,-.55,1],[2.0,-.55,1],[0,-3.9,.8],[1.45,3.1,.45]]});
 door(2.22,-4.27,'STERILE ACCESS');
 // Observation window, deep dark glazing with convincingly framed tiled sill.
 let window=g(-.54,2.12,-4.26);box(window,0,0,0,2.53,1.18,.15,dark);box(window,0,0,.081,2.35,1.02,.022,mat('glass',0x344e4c,{roughness:.26,metalness:.16}));
 for(let x of [-1.18,0,1.18])box(window,x,0,.105,.047,1.06,.07,metal);
 for(let y of [-.52,.52])box(window,0,y,.11,2.42,.045,.09,metal);
 box(window,0,-.59,.17,2.54,.07,.29,white);
 for(let i=0;i<3;i++)box(window,-.95+i*.71,.31,.105,.32,.03,.008,mat('default',0x647776));
 text(window,0,.785,.09,1.51,.24,['OBSERVATION GALLERY'],{size:60});
 // Operating table has segmented upholstered supports, pedestal and rails.
 const table=register('operating table',g(-.92,0,-.53),[.46,0,.50],.24);table.rotation.y=-.08;
 box(table,0,.08,0,.73,.16,1.24,metal);box(table,0,.52,0,.43,.88,.68,white);box(table,0,.97,0,.95,.13,2.43,metal);
 for(let i=0;i<3;i++){let z=-.78+i*.77;box(table,0,1.095,z,.89,.15,.735,green);for(let x of [-.48,.48])box(table,x,.95,z,.055,.07,.69,metal)}
 let head=box(table,0,1.17,-1.19,.57,.12,.36,green);head.rotation.x=-.1;
 for(let x of [-.52,.52]){box(table,x,.74,.46,.045,.31,.055,metal);box(table,x,1.13,.51,.27,.085,.63,blue)}
 box(table,0,1.18,.49,.84,.025,.64,mat('fabric',0x8ca6a0));
 // Articulated rounded surgical lights, large LED faces and hinge mechanisms.
 const hub=g(-.35,3.66,-.75);cyl(hub,0,.12,0,.16,.24,metal);let arm=g(0,0,0,hub);
 box(arm,-.60,-.17,0,1.23,.09,.09,white);cyl(arm,-1.2,-.18,0,.11,.16,metal);box(arm,-1.20,-.43,0,.085,.49,.085,white);
 let disc=g(-1.2,-.70,.03,arm);cyl(disc,0,.0,0,.45,.17,white,.39,32);cyl(disc,0,-.094,0,.40,.04,dark,.40,32);
 const led=mat('default',0xdcead7,{emissive:0xbddec7,emissiveIntensity:.7});
 for(let i=0;i<7;i++){let a=i*Math.PI*2/7;cyl(disc,.25*Math.sin(a),-.126,.25*Math.cos(a),.082,.027,led,.082,16)}cyl(disc,0,-.15,0,.05,.13,metal);
 let arm2=g(0,0,0,hub);arm2.rotation.y=Math.PI*.75;box(arm2,-.45,-.13,0,.92,.08,.08,white);box(arm2,-.91,-.34,0,.08,.42,.08,white);let disk2=g(-.91,-.59,0,arm2);cyl(disk2,0,0,0,.34,.13,white);cyl(disk2,0,-.076,0,.29,.03,led);cyl(disk2,0,-.12,0,.045,.10,metal);
 ctx.custom('OBJECT CHANGE','surgical lamp arms',()=>{arm.rotation.y=.92;arm2.rotation.y=-1.45},()=>{arm.rotation.y=0;arm2.rotation.y=Math.PI*.75});
 // Anaesthesia/monitor station with hoses, display and control panel.
 let ana=register('anaesthesia monitor cart',g(1.12,0,-2.42),[.54,0,.45],.50);box(ana,0,.64,0,.81,1.03,.62,white);box(ana,0,1.19,0,.85,.12,.68,metal);for(let x of [-.30,.30])for(let z of [-.23,.23]){let w=cyl(ana,x,.095,z,.09,.055,dark);w.rotation.z=Math.PI/2}
 box(ana,0,1.42,-.04,.66,.38,.16,dark);box(ana,0,1.42,.05,.57,.28,.018,mat('glass',0x263e3b));
 let screen=g(0,1.43,.066,ana);for(let i=0;i<7;i++){let b=box(screen,-.23+i*.077,.03*Math.sin(i*2.2),0,.079,.012,.008,mat('default',0x76b58e,{emissive:0x385d47,emissiveIntensity:.3}));b.rotation.z=.15*Math.cos(i*2.2)}
 display(ctx,screen,0,0,.012,.51,.21,'medical');let alarm=box(ana,0,1.43,.08,.52,.23,.012,mat('default',0x6e2328,{emissive:0x9a222c,emissiveIntensity:.4}));alarm.visible=false;ctx.custom('OBJECT CHANGE','anaesthesia monitor display',()=>{screen.visible=false;alarm.visible=true},()=>{screen.visible=true;alarm.visible=false});
 for(let i=0;i<4;i++)cyl(ana,-.24+i*.16,1.23,.32,.045,.025,green);
 let hose=tor(ana,.47,.79,.07,.16,.022,dark);hose.rotation.y=Math.PI/2;
 // Stainless trolley and laid-out wrapped instruments (non-graphic).
 let trolley=register('sterile instrument trolley',cart(-2.91,-1.88,-.06),[.42,0,.45],.45);
 let tray=register('sterile wrapped instrument tray',k.tray(trolley,0,1.12,0),[.14,0,.09],.28);for(let j=0;j<3;j++){let b=box(tray,-.14+j*.14,.052,0,.10,.055,.23,blue);b.rotation.y=.10*j}box(trolley,0,.72,0,.48,.10,.34,white);
 let stool=register('surgeon stool',g(.32,0,.86),[.52,0,.25],.7);cyl(stool,0,.55,0,.25,.13,green);cyl(stool,0,.29,0,.04,.48,metal);for(let j=0;j<5;j++){let a=j*Math.PI*2/5;let b=box(stool,Math.sin(a)*.16,.09,Math.cos(a)*.16,.045,.055,.31,metal);b.rotation.y=a}
 register('sterile waste bin',bin(2.6,-.8,red),[-.45,0,.45],.55);
 // Gas cylinder on wheeled carrier near the left wall, never attached to patient.
 let gas=register('oxygen cylinder trolley',g(-2.88,0,.9),[.45,0,.33],.6);cyl(gas,0,.63,0,.15,1.05,white,.14);cyl(gas,0,1.20,0,.06,.12,metal);box(gas,0,1.30,0,.19,.045,.045,green);box(gas,0,.19,-.14,.34,.09,.35,metal);for(let x of [-.19,.19]){let w=cyl(gas,x,.09,-.05,.09,.05,dark);w.rotation.z=Math.PI/2}box(gas,0,.70,-.16,.06,1.04,.06,metal);text(gas,0,.58,.163,.20,.24,['OXYGEN'],{size:90});
 // Tall preparation cabinetry and scrub counter along the right-hand sterile nook.
 let cupboard=cabinet(3.51,-2.43,1.24,2.22,-Math.PI/2);
 let prep=g(3.44,0,1.48);prep.rotation.y=-Math.PI/2;box(prep,0,.52,0,1.55,1.04,.61,white);box(prep,0,1.08,0,1.65,.10,.72,metal);box(prep,-.37,1.139,0,.45,.024,.38,dark);let sink=tor(prep,-.37,1.15,0,.17,.024,metal);sink.rotation.x=Math.PI/2;box(prep,-.37,1.28,-.21,.045,.25,.045,metal);box(prep,-.37,1.4,-.10,.045,.04,.24,metal);
 let pack=register('sterile dressing packs',g(.39,1.143,.03,prep),[.16,0,.09],.45);for(let i=0;i<3;i++)box(pack,0,.04+i*.062,0,.32,.061,.27,i%2?blue:white);
 let checklist=register('theatre checklist clipboard',clipboard(ctx.scene,1.05,.04,2.32,.15),[.35,0,.11],.75);
 // Front-left low supply cart and folded drapes fill the room without blocking views.
 let linen=register('linen trolley',cart(-1.79,2.28,.1),[.4,0,-.33],.42);for(let i=0;i<4;i++)box(linen,0,1.11+i*.075,0,.52,.074,.38,i%2?blue:white);box(linen,0,.71,0,.5,.11,.34,white);
 let foot=g(.97,.016,1.65);box(foot,0,0,0,.62,.023,.45,mat('darkRubber',0x586963));for(let i=0;i<5;i++)box(foot,-.24+i*.12,.014,0,.024,.008,.4,dark);
 let notice=g(-4.02,2.1,1.91);notice.rotation.y=Math.PI/2;box(notice,0,0,0,.86,.68,.035,metal);text(notice,0,0,.027,.80,.62,['STERILE ZONE','GOWN / GLOVES','KEEP DOORS CLOSED'],{size:56});
 let spill=g(-.14,0,2.55);box(spill,0,.07,0,.65,.14,.47,blue);box(spill,0,.17,0,.52,.08,.36,green);extra('folded surgical drape on floor',spill);
 let lamp=g(1.85,0,-.1);cyl(lamp,0,.08,0,.27,.08,metal);cyl(lamp,0,.91,0,.035,1.75,metal);box(lamp,.22,1.78,0,.47,.055,.055,metal);let lampHead=cyl(lamp,.47,1.7,0,.20,.11,white);cyl(lamp,.47,1.633,0,.16,.025,led);extra('portable theatre examination lamp',lamp);
 ctx.intruder(2.1,0,-1.77,.12);
}}
]};
