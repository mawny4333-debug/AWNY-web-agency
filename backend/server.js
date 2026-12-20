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

const faq = (q) => {
 const s = q.toLowerCase()
  .replace(/[أإآ]/g, 'ا')
  .replace(/ة/g, 'ه')
  .trim();

 if (/السلام عليكم|سلام عليكم|اهلا|أهلا|مرحبا|هاي|hello|hi/.test(s))
  return 'وعليكم السلام ورحمة الله وبركاته 👋 أهلاً بيك في AWNY web! تحب تعرف عن خدماتنا ولا عندك مشروع عايز تنفذه؟';

 if (/مين انتم|من انتم|عوني ويب|awny web|ايه هو|ما هو/.test(s))
  return 'AWNY web وكالة متخصصة في تقديم خدمات رقمية، بنساعدك تحول فكرتك لموقع أو متجر إلكتروني بتصميم احترافي.';

 if (/خدمات|بتعمل|تقدم|مجالات|service/.test(s))
  return 'خدماتنا تشمل:\n• تصميم وتطوير المواقع.\n• إنشاء المتاجر الإلكترونية.\n• التصميم الجرافيكي.\n• تصميم وتنفيذ أعمال 3D.\nقولّي محتاج إيه ونساعدك تبدأ!';

 if (/موقع|ويب سايت|website/.test(s))
  return 'بنقدم تصميم وتطوير مواقع ويب بتصميم مناسب لهوية مشروعك، مع الاهتمام بتجربة المستخدم وسهولة الاستخدام.';

 if (/متجر|متاجر|الكتروني|تسوق/.test(s))
  return 'بنساعدك في إنشاء متجر إلكتروني لعرض منتجاتك وتنظيمها واستقبال طلبات العملاء.';

 if (/جرافيك|لوجو|شعار|تصميم/.test(s))
  return 'بنقدم خدمات التصميم الجرافيكي، ومنها تصميم الهوية البصرية والمواد الدعائية حسب احتياج مشروعك.';

 if (/3d|ثري دي|ثلاثي/.test(s))
  return 'بنقدم أعمال وتصميمات 3D حسب طبيعة المشروع والفكرة المطلوبة.';

 if (/سعر|تكلف|بكام|price|cost/.test(s))
  return 'التكلفة بتتحدد حسب تفاصيل المشروع. ابعتلنا فكرتك ومتطلباتك عشان فريق الدعم يقدر يحدد لك عرض مناسب.';

 if (/مدة|وقت|تسليم|امتى|how long/.test(s))
  return 'مدة التنفيذ بتختلف حسب حجم المشروع ومتطلباته، وهنقدر نحددها بعد مراجعة التفاصيل.';

 if (/دعم|موظف|شخص|واتساب|اتواصل|تواصل/.test(s))
  return 'تقدر تتواصل مباشرة مع فريق الدعم البشري من زر واتساب الموجود أسفل المحادثة.';

 if (/شكرا|متشكر|تسلم/.test(s))
  return 'العفو! 😊 سعداء بمساعدتك في AWNY web.';

 return 'ممكن توضح لي طلبك أكتر؟ هل بتسأل عن تصميم المواقع، المتاجر الإلكترونية، الجرافيك، ولا خدمات 3D؟';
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
