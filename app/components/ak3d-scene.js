import * as THREE from "three";
import {RoomEnvironment} from "three/examples/jsm/environments/RoomEnvironment.js";

/*
 Real-time 3D AK (three.js). Built from primitives so there is no model file to load:
 glossy purple helmet with agal rings, headset with glowing ear cups, a screen face (canvas texture),
 stc on the chest, coral trims, arms, legs and a hover glow. stc colours only.
 live.current = {mood, expression, wave, spin, level} is read every frame (no React re-render needed).
*/
const C=0xff375e;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

function rr(g,x,y,w,h,r){g.beginPath();if(g.roundRect){g.roundRect(x,y,w,h,r);return;}g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

function drawFace(g,{expr,mood,blink,mouth,lx,ly,t,lvl}){
 const W=384,H=224;g.clearRect(0,0,W,H);
 g.save();rr(g,12,12,W-24,H-24,72);g.fillStyle="rgba(46,0,90,.32)";g.fill();g.lineWidth=8;g.strokeStyle="#ff375e";g.shadowColor="#ff375e";g.shadowBlur=24;g.stroke();g.restore();
 const ox=lx*18,oy=ly*10,ex=[132+ox,252+ox],ey=100+oy;
 g.save();g.strokeStyle=g.fillStyle="#fff";g.lineCap=g.lineJoin="round";g.lineWidth=15;g.shadowColor="rgba(255,255,255,.95)";g.shadowBlur=18;
 const line=(a,b,c,d)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();};
 const arcEye=x=>{if(blink>.55){line(x-24,ey+6,x+24,ey+6);return;}g.beginPath();g.arc(x,ey+18,28,Math.PI*1.17,Math.PI*1.83);g.stroke();};
 const roundEye=(x,y=ey,s=1)=>{g.beginPath();g.ellipse(x,y,15*s,Math.max(2.5,23*s*(1-blink)),0,0,Math.PI*2);g.fill();};
 const smile=()=>{g.lineWidth=10;g.beginPath();g.arc(192+ox,140+oy,20,Math.PI*.22,Math.PI*.78);g.stroke();};
 if(mood==="thinking"){
  roundEye(ex[0]-6,ey-14,.7);roundEye(ex[1]-6,ey-14,.7);g.shadowBlur=10;
  for(let i=0;i<3;i++){g.beginPath();g.arc(162+i*30,166-Math.max(0,Math.sin(t*6-i*.9))*12,9,0,Math.PI*2);g.fill();}
 }else if(mood==="listening"){const s=1+lvl*.3;roundEye(ex[0],ey,s);roundEye(ex[1],ey,s);smile();}
 else if(expr==="wink"&&mood!=="speaking"){g.beginPath();g.moveTo(ex[0]-16,ey-10);g.lineTo(ex[0]+12,ey+4);g.lineTo(ex[0]-16,ey+18);g.stroke();arcEye(ex[1]);smile();}
 else if(expr==="confused"&&mood!=="speaking"){g.font="800 86px Arial, sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText("?",ex[0],ey+12);g.strokeStyle="#ff375e";g.shadowColor="#ff375e";line(ex[1]-20,ey-14,ex[1]+20,ey+26);line(ex[1]+20,ey-14,ex[1]-20,ey+26);}
 else if(expr==="idea"&&mood!=="speaking"){g.font="800 54px 'Courier New', monospace";g.textAlign="center";g.textBaseline="middle";g.fillText("IDEA!",192+ox,ey+24);}
 else{arcEye(ex[0]);arcEye(ex[1]);if(mood!=="speaking")smile();}
 if(mood==="speaking"){g.beginPath();g.ellipse(192+ox,158+oy,26-mouth*5,5+mouth*22,0,0,Math.PI*2);g.fill();}
 if(mood!=="thinking"&&expr!=="confused"&&expr!=="idea"){g.shadowBlur=0;g.fillStyle="rgba(255,55,94,.8)";g.beginPath();g.ellipse(88+ox,150+oy,20,10,0,0,Math.PI*2);g.ellipse(296+ox,150+oy,20,10,0,0,Math.PI*2);g.fill();}
 g.restore();
 // faint scanlines for the screen feel
 g.fillStyle="rgba(255,255,255,.035)";for(let y=18;y<H-18;y+=6)g.fillRect(20,y,W-40,2);
}

function canvasTex(w,h,draw){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");draw?.(g);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return {c,g,t};}

export function mountBot(host,live,{size,still=false}){
 const w=size,h=Math.round(size*1.25);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:"low-power"});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setSize(w,h);
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 if(!still)host.appendChild(renderer.domElement);
 const scene=new THREE.Scene();
 const pmrem=new THREE.PMREMGenerator(renderer),envRT=pmrem.fromScene(new RoomEnvironment(),.04);scene.environment=envRT.texture;pmrem.dispose();
 const camera=new THREE.PerspectiveCamera(28,w/h,.1,50);camera.position.set(0,.3,9.2);camera.lookAt(0,-.08,0);
 scene.add(new THREE.HemisphereLight(0xffffff,0x2a0050,.7));
 const key=new THREE.DirectionalLight(0xffffff,2.3);key.position.set(2.5,3.5,4);scene.add(key);
 const rim=new THREE.PointLight(C,22,14);rim.position.set(-2.8,1.4,-1.6);scene.add(rim);
 const rim2=new THREE.PointLight(0xb070ff,14,14);rim2.position.set(2.8,-.4,-1.4);scene.add(rim2);

 const shell=new THREE.MeshPhysicalMaterial({color:0x5b12a3,roughness:.28,metalness:.05,clearcoat:1,clearcoatRoughness:.1,sheen:.5,sheenColor:new THREE.Color(0xff8fb0)});
 const deep=new THREE.MeshPhysicalMaterial({color:0x34005f,roughness:.38,clearcoat:.7});
 const glow=new THREE.MeshStandardMaterial({color:C,emissive:C,emissiveIntensity:2,roughness:.4});
 const signal=glow.clone();
 const visor=new THREE.MeshPhysicalMaterial({color:0x10001c,roughness:.04,metalness:.3,clearcoat:1,clearcoatRoughness:.02});
 const mesh=(geo,mat,parent,pos=[0,0,0])=>{const m=new THREE.Mesh(geo,mat);m.position.set(...pos);parent.add(m);return m;};
 // sphere patch facing the camera (+z), used for the face screen and the chest logo
 const patch=(r,pl,tl,tc=Math.PI/2)=>new THREE.SphereGeometry(r,48,32,Math.PI/2-pl/2,pl,tc-tl/2,tl);

 const root=new THREE.Group(),bot=new THREE.Group();scene.add(root);root.add(bot);

 // ---- head
 const head=new THREE.Group();head.position.y=.95;bot.add(head);
 const HS=[1.1,.92,.96];
 mesh(new THREE.SphereGeometry(1,64,48),shell,head).scale.set(...HS);
 const ring=(y,tube,mat,grow=1.015)=>{const k=Math.sqrt(Math.max(0,1-(y/HS[1])**2));const m=mesh(new THREE.TorusGeometry(HS[0]*k*grow,tube,16,96),mat,head,[0,y,0]);m.rotation.x=Math.PI/2;m.scale.y=HS[2]/HS[0];return m;};
 ring(.7,.08,deep);ring(.56,.032,glow);ring(-.6,.04,glow); // agal rings + hood trim
 mesh(patch(1.012,1.8,1.02,Math.PI/2+.06),visor,head).scale.set(...HS);
 const face=canvasTex(384,224);face.t.anisotropy=4;
 mesh(patch(1.022,1.8,1.02,Math.PI/2+.06),new THREE.MeshBasicMaterial({map:face.t,transparent:true,toneMapped:false,depthWrite:false}),head).scale.set(...HS);
 // headset band + ear cups (the right cup is the glowing "signal" one)
 mesh(new THREE.TorusGeometry(1.17,.055,12,64,Math.PI),deep,head,[0,0,-.05]);
 for(const sx of [-1,1]){
  const cup=mesh(new THREE.CylinderGeometry(.3,.3,.24,40),shell,head,[sx*1.13,0,0]);cup.rotation.z=Math.PI/2;
  const trim=mesh(new THREE.TorusGeometry(.3,.04,12,48),sx>0?signal:glow,head,[sx*1.26,0,0]);trim.rotation.y=Math.PI/2;
  const cap=mesh(new THREE.CircleGeometry(.2,32),sx>0?signal:deep,head,[sx*1.255,0,0]);cap.rotation.y=sx*Math.PI/2;
 }

 // ---- body
 const body=new THREE.Group();body.position.y=-.55;bot.add(body);
 const BS=[.78,.72,.66];
 mesh(new THREE.SphereGeometry(1,48,32),shell,body).scale.set(...BS);
 const collar=mesh(new THREE.TorusGeometry(.36,.09,12,48),deep,body,[0,.64,0]);collar.rotation.x=Math.PI/2;
 const collarGlow=mesh(new THREE.TorusGeometry(.42,.025,12,48),glow,body,[0,.6,0]);collarGlow.rotation.x=Math.PI/2;
 const belt=mesh(new THREE.TorusGeometry(.745,.03,12,72),glow,body,[0,-.22,0]);belt.rotation.x=Math.PI/2;belt.scale.y=BS[2]/BS[0];
 const logo=canvasTex(256,128);
 const drawLogo=()=>{logo.g.clearRect(0,0,256,128);logo.g.fillStyle="#fff";logo.g.font="800 92px stcForward, Arial, sans-serif";logo.g.textAlign="center";logo.g.textBaseline="middle";logo.g.fillText("stc",128,62);logo.t.needsUpdate=true;};
 drawLogo();document.fonts?.load?.("800 92px stcForward").then(drawLogo).catch(()=>{});
 mesh(patch(1.006,1.25,.62,Math.PI/2+.02),new THREE.MeshBasicMaterial({map:logo.t,transparent:true,toneMapped:false,depthWrite:false}),body).scale.set(...BS);

 // ---- arms (pivot at the shoulder; +x is the viewer's right)
 const arm=sx=>{const p=new THREE.Group();p.position.set(sx*.74,.3,0);body.add(p);
  mesh(new THREE.SphereGeometry(.2,24,16),shell,p);
  mesh(new THREE.CapsuleGeometry(.14,.4,8,16),shell,p,[0,-.34,0]);
  const band=mesh(new THREE.TorusGeometry(.15,.03,10,32),glow,p,[0,-.44,0]);band.rotation.x=Math.PI/2;
  mesh(new THREE.SphereGeometry(.19,24,16),shell,p,[0,-.7,0]);return p;};
 const armL=arm(-1),armR=arm(1);
 // ---- legs
 for(const sx of [-1,1]){mesh(new THREE.CapsuleGeometry(.17,.32,8,16),shell,body,[sx*.3,-.9,0]);
  const b=mesh(new THREE.TorusGeometry(.175,.03,10,32),glow,body,[sx*.3,-.98,0]);b.rotation.x=Math.PI/2;}

 // ---- hover glow under the feet + aura ring behind (listening / thinking)
 const g=canvasTex(128,128,c=>{const r=c.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,"rgba(255,55,94,.9)");r.addColorStop(.45,"rgba(160,60,220,.35)");r.addColorStop(1,"rgba(79,0,140,0)");c.fillStyle=r;c.fillRect(0,0,128,128);});
 const pad=mesh(new THREE.PlaneGeometry(2.4,2.4),new THREE.MeshBasicMaterial({map:g.t,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),root,[0,-1.95,0]);pad.rotation.x=-Math.PI/2;
 const aura=mesh(new THREE.RingGeometry(1.62,1.7,128),new THREE.MeshBasicMaterial({color:C,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}),root,[0,.35,-1.4]);
 const aura2=mesh(new THREE.RingGeometry(1.78,1.82,128,1,0,Math.PI*1.3),new THREE.MeshBasicMaterial({color:0xc9a0ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}),root,[0,.35,-1.45]);

 // ---- animation
 const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches,clock=new THREE.Clock();
 const look={x:0,y:0},aim={x:0,y:0};let earK=0,blinkAt=1.2,blink=0,spinT=-1,prevSpin=false,mouth=0,lvl=0,faceKey="",gName=null,gT=1,gAt=0;
 const onMove=e=>{const r=host.getBoundingClientRect();aim.x=Math.max(-1,Math.min(1,(e.clientX-(r.left+r.width/2))/420));aim.y=Math.max(-1,Math.min(1,(e.clientY-(r.top+r.height*.35))/320));};
 if(!still)addEventListener("pointermove",onMove,{passive:true});
 const lerp=(a,b,k)=>a+(b-a)*k;
 const tick=()=>{
  const rawDt=clock.getDelta(),dt=Math.min(rawDt,.05),t=clock.elapsedTime,s=live.current,mood=s.mood;
  // level: mic loudness while listening; while speaking, word boundaries set it to 1 and it decays here
  const raw=s.level?.current||0;if(mood==="speaking"&&s.level)s.level.current*=.9;lvl=lerp(lvl,raw,.35);
  // gestures: "greet" (hop + wave), "present" (hand the message card over), "nod" (welcome back)
  const ge=s.gesture;if(ge&&ge.at!==gAt){gAt=ge.at;gName=ge.name;gT=0;}
  if(gT<1)gT=Math.min(1,gT+dt/(gName==="present"?1.5:1.1));
  const gw=gT<1?Math.sin(gT*Math.PI):0,side=s.side||-1,pres=gName==="present"?gw:0;
  const tx=mood==="thinking"?-.55:mood==="listening"?aim.x*.4:aim.x*(1-pres)+side*.8*pres,ty=mood==="thinking"?-.7:mood==="listening"?0:aim.y*(1-pres)+.15*pres;
  look.x=lerp(look.x,tx,.08);look.y=lerp(look.y,ty,.08);
  // listening: hand cupped to the glowing (right) ear cup, head tilted into it
  const ear=mood==="listening",ek=1-Math.exp(-Math.min(rawDt,.5)*7);earK=lerp(earK,ear?1:0,ek); // time-based: same speed at any frame rate
  head.rotation.y=lerp(look.x*.45,-.18,earK);
  head.rotation.x=look.y*.22+(mood==="speaking"?Math.sin(t*5.5)*.035:0);
  head.rotation.z=lerp(head.rotation.z,mood==="listening"?-.2+Math.sin(t*2)*.015:mood==="thinking"?-.09:Math.sin(t*.8)*.03,.08);
  if(s.spin&&!prevSpin&&!reduce)spinT=0;prevSpin=s.spin;
  if(spinT>=0){spinT=Math.min(1,spinT+dt/1.3);bot.rotation.y=ease(spinT)*Math.PI*2;if(spinT>=1){spinT=-1;bot.rotation.y=0;}}
  else bot.rotation.y=lerp(bot.rotation.y,look.x*.18,.06);
  if(!reduce)bot.position.y=Math.sin(t*1.8)*.08+(gName==="greet"||gName==="present"?Math.abs(Math.sin(gT*Math.PI*(gName==="greet"?2:1)))*.12*(1-gT*.5):0);
  bot.rotation.z=lerp(bot.rotation.z,-side*.07*pres,.15);
  if(gName==="nod"&&gT<1)head.rotation.x+=Math.sin(gT*Math.PI*4)*.13*(1-gT);
  pad.scale.setScalar(1-bot.position.y*.9);pad.material.opacity=.85-bot.position.y*1.5;
  // arms: wave, talk gestures, hand to chin while thinking
  const rz=s.wave?2.5+Math.sin(t*10)*.38:mood==="speaking"?.42+Math.sin(t*2.4)*.16:mood==="listening"?.3:.22+Math.sin(t*1.8)*.03;
  const lz=mood==="thinking"?-2.1:mood==="speaking"?-.42-Math.sin(t*2.4+1.4)*.16:-.22-Math.sin(t*1.8)*.03;
  // the arm on the card's side sweeps out, palm up, as if handing the message over
  const offer=pres*(1.35+Math.sin(gT*Math.PI*3)*.12);
  // ponytail: no elbow joint, so the shoulder lifts and the arm angles in until the hand covers the ear cup
  armR.rotation.z=lerp(armR.rotation.z,ear?2.68+lvl*.05:side>0?Math.max(rz,.25+offer):rz,ear?ek:.15);
  armR.position.set(.74+earK*.1,.3+earK*.42,earK*.34);
  armL.rotation.z=lerp(armL.rotation.z,side<0?Math.min(lz,-.25-offer):lz,.12);
  armL.rotation.x=lerp(armL.rotation.x,mood==="thinking"?-.9:side<0?-.55*pres:0,.12);
  armR.rotation.x=lerp(armR.rotation.x,side>0?-.55*pres:0,.12);
  // glows
  signal.emissiveIntensity=mood==="listening"?1.6+lvl*6:mood==="speaking"?1.4+Math.abs(Math.sin(t*8))*2.4:1.3+Math.sin(t*2)*.4;
  aura.material.opacity=lerp(aura.material.opacity,mood==="listening"?.55+lvl*.45:mood==="thinking"?.3:mood==="speaking"?.22:0,.1);
  aura2.material.opacity=lerp(aura2.material.opacity,mood==="thinking"||mood==="listening"?.6:0,.1);
  aura.scale.setScalar(1+lvl*.22+Math.sin(t*3)*.015);aura2.rotation.z-=dt*(mood==="thinking"?3:1.2);
  // mouth: procedural flap, boosted by word pulses (browser voices don't expose audio to analyse)
  const flap=mood==="speaking"?(.35+.65*Math.abs(Math.sin(t*13)))*(.55+.45*Math.min(1,lvl*2)):0;mouth=lerp(mouth,flap,.5);
  if(t>blinkAt){blink=1;blinkAt=t+2.4+Math.random()*3;}blink=Math.max(0,blink-dt*7);const b=blink>0?Math.sin((1-blink)*Math.PI):0;
  const expr=pres>.6&&s.expression==="happy"&&mood==="idle"?"wink":s.expression;
  const fk=[expr,mood,Math.round(b*6),Math.round(mouth*12),Math.round(look.x*8),Math.round(look.y*8),mood==="thinking"?Math.round(t*12):0,mood==="listening"?Math.round(lvl*8):0].join();
  if(fk!==faceKey){faceKey=fk;drawFace(face.g,{expr,mood,blink:b,mouth,lx:look.x,ly:look.y,t,lvl});face.t.needsUpdate=true;}
  renderer.render(scene,camera);
 };
 const dispose=()=>{renderer.setAnimationLoop(null);removeEventListener("pointermove",onMove);
  scene.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}});
  signal.dispose();envRT.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
 // still: render one frame to an image (small avatars share it, no live WebGL context each)
 if(still){tick();const url=renderer.domElement.toDataURL("image/png");dispose();return url;}
 // only animate while visible on screen
 let onScreen=true;const run=()=>renderer.setAnimationLoop(onScreen&&!document.hidden?tick:null);
 const io=new IntersectionObserver(([e])=>{onScreen=e.isIntersecting;run();});io.observe(host);
 document.addEventListener("visibilitychange",run);run();
 return()=>{io.disconnect();document.removeEventListener("visibilitychange",run);dispose();};
}
