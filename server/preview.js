process.env.NODE_TLS_REJECT_UNAUTHORIZED="0";
const express=require("express");
const {Pool}=require("pg");
const app=express();
const pool=new Pool({connectionString:process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL,ssl:{rejectUnauthorized:false}});
app.get("/",async(_req,res)=>{
  try {
    const {rows}=await pool.query(`
      SELECT pp_id, image_url
      FROM issue_active_cover
      WHERE image_url IS NOT NULL
      ORDER BY updated_at DESC
      LIMIT 1
    `);
    if(!rows[0]) return res.send("No cover found");
    res.send(`<!doctype html><html><body style="margin:0;background:#111;display:flex;justify-content:center"><img src="${rows[0].image_url}" style="max-width:100vw;max-height:100vh"/></body></html>`);
  } catch(e) {
    res.status(500).json({ok:false,error:e.message});
  }
});
const PORT=process.env.PORT||3000;
app.listen(PORT,"0.0.0.0",()=>console.log("Preview server listening on",PORT));
