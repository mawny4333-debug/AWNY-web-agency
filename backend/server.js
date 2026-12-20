import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import Database from 'better-sqlite3';
import dotenv from 'dotenv';
dotenv.config();
const app=express();
app.use(helmet());
const allowed=(process.env.FRONTEND_ORIGIN||'').split(',').map(x=>x.trim()).filter(Boolean);
app.use(cors({origin:(origin,cb)=>{if(!origin||allowed.length===0||allowed.includes(origin))return cb(null,true);cb(new Error('Origin not allowed'));}}));
app.use(express.json({limit:'12kb'}));
app.use('/api/',rateLimit({windowMs:60*1000,limit:25,standardHeaders:true,legacyHeaders:false}));
const db=new Database(process.env.DB_FILE||'awny-chat.sqlite');
db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT,session_id TEXT NOT NULL,role TEXT NOT NULL,content TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
const insert=db.prepare('INSERT INTO messages(session_id,role,content) VALUES(?,?,?)');
const faq=(q)=>{
 const s=q.toLowerCase();
 if(/سعر|تكلف|بكام|price|cost/.test(s))return 'التكلفة بتتحدد بعد ما نفهم تفاصيل المشروع ونطاقه. ابعت نوع المشروع والمتطلبات لدعم واتساب للحصول على عرض مناسب.';
 if(/مدة|وقت|تسليم|how long/.test(s))return 'مدة التنفيذ بتختلف حسب حجم المشروع. فريق AWNY web يحدد لك جدولاً واضحاً بعد مراجعة التفاصيل.';
 if(/خدمات|بتعمل|service/.test(s))return 'بنقدم تصميم وتطوير مواقع، متاجر إلكترونية، تصميم جرافيك، وأعمال 3D. تقدر تبعت تفاصيل فكرتك هنا أو تكلم دعم واتساب.';
 if(/دعم|موظف|شخص|human/.test(s))return 'للتواصل مع شخص من فريق الدعم استخدم زر «التواصل مع دعم واتساب» أسفل المحادثة.';
 return 'شكراً لرسالتك! أقدر أساعدك بمعلومات أولية عن خدمات AWNY web. ولو محتاج متابعة من شخص، استخدم زر دعم واتساب أسفل الشات.';
};
app.get('/api/health',(_req,res)=>res.json({ok:true,service:'AWNY web chat API'}));
app.post('/api/chat',async(req,res)=>{
 const sessionId=String(req.body?.sessionId||'').slice(0,100);
 const message=String(req.body?.message||'').trim();
 if(!sessionId||!message||message.length>1000)return res.status(400).json({error:'Invalid message'});
 insert.run(sessionId,'user',message);
 let reply=faq(message);
 if(process.env.OPENAI_API_KEY){
  try{
   const r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Authorization':`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',messages:[{role:'system',content:'أنت مساعد موقع AWNY web (عوني ويب). أجب بالعربية المصرية باختصار ووضوح عن خدمات تصميم وتطوير المواقع والمتاجر والتصميم الجرافيكي و3D. لا تخترع أسعاراً أو مواعيد أو وعوداً. وجّه المستخدم إلى دعم واتساب للحصول على عرض نهائي. لا تطلب بيانات حساسة.'},{role:'user',content:message}],max_tokens:220})});
   if(r.ok){const j=await r.json();reply=j.choices?.[0]?.message?.content?.trim()||reply;}
  }catch(e){console.error('AI provider error:',e.message);}
 }
 insert.run(sessionId,'assistant',reply);
 res.json({reply});
});
app.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('AWNY API listening'));
