import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {searchHybridKnowledge} from "../app/lib/human-hybrid-search.js";

test("SQL keyword and vector results both return linked public evidence",async()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE documents (id TEXT PRIMARY KEY, lang TEXT, title TEXT, url TEXT, kind TEXT, category TEXT, excerpt TEXT, details TEXT, embedding BLOB); CREATE VIRTUAL TABLE documents_fts USING fts5(id UNINDEXED,title,body)");
 const add=(id,title,body,vector)=>{db.prepare("INSERT INTO documents VALUES (?,?,?,?,?,?,?,?,?)").run(id,"en",title,`/en/${id}`,"page","Website",body,"{}",Buffer.from(Float32Array.from(vector).buffer));db.prepare("INSERT INTO documents_fts VALUES (?,?,?)").run(id,title,body);};
 add("civil","Update Civil ID","Authenticate through Kuwait Mobile ID",[1,0]);
 add("esim","Activate eSIM","Use the QR code for activation",[0,1]);
 const rows=await searchHybridKnowledge("Where can I update my civil ID?","en",2,{db,embed:async()=>[[1,0]]});
 assert.equal(rows[0].id,"civil");assert.equal(rows[0].url,"/en/civil");
 const semantic=await searchHybridKnowledge("identity document","en",2,{db,embed:async()=>[[1,0]]});
 assert.equal(semantic[0].id,"civil");
 db.close();
});
