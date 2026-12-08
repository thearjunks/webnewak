import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const ref = path.join(root, "reference", "youth-pages-20261025");
const mediaRoot = path.join(root, "public", "media", "youth");
await fs.mkdir(mediaRoot, {recursive: true});

const assetMap = new Map();
async function localAsset(url) {
  if (!url) return "";
  if (assetMap.has(url)) return assetMap.get(url);
  const parsed = new URL(url);
  const basename = decodeURIComponent(path.basename(parsed.pathname)).replace(/[^\p{L}\p{N}._-]+/gu, "-");
  const folder = parsed.pathname.includes("/desktop/") ? "desktop" : parsed.pathname.includes("/tablet/") ? "tablet" : "mobile";
  const relative = `/media/youth/${folder}/${basename}`;
  const destination = path.join(root, "public", ...relative.split("/").filter(Boolean));
  await fs.mkdir(path.dirname(destination), {recursive: true});
  try {
    await fs.access(destination);
  } catch {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Asset download failed ${response.status}: ${url}`);
    await fs.writeFile(destination, Buffer.from(await response.arrayBuffer()));
  }
  assetMap.set(url, relative);
  return relative;
}

for (const lang of ["en", "ar"]) {
  const shell = JSON.parse(await fs.readFile(path.join(root, "data", `${lang}--youth-postpaid-plans.json`), "utf8"));
  for (const link of shell.actionLinks || []) {
    if (/^https:\/\/www\.stc\.com\.kw\/(en|ar)\/(5g-advanced|youth-partners|youth-referral)/.test(link.href)) link.href = new URL(link.href).pathname;
  }
  await fs.writeFile(path.join(root, "data", `${lang}--youth-postpaid-plans.json`), JSON.stringify(shell, null, 2));

  for (const slug of ["youth-partners", "youth-referral"]) {
    const state = JSON.parse(await fs.readFile(path.join(ref, `${lang}--${slug}-state.json`), "utf8"));
    const source = state.content[slug].data;
    const blocks = source.content || [];
    const hero = blocks.find(block=>block.type === "StcCwsHeaderHero")?.content?.image || {};
    const page = {
      title: source.title,
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      htmlClass: "",
      header: "",
      footer: "",
      mainClass: "",
      wrapperClass: "",
      sections: [],
      cssPaths: [],
      actionLinks: [],
      gnl: null,
      legacyNav: null,
      youthExperience: {
        kind: slug === "youth-partners" ? "partners" : "referral",
        title: source.title,
        description: source.description,
        hero: {
          mobile: await localAsset(hero.src),
          desktop: await localAsset(hero.desktop || hero.src),
          tablet: await localAsset(hero.tablet || hero.desktop || hero.src)
        }
      }
    };
    if (slug === "youth-partners") {
      const video = blocks.find(block=>block.type === "StcCwsEmbedIframe")?.content || {};
      page.youthExperience.video = {title: video.title, src: video.iframe?.src};
    } else {
      const htmlBlocks = blocks.filter(block=>block.type === "StcCwsB2CHTML");
      const form = blocks.find(block=>block.type === "StcCwsGenericForm")?.content || {};
      const faq = blocks.find(block=>block.type === "StcCwsEmbedFaq")?.content || {};
      page.youthExperience.intro = htmlBlocks[0]?.content?.text || "";
      page.youthExperience.about = htmlBlocks[1]?.content?.text || "";
      page.youthExperience.form = {
        button: form.buttonLabel,
        fields: (form.form || []).map(field=>({label: field.fieldName, type: field.fieldType, placeholder: field.placeHolder, required: field.isMandatory === "true"})),
        success: {title: form.onSuccess?.title, description: form.onSuccess?.description}
      };
      page.youthExperience.faqTitle = faq.title;
      page.youthExperience.faqIcon = await localAsset(faq.image?.src);
      page.youthExperience.faqs = faq.items || [];
    }
    await fs.writeFile(path.join(root, "data", `${lang}--${slug}.json`), JSON.stringify(page, null, 2));
  }
}

const routesPath = path.join(root, "data", "routes.json");
const routes = JSON.parse(await fs.readFile(routesPath, "utf8"));
const additions = [
  {path: "/en/youth-partners", title: "Exclusive partners"},
  {path: "/ar/youth-partners", title: "شركاء حصريين"},
  {path: "/en/youth-referral", title: "youth all the way"},
  {path: "/ar/youth-referral", title: "youth للآخر"}
];
for (const addition of additions) if (!routes.some(route=>route.path === addition.path)) routes.push(addition);
routes.sort((a,b)=>a.path.localeCompare(b.path));
await fs.writeFile(routesPath, JSON.stringify(routes, null, 2));
console.log(`Integrated ${additions.length} youth routes and ${assetMap.size} source assets.`);
