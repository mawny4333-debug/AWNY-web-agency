import {installPush} from './device-alerts.js'
import {install} from './plus.js'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto'
const env=process.env, db=new DatabaseSync(env.DB_FILE||'awny-chat.sqlite')
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,name TEXT,email TEXT,type TEXT,details TEXT,status TEXT DEFAULT 'جديد',created INTEGER);
CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,description TEXT,url TEXT);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,session_id TEXT,role TEXT,content TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);`)
if(!db.prepare('PRAGMA user_version').get().user_version){
 db.exec("INSERT INTO projects(title,description,url) VALUES('MOSHA STORE','صمّمنا وطوّرنا موشا ستور لعرض الملابس والإكسسوارات الرجالي. جمعنا المنتجات وتفاصيلها وخطوات الطلب في تجربة واحدة.','https://mosha-store-production.up.railway.app/'); PRAGMA user_version=1")
}
db.exec(`CREATE TABLE IF NOT EXISTS rooms(id INTEGER PRIMARY KEY,secret TEXT UNIQUE NOT NULL,name TEXT NOT NULL,seen INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS live(id INTEGER PRIMARY KEY,room INTEGER NOT NULL REFERENCES rooms(id),author TEXT,body TEXT,sent INTEGER);
CREATE INDEX IF NOT EXISTS room_history ON live(room,id)`)
const plus=install(db,env),devices=installPush(db)
const history=id=>db.prepare('SELECT l.id,l.author,l.body,l.sent,m.ext FROM live l LEFT JOIN media m ON m.mid=l.id WHERE l.room=? ORDER BY l.id DESC LIMIT 150').all(id).reverse()
db.exec(`CREATE TABLE IF NOT EXISTS order_meta(id TEXT PRIMARY KEY REFERENCES orders(id), price TEXT DEFAULT '',due TEXT DEFAULT '',updated INTEGER,archived INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS alerts(id INTEGER PRIMARY KEY,kind TEXT,ref TEXT,created INTEGER,done INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS alerts_pending ON alerts(done,id);`)
const orderView="SELECT o.*,coalesce(m.price,'') price,coalesce(m.due,'') due,coalesce(m.archived,0) archived,coalesce(m.updated,o.created) updated FROM orders o LEFT JOIN order_meta m ON o.id=m.id"
const mailEnabled=!!(env.RESEND_API_KEY&&env.ALERT_FROM)
let sendingMail=false,mailError=false
function alertOwner(kind,ref){
 devices.broadcast(kind)
 if(!mailEnabled)return
 db.prepare('INSERT INTO alerts(kind,ref,created) VALUES(?,?,?)').run(kind,String(ref),Date.now())
}
async function deliver(){
 if(!mailEnabled||sendingMail)return
 sendingMail=true
 try{
 const rows=db.prepare('SELECT id,kind FROM alerts WHERE done=0 ORDER BY id LIMIT 500').all()
 if(!rows.length)return
 const orders=rows.filter(r=>r.kind==='order').length
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'awny-'+rows[0].id+'-'+rows.at(-1).id},body:JSON.stringify({
  from:env.ALERT_FROM,to:[env.ALERT_TO||'mawny4333@gmail.com'],subject:'AWNY web | نشاط جديد',
  text:'طلبات جديدة: '+orders+'\nرسائل عملاء: '+(rows.length-orders)+'\nافتح لوحة الإدارة للمتابعة:\nhttps://lucky-wholeness-production-50286298.up.railway.app/admin.html'
 }),signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw Error()
 db.prepare('DELETE FROM alerts WHERE id<=?').run(rows.at(-1).id)
 mailError=false
 }catch{mailError=true}finally{sendingMail=false}
}
if(mailEnabled)setInterval(deliver,60000).unref()

const sessions=new Map(), limits=new Map()
setInterval(()=>{limits.clear();for(const [k,v] of sessions)if(v<Date.now())sessions.delete(k)},60000).unref()
const hash=s=>createHash('sha256').update(s).digest()
const eq=(a,b)=>timingSafeEqual(hash(a),hash(b))
const allowed=(env.FRONTEND_ORIGIN||'https://mawny4333-debug.github.io').split(',').map(s=>s.trim().replace(/\/$/,''))
const files=['awny-sw.js','admin.webmanifest','admin-icon.png','admin-small.png','device.js','en.html','terms.html','extras.js','media.js','index.html','style.css','script.js','config.js','chat.js','policies.html','admin.html','admin.js','robots.txt','sitemap.xml']
createServer(async(req,res)=>{
 const p=req.url.split('?')[0], method=req.method, get=method==='GET', post=method==='POST'
 const send=(code,data={})=>{res.writeHead(code);res.end(JSON.stringify(data))}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Content-Type','application/json; charset=utf-8')
 try{
 if(get&&!p.startsWith('/api/')){
  const file=p==='/'?'index.html':p.slice(1)
  if(!files.includes(file))return send(404)
  const buf=readFileSync(new URL('../'+file,import.meta.url))
  res.setHeader('Content-Type',({png:'image/png',webmanifest:'application/manifest+json',js:'text/javascript',html:'text/html',css:'text/css',xml:'application/xml',txt:'text/plain'})[file.split('.').pop()]+'; charset=utf-8')
  return res.end(buf)
 }
 const origin=req.headers.origin
 const local=/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host)
 const same=(local?'http':'https')+'://'+req.headers.host
 if(origin&&origin!==same){
  if(!allowed.includes(origin)||p.startsWith('/api/admin'))return send(403)
  res.setHeader('Access-Control-Allow-Origin',origin)
  res.setHeader('Vary','Origin')
  res.setHeader('Access-Control-Allow-Headers','Content-Type')
  res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS')
 }
 if(method==='OPTIONS')return send(204)
 if(get&&p==='/api/health')return send(200,{ok:true})
 if(get&&p==='/api/projects')return send(200,db.prepare('SELECT p.*,s.category,s.en,s.features,s.featuresEn FROM projects p LEFT JOIN showcase s ON s.id=p.id ORDER BY p.id DESC').all())
 if(!get&&(!post||req.headers['content-type']?.split(';')[0]!=='application/json'))return send(400)
 const ip=env.RAILWAY_ENVIRONMENT_ID?req.headers['x-forwarded-for']?.split(',').at(-1).trim()||req.socket.remoteAddress:req.socket.remoteAddress
 const key=ip+(p==='/api/admin/login'?'login':p==='/api/track'?'track':p==='/api/chat'?'visitor':p==='/api/admin/chats'?'staff':'api')
 limits.set(key,(limits.get(key)||0)+1)
 if(limits.get(key)>(key.endsWith('login')?6:key.endsWith('track')?10:key.endsWith('visitor')?120:60))return send(429)
 let raw='',b={}
 req.setEncoding('utf8')
 for await(const part of req){raw+=part;if(raw.length>(['/api/chat','/api/admin/chats'].includes(p)?2810000:12000))return send(413)}
 if(post){try{b=JSON.parse(raw)}catch{return send(400)}}
 const val=k=>typeof b?.[k]==='string'?b[k].trim():''
 let attachment=null
 if(b?.file){try{attachment=plus.file(b.file)}catch{return send(400)}}
 if(post&&['/api/public','/api/review'].includes(p))return plus.route(p,b,val,send)
 if(post&&p==='/api/orders'){
  const quota='orders:'+ip
  limits.set(quota,(limits.get(quota)||0)+1)
  if(limits.get(quota)>5)return send(429)
  const [name,email,type,details]=['name','email','type','details'].map(val)
  if(!name||name.length>100||email.length>254||!/^[^\s@,<>;]+@[^\s@,<>;]+\.[^\s@,<>;]+$/.test(email)||/[?&#%]/.test(email)||!type||type.length>80||!details||details.length>3000||val('consent')!=='on')return send(400)
  const id=randomBytes(6).toString('hex').toUpperCase()
  db.prepare('INSERT INTO orders(id,name,email,type,details,created) VALUES(?,?,?,?,?,?)').run(id,name,email,type,details,Date.now())
  alertOwner('order',id);plus.queue(id,val('lang'))
  return send(201,{id})
 }
 if(post&&p==='/api/track'){
  const id=val('id').toUpperCase()
  const o=db.prepare(orderView+' WHERE o.id=?').get(id)
  if(!o||!eq(val('email').toLowerCase(),o.email.toLowerCase()))return send(404)
  const {type,status,price,due,updated}=o
  return send(200,{type,status,price,due,updated})
 }
 if(post&&p==='/api/chat'){
  const secret=val('secret'),message=val('message'),name=val('name')
  if(!/^[a-f0-9]{64}$/.test(secret)||message.length>1000||name.length>60)return send(400)
  const keyHash=hash(secret).toString('hex')
  let room=db.prepare('SELECT id FROM rooms WHERE secret=?').get(keyHash)
  if(!room&&(message||attachment)){
   if(!name)return send(400)
   room={id:db.prepare('INSERT INTO rooms(secret,name) VALUES(?,?)').run(keyHash,name).lastInsertRowid}
  }
  if(!room)return send(200,{messages:[]})
  if(b.download)return plus.download(b.download,room.id,send)
  if(message||attachment){plus.write(room.id,'visitor',message,attachment);alertOwner('chat',room.id)}
  const messages=history(room.id);return send(200,{messages,...plus.client(room.id,b.read?(messages.findLast(m=>m.author==='awny')?.id||0):0)})
 }
 const token=req.headers.cookie?.match(/(?:^|; *)awny=([a-f0-9]+)/)?.[1]
 const cookie=(value,age)=>res.setHeader('Set-Cookie','awny='+value+'; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age='+age+(local?'':'; Secure'))
 if(post&&p==='/api/admin/login'){
  if(!env.ADMIN_USER||!(env.ADMIN_PASSWORD?.length>=14))return send(503)
  if(!(eq(val('user'),env.ADMIN_USER)&eq(val('password'),env.ADMIN_PASSWORD)))return send(401)
  const t=randomBytes(32).toString('hex')
  sessions.set(t,Date.now()+8*3600000);cookie(t,28800);return send(200)
 }
 if(!(sessions.get(token)>Date.now()))return send(401)
 if(post&&p==='/api/admin/push')return await devices.route(b,send)
 if(post&&['/api/admin/overview','/api/admin/offer','/api/admin/moderate','/api/admin/archive'].includes(p))return plus.route(p,b,val,send)
 if(post&&p==='/api/admin/chats'){
  const id=Number(b?.id||0),message=val('message')
  if(!Number.isSafeInteger(id)||message.length>1000)return send(400)
  if(id&&!db.prepare('SELECT id FROM rooms WHERE id=?').get(id))return send(404)
  if(b.download)return plus.download(b.download,id,send)
  if(message||attachment){
   if(!id)return send(400)
   plus.write(id,'awny',message,attachment)
  }
  const messages=id?history(id):[]
  if(messages.length)db.prepare('UPDATE rooms SET seen=max(seen,?) WHERE id=?').run(messages.findLast(m=>m.author==='visitor')?.id||0,id)
  const rooms=db.prepare(`SELECT r.id,r.name,l.body,l.sent,coalesce((SELECT archived FROM receipts WHERE room=r.id),0) archived,
  (SELECT count(*) FROM live WHERE room=r.id AND id>r.seen AND author='visitor') AS unread
  FROM rooms r JOIN live l ON l.id=(SELECT max(id) FROM live WHERE room=r.id) ORDER BY l.id DESC`).all()
  const total=db.prepare('SELECT count(*) n FROM orders').get().n
  return send(200,{rooms,messages,total,...plus.admin(id,rooms),mail:!mailEnabled?'off':mailError?'error':'on'})
 }
 if(post&&p==='/api/admin/logout'){devices.remove(b?.endpoint);sessions.delete(token);cookie('',0);return send(200)}
 if(get&&p==='/api/admin/orders')return send(200,db.prepare(orderView+' ORDER BY created DESC').all())
 if(post&&p==='/api/admin/manage'){
  const id=val('id'),price=val('price'),due=val('due'),status=val('status')
  if(!['جديد','قيد التنفيذ','مكتمل','ملغي'].includes(status)||typeof b.archived!=='boolean'
    ||(price&&!/^\d{1,9}(\.\d{1,2})?$/.test(price))
    ||(due&&(!/^\d{4}-\d\d-\d\d$/.test(due)||!Number.isFinite(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due)))return send(400)
  if(!db.prepare('SELECT id FROM orders WHERE id=?').get(id))return send(404)
  db.exec('BEGIN IMMEDIATE')
  try{
   db.prepare('UPDATE orders SET status=? WHERE id=?').run(status,id)
   db.prepare('INSERT OR REPLACE INTO order_meta(id,price,due,updated,archived) VALUES(?,?,?,?,?)').run(id,price,due,Date.now(),Number(b.archived))
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return send(200,db.prepare(orderView+' WHERE o.id=?').get(id))
 }
 if(post&&p==='/api/admin/status'&&['جديد','قيد التنفيذ','مكتمل','ملغي'].includes(val('status')))
  return send(db.prepare('UPDATE orders SET status=? WHERE id=?').run(val('status'),val('id')).changes?200:404)
 if(post&&p==='/api/admin/project'){
  const [title,description,url]=['title','description','url'].map(val)
  if(!title||title.length>80||!description||description.length>600||url.length>500||(url&&(!/^https:\/\//i.test(url)||!URL.canParse(url))))return send(400)
  if(val('id')&&!db.prepare('SELECT 1 FROM projects WHERE id=?').get(val('id')))return send(404)
  if(val('id'))db.prepare('UPDATE projects SET title=?,description=?,url=? WHERE id=?').run(title,description,url,val('id'))
  else db.prepare('INSERT INTO projects(title,description,url) VALUES(?,?,?)').run(title,description,url)
  const projectId=val('id')||db.prepare('SELECT last_insert_rowid() id').get().id
  if(b.category)db.prepare('INSERT OR REPLACE INTO showcase VALUES(?,?,?,?,?)').run(projectId,val('category'),val('en').slice(0,600),val('features').slice(0,500),val('featuresEn').slice(0,500))
  return send(200)
 }
 if(post&&p==='/api/admin/remove'){db.prepare('DELETE FROM projects WHERE id=?').run(val('id'));return send(200)}
 send(404)
 }catch{send(500)}
}).listen(Number(env.PORT||3000),'0.0.0.0')
