// Local preview flows are retained, but can never authenticate or charge real production customers.
// A production build (next start) runs the preview journeys only when the machine explicitly opts in with
// PREVIEW_TRANSACTIONS=enabled in .env.local (approved by the project owner for this local PC, 9 Nov 2026).
// Real deployments must not set it; they need the approved stc identity, order and payment services instead
// (docs/PRODUCTION-INTEGRATIONS.md).
export const previewTransactionsEnabled=()=>process.env.NODE_ENV!=="production"||process.env.PREVIEW_TRANSACTIONS==="enabled";
export function requireDemoEnvironment(){
 if(!previewTransactionsEnabled())throw Object.assign(new Error("Verified production identity and checkout services are not connected. Please use the official stc channel."),{status:503});
}
