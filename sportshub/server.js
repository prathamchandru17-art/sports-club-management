require("dotenv").config();
const express = require("express");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const helmet = require("helmet");
const path = require("path");

const app = express();
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"1mb"}));
app.use(express.static(path.join(__dirname)));
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true
});
const secret = process.env.JWT_SECRET;
if(!secret) throw new Error("Set JWT_SECRET in your .env file");

function auth(req,res,next){
  const header=req.headers.authorization||"";
  const token=header.startsWith("Bearer ")?header.slice(7):"";
  try{req.user=jwt.verify(token,secret);next();}
  catch{return res.status(401).json({error:"Unauthorized. Please log in again."});}
}
function admin(req,res,next){if(req.user.role!=="admin")return res.status(403).json({error:"Only an administrator can make this change."});next();}

app.post("/api/auth/register",async(req,res)=>{
  try{
    const {name,email,password}=req.body;
    if(!name||!email||!password||password.length<8)return res.status(400).json({error:"Enter your name, a valid email and a password of at least 8 characters."});
    const hash=await bcrypt.hash(password,12);
    const [result]=await pool.execute("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'member')",[name.trim(),email.trim().toLowerCase(),hash]);
    res.status(201).json({message:"Account created. You can now log in.",id:result.insertId});
  }catch(e){res.status(e.code==="ER_DUP_ENTRY"?409:500).json({error:e.code==="ER_DUP_ENTRY"?"That email is already registered.":"Could not create account."});}
});
app.post("/api/auth/login",async(req,res)=>{
  try{
    const email=String(req.body.email||"").trim().toLowerCase(),password=String(req.body.password||"");
    const [rows]=await pool.execute("SELECT id,name,email,password_hash,role FROM users WHERE email=?",[email]);
    if(!rows.length||!(await bcrypt.compare(password,rows[0].password_hash)))return res.status(401).json({error:"Incorrect email or password."});
    const user=rows[0],token=jwt.sign({id:user.id,name:user.name,email:user.email,role:user.role},secret,{expiresIn:"8h"});
    res.json({token,user:{id:user.id,name:user.name,email:user.email,role:user.role}});
  }catch(e){res.status(500).json({error:"Login failed. Check the server and database."});}
});
app.get("/api/data",auth,async(req,res)=>{
  try{
    const [[members],[training],[events],[announcements],[messages]]=await Promise.all([
      pool.query("SELECT id,name,sport,email,DATE_FORMAT(joined,'%Y-%m-%d') joined,status FROM members ORDER BY id DESC"),
      pool.query("SELECT id,title,sport,DATE_FORMAT(session_date,'%Y-%m-%d') date,session_time time,venue,coach FROM training ORDER BY session_date,session_time"),
      pool.query("SELECT id,title,DATE_FORMAT(event_date,'%Y-%m-%d') date,venue,description FROM events ORDER BY event_date"),
      pool.query("SELECT id,title,body,DATE_FORMAT(posted_date,'%Y-%m-%d') date FROM announcements ORDER BY posted_date DESC"),
      pool.query("SELECT id,name,channel_name channel,message_text text,DATE_FORMAT(created_at,'%H:%i') time FROM messages ORDER BY created_at")
    ]);
    res.json({members,training,events,announcements,messages});
  }catch(e){res.status(500).json({error:"Could not load SportsHub data."});}
});
app.put("/api/data",auth,admin,async(req,res)=>{
  const d=req.body||{};const conn=await pool.getConnection();
  try{
    await conn.beginTransaction();
    const specs={members:{table:"members",cols:["name","sport","email","joined","status"]},training:{table:"training",cols:["title","sport","date","time","venue","coach"]},events:{table:"events",cols:["title","date","venue","description"]},announcements:{table:"announcements",cols:["title","body","date"]}};
    for(const [key,s] of Object.entries(specs)){
      if(!Array.isArray(d[key]))throw new Error("Invalid data for "+key);
      await conn.query(`DELETE FROM ${s.table}`);
      for(const row of d[key]){
        const cols=s.cols.map(c=>c==="date"?(key==="training"?"session_date":key==="events"?"event_date":"posted_date"):c==="time"?"session_time":c);
        const vals=s.cols.map(c=>row[c]??"");
        await conn.execute(`INSERT INTO ${s.table} (${cols.join(",")}) VALUES (${cols.map(()=>"?").join(",")})`,vals);
      }
    }
    await conn.commit();res.json({message:"Database updated."});
  }catch(e){await conn.rollback();res.status(400).json({error:e.message||"Could not save data."});}
  finally{conn.release();}
});
app.post("/api/messages",auth,async(req,res)=>{
  try{
    const text=String(req.body.text||"").trim(),channel=String(req.body.channel||"General");
    if(!text||text.length>500||!['General','Football','Cricket','Badminton','Events'].includes(channel))return res.status(400).json({error:"Enter a message of up to 500 characters and choose a valid channel."});
    const [result]=await pool.execute("INSERT INTO messages(user_id,name,channel_name,message_text) VALUES(?,?,?,?)",[req.user.id,req.user.name,channel,text]);
    const [[row]]=await pool.execute("SELECT id,name,channel_name channel,message_text text,DATE_FORMAT(created_at,'%H:%i') time FROM messages WHERE id=?",[result.insertId]);res.status(201).json(row);
  }catch(e){res.status(500).json({error:"Could not post message."});}
});
app.delete("/api/messages/:id",auth,async(req,res)=>{
  try{await pool.execute("DELETE FROM messages WHERE id=? AND (user_id=? OR ?='admin')",[req.params.id,req.user.id,req.user.role]);res.json({message:"Message deleted if it belonged to you."});}
  catch(e){res.status(500).json({error:"Could not delete message."});}
});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"index.html")));
const port=process.env.PORT||3000;
app.listen(port,()=>console.log(`SportsHub running at http://localhost:${port}`));
