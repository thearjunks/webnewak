import * as THREE from "three";
import {RoomEnvironment} from "three/examples/jsm/environments/RoomEnvironment.js";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/*
 stc AI: the real-time 3D character, built to the "stc AI Kuwaiti Mascot" production sheets
 (action poses, visor expression matrix, walk cycles).
 Rounded purple helmet with a dark screen in a thick coral frame, white ghutra over the top and down the back with a
 black igal, purple ear cups with coral rims, segmented purple body (stc logo on the chest, coral trims, dark waist),
 coral bands at shoulders, elbows, wrists and knees, 4-finger hands, purple boots with coral soles.
 Built from primitives (no model file to download).

 mountStcAI(host, live, {width, height, frame, still})
   frame: "body" (full figure), "head" (head and shoulders), "stage" (full screen; the character walks in)
   live.current = {mood, expression, gesture:{name,at}, wave, spin, level, stage:{phase,at,targetFrac,onArrive,onGone}}
   mood: idle | listening | thinking | speaking
   expression (visor matrix): happy | wink | welcome | rescue | speaking | idea | confused | sorry | think | goodbye
     (+ listening). Captions from the sheet show when the face carries a message.
   gesture (action poses): greet (wave hello) | present (welcome) | point | listen | celebrate | think | shrug | nod | bye
 Brand: stc purple #4f008c, stc coral #ff375e, white; cyan glow on the visor only.
*/
const PURPLE=0x4f008c,JOINT=0x24003f,CORAL=0xff375e,WHITE=0xffffff,NAVY=0x0d131e,IGAL=0x1a1a1a,CYAN="#00f0ff";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function canvasTex(w,h,draw){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");draw?.(g);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return {c,g,t};}
function roundedShape(w,h,r){const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}

/* ---------- the visor face (production sheet: visor expression matrix) ---------- */
export const CAPTIONS={happy:"stc AI",wink:"Hello!",welcome:"Hi there!",rescue:"Still there?",speaking:"Let me help!",idea:"Great!",confused:"Oh no...",sorry:"Sorry...",think:"Thinking...",goodbye:"Goodbye!"};
const FW=512,FH=380;
function drawFace(g,{expr,caption,blink,lx,ly,t,lvl}){
 g.clearRect(0,0,FW,FH);
 // glossy navy screen
 const bg=g.createLinearGradient(0,0,0,FH);bg.addColorStop(0,"#16202e");bg.addColorStop(.55,"#0d131e");bg.addColorStop(1,"#070b12");g.fillStyle=bg;g.fillRect(0,0,FW,FH);
 const cap=caption?CAPTIONS[expr]:"";
 const ox=lx*20,oy=ly*10-(cap?22:0),ey=150+oy,ex=[176+ox,336+ox];
 g.save();g.strokeStyle=g.fillStyle=CYAN;g.lineCap=g.lineJoin="round";g.lineWidth=17;g.shadowColor=CYAN;g.shadowBlur=24;
 const line=(a,b,c,d)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();};
 const arcEye=(x,y=ey)=>{if(blink>.55){line(x-30,y+6,x+30,y+6);return;}g.beginPath();g.arc(x,y+24,36,Math.PI*1.17,Math.PI*1.83);g.stroke();};
 const ovalEye=(x,y=ey,s=1)=>{g.beginPath();g.ellipse(x,y,17*s,Math.max(3,26*s*(1-blink)),0,0,Math.PI*2);g.fill();};
 const smile=(w=30,y=196)=>{g.lineWidth=13;g.beginPath();g.arc(256+ox,y+oy,w,Math.PI*.18,Math.PI*.82);g.stroke();};
 const brow=(x,tilt)=>{g.lineWidth=10;line(x-26,ey-50+tilt,x+26,ey-50-tilt);};
 const blush=()=>{g.save();g.shadowBlur=0;g.fillStyle="rgba(255,55,94,.8)";g.beginPath();g.ellipse(100+ox,206+oy,24,12,0,0,Math.PI*2);g.ellipse(412+ox,206+oy,24,12,0,0,Math.PI*2);g.fill();g.restore();};
 const text=(s,x,y,size)=>{g.font=`800 ${size}px Arial, sans-serif`;g.textAlign="center";g.textBaseline="middle";g.fillText(s,x,y);};
 switch(expr){
  case "wink":g.lineWidth=16;
   g.beginPath();g.moveTo(ex[0]-26,ey-24);g.lineTo(ex[0]+18,ey);g.lineTo(ex[0]-26,ey+24);g.stroke();
   g.beginPath();g.moveTo(ex[1]+26,ey-24);g.lineTo(ex[1]-18,ey);g.lineTo(ex[1]+26,ey+24);g.stroke();
   g.lineWidth=13;line(226+ox,ey+42,286+ox,ey+42);break;
  case "welcome":arcEye(ex[0]);arcEye(ex[1]);g.lineWidth=13;g.beginPath();g.moveTo(222+ox,188+oy);g.lineTo(290+ox,188+oy);g.arc(256+ox,188+oy,34,0,Math.PI);g.closePath();g.stroke();blush();break;
  case "rescue":for(const x of ex){g.lineWidth=11;g.beginPath();g.arc(x,ey+4,38,0,Math.PI*2);g.stroke();g.beginPath();g.arc(x+8+lx*8,ey+10,15,0,Math.PI*2);g.fill();}
   g.lineWidth=10;g.beginPath();g.arc(ex[0],ey-36,40,Math.PI*1.25,Math.PI*1.7);g.stroke();g.beginPath();g.arc(ex[1],ey-36,40,Math.PI*1.3,Math.PI*1.75);g.stroke();break;
  case "speaking":case "listening":{g.lineWidth=12;const n=15,live=expr==="listening"?.5:1;for(let i=0;i<n;i++){const c=(i-(n-1)/2)/((n-1)/2),a=(1-Math.abs(c)*.6)*(26+92*clamp(lvl,0,1)*live*(.55+.45*Math.abs(Math.sin(t*9+i*1.7))))+10*Math.abs(Math.sin(t*4+i));const x=256+c*168;line(x,ey+12-a/2,x,ey+12+a/2);}break;}
  case "idea":{const x=256+ox,y=ey-6;g.lineWidth=10;g.beginPath();g.arc(x,y,40,Math.PI*.78,Math.PI*2.22);g.lineTo(x+18,y+62);g.lineTo(x-18,y+62);g.closePath();g.stroke();line(x-16,y+76,x+16,y+76);
   for(let i=0;i<5;i++){const a=Math.PI*(1.05+i*.225),r1=56,r2=74;line(x+Math.cos(a)*r1,y+Math.sin(a)*r1,x+Math.cos(a)*r2,y+Math.sin(a)*r2);}break;}
  case "confused":text("?",256+ox,ey+2,150);break;
  case "sorry":g.lineWidth=15;for(const [x,s] of [[ex[0],1],[ex[1],-1]]){g.beginPath();g.arc(x,ey-12,30,Math.PI*.2,Math.PI*.8);g.stroke();brow(x,s*-10);}
   g.lineWidth=12;g.beginPath();g.arc(256+ox,238+oy,24,Math.PI*1.2,Math.PI*1.8);g.stroke();break;
  case "think":for(let i=0;i<3;i++){const b=Math.max(0,Math.sin(t*6-i*.9))*14;g.beginPath();g.arc(196+i*60+ox,ey+10-b,17,0,Math.PI*2);g.fill();}break;
  case "goodbye":arcEye(ex[0]);arcEye(ex[1]);brow(ex[0],-12);brow(ex[1],12);blush();break;
  default: // happy: oval LED eyes, small smile, coral blush (master reference); the matrix "stc AI" face uses arcs
   if(cap){arcEye(ex[0]);arcEye(ex[1]);}else{ovalEye(ex[0]-4,ey+6,1.15);ovalEye(ex[1]+4,ey+6,1.15);}smile(24,206);blush();
 }
 if(cap){g.shadowBlur=16;g.font="700 50px Arial, sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(cap,256,FH-74);}
 g.restore();
 // LED pixel grid + a soft reflection across the top
 g.fillStyle="rgba(5,8,14,.55)";for(let y=0;y<FH;y+=6)g.fillRect(0,y,FW,1.5);for(let x=0;x<FW;x+=6)g.fillRect(x,0,1.5,FH);
 const sh=g.createLinearGradient(0,0,FW*.6,FH*.5);sh.addColorStop(0,"rgba(255,255,255,.10)");sh.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=sh;g.fillRect(0,0,FW,FH*.5);
}

export function mountStcAI(host,live,{width,height,frame="body",still=false}){
 const stage=frame==="stage";
 let w=width,h=height;
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:stage?"high-performance":"low-power",preserveDrawingBuffer:still});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setSize(w,h);
 // neutral tone mapping keeps the brand purple and coral true to their hex values
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.05;
 if(!still)host.appendChild(renderer.domElement);
 const scene=new THREE.Scene();
 const pmrem=new THREE.PMREMGenerator(renderer),envRT=pmrem.fromScene(new RoomEnvironment(),.04);scene.environment=envRT.texture;pmrem.dispose();
 const camera=new THREE.PerspectiveCamera(24,w/h,.1,80);
 scene.add(new THREE.HemisphereLight(0xffffff,0x2a0050,.7));
 const key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(-3,6,6);scene.add(key);
 const fill=new THREE.DirectionalLight(0xffeef3,.55);fill.position.set(4,2,4);scene.add(fill);
 const rimC=new THREE.PointLight(CORAL,16,14);rimC.position.set(3,3.6,-2.4);scene.add(rimC);
 const rimP=new THREE.PointLight(0x9a5cff,12,14);rimP.position.set(-3,1.8,-2);scene.add(rimP);

 /* materials */
 const shell=new THREE.MeshPhysicalMaterial({color:PURPLE,roughness:.28,metalness:.05,clearcoat:1,clearcoatRoughness:.1,envMapIntensity:.8});
 const joint=new THREE.MeshPhysicalMaterial({color:JOINT,roughness:.45,clearcoat:.5});
 const coral=new THREE.MeshBasicMaterial({color:CORAL,toneMapped:false}); // exact stc coral, glowing
 const white=new THREE.MeshPhysicalMaterial({color:WHITE,roughness:.35,clearcoat:.5});
 const weave=canvasTex(128,128,g=>{g.fillStyle="#f6f6f8";g.fillRect(0,0,128,128);for(let i=0;i<128;i+=4){g.fillStyle="rgba(0,0,0,.03)";g.fillRect(i,0,2,128);g.fillRect(0,i,128,2);}});
 weave.t.wrapS=weave.t.wrapT=THREE.RepeatWrapping;weave.t.repeat.set(6,6);
 const cloth=new THREE.MeshPhysicalMaterial({color:0xf8f8fa,map:weave.t,roughness:.9,sheen:1,sheenRoughness:.6,sheenColor:new THREE.Color(0xffffff),side:THREE.DoubleSide});
 const igalM=new THREE.MeshStandardMaterial({color:IGAL,roughness:.7});
 const mesh=(geo,mat,parent,pos=[0,0,0])=>{const m=new THREE.Mesh(geo,mat);m.position.set(...pos);parent.add(m);return m;};
 const pivot=(parent,pos=[0,0,0])=>{const g=new THREE.Group();g.position.set(...pos);parent.add(g);return g;};
 const ring=(r,tube,parent,pos,rotX=Math.PI/2,mat=coral)=>{const m=mesh(new THREE.TorusGeometry(r,tube,10,48),mat,parent,pos);m.rotation.x=rotX;return m;};

 /* rig: root (position + facing) → hips → torso → head; arms and legs. Height ≈ 4 units (sheet: ≈80 cm). */
 const HIPY=1.55;
 const root=new THREE.Group();scene.add(root);
 const hips=pivot(root,[0,HIPY,0]);
 const torso=pivot(hips);
 const taper=(geo,bottom,top=1)=>{const p=geo.attributes.position;geo.computeBoundingBox();const {min,max}=geo.boundingBox;for(let i=0;i<p.count;i++){const v=(p.getY(i)-min.y)/(max.y-min.y),s=lerp(bottom,top,v);p.setX(i,p.getX(i)*s);p.setZ(i,p.getZ(i)*lerp(1,s,.5));}geo.computeVertexNormals();return geo;};
 const tube=(parent,pts,r=.02)=>mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),60,r,8,false),coral,parent);

 // pelvis (briefs shape, coral V lines), coral belt, dark segmented abdomen
 mesh(taper(new RoundedBoxGeometry(.72,.32,.5,5,.14),.8,1),shell,hips,[0,.0,0]);
 for(const sx of [-1,1])tube(hips,[new THREE.Vector3(sx*.31,.1,.17),new THREE.Vector3(sx*.17,-.02,.235),new THREE.Vector3(sx*.06,-.13,.21)],.016);
 ring(.35,.024,torso,[0,.17,0]);
 mesh(new THREE.CylinderGeometry(.34,.33,.26,40),joint,torso,[0,.3,0]);
 for(const y of [.25,.35])ring(.345,.012,torso,[0,y,0],Math.PI/2,joint);
 // chest: rounded box, wider at the shoulders, coral piping down the sides and a coral collar, glowing stc logo
 const CY=.8,CW=1.08,CH=.78,CD=.62;
 mesh(taper(new RoundedBoxGeometry(CW,CH,CD,8,.3),.8,1),shell,torso,[0,CY,0]);
 for(const sx of [-1,1])tube(torso,[new THREE.Vector3(sx*.53,CY+.3,.14),new THREE.Vector3(sx*.53,CY+.05,.24),new THREE.Vector3(sx*.45,CY-.28,.22)],.018);
 ring(.2,.03,torso,[0,CY+CH/2+.01,0]);
 const logo=canvasTex(512,256);
 const drawLogo=()=>{const g=logo.g;g.clearRect(0,0,512,256);g.fillStyle="#fff";g.shadowColor="rgba(240,240,255,.9)";g.shadowBlur=14;g.font="800 170px stcForward, 'STC Forward', Arial, sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText("stc",256,128);logo.t.needsUpdate=true;};
 drawLogo();document.fonts?.load?.("800 170px stcForward").then(drawLogo).catch(()=>{});
 mesh(new THREE.PlaneGeometry(.66,.33),new THREE.MeshBasicMaterial({map:logo.t,transparent:true,toneMapped:false,depthWrite:false}),torso,[0,CY+.04,CD/2+.004]);
 mesh(new THREE.CylinderGeometry(.15,.18,.16,32),joint,torso,[0,CY+CH/2+.06,0]); // neck

 // head: rounded purple helmet, dark LED screen in a coral frame, purple ear cups with coral rims, ghutra + igal
 const head=pivot(torso,[0,CY+CH/2+.08,0]);const HY=.56,HW=1.36,HH=1.08,HD=1.1;
 mesh(new RoundedBoxGeometry(HW,HH,HD,6,.4),shell,head,[0,HY,0]);
 const VW=1.1,VH=.84,VZ=HD/2-.03;
 const bezel=roundedShape(VW,VH,.3);bezel.holes.push(roundedShape(VW-.1,VH-.1,.26));
 mesh(new THREE.ExtrudeGeometry(bezel,{depth:.04,bevelEnabled:true,bevelThickness:.02,bevelSize:.015,bevelSegments:3,curveSegments:16}),coral,head,[0,HY-.04,VZ]);
 const face=canvasTex(FW,FH);face.t.anisotropy=4;
 const scrGeo=new THREE.ShapeGeometry(roundedShape(VW-.08,VH-.08,.27),16);
 {const p=scrGeo.attributes.position,uv=scrGeo.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);uv.setXY(i,x/(VW-.08)+.5,y/(VH-.08)+.5);p.setZ(i,0);}}
 mesh(scrGeo,new THREE.MeshPhysicalMaterial({color:0x000000,emissive:0xffffff,emissiveMap:face.t,roughness:.15,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:.4}),head,[0,HY-.04,VZ+.05]);
 for(const sx of [-1,1]){
  const cup=mesh(new THREE.CylinderGeometry(.27,.27,.2,48),shell,head,[sx*(HW/2+.04),HY-.04,0]);cup.rotation.z=Math.PI/2;
  const rim=ring(.25,.028,head,[sx*(HW/2+.145),HY-.04,0],0);rim.rotation.y=Math.PI/2;
  const capM=mesh(new THREE.CircleGeometry(.2,40),shell,head,[sx*(HW/2+.15),HY-.04,0]);capM.rotation.y=sx*Math.PI/2;
 }
 // ghutra: white mesh cloth over the crown and around the back of the helmet, hanging down the back to the knees
 const mesh8=canvasTex(128,128,g=>{g.fillStyle="#f3f3f5";g.fillRect(0,0,128,128);g.fillStyle="rgba(120,120,135,.22)";for(let y=0;y<128;y+=8)for(let x=(y/8%2)*4;x<128;x+=8){g.beginPath();g.arc(x,y,1.6,0,Math.PI*2);g.fill();}});
 mesh8.t.wrapS=mesh8.t.wrapT=THREE.RepeatWrapping;mesh8.t.repeat.set(5,5);
 const gh=new THREE.MeshPhysicalMaterial({color:0xffffff,map:mesh8.t,roughness:.92,sheen:1,sheenRoughness:.7,sheenColor:new THREE.Color(0xffffff),side:THREE.DoubleSide});
 const GT=HY+HH/2;
 mesh(new THREE.SphereGeometry(1,64,32,0,Math.PI*2,0,1.2),gh,head,[0,GT-.3,-.04]).scale.set(.78,.52,.66); // crown
 mesh(new THREE.SphereGeometry(1,64,32,Math.PI/2+.92,Math.PI*2-1.84,.5,1.5),gh,head,[0,HY+.02,-.02]).scale.set(.74,.62,.62); // hood round the back
 const capeGeo=new THREE.PlaneGeometry(1,1,24,24);
 {const p=capeGeo.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i),v=p.getY(i)+.5,wd=lerp(1.2,1.0,v),y=lerp(-1.75,0,v)+(1-v)*.45*u*u,x=u*wd;p.setXYZ(i,x,y,-.45*(x*x)-.04*Math.sin(u*Math.PI*6)*(1-v));}capeGeo.computeVertexNormals();}
 const drape=mesh(capeGeo,gh,head,[0,HY-.12,-.5]);
 // igal: thick black double cord across the crown
 for(const [y,r] of [[GT+.12,.46],[GT+.05,.52]]){const t=mesh(new THREE.TorusGeometry(r,.055,18,96),igalM,head,[0,y,-.04]);t.rotation.x=Math.PI/2;t.scale.y=.86;}

 // arms: dark shoulder ball → purple upper arm → coral ring → purple forearm gauntlet → coral wrist band → purple hand (thumb + 4 fingers)
 const arm=sx=>{
  const sh=pivot(torso,[sx*.62,CY+.24,0]);
  mesh(new THREE.SphereGeometry(.15,32,20),joint,sh);
  mesh(new THREE.CylinderGeometry(.11,.11,.3,24),shell,sh,[0,-.2,0]);
  const el=pivot(sh,[0,-.38,0]);mesh(new THREE.SphereGeometry(.1,24,16),joint,el);
  ring(.15,.026,el,[0,-.07,0]);
  mesh(taper(new THREE.CylinderGeometry(.16,.16,.34,32),.95,1.05),shell,el,[0,-.25,0]);
  ring(.16,.03,el,[0,-.42,0]);
  const wr=pivot(el,[0,-.44,0]);
  mesh(new RoundedBoxGeometry(.2,.18,.1,3,.04),shell,wr,[0,-.08,0]);
  const finger=(x,len,sd=0)=>{const base=pivot(wr,[x,-.16,0]);base.rotation.z=sd;mesh(new THREE.CapsuleGeometry(.026,len*.5,6,12),shell,base,[0,-len*.32,0]);const tip=pivot(base,[0,-len*.62,0]);mesh(new THREE.CapsuleGeometry(.024,len*.38,6,12),shell,tip,[0,-len*.25,0]);return {base,tip};};
  const f=[finger(-.075,.15),finger(-.025,.17),finger(.025,.17),finger(.075,.15)],th=finger(sx*-.11,.13,sx*.95);
  return {sh,el,wr,f,th,sx};
 };
 const L=arm(-1),R=arm(1);
 // legs: purple thigh → white knee → coral band → wide purple shin → boot (purple upper, white wrap, coral sole)
 const leg=sx=>{
  const hp=pivot(hips,[sx*.22,-.08,0]);hp.rotation.z=sx*.04;
  mesh(new THREE.CylinderGeometry(.16,.14,.36,28),shell,hp,[0,-.22,0]);
  const kn=pivot(hp,[0,-.47,0]);mesh(new THREE.SphereGeometry(.15,28,18),white,kn);
  ring(.17,.02,kn,[0,-.12,0]);
  mesh(taper(new THREE.CylinderGeometry(.2,.2,.46,32),1.05,.92),shell,kn,[0,-.36,0]);
  const an=pivot(kn,[0,-.62,0]);
  mesh(new RoundedBoxGeometry(.48,.26,.68,5,.13),shell,an,[0,-.11,.1]);
  mesh(new RoundedBoxGeometry(.5,.1,.7,3,.05),white,an,[0,-.25,.1]);
  mesh(new RoundedBoxGeometry(.51,.05,.71,3,.025),coral,an,[0,-.315,.1]);
  return {hp,kn,an};
 };
 const LL=leg(-1),RL=leg(1);
 // soft contact shadow + a faint coral/purple glow on the floor
 const sh=canvasTex(128,128,c=>{const r=c.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,"rgba(40,0,80,.55)");r.addColorStop(.5,"rgba(79,0,140,.18)");r.addColorStop(1,"rgba(79,0,140,0)");c.fillStyle=r;c.fillRect(0,0,128,128);});
 const shadow=mesh(new THREE.PlaneGeometry(2.2,1.4),new THREE.MeshBasicMaterial({map:sh.t,transparent:true,depthWrite:false}),scene,[0,.005,0]);shadow.rotation.x=-Math.PI/2;
 const gl=canvasTex(128,128,c=>{const r=c.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,"rgba(255,55,94,.5)");r.addColorStop(.6,"rgba(160,60,220,.18)");r.addColorStop(1,"rgba(79,0,140,0)");c.fillStyle=r;c.fillRect(0,0,128,128);});
 const glow=mesh(new THREE.PlaneGeometry(3,1.8),new THREE.MeshBasicMaterial({map:gl.t,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:stage?0:.7}),scene,[0,.004,0]);glow.rotation.x=-Math.PI/2;

 /* camera framing */
 const frameCam=()=>{
  camera.aspect=w/h;
  if(frame==="head"){camera.fov=24;camera.position.set(0,3.4,5.2);camera.lookAt(0,3.28,0);}
  else if(stage){const small=w<700;camera.fov=24;camera.position.set(0,small?2.3:2.4,small?13:19);camera.lookAt(0,small?2.0:1.85,0);}
  else{camera.fov=24;camera.position.set(0,2.3,11.6);camera.lookAt(0,2.02,0);}
  camera.updateProjectionMatrix();
 };frameCam();
 const halfW=()=>{const d=camera.position.z;return Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*d*camera.aspect;};

 /* animation state */
 const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches,clock=new THREE.Clock();
 const look={x:0,y:0},aim={x:0,y:0};let blinkAt=1.4,blink=0,lvl=0,faceKey="",gName=null,gT=1,gAt=0,gDur=1,spinT=-1,prevSpin=false;
 let stPhase=null,x=0,yaw=frame==="body"?.32:0,walkP=0,walkK=0,arrived=false,gone=false;
 // walk cycle (sheet: contact → down → passing → up): feet don't slide, speed matches the stride
 const LEG=1.45,SWING=.42,OMEGA=8.4,SPEED=2*LEG*Math.sin(SWING)*2*OMEGA/(2*Math.PI);
 const onMove=e=>{const r=host.getBoundingClientRect(),cx=stage?r.left+r.width/2+(x/halfW())*r.width/2:r.left+r.width/2;aim.x=clamp((e.clientX-cx)/520,-1,1);aim.y=clamp((e.clientY-(r.top+r.height*(stage?.45:.3)))/380,-1,1);};
 if(!still)addEventListener("pointermove",onMove,{passive:true});
 const DUR={greet:2.2,present:2.6,point:2.4,think:3,listen:3,celebrate:2,shrug:1.8,nod:1,bye:1.8};
 const set=(o,k,{x:ax=0,y:ay=0,z:az=0})=>{o.rotation.x=lerp(o.rotation.x,ax,k);o.rotation.y=lerp(o.rotation.y,ay,k);o.rotation.z=lerp(o.rotation.z,az,k);};
 const curl=(a,c,k)=>{for(const f of a.f){f.base.rotation.x=lerp(f.base.rotation.x,c,k);f.tip.rotation.x=lerp(f.tip.rotation.x,c*1.1,k);}a.th.base.rotation.x=lerp(a.th.base.rotation.x,c*.6,k);};

 const tick=()=>{
  const rawDt=clock.getDelta(),dt=Math.min(rawDt,.25),t=clock.elapsedTime,s=live.current||{},mood=s.mood||"idle";
  const k=1-Math.exp(-dt*9),kSlow=1-Math.exp(-dt*5);
  const raw=s.level?.current||0;if(mood==="speaking"&&s.level)s.level.current*=.9;lvl=lerp(lvl,mood==="speaking"&&!s.level?.6+.4*Math.abs(Math.sin(t*5)):raw,.35);
  const ge=s.gesture;if(ge&&ge.at!==gAt){gAt=ge.at;gName=ge.name;gT=0;gDur=DUR[gName]||1.5;}
  if(gT<1)gT=Math.min(1,gT+dt/gDur);
  const gOn=gT<1?gName:null,gw=gT<1?Math.sin(Math.min(1,gT*1.6)*Math.PI/2)*(gT>.82?(1-gT)/.18:1):0;
  const want=gOn||(s.wave?"greet":mood==="thinking"?"think":mood==="listening"?"listen":null);
  const wk=want===gOn?gw:1;

  /* ---- stage: walk in from the right, turn to the visitor, later walk out ---- */
  let walking=0;
  if(stage){
   const st=s.stage||{};if(st.phase!==stPhase){stPhase=st.phase;if(st.phase==="enter"){x=halfW()+1.6;yaw=-Math.PI/2;arrived=false;gone=false;}}
   const target=(st.targetFrac??.35)*halfW();
   if(stPhase==="enter"){
    // 3/4 view while walking (sheet), so the visor and expression stay visible
    if(x>target+.02){walking=1;x=Math.max(target,x-SPEED*dt*walkK);yaw=lerp(yaw,-Math.PI/4,k);}
    else{x=target;yaw=Math.min(0,lerp(yaw,0,kSlow*.9));if(!arrived&&Math.abs(yaw)<.06){arrived=true;st.onArrive?.();}}
   }else if(stPhase==="exit"){
    yaw=Math.max(yaw,lerp(yaw,Math.PI/4,kSlow*1.2));if(yaw>.6){walking=1;x+=SPEED*dt*walkK;}
    if(!gone&&x>halfW()+1.8){gone=true;st.onGone?.();}
   }else{yaw=lerp(yaw,aim.x*.25,.04);}
   root.position.x=x;
  }else if(spinT<0)yaw=lerp(yaw,aim.x*.28+(frame=="body"?.32:0),.05); // body: the reference 3/4 view
  if(s.spin&&!prevSpin&&!reduce&&!stage)spinT=0;prevSpin=!!s.spin;
  if(spinT>=0){spinT=Math.min(1,spinT+dt/1.5);root.rotation.y=yaw+ease(spinT)*Math.PI*2;if(spinT>=1)spinT=-1;}else root.rotation.y=yaw;

  /* ---- walk cycle: hips, knees, ankles, counter-swinging arms, bob (down after contact, up after passing) ---- */
  walkK=lerp(walkK,walking,1-Math.exp(-dt*6));
  if(walkK>.01)walkP+=dt*OMEGA*Math.max(.35,walkK);
  const sw=Math.sin(walkP)*walkK;
  for(const [lg,ph] of [[LL,0],[RL,Math.PI]]){const p=walkP+ph,swing=Math.sin(p)*SWING*walkK;
   lg.hp.rotation.x=lerp(lg.hp.rotation.x,-swing,.6);
   lg.kn.rotation.x=lerp(lg.kn.rotation.x,(Math.max(0,Math.sin(p+.9))*.95+.06)*walkK,.6);
   lg.an.rotation.x=lerp(lg.an.rotation.x,(Math.sin(p)*.25-.08)*walkK,.6);}
  // celebrate: kick one heel up (sheet pose)
  if(want==="celebrate"){LL.kn.rotation.x=lerp(LL.kn.rotation.x,1.2*wk,k);LL.hp.rotation.x=lerp(LL.hp.rotation.x,.15*wk,k);}
  const idleB=reduce?0:Math.sin(t*1.9)*.012;
  hips.position.y=HIPY-walkK*(.05-.05*Math.cos(2*walkP))+idleB;
  hips.rotation.y=sw*.06;torso.rotation.y=-sw*.07;torso.rotation.z=lerp(torso.rotation.z,Math.sin(walkP)*.035*walkK,.5);
  torso.rotation.x=lerp(torso.rotation.x,walkK*.06+(want==="celebrate"?-.08*wk:0)+(want==="bye"?.04:0),k);
  shadow.position.x=glow.position.x=root.position.x;shadow.scale.setScalar(1-(hips.position.y-HIPY)*1.5);

  /* ---- head: look at the visitor, nod, tilt ---- */
  const tx=want==="think"?-.45:want==="listen"?.25:want==="present"||want==="point"?-.55:aim.x,ty=want==="think"?-.45:want==="present"||want==="point"?.15:aim.y;
  look.x=lerp(look.x,walkK>.5?0:tx,.07);look.y=lerp(look.y,walkK>.5?0:ty,.07);
  head.rotation.y=look.x*.42*(1-walkK)+(stage?-yaw*.35*walkK:0);
  head.rotation.x=look.y*.2+(mood==="speaking"?Math.sin(t*5.2)*.03:0)+(gOn==="nod"?Math.sin(gT*Math.PI*3)*.16*(1-gT):0);
  head.rotation.z=lerp(head.rotation.z,want==="listen"?-.18:want==="think"?.12:want==="shrug"?.12*wk:Math.sin(t*.9)*.025,k);

  /* ---- arms: pose targets per gesture (sheet: wave hello, welcome/present, pointing, listening, celebrate) ---- */
  const idleArm=Math.sin(t*1.8)*.03;
  let aL={sh:{x:sw*.5,z:-.28-idleArm},el:{x:-.25-walkK*.2},hand:.35},aR={sh:{x:-sw*.5,z:.28+idleArm},el:{x:-.25-walkK*.2},hand:.35};
  if(mood==="speaking"&&!want){aL={sh:{x:-.35,z:-.35-Math.sin(t*2.3)*.12},el:{x:-.9-Math.sin(t*2.3+1)*.15},hand:.1};aR={sh:{x:-.3,z:.3+Math.sin(t*2.6+2)*.1},el:{x:-.7},hand:.2};}
  // wave hello (reference): upper arm out, forearm up, hand open and waving from the elbow
  if(want==="greet"||want==="bye"){aR={sh:{x:-.15,z:1.25},el:{x:0,z:1.25+Math.sin(t*10)*.3},hand:0};}
  if(want==="present"){aL={sh:{x:-.75,z:-.75},el:{x:-.55,y:.4},hand:0,palm:true};}
  if(want==="point"){aL={sh:{x:-.3,z:-1.4},el:{x:-.1},hand:.9,point:true};}
  if(want==="think"){aR={sh:{x:-.55,z:-.3},el:{x:-1.95,z:-.2},hand:.8};}
  // listening: one hand cupped at the ear, the other raised open
  if(want==="listen"){aR={sh:{x:-.4,z:2.05},el:{z:1.5},hand:.25};aL={sh:{x:-.5,z:-.55},el:{x:-1.5,y:.3},hand:0,palm:true};}
  if(want==="celebrate"){const bo=Math.sin(t*9)*.15;aL={sh:{z:-2.6-bo},el:{z:-.25},hand:0};aR={sh:{z:2.6+bo},el:{z:.25},hand:0};}
  if(want==="shrug"){aL={sh:{x:-.15,z:-.55},el:{x:-1.35,y:.6},hand:0,palm:true};aR={sh:{x:-.15,z:.55},el:{x:-1.35,y:-.6},hand:0,palm:true};}
  const blendTo=(A,tgt,kk)=>{set(A.sh,kk,tgt.sh||{});set(A.el,kk,tgt.el||{});set(A.wr,kk,{x:tgt.palm?-.9:0});curl(A,tgt.hand??.35,kk);
   if(tgt.point){A.f[1].base.rotation.x=lerp(A.f[1].base.rotation.x,0,kk);A.f[1].tip.rotation.x=lerp(A.f[1].tip.rotation.x,0,kk);}};
  const gk=1-Math.exp(-dt*(want===gOn&&gT>.82?6:10));
  blendTo(L,aL,want?gk:k);blendTo(R,aR,want?gk:k);
  if(gOn==="celebrate")hips.position.y+=Math.abs(Math.sin(gT*Math.PI*3))*.22*(1-gT);
  if(gOn==="greet"&&!stage)hips.position.y+=Math.abs(Math.sin(gT*Math.PI*2))*.06*(1-gT);
  // the ghutra sways with the walk
  drape.rotation.x=lerp(drape.rotation.x,-walkK*.12-Math.abs(sw)*.05,.2);drape.rotation.z=lerp(drape.rotation.z,-sw*.06,.2);

  /* ---- face (visor expression matrix) ---- */
  if(t>blinkAt){blink=1;blinkAt=t+2.6+Math.random()*3;}blink=Math.max(0,blink-dt*7);const b=blink>0?Math.sin((1-blink)*Math.PI):0;
  let expr=s.expression||"happy",caption=expr!=="happy";
  if(mood==="thinking")expr="think",caption=true;else if(mood==="listening")expr="listening",caption=false;else if(mood==="speaking")expr="speaking",caption=false;
  else if(gOn==="greet")expr="welcome",caption=true;else if(gOn==="bye")expr="goodbye",caption=true;
  else if(gOn==="present"&&expr==="happy")expr=gT>.4?"wink":"welcome",caption=true;else if(gOn==="shrug")expr="confused",caption=true;
  else if(gOn==="point"&&expr==="happy")expr="idea",caption=true;else if(gOn==="celebrate")expr="happy",caption=true;
  if(s.caption===false||frame==="head"&&!still&&w<70)caption=false;
  const fk=[expr,caption,Math.round(b*6),Math.round(lvl*12),Math.round(look.x*10),Math.round(look.y*10),/think|listening|speaking/.test(expr)?Math.round(t*14):0].join();
  if(fk!==faceKey){faceKey=fk;drawFace(face.g,{expr,caption,blink:b,lx:look.x,ly:look.y,t,lvl});face.t.needsUpdate=true;}

  renderer.render(scene,camera);
 };
 const resize=()=>{if(!stage)return;const r=host.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);renderer.setSize(w,h);frameCam();};
 const dispose=()=>{renderer.setAnimationLoop(null);removeEventListener("pointermove",onMove);removeEventListener("resize",resize);
  scene.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.emissiveMap?.dispose();o.material.dispose();}});
  envRT.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
 if(still){for(let i=0;i<30;i++)tick();const url=renderer.domElement.toDataURL("image/png");dispose();return url;}
 if(stage)addEventListener("resize",resize);
 let onScreen=true;const run=()=>renderer.setAnimationLoop(onScreen&&!document.hidden?tick:null);
 const io=new IntersectionObserver(([e])=>{onScreen=e.isIntersecting;run();});io.observe(host);
 document.addEventListener("visibilitychange",run);run();
 return()=>{io.disconnect();document.removeEventListener("visibilitychange",run);dispose();};
}
