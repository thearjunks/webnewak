import {publicIntegrationStatus} from "../../lib/integration-config";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(){
 const integrations=publicIntegrationStatus();
 const required=integrations.assistant.catalogue;
 return Response.json({status:required?"ok":"degraded",service:"stc-local-clone",time:new Date().toISOString(),integrations},{status:required?200:503,headers:{"Cache-Control":"no-store"}});
}
