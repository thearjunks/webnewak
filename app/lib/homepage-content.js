import fs from "node:fs/promises";
import path from "node:path";

// This adapter only reads the public, captured catalogue. It does not request
// account data or infer live stock, eligibility, discounts or popularity.
const clean = value => String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
const attr = (html, name) => clean(String(html).match(new RegExp(`\\b${name}=["']([^"']*)["']`, "i"))?.[1]);
const anchors = html => [...String(html || "").matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(match => ({ attributes: match[1], html: match[2], href: attr(match[1], "href"), label: attr(match[1], "aria-label") }));
const imageIn = html => attr(String(html).match(/<img\b[^>]*>/i)?.[0] || "", "src");
const desktopImageIn = html => attr(String(html).match(/<source\b[^>]*>/i)?.[0] || "", "srcset") || imageIn(html);
const classText = (html, suffix) => clean(String(html).match(new RegExp(`<[^>]+class=["'][^"']*__${suffix}["'][^>]*>([\\s\\S]*?)<\\/`, "i"))?.[1]);
const json = filename => fs.readFile(path.join(process.cwd(), "data", filename), "utf8").then(JSON.parse);

export function localHomepageLink(value, lang = "en") {
  if (!value) return "";
  const url = new URL(String(value).trim(), "https://www.stc.com.kw");
  if (!["www.stc.com.kw", "stc.com.kw", "127.0.0.1", "localhost"].includes(url.hostname)) return "";
  let pathname = url.pathname.replace(/^\/stckw\/(en|ar)\//, `/${lang}/`).replace(/^\/(en|ar)(?=\/|$)/, `/${lang}`);
  if (pathname === `/${lang}/links` && url.searchParams.get("route") === "gnl") {
    pathname = `/${lang}/gnl`;
    url.searchParams.delete("route");
  }
  if (!pathname.startsWith(`/${lang}/`) && pathname !== `/${lang}`) pathname = `/${lang}${pathname}`;
  for (const key of [...url.searchParams.keys()]) if (key.startsWith("utm_")) url.searchParams.delete(key);
  return pathname + (url.searchParams.size ? `?${url.searchParams}` : "") + url.hash;
}

function localImage(value) {
  const image = String(value?.url || value || "").trim();
  return image.replace(/^https?:\/\/(?:www\.)?stc\.com\.kw/i, "").replace(/^https?:\/\/cws\.stc\.com\.kw/i, "/media/cws");
}

function planCard(plan, route, flow, lang) {
  const raw = plan.raw || {};
  const identity = plan.sourceId || plan.id;
  const href = `/${lang}/${route}?${new URLSearchParams({ plan: identity })}`;
  const amount = plan.price?.sellingPrice ?? plan.price?.value;
  return {
    id: plan.id, sourceId: identity, title: clean(plan.title), subtitle: clean(plan.subtitle),
    planType: clean(plan.planType), price: amount == null ? "" : String(amount),
    currency: clean(plan.price?.currency), priceLabel: clean(plan.price?.label || plan.price?.period),
    validity: clean(plan.validity?.label), badge: clean(raw.cardBadge),
    benefits: (raw.benefits?.length && raw.amount ? raw.benefits : raw.planDetails || plan.benefits || []).map(item => ({ label: clean(item.name || item.label), value: clean(item.value), icon: localImage(item.icon) })).filter(item => item.value && item.value !== "-"),
    services: (raw.freeServices || []).map(item => ({ title: clean(item.name), image: localImage(item.icon || item.thumbnail) })),
    href,
    buyHref: flow ? `/${lang}/gnl?${new URLSearchParams({ type: flow, plan: identity })}` : href,
    source: `/${lang}/${route}`,
  };
}

function createPlanGroups(plans, lang) {
  const ar = lang === "ar";
  const groups = [
    ["postpaid", ar ? "الدفع الآجل" : "Postpaid", "postpaid-plans", "post_voice"],
    ["prepaid", ar ? "الدفع المسبق" : "Prepaid", "prepaid-plans", "prep_voice"],
    ["internet", ar ? "إنترنت 5G" : "5G internet", "postpaid-internet-plans", "post_data"],
    ["home", ar ? "إنترنت منزلي" : "Home internet", "home-internet-5G-plans", ""],
    ["fiber", ar ? "فايبر" : "Fiber", "home-internet-Fiber-plans", ""],
  ];
  return groups.map(([id, title, route, flow]) => {
    const seen = new Set();
    const items = plans.filter(plan => plan.language === lang && plan.price && plan.planType !== "add-on" && plan.sources?.some(source => new URL(source.url).pathname === `/${lang}/${route}`))
      .filter(plan => route !== "prepaid-plans" || (plan.raw?.amount && plan.validity?.value === 1))
      .sort((a, b) => Number(a.price.sellingPrice ?? a.price.value) - Number(b.price.sellingPrice ?? b.price.value))
      .filter(plan => { const key = `${plan.title}|${plan.price.sellingPrice ?? plan.price.value}`; if (seen.has(key)) return false; seen.add(key); return true; })
      .map(plan => planCard(plan, route, flow, lang));
    return { id, title, href: `/${lang}/${route}`, items };
  });
}

function createDeviceGroups(home, devices, lang) {
  const categorySlugs = ["smartphone", "tablet", "router", "gamingconsole", "accessory"];
  return (home.deviceTabs || []).map((tab, index) => ({
    id: categorySlugs[index], title: tab.title, href: `/${lang}/e-store/grid/${categorySlugs[index]}`,
    items: anchors(tab.html).filter(anchor => /StcDeviceCard[^"']*__cardWrapper/.test(anchor.attributes)).map(anchor => {
      const href = localHomepageLink(anchor.href, lang);
      const device = devices.find(item => localHomepageLink(item.url, lang) === href) || {};
      return {
        id: device.id || href, href, title: clean(lang === "ar" ? device.titleAr || device.title : device.title) || classText(anchor.html, "modelBrand"),
        brand: clean(device.brand) || classText(anchor.html, "brand"), image: localImage(imageIn(anchor.html) || device.imageUrl),
        price: clean(device.startPrice || device.price), cashPrice: clean(device.cashPrice), zeedPrice: clean(device.zeedPrice),
        badge: classText(anchor.html, "badge") || clean(device.label),
        colors: [...anchor.html.matchAll(/background-color:\s*(rgb\([^)]+\)|#[\da-f]+)/gi)].map(match => match[1]),
        source: `/${lang}/e-store/grid/${categorySlugs[index]}`,
      };
    }),
  }));
}

/* Homepage promotional offers (captured website data). Shared by the homepage and the stc AI "best offers" strip. */
function mapOffers(home, lang) {
  return (home.offers || []).map((offer, index) => ({
    id: `offer-${index}`, title: clean(offer.highlightedTitle?.text || offer.title?.text),
    description: clean(offer.subTitle?.text || offer.description), eyebrow: clean(offer.overViewText?.text),
    image: localImage(offer.bgImage?.desktop || offer.bgImage?.src), mobileImage: localImage(offer.bgImage?.tablet || offer.bgImage?.src),
    href: localHomepageLink(offer.button?.href, lang), action: clean(offer.button?.text), source: `/${lang}`,
  }));
}
export async function getHomepageOffers(language = "en") {
  const lang = language === "ar" ? "ar" : "en";
  return mapOffers(await json(`${lang}.json`), lang).filter(offer => offer.title && offer.href && (offer.image || offer.mobileImage));
}

export async function getHomepageContent(language = "en", existingHome) {
  const lang = language === "ar" ? "ar" : "en", ar = lang === "ar";
  const [home, plans, catalogue, voucherCatalogue] = await Promise.all([
    existingHome || json(`${lang}.json`), json("catalogue/plans.json"), json("ai/catalog.json"), json(`ai/vouchers-${lang}.json`),
  ]);
  const sections = home.desktop.sections;
  const offers = mapOffers(home, lang);
  const slideNames = ar
    ? ["iPhone Duo", "iPhone 18 Pro", "Apple Watch", "AirPods", "بيتي 5G أمان", "TOD", "Galaxy Z series", "بطاقات الهدايا مع تالي", "باقات go مسبقة الدفع", "مكافآت قطاف", "باقات Always ON", "باقات FULL 5G", "باقات youth"]
    : ["iPhone Duo", "iPhone 18 Pro", "Apple Watch", "AirPods", "baity 5G aman", "TOD", "Galaxy Z series", "Gift cards with Taly", "go prepaid plans", "Qitaf rewards", "Always ON plans", "FULL 5G plans", "youth plans"];
  const heroSlides = anchors(sections[0]).filter(anchor => /StcCarouselHero/.test(anchor.attributes)).map((anchor, index) => ({
    id: `hero-${index}`, title: slideNames[index] || (ar ? "اكتشف المزيد" : "Explore more"),
    image: localImage(desktopImageIn(anchor.html)), mobileImage: localImage(imageIn(anchor.html)),
    href: localHomepageLink(anchor.href, lang), source: `/${lang}`,
  }));
  const categories = anchors(sections[6]).map((anchor, index) => ({
    id: `category-${index}`, title: clean(anchor.label), image: localImage(imageIn(anchor.html)),
    href: localHomepageLink(anchor.href, lang), source: `/${lang}`,
  }));
  const vouchers = {
    href: `/${lang}/voucher`, categories: voucherCatalogue.tabs,
    items: (home.vouchers?.items || []).map(item => {
      const full = voucherCatalogue.items.find(entry => entry.region?.regions?.some(region => String(region.brandId) === String(item.brandId))) || voucherCatalogue.items.find(entry => clean(entry.title).toLowerCase() === clean(item.title).toLowerCase());
      return { id: String(item.brandId), title: clean(item.title), category: item.category, image: localImage(item.cardImage), logo: localImage(full?.teaserImage), href: `/${lang}/voucher?${new URLSearchParams({ ...(full?.voucherGroupId ? { voucherGroupId: full.voucherGroupId } : {}), brandId: String(item.brandId), voucherName: item.title })}`, source: `/${lang}/voucher` };
    }),
  };
  const watch = sections[3], internet = sections[5];
  const banners = {
    watch: { title: clean(watch.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]), description: clean(watch.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1]), image: localImage(desktopImageIn(watch)), mobileImage: localImage(imageIn(watch)), href: `/${lang}/galaxy-watch-series`, source: `/${lang}` },
    internet: { title: ar ? "إنترنت يناسب حياتك" : "Internet that fits your life", description: ar ? "أي اتصال إنترنت يناسبك أكثر؟" : "Which internet connection suits you best?", image: localImage(desktopImageIn(internet)), mobileImage: localImage(imageIn(internet)), href: `/${lang}/compare-internet-solution`, source: `/${lang}` },
  };
  const quickActions = [
    { id: "quick-pay", title: ar ? "الدفع السريع" : "Quick Pay", href: `/${lang}/payment-channels`, icon: "payment" },
    { id: "new-line", title: ar ? "احصل على خط جديد" : "Get a new line", href: `/${lang}/gnl`, icon: "sim" },
    { id: "switch", title: ar ? "حوّل إلى stc" : "Switch to stc", href: `/${lang}/switch-to-stc`, icon: "switch" },
    { id: "vouchers", title: ar ? "بطاقات الهدايا" : "Gift cards", href: `/${lang}/voucher`, icon: "gift" },
  ];
  const help = [
    { id: "chat", title: ar ? "تحدث مع stc AI" : "Chat with stc AI", action: "chat", href: `/${lang}/ai-search` },
    { id: "help", title: ar ? "مركز المساعدة" : "Help center", href: `/${lang}/helpcenter` },
    { id: "stores", title: ar ? "اعثر علينا" : "Find a store", href: `/${lang}/find-us` },
    { id: "contact", title: ar ? "تواصل معنا" : "Contact us", href: `/${lang}/contact-us` },
  ];
  return { lang, heroSlides, offers, planGroups: createPlanGroups(plans.plans, lang), deviceGroups: createDeviceGroups(home, catalogue.devices, lang), vouchers, categories, banners, quickActions, help };
}
