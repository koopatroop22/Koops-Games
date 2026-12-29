import {clockFace,display,led,ripple,fanGrille} from '../immersion.js';
// Northline Depot – original industrial transit CCTV environments.
// Dimensions are metres, with the walking surface at Y=0.
const C={concrete:0x8b8b80, wall:0x8c9796, paint:0x97a5a3, dark:0x222a2d, rail:0x777b7a, rust:0x6d4532, yellow:0xc5a943, green:0x48594b, black:0x11191b, red:0xa64236, white:0xe0dfcc};
const cache=new WeakMap();
function material(ctx,type,opts={}){let m=cache.get(ctx);if(!m){m=new Map();cache.set(ctx,m);}const key=type+JSON.stringify(opts);if(!m.has(key))m.set(key,ctx.mat(type,opts));return m.get(key);}
function parent(ctx,p){return p||ctx.scene;}
function at(o,x,y,z){o.position.set(x,y,z);return o;}
function group(ctx,x=0,y=0,z=0,p){const o=new ctx.THREE.Group();parent(ctx,p).add(o);return at(o,x,y,z);}
function box(ctx,w,h,d,x,y,z,type='steel',opts={},p){const o=new ctx.THREE.Mesh(new ctx.THREE.BoxGeometry(w,h,d),material(ctx,type,opts));at(o,x,y,z);o.castShadow=true;o.receiveShadow=true;parent(ctx,p).add(o);return o;}
function cyl(ctx,r,h,x,y,z,type='steel',opts={},p,r2=r,segments=20){const o=new ctx.THREE.Mesh(new ctx.THREE.CylinderGeometry(r,r2,h,segments),material(ctx,type,opts));at(o,x,y,z);o.castShadow=o.receiveShadow=true;parent(ctx,p).add(o);return o;}
function rod(ctx,a,b,r=.022,type='steel',opts={},p){const A=new ctx.THREE.Vector3(...a),B=new ctx.THREE.Vector3(...b),delta=B.clone().sub(A);const mid=A.clone().add(B).multiplyScalar(.5);const o=cyl(ctx,r,delta.length(),mid.x,mid.y,mid.z,type,opts,p);o.quaternion.setFromUnitVectors(new ctx.THREE.Vector3(0,1,0),delta.normalize());return o;}
function sphere(ctx,r,x,y,z,type,opts,p){const o=new ctx.THREE.Mesh(new ctx.THREE.SphereGeometry(r,12,8),material(ctx,type,opts));at(o,x,y,z);o.castShadow=true;parent(ctx,p).add(o);return o;}
function plate(ctx,text,x,y,z,w,h,bg='#b9bdab',fg='#202523',rotation=0,p,sub=''){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.max(128,Math.round(1024*h/w));const g=canvas.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,canvas.width,canvas.height);g.strokeStyle=fg;g.lineWidth=8;g.strokeRect(14,14,canvas.width-28,canvas.height-28);g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg;let font;
  // Scale the lettering to the actual canvas width, not the world-unit width.
  font=Math.min(canvas.height*(sub?.43:.61),canvas.width/(Math.max(1,text.length)*.65));g.font=`bold ${font}px sans-serif`;g.fillText(text,canvas.width/2,canvas.height*(sub?.39:.5),canvas.width-50);if(sub){g.font=`${Math.min(canvas.height*.23,110)}px monospace`;g.fillText(sub,canvas.width/2,canvas.height*.75,canvas.width-46);}const tex=new ctx.THREE.CanvasTexture(canvas);if('colorSpace' in tex&&ctx.THREE.SRGBColorSpace)tex.colorSpace=ctx.THREE.SRGBColorSpace;else if(ctx.THREE.sRGBEncoding)tex.encoding=ctx.THREE.sRGBEncoding;const o=new ctx.THREE.Mesh(new ctx.THREE.PlaneGeometry(w,h),new ctx.THREE.MeshStandardMaterial({map:tex,roughness:.82,metalness:.1,side:ctx.THREE.DoubleSide}));at(o,x,y,z);o.rotation.y=rotation;parent(ctx,p).add(o);return o;
}
function stripe(ctx,x,z,width,depth,color=C.yellow,p){return box(ctx,width,.006,depth,x,.004,z,'paintedMetal',{color,roughness:.93},p);}

