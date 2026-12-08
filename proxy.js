import {createHash,timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";

const matches=(actual,expected)=>timingSafeEqual(
 createHash("sha256").update(actual).digest(),
 createHash("sha256").update(expected).digest()
);

export function proxy(request){
 if(process.env.SITE_ACCESS_REQUIRED!=="1")return NextResponse.next();
 const username=process.env.SITE_ACCESS_USERNAME;
 const password=process.env.SITE_ACCESS_PASSWORD;
 if(!username||!password)return new Response("Site access is not configured.",{status:503,headers:{"Cache-Control":"no-store"}});
 const header=request.headers.get("authorization")||"";
 let supplied="";
 if(header.startsWith("Basic ")){
  try{supplied=Buffer.from(header.slice(6),"base64").toString("utf8");}catch{}
 }
 if(!matches(supplied,`${username}:${password}`))return new Response("Authentication required.",{
  status:401,
  headers:{"WWW-Authenticate":"Basic realm=\"stc preview\", charset=\"UTF-8\"","Cache-Control":"no-store"}
 });
 const headers=new Headers(request.headers);
 headers.delete("authorization");
 return NextResponse.next({request:{headers}});
}

export const config={matcher:"/:path*"};
