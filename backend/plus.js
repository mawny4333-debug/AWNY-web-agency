import {createHash} from 'node:crypto'
export function install(db,env){
 db.exec(`
 CREATE TABLE IF NOT EXISTS offers(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,description TEXT,en TEXT,english TEXT,price TEXT,active INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS feedback(orderid TEXT PRIMARY KEY,alias TEXT,stars INTEGER,body TEXT,state INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS traffic(day TEXT,visitor TEXT,views INTEGER,PRIMARY KEY(day,visitor));
 CREATE TABLE IF NOT EXISTS media(mid INTEGER PRIMARY KEY,ext TEXT,data BLOB);
 CREATE TABLE IF NOT EXISTS receipts(room INTEGER PRIMARY KEY,seen INTEGER DEFAULT 0,archived INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS confirm_queue(id TEXT PRIMARY KEY,lang TEXT,attempts INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS showcase(id INTEGER PRIMARY KEY,category TEXT,en TEXT,features TEXT,featuresEn TEXT);
 `)
 if(!db.prepare('SELECT 1 FROM offers').get()){
 const insert=db.prepare("INSERT INTO offers(title,description,en,english,price) VALUES(?,?,?,?,'')")
 for(const entry of [
 ['تصميم وتطوير المواقع','موقع سريع ومتجاوب يعرض نشاطك ويسهّل التواصل معاك.','Web development','Responsive company websites with clear navigation and contact forms.'],
 ['تصميم 3D بجودة 4K','نماذج ومشاهد ثلاثية الأبعاد لعرض منتجاتك.','4K 3D design','Detailed product models and three-dimensional scenes.'],
 ['تصميم جرافيك','شعارات وهوية بصرية وتصميمات للسوشيال ميديا.','Graphic design','Logos, visual identities and social graphics.'],
 ['متاجر إلكترونية','صفحات منتجات وسلة ونظام لإدارة الطلبات.','Online stores','Product pages, shopping carts and order management.'],
 ['تطوير وتحسين','تحسين سرعة الموقع وتنظيم المحتوى وتجربة التصفح.','Website improvements','Improve loading speed, structure and navigation.'],
 ['دعم ومتابعة','متابعة فنية وتعديلات بعد التسليم.','Ongoing support','Technical assistance and updates after delivery.']
 ])insert.run(...entry)
 }
 db.exec(`INSERT OR IGNORE INTO showcase SELECT id,'store','We designed and built MOSHA STORE for men’s clothing and accessories.','عرض المنتجات • تفاصيل القطع • خطوات الطلب','Product catalog • Item details • Order flow' FROM projects WHERE title='MOSHA STORE'`)
 const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Cairo'})
 const online=new Map()
 let staff=0
 const enabled=env.RESEND_API_KEY&&env.ALERT_FROM&&env.CLIENT_EMAIL==='1'
 let running=false
 async function confirm(){
 if(!enabled||running)return
 running=true
 try{
 const row=db.prepare('SELECT c.*,o.email FROM confirm_queue c JOIN orders o ON c.id=o.id WHERE attempts<6 ORDER BY attempts,c.rowid LIMIT 1').get()
 if(!row)return
 db.prepare('UPDATE confirm_queue SET attempts=attempts+1 WHERE id=?').run(row.id)
 const en=row.lang==='en'
 const response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'receipt-'+row.id},body:JSON.stringify({from:env.ALERT_FROM,to:[row.email],subject:'AWNY web | '+(en?'Request received':'استلمنا طلبك'),text:(en?'Your request number is ':'رقم طلبك هو ')+row.id+(en?'\nTrack it using this email address.':'\nتابع حالة الطلب باستخدام نفس الإيميل.')+'\nhttps://mawny4333-debug.github.io/AWNY-web-agency/'+(en?'en.html':'')+'#track'})})
 if(response.ok)db.prepare('DELETE FROM confirm_queue WHERE id=?').run(row.id)
 }catch{}finally{running=false}
 }
 if(enabled)setInterval(confirm,15000).unref()
 function queue(id,lang){if(enabled){db.prepare('INSERT OR IGNORE INTO confirm_queue(id,lang) VALUES(?,?)').run(id,lang);void confirm()}}
 function file(f){
 if(!f)return null
 if(typeof f.data!=='string'||!['jpg','png','pdf','txt'].includes(f.ext))throw Error('attachment')
 const data=Buffer.from(f.data,'base64')
 if(!data.length||data.length>2097152||data.toString('base64')!==f.data)throw Error('attachment')
 const prefix={jpg:'ffd8ff',png:'89504e470d0a1a0a',pdf:'255044462d'}[f.ext]
 if(prefix?!data.subarray(0,8).toString('hex').startsWith(prefix):data.includes(0))throw Error('attachment')
 if(db.prepare('SELECT coalesce(sum(length(data)),0) n FROM media').get().n+data.length>150*1024*1024)throw Error('quota')
 return {data,ext:f.ext}
 }
 function write(room,author,text,attachment){
 db.exec('BEGIN')
 try{
 const id=db.prepare('INSERT INTO live(room,author,body,sent) VALUES(?,?,?,?)').run(room,author,text,Date.now()).lastInsertRowid
 if(attachment)db.prepare('INSERT INTO media VALUES(?,?,?)').run(id,attachment.ext,attachment.data)
 db.prepare('INSERT INTO receipts(room) VALUES(?) ON CONFLICT(room) DO UPDATE SET archived=0').run(room)
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 }
 function download(mid,room,send){
 const item=db.prepare('SELECT m.* FROM media m JOIN live l ON l.id=m.mid WHERE l.room=? AND m.mid=?').get(room,Number(mid)||0)
 return item?send(200,{ext:item.ext,data:Buffer.from(item.data).toString('base64')}):send(404)
 }
 function client(id,read){
 online.set(id,Date.now())
 if(read){
 db.prepare('INSERT INTO receipts(room,seen) VALUES(?,?) ON CONFLICT(room) DO UPDATE SET seen=max(seen,excluded.seen)').run(id,read)
 }
 return {seen:db.prepare('SELECT seen FROM rooms WHERE id=?').get(id).seen,online:Date.now()-staff<18000}
 }
 function admin(id,rooms){
 staff=Date.now()
 for(const [k,t] of online)if(staff-t>20000)online.delete(k)
 for(const r of rooms)r.online=online.has(r.id)
 return {seen:db.prepare('SELECT seen FROM receipts WHERE room=?').get(id)?.seen||0}
 }
 function route(p,b,v,send){
 const id=v('id'),rating=Number(b?.stars)
 if(p==='/api/public'){
 if(/^[a-f0-9-]{32,36}$/i.test(v('visitor'))){
 const key=createHash('sha256').update(v('visitor')).digest('hex')
 db.prepare('INSERT INTO traffic VALUES(?,?,1) ON CONFLICT(day,visitor) DO UPDATE SET views=views+1').run(today(),key)
 }
 return send(200,{offers:db.prepare('SELECT * FROM offers WHERE active=1').all(),reviews:db.prepare('SELECT alias,stars,body FROM feedback WHERE state=1 ORDER BY rowid DESC LIMIT 50').all(),online:Date.now()-staff<18000})
 }
 if(p==='/api/review'){
 if(!v('alias')||v('alias').length>40||!v('body')||v('body').length>500||!Number.isInteger(rating)||rating<1||rating>5||b.publish!=="on")return send(400)
 if(!db.prepare("SELECT 1 FROM orders WHERE id=? AND lower(email)=lower(?) AND status='مكتمل'").get(id.toUpperCase(),v('email')))return send(404)
 return send(db.prepare('INSERT OR IGNORE INTO feedback(orderid,alias,stars,body) VALUES(?,?,?,?)').run(id.toUpperCase(),v('alias'),rating,v('body')).changes?201:409)
 }
 if(p==='/api/admin/overview'){
 const visits=db.prepare('SELECT count(distinct visitor) visitors,coalesce(sum(views),0) views,count(distinct case when day=? then visitor end) today FROM traffic').get(today())
 return send(200,{visits,offers:db.prepare('SELECT * FROM offers').all(),reviews:db.prepare('SELECT * FROM feedback ORDER BY rowid DESC').all(),email:!!enabled,waiting:db.prepare('SELECT count(*) n FROM confirm_queue').get().n})
 }
 if(p==='/api/admin/offer'){
 const values=['title','description','en','english','price'].map(v)
 if(!values.slice(0,4).every(Boolean)||values.some((x,i)=>x.length>(i%2?400:80))||(v('price')&&!/^\d{1,9}(\.\d{1,2})?$/.test(v('price'))))return send(400)
 values.push(b.active?1:0)
 if(id)return send(db.prepare('UPDATE offers SET title=?,description=?,en=?,english=?,price=?,active=? WHERE id=?').run(...values,id).changes?200:404)
 db.prepare('INSERT INTO offers(title,description,en,english,price,active) VALUES(?,?,?,?,?,?)').run(...values);return send(201)
 }
 if(p==='/api/admin/moderate'&&[0,1,2].includes(b?.state))return send(db.prepare('UPDATE feedback SET state=? WHERE orderid=?').run(b.state,id).changes?200:404)
 if(p==='/api/admin/archive'&&typeof b?.archived==='boolean'){
 if(!db.prepare('SELECT 1 FROM rooms WHERE id=?').get(id))return send(404)
 db.prepare('INSERT INTO receipts(room,archived) VALUES(?,?) ON CONFLICT(room) DO UPDATE SET archived=excluded.archived').run(id,+b.archived);return send(200)
 }
 return send(400)
 }
 return {route,file,write,download,client,admin,queue}
}