// Architectural construction uses different footprints, sections and roof structures per camera.
function floorArea(ctx,x1,x2,z1,z2,type,color,y=0){return box(ctx,x2-x1,.14,z2-z1,(x1+x2)/2,y-.07,(z1+z2)/2,type,{color,repeat:[Math.max(1,Math.round(x2-x1)),Math.max(1,Math.round(z2-z1))]});}
function wallRun(ctx,x1,z1,x2,z2,h,type,color,y=0,trim=true){const dx=x2-x1,dz=z2-z1,L=Math.hypot(dx,dz),ang=-Math.atan2(dz,dx);
 const w=box(ctx,L+.055,h,.18,(x1+x2)/2,y+h/2,(z1+z2)/2,type,{color,repeat:[Math.max(1,L/2),Math.max(1,h/1.85)]});w.rotation.y=ang;
 if(trim){const kick=box(ctx,L,.16,.265,(x1+x2)/2,y+.08,(z1+z2)/2,'paintedMetal',{color:0x4d5550});kick.rotation.y=ang;}return w;
}
function walls(ctx,points,h,type,color){for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];wallRun(ctx,a[0],a[1],b[0],b[1],h,type,color);}}
function roofArea(ctx,x1,x2,z1,z2,h,type='ceiling',color=0x858a83){return box(ctx,x2-x1,.15,z2-z1,(x1+x2)/2,h+.075,(z1+z2)/2,type,{color,repeat:[Math.max(1,(x2-x1)/2),Math.max(1,(z2-z1)/2)]});}
function roofSlope(ctx,x1,y1,x2,y2,z1,z2,type='steel',color=0x6f7c79,thick=.15){const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy);const p=box(ctx,L+.025,thick,z2-z1,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,type,{color,repeat:[Math.max(1,L/1.1),Math.max(1,(z2-z1)/2)]});p.rotation.z=Math.atan2(dy,dx);return p;}
function beamLine(ctx,x1,y1,x2,y2,z,width=.16,depth=.20,color=0x455b50){const dx=x2-x1,dy=y2-y1;const b=box(ctx,Math.hypot(dx,dy)+.05,width,depth,(x1+x2)/2,(y1+y2)/2,z,'steel',{color,roughness:.72});b.rotation.z=Math.atan2(dy,dx);return b;}
function archLight(ctx){ctx.ambience("ventilation");ctx.scene.add(new ctx.THREE.HemisphereLight(0xd7e0df,0xa9ab93,2.25));ctx.scene.add(new ctx.THREE.AmbientLight(0xd4dfd8,.65));}
function bayArchitecture(ctx){
 // Full-height repair hall with a genuine side service annex and deep shutter pocket.
 floorArea(ctx,-6,6,-5.75,5.75,'concrete',0x70716a);
 floorArea(ctx,-7.39,-6,1.1,4.75,'concrete',0x77786d);
 floorArea(ctx,-2.17,2.17,-6.55,-5.75,'concrete',0x666b62);
 for(const seg of [[-6,-5.75,-2.17,-5.75],[2.17,-5.75,6,-5.75],[6,-5.75,6,5.75],[6,5.75,-6,5.75],[-6,5.75,-6,4.75],[-6,1.10,-6,-5.75]])wallRun(ctx,...seg,5.55,'concrete',0x83908c);
 wallRun(ctx,-7.39,1.1,-6,1.1,3.45,'concrete',0x7b887e);wallRun(ctx,-7.39,1.1,-7.39,4.75,3.45,'concrete',0x7b887e);wallRun(ctx,-7.39,4.75,-6,4.75,3.45,'concrete',0x7b887e);wallRun(ctx,-6,1.1,-6,4.75,2.1,'concrete',0x83908c,3.45,false);
 wallRun(ctx,-2.17,-5.75,-2.17,-6.55,3.54,'concrete',0x76847b);wallRun(ctx,-2.17,-6.55,2.17,-6.55,3.54,'concrete',0x76847b);wallRun(ctx,2.17,-6.55,2.17,-5.75,3.54,'concrete',0x76847b);wallRun(ctx,-2.17,-5.75,2.17,-5.75,2.01,'concrete',0x83908c,3.54,false);
 roofArea(ctx,-6,6,-5.75,5.75,5.55,'ceiling',0x85928a);roofArea(ctx,-7.39,-6,1.1,4.75,3.45,'ceiling',0x879084);roofArea(ctx,-2.17,2.17,-6.55,-5.75,3.54,'concrete',0x727c72);
 // High gantry beams and hanging light fixtures, rather than low ceiling grids.
 for(const z of [-4.0,0,4.0]){box(ctx,11.86,.26,.31,0,5.14,z,'steel',{color:0x48594f});for(const x of [-5.64,5.64])box(ctx,.21,5.36,.27,x,2.68,z,'steel',{color:0x566b5b});}
 for(const x of [-4.8,4.8])box(ctx,.16,.19,11.4,x,5.22,0,'steel',{color:0x566a5d});
 for(const [x,z] of [[-3.2,-1.3],[3.1,-1.5],[0,3]])for(const dz of [-.91,.91])rod(ctx,[x,3.58,z+dz],[x,5.22,z+dz],.018,'steel',{color:0x77887b});
 // Elevated inspection gallery along the wall preserves floor-level work areas.
 box(ctx,1.04,.13,5.16,-5.38,2.69,-2.01,'steel',{color:0x626c62,metalness:.50});for(const z of [-4.36,-2.15,.39]){rod(ctx,[-5.77,2.68,z],[-4.90,2.27,z],.04,'steel',{color:0x58695b});rod(ctx,[-4.91,2.74,z],[-4.91,3.61,z],.027,'steel',{color:0x9b9051});}rod(ctx,[-4.91,3.59,-4.55],[-4.91,3.59,.55],.032,'steel',{color:0xa59757});rod(ctx,[-4.91,3.14,-4.55],[-4.91,3.14,.55],.025,'steel',{color:0x98a087});
 for(const z of [-4.78,-1.7,1.4,4.5]){box(ctx,.068,.77,2.13,-5.87,4.49,z,'steel',{color:0x4c6054});box(ctx,.042,.62,1.96,-5.82,4.49,z,'glass',{color:0x8baba6,transparent:false,opacity:1,emissive:0x55867c,emissiveIntensity:.12});for(const dz of [-.64,0,.64])box(ctx,.060,.69,.043,-5.80,4.49,z+dz,'steel',{color:0x64766b});}
 // Narrow service annex with a visible threshold, return wall and spare storage.
 stripe(ctx,-5.94,2.93,.075,3.53,0xb0a05f);
 for(const z of [1.48,4.38])box(ctx,.20,3.46,.22,-6.07,1.73,z,'steel',{color:0x65766b});
 box(ctx,.11,1.43,1.14,-7.28,.88,3.02,'paintedMetal',{color:0x687e70});for(const y of [.4,.83,1.2])box(ctx,.42,.07,1.14,-7.12,y,3.02,'wood',{color:0x88775f});
 archLight(ctx);strip(ctx,-6.72,2.88,3.30,1.48,.58);
}
function officeArchitecture(ctx){
 // True L-shaped dispatch footprint: the short arm is a separately roofed filing niche.
 floorArea(ctx,-4.4,4.4,-3.95,3.95,'vinyl',0x566967);
 floorArea(ctx,-6.03,-4.4,.66,3.95,'vinyl',0x596b69);
 const outline=[[-4.4,-3.95],[4.4,-3.95],[4.4,3.95],[-6.03,3.95],[-6.03,.66],[-4.4,.66]];
 walls(ctx,outline,3.15,'plaster',0x899690);
 roofArea(ctx,-4.4,4.4,-3.95,3.95,3.15,'ceiling',0xa4a89c);roofArea(ctx,-6.03,-4.4,.66,3.95,2.69,'ceiling',0x969e90);
 wallRun(ctx,-4.4,.66,-4.4,3.95,.46,'plaster',0x83938a,2.69,false);
 // Thin suspended acoustic ceiling grid makes the compact office unlike open steel bays.
 for(let x=-3.45;x<4.30;x+=1.11)box(ctx,.025,.025,7.77,x,3.105,0,'paintedMetal',{color:0x778277});
 for(let z=-2.95;z<3.72;z+=1.11)box(ctx,8.62,.025,.025,0,3.104,z,'paintedMetal',{color:0x778277});
 for(const z of [.68,3.90])box(ctx,.22,2.69,.2,-4.43,1.345,z,'plaster',{color:0x778a81});
 for(const z of [1.22,3.47])box(ctx,.09,.065,1.12,-5.17,2.64,z,'ceiling',{color:0x87968b});
 // Filing niche has its own vent and lower perimeter strip.
 box(ctx,.065,.72,3.12,-5.91,.59,2.26,'paintedMetal',{color:0x68786f});
 box(ctx,1.61,.72,.065,-5.13,.59,.77,'paintedMetal',{color:0x68786f});
 box(ctx,1.58,.065,.07,-5.11,.99,.78,'wood',{color:0x4a514d});box(ctx,.07,.065,3.14,-5.88,.99,2.26,'wood',{color:0x4a514d});
 box(ctx,.12,.43,.60,-5.91,2.33,2.56,'steel',{color:0x657a70});for(let i=0;i<5;i++)box(ctx,.018,.045,.51,-5.839,2.17+i*.068,2.56,'paintedMetal',{color:0x3d564b});
 plate(ctx,'RECORDS ALCOVE',-5.80,2.4,1.77,1.02,.25,'#bcc7b0','#3c5649',Math.PI/2);
 archLight(ctx);strip(ctx,-5.16,2.31,2.59,1.6,.65);
}
function warehouseArchitecture(ctx){
 // Asymmetric, significantly wider shed. Its storage bump-out is visible behind the long shelving aisle.
 floorArea(ctx,-7.55,5.9,-5.35,5.35,'concrete',0x6c6f65);
 floorArea(ctx,-8.40,-7.55,-4.55,-1.55,'concrete',0x72776a);
 const outline=[[-7.55,-5.35],[5.9,-5.35],[5.9,5.35],[-7.55,5.35],[-7.55,-1.55],[-8.40,-1.55],[-8.40,-4.55],[-7.55,-4.55]];
 walls(ctx,outline,4.22,'brick',0x7f8780);
 // Two roof planes with higher ridge and exposed triangular trusses.
 const ridge=-.825,eave=4.22,peak=6.05;
 roofSlope(ctx,-7.55,eave,ridge,peak,-5.35,5.35,'steel',0x777e73,.20);
 roofSlope(ctx,ridge,peak,5.9,eave,-5.35,5.35,'steel',0x777e73,.20);
 roofArea(ctx,-8.40,-7.55,-4.55,-1.55,4.22,'steel',0x707d70);
 for(const z of [-5.33,5.33]){const shape=new ctx.THREE.Shape();shape.moveTo(-7.55,eave);shape.lineTo(ridge,peak);shape.lineTo(5.9,eave);shape.closePath();const pane=new ctx.THREE.Mesh(new ctx.THREE.ShapeGeometry(shape), material(ctx,'brick',{color:0x858d81,repeat:[5,2],side:ctx.THREE.DoubleSide}));pane.position.z=z;pane.receiveShadow=true;ctx.scene.add(pane);}
 for(const z of [-4.36,-.55,3.40]){beamLine(ctx,-7.45,4.25,ridge,5.92,z,.18,.23);beamLine(ctx,ridge,5.92,5.80,4.25,z,.18,.23);beamLine(ctx,-7.45,4.25,5.80,4.25,z,.16,.23);beamLine(ctx,-4.10,4.25,ridge,5.87,z,.10,.15);beamLine(ctx,ridge,5.87,2.54,4.25,z,.10,.15);beamLine(ctx,ridge,4.25,ridge,5.87,z,.095,.14);for(const x of [-7.23,5.64])box(ctx,.18,4.55,.25,x,2.27,z,'steel',{color:0x53675a});}
 for(let x=-6.7;x<5.8;x+=1.92){const yy=peak-(Math.abs(x-ridge)/6.725)*(peak-eave);box(ctx,.09,.12,10.51,x,yy-.19,0,'steel',{color:0x58695c});}
 for(const [x,z] of [[-3.04,-.88],[2.6,-1.45],[0,3.23]]){const yy=peak-(Math.abs(x-ridge)/6.725)*(peak-eave);for(const dz of [-.84,.84])rod(ctx,[x,3.73,z+dz],[x,yy-.13,z+dz],.019,'steel',{color:0x77867c});}
 for(const z of [-4.4,-1.85,.72,3.25]){box(ctx,.10,.60,1.86,-7.42,3.48,z,'steel',{color:0x526a5c});box(ctx,.08,.46,1.67,-7.36,3.48,z,'glass',{color:0x9cb0a5,transparent:false,opacity:1,emissive:0x638d7b,emissiveIntensity:.14});for(const dz of [-.53,0,.53])box(ctx,.10,.51,.05,-7.33,3.48,z+dz,'steel',{color:0x6b776a});}
 // Storage bump-out has short return walls and a separate small reserve stack.
 for(const z of [-4.5,-1.61])box(ctx,.16,4.18,.21,-7.58,2.10,z,'steel',{color:0x596b61});
 const recessFloor=box(ctx,1.48,.014,2.78,-7.97,.008,-3.05,'concrete',{color:0x656b5c,repeat:[1,2]});
 archLight(ctx);strip(ctx,-7.92,-3.04,3.96,1.65,.85);
}
function camera(ctx,x,y,z,tx,ty,tz,fov=70){ctx.camera.position.set(x,y,z);ctx.camera.fov=fov;ctx.camera.lookAt(tx,ty,tz);ctx.camera.updateProjectionMatrix();const bounce=new ctx.THREE.DirectionalLight(0xe1e6de,1.35);bounce.position.set(x,y,z);bounce.target.position.set(tx,ty,tz);ctx.scene.add(bounce,bounce.target);}
function strip(ctx,x,z,h=3.2,length=2.2,intensity=2.5,rotation=0,color=0xe5e6db){
 const g=group(ctx,x,h,z);g.rotation.y=rotation;
 box(ctx,.31,.10,length,0,0,0,'paintedMetal',{color:0x3f4849},g);
 box(ctx,.22,.055,length-.14,0,-.064,0,'default',{color:0xe9e8d6,emissive:color,emissiveIntensity:.75,roughness:.48},g);
 const p=new ctx.THREE.PointLight(color,intensity*7.0,17,1.42);at(p,0,-.2,0);g.add(p);
 return g;
}
function spot(ctx,x,y,z,tx,ty,tz,intensity=2,color=0xc6d1d0,angle=.78){const s=new ctx.THREE.SpotLight(color,intensity*7.5,27,angle,.42,1.35);at(s,x,y,z);s.target.position.set(tx,ty,tz);s.castShadow=true;s.shadow.mapSize.set(1024,1024);s.shadow.bias=-.0002;s.shadow.normalBias=.015;ctx.scene.add(s,s.target);return s;}
function directional(ctx,x,y,z,intensity=.32){const l=new ctx.THREE.DirectionalLight(0xc9d5e1,intensity*1.8);at(l,x,y,z);l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.camera.left=-8;l.shadow.camera.right=8;l.shadow.camera.top=8;l.shadow.camera.bottom=-8;l.shadow.bias=-.0001;ctx.scene.add(l);return l;}
function conduit(ctx,a,b,p,type='steel',color=0x697575,r=.03){return rod(ctx,a,b,r,type,{color,metalness:.55},p);}
function bolts(ctx,p,w,h,z,r=.018){for(const x of [-w/2+.06,w/2-.06])for(const y of [-h/2+.06,h/2-.06]){const b=cyl(ctx,r,.025,x,y,z,'steel',{color:0x4c565b},p,r,6);b.rotation.x=Math.PI/2;}}
function cabinet(ctx,x,z,w=.85,h=1.95,d=.42,color=0x63716d){const g=group(ctx,x,0,z);box(ctx,w,h,d,0,h/2,0,'paintedMetal',{color,roughness:.7},g);box(ctx,w-.05,h-.1,.025,0,h/2,d/2+.011,'paintedMetal',{color:color+0x080808},g);box(ctx,.034,.28,.055,w/2-.12,h*.55,d/2+.045,'steel',{color:0x313c40},g);for(let i=0;i<6;i++)box(ctx,w*.57,.018,.011,0,h-.125-i*.046,d/2+.03,'darkRubber',{color:0x232c2b},g);plate(ctx,'DANGER',0,h*.69,d/2+.027,w*.43,.13,'#c6a33a','#202321',0,g);for(const off of [-1,1])box(ctx,.055,.17,.04,-w/2+.06,h*.5+off*h*.34,d/2+.04,'steel',{color:0xa0a8a4},g);return g;}
function crate(ctx,x,y,z,w=.62,h=.49,d=.58,color=0x877451,rot=0){const g=group(ctx,x,y,z);g.rotation.y=rot;box(ctx,w,h,d,0,h/2,0,'wood',{color,repeat:[2,2],roughness:.87},g);for(const xx of [-1,1])for(const zz of [-1,1])box(ctx,.06,h+.03,.06,xx*(w/2-.025),h/2,zz*(d/2-.025),'wood',{color:0x706047},g);for(const yy of [.06,h-.06])box(ctx,w,.07,.045,0,yy,d/2+.015,'wood',{color:0x71644d},g);box(ctx,w+.025,.034,d+.025,0,h+.015,0,'wood',{color:0x948365},g);plate(ctx,'NLD',0,h*.54,d/2+.039,w*.34,.105,'#c6c0a4','#493b2a',0,g);return g;}
function drum(ctx,x,z,color=0x51645e,h=.79){const g=group(ctx,x,0,z);cyl(ctx,.285,h,0,h/2,0,'paintedMetal',{color,roughness:.65,metalness:.43},g);for(const yy of [.055,h*.32,h*.67,h-.04])cyl(ctx,.298,.035,0,yy,0,'steel',{color:0x636b64,roughness:.6},g);cyl(ctx,.275,.025,0,h+.008,0,'paintedMetal',{color},g);cyl(ctx,.055,.025,.16,h+.028,.02,'steel',{color:C.dark},g);plate(ctx,'OIL',0,h*.61,.287,.29,.16,'#c9bd80','#333830',0,g);return g;}
function toolbox(ctx,x,y,z,color=0x854439){const g=group(ctx,x,y,z);box(ctx,.64,.28,.36,0,.14,0,'paintedMetal',{color,roughness:.58,metalness:.35},g);box(ctx,.66,.067,.39,0,.307,0,'paintedMetal',{color:color+0x111111},g);for(const xx of [-.22,.22])box(ctx,.075,.075,.032,xx,.236,.199,'steel',{color:0xa1a4a1},g);for(const xx of [-.11,.11])rod(ctx,[xx,.34,0],[xx,.43,0],.028,'darkRubber',{color:0x23282a},g);rod(ctx,[-.11,.43,0],[.11,.43,0],.028,'darkRubber',{color:0x23282a},g);return g;}
function cone(ctx,x,z,color=0xbc5e27){const g=group(ctx,x,0,z);box(ctx,.43,.047,.43,0,.025,0,'darkRubber',{color:0x27292a},g);cyl(ctx,.05,.61,0,.33,0,'paintedMetal',{color},g,.162);cyl(ctx,.093,.092,0,.365,0,'paintedMetal',{color:0xe6dfba},g,.115);return g;}
function chair(ctx,x,z,rot=0,color=0x3f5659){const g=group(ctx,x,0,z);g.rotation.y=rot;box(ctx,.49,.085,.49,0,.48,0,'fabric',{color},g);box(ctx,.47,.46,.09,0,.78,-.22,'fabric',{color},g);for(const xx of [-.18,.18])for(const zz of [-.18,.18])rod(ctx,[xx,.44,zz],[xx*1.16,.025,zz*1.16],.025,'steel',{color:0x555f61},g);for(const xx of [-.17,.17])rod(ctx,[xx,.45,-.2],[xx,.92,-.23],.021,'steel',{color:0x555f61},g);return g;}
function table(ctx,x,z,w,d,h=.94,color=0x69706d,rot=0){const g=group(ctx,x,0,z);g.rotation.y=rot;box(ctx,w,.1,d,0,h-.05,0,'wood',{color:0x74674f,roughness:.79,repeat:[3,1]},g);for(const xx of [-1,1])for(const zz of [-1,1])box(ctx,.08,h-.1,.08,xx*(w/2-.08),(h-.1)/2,zz*(d/2-.08),'paintedMetal',{color},g);box(ctx,w-.1,.08,.08,0,.25,-d/2+.08,'paintedMetal',{color},g);return g;}
function stool(ctx,x,z){const g=group(ctx,x,0,z);cyl(ctx,.225,.08,0,.66,0,'leather',{color:0x765443},g);for(let i=0;i<4;i++){const a=i*Math.PI*.5;rod(ctx,[Math.cos(a)*.12,.63,Math.sin(a)*.12],[Math.cos(a)*.24,.035,Math.sin(a)*.24],.026,'steel',{color:0x737d7b},g);}return g;}
function pallet(ctx,x,z,rot=0){const g=group(ctx,x,0,z);g.rotation.y=rot;for(const xx of [-.35,0,.35])box(ctx,.12,.095,.85,xx,.05,0,'wood',{color:0x76634a},g);for(let z=-.35;z<=.36;z+=.175)box(ctx,1.03,.06,.12,0,.13,z,'wood',{color:0x968165},g);return g;}
function sack(ctx,x,z,color=0x52563a){const g=group(ctx,x,0,z);const m=sphere(ctx,.31,0,.28,0,'fabric',{color,roughness:.97},g);m.scale.set(1.22,.9,.9);cyl(ctx,.065,.13,0,.55,0,'fabric',{color},g);rod(ctx,[-.055,.54,0],[.06,.54,.025],.012,'fabric',{color:0xc1b18a},g);return g;}
function move(ctx,label,obj,delta=[.38,0,.14],rotate=.6){ctx.register(label,obj,{move:delta,rotate});return obj;}
function extra(ctx,label,obj){obj.visible=false;ctx.extra(label,obj);return obj;}
function door(ctx,x,z,w=1.1,h=2.22,color=0x596662){
 const frame=group(ctx,x,0,z);box(ctx,w+.16,h+.13,.12,0,h/2,0,'steel',{color:C.dark},frame);const hinge=group(ctx,-w/2+.015,0,.078,frame);box(ctx,w,.07,.10,w/2,h-.035,0,'paintedMetal',{color},hinge);box(ctx,w,h,.095,w/2,h/2,0,'paintedMetal',{color,metalness:.2,roughness:.69},hinge);box(ctx,.078,.078,.11,w-.16,h*.47,.077,'steel',{color:0xa6a9a2},hinge);rod(ctx,[w-.16,h*.47,.13],[w-.33,h*.47,.13],.022,'steel',{color:0xa6a9a2},hinge);for(const yy of [.31,h-.3])box(ctx,.065,.12,.045,0,yy,.06,'steel',{color:0x818988},hinge);return hinge;
}
function shutter(ctx,x,z,w,h,base=.0){const frame=group(ctx,x,base,z);box(ctx,w+.17,h+.18,.11,0,h/2,0,'darkRubber',{color:0x161b1b},frame);for(const xx of [-1,1])box(ctx,.12,h+.14,.18,xx*(w/2+.055),h/2,.085,'steel',{color:0x4f5857},frame);box(ctx,w+.24,.26,.24,0,h+.13,.13,'steel',{color:0x59625f},frame);const slats=group(ctx,0,0,.10,frame);for(let i=0;i<Math.ceil(h/.13);i++)box(ctx,w-.04,.115,.072,0,.065+i*.13,0,'steel',{color:i%2?0x697775:0x5e6b69,roughness:.77},slats);box(ctx,w,.16,.12,0,.085,.006,'paintedMetal',{color:0x887b40},slats);return slats;}
function rail(ctx,x,z1,z2){const len=z2-z1,z=(z1+z2)/2;box(ctx,.16,.045,len,x,-.018,z,'steel',{color:0x343b3e});box(ctx,.08,.11,len,x,.045,z,'steel',{color:0x737d81,roughness:.38,metalness:.65});box(ctx,.13,.045,len,x,.115,z,'steel',{color:0x939d9c,roughness:.27,metalness:.72});}
function vent(ctx,x,y,z,w=1.2,h=.45,p){const g=group(ctx,x,y,z,p);box(ctx,w,h,.08,0,0,0,'steel',{color:0x555e5e},g);for(let i=0;i<6;i++)box(ctx,w-.09,.045,.03,0,-h/2+.06+i*(h-.12)/5,.058,'paintedMetal',{color:0x2a393b},g);bolts(ctx,g,w,h,.06);return g;}
function signChange(ctx,label,x,y,z,w,h,normal,changed,rot=0,p){const a=plate(ctx,normal,x,y,z,w,h,'#d0c09a','#413925',rot,p),b=plate(ctx,changed,x,y,z+.003,w,h,'#a34339','#f0e0c5',rot,p);b.visible=false;ctx.custom('PICTURE',label,()=>{a.visible=false;b.visible=true;},()=>{a.visible=true;b.visible=false;});return a;}


// Additional authentic depot dressing: worn drainage, reels, storage and work surfaces.
function drain(ctx,x,z,w=.42,d=1.10,rot=0){const g=group(ctx,x,.012,z);g.rotation.y=rot;box(ctx,w,.022,d,0,0,0,'steel',{color:0x5c6662,metalness:.50},g);box(ctx,w-.08,.023,d-.08,0,.005,0,'darkRubber',{color:0x2c3935},g);for(let zz=-d/2+.08;zz<d/2-.06;zz+=.07)box(ctx,w-.08,.017,.025,0,.021,zz,'steel',{color:0x7b837b},g);return g;}
function paintMark(ctx,text,x,z,w,h,rotation=0,bg='#797b68',fg='#d5c483'){const p=plate(ctx,text,x,.014,z,w,h,bg,fg);p.rotation.set(-Math.PI/2,0,rotation);p.material.transparent=true;p.material.opacity=.82;return p;}
function reel(ctx,x,z,rot=0,color=0xaa8751){const g=group(ctx,x,0,z);g.rotation.y=rot;for(const zz of [-.16,.16]){const f=cyl(ctx,.34,.05,0,.355,zz,'paintedMetal',{color,roughness:.87},g);f.rotation.x=Math.PI/2;}const mid=cyl(ctx,.25,.28,0,.355,0,'darkRubber',{color:0x41453b},g);mid.rotation.x=Math.PI/2;for(let zz=-.12;zz<.13;zz+=.045){const winding=new ctx.THREE.Mesh(new ctx.THREE.TorusGeometry(.253,.023,8,22),material(ctx,'darkRubber',{color:0x363e37,roughness:.95}));at(winding,0,.355,zz);g.add(winding);}const hub=cyl(ctx,.07,.37,0,.355,0,'steel',{color:0x91978b},g);hub.rotation.x=Math.PI/2;rod(ctx,[.02,.06,-.17],[.21,.04,-.47],.02,'darkRubber',{color:0x393f38},g);return g;}
function drawers(ctx,x,z,w=.9,h=.82,d=.48,rot=0,colour=0x687a70){const g=group(ctx,x,0,z);g.rotation.y=rot;box(ctx,w,h,d,0,h/2,0,'paintedMetal',{color:colour},g);box(ctx,w+.04,.055,d+.04,0,h+.024,0,'steel',{color:0x69736b},g);for(let i=0;i<5;i++){const yy=.10+i*(h-.16)/5;box(ctx,w-.047,.115,.022,0,yy,d/2+.018,'paintedMetal',{color:colour+0x0a0a0a},g);rod(ctx,[-.14,yy,d/2+.045],[.14,yy,d/2+.045],.016,'steel',{color:0xa4aaa0},g);}for(const xx of [-.33,.33])for(const zz of [-.16,.16]){const a=cyl(ctx,.06,.045,xx,.05,zz,'darkRubber',{color:0x293531},g);a.rotation.x=Math.PI/2;}return g;}
function paperPile(ctx,x,y,z,rot=0){const g=group(ctx,x,y,z);g.rotation.y=rot;for(let i=0;i<4;i++)box(ctx,.31,.012,.42,0,.006+i*.010,0,'default',{color:0xd3d1ba-i*0x050503,roughness:.97},g);for(let i=0;i<7;i++)box(ctx,.21-(i%3)*.036,.002,.009,-.018,.049,-.124+i*.04,'default',{color:0x66796d},g);return g;}
function lowBarrier(ctx,x,z,rot=0){const g=group(ctx,x,0,z);g.rotation.y=rot;for(const xx of [-.43,.43]){box(ctx,.20,.045,.36,xx,.024,0,'steel',{color:0x777969},g);rod(ctx,[xx,.05,0],[xx,.91,0],.033,'paintedMetal',{color:0xb4a052},g);}rod(ctx,[-.43,.84,0],[.43,.84,0],.036,'paintedMetal',{color:0xb4a052},g);rod(ctx,[-.43,.47,0],[.43,.47,0],.025,'paintedMetal',{color:0xa69553},g);box(ctx,.64,.13,.038,0,.675,.014,'paintedMetal',{color:0xb1a05b},g);for(let i=0;i<5;i++){const b=box(ctx,.058,.122,.005,-.265+i*.13,.674,.036,'darkRubber',{color:0x40473d},g);b.rotation.z=-.42;}return g;}

