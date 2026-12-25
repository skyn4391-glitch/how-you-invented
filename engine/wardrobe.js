import * as THREE from 'three';
const V = (x,y,z) => new THREE.Vector3(x,y,z);
const tau = 2*Math.PI;

// Sample only the torso and upper legs in the neutral pose. An arm in the
// same horizontal slice must never become part of the skirt circumference.
function measure(P) {
  P.root.updateMatrixWorld(true);
  const inverse = P.root.matrixWorld.clone().invert();
  const bone = name => P.wp(name).applyMatrix4(inverse);
  const hip = bone('upperleg01.L').y, shoulder = bone('upperarm01.L').y;
  const waist = THREE.MathUtils.clamp(bone('spine03').y,hip+0.10,hip+0.21);
  const skin = P.meshes.find(m => m.isSkinnedMesh && m.name === 'body');
  if (!skin) throw Error(`${P.name}: missing body mesh`);
  const geo = skin.geometry = skin.geometry.clone();
  const coords = [], samples = [], v = V(), h = P.height;
  const {position,skinIndex,skinWeight} = geo.attributes;
  for (let i=0; i<position.count; i++) {
    skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld).applyMatrix4(inverse);
    let limb = 0;
    for (let j=0;j<4;j++) {
      const name = skin.skeleton.bones[skinIndex.getComponent(i,j)]?.name || '';
      if (/arm|wrist|finger|hand/i.test(name)) limb += skinWeight.getComponent(i,j);
    }
    coords.push(v.x/h,(v.y-waist)/(shoulder-waist),v.z/h,limb);
    if (limb < .12 && Math.abs(v.x)<.135*h && Math.abs(v.z)<.12*h && v.y>hip-.11 && v.y<waist+.04) samples.push(v.clone());
  }
  geo.setAttribute('tailor',new THREE.Float32BufferAttribute(coords,4));
  return {skin,waist,hip,shoulder,samples,eye:bone('eye.L'),lip:P.point('lips').applyMatrix4(inverse)};
}

function mark(parent,y,z,color) {
  const c=document.createElement('canvas'); c.width=512; c.height=128;
  const ctx=c.getContext('2d'); ctx.fillStyle=color; ctx.font='bold 92px sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('LorrieEX',256,64);
  const map=new THREE.CanvasTexture(c); map.colorSpace=THREE.SRGBColorSpace;
  const label=new THREE.Mesh(new THREE.PlaneGeometry(.112,.028),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  label.position.set(0,y,z); parent.add(label);
}

export function skirt(P,o={},fit=measure(P)) {
  const {waist,hip,samples}=fit, h=P.height;
  const top=waist+.012, hem=Math.min(hip-.105,top-(o.len??.36));
  const folds=o.pleats??12, N=Math.max(64,folds*4), rows=18;
  const pos=[],idx=[],group=new THREE.Group(); group.name='skirt';
  let width=.104*h, depth=.078*h;
  for (const v of samples) {width=Math.max(width,Math.abs(v.x)+.012); depth=Math.max(depth,Math.abs(v.z)+.012);}
  const flare=Math.min(1.46,1+(o.flare-1 || .5)*.52);
  let front=0;
  for(let j=0;j<=rows;j++) {
    const t=j/rows, y=THREE.MathUtils.lerp(top,hem,t);
    const u=THREE.MathUtils.smoothstep(top-y,0,top-hip+.015);
    const f=THREE.MathUtils.smoothstep(hip-y,0,hip-hem);
    let rx=width*(.79+.21*u)*(1+(flare-1)*f), rz=depth*(.8+.2*u)*(1+(flare-1)*f);
    let expand=1;
    for(const v of samples) if(Math.abs(v.y-y)<.024) expand=Math.max(expand,Math.hypot(v.x/rx,v.z/rz)+.05);
    rx*=expand; rz*=expand;
    for(let i=0;i<N;i++) {
      const a=tau*i/N, r=1+.026*t*(1-Math.cos(a*folds));
      pos.push(Math.sin(a)*rx*r,y,Math.cos(a)*rz*r);
      if(!j || (j>rows*.7 && Math.abs(a-Math.PI)<(o.slit??.105))) continue;
      const b=j*N+i, c=j*N+(i+1)%N;
      idx.push(b-N,b,c,c,c-N,b-N);
    }
    if(j===rows-2) front=rz;
  }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setIndex(idx); geo.computeVertexNormals();
  const panel=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:o.color,side:THREE.DoubleSide,roughness:.57}));
  panel.castShadow=panel.receiveShadow=true; group.add(panel);
  if(o.mark!==false) mark(group,hem+(top-hem)*2/rows,front+.009,o.markColor||'#ffe5b2');
  P.root.add(group); P.b('spine03').attach(group); return group;
}

