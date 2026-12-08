import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const data = path.resolve("data");
const db = new DatabaseSync(path.join(data, "website.sqlite"));
const jsonNames = dir => fs.readdirSync(path.join(data, dir)).filter(n => n.endsWith(".json"));
const files = [
  ...jsonNames("").filter(n => /^(en|ar|business)(--|\.json)|^routes\.json$/.test(n)),
  ...["ai", "catalogue", "pdp"].flatMap(dir => jsonNames(dir)
    .filter(n => n !== "knowledge-sync-history.json").map(n => dir + "/" + n))
];
db.exec(`BEGIN IMMEDIATE;
  CREATE TABLE IF NOT EXISTS content (name TEXT PRIMARY KEY, json TEXT NOT NULL CHECK(json_valid(json)), modified REAL NOT NULL);
  CREATE TABLE IF NOT EXISTS pages (path TEXT PRIMARY KEY, language TEXT NOT NULL, title TEXT, capture TEXT, local INTEGER NOT NULL DEFAULT 0);
  DELETE FROM pages; DELETE FROM content;`);
try {
  const insert = db.prepare("INSERT INTO content VALUES (?,?,?)");
  for (const name of files) {
    const file = path.join(data, name);
    insert.run(name, fs.readFileSync(file,"utf8"), fs.statSync(file).mtimeMs);
  }
  const read = name => JSON.parse(db.prepare("SELECT json FROM content WHERE name=?").get(name).json);
  const add = db.prepare("INSERT OR REPLACE INTO pages VALUES (?,?,?,?,0)");
  for (const page of read("catalogue/pages.json")) add.run(page.path, page.language || page.path.split("/")[1], page.title || "", JSON.stringify(page));
  const local = db.prepare("INSERT INTO pages VALUES (?,?,?,NULL,1) ON CONFLICT(path) DO UPDATE SET local=1,title=coalesce(nullif(excluded.title,''),pages.title)");
  const mark = (url,title="") => {
    const lang=url.match(/^\/(?:business\/)?(en|ar)(?:\/|$)/)?.[1];
    if(lang)local.run(url,lang,title);
  };
  for(const route of read("routes.json")) mark(route.path,route.title);
  for(const device of read("ai/catalog.json").devices) for(const url of [device.url,device.urlAr]) if(url)mark(new URL(url,"https://www.stc.com.kw").pathname,device.title);
  if(fs.existsSync(".next/prerender-manifest.json")) for(const url of Object.keys(JSON.parse(fs.readFileSync(".next/prerender-manifest.json")).routes))mark(url);
  if(db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok") throw Error("Website database failed integrity check");
  db.exec("COMMIT");
  console.log(files.length,"source files",db.prepare("SELECT count(*) paths,sum(local) local,sum(capture IS NOT NULL) captured FROM pages").get());
} finally { db.close(); }