function workshop(ctx){
 bayArchitecture(ctx);
 camera(ctx,5.38,3.42,5.12,-1.5,1.62,-1.85,71);
 // Steel cross beams, surface safety stripes, and twin inset wheel-track channels.
 // Upper trusses are constructed by bayArchitecture; no low false ceiling.
 for(const x of [-.79,.79]){box(ctx,.37,.035,11.8,x,.001,-.42,'darkRubber',{color:0x353d3d});rail(ctx,x,-6.28,5.38);}
 for(let z=-4.9;z<5.4;z+=1.05){for(const x of [-.79,.79]){box(ctx,.27,.032,.17,x,.009,z,'steel',{color:0x4c5250});for(const dx of [-.09,.09])cyl(ctx,.022,.035,x+dx,.035,z,'steel',{color:0x8a9290},null,.022,6);}}
 for(const x of [-1.31,1.31])stripe(ctx,x,0,.055,10.3,0xbdad56);
 for(let z=-4.65;z<4.9;z+=.72)stripe(ctx,2.52,z,.075,.42,0xa89743);
 // Workshop bay rolling shutter, dark aperture behind, frame, and lower stops.
 const bay=shutter(ctx,0,-6.36,3.98,3.13);ctx.custom('DOOR','Bay 3 roll-up shutter',()=>bay.position.set(0,1.96,.10),()=>bay.position.set(0,0,.10));
 plate(ctx,'BAY 03',0,3.44,-5.37,1.62,.29,'#c8bc8b','#242b28',0,null,'MAINTENANCE');
 for(const x of [-2.24,2.24]){box(ctx,.19,2.97,.21,x,1.51,-5.39,'steel',{color:0x505a56});box(ctx,.19,.42,.23,x,.23,-5.37,'paintedMetal',{color:C.yellow});}
 // Raised wall plinths, pipes and conduits.
 for(const x of [-5.49,5.49]){for(const z of [-4,0,4]){box(ctx,.27,3.65,.22,x,1.83,z,'concrete',{color:0x696f68});box(ctx,.28,.65,.24,x,.32,z,'paintedMetal',{color:0x918343});}}
 for(const y of [2.79,3.05]){conduit(ctx,[-5.56,y,-5.42],[-5.56,y,5.42],null,'steel',0x67736e,.035);for(let z=-5;z<5;z+=1.3)box(ctx,.09,.09,.12,-5.6,y,z,'steel',{color:0x343d3c});}
 for(let z=-4.5;z<4.5;z+=2.4){box(ctx,.13,.45,.38,-5.73,1.1,z,'paintedMetal',{color:0x5c6460});for(const zz of [-.09,.09])box(ctx,.017,.1,.09,-5.64,1.12,z+zz,'darkRubber',{color:0x292f2e});}
 // Utility bench; turn the long axis parallel to the side wall. Rear tool board faces camera.
 const wb=table(ctx,-4.4,-.75,3.35,.92,.96,0x586965,Math.PI/2);
 const peg=box(ctx,.095,1.03,3.17,-5.04,1.53,-.75,'wood',{color:0x766852,roughness:.91});
 for(let y=1.14;y<1.92;y+=.15)for(let z=-2.19;z<.78;z+=.22){const dot=cyl(ctx,.012,.012,-4.985,y,z,'darkRubber',{color:0x303932});dot.rotation.z=Math.PI/2;}
 // Hanging tools are individually modelled; no fake flat decals.
 for(let i=0;i<7;i++){const z=-1.92+i*.43,top=1.88-(i%3)*.10;rod(ctx,[-4.91,top,z],[-4.91,top-.32,z],.025,'steel',{color:0x9ea5a0});const r=cyl(ctx,.058,.028,-4.91,top-.34,z,'steel',{color:0x9ea5a0},null,.058,8);r.rotation.z=Math.PI/2;rod(ctx,[-4.985,top+.04,z],[-4.88,top+.04,z],.012,'steel',{color:0x858e8a});}
 // Bench vise at near end, vernier tray, folded cable spool, and tool case.
 box(ctx,.28,.065,.29,-4.39,.99,.59,'steel',{color:0x3c4848});box(ctx,.30,.18,.26,-4.39,1.11,.59,'paintedMetal',{color:0x355b57});box(ctx,.16,.12,.19,-4.5,1.24,.59,'steel',{color:0x8a9291});box(ctx,.12,.12,.19,-4.29,1.24,.59,'steel',{color:0x7f8986});rod(ctx,[-4.6,1.1,.59],[-4.16,1.1,.59],.022,'steel',{color:0xa4afa9});
 const caseA=toolbox(ctx,-4.40,.96,-1.08,0xa94b36);caseA.rotation.y=Math.PI/2;move(ctx,'Red tool case',caseA,[0,0,.62],.85);
 const caliper=group(ctx,-4.42,1.0,-1.96);rod(ctx,[0,0,-.18],[0,0,.2],.022,'steel',{color:0xa0a8a4},caliper);box(ctx,.16,.028,.045,-.05,0,-.17,'steel',{color:0xb4b7ac},caliper);box(ctx,.14,.028,.045,-.05,0,.06,'steel',{color:0xb4b7ac},caliper);move(ctx,'Bench measuring caliper',caliper,[.10,0,.33],1.45);
 move(ctx,'Round work stool',stool(ctx,-3.35,.27),[.58,0,-.45],.8);
 // Oil drum pair and spill collection tray, at the side of the track.
 move(ctx,'Amber oil drum',drum(ctx,-3.37,-3.18,0xb08b4a),[.63,0,.40],.4);const drumB=drum(ctx,-4.12,-3.47,0x51675e);box(ctx,1.5,.045,.88,-3.78,.045,-3.28,'darkRubber',{color:0x303a35});
 // Red floor jack with a low silhouette and articulated handle.
 const jack=group(ctx,-1.86,0,1.20);box(ctx,.84,.22,.42,0,.17,0,'paintedMetal',{color:0xad5144},jack);cyl(ctx,.13,.09,-.15,.33,0,'steel',{color:0xa0a5a0},jack);for(const xx of [-.29,.29])for(const zz of [-.22,.22]){const wh=cyl(ctx,.085,.055,xx,.09,zz,'darkRubber',{color:0x252b2a},jack);wh.rotation.x=Math.PI/2;}rod(ctx,[.34,.2,0],[.68,1.10,0],.035,'steel',{color:0x626a67},jack);rod(ctx,[.68,1.10,-.13],[.68,1.10,.13],.038,'darkRubber',{color:0x272c2c},jack);move(ctx,'Hydraulic floor jack',jack,[-.38,0,-.72],1.35);
 // Mobile parts cart, spare wheel and tray of small fittings.
 const cart=group(ctx,2.86,0,-2.72);for(const yy of [.27,.89])box(ctx,.92,.085,.59,0,yy,0,'paintedMetal',{color:0x566e63},cart);for(const xx of [-.4,.4])for(const zz of [-.23,.23]){rod(ctx,[xx,.11,zz],[xx,.93,zz],.035,'steel',{color:0x737d78},cart);let wheel=cyl(ctx,.10,.065,xx,.11,zz,'darkRubber',{color:0x272f2f},cart);wheel.rotation.x=Math.PI/2;}for(let xx=-.31;xx<.4;xx+=.19){cyl(ctx,.045,.06,xx,.975,.015,'steel',{color:0x959c98},cart,.045,8);}move(ctx,'Green parts trolley',cart,[.75,0,.65],-.75);
 const wheel=group(ctx,3.56,0,-3.83);let wr=cyl(ctx,.43,.245,0,.44,0,'darkRubber',{color:0x202728},wheel);wr.rotation.z=Math.PI/2;let rim=cyl(ctx,.29,.26,0,.44,0,'steel',{color:0x83918e},wheel);rim.rotation.z=Math.PI/2;for(let i=0;i<6;i++){let a=i*Math.PI/3;let hub=cyl(ctx,.028,.27,0,.44+Math.cos(a)*.17,Math.sin(a)*.17,'steel',{color:0x3e4947},wheel,.028,6);hub.rotation.z=Math.PI/2;}move(ctx,'Spare maintenance wheel',wheel,[.45,0,.64],.85);
 const cab=cabinet(ctx,4.72,-5.15,.95,2.08,.58,0x667b70);cab.rotation.y=-Math.PI/6;const cab2=cabinet(ctx,3.71,-5.15,.85,2.08,.55,0x6c7d71);cab2.rotation.y=-.13;
 plate(ctx,'LOCK OUT',-3.63,2.16,-5.435,1.5,.43,'#d1c17d','#242b28',0,null,'BEFORE SERVICING');
 signChange(ctx,'Maintenance warning panel',2.67,2.22,-5.397,1.28,.42,'KEEP CLEAR','DO NOT EXIT');
 const aux=door(ctx,-4.58,-5.49,1.23,2.34,0x52605c);ctx.custom('DOOR','Workshop access door',()=>aux.rotation.y=-.88,()=>aux.rotation.y=0);
 // Fire extinguisher and pressure gauge mounted to wall.
 const exting=group(ctx,5.43,0,-.86);cyl(ctx,.15,.5,0,.49,0,'paintedMetal',{color:0x9c3329},exting);sphere(ctx,.145,0,.73,0,'paintedMetal',{color:0x9c3329},exting);rod(ctx,[0,.82,0],[.11,.9,0],.02,'steel',{color:0x9b9c91},exting);rod(ctx,[0,.82,0],[.13,.65,.08],.018,'darkRubber',{color:0x212727},exting);plate(ctx,'FIRE',0,.5,.148,.18,.10,'#e3deba','#5b2922',0,exting);

 // Near-side servicing stations dress the empty shoulders without occupying the rail bed.
 for(const z of [-1.95,1.1,3.6]){drain(ctx,-1.54,z,.25,.78);drain(ctx,1.54,z,.25,.78);}
 for(const [x,z] of [[-2.7,3.68],[2.8,3.62]]){paintMark(ctx,'KEEP CLEAR',x,z,1.36,.45,Math.PI,'#77796a','#c4b56d');}
 const extBench=table(ctx,-4.68,2.60,2.13,.80,.91,0x596a62,Math.PI/2);
 box(ctx,.70,.065,.58,-4.68,.947,2.12,'darkRubber',{color:0x414c40});for(let i=0;i<5;i++){const s=cyl(ctx,.045,.09,-4.89+i*.092,1.008,2.12,'steel',{color:0x919b8e},null,.039,8);s.rotation.x=1.57;}
 move(ctx,'Crimson tool drawers',drawers(ctx,-4.14,3.51,.9,.76,.49,Math.PI/2,0x926050),[.45,0,-.33],.32);
 const partsTray=group(ctx,-4.73,.91,2.94);box(ctx,.48,.043,.44,0,.04,0,'paintedMetal',{color:0x5c776e},partsTray);for(const xx of [-.23,.23])box(ctx,.036,.105,.44,xx,.09,0,'paintedMetal',{color:0x637d6d},partsTray);for(const zz of [-.21,.21])box(ctx,.48,.10,.035,0,.085,zz,'paintedMetal',{color:0x637d6d},partsTray);for(let i=0;i<6;i++)cyl(ctx,.036,.084,-.16+(i%3)*.16,.09,-.10+Math.floor(i/3)*.18,'steel',{color:0xa1ada2},partsTray,.036,6);
 move(ctx,'Extension-bench parts tray',partsTray,[.07,0,.27],.46);
 move(ctx,'Coiled workshop cable reel',reel(ctx,3.41,1.12,-.28,0xb28951),[.44,0,.54],.64);
 lowBarrier(ctx,3.8,3.36,.67);
 box(ctx,.10,.64,1.70,5.72,1.56,2.86,'paintedMetal',{color:0x535f58});for(let z=2.18;z<3.61;z+=.32){const a=box(ctx,.16,.32,.15,5.61,1.55,z,'steel',{color:0x8a9183});const b=cyl(ctx,.065,.08,5.5,1.55,z,'darkRubber',{color:0x35463c});b.rotation.z=1.57;}plate(ctx,'240 V / ISOLATE',5.61,2.12,2.86,1.63,.39,'#cdbe80','#485039',-Math.PI/2);
 for(const yy of [2.78,2.94])conduit(ctx,[5.67,yy,-2.08],[5.67,yy,4.86],null,'steel',0x69786b,.03);

 extra(ctx,'Warning cone by track',cone(ctx,1.86,2.8));extra(ctx,'Black canvas overnight bag',sack(ctx,-2.4,-.77,0x292f30));
 strip(ctx,-3.2,-1.3,3.51,2.68,2.1);strip(ctx,3.1,-1.5,3.51,2.68,2.15);strip(ctx,0,3,3.51,2.4,1.9);spot(ctx,3.7,3.32,3.0,-3.5,.75,-1.4,3.2,0xd1ddd4,.95);directional(ctx,2,4,2,.28);
 ctx.intruder(1.88,0,-4.73,Math.PI*.13);
}

