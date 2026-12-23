if(location.hostname==="mawny4333-debug.github.io")location.replace("https://lucky-wholeness-production-50286298.up.railway.app/admin.html")
const $=id=>document.getElementById(id), login=$('login'),editor=$('editor'),notice=$('notice')
let orders=[]
function lock(){
 deviceAlerts.reset()
 resetChats()
 $('metrics').textContent='';$('moderation').replaceChildren();$('offers').replaceChildren();$('offer').reset();$('archivedRooms').checked=false;archivedRooms=false;showTab('inbox')
 latestRooms=[];lastUnread=0;$('stats').replaceChildren();$('newOrders').hidden=true;$('alertInfo').textContent='';$('searchOrders').value=$('roomSearch').value='' 
 orders=[];$('orders').replaceChildren();$('panel').hidden=true;login.hidden=false;editor.reset()
}
async function call(path,body){
 const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(45000)}:{signal:AbortSignal.timeout(45000)})
 if(r.status===401)lock()
 if(!r.ok)throw Error(({401:'راجع بيانات الدخول أو سجّل الدخول مجددًا.',429:'محاولات كتير، انتظر دقيقة.',503:'اضبط بيانات الإدارة في متغيرات السيرفر.',400:'راجع الحقول والرابط.'})[r.status]||'تعذّر تنفيذ العملية.')
 return r.json()
}
function run(fn){return async e=>{e?.preventDefault();notice.textContent='';try{await fn()}catch(err){notice.textContent=err.message}}}
function card(parent,title,text){
 const a=document.createElement('article');a.className='box'
 const h=document.createElement('h3'),p=document.createElement('p')
 h.textContent=title;p.textContent=text;a.append(h,p);$(parent).append(a);return a
}
function render(){
 $('orders').replaceChildren()
 $('stats').replaceChildren()
 for(const status of ['كل الطلبات','جديد','قيد التنفيذ','مكتمل']){
  const tile=document.createElement('div'),n=document.createElement('strong')
  n.textContent=status==='كل الطلبات'?orders.length:orders.filter(o=>o.status===status).length
  tile.append(status,n);$('stats').append(tile)
 }
 const query=$('searchOrders').value.trim().toLowerCase()
 const filtered=orders.filter(o=>!!o.archived===$('archive').checked&&(!$('filter').value||o.status===$('filter').value)&&[o.id,o.email,o.name,o.type].join(' ').toLowerCase().includes(query))
 $('count').textContent='الطلبات ('+filtered.length+')'
 if(!filtered.length)$('orders').textContent='مفيش طلبات مطابقة هنا حاليًا.'
 for(const o of filtered){
 const a=card('orders',o.type+' · '+o.id,[new Date(o.created).toLocaleString('ar-EG'),o.name,o.email,o.details].join('\n'))
 const box=document.createElement('form')
 box.innerHTML='<div class="fields"><label>حالة الطلب<select name="status"><option>جديد</option><option>قيد التنفيذ</option><option>مكتمل</option><option>ملغي</option></select></label><label>السعر بالجنيه المصري<input name="price" type="number" min="0" max="999999999.99" step="0.01" placeholder="غير محدد"></label><label>موعد التسليم<input name="due" type="date"></label></div><div class="bar"><button type="submit">حفظ التحديث</button><button type="button"></button><a target="_blank" rel="noopener">رد عبر Gmail ↗</a></div>'
 const link=box.querySelector('a')
 link.href='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(o.email)+'&su='+encodeURIComponent('AWNY web | طلب '+o.id)
 for(const k of ['status','price','due'])box.elements.namedItem(k).value=o[k]||''
 const archive=box.querySelector('[type=button]')
 archive.textContent=o.archived?'استرجاع من الأرشيف':'أرشفة الطلب'
 async function save(change){
 const values=Object.fromEntries(new FormData(box))
 if(change&&!box.reportValidity())return
 const buttons=box.querySelectorAll('button');buttons.forEach(b=>b.disabled=true)
 try{
 const updated=await call('admin/manage',{...values,id:o.id,archived:change?!o.archived:!!o.archived})
 Object.assign(o,updated)
 box.classList.remove('dirty')
 if(change)box.remove()
 if(!$('orders').querySelector('.dirty'))render()
 else if(change)a.remove()
 notice.textContent=change?'تم نقل الطلب.':'تم الحفظ. التحديث متاح للعميل في تتبّع الطلب.'
 }finally{buttons.forEach(b=>b.disabled=false)}
 }
 box.oninput=()=>box.classList.add('dirty')
 box.onsubmit=run(()=>save(false));archive.onclick=run(()=>save(true));a.append(box)
 }
}
function safeRender(){
 if($('orders').querySelector('.dirty')&&!confirm('فيه تعديلات لسه متحفظتش. تسيبها؟'))return false
 return true
}
$('archive').onchange=()=>{if(safeRender())render();else $('archive').checked=!$('archive').checked}
$('searchOrders').oninput=()=>{if(safeRender())render()}
$('roomSearch').oninput=()=>{stamp='';showRooms(latestRooms)}
let latestRooms=[],lastUnread=0
$('newOrders').onclick=run(async()=>{if(!safeRender())return;showTab('inbox');$('archive').checked=false;$('filter').value='';$('searchOrders').value='';await refresh()})
async function refresh(){orders=await call('admin/orders');login.hidden=true;$('panel').hidden=false;render();pollChats();overview().catch(()=>{});deviceAlerts.init()}
login.onsubmit=run(async()=>{await call('admin/login',Object.fromEntries(new FormData(login)));login.reset();await refresh()})
$('logout').onclick=run(async()=>{await call('admin/logout',{endpoint:deviceAlerts.endpoint()});lock();await deviceAlerts.unsubscribe()})
$('filter').onchange=()=>{if(safeRender())render()}
$('reload').onclick=run(()=>safeRender()&&refresh())
$('ordersTab').onclick=run(async()=>{if(!safeRender())return;showTab("inbox");$('gallery').hidden=true;await refresh()})
async function gallery(){
 const items=await call('projects');$('projects').replaceChildren()
 for(const item of items){
 const a=card('projects',item.title,item.description+'\n'+item.url)
 const edit=document.createElement('button'),del=document.createElement('button')
 edit.textContent='تعديل';del.textContent='حذف'
 edit.onclick=()=>{for(const k in item)if(editor.elements.namedItem(k))editor.elements.namedItem(k).value=item[k]|| (k==='category'?'web':'');editor.elements.namedItem('title').focus()}
 del.onclick=run(async()=>{if(confirm('حذف '+item.title+' من المعرض؟')){await call('admin/remove',{id:String(item.id)});editor.reset();await gallery()}})
 a.append(edit,' ',del)
 }
}
$('projectsTab').onclick=run(async()=>{showTab("gallery");$('gallery').hidden=false;await gallery()})
editor.onsubmit=run(async()=>{await call('admin/project',Object.fromEntries(new FormData(editor)));editor.reset();await gallery();notice.textContent='تم نشر المشروع.'})

