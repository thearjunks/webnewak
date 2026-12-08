const configured=(urlName,tokenName)=>Boolean(String(process.env[urlName]||"").trim()&&String(process.env[tokenName]||"").trim());
const endpoint=name=>{const value=String(process.env[name]||"").trim();if(!value)throw Object.assign(new Error(`${name} is not configured.`),{code:"NOT_CONFIGURED"});const url=new URL(value);if(url.protocol!=="https:"&&!(process.env.NODE_ENV!=="production"&&["127.0.0.1","localhost"].includes(url.hostname)))throw new Error(`${name} must use HTTPS.`);return url;};
const token=name=>{const value=String(process.env[name]||"").trim();if(!value)throw Object.assign(new Error(`${name} is not configured.`),{code:"NOT_CONFIGURED"});return value;};
const text=value=>String(value??"").replace(/[\x00-\x1f<>]/g," ").trim().slice(0,500);

async function call({urlName,tokenName,method="GET",query,body,idempotencyKey}){
 const url=endpoint(urlName);Object.entries(query||{}).forEach(([key,value])=>value!==undefined&&value!==""&&url.searchParams.set(key,text(value)));
 const headers={Accept:"application/json",Authorization:`Bearer ${token(tokenName)}`};
 if(body!==undefined)headers["Content-Type"]="application/json";
 if(idempotencyKey)headers["Idempotency-Key"]=text(idempotencyKey);
 const response=await fetch(url,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Object.assign(new Error(`Upstream ${urlName} request failed.`),{status:response.status,upstream:urlName});
 const type=response.headers.get("content-type")||"";if(!type.includes("application/json"))throw new Error(`Upstream ${urlName} returned a non-JSON response.`);
 return response.json();
}

export const integrationCapabilities=()=>({
 cms:configured("STC_CMS_API_URL","STC_CMS_API_TOKEN"),products:configured("STC_PRODUCT_API_URL","STC_PRODUCT_API_TOKEN"),account:configured("STC_ACCOUNT_API_URL","STC_ACCOUNT_API_TOKEN"),eligibility:configured("STC_ELIGIBILITY_API_URL","STC_ELIGIBILITY_API_TOKEN"),crm:configured("STC_CRM_API_URL","STC_CRM_API_TOKEN")
});

export const fetchCmsContent=({locale="en",modifiedSince=""}={})=>call({urlName:"STC_CMS_API_URL",tokenName:"STC_CMS_API_TOKEN",query:{locale:locale==="ar"?"ar":"en",modifiedSince}});
export const fetchProductAvailability=({locale="en",sku=""}={})=>call({urlName:"STC_PRODUCT_API_URL",tokenName:"STC_PRODUCT_API_TOKEN",query:{locale:locale==="ar"?"ar":"en",sku:text(sku)}});
export const fetchCustomerAccount=({customerRef,consentId})=>call({urlName:"STC_ACCOUNT_API_URL",tokenName:"STC_ACCOUNT_API_TOKEN",query:{customerRef:text(customerRef),consentId:text(consentId)}});
export const fetchCustomerEligibility=({customerRef,offerId,consentId})=>call({urlName:"STC_ELIGIBILITY_API_URL",tokenName:"STC_ELIGIBILITY_API_TOKEN",method:"POST",body:{customerRef:text(customerRef),offerId:text(offerId),consentId:text(consentId)}});

export async function handoffSupportTicket({ticket,request}){
 if(!integrationCapabilities().crm)return {status:"local",externalCaseId:null};
 const result=await call({urlName:"STC_CRM_API_URL",tokenName:"STC_CRM_API_TOKEN",method:"POST",idempotencyKey:ticket.id,body:{localTicketId:ticket.id,status:ticket.status,createdAt:ticket.createdAt,name:text(request.name),mobile:text(request.mobile),email:text(request.email),query:text(request.query),comments:text(request.comments),channel:"stc-ai"}});
 const externalCaseId=text(result.caseId||result.ticketId||result.id);if(!externalCaseId)throw new Error("CRM response did not include a case identifier.");
 return {status:"submitted",externalCaseId};
}
