"use client";
import {useEffect,useRef,useState} from "react";

/*
 stc AI as a real-time 3D character (three.js, ./stcai-scene), built to the stc AI Kuwaiti mascot production sheet.
 three.js loads only in the browser; until it's ready (or if WebGL isn't available) the rendered picture of the
 character shows, so nothing is ever empty.
 mood: idle | listening | thinking | speaking; expression: happy | wink | confused | idea | think | sorry.
 gesture: {name, at} with greet | present | point | think | listen | celebrate | shrug | nod | bye.
 level: optional ref {current:0..1} with mic loudness / word pulses. still: a rendered picture (small avatars).
*/
const stills=new Map();
function stillOf(size,expression){
 const k=`${size}|${expression}`;
 if(!stills.has(k))stills.set(k,Promise.all([import("./stcai-scene"),document.fonts?.ready]).then(([{mountStcAI}])=>{
  const head=size<=60,w=size*2,h=Math.round(size*(head?1:1.25))*2;
  return mountStcAI(null,{current:{mood:"idle",expression}},{width:w,height:h,frame:head?"head":"body",still:true});}));
 return stills.get(k);
}
const Fallback=({head})=> <img className="akx-fallback" src={head?"/akbot/head.webp":"/akbot/front.webp"} alt="" draggable="false"/>;

function AkStill({size,expression,className}){
 const [url,setUrl]=useState(null),head=size<=60;
 useEffect(()=>{let dead=false;stillOf(size,expression).then(u=>{if(!dead)setUrl(u);}).catch(()=>{});return()=>{dead=true;};},[size,expression]);
 return <span className={`akb3d akx3 is-still ${head?"is-head":""} ${className}`} style={{"--akb3d-size":`${size}px`}} aria-hidden="true">
  {url?<img src={url} alt=""/>:<Fallback head={head}/>}
 </span>;
}
export default function AkBot3D({size=150,mood="idle",expression="happy",wave=false,spin=false,level=null,still=false,gesture=null,side=-1,className=""}){
 if(still)return <AkStill size={size} expression={expression} className={className}/>;
 return <AkLive size={size} mood={mood} expression={expression} wave={wave} spin={spin} level={level} gesture={gesture} side={side} className={className}/>;
}
function AkLive({size,mood,expression,wave,spin,level,gesture,side,className}){
 const host=useRef(null),live=useRef({}),head=size<=60;
 const [ready,setReady]=useState(false);
 live.current={mood,expression,wave,spin,level,gesture,side};
 useEffect(()=>{
  let stop=()=>{},dead=false;
  import("./stcai-scene").then(({mountStcAI})=>{if(dead||!host.current)return;
   try{stop=mountStcAI(host.current,live,{width:size,height:Math.round(size*(head?1:1.25)),frame:head?"head":"body"});setReady(true);}catch{}}).catch(()=>{});
  return()=>{dead=true;stop();setReady(false);};
 },[size,head]);
 return <span className={`akb3d akx3 is-${mood} ${head?"is-head":""} ${ready?"is-ready":""} ${className}`} style={{"--akb3d-size":`${size}px`}} aria-hidden="true">
  {!ready&&<Fallback head={head}/>}
  <span ref={host} className="akb3d-canvas"/>
 </span>;
}
