import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";
const read=f=>fs.readFileSync(new URL("../"+f,import.meta.url));
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const ctx=vm.createContext({window:{}});
const pool=vm.runInContext(read("bank-300-v2.js").toString()+"\n"+read("adaptive-bank.js").toString()+"\n[...QUESTION_BANK,...window.ADAPTIVE_EXTRA]",ctx).filter(q=>q.skill==="Listening"&&["A1","A2","B1","B2","C1","C2"].includes(q.level));
const manifest=JSON.parse(read("audio/kokoro/manifest.json"));
assert.equal(pool.length,68);assert.equal(manifest.length,68);
assert.equal(new Set(manifest.map(x=>x.id)).size,68);
for(const q of pool){
  const p=manifest.find(x=>x.id===q.id);assert.ok(p,q.id);
  assert.equal(q.audioPath,p.filename);
  assert.equal(p.filename,"audio/kokoro/"+q.id+".mp3");
  assert.equal(q.level,p.level);assert.equal(hash(q.audio),p.transcriptSha256);
  const bytes=read(p.filename);assert.ok(bytes.length>1000);assert.equal(hash(bytes),p.audioSha256);
  assert.ok(p.durationSeconds>1&&p.durationSeconds<100);
  assert.ok(p.asrWordErrorRate<=.25);
}
console.log("PASS: 68 listening files verified against unchanged transcript hashes.");
