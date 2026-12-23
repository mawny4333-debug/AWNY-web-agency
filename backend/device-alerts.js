import webpush from 'web-push'

function subscription(value){
 try{
  const url=new URL(value.endpoint)
  const allowed=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','push.services.mozilla.com']
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.hash||url.pathname==='/'||url.href.length>3072)return null
  if(!allowed.includes(url.hostname)&&!url.hostname.endsWith('.notify.windows.com')&&!url.hostname.endsWith('.push.apple.com'))return null
  const {auth,p256dh}=value.keys
  if(![auth,p256dh].every(s=>typeof s==='string'&&/^[A-Za-z0-9_-]+=*$/.test(s)))return null
  if(Buffer.from(auth,'base64url').length!==16||Buffer.from(p256dh,'base64url').length!==65)return null
  return {endpoint:url.href,keys:{auth,p256dh}}
 }catch{return null}
}

export function installPush(db){
 db.exec(`CREATE TABLE IF NOT EXISTS push_identity(id INTEGER PRIMARY KEY,public TEXT,private TEXT);
 CREATE TABLE IF NOT EXISTS push_devices(endpoint TEXT PRIMARY KEY,subscription TEXT NOT NULL,updated INTEGER);`)
 let identity=db.prepare('SELECT * FROM push_identity WHERE id=1').get()
 if(!identity){
  const {publicKey,privateKey}=webpush.generateVAPIDKeys()
  db.prepare('INSERT OR IGNORE INTO push_identity VALUES(1,?,?)').run(publicKey,privateKey)
  identity=db.prepare('SELECT * FROM push_identity WHERE id=1').get()
 }
 const options={TTL:1800,urgency:'high',timeout:8500,vapidDetails:{subject:'mailto:mawny4333@gmail.com',publicKey:identity.public,privateKey:identity.private}}
 const remove=db.prepare('DELETE FROM push_devices WHERE endpoint=?')
 const lookup=db.prepare('SELECT * FROM push_devices WHERE endpoint=?')
 const count=()=>db.prepare('SELECT count(*) n FROM push_devices').get().n
 async function notify(device,kind){
  try{
   await webpush.sendNotification(JSON.parse(device.subscription),JSON.stringify({kind}),options)
   return 200
  }catch(err){
   if([404,410].includes(err.statusCode)){remove.run(device.endpoint);return 410}
   return 502
  }
 }
 function broadcast(kind){
  try{
   for(const row of db.prepare('SELECT * FROM push_devices').all())void notify(row,kind).catch(()=>{})
  }catch{console.error('Push service unavailable')}
 }
 async function route(body,send){
  const endpoint=typeof body?.endpoint==='string'?body.endpoint:''
  switch(body?.action){
   case 'status':return send(200,{publicKey:identity.public,active:!!lookup.get(endpoint),count:count()})
   case 'enable':{
    const sub=subscription(body.subscription)
    if(!sub)return send(400)
    if(!lookup.get(sub.endpoint)&&count()>=10)return send(409)
    try{webpush.generateRequestDetails(sub,'{}',options)}catch{return send(400)}
    db.prepare('INSERT OR REPLACE INTO push_devices VALUES(?,?,?)').run(sub.endpoint,JSON.stringify(sub),Date.now())
    return send(200,{count:count()})
   }
   case 'disable':remove.run(endpoint);return send(200,{count:count()})
   case 'clear':db.exec('DELETE FROM push_devices');return send(200,{count:0})
   case 'test':{
    const device=lookup.get(endpoint)
    if(!device)return send(410)
    return send(await notify(device,'test'))
   }
   default:return send(400)
  }
 }
 return {broadcast,route,remove:endpoint=>{if(typeof endpoint==='string')remove.run(endpoint)}}
}
