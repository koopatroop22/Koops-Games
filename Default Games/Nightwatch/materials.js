import * as THREE from './vendor/three.module.min.js';
const names=['wood','plaster','wallpaper','tile','concrete','steel','fabric','leather','carpet','paintedMetal','darkRubber','brick','vinyl','ceiling','asphalt','dust'];
const settings={
 wood:{roughness:.64,metalness:.03,bump:.012},plaster:{roughness:.92,bump:.013},wallpaper:{roughness:.89,bump:.006},
 tile:{roughness:.58,bump:.017},concrete:{roughness:.91,bump:.018},steel:{roughness:.48,metalness:.65,bump:.003},
 fabric:{roughness:1,bump:.01},leather:{roughness:.75,bump:.007},carpet:{roughness:.98,bump:.016},
 paintedMetal:{roughness:.68,metalness:.22,bump:.008},darkRubber:{roughness:.9,bump:.009},brick:{roughness:.95,bump:.019},
 vinyl:{roughness:.66,bump:.004},ceiling:{roughness:.96,bump:.006},asphalt:{roughness:1,bump:.012},dust:{roughness:1,bump:.009},
 glass:{roughness:.12,metalness:.05,transparent:true,opacity:.55},default:{roughness:.62,metalness:.02}
};
const base=new Map(), variants=new Map(), surfaceData=new Map();export const sharedTextures=new WeakSet();
let ready;
export function loadMaterials(){
 if(ready)return ready;
 const loader=new THREE.TextureLoader();
 ready=Promise.all(names.map(async name=>{
  try{
   const tex=await loader.loadAsync(new URL('./assets/'+name+'.webp',import.meta.url).href);
   tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=8;
   sharedTextures.add(tex);base.set(name,tex);surfaceData.set(name,deriveSurface(tex.image,name));
  }catch(e){console.warn('Surface fallback',name,e);}
 }));
 return ready;
}
// Derive tiled relief and variable roughness from the original photographic
// material samples. All data maps are linear; color is the only sRGB texture.
function deriveSurface(image,name){
 const size=256,c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,size,size);
 const src=g.getImageData(0,0,size,size).data,luma=new Float32Array(size*size);
 for(let i=0;i<luma.length;i++)luma[i]=(.2126*src[i*4]+.7152*src[i*4+1]+.0722*src[i*4+2])/255;
 const n=g.createImageData(size,size),r=g.createImageData(size,size),rough=settings[name]?.roughness??.75;
 const strength=['brick','concrete','tile','carpet','wood','fabric','asphalt'].includes(name)?3.1:1.7;
 function at(x,y){return luma[((y+size)%size)*size+(x+size)%size];}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,j=i*4,dx=(at(x+1,y)-at(x-1,y))*strength,dy=(at(x,y+1)-at(x,y-1))*strength,len=Math.hypot(dx,dy,1);
  n.data[j]=127.5-127.5*dx/len;n.data[j+1]=127.5+127.5*dy/len;n.data[j+2]=127.5+127.5/len;n.data[j+3]=255;
  const v=Math.round(255*Math.max(.14,Math.min(1,.86+(luma[i]-.5)*.26)));r.data[j]=r.data[j+1]=r.data[j+2]=v;r.data[j+3]=255;
 }
 function texture(data){const canvas=document.createElement('canvas');canvas.width=canvas.height=size;canvas.getContext('2d').putImageData(data,0,0);const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;sharedTextures.add(t);return t;}
 return {normal:texture(n),rough:texture(r)};
}
function detailMap(name,kind,repeat){
 const tex=surfaceData.get(name)?.[kind];if(!tex)return null;
 const x=Number(repeat?.[0])||1,y=Number(repeat?.[1])||1,key=name+'|'+kind+'|'+x+'|'+y;
 let v=variants.get(key);if(!v){v=tex.clone();v.repeat.set(x,y);v.needsUpdate=true;variants.set(key,v);sharedTextures.add(v);}return v;
}
function getMap(name,repeat){
 const tex=base.get(name);if(!tex)return null;
 const x=Number(repeat?.[0])||1,y=Number(repeat?.[1])||1;
 const key=name+'|'+x+'|'+y;let variant=variants.get(key);
 if(!variant){variant=tex.clone();variant.repeat.set(x,y);variant.needsUpdate=true;variants.set(key,variant);sharedTextures.add(variant);}
 return variant;
}
export function material(name='default',options={}){
 const {repeat,...p}=options;const s=settings[name]||settings.default;
 const map=getMap(name,repeat);
 const config={color:p.color??0xffffff,roughness:s.roughness??.75,metalness:s.metalness??0,
  ...(s.transparent?{transparent:true,opacity:s.opacity,depthWrite:false}:{}),...p};
 if(map){config.map=map;if(s.bump){config.normalMap=detailMap(name,'normal',repeat);const relief=['plaster','wallpaper','ceiling','paintedMetal'].includes(name)?.28:['wood','steel','vinyl'].includes(name)?.43:.62;config.normalScale=new THREE.Vector2(relief,relief);config.roughnessMap=detailMap(name,'rough',repeat);}}
 const mat=new THREE.MeshStandardMaterial(config);
 // Keep physically realistic albedo variation without excessively dark
 // double-tinting already photographic textures in CCTV exposure.
 if(map&&p.color!==undefined){mat.color.lerp(new THREE.Color(0xffffff),name==='wood'||name==='leather'||name==='carpet'? .19:.10);}
 return mat;
}