// Model a closed toe and a low block heel inside the standing foot's floor budget.
export function heels(P,o={}) {
  const pair=[], mat=new THREE.MeshStandardMaterial({color:o.color,roughness:.29,metalness:.13});
  const gold=new THREE.MeshStandardMaterial({color:'#edbd68',metalness:.56,roughness:.3});
  for(const side of ['L','R']) {
    const shoe=new THREE.Group(); shoe.name='pump-'+side;
    const ankle=P.root.worldToLocal(P.wp('foot.'+side)), toe=P.root.worldToLocal(P.wp('toe3-1.'+side));
    const len=Math.hypot(toe.x-ankle.x,toe.z-ankle.z)+.118;
    shoe.position.set(ankle.x,0,ankle.z); shoe.rotation.y=Math.atan2(toe.x-ankle.x,toe.z-ankle.z);
    function piece(geo,material,x,y,z){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;shoe.add(m);return m;}
    const ball=(x,y,z,rx,ry,rz)=>piece(new THREE.SphereGeometry(1,28,14),mat,x,y,z).scale.set(rx,ry,rz);
    ball(0,.014,len/2-.052,.052,.013,len/2);
    ball(0,.035,len*.75-.052,.056,.033,len*.27);
    ball(0,.049,-.012,.047,.04,.052);
    piece(new THREE.CylinderGeometry(.032,.021,.027,18),mat,0,.014,-.021);
    piece(new THREE.BoxGeometry(.034,.006,.012),gold,0,.067,len*.64-.052);
    P.root.add(shoe); P.b('foot.'+side).attach(shoe); pair.push(shoe);
  }
  return pair;
}

export function dressTo(P,spec={}) {
  if(spec.undress!==false) for(const m of P.meshes) if(/suit/.test(m.name)||(spec.heels&&/shoes/.test(m.name))) m.visible=false;
  const fit=measure(P), bottom=spec.skirt||spec.dress, top=spec.top||spec.dress;
  if(!top||!bottom) return [];
  fittedBodice(P,top,!!spec.top,bottom,fit);
  const lengths={lorrie:.35,rider:.45,court:.39,sana:.33,linh:.48};
  const made=[skirt(P,{len:lengths[P.name],...bottom},fit)];
  if(spec.heels) made.push(...heels(P,spec.heels));
  return made;
}

function fittedBodice(P,spec,cropped,bottom,{skin,eye,lip,hip,waist,shoulder}) {
  const span=shoulder-waist,h=P.height;
  const cut={lorrie:0,rider:1,court:2,sana:3,linh:4}[P.name]??0;
  const mat=skin.material=skin.material.clone();
  mat.customProgramCacheKey=()=> 'stage-satin-2';
  mat.onBeforeCompile=shader=>{
    const values={fabric:new THREE.Color(spec.color),trim:new THREE.Color(bottom.color),styleCut:cut,lowerEdge:cropped ? .23 : -.12,
      rose:new THREE.Color(['#e75a81','#c13a41','#e5859d','#f27754','#bd4d79'][cut]),
      landmarks:new THREE.Vector4(Math.abs(eye.x)/h,(eye.y-waist)/span,(hip-waist)/span,span/h),lipY:(lip.y-waist)/span};
    for(const [key,value] of Object.entries(values)) shader.uniforms[key]={value};
    shader.vertexShader='attribute vec4 tailor; varying vec4 fit;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfit=tailor;');
    shader.fragmentShader='varying vec4 fit; uniform vec3 fabric,trim,rose; uniform vec4 landmarks; uniform float styleCut,lowerEdge,lipY;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float sx=abs(fit.x);
      float hipY=(fit.y-landmarks.z)*landmarks.w;
      if(fit.w<.4 && fit.y<.05 && hipY>-.078 && sx<.14) diffuseColor.rgb=trim;
      vec2 cheek=vec2(sx-landmarks.x,(fit.y-landmarks.y)*landmarks.w);
      if(fit.z>.012){
        float blush=length((cheek-vec2(.006,-.014))/vec2(.014,.009));
        diffuseColor.rgb=mix(diffuseColor.rgb,rose,.32*(1.-smoothstep(.05,1.,blush)));
        float gleam=length((cheek-vec2(.002,.005))/vec2(.011,.004));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.64,.43),.36*(1.-smoothstep(.1,1.,gleam)));
        float lips=length(vec2(sx/.013,(fit.y-lipY)*landmarks.w/.0048));
        diffuseColor.rgb=mix(diffuseColor.rgb,rose*.58,.67*(1.-smoothstep(.52,1.,lips)));
      }
      float u=clamp(sx/.046,0.,1.);
      float edge=.52+.32*u;
      if(styleCut==1.) edge=.57+.24*u*u;
      if(styleCut==2.) edge=.55+.24*sin(2.4*u);
      if(styleCut==3.) edge=.54+.29*sqrt(u);
      if(styleCut==4.) edge=.56+.30*u+fit.x*1.2;
      edge=mix(.69,edge,smoothstep(0.,.025,fit.z));
      bool strap=styleCut!=2. && abs(sx-(styleCut==3.?.04:.055))<.006;
      if(fit.w<.45 && fit.y>lowerEdge && (fit.y<edge || (strap && fit.y<1.16))){
        float piping=min(abs(edge-fit.y),fit.y-lowerEdge);
        diffuseColor.rgb=mix(fabric,vec3(.92,.65,.29),!strap && piping<.012?.82:0.);
      }`);
  };
}
