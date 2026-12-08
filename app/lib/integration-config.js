import fs from "node:fs";
import path from "node:path";
import {integrationCapabilities} from "./stc-integrations";

const present=name=>Boolean(String(process.env[name]||"").trim());

export function integrationStatus(){
 const catalogue=path.join(process.cwd(),"data","ai","catalog.json");
 const external=integrationCapabilities();
 return {
  assistant:{openai:present("OPENAI_API_KEY"),model:process.env.AI_MODEL||"gpt-6.1-sol",catalogue:fs.existsSync(catalogue)},
  liveData:{cms:external.cms,products:external.products},
  customer:{account:external.account,eligibility:external.eligibility},
  handoff:{crm:external.crm},
  voice:{realtime:present("OPENAI_API_KEY")&&present("OPENAI_REALTIME_MODEL"),transport:"WebRTC GA client secret"},
  analytics:{ga4:present("NEXT_PUBLIC_GA4_ID"),contentsquare:present("NEXT_PUBLIC_CONTENTSQUARE_TAG_ID"),adjust:present("NEXT_PUBLIC_ADJUST_APP_TOKEN")&&present("NEXT_PUBLIC_ADJUST_EVENT_TOKENS")},
  monitoring:{endpoint:present("MONITORING_WEBHOOK_URL")},
 };
}

export function publicIntegrationStatus(){
 const status=integrationStatus();
 return {...status,assistant:{...status.assistant,model:undefined}};
}
