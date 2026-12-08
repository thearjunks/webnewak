import fs from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

let database;
export async function readWebsiteContent(name) {
  const file = path.join(process.cwd(), "data", name + ".json");
  const stat = await fs.stat(file);
  try {
    database ||= new DatabaseSync(path.join(process.cwd(), "data", "website.sqlite"), {readOnly:true});
    const row = database.prepare("SELECT json FROM content WHERE name=? AND modified=?").get(name + ".json", stat.mtimeMs);
    if (row) return JSON.parse(row.json);
  } catch (error) {
    if (error.code !== "ERR_SQLITE_ERROR") throw error;
  }
  return JSON.parse(await fs.readFile(file, "utf8"));
}
