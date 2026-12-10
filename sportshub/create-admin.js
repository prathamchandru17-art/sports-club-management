require("dotenv").config();
const mysql=require("mysql2/promise");const bcrypt=require("bcryptjs");const readline=require("readline");
const rl=readline.createInterface({input:process.stdin,output:process.stdout});
const ask=q=>new Promise(resolve=>rl.question(q,resolve));
(async()=>{try{
 const name=await ask("Admin name: "),email=await ask("Admin email: "),password=await ask("Admin password (minimum 8 characters): ");
 if(password.length<8)throw new Error("Password must be at least 8 characters.");
 const db = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: true
});
 const hash=await bcrypt.hash(password,12);await db.execute("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')",[name.trim(),email.trim().toLowerCase(),hash]);
 console.log("Admin account created. You can now sign in.");await db.end();
 }catch(e){console.error("Could not create admin:",e.message);}finally{rl.close();}})();
