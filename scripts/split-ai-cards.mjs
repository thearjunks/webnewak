import fs from "node:fs/promises";
const file=await fs.readFile("app/components/AiExperience.js","utf8");
const cards=file.slice(file.indexOf("function SourceCards("),file.indexOf("function SessionExpired(")).replace("function ResultCards(","export default function ResultCards(");
await fs.writeFile("app/components/AiResults.js",'"use client";\nimport {useState} from "react";\n'+cards);
