import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const root = process.cwd();
const targets = ["iphone-duo-form", "iphone-18-series", "traveler-sim", "survey", "e-store--grid--display", "foooz"]
  .flatMap(slug => ["en", "ar"].map(lang => `${lang}--${slug}.json`));
const routesPath = path.join(root, "data", "routes.json");
const routes = JSON.parse(await fs.readFile(routesPath, "utf8"));
const allRoutes = new Set(routes.map(route => route.path));
for (const file of targets) allRoutes.add(`/${file.replace(/\.json$/, "").replaceAll("--", "/")}`);
const assetMap = new Map();

function asset(raw, base = "https://www.stc.com.kw/") {
  let url;
  try { url = new URL(raw.replaceAll("&amp;", "&"), base); } catch { return raw; }
  if (/^\/STCForward\.woff2?$/.test(url.pathname)) return "/fonts/STCForward_Regular-s.2jbco29n2ovmj.woff2";
  if (!["www.stc.com.kw", "cws.stc.com.kw"].includes(url.hostname) || !/\.(avif|webp|png|jpe?g|gif|svg|ico|woff2?|ttf|otf|mp4|html?|css)$/i.test(url.pathname)) return raw;
  const local = /\.(woff2?|ttf|otf)$/i.test(url.pathname)
    ? `/fonts/${path.basename(url.pathname)}`
    : url.hostname === "www.stc.com.kw" ? url.pathname : `/media/cws${url.pathname}`;
  assetMap.set(url.href, local);
  return local;
}

function cleanHtml(html, base = "https://www.stc.com.kw/", document = false) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, match => document ? match : "")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, "")
    .replace(/\snonce="[^"]*"/g, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\b(src|srcset)="([^"]+)"/g, (match, key, value) => `${key}="${value.split(",").map(item => {
      const [url, ...tail] = item.trim().split(/\s+/);
      return [asset(url, base), ...tail].join(" ");
    }).join(",")}"`)
    .replace(/url\((['"]?)([^)'"]+)\1\)/g, (match, quote, url) => `url(${quote}${asset(url, base)}${quote})`)
    .replace(/href="([^"]+)"/g, (match, value) => {
      const cleaned = value.replaceAll("&amp;", "&");
      if (/^(tel:|mailto:|#)/.test(cleaned)) return match;
      if (/\.(?:css|woff2?|ttf|otf)(?:\?|$)/i.test(cleaned)) return `href="${asset(cleaned, base)}"`;
      try {
        const url = new URL(cleaned, base);
        const pathname = url.pathname.replace(/\/$/, "");
        if (url.hostname === "www.stc.com.kw") {
          if (allRoutes.has(pathname)) return `href="${pathname}${url.search}${url.hash}"`;
          const lang = pathname.split("/").find(part => part === "en" || part === "ar") || "en";
          if (/\/product\//.test(pathname)) return `href="/${lang}/e-store"`;
          if (/\/voucher$/.test(pathname)) return `href="/${lang}/voucher"`;
          return `href="/${lang}"`;
        }
        if (value.startsWith("/")) return `href="${url.href}" data-official-link="true" target="_blank" rel="noopener noreferrer"`;
      } catch {}
      return match;
    })
    .replace(/loading="lazy"/g, 'loading="eager"');
}

function records(scripts) {
  let text = "";
  for (const script of scripts || []) {
    try {
      const item = JSON.parse(script.slice(19, -1));
      if (item[0] === 1) text += item[1];
    } catch {}
  }
  const output = {};
  for (const line of text.split("\n")) {
    const index = line.indexOf(":");
    try { output[line.slice(0, index)] = JSON.parse(line.slice(index + 1)); } catch {}
  }
  return output;
}

async function pack(capture) {
  const cssPaths = [];
  for (const sheet of capture.css || []) {
    const css = (sheet.text || "").replace(/url\((['"]?)([^)'"]+)\1\)/g, (match, quote, url) => `url("${asset(url, sheet.href || capture.source)}")`);
    if (!css) continue;
    const name = `${crypto.createHash("sha256").update(css).digest("hex").slice(0, 16)}.css`;
    await fs.writeFile(path.join(root, "public", "styles", name), css);
    cssPaths.push(`/styles/${name}`);
  }
  const actionLinks = [];
  const walk = value => {
    if (!value || typeof value !== "object") return;
    if (typeof value.href === "string" && typeof (value.text || value.title || value.label) === "string") actionLinks.push({ text: value.text || value.title || value.label, href: value.href });
    for (const nested of Object.values(value)) if (nested && typeof nested === "object") walk(nested);
  };
  walk(records(capture.scripts));
  return {
    title: capture.title,
    lang: capture.lang,
    dir: capture.dir,
    htmlClass: capture.htmlClass,
    header: cleanHtml(capture.header || "", capture.source),
    footer: cleanHtml(capture.footer || "", capture.source),
    mainClass: capture.mainClass,
    wrapperClass: capture.wrapperClass,
    sections: capture.sections.map(section => cleanHtml(section, capture.source)).filter(Boolean),
    cssPaths,
    actionLinks,
    gnl: null,
    legacyNav: capture.legacyNav,
  };
}

const integrated = [];
for (const file of targets) {
  const capturePath = path.join(root, "reference", "pages", file);
  const capture = JSON.parse(await fs.readFile(capturePath, "utf8"));
  const routePath = `/${file.replace(/\.json$/, "").replaceAll("--", "/")}`;
  await fs.writeFile(path.join(root, "data", file), JSON.stringify(await pack(capture)));
  if (!routes.some(route => route.path === routePath)) routes.push({ path: routePath, title: capture.title });
  integrated.push(routePath);
}
await fs.writeFile(routesPath, `${JSON.stringify(routes)}\n`);

const failures = [];
let cursor = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  for (;;) {
    const item = [...assetMap][cursor++];
    if (!item) return;
    const [url, local] = item;
    const destination = path.join(root, "public", local);
    try { await fs.access(destination); continue; } catch {}
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      const isHtml = /\.html?$/i.test(new URL(url).pathname);
      const isCss = /\.css$/i.test(new URL(url).pathname);
      if (!response.ok || (!isHtml && response.headers.get("content-type")?.includes("text/html"))) throw new Error(`${response.status} ${response.headers.get("content-type")}`);
      let bytes = Buffer.from(await response.arrayBuffer());
      if (isHtml) bytes = Buffer.from(cleanHtml(bytes.toString("utf8"), url, true));
      if (isCss) bytes = Buffer.from(bytes.toString("utf8").replace(/url\((['"]?)([^)'"]+)\1\)/g, (match, quote, nested) => `url("${asset(nested, url)}")`));
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.writeFile(destination, bytes);
    } catch (error) {
      failures.push({ url, local, error: error.message });
    }
  }
}));

await fs.writeFile(path.join(root, "reference", "manual-crawl", "missing-batch-assets.json"), JSON.stringify({ assets: assetMap.size, failures }, null, 2));
console.log(JSON.stringify({ integrated, assets: assetMap.size, failedAssets: failures.length }));
