import {deviceShop,buyable} from "./device-offers";
import {syncStockAlerts} from "./support-store";
/* Waiting "notify me" requests become "Back in stock" once the captured catalogue shows that colour/storage again. */
export async function syncStock(){
 const {devices}=await deviceShop();
 return syncStockAlerts(row=>buyable(devices.find(d=>d.route===row.route)?.capacities.find(c=>c.label===row.capacity)?.colours.find(c=>c.name===row.colour)?.status));
}
