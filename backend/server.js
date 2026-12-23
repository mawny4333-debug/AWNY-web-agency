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
const push=db.prepare('INSERT INTO live(room,author,body,sent) VALUES(?,?,?,?)')
const history=id=>db.prepare('SELECT id,author,body,sent FROM live WHERE room=? ORDER BY id DESC LIMIT 150').all(id).reverse()
const sessions=new Map(), limits=new Map()
setInterval(()=>{limits.clear();for(const [k,v] of sessions)if(v<Date.now())sessions.delete(k)},60000).unref()
const hash=s=>createHash('sha256').update(s).digest()
const eq=(a,b)=>timingSafeEqual(hash(a),hash(b))
const allowed=(env.FRONTEND_ORIGIN||'https://mawny4333-debug.github.io').split(',').map(s=>s.trim().replace(/\/$/,''))
const files=['index.html','style.css','script.js','config.js','chat.js','policies.html','admin.html','admin.js','robots.txt','sitemap.xml']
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
  res.setHeader('Content-Type',({js:'text/javascript',html:'text/html',css:'text/css',xml:'application/xml',txt:'text/plain'})[file.split('.').pop()]+'; charset=utf-8')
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
 if(get&&p==='/api/projects')return send(200,db.prepare('SELECT * FROM projects ORDER BY id DESC').all())
 if(!get&&(!post||req.headers['content-type']?.split(';')[0]!=='application/json'))return send(400)
 const ip=env.RAILWAY_ENVIRONMENT_ID?req.headers['x-forwarded-for']?.split(',').at(-1).trim()||req.socket.remoteAddress:req.socket.remoteAddress
 const key=ip+(p==='/api/admin/login'?'login':p==='/api/chat'?'visitor':p==='/api/admin/chats'?'staff':'api')
 limits.set(key,(limits.get(key)||0)+1)
 if(limits.get(key)>(key.endsWith('login')?6:key.endsWith('visitor')?120:60))return send(429)
 let raw='',b={}
 req.setEncoding('utf8')
 for await(const part of req){raw+=part;if(raw.length>12000)return send(413)}
 if(post){try{b=JSON.parse(raw)}catch{return send(400)}}
 const val=k=>typeof b?.[k]==='string'?b[k].trim():''
 if(post&&p==='/api/orders'){
  const [name,email,type,details]=['name','email','type','details'].map(val)
  if(!name||name.length>100||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||/[?&#%]/.test(email)||!type||type.length>80||!details||details.length>3000||val('consent')!=='on')return send(400)
  const id=randomBytes(6).toString('hex').toUpperCase()
  db.prepare('INSERT INTO orders(id,name,email,type,details,created) VALUES(?,?,?,?,?,?)').run(id,name,email,type,details,Date.now())
  return send(201,{id})
 }
 if(post&&p==='/api/chat'){
  const secret=val('secret'),message=val('message'),name=val('name')
  if(!/^[a-f0-9]{64}$/.test(secret)||message.length>1000||name.length>60)return send(400)
  const keyHash=hash(secret).toString('hex')
  let room=db.prepare('SELECT id FROM rooms WHERE secret=?').get(keyHash)
  if(!room&&message){
   if(!name)return send(400)
   room={id:db.prepare('INSERT INTO rooms(secret,name) VALUES(?,?)').run(keyHash,name).lastInsertRowid}
  }
  if(!room)return send(200,{messages:[]})
  if(message)push.run(room.id,'visitor',message,Date.now())
  return send(200,{messages:history(room.id)})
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
 if(post&&p==='/api/admin/chats'){
  const id=Number(b?.id||0),message=val('message')
  if(!Number.isSafeInteger(id)||message.length>1000)return send(400)
  if(id&&!db.prepare('SELECT id FROM rooms WHERE id=?').get(id))return send(404)
  if(message){
   if(!id)return send(400)
   push.run(id,'awny',message,Date.now())
  }
  const messages=id?history(id):[]
  if(messages.length)db.prepare('UPDATE rooms SET seen=max(seen,?) WHERE id=?').run(messages.at(-1).id,id)
  const rooms=db.prepare(`SELECT r.id,r.name,l.body,l.sent,
  (SELECT count(*) FROM live WHERE room=r.id AND id>r.seen AND author='visitor') AS unread
  FROM rooms r JOIN live l ON l.id=(SELECT max(id) FROM live WHERE room=r.id) ORDER BY l.id DESC`).all()
  return send(200,{rooms,messages})
 }
 if(post&&p==='/api/admin/logout'){sessions.delete(token);cookie('',0);return send(200)}
 if(get&&p==='/api/admin/orders')return send(200,db.prepare('SELECT * FROM orders ORDER BY created DESC').all())
 if(post&&p==='/api/admin/status'&&['جديد','قيد التنفيذ','مكتمل','ملغي'].includes(val('status')))
  return send(db.prepare('UPDATE orders SET status=? WHERE id=?').run(val('status'),val('id')).changes?200:404)
 if(post&&p==='/api/admin/project'){
  const [title,description,url]=['title','description','url'].map(val)
  if(!title||title.length>80||!description||description.length>600||url.length>500||(url&&(!/^https:\/\//i.test(url)||!URL.canParse(url))))return send(400)
  if(val('id'))db.prepare('UPDATE projects SET title=?,description=?,url=? WHERE id=?').run(title,description,url,val('id'))
  else db.prepare('INSERT INTO projects(title,description,url) VALUES(?,?,?)').run(title,description,url)
  return send(200)
 }
 if(post&&p==='/api/admin/remove'){db.prepare('DELETE FROM projects WHERE id=?').run(val('id'));return send(200)}
 send(404)
 }catch{send(500)}
}).listen(Number(env.PORT||3000),'0.0.0.0')