function monitor(ctx,x,y,z,rot=0,screenColor=0x6a9d97,p){const g=group(ctx,x,y,z,p);g.rotation.y=rot;box(ctx,.64,.45,.12,0,.42,0,'darkRubber',{color:0x292f30},g);box(ctx,.565,.36,.024,0,.43,.071,'glass',{color:screenColor,roughness:.7,emissive:screenColor,emissiveIntensity:.19},g);for(let i=0;i<4;i++)box(ctx,.44-.038*i,.012,.004,-.01,.54-i*.054,.087,'paintedMetal',{color:i===2?0x9cb684:0x466b66,emissive:0x567c67,emissiveIntensity:.21},g);box(ctx,.29,.044,.26,0,.058,.015,'steel',{color:0x434d4b},g);box(ctx,.10,.18,.1,0,.17,-.05,'steel',{color:0x434d4b},g);let diode=box(ctx,.028,.015,.012,.25,.218,.077,'default',{color:0x7dbb63,emissive:0x6bcc4c,emissiveIntensity:.6},g);led(ctx,diode);display(ctx,g,0,.43,.091,.55,.34,'depot');return g;}
function radio(ctx,x,y,z,rot=0){const g=group(ctx,x,y,z);g.rotation.y=rot;box(ctx,.18,.37,.105,0,.185,0,'darkRubber',{color:0x2e3b3c},g);box(ctx,.132,.077,.015,0,.27,.061,'glass',{color:0x9ca77d},g);for(let i=0;i<4;i++)box(ctx,.122,.018,.015,0,.07+i*.033,.064,'paintedMetal',{color:0x20292a},g);rod(ctx,[.058,.36,0],[.058,.63,-.01],.014,'darkRubber',{color:0x252d2c},g);cyl(ctx,.027,.06,-.05,.39,0,'darkRubber',{color:0x252d2c},g);return g;}
function binder(ctx,x,y,z,color=0x38635d,rot=0){const g=group(ctx,x,y,z);g.rotation.y=rot;box(ctx,.31,.052,.41,0,.025,0,'fabric',{color},g);box(ctx,.272,.035,.362,0,.036,.02,'default',{color:0xddd9c8},g);box(ctx,.32,.013,.415,0,.059,0,'fabric',{color},g);for(const xx of [-.065,.0,.065])box(ctx,.019,.003,.21,xx,.067,.02,'default',{color:0xa8a491},g);return g;}
function mug(ctx,x,y,z,color=0xe3d5b7){const g=group(ctx,x,y,z);cyl(ctx,.085,.135,0,.067,0,'default',{color,roughness:.52},g);cyl(ctx,.076,.006,0,.137,0,'default',{color:0x4f3327,roughness:.74},g);const handle=new ctx.THREE.Mesh(new ctx.THREE.TorusGeometry(.062,.016,9,16),material(ctx,'default',{color}));at(handle,.098,.075,0);g.add(handle);return g;}
function controlRoom(ctx){
 officeArchitecture(ctx);camera(ctx,3.94,2.78,3.54,-1.72,1.35,-1.70,73);
 // Lower painted rail, shadow gap and baseboards.
 for(const zz of [-3.79,3.79])box(ctx,8.5,.75,.07,0,.6,zz,'paintedMetal',{color:0x68776f});box(ctx,.07,.75,7.58,4.23,.6,0,'paintedMetal',{color:0x68776f});box(ctx,.07,.75,4.41,-4.23,.6,-1.585,'paintedMetal',{color:0x68776f});
 for(const zz of [-3.74,3.74])box(ctx,8.5,.055,.065,0,.995,zz,'wood',{color:0x4a514d});box(ctx,.065,.055,7.58,4.19,.995,0,'wood',{color:0x4a514d});box(ctx,.065,.055,4.41,-4.19,.995,-1.585,'wood',{color:0x4a514d});
 // Observation window onto the dim signalling hall: tinted glass, frames, mullions.
 box(ctx,4.34,1.65,.13,-.52,1.93,-3.73,'steel',{color:0x384746});box(ctx,4.07,1.43,.024,-.52,1.93,-3.647,'glass',{color:0x29494c,roughness:.37,metalness:.05},null);for(const x of [-2.56,-1.20,.14,1.51])box(ctx,.075,1.49,.068,x,1.93,-3.60,'steel',{color:0x687671});box(ctx,4.18,.07,.068,-.52,1.93,-3.60,'steel',{color:0x697775});
 box(ctx,4.56,.095,.31,-.52,1.06,-3.58,'wood',{color:0x70675a});
 // Simulated distant silhouettes on the opaque-tinted observation window.
 for(const xx of [-2.08,-1.42,-.13,.53,1.22])box(ctx,.038,1.21,.007,xx,1.95,-3.626,'paintedMetal',{color:0x2a4547});for(const x of [-2.12,-.77,.62])box(ctx,.72,.042,.006,x,2.34,-3.622,'default',{color:0x78908e,emissive:0x66817b,emissiveIntensity:.11});
 // Main L-shaped dispatch desk: console, equipment and phones.
 table(ctx,-.53,-2.5,4.7,1.08,1.05,0x4f625c);table(ctx,-3.54,-.56,2.85,.98,1.05,0x4c5e58,Math.PI/2);
 for(const x of [-2.45,-1.18,.12,1.15]){box(ctx,.7,.07,.44,x,1.055,-2.1,'darkRubber',{color:0x333b3d});for(let xx=-.27;xx<.29;xx+=.071)for(let zz=-.15;zz<.15;zz+=.064){box(ctx,.047,.018,.044,x+xx,1.099,-2.1+zz,'paintedMetal',{color:0x787f79});}}
 const m1=monitor(ctx,-2.16,1.05,-2.76,-.10,0x69918a);move(ctx,'Left dispatch monitor',m1,[.51,0,.06],.42);
 monitor(ctx,-1.31,1.05,-2.76,.015,0x70968a);const m3=monitor(ctx,-.43,1.05,-2.76,.11,0x587e75);move(ctx,'Track diagram monitor',m3,[.38,0,-.08],-.55);monitor(ctx,.56,1.05,-2.76,.15,0x638a83);
 // Side console with big labelled switches, panel meters and indicator lamps.
 const panel=group(ctx,-3.54,1.05,-1.39);panel.rotation.y=Math.PI/2;box(ctx,1.22,.29,.66,0,.15,0,'paintedMetal',{color:0x4f625e},panel);for(let i=0;i<6;i++){box(ctx,.09,.04,.09,-.46+i*.184,.317,-.13,'steel',{color:0x2c3a3a},panel);cyl(ctx,.036,.046,-.46+i*.184,.359,-.13,'default',{color:i%3===0?0xa95742:0x729d64,emissive:i%3===0?0x742c22:0x47743d,emissiveIntensity:.4},panel);box(ctx,.062,.039,.15,-.46+i*.184,.325,.14,'darkRubber',{color:0x96a69b},panel);}plate(ctx,'TRACK RELAY',0,.17,.34,.71,.095,'#a1b1a3','#2b3633',0,panel);
 // A telephone with handset and curly lead.
 const phone=group(ctx,1.1,1.05,-2.15);box(ctx,.39,.095,.32,0,.055,0,'darkRubber',{color:0x333c3c},phone);for(let i=0;i<4;i++)for(let j=0;j<3;j++)box(ctx,.048,.025,.045,-.105+j*.069,.113,-.1+i*.06,'paintedMetal',{color:0xa7aba0},phone);box(ctx,.105,.085,.42,.19,.09,0,'darkRubber',{color:0x202b2c},phone);for(const zz of [-.155,.155])box(ctx,.165,.105,.11,.19,.1,zz,'darkRubber',{color:0x202b2c},phone);rod(ctx,[.22,.06,-.2],[.33,.015,-.24],.014,'darkRubber',{color:0x212b2c},phone);move(ctx,'Desk telephone',phone,[-.32,0,.15],.35);
 move(ctx,'Handheld radio',radio(ctx,-2.85,1.05,.28,Math.PI/2),[.08,0,.47],.8);
 move(ctx,'Green duty binder',binder(ctx,-.15,1.06,-2.14,0x407365,.18),[.53,0,.07],-.75);
 move(ctx,'Dispatch coffee mug',mug(ctx,.99,1.055,-2.85,0xdfd3b0),[-.36,0,.27],.8);
 const seat1=chair(ctx,-1.57,-1.16,Math.PI,0x4d6262);move(ctx,'Dispatch chair',seat1,[.75,0,.58],1.4);move(ctx,'Spare chair',chair(ctx,-3.0,.59,-Math.PI/2,0x4c5758),[.36,0,.55],-.95);
 // Wall clock, wall map, emergency access and filing cabinets.
 const clock=group(ctx,-3.25,2.62,-3.69);const face=cyl(ctx,.29,.066,0,0,0,'default',{color:0xe6e3c9},clock);face.rotation.x=Math.PI/2;clockFace(ctx,clock,.29,{anomaly:true,style:'depot'});
 const board=group(ctx,-4.17,2.10,-.03);board.rotation.y=Math.PI/2;box(ctx,2.23,1.08,.075,0,0,0,'wood',{color:0x7c7157},board);box(ctx,2.05,.91,.012,0,0,.043,'default',{color:0xb7b6a0},board);for(const dx of [-.65,0,.65]){box(ctx,.45,.64,.009,dx,.02,.055,'default',{color:0xd1d1b9},board);for(let i=0;i<6;i++)box(ctx,.31,.009,.004,dx,.22-i*.075,.061,'default',{color:0x71817a},board);sphere(ctx,.017,dx,.315,.061,'paintedMetal',{color:0x883e2f},board);}
 signChange(ctx,'Shift instruction notice',2.48,2.41,-3.73,.97,.42,'NIGHT SHIFT','NO STAFF');
 const access=door(ctx,3.13,-3.68,1.07,2.15,0x4e625b);ctx.custom('DOOR','Control-room access door',()=>access.rotation.y=-1.05,()=>access.rotation.y=0);plate(ctx,'STAFF ONLY',3.13,2.42,-3.55,1.10,.21,'#c7bc92','#35443b');
 for(let i=0;i<2;i++){const file=cabinet(ctx,3.62,-1.38+i*.9,.73,1.53,.47,0x66766d);file.rotation.y=-Math.PI/2;}
 const basket=group(ctx,-2.5,0,1.57);cyl(ctx,.16,.36,0,.18,0,'paintedMetal',{color:0x485750},basket,.22);cyl(ctx,.155,.023,0,.37,0,'darkRubber',{color:0x252e2b},basket);for(let i=0;i<4;i++){const b=sphere(ctx,.08,Math.sin(i*1.5)*.07,.39,Math.cos(i*1.5)*.07,'default',{color:0xc5c4ac},basket);b.scale.y=.6;}move(ctx,'Paper waste basket',basket,[.75,0,-.15],.35);

 // Secondary roster station and waiting benches create a believable staffed office footprint.
 const rosterDesk=table(ctx,-2.79,2.26,1.74,.73,.91,0x56675e,.18);
 const ledger=paperPile(ctx,-2.86,.912,2.20,.25);move(ctx,'Open shift records',ledger,[.35,0,.13],.57);
 const deskLamp=group(ctx,-3.35,.91,2.11);cyl(ctx,.13,.035,0,.022,0,'paintedMetal',{color:0x475e50},deskLamp);rod(ctx,[0,.05,0],[-.05,.48,-.04],.019,'steel',{color:0x65796c},deskLamp);rod(ctx,[-.05,.48,-.04],[.14,.64,-.04],.022,'steel',{color:0x65796c},deskLamp);const shade=cyl(ctx,.065,.19,.14,.59,-.04,'paintedMetal',{color:0x768b70},deskLamp,.15);shade.rotation.z=-.25;cyl(ctx,.06,.023,.14,.49,-.04,'default',{color:0xdfdbb9,emissive:0xd8c991,emissiveIntensity:.24},deskLamp);
 drawers(ctx,-3.39,2.23,.48,.60,.48,.18,0x68786b);move(ctx,'Roster-side chair',chair(ctx,-1.95,2.61,-2.48,0x616e5f),[.5,0,-.35],.7);
 const records=group(ctx,-5.79,1.51,2.53);records.rotation.y=Math.PI/2;box(ctx,1.27,.56,.19,0,0,0,'paintedMetal',{color:0x64796b},records);for(let i=0;i<5;i++){const folder=box(ctx,.19,.47,.17,-.48+i*.239,.015,.04,'fabric',{color:[0x83765b,0x607d75,0x929179,0x9c6c51,0x56706c][i]},records);box(ctx,.12,.10,.011,-.48+i*.239,.14,.138,'default',{color:0xd5ceaf},records);}plate(ctx,'DAILY LOGS',0,.43,.101,1.25,.24,'#a7bba6','#384d41',0,records);
 // Practical wall fittings and junction trunking tie the furniture back into the depot.
 const stationSign=plate(ctx,'SIGNAL CONTROL 07',-4.125,2.68,-1.27,1.77,.30,'#c0c8ad','#405749',Math.PI/2);
 for(let x=-3.77;x<3.8;x+=.65){box(ctx,.21,.085,.025,x,.87,-3.70,'paintedMetal',{color:0x566359});box(ctx,.033,.028,.011,x-.035,.87,-3.682,'darkRubber',{color:0x28382e});box(ctx,.033,.028,.011,x+.035,.87,-3.682,'darkRubber',{color:0x28382e});}
 for(const z of [-1.8,1.65]){box(ctx,.085,.32,.38,4.19,1.25,z,'paintedMetal',{color:0x74826e});box(ctx,.063,.16,.17,4.14,1.25,z,'steel',{color:0x465d4f});}
 paperPile(ctx,1.75,1.06,-2.64,-.20);
 for(let z=-2.9;z<3.12;z+=1.23)box(ctx,8.46,.008,.018,0,.006,z,'default',{color:0x687970,roughness:.92});

 extra(ctx,'Unattended visitor chair',chair(ctx,.29,-.86,Math.PI*.73,0x433f35));extra(ctx,'Extra brown folder',binder(ctx,-3.55,1.06,-.3,0x9a7551,.9));
 vent(ctx,2.55,2.83,-3.72,.78,.29);fanGrille(ctx,ctx.scene,1.78,2.83,-3.69,.13);for(let x=-3.7;x<3.8;x+=1.1)box(ctx,.045,.043,.045,x,2.95,-3.72,'steel',{color:0x586560});conduit(ctx,[-3.87,2.95,-3.72],[3.77,2.95,-3.72],null,'steel',0x53675f,.023);
 strip(ctx,-2.26,-.55,2.97,2.24,1.65,Math.PI/2);strip(ctx,1.66,-.58,2.97,2.24,1.18,Math.PI/2);spot(ctx,2.8,2.96,2.3,-1.6,1.1,-2.0,2.45,0xd3dbca,1.0);directional(ctx,1,4,1,.2);
 ctx.intruder(.86,0,-.83,Math.PI*.2);
}

