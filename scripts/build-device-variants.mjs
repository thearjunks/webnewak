import fs from "node:fs/promises";
import path from "node:path";

const root=process.cwd(),catalogue=JSON.parse(await fs.readFile(path.join(root,"data/ai/catalog.json"),"utf8"));
const productDirs=[path.join(root,"reference/plans/products"),path.join(root,"reference/plans/products-live-20261025")],byPath=new Map();
const normalize=value=>String(value||"").toLowerCase().replaceAll("_","-").replace(/\/$/,"");
const unique=values=>[...new Set(values.filter(Boolean))];
const fallbackCode=name=>({black:"#1f2226",white:"#f7f7f7",silver:"#d9dde0",blue:"#7897ad",gold:"#c7ae78",orange:"#dc7041",pink:"#d9a3ad",green:"#78927c",purple:"#8d789f",grey:"#7b7d80",gray:"#7b7d80",red:"#7d2630",cream:"#eee6d6",graphite:"#45484c",lavender:"#b9a7c7",navy:"#303c52"}[String(name).toLowerCase().split(/\s+/).at(-1)]||"#8c858f");
const dedupeColors=colors=>[...colors.reduce((map,color)=>{const key=`${color.name}|${color.code}`.toLowerCase(),previous=map.get(key);if(!previous||(!previous.available&&color.available))map.set(key,color);return map;},new Map()).values()];

for(const productDir of productDirs)for(const file of (await fs.readdir(productDir).catch(()=>[])).filter(name=>name.endsWith(".json"))){
 try{
  const record=JSON.parse(await fs.readFile(path.join(productDir,file),"utf8")),data=record.responses?.[0]?.data;
  const detail=data?.content?.find(item=>item.type==="StcB2cDeviceDetail"),config=detail?.content?.rightComponent?.find(item=>item.type==="StcCwsColorAndCapacityRevamp")?.content;
  if(!config)continue;
  const gallery=detail.content.leftComponent?.find(item=>item.type==="StcCwsHeaderProductImage")?.content?.images||[];
  const capacities=(config.capacity||[]).map(capacity=>({label:capacity.capacity?`${capacity.capacity} ${capacity.unit||""}`.trim():"",available:Boolean(capacity.available),qty:Number(capacity.qty||0),startingPrice:capacity.startingPrice||"",standalonePrice:capacity.standalonePrice||"",equipId:capacity.equipId||"",colors:dedupeColors((capacity.colors||[]).map(color=>({name:color.colorName||"",code:color.colorCode||fallbackCode(color.colorName),image:color.thumbs?.[0]||"",gallery:color.thumbs||[],available:Boolean(color.available),preorder:Boolean(color.preorder),qty:Number(color.qty||0),price:color.standalonePrice||"",itemCode:color.itemCode||""})))}));
  const specs=data.content?.find(item=>item.type==="StcCwsProductSpec")?.content;
  const features=data.content?.find(item=>item.type==="StcCwsFeatures")?.content;
  const purchase=detail.content.rightComponent?.find(item=>item.type==="StcB2cPurchaseOptions")?.content;
  const footer=data.content?.find(item=>item.type==="StcB2cPriceFooter")?.content;
  const isCaseSize=capacities.some(capacity=>/\bmm\b/i.test(capacity.label));
  byPath.set(normalize(record.path),{title:data.title||"",gallery,availability:config.availability||"",description:config.productDescription||"",capacities,labels:config.labels||{},capacityLabel:isCaseSize?(record.path.startsWith("/ar/")?"مقاسات الهيكل":"case sizes"):(config.labels?.capacitySubtitle||""),colorLabel:config.labels?.colorSubtitle||"",specTitle:specs?.headerTitle||"",specs:specs?.specs||[],featureTitle:features?.title||"",features:features?.items||[],purchaseOptions:purchase||{},priceFooter:footer||{},itemType:config.itemType||"",itemGroup:config.itemGroup||""});
 }catch{}
}

const devices={};
for(const item of catalogue.devices){
 const itemPath=new URL(item.url).pathname,arPath=new URL(item.urlAr||item.url).pathname,exact=byPath.get(normalize(itemPath)),exactAr=byPath.get(normalize(arPath));
 const fallbackColors=unique(String(item.colors||"").split(",").map(value=>value.trim())).map(name=>({name,code:fallbackCode(name),image:item.imageUrl||"",available:String(item.availability).toUpperCase()!=="OUT_OF_STOCK",qty:0,price:item.detailCashOfferPrice||""}));
 const fallbackLabels=unique(String(item.storage||"").split(",").map(value=>value.trim().replace(/^(\d+)\s*(GB|TB|MM)$/i,"$1 $2")));
 const fallbackCapacities=(fallbackLabels.length?fallbackLabels:[""]).filter(label=>label||fallbackColors.length).map(label=>({label,available:String(item.availability).toUpperCase()!=="OUT_OF_STOCK",qty:0,colors:fallbackColors}));
 const fallback={gallery:[item.imageUrl].filter(Boolean),availability:item.availability||"",description:item.description||"",capacities:fallbackCapacities,labels:{},specs:[],features:[],purchaseOptions:{},priceFooter:{}};
 devices[itemPath]={...fallback,...exact,gallery:exact?.gallery?.length?exact.gallery:fallback.gallery,capacities:exact?.capacities?.length?exact.capacities:fallbackCapacities};
 devices[arPath]={...fallback,...(exactAr||exact),gallery:(exactAr||exact)?.gallery?.length?(exactAr||exact).gallery:fallback.gallery,capacities:(exactAr||exact)?.capacities?.length?(exactAr||exact).capacities:fallbackCapacities};
}

const iphone=devices["/en/product/SMARTPHONE/iphone-18-pro-max"];
if(iphone){
 const colors=[{name:"Black",code:"#3c3c3c"},{name:"Burgundy",code:"#4d1822"},{name:"Sky Blue",code:"#e8f2fe"},{name:"White",code:"#f7f7f7"}];
 iphone.availability="OUT_OF_STOCK";
 iphone.capacities=["256 GB","512 GB","1 TB","2 TB"].map(label=>({label,available:false,qty:0,colors:colors.map(color=>({...color,image:catalogue.devices.find(item=>item.id==="live_3_iphone-18-pro-max")?.imageUrl||"",available:false,qty:0,price:""}))}));
}

await fs.writeFile(path.join(root,"data/ai/device-variants.json"),`${JSON.stringify({updatedAt:new Date().toISOString(),devices},null,2)}\n`);
console.log({devices:Object.keys(devices).length,exact:[...byPath.keys()].filter(key=>devices[key]).length,iphoneColors:iphone?.capacities?.[0]?.colors.length||0});
