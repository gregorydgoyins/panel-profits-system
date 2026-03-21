import fs from "node:fs";
import Parser from "rss-parser";
const parser = new Parser({ timeout: 20000 });
function sources(){ const f="server/ingest/feeds_news.valid.txt"; return fs.existsSync(f)?fs.readFileSync(f,"utf8").trim().split(/\r?\n/).filter(Boolean):[] }
async function upsert(x, src){ const guid=x.guid||x.link; if(!guid)return; const pub=x.isoDate||x.pubDate||x.published||null;
  if (error) logErr("rss upsert", { guid, msg:error.message });
}
const CUTOFF=Date.now()-45*24*3600*1000; const fresh=d=>{ try{return new Date(d).getTime()>=CUTOFF}catch{return true} }
const list=sources(); console.log(`📰 news: ${list.length} feeds`);
for (const u of list){ try{ const f=await parser.parseURL(u); for (const it of (f.items||[]).filter(i=>!i.isoDate||fresh(i.isoDate)).slice(0,50)) await upsert(it, f?.title||u); }catch(e){ logErr(`rss fetch ${u}`, e)} }
console.log("✓ news done");