function platform(ctx){
 // Narrow subterranean platform: actual rails and gravel below walking surface.
 const w=8.7,d=19.6,h=3.8,far=-9.8;
 box(ctx,w,.15,d,0,-.55,0,'concrete',{color:0x454945,repeat:[5,12]});
 box(ctx,4.20,.49,d,2.25,-.245,0,'concrete',{color:0x777c77,repeat:[5,10]});
 box(ctx,.115,.17,d,.15,-.10,0,'concrete',{color:0xaaa89a});
 box(ctx,.13,.013,d,.35,.006,0,'paintedMetal',{color:0xc7ad50,roughness:.9});
 const tactile=[];for(let z=-9.5;z<9.65;z+=.52){box(ctx,.23,.009,.32,.56,.004,z,'darkRubber',{color:0x444a43});for(let x=.48;x<.65;x+=.075)for(let k=-.1;k<.15;k+=.1)tactile.push([x,.014,z+k]);}const studGeometry=new ctx.THREE.CylinderGeometry(.020,.020,.012,8);const studs=new ctx.THREE.InstancedMesh(studGeometry,material(ctx,'darkRubber',{color:0x5f6257}),tactile.length);tactile.forEach((p,i)=>studs.setMatrixAt(i,new ctx.THREE.Matrix4().makeTranslation(...p)));studs.receiveShadow=true;ctx.scene.add(studs);
 for(let z=-9.45;z<9.6;z+=.83){box(ctx,2.26,.104,.23,-1.88,-.36,z,'wood',{color:0x6b5b44,roughness:.94});for(const xx of [-2.58,-1.17]){box(ctx,.27,.046,.21,xx,-.288,z,'steel',{color:0x555f5f});for(const dx of [-.10,.10])cyl(ctx,.023,.024,xx+dx,-.259,z,'steel',{color:0x858c87},null,.02,6);}}
 for(const x of [-2.58,-1.17]){box(ctx,.17,.036,d,x,-.251,0,'steel',{color:0x3f4746});box(ctx,.09,.13,d,x,-.18,0,'steel',{color:0x727e7b,metalness:.55,roughness:.35});box(ctx,.15,.047,d,x,-.103,0,'steel',{color:0x909e99,metalness:.6,roughness:.3});}

 // Real barrel-vaulted tunnel profile. The vault is a sequence of curved concrete panels
 // supported by visible radial steel ribs rather than a flat rectangular office ceiling.
 const spring=2.98,apex=4.83,rad=4.35;
 const crown=x=>spring+(apex-spring)*Math.sqrt(Math.max(0,1-(x/rad)**2));
 box(ctx,.18,spring+.58,d,-w/2,(spring-.58)/2,0,'concrete',{color:0x67716f,repeat:[9,2]});
 // The east platform wall steps back into a service crossover recess between two piers.
 wallRun(ctx,4.35,-9.8,4.35,-5.52,spring,'tile',0x8d9994);
 wallRun(ctx,4.35,-2.45,4.35,9.8,spring,'tile',0x8d9994);
 floorArea(ctx,4.35,5.68,-5.52,-2.45,'concrete',0x777c77);
 wallRun(ctx,4.35,-5.52,5.68,-5.52,spring,'tile',0x85938c);
 wallRun(ctx,5.68,-5.52,5.68,-2.45,spring,'tile',0x85938c);
 wallRun(ctx,5.68,-2.45,4.35,-2.45,spring,'tile',0x85938c);
 roofArea(ctx,4.35,5.68,-5.52,-2.45,2.84,'concrete',0x727e73);
 for(let i=0;i<18;i++){const x1=-rad+i*2*rad/18,x2=-rad+(i+1)*2*rad/18;roofSlope(ctx,x1,crown(x1),x2,crown(x2),-9.8,9.8,'concrete',0x79857a,.18);}
 for(const z of [-8.9,-5.72,-2.44,.72,3.9,7.08]){
   for(let i=0;i<18;i++){const x1=-rad+i*2*rad/18,x2=-rad+(i+1)*2*rad/18;beamLine(ctx,x1,crown(x1)-.11,x2,crown(x2)-.11,z,.18,.27,0x536760);}
   box(ctx,.31,spring+.46,.33,-4.13,(spring-.46)/2,z,'concrete',{color:0x56635e});
   box(ctx,.21,spring,.32,4.15,spring/2,z,'paintedMetal',{color:0x556961});
 }
 // Each recess has a pair of strong vertical abutments and a practical lower header.
 for(const z of [-5.51,-2.47]){box(ctx,.30,2.84,.35,4.37,1.42,z,'concrete',{color:0x64786a});box(ctx,.29,.14,.36,4.38,.16,z,'paintedMetal',{color:0x9e9a62});}
 box(ctx,.31,.23,3.09,4.35,2.86,-3.985,'steel',{color:0x586c60});
 const svc=door(ctx,5.50,-4.07,.93,2.13,0x627c6c);svc.parent.rotation.y=-Math.PI/2;ctx.custom('DOOR','Recess service access',()=>svc.rotation.y=-.90,()=>svc.rotation.y=0);
 plate(ctx,'SERVICE 12',5.39,2.49,-4.07,1.01,.23,'#c9c6a6','#405d49',-Math.PI/2);strip(ctx,5.00,-4.0,2.72,1.18,.78);
 // Small service-door landing with handrail for the change of footprint. The track and platform
 // remain continuous through the niche, with no new obstruction in their walking path.
 rod(ctx,[5.45,.04,-5.2],[5.45,.91,-5.2],.025,'steel',{color:0x9c975d});rod(ctx,[5.45,.91,-5.2],[4.63,.91,-5.2],.027,'steel',{color:0x9c975d});rod(ctx,[4.63,.91,-5.2],[4.63,.05,-5.2],.025,'steel',{color:0x9c975d});
 // Suspended light supports extend to the actual arch.
 for(const z of [-7.5,-3.1,1.3,5.7])for(const dz of [-.73,.73])rod(ctx,[2.1,3.56,z+dz],[2.1,crown(2.1)-.15,z+dz],.017,'steel',{color:0x83938b});
 for(const z of [-5.9,-.8,4.3])for(const dz of [-.46,.46])rod(ctx,[-2.5,3.51,z+dz],[-2.5,crown(-2.5)-.13,z+dz],.017,'steel',{color:0x83938b});
 // Arched dark tunnel opening: the masonry fills only the silhouette outside the real arch.
 const portalL=-3.83,portalR=.38,portalC=-1.725,portalRX=2.105,portalY=1.43,portalRY=1.63;
 box(ctx,.52,3.55,.27,-4.09,1.325,far+.14,'concrete',{color:0x59655f});
 box(ctx,3.97,3.55,.27,2.365,1.325,far+.14,'concrete',{color:0x5e6c62});
 const archFill=new ctx.THREE.Shape();archFill.moveTo(portalL,portalY);
 for(let i=0;i<=32;i++){const t=Math.PI-i*Math.PI/32;archFill.lineTo(portalC+portalRX*Math.cos(t),portalY+portalRY*Math.sin(t));}
 archFill.lineTo(portalR,3.80);archFill.lineTo(portalL,3.80);archFill.closePath();
 const fillMesh=new ctx.THREE.Mesh(new ctx.THREE.ExtrudeGeometry(archFill,{depth:.18,bevelEnabled:false}),material(ctx,'concrete',{color:0x596960,repeat:[1,1]}));at(fillMesh,0,0,far+.025);fillMesh.receiveShadow=true;ctx.scene.add(fillMesh);
 for(let i=0;i<24;i++){const t1=Math.PI-i*Math.PI/24,t2=Math.PI-(i+1)*Math.PI/24;const x1=portalC+portalRX*Math.cos(t1),x2=portalC+portalRX*Math.cos(t2),y1=portalY+portalRY*Math.sin(t1),y2=portalY+portalRY*Math.sin(t2);beamLine(ctx,x1,y1,x2,y2,far+.31,.19,.21,i%2?0x667b6f:0x6b7d70);}
 for(const x of [portalL,portalR])box(ctx,.19,1.9,.22,x,.48,far+.31,'concrete',{color:0x63796a});
 // Close the back arch between the tunnel face and vault; its sloping crown is still visible.
 const cap=new ctx.THREE.Shape();cap.moveTo(-rad,3.47);for(let i=0;i<=30;i++){const x=-rad+2*rad*i/30;cap.lineTo(x,crown(x));}cap.lineTo(rad,3.47);cap.closePath();
 const capMesh=new ctx.THREE.Mesh(new ctx.THREE.ShapeGeometry(cap), material(ctx,'concrete',{color:0x596e61,side:ctx.THREE.DoubleSide}));capMesh.position.z=far+.11;capMesh.receiveShadow=true;ctx.scene.add(capMesh);
 box(ctx,3.94,3.23,.20,-1.725,1.33,-10.7,'darkRubber',{color:0x101b1d});box(ctx,3.85,.12,1.02,-1.725,-.51,-10.15,'concrete',{color:0x454d49});for(const x of [-2.6,-1.2])box(ctx,.115,.12,1.13,x,-.18,-10.15,'steel',{color:0x596664});
 // Overrun buffer and cable runs visible along far track wall.
 for(const y of [1.25,1.52,2.84]){conduit(ctx,[-4.18,y,-9.55],[-4.18,y,9.56],null,'steel',0x526765,.034);for(let z=-9;z<9;z+=2.3)box(ctx,.11,.09,.11,-4.18,y,z,'steel',{color:0x4a5351});}for(let z=-8;z<8;z+=4.5){box(ctx,.16,.63,.38,-4.085,1.33,z,'paintedMetal',{color:0x52625d});for(let i=0;i<4;i++)box(ctx,.02,.07,.25,-3.99,1.13+i*.103,z,'darkRubber',{color:0x293a39});}
 // Camera at the near end, looking diagonally down platform and rail bed.
 camera(ctx,3.82,3.31,7.6,-.82,1.48,-3.65,68);
 // Far exit door, handrails and end-of-platform gate.
 const exit=door(ctx,2.89,-9.52,1.1,2.31,0x5c746b);ctx.custom('DOOR','Emergency crossover door',()=>exit.rotation.y=-1.14,()=>exit.rotation.y=0);plate(ctx,'CROSSOVER',2.90,2.62,-9.37,1.25,.29,'#dbddc0','#324c3c',0,null,'EMERGENCY EXIT');
 for(const xx of [.76,3.97]){rod(ctx,[xx,.07,-8.19],[xx,.97,-8.19],.03,'steel',{color:0x9b925c});rod(ctx,[xx,.07,-9.1],[xx,.97,-9.1],.03,'steel',{color:0x9b925c});rod(ctx,[xx,.97,-8.19],[xx,.97,-9.1],.032,'steel',{color:0x9b925c});rod(ctx,[xx,.47,-8.19],[xx,.47,-9.1],.025,'steel',{color:0x9b925c});}
 // Signal mast on the track bed; red aspect is a custom anomaly.
 const sig=group(ctx,-3.55,-.47,-6.96);cyl(ctx,.065,2.42,0,1.21,0,'steel',{color:0x5c6b66},sig);box(ctx,.4,.66,.27,0,2.34,0,'darkRubber',{color:0x23302f},sig);const topLamp=cyl(ctx,.103,.045,0,2.50,.165,'default',{color:0x562e2b,emissive:0x6e261e,emissiveIntensity:.12},sig);topLamp.rotation.x=Math.PI/2;const bottomLamp=cyl(ctx,.103,.045,0,2.255,.165,'default',{color:0x4b854a,emissive:0x459c49,emissiveIntensity:1},sig);bottomLamp.rotation.x=Math.PI/2;const signalGreen=bottomLamp.material,signalRed=topLamp.material;ctx.custom('OBJECT CHANGE','Track signal aspect',()=>{topLamp.material=material(ctx,'default',{color:0xb63b31,emissive:0xcf392b,emissiveIntensity:1.1});bottomLamp.material=material(ctx,'default',{color:0x293f2b,emissive:0x273923,emissiveIntensity:.05});},()=>{topLamp.material=signalRed;bottomLamp.material=signalGreen;});plate(ctx,'NLD-7',0,1.75,.074,.35,.16,'#d5cbb0','#26312d',0,sig);
 // Advertising-style station marker on far wall; directional warning mapped onto real wall.
 const station=group(ctx,4.07,2.63,-4.0);station.rotation.y=-Math.PI/2;box(ctx,2.88,.57,.11,0,0,-.065,'paintedMetal',{color:0x516b5b},station);signChange(ctx,'Platform station name',0,0,0,2.83,.53,'NORTHLINE DEPOT','NO TERMINUS',0,station);
 plate(ctx,'STAFF ACCESS',2.13,1.86,-9.36,1.34,.32,'#b8caaf','#375042');
 // Three painted wooden bench planks with cast-metal supports, facing camera diagonally.
 const bench=group(ctx,3.52,0,-2.6);bench.rotation.y=-Math.PI/2;for(const zz of [-.18,0,.18])box(ctx,2.12,.09,.14,0,.51,zz,'wood',{color:0x887a5c},bench);for(const yy of [.89,1.06])box(ctx,2.12,.15,.07,0,yy,-.23,'wood',{color:0x817355},bench);for(const xx of [-.82,.82]){box(ctx,.08,.53,.41,xx,.26,0,'paintedMetal',{color:0x465d55},bench);rod(ctx,[xx,.46,-.21],[xx,1.13,-.23],.037,'steel',{color:0x596762},bench);rod(ctx,[xx,.63,.16],[xx,.87,.05],.028,'steel',{color:0x596762},bench);}
 move(ctx,'Platform maintenance bench',bench,[-.47,0,1.0],.25);
 // Rubber wheeled garbage bin with removable lid and label.
 const bin=group(ctx,3.13,0,.27);box(ctx,.62,.83,.58,0,.49,0,'paintedMetal',{color:0x566c5a},bin);box(ctx,.67,.08,.63,0,.94,0,'darkRubber',{color:0x293d33},bin);for(const xx of [-.24,.24]){const a=cyl(ctx,.1,.07,xx,.10,-.25,'darkRubber',{color:0x202c29},bin);a.rotation.z=Math.PI/2;}plate(ctx,'WASTE',0,.60,.295,.31,.15,'#a4b49c','#394b40',0,bin);move(ctx,'Wheeled waste bin',bin,[-.55,0,.61],.6);
 // Portable inspection stepladder and folded yellow stand.
 const ladder=group(ctx,1.86,0,-.98);for(const xx of [-.24,.24]){rod(ctx,[xx,.035,.35],[xx,1.51,0],.031,'paintedMetal',{color:0xa48f48},ladder);rod(ctx,[xx,.035,-.35],[xx,1.51,0],.031,'steel',{color:0x8c9489},ladder);}for(let i=0;i<5;i++){const yy=.21+i*.25;box(ctx,.52,.035,.13,0,yy,.35*(1-yy/1.51),'paintedMetal',{color:0xa59b5b},ladder);}box(ctx,.55,.1,.21,0,1.5,0,'paintedMetal',{color:0xb8a35b},ladder);move(ctx,'Inspection step ladder',ladder,[.58,0,-1.05],1.15);
 move(ctx,'Yellow warning cone',cone(ctx,1.26,2.63,0xa99136),[.57,0,-.7],.22);
 move(ctx,'Track inspection equipment case',toolbox(ctx,1.02,0,-.63,0x69634c),[.52,0,.78],.88);
 const storage=cabinet(ctx,3.83,-6.21,.79,1.93,.42,0x6e7d71);storage.rotation.y=-Math.PI/2;
 const emergency=group(ctx,3.99,0,-.43);box(ctx,.10,.49,.36,0,1.02,0,'paintedMetal',{color:0x985341},emergency);box(ctx,.022,.18,.26,-.062,1.02,0,'glass',{color:0x354c45,roughness:.6},emergency);plate(ctx,'HELP',-.071,1.21,0,.28,.12,'#c8be98','#67352b',-Math.PI/2,emergency);
 move(ctx,'Heavy canvas tool bag',sack(ctx,2.72,2.24,0x57583d),[-.78,0,-.37],.7);

 // The near end is still an unobstructed walkway; maintenance hardware lives at the wall.
 for(const z of [-7.5,-4.12,1.3,4.44,6.76])drain(ctx,.95,z,.30,.68);
 for(const z of [-5.2,2.65,5.50])paintMark(ctx,'STAND CLEAR',1.32,z,1.20,.40,Math.PI*.5,'#767c72','#c8b879');
 const publicBench=group(ctx,3.7,0,3.75);publicBench.rotation.y=-Math.PI/2;
 for(const zz of [-.14,0,.14])box(ctx,1.72,.08,.105,0,.47,zz,'wood',{color:0x857d60},publicBench);
 for(const yy of [.81,.96])box(ctx,1.72,.12,.065,0,yy,-.2,'wood',{color:0x8b8066},publicBench);
 for(const xx of [-.65,.65]){rod(ctx,[xx,.03,.14],[xx,.46,.14],.035,'steel',{color:0x596b62},publicBench);rod(ctx,[xx,.03,-.17],[xx,1.05,-.20],.038,'steel',{color:0x596b62},publicBench);}
 const depotPedestal=group(ctx,3.72,0,1.75);box(ctx,.38,1.03,.36,0,.545,0,'paintedMetal',{color:0x657a68},depotPedestal);box(ctx,.41,.09,.38,0,1.10,0,'steel',{color:0x738774},depotPedestal);plate(ctx,'NLD 11',0,.82,.192,.29,.16,'#c4bc95','#485c46',0,depotPedestal);
 move(ctx,'Wall-side cable spool',reel(ctx,2.90,4.23,.35,0x94875c),[-.43,0,-.42],.74);
 move(ctx,'Trackside sealed survey crate',crate(ctx,3.32,0,-7.46,.64,.46,.53,0x8c7b62,-.24),[-.43,0,.38],.65);
 // Bench wall labels, emergency route icons and high-level conduit.
 for(const z of [-6.8,-1.9,2.9,6.2]){const plaque=plate(ctx,z<0?'TRACK ACCESS':'KEEP WALKWAY CLEAR',4.235,2.53,z,1.52,.33,'#c0c6ad','#405f4c',-Math.PI/2);}
 for(const yy of [2.98,3.16])conduit(ctx,[4.18,yy,-9.44],[4.18,yy,8.85],null,'steel',0x637a6b,.027);
 for(const z of [-7.25,-3.65,.03,3.9,7.35])box(ctx,.11,.22,.21,4.10,3.07,z,'steel',{color:0x506655});

 extra(ctx,'Extra green rail toolbox',toolbox(ctx,2.74,0,-6.14,0x476d58));extra(ctx,'Abandoned crate on platform',crate(ctx,2.7,0,-4.3,.54,.43,.50,0x937d51,.25));
 for(const z of [-7.5,-3.1,1.3,5.7])strip(ctx,2.1,z,3.48,2.1,1.55,0,0xd1dfd7);
 for(const z of [-5.9,-.8,4.3])strip(ctx,-2.5,z,3.43,1.38,.85,0,0xa7bbba);
 ctx.scene.add(new ctx.THREE.HemisphereLight(0xd4e6e3,0xa2aa98,2.55));ctx.scene.add(new ctx.THREE.AmbientLight(0xc4d6cc,.7));spot(ctx,2.94,3.53,5.8,1.5,0,-2.8,2.55,0xc8d6d3,.8);spot(ctx,-1.55,3.6,-4.1,-1.7,-.1,-8.8,1.36,0xa9bec1,.58);
 ctx.intruder(2.01,0,-5.7,.35);
}