const reply=$('reply'),draft=reply.querySelector('textarea'),historyBox=$('history')
let selected=0,seq=0,loading=false,sending=false,stamp='',lastLine=0
const drafts=new Map(),upload=picker(reply)
let archivedRooms=false
function resetChats(){
 ++seq;selected=0;lastLine=0;loading=false;stamp='';upload.reset();drafts.clear();draft.value=''
 historyBox.replaceChildren();$('rooms').replaceChildren();$('who').textContent='اختار محادثة للرد';$('archiveChat').hidden=true;reply.hidden=true;$('unread').hidden=true
}
function showTab(id){
 for(const name of ['chats','inbox','gallery','settings'])$(name).hidden=name!==id
 for(const [i,tab] of ['chatsTab','ordersTab','projectsTab','settingsTab'].entries())$(tab).classList.toggle('activeTab',['chats','inbox','gallery','settings'][i]===id)
 ++seq;loading=false
}
$('chatsTab').onclick=()=>{showTab('chats');pollChats()}
function showRooms(rooms){
 latestRooms=rooms
 const current=rooms.find(r=>r.id===selected)
 if(current){$('archiveChat').textContent=current.archived?'استرجاع المحادثة':'أرشفة المحادثة';$('who').textContent=current.name+' #'+current.id+(current.online?' · متصل الآن':' · غير متصل')}
 const unread=rooms.reduce((sum,r)=>sum+r.unread,0)
 if(unread>lastUnread)$('alertInfo').textContent='رسائل غير مقروءة · '+unread
 if(!unread)$('alertInfo').textContent=''
 lastUnread=unread
 $('unread').textContent=unread;$('unread').hidden=!unread
 const key=JSON.stringify([rooms,selected]);if(stamp===key)return
 stamp=key;$('rooms').replaceChildren()
 const term=$('roomSearch').value.toLowerCase().trim()
 const visible=rooms.filter(r=>!!r.archived===archivedRooms&&(r.name+' #'+r.id).toLowerCase().includes(term))
 if(!visible.length)$('rooms').textContent='لسه مفيش رسائل من العملاء.'
 for(const r of visible){
  const button=document.createElement('button'),title=document.createElement('strong'),snippet=document.createElement('small')
  button.classList.toggle('activeTab',r.id===selected)
  title.textContent=(r.online?'🟢 ':'')+r.name+' #'+r.id+(r.unread?' · '+r.unread+' جديدة':'')
  snippet.textContent=r.body;button.append(title,snippet);$('rooms').append(button)
  button.onclick=()=>{
   if(sending||selected===r.id)return
   upload.reset();drafts.set(selected,draft.value);selected=r.id;draft.value=drafts.get(selected)||''
   $('who').textContent=r.name+' #'+r.id;$('archiveChat').hidden=false;reply.hidden=false;lastLine=0;historyBox.replaceChildren()
   ++seq;loading=false;showRooms(rooms);pollChats();draft.focus()
  }
 }
}
async function pollChats(message='',file=null){
 if($('panel').hidden||(!message&&(loading||sending||document.hidden)))return
 const id=$('chats').hidden?0:selected,version=++seq
 loading=true
 if(message){sending=true;reply.querySelector('button').disabled=true;$('chatStatus').textContent='جاري الإرسال…'}
 try{
  const data=await call('admin/chats',{id,message,file})
  if(file&&id===selected)upload.reset()
  if(message&&id===selected&&draft.value.trim()===message){draft.value='';drafts.delete(id)}
  if(version!==seq||$('panel').hidden)return
  const count=data.total-orders.length
  $('newOrders').hidden=!(count>0)
  $('newOrders').textContent='طلبات جديدة ('+count+') · عرض'
  $('mailState').textContent=({off:'تنبيهاتك على البريد غير مفعّلة',on:'تنبيهاتك على البريد مضبوطة',error:'تعذّر إرسال البريد. راجع إعدادات التنبيهات.'})[data.mail]||''
  showRooms(data.rooms)
  $('chatStatus').textContent='آخر تحديث '+new Date().toLocaleTimeString('ar-EG')
  if(!id)return
  const scroll=!lastLine||message||historyBox.scrollHeight-historyBox.scrollTop-historyBox.clientHeight<70
  for(const m of data.messages.filter(m=>m.id>lastLine)){
   const el=document.createElement('div'),label=document.createElement('small')
   el.className='chat-bubble '+(m.author==='awny'?'user':'bot')
   label.textContent=(m.author==='awny'?'عوني':'العميل')+' · '+new Date(m.sent).toLocaleString('ar-EG')
   el.append(label,m.body);attach(el,m,()=>call('admin/chats',{id,download:m.id}));mark(el,m,'awny');historyBox.append(el);lastLine=m.id
  }
  receipt(historyBox,data.seen)
  if(scroll)historyBox.scrollTop=historyBox.scrollHeight
 }catch(e){if(version===seq)$('chatStatus').textContent=message?'تعذّر تأكيد الإرسال. راجع آخر رسالة.':e.message}
 finally{if(version===seq)loading=false;if(message){sending=false;reply.querySelector('button').disabled=false}}
}
reply.onsubmit=run(async()=>{if(!selected||sending||(!draft.value.trim()&&!upload.file.files.length))return
 const target=selected,file=await upload.get();if(target===selected&&!sending)await pollChats(draft.value.trim()||'📎',file)})
