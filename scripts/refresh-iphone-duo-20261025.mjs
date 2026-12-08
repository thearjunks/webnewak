import fs from "node:fs/promises";

const capturedAt = "2026-10-25T00:00:00.000+03:00";
const base = "reference/iphone-duo-20261025";
const read = async (file) => JSON.parse(await fs.readFile(file, "utf8"));
const write = async (file, value) => fs.writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
const responseFromNetwork = async (file) => {
  const rows = await read(`${base}/${file}`);
  const row = rows.find((item) => item.body?.body);
  if (!row) throw new Error(`No captured response body in ${file}`);
  return { url: row.url, status: row.status, data: JSON.parse(row.body.body) };
};
const variantsFrom = (response) => {
  const detail = response.data.content.find((item) => item.type === "StcB2cDeviceDetail");
  const config = detail.content.rightComponent.find((item) => item.type === "StcCwsColorAndCapacityRevamp").content;
  return config.capacity.flatMap((capacity) => capacity.colors.map((color) => ({
    capacity: capacity.capacity,
    unit: capacity.unit,
    itemCode: color.itemCode,
    colorName: color.colorName,
    colorCode: color.colorCode,
    available: color.available,
    preorder: color.preorder,
    qty: color.qty,
    standalonePrice: color.standalonePrice,
    imageUrl: color.thumbs?.[0] || "",
  })));
};

const enPhone = await responseFromNetwork("en-iphone-duo-network.json");
const enCase = await responseFromNetwork("en-duo-case-network.json");
const arCase = await responseFromNetwork("ar-duo-case-network.json");
const oldArPhone = await read("reference/plans/products/ar--product--SMARTPHONE--iphone-duo.json");
const arPhoneData = structuredClone(oldArPhone.responses[0].data);
const arDetail = arPhoneData.content.find((item) => item.type === "StcB2cDeviceDetail");
const arConfig = arDetail.content.rightComponent.find((item) => item.type === "StcCwsColorAndCapacityRevamp").content;
const enDetail = enPhone.data.content.find((item) => item.type === "StcB2cDeviceDetail");
const enConfig = enDetail.content.rightComponent.find((item) => item.type === "StcCwsColorAndCapacityRevamp").content;
arConfig.capacity = structuredClone(enConfig.capacity);
arConfig.itemGroup = "iPhone_Duo";
arPhoneData.content[0].content.items.at(-1).href = "/product/SMARTPHONE/iPhone_Duo";
const arPhone = { url: enPhone.url, status: 200, data: arPhoneData };

const captures = [
  ["en", "SMARTPHONE", "iphone-duo", enPhone],
  ["ar", "SMARTPHONE", "iphone-duo", arPhone],
  ["en", "ACCESSORY", "iphone-duo-case", enCase],
  ["ar", "ACCESSORY", "iphone-duo-case", arCase],
];
for (const [lang, type, slug, response] of captures) {
  await write(`reference/plans/products/${lang}--product--${type}--${slug}.json`, {
    path: `/${lang}/product/${type}/${slug}`,
    source: `https://www.stc.com.kw/${lang}/product/${type}/${slug}`,
    capturedAt,
    status: "captured",
    variants: variantsFrom(response),
    responses: [response],
  });
}

const catalogue = await read("data/ai/catalog.json");
const phone = catalogue.devices.find((item) => item.id === "live_1_iphone-duo");
Object.assign(phone, {
  status: "LISTED",
  internalStatus: "ACTIVE",
  availability: "OUT_OF_STOCK",
  label: "new",
  itemGroup: "iPhone_Duo",
  description: "A new iPhone enters the fold, opening up more ways to watch, create, multitask and enjoy everything you love.",
  descriptionAr: "جيل جديد من iPhone يدخل عالم الأجهزة القابلة للطي، ويفتح لك طرقاً أكثر للمشاهدة والإبداع وإنجاز مهامك والاستمتاع بكل ما تحب.",
  startPrice: "From KD30 /mo",
  price: "From KD30 /mo",
  zeedPrice: "Zeed KD28 /mo",
  cashPrice: "",
  detailCashOfferPrice: "",
  storage: "256 GB, 512 GB, 1 TB, 2 TB",
  colors: "Night sky, Star white",
  display: "7.6 Inches",
  processor: "A20 Pro chip",
  camera: "48MP + 48MP",
  selfie: "12MP",
  battery: "44 Hours",
  network: "5G",
  features: ["Plan: From KD30 /mo", "Zeed 0%: Zeed KD28 /mo", "Storage: 256 GB, 512 GB, 1 TB, 2 TB", "Status: Out of stock"],
  keywords: ["apple", "iphone duo", "smartphone", "new", "foldable", "5g", "night sky", "star white"],
});
let duoCase = catalogue.devices.find((item) => item.id === "live_accessory_iphone-duo-case");
if (!duoCase) {
  duoCase = { id: "live_accessory_iphone-duo-case" };
  catalogue.devices.unshift(duoCase);
}
Object.assign(duoCase, {
  no: "109",
  status: "LISTED",
  internalStatus: "ACTIVE",
  availability: "OUT_OF_STOCK",
  label: "new",
  category: "ACCESSORY",
  brand: "Apple",
  deviceName: "iPhone Duo Folio with Kickstand",
  itemGroup: "iPhone_Duo_Case",
  title: "iPhone Duo Folio with Kickstand",
  titleAr: "حافظة iPhone Duo مع مسند",
  description: "A sleek, thoughtfully designed folio that keeps your iPhone Duo protected while adapting effortlessly to work, entertainment and everyday moments.",
  descriptionAr: "حافظة أنيقة ومصممة خصيصاً لتحمي iPhone Duo وتتكيف بسهولة مع العمل والترفيه ولحظات الاستخدام اليومي.",
  price: "Price: KD 23",
  startPrice: "",
  zeedPrice: "",
  cashPrice: "Price: KD 23",
  detailCashOfferPrice: "23",
  storage: "",
  colors: "Taupe, Navy Blue",
  display: "",
  processor: "",
  camera: "",
  selfie: "",
  battery: "",
  network: "",
  compatibility: "iPhone Duo",
  material: "Custom TechWoven technical fabric",
  url: "https://www.stc.com.kw/en/product/ACCESSORY/iphone-duo-case",
  urlAr: "https://www.stc.com.kw/ar/product/ACCESSORY/iphone-duo-case",
  imageUrl: "https://cws.stc.com.kw/sites/stc/en_US/Duo 300x300 - 700x700 - 20_10_2026_700x700 3.avif",
  features: ["Cash: KD 23", "Colors: Taupe, Navy Blue", "Compatibility: iPhone Duo", "Status: Out of stock"],
  keywords: ["apple", "iphone duo folio", "iphone duo case", "kickstand", "accessory", "taupe", "navy blue", "techwoven"],
});
catalogue.generatedAt = capturedAt;
catalogue.summary.devices = catalogue.devices.length;
await write("data/ai/catalog.json", catalogue);

const images = await read("data/ai/device-images.json");
images["live_1_iphone-duo"] = "/media/cws/sites/stc/en_US/iPhone_duo_Sky_image-700x7006.avif";
images["live_accessory_iphone-duo-case"] = "/media/cws/sites/stc/en_US/Duo%20300x300%20-%20700x700%20-%2020_10_2026_700x700%203.avif";
await write("data/ai/device-images.json", images);

console.log({ devices: catalogue.devices.length, phone: phone.label, phoneAvailability: phone.availability, casePrice: duoCase.cashPrice });