function rack(ctx,x,z,w=2.65,h=2.7,d=.64,rot=0){const g=group(ctx,x,0,z);g.rotation.y=rot;for(const xx of [-w/2,w/2])for(const zz of [-d/2,d/2]){box(ctx,.075,h,.075,xx,h/2,zz,'paintedMetal',{color:0x526863},g);for(let i=0;i<Math.floor(h/.17);i++)box(ctx,.022,.037,.009,xx,.12+i*.17,zz+(zz>0?.04:-.04),'darkRubber',{color:0x293d3b},g);}for(const y of [.26,1.08,1.91]){box(ctx,w+.06,.095,d+.04,0,y,0,'paintedMetal',{color:0x8a7452},g);box(ctx,w-.06,.025,d-.08,0,y+.055,0,'wood',{color:0x857358,repeat:[3,1]},g);}return g;}
function palletJack(ctx,x,z,rot=0){const g=group(ctx,x,0,z);g.rotation.y=rot;for(const xx of [-.17,.17]){box(ctx,.21,.125,.91,xx,.12,-.29,'paintedMetal',{color:0xb49b49},g);const c=cyl(ctx,.058,.16,xx,.083,-.72,'darkRubber',{color:0x222a29},g);c.rotation.z=Math.PI/2;}box(ctx,.56,.26,.37,0,.19,.18,'paintedMetal',{color:0xae934a},g);for(const xx of [-.15,.15]){const c=cyl(ctx,.13,.095,xx,.13,.37,'darkRubber',{color:0x242b2a},g);c.rotation.z=Math.PI/2;}rod(ctx,[0,.32,.35],[0,1.08,.60],.032,'steel',{color:0x768782},g);for(const xx of [-.13,.13])rod(ctx,[0,1.08,.60],[xx,1.24,.60],.033,'darkRubber',{color:0x283130},g);rod(ctx,[-.13,1.24,.60],[.13,1.24,.60],.033,'darkRubber',{color:0x283130},g);return g;}
function forklift(ctx,x,z,rot=0){const g=group(ctx,x,0,z);g.rotation.y=rot;for(const xx of [-.55,.55])for(const zz of [-.71,.71]){const wh=cyl(ctx,zz<0?.30:.25,.24,xx,.30,zz,'darkRubber',{color:0x242b2a},g);wh.rotation.z=Math.PI/2;const hub=cyl(ctx,.16,.25,xx,.30,zz,'steel',{color:0x75817d},g);hub.rotation.z=Math.PI/2;}box(ctx,1.28,.56,1.88,0,.57,0,'paintedMetal',{color:0xa99851},g);box(ctx,1.25,.34,.65,0,1.0,.58,'paintedMetal',{color:0xad9c50},g);box(ctx,.58,.075,.6,-.13,1.03,.0,'leather',{color:0x293330},g);box(ctx,.57,.43,.085,-.13,1.29,.28,'leather',{color:0x293330},g);rod(ctx,[.24,.95,-.25],[.24,1.29,-.30],.035,'steel',{color:0x727f7b},g);const steering=new ctx.THREE.Mesh(new ctx.THREE.TorusGeometry(.145,.025,8,20),material(ctx,'darkRubber',{color:0x26302e}));at(steering,.24,1.33,-.30);steering.rotation.x=Math.PI*.37;g.add(steering);
 for(const xx of [-.57,.57])for(const zz of [-.7,.7])rod(ctx,[xx,.84,zz],[xx,2.28,zz],.046,'steel',{color:0x4f615d},g);for(const xx of [-.57,.57])rod(ctx,[xx,2.25,-.7],[xx,2.25,.7],.043,'steel',{color:0x4f615d},g);for(const zz of [-.7,-.25,.2,.7])rod(ctx,[-.57,2.25,zz],[.57,2.25,zz],.038,'steel',{color:0x4f615d},g);
 for(const xx of [-.37,.37]){box(ctx,.12,2.22,.19,xx,1.27,-1.02,'steel',{color:0x465652},g);box(ctx,.105,1.98,.12,xx,1.23,-1.17,'steel',{color:0x798981},g);box(ctx,.12,.22,1.05,xx,.23,-1.58,'steel',{color:0x868a71},g);}box(ctx,.91,.15,.17,0,.57,-1.18,'steel',{color:0x555f58},g);box(ctx,.90,.16,.17,0,1.15,-1.18,'steel',{color:0x505e57},g);cyl(ctx,.11,.12,0,2.38,.38,'paintedMetal',{color:0xb29544},g);cyl(ctx,.087,.09,0,2.47,.38,'glass',{color:0xa86c27,emissive:0x965522,emissiveIntensity:.17},g);plate(ctx,'NLD 04',0,.93,.93,.55,.14,'#bfb38a','#293c32',0,g);return g;}
function loading(ctx){
 warehouseArchitecture(ctx);
 camera(ctx,5.27,3.67,4.68,-1.87,1.52,-1.76,74);
 // Tall loading aperture; realistic surround, rubber bumper rails and wheel stop paint.
 const loadingDoor=shutter(ctx,-.70,-5.14,4.12,3.12);ctx.custom('DOOR','Loading-bay shutter',()=>loadingDoor.position.set(0,1.47,.10),()=>loadingDoor.position.set(0,0,.10));
 plate(ctx,'GOODS IN',-.72,3.56,-4.94,1.73,.30,'#c4bfa8','#344339',0,null,'BAY 02');
 for(const x of [-2.91,1.54]){box(ctx,.24,3.23,.24,x,1.62,-4.96,'steel',{color:0x55625c});box(ctx,.23,1.14,.24,x,.58,-4.91,'darkRubber',{color:0x2d3b35});for(let i=0;i<4;i++)box(ctx,.235,.09,.245,x,.18+i*.28,-4.90,'paintedMetal',{color:0xb39b4a});}
 for(let z=-4.72;z<4.8;z+=.74){stripe(ctx,-2.73,z,.08,.46,0x99864a);stripe(ctx,1.37,z,.08,.46,0x99864a);}
 for(let x=-2.65;x<1.42;x+=.38)stripe(ctx,x,-3.61,.18,.44,0xb4a151);
 // Warehouse roof trusses are built high above the freight aisle.
 // Shelves on left wall and front workbench; actual bins, crates and spare components.
 const reserve=pallet(ctx,-7.61,-3.25,.06);crate(ctx,-7.61,.16,-3.25,.84,.66,.67,0x89785c,.07);crate(ctx,-7.53,.82,-3.27,.63,.49,.50,0x8e7962,-.14);
 const leftRack=rack(ctx,-4.97,-1.48,5.0,2.85,.81,Math.PI/2);let old=group(ctx,-4.97,0,-1.48);old.rotation.y=Math.PI/2;
 for(const [xx,yy,zz] of [[-1.94,.325,0],[-1.26,.325,0],[-.31,.325,0],[.48,.325,0],[1.61,.325,0],[-2.0,1.145,0],[-1.18,1.145,0],[.21,1.145,0],[1.5,1.145,0],[2.06,1.96,0],[-.96,1.96,0],[-1.98,1.96,0],[.62,1.96,0]]){
   const cr=crate(ctx,0,0,0,.61,.52,.56,0x7e7259+(Math.abs(Math.floor(xx*3))%3)*0x080604,.06);old.add(cr);cr.position.set(xx,yy,zz);
 }
 // One high-visibility blue parts bin on shelf is registered in world coordinates.
 const pbox=group(ctx,-4.84,1.145,-.66);pbox.rotation.y=Math.PI/2;box(ctx,.61,.30,.48,0,.15,0,'paintedMetal',{color:0x466f81},pbox);box(ctx,.60,.063,.49,0,.315,0,'paintedMetal',{color:0x587e8c},pbox);plate(ctx,'SPARES',0,.16,.25,.45,.12,'#b7c7c2','#31484d',0,pbox);move(ctx,'Blue spare-parts container',pbox,[.05,0,.66],.25);
 // Second rack around the back-right corner.
 const rightRack=rack(ctx,3.55,-4.69,2.92,2.8,.72);for(const [x,y,z,s] of [[2.68,.32,-4.72,.60],[3.53,.32,-4.70,.75],[4.39,.32,-4.69,.68],[2.57,1.145,-4.67,.52],[3.70,1.145,-4.71,.70],[4.47,1.145,-4.71,.53],[3.30,1.965,-4.68,.76]])crate(ctx,x,y,z,s,.53,s*.76,0x8a7659,0.04);
 // Forklift silhouette parked near bay on right, with room to move past it.
 const fork=forklift(ctx,2.87,-1.22,.14);move(ctx,'Parked forklift',fork,[.56,0,.74],.37);
 // Freestanding loaded pallet with strap and loose shipping cartons.
 const load=group(ctx,-2.88,0,.81);const pal=pallet(ctx,0,0,.04);load.add(pal);for(const [xx,yy,zz] of [[-.25,.16,0],[.26,.16,0],[-.23,.64,0]]){const cr=crate(ctx,0,0,0,.45,.44,.64,0x8f7354,.04);load.add(cr);cr.position.set(xx,yy,zz);}for(const x of [-.42,.42]){box(ctx,.04,.92,.024,x,.59,.337,'fabric',{color:0x5c6751},load);box(ctx,.04,.024,.66,x,1.055,0,'fabric',{color:0x5c6751},load);}move(ctx,'Stacked delivery pallet',load,[.48,0,-.75],.34);
 move(ctx,'Yellow pallet jack',palletJack(ctx,-1.77,2.17,.46),[.58,0,-1.1],1.2);
 move(ctx,'Sealed green oil drum',drum(ctx,-3.42,-3.30,0x4b6558),[.58,0,.74],-.32);
 const marked=crate(ctx,-.57,0,-2.69,.69,.59,.63,0x8b7556,.11);move(ctx,'Single marked shipping crate',marked,[.68,0,.69],.62);
 const openCrate=group(ctx,-3.64,0,2.65);box(ctx,.76,.045,.66,0,.035,0,'wood',{color:0x85714d},openCrate);for(const xx of [-1,1])box(ctx,.065,.51,.65,xx*.36,.285,0,'wood',{color:0x8f7956},openCrate);for(const zz of [-1,1])box(ctx,.76,.51,.06,0,.285,zz*.31,'wood',{color:0x8f7956},openCrate);const lid=group(ctx,0,.56,-.31,openCrate);box(ctx,.81,.052,.73,0,.025,.35,'wood',{color:0x9a8056},lid);const cloth=sphere(ctx,.22,0,.31,0,'fabric',{color:0x566f5b},openCrate);cloth.scale.set(1.22,.6,1.1);ctx.custom('OBJECT CHANGE','Storage crate lid',()=>lid.rotation.x=-1.17,()=>lid.rotation.x=0);move(ctx,'Lidded storage crate',openCrate,[.52,0,0],.5);
 // Storage desk and receiving paperwork.
 const wb=table(ctx,4.71,.46,2.03,.71,.95,0x586b60,Math.PI/2);move(ctx,'Receiving clipboard',binder(ctx,4.68,.955,.56,0x97774d,.9),[.05,0,-.42],.92);move(ctx,'Stock-check stool',stool(ctx,3.86,1.44),[-.51,0,-.37],.5);
 const doorA=door(ctx,3.86,-5.05,1.11,2.21,0x546f60);ctx.custom('DOOR','Stockroom personnel door',()=>doorA.rotation.y=-.93,()=>doorA.rotation.y=0);plate(ctx,'STORE',3.86,2.48,-4.92,1.15,.27,'#b6c4a8','#334b3d');
 signChange(ctx,'Dispatch safety notice',-3.98,2.50,-5.03,1.58,.43,'DELIVERIES','REJECT ALL');
 for(const y of [2.92,3.21]){conduit(ctx,[5.68,y,-4.91],[5.68,y,4.91],null,'steel',0x63786c,.031);for(let z=-4.4;z<4.9;z+=1.32)box(ctx,.105,.11,.09,5.66,y,z,'steel',{color:0x3f5348});}
 const cab=cabinet(ctx,5.41,-3.5,1.03,2.0,.51,0x657b6b);cab.rotation.y=-Math.PI/2;vent(ctx,3.91,3.04,-5.05,1.13,.34);fanGrille(ctx,ctx.scene,3.06,3.04,-5.02,.15);

 // Defined packing zone, floor drain and neat reserves at the outer shelves.
 for(const z of [-2.0,.2,2.85,4.4])drain(ctx,-2.88,z,.28,.82);
 for(const [x,z] of [[-.59,2.85],[.72,4.17]])paintMark(ctx,'LOADING ONLY',x,z,1.37,.40,0,'#797b69','#c5b375');
 const packing=table(ctx,-4.62,3.47,1.98,.76,.94,0x667466,Math.PI/2);box(ctx,.38,.027,.51,-4.57,.963,3.68,'darkRubber',{color:0x495b4c});paperPile(ctx,-4.62,.94,3.40,.91);
 const smallCarton=crate(ctx,-4.59,.94,2.86,.47,.35,.45,0xa08963,.15);move(ctx,'Packing-table carton',smallCarton,[.06,0,.42],.7);
 drawers(ctx,-4.62,3.84,.60,.65,.46,Math.PI/2,0x768376);
 // Stack of nested plastic transport bins, reserved beside the packing bench.
 const trays=group(ctx,-3.68,0,4.25);for(let i=0;i<3;i++){const yy=.13+i*.21;box(ctx,.61,.17,.52,0,yy,0,'paintedMetal',{color:i===1?0x6d8270:0x788f79},trays);box(ctx,.65,.05,.56,0,yy+.10,0,'paintedMetal',{color:0x8da08d},trays);box(ctx,.25,.055,.018,0,yy+.04,.269,'darkRubber',{color:0x48594a},trays);}move(ctx,'Stacked green transit bins',trays,[.45,0,-.34],.64);
 move(ctx,'Warehouse extension reel',reel(ctx,.55,1.88,.65,0x9f8057),[.62,0,.33],.84);
 // Separate secure cabinet and receiving board, away from forklift manoeuvring area.
 const stockCab=cabinet(ctx,5.42,2.91,.82,1.62,.45,0x61786d);stockCab.rotation.y=-Math.PI/2;
 const docketBoard=group(ctx,5.70,2.02,.86);docketBoard.rotation.y=-Math.PI/2;box(ctx,1.43,.82,.075,0,0,0,'wood',{color:0x8b775a},docketBoard);for(let i=0;i<3;i++){box(ctx,.29,.50,.018,-.44+i*.43,.015,.053,'default',{color:0xd3ccb2},docketBoard);for(let j=0;j<5;j++)box(ctx,.19,.009,.006,-.44+i*.43,.18-j*.069,.066,'default',{color:0x788371},docketBoard);}plate(ctx,'RECEIVING DOCKETS',0,.53,.054,1.41,.22,'#c3c2aa','#46594a',0,docketBoard);
 lowBarrier(ctx,1.65,3.46,.08);

 extra(ctx,'Unscheduled delivery sack',sack(ctx,-.02,-.66,0x625747));extra(ctx,'New loading-zone cone',cone(ctx,1.81,1.32,0xc36934));
 strip(ctx,-3.04,-.88,3.65,2.64,1.92);strip(ctx,2.6,-1.45,3.65,2.54,2.08);strip(ctx,0,3.23,3.65,2.15,1.48,Math.PI/2);spot(ctx,4.15,3.57,3.5,-3.45,.54,-.8,3.05,0xe1dfca,1.0);directional(ctx,2.6,4,3,.23);
 ctx.intruder(1.48,0,-3.16,.29);
}


