"use client";
import AkBot3D from "./AkBot3D";
/* Older call sites: same stc AI character (see AkBot3D). Kept so every place shows one consistent character. */
export default function AkBot({size=96,track=true,wave=false,spin=false,expression="happy",pose="front",className=""}){
 return <AkBot3D size={size} expression={expression} wave={wave} spin={spin} pose={pose} still={size<=60&&!wave&&!spin} className={`akb-bot ${className}`}/>;
}
