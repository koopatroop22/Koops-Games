/* Koops Games: Living Canvases — actual shadow-box dioramas in a three-sided museum hall. */
(function(){
  const palettes={
    monopoly:['#334a3c','#b88b57'], 'tower-defence':['#263d3d','#95a76a'], battleships:['#132e47','#6591a0'],
    chess:['#413629','#b39a73'], connect4:['#3c2931','#b05f5d'],'noughts-crosses':['#3b6766','#b6ae89'],
    ludo:['#3f335a','#837bb5'], minesweeper:['#263239','#b28660'], snooker:['#173e34','#50856b'],
    poker:['#4a3823','#d7ab68'],'shadow-protocol':['#132a3b','#497789'],nightwatch:['#172d2b','#698b78']
  };
  function layout(THREE,games){
    const groups={
      left:['monopoly','tower-defence','battleships','chess'],
      back:['shadow-protocol','nightwatch','snooker','poker'],
      right:['connect4','noughts-crosses','ludo','minesweeper']
    };
    const placements=[];
    groups.back.forEach((id,i)=>placements.push({id,x:-12.15+i*8.1,z:-14.9,nx:0,nz:1,yaw:0,width:6.8,side:'back',number:i+5}));
    for(const sign of [-1,1]){
      const side=sign<0?'left':'right',dx=sign*5.4,dz=27.4,L=Math.hypot(dx,dz);
      const nx=-sign*dz/L,nz=Math.abs(dx)/L;
      groups[side].forEach((id,i)=>{
        const q=(3.8+i*7.2)/L;
        placements.push({id,x:sign*16.6+dx*q,z:-14.9+dz*q,nx,nz,yaw:Math.atan2(nx,nz),width:6.1,side,number:sign<0?i+1:i+9});
      });
    }
    for(const g of games){
      const e=placements.find(p=>p.id===g.id);g.exhibit=e;
      g.position={x:e.x,z:e.z};
      g.camOffset={x:e.x+e.nx*10.7,y:6.15,z:e.z+e.nz*10.7};
    }
    return placements;
  }

  function build(THREE,scene,games){
    const room=new THREE.Group();scene.add(room);
    const matte=new THREE.MeshStandardMaterial({color:'#263a3b',roughness:.93});
    const wall=new THREE.MeshStandardMaterial({color:'#b4aa94',roughness:.92});
    const stone=new THREE.MeshStandardMaterial({color:'#c4b79d',roughness:.77});
    const baseboard=new THREE.MeshStandardMaterial({color:'#526460',roughness:.62,metalness:.12});
    const agedGold=new THREE.MeshStandardMaterial({color:'#c39b58',roughness:.37,metalness:.56});
    const brightGold=new THREE.MeshStandardMaterial({color:'#e0c08b',roughness:.27,metalness:.63});
    const bronze=new THREE.MeshStandardMaterial({color:'#594c34',roughness:.57,metalness:.31});
    const black=new THREE.MeshStandardMaterial({color:'#172420',roughness:.91});
    const glow=new THREE.MeshStandardMaterial({color:'#fff1c6',emissive:'#efbc6c',emissiveIntensity:.9,roughness:.38});
    function mesh(geo,mat,x=0,y=0,z=0,parent=room){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
    const box=(w,h,d,x,y,z,mat,parent=room)=>mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);
    function group(x,y,z,yaw=0,parent=room){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=yaw;parent.add(g);return g;}
    function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t;}
    function panel(w,h,x,y,z,tex,parent,lit=false){
      const m=lit?new THREE.MeshStandardMaterial({map:tex,roughness:.85,emissive:'#ead8b3',emissiveIntensity:.10}):new THREE.MeshBasicMaterial({map:tex});
      const o=mesh(new THREE.PlaneGeometry(w,h),m,x,y,z,parent);o.castShadow=false;return o;
    }
    const tile=texture(768,768,(a,w,h)=>{
      a.fillStyle='#c1b69e';a.fillRect(0,0,w,h);
      for(let y=0;y<3;y++)for(let x=0;x<3;x++){
        const s=256,xx=x*s,yy=y*s,light=167+((x*23+y*13)%24);
        a.fillStyle='rgb('+light+','+(light-9)+','+(light-24)+')';a.fillRect(xx+1,yy+1,s-2,s-2);
        for(let i=0;i<32;i++){let n=(Math.sin(i*14.31+x*5+y*11)+1)*.5;let px=xx+n*s,py=yy+(Math.cos(i*13.2)+1)*s*.5;
          a.strokeStyle=i%4?'rgba(105,93,72,.06)':'rgba(231,219,190,.16)';a.lineWidth=i%4?1:2;a.beginPath();a.moveTo(px,py);a.bezierCurveTo(px+25,py+10,px-18,py+43,px+Math.sin(i)*23,py+56);a.stroke();}
      }
      a.strokeStyle='#7b7363';a.lineWidth=2;for(let i=0;i<=3;i++){a.beginPath();a.moveTo(i*256,0);a.lineTo(i*256,768);a.stroke();a.beginPath();a.moveTo(0,i*256);a.lineTo(768,i*256);a.stroke();}
    });tile.wrapS=tile.wrapT=THREE.RepeatWrapping;tile.repeat.set(9,6);
    const floorMat=new THREE.MeshStandardMaterial({map:tile,color:'#d3c7ab',roughness:.53,metalness:.05});
    const floor=box(60,.48,42,0,-.24,-3,floorMat);floor.castShadow=false;
    box(60,.17,.18,0,.035,17.85,agedGold);
    box(60,.13,.16,0,.02,-23.85,bronze);
    const runner=box(8.0,.025,30,0,.014,1.1,new THREE.MeshStandardMaterial({color:'#314d48',roughness:.98}));
    for(let x of [-3.88,3.88])box(.065,.023,29.7,x,.028,1.1,brightGold);
    // Floor inlay guides visitors down the central aisle and marks the sculpture area.
    const seal=texture(512,512,(a,w,h)=>{a.fillStyle='#213b38';a.fillRect(0,0,w,h);a.strokeStyle='#d6ba82';a.lineWidth=7;a.beginPath();a.arc(256,256,229,0,Math.PI*2);a.stroke();a.lineWidth=2;a.beginPath();a.arc(256,256,213,0,Math.PI*2);a.stroke();a.textAlign='center';a.fillStyle='#e2c48e';a.font='bold 140px Georgia';a.fillText('K',256,267);a.font='bold 29px Georgia';a.fillText('LIVING CANVASES',256,327);a.font='18px Arial';a.fillText('KOOPS GAMES / EXHIBITION',256,364);});
    const medallion=mesh(new THREE.CircleGeometry(2.9,64),new THREE.MeshBasicMaterial({map:seal}),0,.042,12.4);medallion.rotation.x=-Math.PI/2;medallion.castShadow=false;
    const wallRuns=[
      {x:0,z:-14.9,nx:0,nz:1,yaw:0,length:34.3,caption:'THE FEATURED COLLECTION'},
      ...[-1,1].map(sign=>{const dx=sign*5.4,dz=27.4,L=Math.hypot(dx,dz),nx=-sign*dz/L,nz=Math.abs(dx)/L;return {x:sign*19.3,z:-1.2,nx,nz,yaw:Math.atan2(nx,nz),length:L,caption:sign<0?'STRATEGY & TACTICS':'BOARD & PUZZLE'};})
    ];
    function museumTitle(text,sub){
      return texture(1024,160,(a,w,h)=>{a.fillStyle='#243a37';a.fillRect(0,0,w,h);a.strokeStyle='#c5a36c';a.lineWidth=4;a.strokeRect(8,8,w-16,h-16);a.textAlign='center';a.fillStyle='#f3e2c3';a.font='bold 47px Georgia';a.fillText(text,w/2,71,w-28);a.fillStyle='#c2d3c6';a.font='20px Arial';a.fillText(sub,w/2,120,w-36);});
    }
    for(const run of wallRuns){
      const g=group(run.x,0,run.z,run.yaw);
      // The interior wall is behind the recessed shadow boxes; nothing blocks the portal openings.
      box(run.length+.4,9.0,.28,0,4.5,-4.36,wall,g);
      box(run.length+.5,.55,.55,0,.27,-4.11,baseboard,g);
      box(run.length+.6,.20,.74,0,8.8,-4.1,agedGold,g);
      box(run.length+.2,.10,.62,0,8.48,-4.08,brightGold,g);
      // Pilasters between art pieces, architectural soffit and museum label.
      const interval=run.length/4;
      for(let i=0;i<=4;i++){
        const x=-run.length/2+i*interval;
        box(.32,8.3,.30,x,4.18,-4.04,stone,g);
        box(.53,.30,.46,x,.27,-3.96,baseboard,g);
        box(.51,.27,.42,x,8.37,-3.95,agedGold,g);
      }
      const canopy=box(run.length+.4,.27,4.55,0,8.43,-2.15,matte,g);
      canopy.castShadow=false;
      box(run.length+.4,.08,.12,0,8.27,.15,glow,g).castShadow=false;
      box(11.35,1.12,.24,0,7.66,-.17,bronze,g);panel(11.15,.99,0,7.66,-.038,museumTitle(run.caption,'LIVING CANVASES   /   KOOPS GAMES'),g);
    }

    // Tall museum clerestory: an airy architectural band above the exhibits,
    // left open at the top so the entire room can still be orbited.
    const windowMat=new THREE.MeshStandardMaterial({color:'#587b80',roughness:.28,metalness:.18,emissive:'#719b9c',emissiveIntensity:.19});
    const windowFrame=new THREE.MeshStandardMaterial({color:'#364e4c',roughness:.48,metalness:.22});
    for(const run of wallRuns){
      const g=group(run.x,0,run.z,run.yaw);
      box(run.length+.4,2.4,.25,0,10.15,-4.35,wall,g);
      box(run.length+.5,.18,.62,0,9.0,-4.1,agedGold,g);box(run.length+.5,.21,.64,0,11.31,-4.08,brightGold,g);
      const count=8;
      for(let i=0;i<count;i++){
        const x=-run.length/2+(i+.5)*run.length/count;
        box(run.length/count-.35,1.86,.12,x,10.12,-4.18,windowFrame,g);
        box(run.length/count-.55,1.64,.055,x,10.12,-4.08,windowMat,g);
        box(.055,1.66,.075,x,10.12,-4.02,brightGold,g);
        box(run.length/count-.54,.045,.075,x,10.12,-4.02,brightGold,g);
      }
    }
    const benchMat=new THREE.MeshStandardMaterial({color:'#365c54',roughness:.92});
    function bench(x,z,yaw){
      const g=group(x,0,z,yaw);
      box(3.55,.34,1.08,0,.68,0,benchMat,g);box(3.55,.055,1.08,0,.48,0,agedGold,g);
      for(let i of [-1,1])for(let j of [-1,1])box(.075,.45,.075,i*1.55,.23,j*.4,bronze,g);
    }
    bench(-8.2,-3.1,Math.PI/2);bench(8.2,-3.1,Math.PI/2);bench(0,-7.8,0);
    // Sculptural plinths, ornamental plants and low stanchions lend real scale.
    const potMat=new THREE.MeshStandardMaterial({color:'#58665b',roughness:.66});
    const leafMat=new THREE.MeshStandardMaterial({color:'#376649',roughness:.86,side:THREE.DoubleSide});
    function plant(x,z){
      const g=group(x,0,z);mesh(new THREE.CylinderGeometry(.62,.46,.82,24),potMat,0,.41,0,g);
      mesh(new THREE.CylinderGeometry(.57,.57,.05,24),black,0,.82,0,g);
      for(let i=0;i<11;i++){
        const a=i*2.4, h=1.1+(i%4)*.2;
        const p=group(Math.sin(a)*.19,.85,Math.cos(a)*.19,a,g);
        const pts=[],inds=[];
        for(let j=0;j<=9;j++){let t=j/9,wide=Math.sin(t*Math.PI)*.20;for(let k=-1;k<=1;k++){pts.push(k*wide,Math.sin(t*1.78)*h,t*t*h*.55-Math.abs(k)*wide*.26);}}
        for(let j=0;j<9;j++)for(let k=0;k<2;k++){let n=j*3+k;inds.push(n,n+3,n+1,n+1,n+3,n+4);}
        const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setIndex(inds);geo.computeVertexNormals();mesh(geo,leafMat,0,0,0,p);
      }
    }
    plant(-12.5,5.7);plant(12.5,5.7);plant(-17.5,15.4);plant(17.5,15.4);
    const helperLights=[];
    for(let x of [-14,0,14]){const l=new THREE.PointLight('#ffda9e',.47,23,1.6);l.position.set(x,8.1,-9.7);scene.add(l);helperLights.push(l);}
    for(let x of [-19,19]){const l=new THREE.PointLight('#d3e4d9',.38,22,1.6);l.position.set(x,8.1,3);scene.add(l);helperLights.push(l);}

    function background(game){
      const [base,shade]=palettes[game.id]||['#233d37','#75ad98'];
      return texture(1024,768,(a,w,h)=>{
        const g=a.createRadialGradient(w*.50,h*.48,60,w*.50,h*.48,w*.75);g.addColorStop(0,shade);g.addColorStop(1,base);a.fillStyle=g;a.fillRect(0,0,w,h);
        a.strokeStyle=game.accentHex;a.globalAlpha=.38;a.lineWidth=3;
        if(game.category==='board'){
          for(let x=32;x<w;x+=64){a.beginPath();a.moveTo(x,0);a.lineTo(x,h);a.stroke();}
          for(let y=32;y<h;y+=64){a.beginPath();a.moveTo(0,y);a.lineTo(w,y);a.stroke();}
          for(let i=0;i<7;i++){a.beginPath();a.rect(120+i*77,130+i*7,112,112);a.stroke();}
        }else if(game.category==='strategy'){
          for(let i=0;i<13;i++){a.beginPath();for(let x=0;x<=w;x+=32){const y=140+i*38+Math.sin(x/91+i*.4)*20;if(x===0)a.moveTo(x,y);else a.lineTo(x,y);}a.stroke();}
          for(let i=0;i<6;i++){a.beginPath();a.arc(w*.5,h*.52,85+i*56,0,Math.PI*2);a.stroke();}
        }else if(game.category==='action'){
          for(let i=0;i<7;i++){a.strokeRect(55+i*62,70+i*42,w-110-i*124,h-140-i*84);}
          a.beginPath();a.moveTo(0,h);a.lineTo(w*.5,h*.42);a.lineTo(w,h);a.stroke();
        }else{
          for(let i=0;i<8;i++){a.beginPath();a.arc(w*.5,h*.65,70+i*45,0,Math.PI*2);a.stroke();}
        }
        a.globalAlpha=1;a.fillStyle='rgba(12,20,20,.22)';a.fillRect(0,0,w,h*.17);
        a.fillStyle='#ebdfc2';a.font='600 31px Arial';a.textAlign='center';a.fillText(game.categoryLabel.toUpperCase(),w/2,77,w-80);
        a.fillStyle=game.accentHex;a.fillRect(w*.35,99,w*.30,3);
      });
    }
    function labelTexture(game){
      return texture(1024,210,(a,w,h)=>{
        a.fillStyle='#e9deca';a.fillRect(0,0,w,h);a.fillStyle='#283d38';a.fillRect(0,0,210,h);a.textAlign='center';a.fillStyle='#dab57d';a.font='bold 68px Georgia';a.fillText(String(game.exhibit.number).padStart(2,'0'),105,103);a.font='22px Arial';a.fillText('EXHIBIT',105,154);
        a.textAlign='left';a.fillStyle='#283732';a.font='bold 43px Georgia';a.fillText(game.title,245,93,w-272);a.font='24px Arial';a.fillStyle='#65675c';a.fillText(game.categoryLabel+'  /  SELECT TO EXPLORE',245,145,w-270);
      });
    }
    // Only visible model meshes contribute to the fit, not hidden pedestal parts.
    function visibleBounds(root){
      const b=new THREE.Box3().makeEmpty(),v=new THREE.Box3();
      root.updateMatrixWorld(true);
      root.traverseVisible(o=>{if(o.isMesh&&o.geometry){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();v.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);b.union(v);}});
      return b;
    }
    function addExhibit(game,built){
      const e=game.exhibit,W=e.width,H=5.2,D=3.9,B=1.38;
      const g=group(e.x,0,e.z,e.yaw);
      // Shadow box: open aperture, real depth, side reveals and actual wood-and-brass moulding.
      const back=box(W,H,.12,0,B+H/2,-D,matte,g);
      panel(W-.34,H-.36,0,B+H/2,-D+.08,background(game),g,true);
      for(const sign of [-1,1])box(.17,H,D,sign*(W/2-.08),B+H/2,-D/2,black,g);
      box(W,.17,D,0,B+.08,-D/2,bronze,g);
      box(W,.17,D,0,B+H-.08,-D/2,black,g);
      box(W-.40,.06,D-.25,0,B+.18,-D/2,stone,g);
      // Fine, layered gilding with contrasting dark bevel and an inner linen-like matte.
      const frame=(pad,wide,thick,z,mat)=>{
        const w=W+pad,h=H+pad;
        for(const sign of [-1,1]){
          box(w+wide*2,wide,thick,0,B+H/2+sign*(h/2+wide/2),z,mat,g);
          box(wide,h,thick,sign*(w/2+wide/2),B+H/2,z,mat,g);
        }
      };
      frame(.4,.27,.25,.03,bronze);frame(.18,.14,.29,.08,agedGold);frame(-.04,.07,.32,.14,brightGold);
      frame(-.22,.11,.14,.04,stone);
      // Independent selection accent traces the frame without washing out the miniature.
      const ringShape=new THREE.Shape();
      const w=W+.37,h=H+.37;
      ringShape.moveTo(-w/2,-h/2);ringShape.lineTo(w/2,-h/2);ringShape.lineTo(w/2,h/2);ringShape.lineTo(-w/2,h/2);ringShape.closePath();
      const hole=new THREE.Path();hole.moveTo(-w/2+.08,-h/2+.08);hole.lineTo(-w/2+.08,h/2-.08);hole.lineTo(w/2-.08,h/2-.08);hole.lineTo(w/2-.08,-h/2+.08);hole.closePath();ringShape.holes.push(hole);
      const ring=new THREE.Mesh(new THREE.ShapeGeometry(ringShape),new THREE.MeshBasicMaterial({color:game.accentHex,transparent:true,opacity:.25,side:THREE.DoubleSide,depthWrite:false}));
      ring.position.set(0,B+H/2,.31);g.add(ring);
      const labelBase=box(W-.64,.83,.10,0,B-.93,.055,bronze,g);
      panel(W-.72,.76,0,B-.93,.112,labelTexture(game),g);
      // Recessed gallery track lamp above each painting.
      box(.60,.15,.52,0,B+H+.63,-.32,agedGold,g);
      const lamp=mesh(new THREE.CylinderGeometry(.16,.21,.55,18),bronze,0,B+H+.37,-.12,g);lamp.rotation.x=.58;
      const lens=mesh(new THREE.CircleGeometry(.155,24),glow,0,B+H+.12,.03,g);lens.rotation.x=-1.0;lens.castShadow=false;

      // Fit the actual original model. Hide its standalone table pedestal and ground ring;
      // the original animated game geometry stays live and is seated in the frame.
      if(built.root._pedestalParts)built.root._pedestalParts.forEach(o=>o.visible=false);
      if(built.ringMesh)built.ringMesh.visible=false;
      const tilted=new THREE.Group();tilted.add(built.root);
      const tilt=game.id==='connect4'?.12:game.id==='nightwatch'?.22:game.id==='snooker'?.54:.51;
      tilted.rotation.set(tilt,game.id==='snooker'?Math.PI/2:0,0);
      const bounds=visibleBounds(tilted),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
      const scale=Math.min((W-.50)/Math.max(size.x,1e-3),(D-.38)/Math.max(size.z,1e-3),(H-.52)/Math.max(size.y,1e-3),1.32);
      const carrier=group(0,B+H*.46,-D*.46,0,g);carrier.scale.setScalar(scale);
      // A relief is mounted at the artwork's center, facing the visitor and
      // tilted enough that all of the original game board can be seen.
      tilted.position.set(-center.x,-center.y,-center.z);carrier.add(tilted);
      built.root.position.set(0,0,0);
      const hitBox=new THREE.Mesh(new THREE.BoxGeometry(W+.72,H+.88,.32),new THREE.MeshBasicMaterial({visible:false}));
      hitBox.position.set(0,B+H/2-.18,.22);g.add(hitBox);
      hitBox.userData.gameId=game.id;
      return {ringMesh:ring,hitBox,carrier,frame:g,scale};
    }

    function setTheme(dark){
      wall.color.set(dark?'#a7a08f':'#e1d7c2');floorMat.color.set(dark?'#cfbda0':'#f2e4cc');
      baseboard.color.set(dark?'#526460':'#748980');matte.color.set(dark?'#263a3b':'#455c58');
      helperLights.forEach(l=>l.intensity=dark?.48:.18);
    }
    setTheme(true);
    return {addExhibit,setTheme,room,helperLights};
  }
  window.KoopsExhibition={layout,build};
})();
