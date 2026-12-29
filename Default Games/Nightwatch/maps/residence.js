import {clockFace,sway,rainfall,drip,led,fanGrille} from '../immersion.js';
// Ashwood Residence — four separately dressed, fixed surveillance feeds.
function kit(ctx,w,d,wall,ground,wallType='plaster',floorType='wood',layout='rectangle'){
 const {THREE:T,scene:S,camera:C}=ctx;
 const mats=new Map();
 function m(type,color,options={}){
   const key=JSON.stringify([type,color,options]);if(!mats.has(key))mats.set(key,ctx.mat(type,{color,...options}));return mats.get(key);
 }
 function mesh(geometry,material,x,y,z,parent=S){let o=new T.Mesh(geometry,material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function box(x,y,z,a,b,c,material,parent=S){return mesh(new T.BoxGeometry(a,b,c),material,x,y,z,parent)}
 function cyl(x,y,z,r1,r2,h,material,parent=S,n=24){return mesh(new T.CylinderGeometry(r1,r2,h,n),material,x,y,z,parent)}
 function ball(x,y,z,a,b,c,material,parent=S){let o=mesh(new T.SphereGeometry(1,20,14),material,x,y,z,parent);o.scale.set(a,b,c);return o;}
 function group(x,y,z,parent=S){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 const wood=m('wood',0x715341,{roughness:.55}), dark=m('wood',0x30251f), trim=m('paintedMetal',0xd3c7ad), black=m('darkRubber',0x171a19), steel=m('steel',0x9b9b94,{metalness:.8,roughness:.28}), white=m('default',0xdaceba), glass=m('glass',0x526f71,{transparent:true,opacity:.5,roughness:.12});
 // Each room has its own actual polygonal shell, not partitions within a generic box.
 const plans={
   entrance:[[-1.95,-3.7],[1.30,-3.7],[1.30,-4.22],[2.85,-4.22],[2.85,-.65],[1.95,-.65],[1.95,3.7],[-1.95,3.7]],
   conservatory:[[-3.15,-1.85],[-1.72,-3.38],[1.72,-3.38],[3.15,-1.85],[3.15,2.85],[-3.15,2.85]],
   living:[[-3.4,-3.05],[.35,-3.05],[.65,-3.77],[2.04,-3.77],[2.28,-3.05],[3.4,-3.05],[3.4,.48],[4.30,.48],[4.30,3.05],[-3.4,3.05]],
   kitchen:[[-3.2,-2.9],[3.2,-2.9],[3.2,-2.55],[4.55,-2.55],[4.55,-.85],[3.2,-.85],[3.2,3.65],[-1.75,3.65],[-1.75,2.9],[-3.2,2.9]],
   bedroom:[[-3,-2.8],[3,-2.8],[3,.25],[3.88,.25],[3.88,2.8],[-3,2.8]],
   basement:[[-3.125,-2.9],[-.18,-2.9],[-.18,-3.65],[1.47,-3.65],[1.47,-2.9],[3.125,-2.9],[3.125,-.95],[4.12,-.95],[4.12,2.35],[3.125,2.35],[3.125,2.9],[-3.125,2.9]]
 };
 const outline=plans[layout]||[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
 const height=x=>layout==='bedroom'?3.08-Math.max(0,x-.55)*.14:layout==='basement'?2.94:3.08;
 function cap(ceiling){
   const contour=outline.map(([x,z])=>new T.Vector2(x,-z));const triangles=T.ShapeUtils.triangulateShape(contour,[]),pos=[],uv=[];
   for(let tri of triangles)for(let j of (ceiling?[tri[2],tri[1],tri[0]]:tri)){const [x,z]=outline[j];pos.push(x,ceiling?height(x):-.004,z);uv.push((x+w/2)/w,(z+d/2)/d);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
   const t=ceiling&&layout==='conservatory'?m('glass',0x52686c,{transparent:true,opacity:.24,roughness:.18}):ceiling?m(layout==='basement'?'concrete':'plaster',layout==='basement'?0xb6b6ae:0xe2dfd2,{repeat:[1.5,1.5]}):m(floorType,ground,{repeat:[Math.max(3,w),Math.max(3,d)]});t.side=T.DoubleSide;if(ceiling){t.bumpMap=null;t.bumpScale=0;}
   const surface=mesh(g,t,0,0,0);surface.castShadow=false;surface.userData.noShadow=true;if(ceiling){surface.receiveShadow=false;surface.userData.noReceiveShadow=true;}return surface;
 }
 cap(false);cap(true);
 if(layout!=='conservatory'&&layout!=='basement'){
   const alarm=group(.34,height(.34)-.055,.45);cyl(0,0,0,.086,.086,.045,white,alarm);cyl(0,-.035,0,.068,.073,.027,trim,alarm);for(let i=0;i<8;i++){let a=i*Math.PI/4;box(Math.cos(a)*.049,-.052,Math.sin(a)*.049,.012,.008,.012,black,alarm);}
   const status=ball(.023,-.054,.018,.005,.004,.005,m('default',0x8d5144,{emissive:0x9c4034,emissiveIntensity:.45}),alarm);led(ctx,status,2);
 }
 const wallMat=m(wallType,wall,{repeat:[3,2]});wallMat.side=T.DoubleSide;
 for(let i=0;i<outline.length;i++){
   const [x1,z1]=outline[i],[x2,z2]=outline[(i+1)%outline.length],dx=x2-x1,dz=z2-z1,L=Math.hypot(dx,dz),mx=(x1+x2)/2,mz=(z1+z2)/2,angle=-Math.atan2(dz,dx),h1=height(x1),h2=height(x2);
   if(layout==='conservatory'&&i!==4){
     // Glazed chamfered pavilion shell: opaque lower sill, vertical mullions,
     // broad glass panes and ceiling beams. The rear centre is reserved for
     // the separate operable patio door rather than backed by a hidden wall.
     const sections=i===1?[[0,(L-1.46)/2],[(L+1.46)/2,L]]:[[0,L]];
     const frameMat=m('paintedMetal',0xc0c6bb),sill=m('brick',0x87867a,{repeat:[2,1]});
     for(const [from,to] of sections){
       const n=Math.max(1,Math.ceil((to-from)/.82)),run=(to-from)/n;
       const at=(offset,y,a,b,c,mat)=>{const o=box(x1+dx/L*offset,y,z1+dz/L*offset,a,b,c,mat);o.rotation.y=angle;return o;};
       at((from+to)/2,.27,to-from,.54,.14,sill);
       at((from+to)/2,.57,to-from,.075,.18,frameMat);
       at((from+to)/2,2.62,to-from,.08,.14,frameMat);
       for(let j=0;j<=n;j++)at(from+j*run,1.61,.06,2.15,.085,frameMat);
       for(let j=0;j<n;j++){
         const pane=at(from+(j+.5)*run,1.61,run-.057,2.04,.015,m('glass',0x8aaab0,{transparent:true,opacity:.16,roughness:.12}));
         pane.castShadow=false;pane.userData.noShadow=true;
       }
     }
     const head=box(mx,2.92,mz,L+.06,.30,.15,frameMat);head.rotation.y=angle;
     const roof=box(mx,2.81,mz,L+.06,.06,.18,frameMat);roof.rotation.y=angle;
     continue;
   }
   if(Math.abs(h1-h2)<.005){const o=box(mx,h1/2,mz,L+.06,h1,.14,wallMat);o.rotation.y=angle;}
   else{const p=[x1,0,z1,x2,0,z2,x2,h2,z2,x1,h1,z1],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();mesh(g,wallMat,0,0,0);}
   const inset=.077,b=box(mx-dz/L*inset,.085,mz+dx/L*inset,L+.05,.17,.065,trim);b.rotation.y=angle;
   if(layout!=='basement'){const lip=box(mx-dz/L*.097,.173,mz+dx/L*.097,L+.02,.026,.052,trim);lip.rotation.y=angle;}
 }
 S.add(new T.HemisphereLight(0xb9cadd,0x6b5741,.95));const fill=new T.DirectionalLight(0xd9e8ef,.65);fill.position.set(-2,3,4);S.add(fill);
 function light(x,y,z,color=0xffdcb1,power=28,range=7){let l=new T.PointLight(color,power,range,2);l.position.set(x,y,z);l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.0005;S.add(l);return l}
 function camera(x=-w/2+.42,z=d/2-.55,tx=.35,tz=-.5){C.position.set(x,2.75,z);C.fov=70;C.lookAt(tx,.95,tz);C.updateProjectionMatrix()}
 function movable(name,g,move=[.25,0,.18],rot=.55){ctx.register(name,g,{move,rotate:rot});return g;}
 function extra(name,g){ctx.extra(name,g);return g;}
 function soft(x,y,z,a,b,c,material,parent=S,radius=.07){
   const r=Math.min(radius,a*.46,b*.46,c*.46),g=new T.BoxGeometry(a,b,c,10,8,10),p=g.attributes.position;
   const h=[a/2-r,b/2-r,c/2-r];
   for(let i=0;i<p.count;i++){const v=[p.getX(i),p.getY(i),p.getZ(i)],q=v.map((n,j)=>Math.max(-h[j],Math.min(h[j],n))),d=v.map((n,j)=>n-q[j]),l=Math.hypot(...d)||1;p.setXYZ(i,q[0]+r*d[0]/l,q[1]+r*d[1]/l,q[2]+r*d[2]/l)}
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();return mesh(g,material,x,y,z,parent);
 }
 function cushion(x,y,z,a,b,c,material,parent){return soft(x,y,z,a,b,c,material,parent,.10)}
 function curtain(x,y,z,w,h,color=0x897970){
   const g=group(x,y,z),cloth=m('fabric',color,{roughness:1});let rod=cyl(0,h/2+.09,0,.022,.022,w+.16,dark,g);rod.rotation.z=Math.PI/2;
   const geometry=new T.PlaneGeometry(w,h,40,18),pos=geometry.attributes.position;
   for(let i=0;i<pos.count;i++){let px=pos.getX(i),py=pos.getY(i),u=px/w+.5;pos.setZ(i,.025+Math.sin(u*Math.PI*12)*.036+(.5-py/h)*.025*Math.sin(u*Math.PI*6))}
   geometry.computeVertexNormals();const meshObj=mesh(geometry,cloth,0,0,.055,g);meshObj.material.side=T.DoubleSide;
   const initial=pos.array.slice();const phase=x*1.31+z;ctx.animate('curtain fabric breathing',(t)=>{for(let i=0;i<pos.count;i++){let py=initial[i*3+1],weight=Math.pow(Math.max(0,.5-py/h),1.7);pos.setZ(i,initial[i*3+2]+weight*(Math.sin(t*.85+initial[i*3]*5+phase)*.039+Math.sin(t*1.37+phase)*.014));}pos.needsUpdate=true;geometry.computeVertexNormals();});return g;
 }
 function outlet(x,y,z,rot=0){let g=group(x,y,z);g.rotation.y=rot;box(0,0,0,.115,.145,.02,trim,g);for(let a of [-1,1]){box(a*.025,-.016,.013,.013,.018,.008,black,g)}box(0,.024,.014,.012,.022,.008,black,g);box(.037,.051,.015,.025,.02,.012,white,g);for(let a of [-1,1])ball(a*.042,-.052,.015,.004,.004,.002,steel,g);return g}
 function photo(x,y,z,rot=0){const g=group(x,y,z);g.rotation.y=rot;box(0,.14,0,.19,.26,.04,dark,g);box(0,.14,.026,.151,.217,.015,white,g);box(0,.14,.037,.12,.18,.012,m('default',0x64766e),g);ball(0,.19,.046,.029,.032,.012,m('default',0xc0a68e),g);box(0,.105,.046,.065,.07,.01,m('default',0x554a45),g);return g}

 function table(x,z,width,depth,height=.78,mat=wood){let g=group(x,0,z);box(0,height,0,width,.07,depth,mat,g);for(const i of [-1,1])for(const j of [-1,1])box(i*(width/2-.07),height/2,j*(depth/2-.07),.09,height,.09,dark,g);return g}
 function chair(x,z,angle=0,seatColor=0x877259){const g=group(x,0,z);g.rotation.y=angle;for(const i of [-1,1])for(const j of [-1,1])box(i*.19,.23,j*.19,.045,.46,.045,wood,g);cushion(0,.48,0,.48,.11,.46,m('fabric',seatColor),g);for(const i of [-1,1])box(i*.19,.76,-.2,.045,.6,.05,wood,g);box(0,.94,-.2,.43,.2,.055,wood,g);return g}
 function book(x,y,z,color=0x576f66,a=.22,b=.045,c=.29,parent=S){let g=group(x,y,z,parent);box(0,b/2,0,a,b,c,m('default',color),g);box(.013,b/2,0,a-.035,b*.66,c-.018,white,g);box(-a/2+.01,b/2,0,.018,b,c,m('default',color),g);return g}
 function mug(x,y,z,color=0xc6b994){let g=group(x,y,z);cyl(0,.07,0,.065,.056,.14,m('default',color),g);cyl(0,.142,0,.052,.052,.007,m('default',0x322921),g);let h=mesh(new T.TorusGeometry(.045,.012,10,24),m('default',color),.071,.07,0,g);return g}
 function lamp(x,y,z,color=0xe0c49d){let g=group(x,y,z);cyl(0,.022,0,.16,.16,.044,steel,g);cyl(0,.25,0,.025,.034,.43,steel,g);cyl(0,.53,0,.15,.27,.32,m('fabric',color,{roughness:1,emissive:0x6f4b27,emissiveIntensity:.3}),g);return g}
 function plant(x,y,z,size=.55){
   let g=group(x,y,z);const pot=m('default',0x986246,{roughness:.78}),soil=m('dust',0x45372b);
   cyl(0,size*.19,0,size*.23,size*.17,size*.38,pot,g);cyl(0,size*.376,0,size*.242,size*.242,size*.05,pot,g);cyl(0,size*.401,0,size*.207,size*.207,.014,soil,g);
   for(let i=0;i<11;i++){let a=i*2.39996,len=size*(.29+(i%3)*.035),y=size*(.47+(i%4)*.12),r=size*.075;
     let stem=cyl(Math.sin(a)*r,y*.72,Math.cos(a)*r,.008*size,.013*size,y*.57,m('default',0x586444),g);stem.rotation.z=Math.sin(a)*-.17;stem.rotation.x=Math.cos(a)*.17;
     let leaf=group(Math.sin(a)*r,y,Math.cos(a)*r,g);leaf.rotation.y=a;leaf.rotation.x=-.25+(i%3)*.20;
     const pts=[],uv=[],idx=[];for(let j=0;j<=12;j++){let u=j/12,w=Math.sin(Math.PI*u)**.74*len*.28;for(let l=0;l<=6;l++){let v=l/6*2-1;pts.push(v*w,Math.sin(u*Math.PI)*len*.13-v*v*w*.23,u*len);uv.push(l/6,u);}}
     for(let j=0;j<12;j++)for(let l=0;l<6;l++){let n=j*7+l;idx.push(n,n+7,n+1,n+1,n+7,n+8);}
     const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
     mesh(geo,m('default',i%2?0x4d7145:0x365c3a,{side:T.DoubleSide,roughness:.52}),0,0,0,leaf);
     const vein=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0,.003,0),new T.Vector3(0,len*.13+.004,len*.5),new T.Vector3(0,.004,len)]),new T.LineBasicMaterial({color:0x91a174,transparent:true,opacity:.7}));leaf.add(vein);
     sway(ctx,leaf,.025,.67,i*.8);
   }return g
 }
 function painting(x,y,z,w,h,color=0x6e786a){let g=group(x,y,z);box(0,0,0,w,h,.06,dark,g);box(0,0,.038,w-.1,h-.1,.024,white,g);let art=box(0,0,.057,w-.23,h-.23,.015,m('default',color),g);for(let i=0;i<5;i++){let a=box((i-2)*(w-.28)/5,-.03+i*.025,.071,(w-.25)/5-.018,(h-.25)*(.3+(i%3)*.16),.018,m('default',[0x46534d,0x7c7b64,0x9d9580,0x63544e,0x394747][i]),g);a.rotation.z=.05*(i-2)}return {g,art}}
 function strangePicture(x,y,z,w,h){const p=painting(x,y,z,w,h);const alter=group(0,0,.09,p.g);box(0,0,0,w-.22,h-.22,.01,m('default',0x302a2b),alter);ball(0,.04,.03,w*.19,h*.36,.018,m('default',0xa19585),alter);for(let i of [-1,1])ball(i*w*.07,.11,.048,w*.029,h*.024,.009,black,alter);alter.visible=false;ctx.custom('PICTURE','Wall portrait',()=>alter.visible=true,()=>alter.visible=false);return p.g;}
 function door(x,z,w=.93){const g=group(x,0,z);box(0,1.045,0,w+.18,2.23,.12,dark,g);box(0,1.06,.075,w,2.12,.08,black,g);let pivot=group(-w/2,0,.13,g);box(w/2,1.05,0,w,2.1,.075,wood,pivot);for(const yy of [.55,1.48]){box(w/2,yy,.043,w-.2,.73,.025,m('wood',0x84664e),pivot)}for(let y of [.25,1.83]){let h=cyl(.012,y,.05,.013,.013,.14,steel,pivot);box(.025,y,.046,.06,.12,.012,steel,pivot);}box(w-.13,1,.067,.093,.18,.018,steel,pivot);let knob=ball(w-.13,1,.095,.041,.041,.04,steel,pivot);box(w-.12,.936,.084,.013,.022,.007,black,pivot);ctx.custom('DOOR','Interior door',()=>pivot.rotation.y=-.92,()=>pivot.rotation.y=0);return g}
 function clock(x,y,z,anomaly=true){const g=group(x,y,z);let rim=cyl(0,0,0,.245,.245,.07,dark,g);rim.rotation.x=Math.PI/2;let face=cyl(0,0,.048,.22,.22,.016,white,g);face.rotation.x=Math.PI/2;clockFace(ctx,g,.245,{anomaly});return g}
 function window(x,y,z,w,h){let g=group(x,y,z);box(0,0,0,w+.14,h+.14,.09,trim,g);box(0,0,.055,w,h,.04,m('default',0x12222c,{roughness:.32}),g);for(const q of [-1,1]){box(q*w*.24,0,.087,w*.47,h*.94,.012,glass,g);box(q*w*.51,0,.10,.05,h+.08,.06,trim,g)}box(0,0,.12,.055,h,.07,trim,g);box(0,0,.12,w,.06,.07,trim,g);box(0,-h/2-.1,.16,w+.21,.075,.27,trim,g);
   for(let a of [-1,1]){box(a*w*.23,-h*.05,.132,.024,.12,.025,steel,g);box(a*w*.23+.04,-h*.092,.153,.09,.022,.025,steel,g);}
   rainfall(ctx,g,w*.94,h*.91,.101);return g}
 function rug(x,z,w,d,color=0x786b5c){
   let g=group(x,0,z);box(0,.015,0,w,.028,d,m('carpet',color,{repeat:[3,3]}),g);
   for(let t of [-1,1]){box(t*(w/2-.065),.031,0,.038,.013,d-.12,m('fabric',0xac9d81),g);box(0,.031,t*(d/2-.065),w-.12,.013,.038,m('fabric',0xac9d81),g)}
   for(let i=0;i<Math.floor(w/.065);i++)for(let t of [-1,1])box(-w/2+.035+i*.065,.016,t*d/2+.035*t,.026,.014,.07,m('fabric',0x9e917b),g);
   return g;
 }
 function sideboard(x,z,w=1.2,h=.83,depth=.43,angle=-Math.PI/2){
   let g=group(x,0,z);g.rotation.y=angle;box(0,h/2,0,w,h-.12,depth,wood,g);box(0,h-.035,0,w+.045,.07,depth+.055,dark,g);
   for(let i of [-1,1])for(let j of [-1,1])box(i*(w/2-.08),.065,j*(depth/2-.05),.065,.13,.065,dark,g);
   for(let i of [-1,1]){box(i*w/4,h*.47,depth/2+.012,w/2-.04,h*.72,.04,m('wood',0x8d765c),g);box(i*w/4-i*.105,h*.57,depth/2+.048,.03,.15,.025,steel,g)}
   return g;
 }
 function shelf(x,y,z,w=.94,angle=-Math.PI/2){
   let g=group(x,y,z);g.rotation.y=angle;box(0,0,.10,w,.07,.38,wood,g);
   for(let i of [-1,1]){box(i*(w/2-.10),-.13,.035,.05,.22,.08,dark,g);let br=box(i*(w/2-.1),-.085,.13,.045,.26,.045,steel,g);br.rotation.x=-.6}
   return g;
 }
 function vase(x,y,z,color=0x9f8e7e,parent=S){
   let g=group(x,y,z,parent);ball(0,.13,0,.104,.14,.104,m('default',color,{roughness:.42}),g);cyl(0,.265,0,.053,.073,.12,m('default',color),g);cyl(0,.332,0,.057,.057,.018,dark,g);return g;
 }
 function pendant(x,z,color=0xd6c1a1){
   let g=group(x,0,z);cyl(0,2.96,0,.085,.085,.045,black,g);cyl(0,2.73,0,.018,.018,.44,black,g);cyl(0,2.47,0,.105,.25,.2,m('paintedMetal',color),g);cyl(0,2.361,0,.21,.21,.028,m('default',0xe5d1ab,{emissive:0xa88d64,emissiveIntensity:.6}),g);return g;
 }
 return {T,S,m,box,cyl,ball,group,wood,dark,trim,black,steel,white,glass,light,camera,movable,extra,soft,cushion,curtain,outlet,photo,table,chair,book,mug,lamp,plant,painting,strangePicture,door,clock,window,rug,sideboard,shelf,vase,pendant};
}
function living(ctx){
 const k=kit(ctx,6.8,6.1,0x79796d,0x655142,'wallpaper','wood','living');const {box,group,m,ball,cyl,wood,dark,black,steel,white,cushion,table,chair,book,mug,lamp,plant,movable,extra}=k;
 k.camera(-2.92,2.61,.4,-.75);k.light(-.5,2.65,-.4,0xffd2a3,46);k.light(1.22,1.96,-3.45,0xa2bfdc,3.4,4);
 const sofa=group(-.95,0,-2.25);let upholstery=m('fabric',0x646858);k.soft(0,.27,0,2.8,.42,.97,upholstery,sofa,.12);k.soft(0,.85,-.4,2.75,.74,.26,upholstery,sofa,.12);for(let i=-1;i<2;i++){cushion(i*.85,.57,.03,.78,.19,.78,upholstery,sofa);cushion(i*.85,.91,-.22,.8,.51,.23,upholstery,sofa)}for(let i of [-1,1]){cushion(i*1.25,.7,.03,.29,.46,.99,upholstery,sofa);for(let z of [-.35,.35])box(i*1.16,.09,z,.11,.18,.11,dark,sofa)}
 let pillow=group(-1.55,.76,-1.98);k.soft(0,.12,0,.41,.46,.2,m('fabric',0xad9373),pillow,.095).rotation.z=.2;movable('Ochre sofa cushion',pillow,[.78,0,0],.3);
 const rug=box(-.45,.014,-.1,3.4,.026,2.5,m('carpet',0x796f5b,{repeat:[2,2]}));for(let i of [-1,1])box(-.45+i*1.6,.03,-.1,.055,.014,2.35,m('fabric',0xa69376));
 table(-.55,-.15,1.65,.8,.47);movable('Coffee table mug',mug(-.91,.51,-.12));movable('Paperback book',book(-.28,.51,-.17,0x685447));const remote=group(-.36,.52,.11);box(0,.018,0,.11,.036,.25,black,remote);for(let i=0;i<6;i++)for(let j=0;j<2;j++)box((j-.5)*.037,.041,(i-2.5)*.03,.021,.009,.016,m('default',i===0?0x917d71:0x4b4b48),remote);movable('Television remote',remote);
 table(1.03,-2.18,.65,.65,.62);movable('Brass reading lamp',lamp(1.03,.66,-2.18),[.18,0,.09],.9);k.light(1.03,1.21,-2.18,0xffc888,14);
 const tv=group(2.79,0,-.1);tv.rotation.y=-Math.PI/2;box(0,.39,0,1.75,.76,.52,wood,tv);for(let i of [-1,1]){box(i*.43,.39,.275,.8,.58,.035,dark,tv);box(i*.43,.4,.31,.16,.025,.03,steel,tv)}box(0,.86,0,.5,.12,.31,black,tv);box(0,1.37,0,1.51,.87,.09,black,tv);box(0,1.37,.055,1.43,.79,.02,m('default',0x202a2c,{roughness:.26}),tv);box(.65,.962,.055,.021,.011,.012,m('default',0x923f32,{emissive:0x862c20,emissiveIntensity:.44}),tv);
 k.clock(2.87,2.50,-2.92,false);k.strangePicture(-1.0,2.03,-2.93,1.52,.8);k.window(1.24,1.92,-3.69,1.18,1.25);k.curtain(.77,1.92,-3.54,.29,1.52,0x807363);k.curtain(1.73,1.92,-3.54,.29,1.52,0x807363);box(1.35,.38,-3.36,1.22,.69,.62,wood);k.soft(1.35,.77,-3.36,1.22,.14,.61,m('fabric',0x85796a));k.outlet(4.18,.33,.88,-Math.PI/2);k.photo(2.75,.80,.47,-Math.PI/2);k.door(2.64,-2.93,.84);
 movable('Potted rubber plant',plant(1.64,0,-1.22,1.05),[.25,0,.55]);movable('Upholstered side chair',chair(1.6,.85,-.63),[-.32,0,.37],.55);
 // Personal effects by the television and front passage: a compact bookcase,
 // stereo, soft furnishings and scattered family photographs.
 const casework=k.sideboard(4.0,1.74,1.02,.86,.43); 
 for(let y of [1.22,1.69]){k.shelf(4.20,y,1.74,1.05);for(let i=0;i<6;i++){let z=1.39+i*.123;let g=group(3.985,y+.042,z);g.rotation.y=-Math.PI/2;let h=.18+(i%3)*.055;box(0,h/2,0,.098,h,.17,m('default',[0x6e5845,0x465c59,0x947b5a,0x594c4b][i%4]),g);box(0,h*.5,.093,.075,.026,.01,white,g)}}
 movable('Ceramic vase on sideboard',k.vase(3.92,.87,1.47,0x98a49a),[-.08,0,.32],.35);k.photo(4.0,.86,1.92,-Math.PI/2);
 const speaker=group(2.92,0,-.88);box(0,.33,0,.25,.66,.34,dark,speaker);for(let y of [.2,.45]){let sp=cyl(-.139,y,0,.10,.10,.035,black,speaker);sp.rotation.z=Math.PI/2} 
 movable('Knitted throw',(()=>{let g=group(1.37,.56,.85);g.rotation.y=-.63;k.soft(0,.02,0,.36,.10,.36,m('fabric',0x9d7765),g,.035);for(let i=0;i<4;i++)box(-.12+i*.075,.078,0,.024,.012,.34,m('fabric',0xb89a83),g);return g})(),[.15,0,-.10],.3);
 k.painting(4.17,2.18,1.00,.59,.53,0x908b72).g.rotation.y=-Math.PI/2;k.pendant(-.55,-.13,0xb49f7d);
 const floorLamp=group(-2.65,0,-1.12);cyl(0,.035,0,.22,.22,.07,dark,floorLamp);cyl(0,.78,0,.026,.026,1.5,steel,floorLamp);cyl(0,1.56,0,.14,.29,.33,m('fabric',0xc3ac88),floorLamp);
 extra('Second mug',mug(.03,.51,-.18,0x6a4340));extra('Unfamiliar brown suitcase',(()=>{let g=group(-1.8,0,.75);box(0,.23,0,.57,.45,.23,m('leather',0x674a3e),g);box(0,.5,0,.17,.045,.06,black,g);return g})());ctx.intruder(2.57,0,-2.2,-.55);
}
function kitchen(ctx){
 const k=kit(ctx,6.4,5.8,0x9a9380,0x9c9587,'plaster','tile','kitchen');const {m,box,group,cyl,ball,steel,black,wood,dark,white,movable,extra,table,chair}=k;
 k.camera(-2.73,2.35,.55,-.45);k.light(0,2.65,-.2,0xffe3bf,52);
 const cabinet=m('wood',0x99846b),counter=m('default',0x494c47,{roughness:.45}),tile=m('tile',0x9e9d8b,{repeat:[6,2]});
 box(-.4,1.44,-2.78,4.8,.83,.035,tile);for(let i=0;i<5;i++){let x=-2.25+i*.88;box(x,.47,-2.42,.86,.9,.88,cabinet);box(x,.49,-1.96,.79,.72,.05,m('wood',0xb2a087));box(x,.7,-1.92,.18,.038,.035,steel);if(i!==2){box(x,2.22,-2.65,.86,.83,.44,cabinet);box(x,2.22,-2.40,.79,.76,.05,m('wood',0xa99579));box(x+.24,2.02,-2.36,.03,.16,.035,steel)}}
 box(-.5,.96,-2.42,4.58,.12,.98,counter);
 box(-.54,1.03,-2.40,.82,.026,.62,steel);box(-.54,1.05,-2.40,.65,.025,.43,m('default',0x393f3d));cyl(-.54,1.22,-2.69,.024,.024,.38,steel);let faucet=cyl(-.54,1.4,-2.55,.022,.022,.27,steel);faucet.rotation.x=Math.PI/2;drip(ctx,k.S,-.54,1.38,-2.418,1.065);ctx.ambience('appliance');
 const fridge=group(3.80,0,-2.04);box(0,1.07,0,.68,2.14,.78,m('paintedMetal',0xb9b8ac),fridge);box(0,1.39,.418,.65,1.48,.06,m('paintedMetal',0xc7c7bb),fridge);box(0,.34,.418,.65,.62,.06,m('paintedMetal',0xb3b4a7),fridge);box(-.25,1.31,.47,.045,.48,.044,steel,fridge);box(-.25,.35,.47,.045,.29,.045,steel,fridge);for(let i=0;i<3;i++){let note=box(-.11+i*.08,1.62-i*.12,.456,.12,.16,.012,m('default',[0xc2b472,0xbdb9ad,0x8faaa2][i]),fridge);note.rotation.z=i*.13}
 const stove=group(1.9,0,-2.45);const ovenLed=box(.25,.86,.425,.032,.012,.012,m('default',0x924e36,{emissive:0x993d20,emissiveIntensity:.5}),stove);led(ctx,ovenLed);box(0,.48,0,.72,.94,.8,steel,stove);box(0,.92,0,.77,.059,.83,black,stove);for(let i of [-1,1])for(let j of [-1,1]){cyl(i*.17,.963,j*.18,.13,.13,.022,steel,stove);cyl(i*.17,.977,j*.18,.106,.106,.023,black,stove)}box(0,.44,.43,.59,.54,.045,black,stove);box(0,.72,.47,.55,.045,.045,steel,stove);for(let i=0;i<4;i++)cyl(-.23+i*.15,.84,.43,.044,.044,.05,black,stove).rotation.x=Math.PI/2;
 box(3.40,2.77,-1.72,.21,.61,1.72,wood);box(4.28,.08,-1.36,.52,.16,.67,wood);k.window(-.53,2.2,-2.82,.88,.83);k.clock(3.07,2.27,-.43).rotation.y=-Math.PI/2;k.door(3.02,1.3,.95).rotation.y=-Math.PI/2;k.outlet(3.08,1.25,1.97,-Math.PI/2);
 table(.1,.29,1.64,.94,.77);movable('Dining chair',chair(.1,1.04,Math.PI),[.41,0,.17],.65);chair(1.18,.3,-Math.PI/2);
 let plate=group(-.37,.82,.27);cyl(0,.018,0,.16,.145,.036,white,plate);cyl(0,.037,0,.116,.116,.015,m('default',0xc2c0ad),plate);movable('Dinner plate',plate,[.35,0,0]);movable('Tea mug',k.mug(.25,.82,.14,0x76918a),[-.15,0,.24]);let cereal=group(.61,.82,.18);box(0,.17,0,.18,.34,.095,m('default',0x9a7047),cereal);box(0,.19,.049,.14,.22,.012,m('default',0xd6b476),cereal);movable('Cereal carton',cereal);
 let kettle=group(-1.75,1.02,-2.35);ball(0,.13,0,.17,.18,.17,steel,kettle);cyl(0,.29,0,.09,.09,.03,black,kettle);let handle=new k.T.Mesh(new k.T.TorusGeometry(.14,.022,10,24),black);handle.position.set(0,.28,0);kettle.add(handle);movable('Electric kettle',kettle,[.3,0,.08]);
 let board=group(-1.5,1.03,-2.18);box(0,.02,0,.39,.035,.27,wood,board);movable('Chopping board',board,[.3,0,.12],.7);// Domestic storage, breakfast accessories and wall-mounted utensils.
 k.rug(-.65,2.22,1.16,.83,0x8c8170);
 k.sideboard(2.92,2.36,.83,.88,.39);movable('Fruit bowl',(()=>{let g=group(2.9,.88,2.36);cyl(0,.035,0,.17,.065,.065,m('default',0xb29c72),g);for(let i=0;i<4;i++)ball(Math.cos(i*1.6)*.075,.10,Math.sin(i*1.6)*.075,.058,.059,.058,m('default',i%2?0x94633f:0x879057),g);return g})(),[-.08,0,.13],.5);
 k.shelf(3.03,1.65,2.29,.78);k.vase(2.86,1.70,2.43,0x9a906f);k.photo(2.9,1.7,2.07,-Math.PI/2);
 k.pendant(.1,.29,0x9b9c88);
 let rail=box(1.1,1.60,-2.75,.75,.035,.035,steel);for(let i=0;i<4;i++){let x=.82+i*.18;box(x,1.46,-2.71,.027,.26,.025,steel);if(i%2===0)ball(x,1.31,-2.70,.065,.09,.025,steel);else box(x,1.31,-2.7,.09,.13,.024,steel)}
 for(let i=0;i<3;i++){cyl(-2.21+i*.15,1.14,-2.57,.068,.068,.20,m('default',[0xbbb199,0x9d8866,0x878e7e][i]));cyl(-2.21+i*.15,1.25,-2.57,.075,.075,.04,dark)}
 movable('Roll of kitchen paper',(()=>{let g=group(.83,1.02,-2.27);cyl(0,.03,0,.10,.10,.06,wood,g);cyl(0,.17,0,.085,.085,.25,white,g);cyl(0,.30,0,.027,.027,.012,dark,g);return g})(),[-.20,0,.06],.3);
 let calendar=group(3.07,1.97,.54);calendar.rotation.y=-Math.PI/2;box(0,0,0,.43,.57,.025,dark,calendar);box(0,-.015,.02,.405,.53,.014,white,calendar);box(0,.17,.035,.38,.16,.01,m('default',0x7a8e80),calendar);for(let i=0;i<6;i++)for(let j=0;j<5;j++)box((i-2.5)*.057,(j-2)*.049-.10,.039,.032,.017,.008,m('default',0x77766d),calendar);
 extra('Extra breakfast mug',k.mug(.47,.82,-.1,0xb1a78a));extra('Unopened food tin',cyl(-1.96,1.10,-2.2,.08,.08,.16,steel));ctx.intruder(2.18,0,.82,-.6);
}
function bedroom(ctx){
 const k=kit(ctx,6.0,5.6,0x888180,0x756c62,'wallpaper','carpet','bedroom');const {m,box,group,wood,dark,steel,black,white,cushion,ball,movable,extra}=k;k.camera(-2.59,2.37,.4,-.45);k.light(.8,2.68,.1,0xffe0c1,34);k.light(-1.71,1.91,-2.40,0xa5c4df,2.8,4);
 const bed=group(.18,0,-1.54);box(0,.27,0,2.09,.43,2.36,dark,bed);k.soft(0,.49,0,2.02,.2,2.32,m('fabric',0xb3b1a2),bed,.09);box(0,1.015,-1.2,2.15,1.3,.15,wood,bed);for(let i of [-1,1]){box(i*1.02,.9,-1.18,.11,1.11,.16,dark,bed);cushion(i*.51,.69,-.72,.84,.2,.49,m('fabric',0xcdc1af),bed)}
 let blanket=m('fabric',0x647579,{repeat:[2,3]});k.soft(0,.66,.38,2.06,.13,1.44,blanket,bed,.06);for(let i=0;i<5;i++)k.soft(-.83+i*.40,.72,.40,.38,.063,1.39,blanket,bed,.03);for(let x of [-1,1])k.soft(x*1.025,.47,.39,.115,.44,1.45,blanket,bed,.05);
 for(let x of [-1.51,1.88]){box(x,.37,-2.02,.68,.71,.59,wood);box(x,.47,-1.705,.61,.3,.04,dark);box(x,.47,-1.674,.17,.028,.03,steel)}
 movable('Bedside lamp',k.lamp(-1.51,.76,-2.02),[.23,0,.1]);k.light(-1.51,1.29,-2.02,0xffcc98,13);
 movable('Bedside paperback',k.book(1.84,.75,-1.91,0x856659));movable('Glass of water',(()=>{let g=group(1.64,.75,-1.79);k.cyl(0,.09,0,.061,.054,.18,k.glass,g);k.cyl(0,.06,0,.047,.047,.12,m('glass',0x6f9394,{transparent:true,opacity:.6}),g);return g})());
 k.clock(1.18,2.53,-2.67,false);k.strangePicture(.19,2.11,-2.67,1.22,.66);k.window(-1.73,1.91,-2.67,.91,1.18);k.curtain(-2.28,1.91,-2.49,.46,1.53,0x8b7a72);k.curtain(-1.17,1.91,-2.49,.34,1.53,0x8b7a72);k.door(2.38,-2.67,.92);
 const dresser=group(3.49,0,.86);dresser.rotation.y=-Math.PI/2;box(0,.51,0,1.65,1.01,.53,wood,dresser);for(let i=0;i<3;i++){box(0,.25+i*.29,.285,1.55,.25,.04,dark,dresser);for(let x of [-.43,.43])box(x,.25+i*.29,.327,.15,.024,.03,steel,dresser)}
 movable('Laundry basket',(()=>{let g=group(-1.38,0,.56);k.cyl(0,.31,0,.28,.23,.62,m('fabric',0x8c8170),g);for(let i=0;i<5;i++)k.cyl(0,.12+i*.11,0,.255+i*.006,.255+i*.006,.014,dark,g);ball(0,.63,0,.23,.075,.22,m('fabric',0xaaa598),g);return g})(),[.42,0,.31]);
 k.photo(3.49,1.02,1.12,-Math.PI/2);k.photo(3.49,1.02,.67,-Math.PI/2);k.outlet(2.91,.35,-.41,-Math.PI/2);movable('Bedroom chair',k.chair(1.17,1.13,-.7),[-.4,0,.3],.7);movable('Small houseplant',k.plant(1.2,0,-.03,.43),[.35,0,.35]);// A low storage chest at the foot of the bed, wall shelves, bedding and personal belongings.
 k.rug(-.15,1.48,1.51,.68,0x827464);
 const storage=k.sideboard(.54,.47,1.0,.37,.40,0); // fits just beyond bed foot rather than beside the anomaly locations
 storage.position.z=.54;
 // Foot of bed is at z=-.36; chest front at .62 remains visible with a clear passage.
 const folded=group(.32,.38,.54);for(let i=0;i<3;i++)k.soft(0,.045+i*.055,0,.36,.05,.33,m('fabric',[0x8e7769,0xa69a89,0x686d66][i]),folded,.02);movable('Folded laundry on chest',folded,[.32,0,.02],.44);
 k.pendant(.25,.12,0xb8aa96);box(2.96,2.58,1.53,.14,.20,2.50,wood);
 k.shelf(3.77,1.78,1.72,.83);for(let i=0;i<3;i++)k.book(3.58,1.82,1.51+i*.065,[0x6f5b4f,0x7b8175,0x97846d][i],.18,.043,.22);
 const mirror=group(3.77,1.77,.70);mirror.rotation.y=-Math.PI/2;box(0,0,0,.88,1.04,.06,dark,mirror);box(0,0,.038,.79,.96,.02,m('steel',0x849291,{metalness:.9,roughness:.21}),mirror);
 movable('Perfume bottle',(()=>{let g=group(3.43,1.02,.87);box(0,.065,0,.10,.13,.08,m('glass',0xa49982,{transparent:true,opacity:.82}),g);box(0,.149,0,.058,.04,.052,steel,g);return g})(),[.02,0,.18],.5);
 k.painting(2.91,2.12,-.25,.48,.57,0x776b60).g.rotation.y=-Math.PI/2;
 extra('Unfamiliar shoes',(()=>{let g=group(-.44,0,.14);for(let i of [-1,1])ball(i*.10,.065,0,.085,.065,.21,black,g);return g})());extra('Extra notebook',k.book(-1.28,.75,-1.98,0xa1423d));ctx.intruder(2.2,0,-1.25,-.3);
}
function basement(ctx){
 const k=kit(ctx,6.25,5.8,0x777b76,0x666763,'concrete','concrete','basement');const {m,box,group,cyl,ball,wood,dark,steel,black,white,movable,extra}=k;
 k.camera(-2.72,2.42,.4,-.55);k.light(-.4,2.7,.2,0xe2e5d9,43);
 let pipe=m('steel',0x8c8c81,{metalness:.6});for(let i=0;i<3;i++){let p=cyl(-1+i*.6,2.86,0,.065,.065,5.5,pipe);p.rotation.x=Math.PI/2}
 const shelf=group(-1.64,0,-2.35);for(let i of [-1,1])for(let j of [-1,1])box(i*.68,1.16,j*.27,.055,2.32,.055,steel,shelf);for(let y of [.22,.88,1.54,2.15])box(0,y,0,1.48,.055,.61,wood,shelf);
 function carton(x,y,z,c=0x927859){let g=group(x,y,z);box(0,.18,0,.44,.36,.39,m('default',c),g);box(0,.366,0,.065,.012,.39,m('default',0xb2a68a),g);box(.13,.2,.202,.13,.075,.012,white,g);return g}
 movable('Labelled archive carton',carton(-1.65,.91,-2.29),[.38,0,.05]);carton(-1.22,.91,-2.3);carton(-2.1,.25,-2.29);carton(-2.08,1.57,-2.31,0x756e61);for(let i=0;i<3;i++)cyl(-1.68+i*.22,1.69,-2.28,.08,.08,.22,m('steel',0x747b74));
 let washer=group(.22,0,-2.92);ctx.ambience('appliance');box(0,.52,0,.79,1.04,.77,m('paintedMetal',0xc0c0ae),washer);let ring=cyl(0,.49,.40,.29,.29,.07,steel,washer);ring.rotation.x=Math.PI/2;let pane=cyl(0,.49,.451,.23,.23,.025,m('glass',0x33464d,{transparent:true,opacity:.8}),washer);pane.rotation.x=Math.PI/2;box(0,.9,.4,.61,.14,.045,m('default',0xa2a496),washer);cyl(.19,.9,.442,.055,.055,.04,black,washer).rotation.x=Math.PI/2;const status=box(-.19,.9,.43,.076,.028,.01,m('default',0x607b52,{emissive:0x77a85a,emissiveIntensity:.4}),washer);led(ctx,status);
 movable('Detergent bottle',(()=>{let g=group(.12,1.04,-2.93);box(0,.17,0,.18,.34,.13,m('paintedMetal',0x728b82),g);cyl(0,.36,0,.048,.048,.05,white,g);box(0,.17,.071,.13,.13,.012,white,g);return g})());
 k.table(2.22,-.49,1.28,.65,.9);let tool=group(2.17,.94,-.53);box(0,0,0,.28,.035,.048,steel,tool);cyl(-.14,0,0,.047,.047,.14,black,tool).rotation.z=Math.PI/2;movable('Workbench screwdriver',tool,[.15,0,.1],1.6);movable('Toolbox',(()=>{let g=group(2.4,.94,-.58);box(0,.15,0,.41,.28,.27,m('paintedMetal',0x7b4741),g);box(0,.295,0,.44,.045,.29,black,g);box(0,.34,0,.14,.05,.04,steel,g);return g})(),[-.28,0,.1],.4);
 movable('Paint tin',(()=>{let g=group(.85,0,.5);cyl(0,.19,0,.18,.18,.38,steel,g);cyl(0,.386,0,.19,.19,.026,black,g);box(0,.18,.18,.18,.13,.009,m('default',0x8b7166),g);return g})(),[.3,0,.4]);movable('Utility stool',k.chair(.9,1.06,.3),[-.3,0,.2],.4);
 k.door(2.06,-2.78,.97);k.clock(.72,2.06,-3.54);fanGrille(ctx,k.S,.88,2.64,-3.53,.145);let breaker=group(3.97,1.52,1.03);breaker.rotation.y=-Math.PI/2;box(0,0,0,.56,.78,.1,m('paintedMetal',0x535b5a),breaker);box(0,0,.062,.39,.59,.032,steel,breaker);for(let i=0;i<6;i++)box(.01,(i-2.5)*.083,.086,.21,.03,.027,black,breaker);
 // Working cellar: pegboard tools and electrical conduit, disused storage and washing supplies.
 box(3.11,2.71,.70,.24,.45,3.28,m('concrete',0x5b5f5b));box(3.1,1.37,2.31,.28,2.74,.29,m('concrete',0x696b66));box(.65,2.71,-2.93,1.65,.43,.24,m('concrete',0x666863));k.rug(-.12,1.69,1.05,.66,0x615d53);
 let peg=group(4.01,1.63,-.46);peg.rotation.y=-Math.PI/2;box(0,0,0,1.13,.72,.035,m('wood',0x747064),peg);
 for(let i=0;i<9;i++)for(let j=0;j<5;j++)box((i-4)*.118,(j-2)*.118,.024,.013,.013,.01,black,peg);
 for(let i=0;i<3;i++){let x=-.33+i*.30;box(x,.04,.06,.039,.37,.028,steel,peg);box(x,-.11,.073,.063,.11,.042,m('darkRubber',i%2?0x8e6857:0x4d5350),peg);ball(x,.24,.062,.045,.053,.022,steel,peg)}
 k.shelf(4.01,1.92,1.70,.95);for(let i=0;i<3;i++){let z=1.38+i*.25;cyl(3.87,2.06,z,.085,.085,.22,m('paintedMetal',[0x7d8275,0x8b796a,0x697b79][i]));cyl(3.87,2.18,z,.087,.087,.02,steel)}
 const crate=group(3.69,0,2.03);for(let yy of [.18,.52]){box(0,yy,0,.59,.34,.48,m('wood',0x86755a),crate);for(let i of [-1,1])box(i*.265,yy,-.245,.075,.35,.026,dark,crate);box(0,yy,.25,.20,.09,.018,dark,crate)}
 movable('Coiled extension cable',(()=>{let g=group(3.65,.72,2.03);for(let i=0;i<4;i++){let q=new k.T.Mesh(new k.T.TorusGeometry(.13-i*.024,.014,8,24),m('darkRubber',0x292c2b));q.rotation.x=Math.PI/2;q.position.y=.018;g.add(q)}box(.07,.022,.18,.07,.035,.046,m('paintedMetal',0x917350),g);return g})(),[-.12,0,.1],.9);
 let conduit=cyl(4.02,1.98,1.03,.032,.032,1.0,pipe);box(4.02,2.49,1.03,.055,.05,.075,steel);
 movable('Laundry powder carton',(()=>{let g=group(.46,1.04,-2.93);box(0,.19,0,.19,.38,.12,m('default',0xb1a07d),g);box(0,.23,.065,.145,.19,.01,m('default',0x697f79),g);return g})(),[-.16,0,.08],.33);
 extra('Unexpected archive carton',carton(-.45,0,.45,0x7a6861));extra('Abandoned bucket',(()=>{let g=group(-.7,0,-.95);cyl(0,.18,0,.18,.15,.36,m('paintedMetal',0x85856a),g);cyl(0,.368,0,.16,.16,.016,black,g);return g})());ctx.intruder(1.9,0,-1.75,-.45);
}
function entrance(ctx){
 const k=kit(ctx,3.9,7.4,0x918878,0x665441,'plaster','wood','entrance');
 const {T,box,group,cyl,ball,m,wood,dark,white,steel,black,trim,movable,extra}=k;
 k.camera(-1.50,3.15,.12,-1.0);ctx.camera.fov=72;ctx.camera.updateProjectionMatrix();
 k.light(-.15,2.72,1.3,0xffd4b1,39);k.light(-.6,2.61,-2.2,0xffd5a9,34);
 k.pendant(-.1,1.30,0xb9a78b);k.pendant(-.5,-2.0,0xc3b496);
 // Front vestibule with brass letter plate and mail slot.
 const front=k.door(-.56,-3.59,1.04);box(.52,1.12,.057,.39,.07,.022,m('steel',0xa38b58),front.children.find(o=>o.isGroup));k.window(-1.55,1.77,-3.55,.43,1.02);
 k.clock(.69,2.67,-3.54,false);k.rug(-.6,-2.78,1.20,.82,0x7d6c55);k.rug(-.63,.79,1.17,2.58,0x6f5147);
 // Solid stair stringer, treads and detailed balusters; open landing recessed into the hall footprint.
 const stair=group(2.17,0,-.90);
 const n=10,rise=.235,run=.31;
 for(let i=0;i<n;i++){
   const y=(i+1)*rise,z=-i*run;
   box(0,y/2,z,.96,y,run+.025,m('wood',0x795e46),stair);
   box(0,y+.025,z,1.06,.055,run+.065,dark,stair);
   if(i%2===0)box(-.50,y+.51,z,.055,.98,.055,trim,stair);
 }
 const rail=box(-.50,2.05,-1.38,.075,.075,3.82,wood,stair);rail.rotation.x=.65;
 for(let z of [0,-2.79])box(-.5,(z===0?0:2.115)+.54,z,.12,1.07,.12,dark,stair);
 box(2.18,2.43,-3.89,1.04,.16,.55,dark);
 // Under-stair storage, stair wall frame and skirting.
 const stairSide=group(1.67,0,-2.18);box(0,.48,0,.055,.88,.62,wood,stairSide);box(-.039,.50,.19,.028,.07,.07,steel,stairSide);
 // Console and things left when returning home.
 k.sideboard(-1.55,-.65,1.35,.85,.60,Math.PI/2);
 const mail=group(-1.44,.86,-.95);
 for(let i=0;i<4;i++){let p=box(0,.012+i*.014,0,.24,.012,.17,m('default',[0xc0b5a3,0xa99b86,0xb8b3a6,0xa4a897][i]),mail);p.rotation.y=i*.12;box(.055,.025+i*.014,-.043,.045,.003,.025,m('default',0x827a62),mail)}
 movable('Stack of unopened mail',mail,[.06,0,.28],.64);
 movable('Hallway telephone',(()=>{let g=group(-1.46,.86,-.42);box(0,.052,0,.24,.10,.20,m('paintedMetal',0x625e51),g);for(let i=0;i<3;i++)for(let j=0;j<3;j++)box((i-1)*.047,.11,(j-1)*.042,.032,.009,.032,black,g);k.soft(.01,.13,-.077,.28,.075,.067,black,g,.03);return g})(),[.03,0,.22],.49);
 const keys=group(-1.39,.86,-.11);cyl(0,.025,0,.115,.076,.045,m('default',0x83796a),keys);const keyring=new T.Mesh(new T.TorusGeometry(.034,.008,8,20),steel);keyring.rotation.x=Math.PI/2;keyring.position.y=.06;keys.add(keyring);for(let i=0;i<2;i++){box(.035+i*.022,.065,.013,.078,.011,.022,steel,keys).rotation.y=i*.9;}movable('Key dish',keys,[-.06,0,-.12],.7);
 const framed=k.photo(-1.56,.86,-1.10,Math.PI/2); // shift only the photograph, not the console
 movable('Family photograph on console',framed,[.04,0,.23],.45);
 const mirror=group(-1.85,1.62,-.65);mirror.rotation.y=Math.PI/2;box(0,0,0,.90,1.03,.055,dark,mirror);box(0,0,.036,.81,.94,.02,m('steel',0x717b7c,{metalness:.86,roughness:.24}),mirror);
 const bench=group(1.51,0,1.62);box(0,.31,0,.55,.54,1.08,wood,bench);k.soft(0,.61,0,.60,.12,1.10,m('fabric',0x93836d),bench);for(let i of [-1,1])box(0,.34,i*.29,.57,.37,.45,dark,bench);
 const bag=group(1.43,.68,1.55);k.soft(0,.16,0,.36,.32,.22,m('leather',0x674739),bag,.045);let h=new T.Mesh(new T.TorusGeometry(.11,.015,10,20),dark);h.position.set(0,.36,0);bag.add(h);movable('Leather handbag',bag,[-.17,0,.14],.55);
 const shoes=group(.82,0,-2.45);for(let i of [-1,1]){k.soft(i*.105,.08,0,.17,.14,.34,m('leather',0x493a30),shoes,.045);box(i*.105,.025,0,.177,.036,.35,black,shoes);for(let j=0;j<3;j++)box(i*.105,.145,-.05+j*.038,.07,.011,.014,trim,shoes)}movable('Pair of hallway shoes',shoes,[-.24,0,.24],.68);
 const umbrella=group(1.48,0,-.21);cyl(0,.26,0,.16,.139,.52,m('paintedMetal',0x767768),umbrella);cyl(0,.528,0,.137,.137,.02,black,umbrella);for(let i=0;i<3;i++){let x=(i-1)*.09;cyl(x,.65,0,.023,.035,1.06,m('fabric',[0x515a59,0x795443,0x454645][i]),umbrella);let hook=new T.Mesh(new T.TorusGeometry(.061,.014,10,20,Math.PI),black);hook.position.set(x+.035,1.19,0);umbrella.add(hook)}movable('Umbrella stand',umbrella,[-.14,0,.14],.35);
 // Hall coat rack with believable garment silhouettes.
 let railBack=group(1.88,1.72,1.7);railBack.rotation.y=-Math.PI/2;box(0,0,0,1.02,.15,.055,wood,railBack);
 for(let i=0;i<4;i++){box((i-1.5)*.23,.015,.065,.045,.045,.10,steel,railBack);ball((i-1.5)*.23,.015,.12,.04,.04,.04,steel,railBack)}
 const jacket=group(1.70,1.48,1.99);jacket.rotation.y=-Math.PI/2;
 k.soft(0,-.29,0,.40,.66,.13,m('fabric',0x5f6b60),jacket,.045);for(let a of [-1,1])k.soft(a*.23,-.28,0,.15,.57,.12,m('fabric',0x5f6b60),jacket,.035).rotation.z=a*.18;box(0,-.26,.075,.025,.55,.013,black,jacket);for(let i=0;i<3;i++)ball(0,-.14-i*.13,.085,.014,.014,.014,wood,jacket);movable('Hanging coat',jacket,[0,0,-.22],.42);
 const bootMat=k.rug(1.03,1.63,.52,.87,0x5b5d55);
 k.painting(1.86,2.19,-.40,.54,.67,0x857d6a).g.rotation.y=-Math.PI/2;
 k.strangePicture(1.85,1.89,.63,.56,.67).rotation.y=-Math.PI/2;
 k.outlet(-1.83,.35,.98,Math.PI/2);k.outlet(1.84,.35,.58,-Math.PI/2);
 extra('Extra set of boots',(()=>{let g=group(.91,0,1.01);for(let i of [-1,1]){k.soft(i*.09,.08,0,.16,.15,.29,black,g,.035);box(i*.09,.21,-.065,.15,.23,.14,dark,g)}return g})());
 extra('Parcel waiting at front door',(()=>{let g=group(-.12,0,-2.45);box(0,.21,0,.43,.42,.36,m('default',0xb4a082),g);box(0,.424,0,.07,.012,.36,m('default',0xd0bd9e),g);box(0,.25,.185,.18,.11,.008,white,g);return g})());
 ctx.intruder(-.62,0,-1.89,.2);
}
function conservatory(ctx){
 const k=kit(ctx,6.3,5.7,0x899083,0x8b8375,'plaster','tile','conservatory');
 const {T,box,group,cyl,ball,m,wood,dark,white,steel,black,trim,movable,extra}=k;
 k.camera(-2.73,2.40,.34,-.55);ctx.camera.fov=72;ctx.camera.updateProjectionMatrix();
 k.light(-.35,2.59,.67,0xffdfa9,25);k.light(.22,2.46,-1.75,0xffd4ac,18);
 // Moonlit garden: lawn, rough boundary fencing, timber trellis and small garden trees beyond glass.
 box(0,-.12,-5.4,11,.20,7,m('carpet',0x3f5140,{repeat:[5,5]}));
 box(5.38,-.09,0,4.5,.20,10,m('carpet',0x41503d,{repeat:[5,5]}));
 for(let i=0;i<24;i++){let x=-5.5+i*.47;box(x,.86,-6.85,.44,1.72,.07,m('wood',0x575e4e));if(i%4===0)box(x,.91,-6.78,.11,1.82,.12,dark)}
 for(let i=0;i<17;i++){let z=-6.8+i*.53;box(6.6,.85,z,.07,1.70,.49,m('wood',0x575e4e))}
 function tree(x,z,h){let g=group(x,0,z);cyl(0,h*.5,0,.10,.17,h,dark,g);for(let i=0;i<9;i++){let a=i*2.4;const crown=ball(Math.cos(a)*h*.26,h*.63+(i%3)*.19,Math.sin(a)*h*.23,h*.35,h*.37,h*.34,m('default',i%2?0x283e30:0x364c37),g);sway(ctx,crown,.055,.45,i*.7)}}
 ctx.ambience('rain');tree(-4.1,-5.85,2.8);tree(2.7,-5.65,2.5);tree(5.7,-3.1,2.7);
 for(let i=0;i<10;i++){let x=-4.9+i*1.10;for(let j=0;j<3;j++)ball(x+j*.22,.37+(j%2)*.09,-6.2,.48,.47,.43,m('default',j%2?0x40533c:0x354830))}
 const gardenLight=new T.PointLight(0x9ebbd5,19,12,2);gardenLight.position.set(1.5,3.8,-5.0);k.S.add(gardenLight);
 // Glass door with intentionally moving pane, separate from fixed mullions.
 const patio=group(0,0,-3.30);box(-.70,1.18,0,.08,2.36,.10,trim,patio);box(.70,1.18,0,.08,2.36,.10,trim,patio);box(0,2.36,0,1.46,.09,.10,trim,patio);
 const pivot=group(-.66,0,.105,patio);for(let x of [0,.66])box(x,1.16,0,.065,2.31,.055,trim,pivot);for(let y of [.04,1.12,2.27])box(.33,y,0,.70,.07,.06,trim,pivot);
 let pane=box(.33,1.17,0,.59,2.13,.016,m('glass',0x88a5a1,{transparent:true,opacity:.20,roughness:.11}),pivot);pane.castShadow=false;pane.userData.noShadow=true;const glassRain=group(.33,1.17,0,pivot);rainfall(ctx,glassRain,.59,2.13,.026);box(.59,1.02,.06,.035,.15,.05,steel,pivot);
 ctx.custom('DOOR','Glazed patio door',()=>pivot.rotation.y=-.85,()=>pivot.rotation.y=0);
 // Wicker chairs with open uprights and padded seats around round bistro table.
 const wicker=m('wood',0x8e7555,{roughness:.85}),cush=m('fabric',0xa19b88);
 function wickerChair(x,z,yaw){let g=group(x,0,z);g.rotation.y=yaw;
   for(let i of [-1,1])for(let j of [-1,1])cyl(i*.24,.23,j*.22,.031,.039,.46,wicker,g);
   cyl(0,.49,0,.34,.32,.11,wicker,g);k.soft(0,.59,0,.52,.11,.48,cush,g,.045);
   for(let i=0;i<7;i++){let xx=(i-3)*.087;box(xx,.82,-.275,.025,.58,.035,wicker,g)}
   for(let i of [-1,1]){box(i*.29,.82,-.27,.054,.68,.07,wicker,g);box(i*.29,.78,-.035,.055,.06,.48,wicker,g);box(i*.29,.67,.19,.045,.21,.046,wicker,g)}
   box(0,1.12,-.27,.65,.065,.07,wicker,g);return g;
 }
 movable('Wicker armchair',wickerChair(-1.18,-.67,.65),[.26,0,.25],.58);wickerChair(.92,-.70,-.74);
 const round=group(-.10,-.0,-.10);cyl(0,.77,0,.68,.68,.10,wood,round);cyl(0,.40,0,.075,.095,.72,steel,round);cyl(0,.045,0,.34,.34,.09,steel,round);
 movable('Cup and saucer',(()=>{let g=group(-.32,.82,-.04);cyl(0,.014,0,.12,.10,.028,white,g);cyl(0,.08,0,.07,.056,.11,m('default',0x6c8583),g);let h=new T.Mesh(new T.TorusGeometry(.037,.011,10,18),m('default',0x6c8583));h.position.set(.075,.08,0);g.add(h);return g})(),[.23,0,.14],.65);
 movable('Gardening handbook',k.book(.16,.82,-.24,0x66794f,.22,.045,.31),[-.2,0,.19],.75);
 const planter=group(-1.92,0,-1.64);cyl(0,.27,0,.29,.22,.54,m('default',0x9e7958),planter);cyl(0,.55,0,.27,.27,.035,dark,planter);
 for(let i=0;i<7;i++){let a=i*2.4;let leaf=ball(Math.cos(a)*.24,.84+(i%3)*.26,Math.sin(a)*.23,.12,.30,.065,m('default',i%2?0x526e48:0x42613f),planter);leaf.rotation.z=Math.sin(a)*.75;leaf.rotation.y=a;sway(ctx,leaf,.035,.75,i*.8);}
 movable('Large potted fern',planter,[.21,0,.25],.45);
 // Low utility shelving and a distinct selection of gardening supplies.
 k.sideboard(2.64,1.05,1.2,.84,.43);
 const watering=group(2.52,.85,.76);cyl(0,.15,0,.16,.17,.3,m('paintedMetal',0x768e7d),watering);
 let spout=cyl(-.17,.20,0,.025,.042,.29,m('paintedMetal',0x768e7d),watering);spout.rotation.z=-1.04;
 let handle=new T.Mesh(new T.TorusGeometry(.15,.022,10,30),m('paintedMetal',0x768e7d));handle.position.set(.07,.29,0);watering.add(handle);movable('Green watering can',watering,[-.05,0,.26],.64);
 const terracotta=group(2.56,.85,1.30);for(let i=0;i<3;i++){cyl(0,.062+i*.058,0,.105,.074,.12,m('default',0xa46a4b),terracotta);cyl(0,.126+i*.058,0,.108,.108,.021,m('default',0x83513e),terracotta)}movable('Stacked terracotta pots',terracotta,[-.07,0,-.20],.44);
 movable('Seed packet tray',(()=>{let g=group(2.42,.85,1.04);box(0,.025,0,.27,.05,.20,wood,g);for(let i=0;i<3;i++){let pkt=box((i-1)*.075,.065,0,.066,.021,.14,m('default',[0x6e8564,0xa18353,0x779a81][i]),g);pkt.rotation.y=i*.10;}return g})(),[-.12,0,.11],.45);
 const basket=group(-1.78,0,1.0);cyl(0,.21,0,.25,.20,.40,wicker,basket);for(let i=0;i<6;i++)cyl(0,.06+i*.065,0,.207+i*.006,.207+i*.006,.014,dark,basket);const loop=new T.Mesh(new T.TorusGeometry(.19,.022,10,30,Math.PI),wicker);loop.position.y=.42;basket.add(loop);movable('Woven garden basket',basket,[.34,0,.29],.35);
 k.plant(2.32,0,-1.62,.91);k.plant(-2.41,0,.92,.57);k.plant(1.37,0,1.80,.58);
 k.rug(-.12,1.45,1.24,.74,0x797866);k.pendant(-.12,-.12,0xab9b77);for(let z of [-1.75,-.62,.60,1.82])box(0,2.91,z,6.13,.075,.08,trim);box(0,2.90,-.10,.105,.12,5.55,trim);
 const shade=group(2.85,1.81,-.70);shade.rotation.y=-Math.PI/2;box(0,.57,0,.95,.08,.11,trim,shade);
 const slat=group(0,.03,0,shade);for(let i=0;i<7;i++)box(0,-.47+i*.15,.02,.88,.075,.09,m('fabric',0xaca387),slat);
 ctx.custom('OBJECT CHANGE','Window blind dropped',()=>slat.position.y=-.24,()=>slat.position.y=.03);
 extra('Extra gardening mug',k.mug(.36,.82,.15,0x95786a));
 extra('Unfamiliar potted succulent',(()=>{let g=group(.91,0,1.54);cyl(0,.13,0,.14,.11,.26,m('default',0x99734e),g);for(let i=0;i<6;i++){let a=i*1.04;ball(Math.cos(a)*.06,.30,Math.sin(a)*.06,.063,.115,.05,m('default',0x617653),g)}return g})());
 ctx.intruder(.58,0,-2.12,-.2);
}
export const map={id:'residence',title:'Ashwood Residence',subtitle:'CASE FILE 001 // VACANT PROPERTY',description:'An ordinary suburban house, unoccupied since the night of a disturbance. Six fixed cameras record its rooms, entrance and conservatory. Watch what the family left behind.',difficulty:'STANDARD',cameras:[{name:'Living Room',zone:'CAM 01 // GROUND FLOOR',build:living},{name:'Kitchen',zone:'CAM 02 // GROUND FLOOR',build:kitchen},{name:'Bedroom',zone:'CAM 03 // FIRST FLOOR',build:bedroom},{name:'Basement',zone:'CAM 04 // LOWER LEVEL',build:basement},{name:'Entrance Hall',zone:'CAM 05 // VESTIBULE',build:entrance},{name:'Rear Conservatory',zone:'CAM 06 // GARDEN WING',build:conservatory}]};