function clearSelection(){
 drafts.set(selected,draft.value);draft.value='';selected=0;lastLine=0;upload.reset();historyBox.replaceChildren()
 $('who').textContent='اختار محادثة للرد';reply.hidden=true;$('archiveChat').hidden=true;stamp='';++seq;loading=false
}
$('archivedRooms').onchange=()=>{archivedRooms=$('archivedRooms').checked;clearSelection();showRooms(latestRooms);pollChats()}
$('archiveChat').onclick=run(async()=>{if(!selected||sending)return;await call('admin/archive',{id:String(selected),archived:!archivedRooms});clearSelection();await pollChats()})

setInterval(()=>pollChats(),4000)
document.addEventListener('visibilitychange',()=>pollChats())
const offer=$('offer')
async function overview(){
 const data=await call('admin/overview',{})
 if($('panel').hidden)return
 const v=data.visits
 $('metrics').textContent='متصفحات اليوم بتوقيت القاهرة · '+v.today+'   /   إجمالي المتصفحات · '+v.visitors+'   /   إجمالي المشاهدات · '+v.views+'   /   تأكيد طلب العميل بالبريد · '+(data.email?'مفعّل، بانتظار الإرسال '+data.waiting:'غير مفعّل')
 $('settingsTab').textContent='الخدمات والتقييمات ('+data.reviews.filter(r=>!r.state).length+')'
 $('offers').replaceChildren();$('moderation').textContent=data.reviews.length?'':'مفيش تقييمات حاليًا.'
 for(const o of data.offers){
 const a=card('offers',o.title,(o.active?'منشورة':'مخفية')+' · '+(o.price?o.price+' جنيه':'حسب الطلب'))
 const btn=document.createElement('button');btn.textContent='تعديل'
 btn.onclick=()=>{for(const key of Object.keys(o))offer.elements.namedItem(key).value=o[key];offer.elements.namedItem('active').checked=!!o.active;offer.elements.namedItem('title').focus()}
 a.append(btn)
 }
 for(const r of data.reviews){
 const a=card('moderation',r.alias+' · '+r.stars+'/5 · '+['قيد المراجعة','منشور','مخفي'][r.state],r.body+'\n'+r.orderid)
 for(const [state,label] of [[1,'نشر'],[2,'إخفاء']]){
 const btn=document.createElement('button');btn.textContent=label;btn.disabled=state===r.state
 btn.onclick=run(async()=>{await call('admin/moderate',{id:r.orderid,state});await overview()});a.append(btn)
 }
 }
}
$('settingsTab').onclick=run(async()=>{showTab('settings');await overview()})
offer.onsubmit=run(async()=>{const values=Object.fromEntries(new FormData(offer));values.active=offer.elements.namedItem('active').checked;await call('admin/offer',values);offer.reset();await overview();notice.textContent='اتحفظت الخدمة.'})
refresh().catch(()=>lock())