// CAMERA 05: The relay gallery is a narrow, stepped equipment room. All devices are
// fictional scenic hardware; the visible labels/indicators have no functional circuitry.
function relayCabinet(ctx,x,z,angle=0,colour=0x405d58,doorAnomaly=false){
 const g=group(ctx,x,0,z);g.rotation.y=angle;
 box(ctx,.88,2.37,.64,0,1.185,0,'paintedMetal',{color:colour},g);
 box(ctx,.74,2.17,.045,0,1.18,.335,'darkRubber',{color:0x233a36},g);
 for(const xx of [-.37,.37])box(ctx,.054,2.24,.05,xx,1.20,.36,'steel',{color:0x697f73},g);
 for(let i=0;i<8;i++){
   const yy=.34+i*.244;
   box(ctx,.68,.21,.043,0,yy,.360,'paintedMetal',{color: i%3===0?0x71827a:0x4e625c},g);
   box(ctx,.36,.11,.016,-.10,yy,.388,'darkRubber',{color:0x233a36},g);
   for(let j=0;j<4;j++)box(ctx,.046,.018,.014,-.247+j*.089,yy+.012,.403,'default',{color:0x71877b},g);
   for(let j=0;j<3;j++){let on=(i*3+j)%4!==0;const c=on?(j===2?0xbfc574:0x76a77b):0x2b493e;const light=box(ctx,.025,.025,.013,.15+j*.053,yy+.026,.405,'default',{color:c,emissive:on?c:0x101c17,emissiveIntensity:on?.56:.06},g);if(on&&(i+j)%3===0)led(ctx,light,i*.4+j);}
   for(const xx of [-.302,.302]){const bolt=cyl(ctx,.016,.012,xx,yy,.407,'steel',{color:0xa4aca1},g,.016,6);bolt.rotation.x=Math.PI/2;}
 }
 plate(ctx,'NLS / MER 05',0,2.25,.360,.64,.12,'#b0c5b4','#304c40',0,g);
 // Lower ventilation banks and removable protective screen on a real hinge.
 for(let i=0;i<6;i++)box(ctx,.65,.022,.015,0,.09+i*.034,.39,'steel',{color:0x536a5c},g);
 if(doorAnomaly){
   const hinge=group(ctx,-.395,0,.431,g);
   for(const xx of [0,.79])box(ctx,.045,2.24,.053,xx,1.18,0,'paintedMetal',{color:0x8b9b90},hinge);
   for(const yy of [.065,2.295])box(ctx,.83,.06,.05,.395,yy,0,'paintedMetal',{color:0x8b9b90},hinge);
   box(ctx,.75,2.16,.024,.395,1.18,.007,'glass',{color:0x94b9ad,transparent:true,opacity:.21,roughness:.3},hinge);
   box(ctx,.042,.235,.07,.749,1.205,.045,'steel',{color:0xa5b5aa},hinge);
   ctx.custom('DOOR','Relay rack protective door',()=>hinge.rotation.y=-1.25,()=>hinge.rotation.y=0);
 }
 return g;
}
function hardCase(ctx,x,y,z,colour=0x687d74,rot=0){
 const g=group(ctx,x,y,z);g.rotation.y=rot;
 box(ctx,.65,.39,.47,0,.205,0,'paintedMetal',{color:colour,roughness:.72},g);
 box(ctx,.67,.055,.49,0,.42,0,'darkRubber',{color:0x394b40},g);
 for(const xx of [-.29,.29])for(const zz of [-.21,.21])box(ctx,.07,.41,.06,xx,.22,zz,'darkRubber',{color:0x42564b},g);
 for(const xx of [-.20,.2])box(ctx,.09,.063,.033,xx,.367,.254,'steel',{color:0x9eab9f},g);
 rod(ctx,[-.14,.457,0],[-.14,.52,0],.028,'darkRubber',{color:0x283c34},g);
 rod(ctx,[.14,.457,0],[.14,.52,0],.028,'darkRubber',{color:0x283c34},g);
 rod(ctx,[-.14,.52,0],[.14,.52,0],.028,'darkRubber',{color:0x283c34},g);
 plate(ctx,'NLS',0,.23,.247,.3,.12,'#b8c6af','#3c5748',0,g);return g;
}
function relayRoom(ctx){
 // A genuine step in the wall creates a distinct diagnostic recess.
 floorArea(ctx,-3.42,3.42,-5.1,5.1,'vinyl',0x63766d);
 floorArea(ctx,-4.68,-3.42,-2.39,.40,'vinyl',0x596d63);
 const outline=[[-3.42,-5.1],[3.42,-5.1],[3.42,5.1],[-3.42,5.1],[-3.42,.4],[-4.68,.4],[-4.68,-2.39],[-3.42,-2.39]];
 walls(ctx,outline,3.38,'plaster',0x93a299);roofArea(ctx,-3.42,3.42,-5.1,5.1,3.38,'ceiling',0xa0aa9e);roofArea(ctx,-4.68,-3.42,-2.39,.4,2.98,'ceiling',0x939f8f);
 wallRun(ctx,-3.42,-2.39,-3.42,.4,.40,'plaster',0x819489,2.98,false);
 for(let z=-4.9;z<5.0;z+=.74)for(let x=-3.23;x<3.3;x+=.78)box(ctx,.72,.012,.69,x,.007,z,'vinyl',{color:0x87948a,repeat:[1,1]});
 for(const z of [-4.5,-2.8,-1.1,.6,2.3,4.0])drain(ctx,2.17,z,.21,.64);
 for(const z of [-2.82,1.65,3.54])paintMark(ctx,'EQUIPMENT ONLY',.16,z,1.24,.43,Math.PI,'#77897d','#c1cca9');
 camera(ctx,2.98,3.04,4.64,-.56,1.34,-1.49,72);archLight(ctx);
 // Rear bank, two aisle banks, and visible structural supporting piers.
 for(const [x,z,rot,col] of [[-2.72,-4.67,0,0x536b62],[-1.79,-4.67,0,0x4b665d],[-.86,-4.67,0,0x586f66],[2.96,-3.76,-Math.PI/2,0x52716a],[2.96,-2.81,-Math.PI/2,0x48675e],[2.96,-1.86,-Math.PI/2,0x5c776d],[-2.97,-3.62,Math.PI/2,0x4c675e],[-2.97,1.18,Math.PI/2,0x5b7363],[-2.97,2.18,Math.PI/2,0x58736a]])relayCabinet(ctx,x,z,rot,col,x===-1.79&&z===-4.67);
 const access=door(ctx,1.43,-4.91,1.13,2.30,0x58796a);ctx.custom('DOOR','Relay room crossover door',()=>access.rotation.y=-1.12,()=>access.rotation.y=0);
 plate(ctx,'SIGNAL EQUIPMENT',1.43,2.56,-4.79,1.66,.31,'#c5d2bc','#426051',0,null,'AUTHORISED STAFF');
 for(const z of [-2.39,.4]){box(ctx,.21,3.39,.25,-3.38,1.695,z,'steel',{color:0x6b8979});box(ctx,.24,.22,.27,-3.38,.11,z,'paintedMetal',{color:0xa4a479});}
 // High-level cable ladder: visible looms flow along ceiling; decorative, not actual wiring.
 for(const x of [-.65,.65])box(ctx,.058,.09,9.63,x,3.02,0,'steel',{color:0x6d8576});
 for(let z=-4.76;z<4.77;z+=.35)box(ctx,1.37,.045,.045,0,3.02,z,'steel',{color:0x718679});
 for(const x of [-.39,-.22,0,.23,.40])rod(ctx,[x,3.085,-4.79],[x,3.085,4.79],.039,'darkRubber',{color:x<0?0x4c5e50:0x394f44});
 for(const z of [-3.9,-1.4,1.4,3.9])for(const x of [-.64,.64])rod(ctx,[x,3.06,z],[x,3.36,z],.022,'steel',{color:0x829487});
 for(const z of [-3.7,-1.3,1.1,3.5]){conduit(ctx,[2.99,2.62,z],[2.99,3.06,z],null,'steel',0x85968a,.025);conduit(ctx,[-3.02,2.51,z],[-3.02,3.05,z],null,'steel',0x6e8b7a,.027);}
 // Display mock track diagram, illuminated board, status lamp panel with altered state.
 const diagnostic=group(ctx,-4.48,1.80,-1.13);diagnostic.rotation.y=Math.PI/2;
 box(ctx,2.12,1.04,.13,0,0,0,'paintedMetal',{color:0x586e61},diagnostic);box(ctx,1.88,.76,.035,0,.03,.081,'darkRubber',{color:0x273e36},diagnostic);
 for(const y of [-.21,0,.24])box(ctx,1.63,.039,.014,0,y,.106,'default',{color:0x9bb3a0,emissive:0x566c55,emissiveIntensity:.15},diagnostic);
 for(const x of [-.62,-.25,.12,.55]){box(ctx,.036,.43,.014,x,.015,.106,'default',{color:0x98ab93},diagnostic);for(const y of [-.21,0,.24])box(ctx,.079,.064,.014,x,y,.124,'default',{color:0x8bac89,emissive:0x6b966b,emissiveIntensity:.28},diagnostic);}
 plate(ctx,'RELAY OVERVIEW',0,.458,.081,1.61,.13,'#b4c6ac','#3d5645',0,diagnostic);
 const statusRack=group(ctx,-.08,2.30,-4.86);box(ctx,.61,.37,.09,0,0,0,'steel',{color:0x82988a},statusRack);
 const led=cyl(ctx,.087,.025,-.16,.025,.063,'default',{color:0x8ead82,emissive:0x76b871,emissiveIntensity:1.0},statusRack);led.rotation.x=Math.PI/2;
 const alarm=cyl(ctx,.087,.025,.16,.025,.063,'default',{color:0x735346,emissive:0x754435,emissiveIntensity:.05},statusRack);alarm.rotation.x=Math.PI/2;
 plate(ctx,'ROOM STATUS',0,-.121,.064,.53,.10,'#c4caba','#3c5645',0,statusRack);
 const greenLed=led.material,redLed=alarm.material;
 ctx.custom('OBJECT CHANGE','Relay status alarm',()=>{led.material=material(ctx,'default',{color:0x405845,emissive:0x354638,emissiveIntensity:.02});alarm.material=material(ctx,'default',{color:0xb94f40,emissive:0xc33121,emissiveIntensity:1.2});},()=>{led.material=greenLed;alarm.material=redLed;});
 // Workstation in stepped niche. Its tabletop and service paperwork stay visible from the entry.
 const wb=table(ctx,-3.89,-1.02,2.14,.86,.97,0x657b6d,Math.PI/2);
 drawers(ctx,-3.92,-1.75,.55,.69,.50,Math.PI/2,0x7b8b7b);
 const benchMeter=group(ctx,-3.84,.972,-1.63);benchMeter.rotation.y=Math.PI/2;box(ctx,.33,.24,.34,0,.12,0,'paintedMetal',{color:0x748e7e},benchMeter);box(ctx,.255,.136,.012,0,.139,.181,'glass',{color:0x496c60,roughness:.62},benchMeter);for(let i=0;i<4;i++)box(ctx,.095,.012,.01,.006,.095+i*.036,.191,'default',{color:0x9bac92},benchMeter);
 move(ctx,'Relay test instrument',benchMeter,[.11,0,.38],.65);
 move(ctx,'Signal service log',paperPile(ctx,-3.82,.971,-.38,Math.PI/2),[0,0,-.40],.62);
 move(ctx,'Diagnostic stool',stool(ctx,-2.17,-.62),[.44,0,-.52],.68);
 // Movable maintenance gear inhabits distinct aisle shoulders, not the open center.
 move(ctx,'Grey relay component case',hardCase(ctx,1.67,0,-.37,0x8a9b8d,.16),[.37,0,.55],.55);
 move(ctx,'Battery transport crate',crate(ctx,1.90,0,-3.03,.66,.56,.59,0x9a8769,-.19),[-.56,0,-.32],.64);
 move(ctx,'Insulation reel',reel(ctx,.73,2.47,-.16,0xaca163),[.62,0,-.60],.85);
 move(ctx,'Engineer work chair',chair(ctx,-1.82,2.27,Math.PI*.74,0x647c6e),[.44,0,.48],.87);
 move(ctx,'Yellow service cone',cone(ctx,-.81,-2.93,0xc4ab62),[.64,0,.42],.32);
 const cabinetTool=toolbox(ctx,2.57,0,1.04,0x985b49);move(ctx,'Rust-orange equipment case',cabinetTool,[-.40,0,-.35],.7);
 move(ctx,'Signal cart',drawers(ctx,-2.04,-3.52,.70,.80,.45,Math.PI/2,0x71877c),[.45,0,.49],.45);
 const comm=radio(ctx,-3.77,.974,-.87,Math.PI/2);move(ctx,'Spare engineer radio',comm,[.08,0,-.28],.72);
 const spare=hardCase(ctx,-1.31,0,.67,0x84674b,.38);extra(ctx,'Unscheduled maintenance case',spare);
 extra(ctx,'Additional warning barrier',lowBarrier(ctx,1.24,-1.88,.20));
 // Wall clock, caution panels and grounded junction enclosures add nonuniform vertical detailing.
 plate(ctx,'NO UNESCORTED ENTRY',-2.97,2.63,3.59,1.45,.28,'#c9bd7e','#455644',Math.PI/2);
 plate(ctx,'DUTY RELAYS',3.22,2.60,2.76,1.33,.27,'#bccbae','#3f5a47',-Math.PI/2);
 for(const z of [2.24,3.42]){box(ctx,.14,.45,.47,3.24,1.46,z,'paintedMetal',{color:0x748e7d});box(ctx,.022,.17,.19,3.15,1.45,z,'default',{color:0x526758});}
 vent(ctx,2.63,2.86,-4.98,.95,.35);fanGrille(ctx,ctx.scene,1.82,2.86,-4.95,.15);
 strip(ctx,-1.92,-2.93,3.18,2.0,1.28,0,0xd9e5da);strip(ctx,1.94,-.74,3.18,2.04,1.34,0,0xd4e6dd);strip(ctx,-1.84,1.84,3.18,2.22,1.42,0,0xe0e7d8);strip(ctx,-4.05,-.95,2.81,1.5,.90,0,0xdce4c9);
 spot(ctx,2.72,3.14,3.78,-2.07,.70,-1.12,2.70,0xcde1dc,.92);
 ctx.intruder(.13,0,-3.69,Math.PI*.16);
}

