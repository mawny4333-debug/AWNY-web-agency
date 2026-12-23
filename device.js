const deviceAlerts=(()=>{
 const el=id=>document.getElementById(id)
 const enable=el('pushEnable'),test=el('pushTest'),clear=el('pushClear'),status=el('pushInfo')
 let registration,sub,key,active=false,pendingTab=location.hash.slice(1),ready=false
 const supported=window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window
 const blocked='الإشعارات محظورة. اسمح بالإشعارات لموقع الإدارة من إعدادات المتصفح ثم حدّث الصفحة.'
 const send=async(action,values={})=>{
 const res=await fetch('/api/admin/push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...values}),signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error(({400:'الاشتراك غير صالح. جرّب متصفحًا آخر.',401:'سجّل الدخول من جديد.',409:'وصلت لحد ١٠ أجهزة. أوقف الأجهزة القديمة أولًا.',410:'الاشتراك انتهى. فعّل الإشعارات مجددًا.',502:'تعذّر إرسال التجربة من السيرفر. راجع اتصال Railway بخدمة الإشعارات.'})[res.status]||'تعذّر تحديث الإشعارات. حاول مجددًا.')
 return res.json()
 }
 function paint(on,total,msg){
 active=on
 enable.textContent=on?'إيقاف على الجهاز ده':'تفعيل إشعارات الجهاز'
 test.hidden=!on;clear.hidden=!total
 el('deviceCount').textContent='الأجهزة المسجلة · '+total
 status.textContent=msg||(on?'مفعّلة هنا حتى بعد إغلاق اللوحة.':'فعّلها على جهازك الشخصي لاستقبال الطلبات والرسائل.')
 el('pushSection').classList.toggle('enabled',on)
 }
 function busy(value){enable.disabled=value;test.disabled=value;clear.disabled=value}
 function openTab(){
 if(el('panel').hidden)return
 if(pendingTab==='chats')el('chatsTab').click()
 if(pendingTab==='inbox'&&el('inbox').hidden)el('ordersTab').click()
 pendingTab=''
 if(['#chats','#inbox'].includes(location.hash))window.history.replaceState(null,'',location.pathname)
 }
 if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',event=>{
 if(!event.data?.awnyTab)return
 pendingTab=event.data.awnyTab
 if(pendingTab==='inbox'&&!el('panel').hidden&&!el('inbox').hidden&&!document.querySelector('.dirty'))el('reload').click()
 openTab()
 })
 async function init(){
 openTab()
 if(ready)return
 busy(true)
 try{
 if(!supported){
 const cfg=await send('status')
 paint(false,cfg.count,'جرّب Chrome أو Edge على جهاز يدعم الإشعارات. على آيفون أضف لوحة الإدارة للشاشة الرئيسية وافتحها من الأيقونة.')
 enable.hidden=true;return
 }
 registration=await navigator.serviceWorker.register('/awny-sw.js',{scope:'/admin.html',updateViaCache:'none'})
 await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('حدّث صفحة الإدارة لتجهيز الإشعارات.')),10000))])
 sub=await registration.pushManager.getSubscription()
 const cfg=await send('status',{endpoint:sub?.endpoint})
 key=cfg.publicKey;ready=true
 paint(cfg.active&&Notification.permission==='granted',cfg.count,Notification.permission==='denied'?blocked:'')
 }catch(e){status.textContent=e.message;enable.textContent='إعادة التجهيز'}finally{busy(false)}
 }
 async function runAction(fn){
 busy(true)
 try{await fn()}catch(e){
 const msg=Notification.permission==='denied'?blocked:e.name==='NotAllowedError'?'لازم تسمح بالإشعارات من المتصفح.':e.message
 ready=false;await init();status.textContent=msg
 }finally{busy(false)}
 }
 async function unsubscribe(){const old=sub;sub=null;ready=false;if(old)await old.unsubscribe().catch(()=>{})}
 enable.onclick=()=>{
 if(!ready)return init()
 runAction(async()=>{
 if(active){
 const result=await send('disable',{endpoint:sub.endpoint})
 await unsubscribe();ready=true;paint(false,result.count,'تم الإيقاف على الجهاز ده.');return
 }
 const permission=await Notification.requestPermission()
 if(permission!=='granted')throw Error(permission==='denied'?blocked:'الإذن لسه ما اتمنحش. اضغط تفعيل للمحاولة من جديد.')
 const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(key.length/4)*4,'=')),c=>c.charCodeAt(0))
 const existing=sub?.options?.applicationServerKey
 if(existing&&String(new Uint8Array(existing))!==String(bytes)){await unsubscribe();ready=true}
 if(!sub)sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes})
 const result=await send('enable',{subscription:sub.toJSON()})
 paint(true,result.count,'تم التفعيل. اضغط «إشعار تجريبي» للتأكد من وصوله.')
 })
 }
 test.onclick=()=>runAction(async()=>{
 await send('test',{endpoint:sub.endpoint})
 status.textContent='خدمة الإشعارات قبلت التجربة. لو ما ظهرتش، راجع إشعارات الجهاز ووضع عدم الإزعاج.'
 })
 clear.onclick=()=>{
 if(!confirm('إيقاف إشعارات الجهاز على كل الأجهزة المسجلة؟ تقدر تفعلها تاني من كل جهاز.'))return
 runAction(async()=>{await send('clear');await unsubscribe();paint(false,0,'تم إيقاف كل الأجهزة.');ready=!!key})
 }
 return {init,endpoint:()=>sub?.endpoint,unsubscribe,reset:()=>{ready=false}}
})()