// Scene helpers for the outdoor railway grounds.
function yardFence(ctx,x1,z1,x2,z2,h=2.30){const dx=x2-x1,dz=z2-z1,L=Math.hypot(dx,dz),a=Math.atan2(dz,dx),g=group(ctx,x1,0,z1);g.rotation.y=-a;
 const n=Math.max(1,Math.round(L/2.12)),step=L/n;
 for(let i=0;i<=n;i++){const xx=i*step;box(ctx,.075,h,.075,xx,h/2,0,'steel',{color:0x637b75},g);box(ctx,.16,.11,.16,xx,.055,0,'concrete',{color:0x7c8577},g);}
 for(const yy of [.18,.63,1.08,1.53,1.98,2.24])rod(ctx,[0,yy,0],[L,yy,0],.014,'steel',{color:0x5b746e},g);
 for(let i=0;i<n;i++){const xx=i*step;for(let q=.26;q<step;q+=.42){rod(ctx,[xx+q,.20,0],[xx+q,2.24,0],.009,'steel',{color:0x5f7771},g);}rod(ctx,[xx,.25,.008],[xx+step,2.20,.008],.014,'steel',{color:0x617a74},g);rod(ctx,[xx,2.20,.008],[xx+step,.25,.008],.014,'steel',{color:0x617a74},g);}
 return g;
}
function yardLight(ctx,x,z,h=5.35,intensity=28,toward=[0,0,0]){
 const g=group(ctx,x,0,z);cyl(ctx,.10,h,0,h/2,0,'steel',{color:0x687d79,metalness:.54},g,.15);box(ctx,.34,.10,.34,0,.055,0,'concrete',{color:0x828a7d},g);
 rod(ctx,[0,h-.06,0],[.63,h-.02,0],.065,'steel',{color:0x7e918a},g);box(ctx,.66,.16,.35,.84,h,0,'paintedMetal',{color:0x596d67},g);box(ctx,.52,.055,.29,.84,h-.10,0,'default',{color:0xe6e1be,emissive:0xf3e6b6,emissiveIntensity:1.7},g);
 const lamp=new ctx.THREE.PointLight(0xe5d8b5,intensity,28,1.45);lamp.position.set(.84,h-.18,0);g.add(lamp);
 const s=new ctx.THREE.SpotLight(0xe4d9bf,intensity*2.5,34,.91,.48,1.35);s.position.set(x+.80,h-.20,z);s.target.position.set(...toward);s.castShadow=true;s.shadow.mapSize.set(1024,1024);s.shadow.bias=-.00017;s.shadow.normalBias=.025;ctx.scene.add(s,s.target);
 return g;
}
function puddle(ctx,x,z,w,d,rot){const g=group(ctx,x,.012,z);g.rotation.y=rot;const m=new ctx.THREE.Mesh(new ctx.THREE.CircleGeometry(.5,28),material(ctx,'default',{color:0x425b62,roughness:.23,metalness:.35,transparent:true,opacity:.61}));m.rotation.x=-Math.PI/2;m.scale.set(w,d,1);g.add(m);const edge=new ctx.THREE.Mesh(new ctx.THREE.CircleGeometry(.5,20),material(ctx,'default',{color:0x617778,roughness:.50,metalness:.10,transparent:true,opacity:.32}));edge.rotation.x=-Math.PI/2;edge.scale.set(w*1.11,d*1.13,1);edge.position.y=-.004;g.add(edge);ripple(ctx,g,w,d);return g;}
function railCart(ctx,x,z){
 const g=group(ctx,x,0,z);
 box(ctx,1.83,.20,1.75,0,.48,0,'steel',{color:0x62695e},g);box(ctx,1.76,.08,1.68,0,.62,0,'wood',{color:0x958366,repeat:[2,2]},g);
 for(const zz of [-.58,.58]){rod(ctx,[-.84,.27,zz],[.84,.27,zz],.053,'steel',{color:0x778c83},g);for(const xx of [-.69,.69]){const wh=cyl(ctx,.249,.105,xx,.275,zz,'steel',{color:0x687d77},g);wh.rotation.z=Math.PI/2;const flange=cyl(ctx,.268,.025,xx-.065,.275,zz,'steel',{color:0x4a6159},g);flange.rotation.z=Math.PI/2;}}
 for(const zz of [-.75,.75])box(ctx,1.72,.17,.11,0,.69,zz,'paintedMetal',{color:0xc3a45d},g);for(const xx of [-.75,.75])box(ctx,.09,.20,1.62,xx,.70,0,'paintedMetal',{color:0xa69557},g);
 const tie=crate(ctx,0,0,0,.67,.52,.68,0x9b8b69,.07);g.add(tie);tie.position.set(-.36,.67,-.08);
 const caseA=hardCase(ctx,0,0,0,0x6b8677);g.add(caseA);caseA.position.set(.42,.67,.18);
 return g;
}
function utilityVehicle(ctx,x,z,rot=0){
 // Fictional, compact rail-maintenance publicity truck; no licensed branding.
 const g=group(ctx,x,0,z);g.rotation.y=rot;
 box(ctx,1.70,.27,3.24,0,.52,0,'steel',{color:0x60716a},g);
 box(ctx,1.75,.60,1.43,0,.81,.61,'paintedMetal',{color:0x9fae9c},g);
 box(ctx,1.66,.80,1.16,0,1.10,-.60,'paintedMetal',{color:0xb0bcb1},g);
 box(ctx,1.52,.32,.99,0,1.64,-.59,'paintedMetal',{color:0xacbdb4},g);
 box(ctx,1.23,.38,.038,0,1.54,-1.11,'glass',{color:0x41605e,transparent:false,opacity:1,roughness:.33},g);
 for(const xx of [-.83,.83])box(ctx,.024,.36,.76,xx,1.54,-.59,'glass',{color:0x45635e,transparent:false,roughness:.4},g);
 box(ctx,1.7,.043,1.45,0,1.15,.69,'darkRubber',{color:0x4b6355},g);
 for(const xx of [-.86,.86])box(ctx,.08,.30,1.46,xx,1.30,.69,'paintedMetal',{color:0x91a68d},g);
 box(ctx,1.78,.30,.09,0,1.30,1.39,'paintedMetal',{color:0x91a68d},g);
 for(const xx of [-.77,.77])for(const zz of [-.97,.95]){let t=cyl(ctx,.34,.23,xx,.34,zz,'darkRubber',{color:0x263b35},g);t.rotation.z=Math.PI/2;let hub=cyl(ctx,.19,.24,xx,.34,zz,'steel',{color:0x82978c},g);hub.rotation.z=Math.PI/2;}
 for(const xx of [-.57,.57])box(ctx,.31,.15,.034,xx,.82,-1.64,'glass',{color:0xd9ddb7,transparent:false,emissive:0x9a9c61,emissiveIntensity:.08},g);
 box(ctx,1.79,.13,.15,0,.44,-1.64,'steel',{color:0x789188},g);box(ctx,1.79,.13,.15,0,.44,1.64,'steel',{color:0x789188},g);
 plate(ctx,'NORTHLINE 05',0,.82,1.44,1.02,.17,'#a6b4a4','#425f51',0,g);plate(ctx,'NL 053',0,.61,-1.69,.65,.15,'#cad4c0','#405a49',Math.PI,g);
 const beacon=cyl(ctx,.11,.14,0,1.90,-.56,'glass',{color:0xa67d49,transparent:false,emissive:0xa87029,emissiveIntensity:.14},g);return g;
}
function outdoorYard(ctx){ctx.ambience('rain');
 // Unroofed world with depth beyond the fence, under a cool midnight sky.
 ctx.scene.background=new ctx.THREE.Color(0x12222c);ctx.scene.fog=new ctx.THREE.Fog(0x172a30,31,76);
 floorArea(ctx,-24,24,-31,20,'asphalt',0x596c6c,-.15);
 floorArea(ctx,-11,11,-11.5,10.5,'asphalt',0x687773);
 floorArea(ctx,-3.2,.65,-11.2,10.4,'concrete',0x718077,-.055);
 // Real rail line embedded in the service strip with sleepers and wheel guides.
 for(let z=-10.55;z<10.3;z+=.92){box(ctx,2.10,.085,.27,-1.30,-.012,z,'wood',{color:0x776f5a});for(const x of [-1.98,-.62])box(ctx,.26,.03,.24,x,.046,z,'steel',{color:0x6a7f75});}
 for(const x of [-1.98,-.62])rail(ctx,x,-11.10,10.25);
 for(const x of [-2.77,.17])for(let z=-10.2;z<10.4;z+=1.0)stripe(ctx,x,z,.058,.53,0xb0ab6b);
 for(const z of [-8.2,-4.2,3.9,7.7])drain(ctx,1.03,z,.31,1.06);
 for(const z of [-7.2,-.15,5.05])paintMark(ctx,'RAIL KEEP CLEAR',1.05,z,1.7,.42,Math.PI*.5,'#778b80','#c5bc80');
 // Side walls, fencing and driveway portal form a visible true outdoor perimeter.
 yardFence(ctx,-10.85,9.9,-10.85,-10.08);yardFence(ctx,10.85,10,10.85,-10.15);
 yardFence(ctx,-10.85,-10.14,-7.95,-10.14);yardFence(ctx,4.34,-10.14,4.99,-10.14);yardFence(ctx,8.52,-10.14,10.85,-10.14);
 const drivewayGate=group(ctx,5.05,0,-9.91);// actual hinged member is reparented below
 const hingeGate=yardFence(ctx,5.05,-9.91,8.47,-9.91,2.14);
 ctx.scene.remove(hingeGate);drivewayGate.add(hingeGate);hingeGate.position.set(0,0,0);hingeGate.rotation.set(0,0,0);
 for(const xx of [4.99,8.52])box(ctx,.20,2.54,.20,xx,1.27,-9.90,'steel',{color:0x759186});
 plate(ctx,'SECURE ACCESS',1.56,1.56,.037,.87,.20,'#d0c5a3','#43594c',0,drivewayGate);
 ctx.custom('DOOR','Vehicle perimeter gate',()=>drivewayGate.rotation.y=-1.04,()=>drivewayGate.rotation.y=0);
 // Distant railway shed. The front bay opens onto the rails; roof rises above fence height.
 floorArea(ctx,-7.95,4.34,-18.5,-9.58,'concrete',0x667b74);
 wallRun(ctx,-7.95,-18.5,4.34,-18.5,4.65,'brick',0x738a81);wallRun(ctx,-7.95,-18.5,-7.95,-9.58,4.65,'brick',0x738a81);wallRun(ctx,4.34,-18.5,4.34,-9.58,4.65,'brick',0x738a81);
 wallRun(ctx,-7.95,-9.58,-3.31,-9.58,4.65,'brick',0x7a8c81);wallRun(ctx,.48,-9.58,4.34,-9.58,4.65,'brick',0x7a8c81);wallRun(ctx,-3.31,-9.58,.48,-9.58,1.10,'steel',0x5c786e,3.55,false);
 roofSlope(ctx,-7.95,4.65,-1.805,6.04,-18.5,-9.58,'steel',0x71847d,.19);roofSlope(ctx,-1.805,6.04,4.34,4.65,-18.5,-9.58,'steel',0x71847d,.19);
 const front=new ctx.THREE.Shape();front.moveTo(-7.95,4.65);front.lineTo(-1.805,6.04);front.lineTo(4.34,4.65);front.closePath();const apex=new ctx.THREE.Mesh(new ctx.THREE.ShapeGeometry(front),material(ctx,'paintedMetal',{color:0x6f877b,side:ctx.THREE.DoubleSide}));apex.position.z=-9.55;ctx.scene.add(apex);
 const shed=shutter(ctx,-1.38,-9.50,3.62,3.27);ctx.custom('DOOR','Yard rail shed shutter',()=>shed.position.set(0,1.85,.10),()=>shed.position.set(0,0,.10));
 plate(ctx,'NORTHLINE / DEPOT',-1.38,3.99,-9.41,2.77,.43,'#c6d0b3','#405e50',0,null,'OUT OF SERVICE');
 for(const x of [-6.43,2.37]){box(ctx,1.55,1.04,.10,x,2.75,-9.45,'steel',{color:0x5b766d});box(ctx,1.40,.88,.045,x,2.75,-9.379,'glass',{color:0x718e85,transparent:false,opacity:1,emissive:0x607b72,emissiveIntensity:.40});for(const dx of [-.48,0,.48])box(ctx,.055,.92,.066,x+dx,2.75,-9.34,'steel',{color:0x6d8a80});}
 const sideDoor=door(ctx,-5.67,-9.40,1.04,2.32,0x527268);ctx.custom('DOOR','Yard staff entrance',()=>sideDoor.rotation.y=-.88,()=>sideDoor.rotation.y=0);
 // Side shelter in front of far fence, deeper background service buildings beyond it.
 const lean=group(ctx,-7.9,0,-4.7);box(ctx,4.03,.17,3.80,0,2.72,0,'steel',{color:0x788980},lean);box(ctx,.16,2.72,3.7,-2.02,1.36,0,'paintedMetal',{color:0x7d9688},lean);box(ctx,4.03,2.72,.14,0,1.36,-1.88,'paintedMetal',{color:0x748b7f},lean);for(const x of [-1.89,1.89])box(ctx,.105,2.72,.11,x,1.36,1.72,'steel',{color:0x8f9d8e},lean);
 table(ctx,-8.01,-4.86,2.2,.79,.95,0x7b8979,.02);crate(ctx,-8.52,.952,-4.86,.57,.44,.49,0x9a8a68,.18);crate(ctx,-9.01,0,-5.58,.76,.56,.56,0x978567,.16);crate(ctx,-8.62,.57,-5.61,.57,.43,.48,0x99896d,-.14);
 for(const x of [-19,-13,12,17,22]){const z=-21-Math.abs(x%4);box(ctx,5.2+Math.abs(x%3),4.1+Math.abs(x%4),5.1,x,2.34,z,'concrete',{color:0x344e50});box(ctx,5.6,.22,5.5,x,4.55+Math.abs(x%4)/2,z,'steel',{color:0x3d5556});for(let xx=-1.35;xx<=1.35;xx+=1.35)box(ctx,.63,.43,.026,x+xx,2.76,z+2.57,'glass',{color:0x647d72,transparent:false,emissive:0x4e695c,emissiveIntensity:.22});}
 for(const [x,z] of [[-13,-12],[-16,-17],[13,-12],[16,-16],[11.7,-23]]){cyl(ctx,.16,4.8,x,2.4,z,'steel',{color:0x3a5453});rod(ctx,[x,4.78,z],[x+1.15,4.79,z],.05,'steel',{color:0x466663});box(ctx,.32,.13,.22,x+1.19,4.82,z,'default',{color:0xa1aaa0,emissive:0x677c6e,emissiveIntensity:.75});}
 // Open yard slabs, faded bays and water puddles reflect stronger practical lighting.
 for(const x of [2.65,6.68,7.45])for(let z=-7.6;z<7.7;z+=1.0)stripe(ctx,x,z,.065,.63,0xb4ad74);
 for(const [x,z,w,d,r] of [[4.08,3.26,1.34,.70,.34],[-4.03,4.4,1.76,.55,.65],[4.95,-1.24,1.23,.66,-.21],[-6.14,-1.64,2.04,.71,.38],[.44,-5.64,.86,.46,-.66],[-5.58,6.1,1.19,.79,.12]])puddle(ctx,x,z,w,d,r);
 // Anomaly locations are distributed among rail service gear, staging bays and shelter.
 move(ctx,'Twin-axle inspection trolley',railCart(ctx,-1.30,-3.45),[0,0,-1.17],.08);
 move(ctx,'Night-shift equipment truck',utilityVehicle(ctx,5.83,-4.99,.10),[.35,0,1.62],.085);
 move(ctx,'Crated axle components',crate(ctx,-4.12,0,-2.38,.86,.66,.80,0x9d8b6b,.19),[.60,0,.74],.66);
 move(ctx,'Yellow yard cable reel',reel(ctx,.11,3.69,.32,0xb2a16b),[.66,0,-.49],.62);
 move(ctx,'Service oil drum',drum(ctx,-3.63,2.24,0x819578),[-.59,0,.61],.35);
 move(ctx,'Yard safety barrier',lowBarrier(ctx,2.96,-1.06,.38),[.70,0,.94],.78);
 move(ctx,'Outdoor inspection case',hardCase(ctx,2.11,0,1.29,0x9c7755,.2),[.80,0,.65],.84);
 move(ctx,'Portable yellow cone',cone(ctx,-3.17,4.67,0xc38948),[.43,0,-.70],.45);
 const bin=group(ctx,-6.60,0,-2.33);box(ctx,.73,.88,.58,0,.50,0,'paintedMetal',{color:0x6a8975},bin);box(ctx,.77,.085,.62,0,.982,0,'darkRubber',{color:0x405843},bin);for(const x of [-.29,.29]){let w=cyl(ctx,.095,.08,x,.095,-.25,'darkRubber',{color:0x303f36},bin);w.rotation.z=Math.PI/2;}plate(ctx,'YARD WASTE',0,.58,.30,.56,.15,'#b9c0a5','#435b49',0,bin);move(ctx,'Wheeled yard waste bin',bin,[.67,0,.42],.55);
 extra(ctx,'Unscheduled yard crate',crate(ctx,-4.75,0,3.39,.71,.53,.68,0xa28b65,-.25));extra(ctx,'Additional yellow barrier',lowBarrier(ctx,3.68,-3.54,.68));extra(ctx,'Unattended work bag',sack(ctx,2.3,-5.8,0x816f54));
 const signPost=group(ctx,2.62,0,-7.50);for(const xx of [-.33,.33])rod(ctx,[xx,.04,0],[xx,1.81,0],.045,'steel',{color:0x82958b},signPost);
 signChange(ctx,'Rail-yard track warning',0,1.59,.046,.93,.60,'TRACK LIVE','NO RETURN',0,signPost);
 camera(ctx,8.75,4.74,8.68,-1.72,1.40,-3.00,70);
 ctx.scene.add(new ctx.THREE.HemisphereLight(0xa0bcca,0x79867a,1.62));ctx.scene.add(new ctx.THREE.AmbientLight(0xa4b8b0,.67));
 yardLight(ctx,-8.28,-1.48,5.4,37,[-4.10,.4,.20]);yardLight(ctx,9.24,-1.81,5.55,43,[.26,.2,-.70]);yardLight(ctx,-3.91,6.95,5.65,31,[-1.30,.2,.5]);yardLight(ctx,9.67,6.34,5.33,39,[1.46,.25,2.40]);
 spot(ctx,7.8,4.95,7.40,-2.89,.80,-3.13,3.65,0xc5dbe2,1.04);
 const fill=new ctx.THREE.DirectionalLight(0x9bbfce,.43);fill.position.set(-5,10,-15);ctx.scene.add(fill);
 ctx.intruder(.83,0,-5.71,.21);
}

export const map={
 id:'depot',title:'Northline Depot',subtitle:'NLD // Overnight asset preservation',
 description:'A closed municipal railway maintenance site. Six unattended industrial cameras cover the repair bay, dispatch room, subterranean inspection platform, freight store, relay gallery and outdoor yard. Report anything that changes during the overnight shift.',difficulty:'EXPERT',
 cameras:[
  {name:'Maintenance Bay',zone:'NLD-03 / Workshop',build:workshop},
  {name:'Dispatch Control',zone:'NLD-07 / Signal office',build:controlRoom},
  {name:'Inspection Platform',zone:'NLD-11 / Track access',build:platform},
  {name:'Loading & Stores',zone:'NLD-14 / Freight area',build:loading},
  {name:'Electrical & Signal Equipment',zone:'NLD-21 / Relay gallery',build:relayRoom},
  {name:'Outdoor Maintenance Yard',zone:'NLD-31 / Perimeter rail siding',build:outdoorYard}
 ]
};
