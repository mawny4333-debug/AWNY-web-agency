if(location.hostname==="mawny4333-debug.github.io")location.replace("https://lucky-wholeness-production-50286298.up.railway.app/admin.html")
const $=id=>document.getElementById(id), login=$('login'),editor=$('editor'),notice=$('notice')
let orders=[]
function lock(){
 resetChats()
 orders=[];$('orders').replaceChildren();$('panel').hidden=true;login.hidden=false;editor.reset()
}
async function call(path,body){
 const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)}:{signal:AbortSignal.timeout(15000)})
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
 const filtered=orders.filter(o=>!$('filter').value||o.status===$('filter').value)
 $('count').textContent='الطلبات ('+filtered.length+')'
 if(!filtered.length)$('orders').textContent='مفيش طلبات هنا حاليًا.'
 for(const o of filtered){
 const a=card('orders',o.type+' · '+o.id,[new Date(o.created).toLocaleString('ar-EG'),o.name,o.email,o.details].join('\n'))
 const bar=document.createElement('div');bar.className='bar'
 const link=document.createElement('a');link.textContent='رد عبر Gmail ↗';link.target='_blank';link.rel='noopener'
 link.href='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(o.email)+'&su='+encodeURIComponent('AWNY web | طلب '+o.id)
 const select=$('filter').cloneNode(true);select.removeAttribute('id');select.setAttribute('aria-label','حالة الطلب');select.remove(0);select.value=o.status
 select.onchange=run(async()=>{select.disabled=true;try{await call('admin/status',{id:o.id,status:select.value});o.status=select.value;render();notice.textContent='اتحفظت الحالة.'}finally{select.value=o.status;select.disabled=false}})
 bar.append(link,select);a.append(bar)
 }
}
async function refresh(){orders=await call('admin/orders');login.hidden=true;$('panel').hidden=false;render();pollChats()}
login.onsubmit=run(async()=>{await call('admin/login',Object.fromEntries(new FormData(login)));login.reset();await refresh()})
$('logout').onclick=run(async()=>{await call('admin/logout',{});lock()})
$('filter').onchange=render
$('reload').onclick=run(refresh)
$('ordersTab').onclick=run(async()=>{showTab("inbox");$('gallery').hidden=true;await refresh()})
async function gallery(){
 const items=await call('projects');$('projects').replaceChildren()
 for(const item of items){
 const a=card('projects',item.title,item.description+'\n'+item.url)
 const edit=document.createElement('button'),del=document.createElement('button')
 edit.textContent='تعديل';del.textContent='حذف'
 edit.onclick=()=>{for(const k in item)editor.elements[k].value=item[k];editor.elements.title.focus()}
 del.onclick=run(async()=>{if(confirm('حذف '+item.title+' من المعرض؟')){await call('admin/remove',{id:String(item.id)});editor.reset();await gallery()}})
 a.append(edit,' ',del)
 }
}
$('projectsTab').onclick=run(async()=>{showTab("gallery");$('gallery').hidden=false;await gallery()})
editor.onsubmit=run(async()=>{await call('admin/project',Object.fromEntries(new FormData(editor)));editor.reset();await gallery();notice.textContent='تم نشر المشروع.'})

const reply=$('reply'),draft=reply.querySelector('textarea'),historyBox=$('history')
let selected=0,seq=0,loading=false,sending=false,stamp='',lastLine=0
const drafts=new Map()
function resetChats(){
 ++seq;selected=0;lastLine=0;loading=false;stamp='';drafts.clear();draft.value=''
 historyBox.replaceChildren();$('rooms').replaceChildren();$('who').textContent='اختار محادثة للرد';reply.hidden=true;$('unread').hidden=true
}
function showTab(id){
 for(const name of ['chats','inbox','gallery'])$(name).hidden=name!==id
 for(const [i,tab] of ['chatsTab','ordersTab','projectsTab'].entries())$(tab).classList.toggle('activeTab',['chats','inbox','gallery'][i]===id)
 ++seq;loading=false
}
$('chatsTab').onclick=()=>{showTab('chats');pollChats()}
function showRooms(rooms){
 const unread=rooms.reduce((sum,r)=>sum+r.unread,0)
 $('unread').textContent=unread;$('unread').hidden=!unread
 const key=JSON.stringify([rooms,selected]);if(stamp===key)return
 stamp=key;$('rooms').replaceChildren()
 if(!rooms.length)$('rooms').textContent='لسه مفيش رسائل من العملاء.'
 for(const r of rooms){
  const button=document.createElement('button'),title=document.createElement('strong'),snippet=document.createElement('small')
  button.classList.toggle('activeTab',r.id===selected)
  title.textContent=r.name+' #'+r.id+(r.unread?' · '+r.unread+' جديدة':'')
  snippet.textContent=r.body;button.append(title,snippet);$('rooms').append(button)
  button.onclick=()=>{
   if(sending||selected===r.id)return
   drafts.set(selected,draft.value);selected=r.id;draft.value=drafts.get(selected)||''
   $('who').textContent=r.name+' #'+r.id;reply.hidden=false;lastLine=0;historyBox.replaceChildren()
   ++seq;loading=false;showRooms(rooms);pollChats();draft.focus()
  }
 }
}
async function pollChats(message=''){
 if($('panel').hidden||(!message&&(loading||sending||document.hidden)))return
 const id=$('chats').hidden?0:selected,version=++seq
 loading=true
 if(message){sending=true;reply.querySelector('button').disabled=true;$('chatStatus').textContent='جاري الإرسال…'}
 try{
  const data=await call('admin/chats',{id,message})
  if(message&&id===selected&&draft.value.trim()===message){draft.value='';drafts.delete(id)}
  if(version!==seq||$('panel').hidden)return
  showRooms(data.rooms)
  $('chatStatus').textContent='آخر تحديث '+new Date().toLocaleTimeString('ar-EG')
  if(!id)return
  const scroll=!lastLine||message||historyBox.scrollHeight-historyBox.scrollTop-historyBox.clientHeight<70
  for(const m of data.messages.filter(m=>m.id>lastLine)){
   const el=document.createElement('div'),label=document.createElement('small')
   el.className='chat-bubble '+(m.author==='awny'?'user':'bot')
   label.textContent=(m.author==='awny'?'عوني':'العميل')+' · '+new Date(m.sent).toLocaleString('ar-EG')
   el.append(label,m.body);historyBox.append(el);lastLine=m.id
  }
  if(scroll)historyBox.scrollTop=historyBox.scrollHeight
 }catch(e){if(version===seq)$('chatStatus').textContent=message?'تعذّر تأكيد الإرسال. راجع آخر رسالة.':e.message}
 finally{if(version===seq)loading=false;if(message){sending=false;reply.querySelector('button').disabled=false}}
}
reply.onsubmit=e=>{e.preventDefault();if(selected&&draft.value.trim()&&!sending)pollChats(draft.value.trim())}
setInterval(()=>pollChats(),4000)
document.addEventListener('visibilitychange',()=>pollChats())
refresh().catch(()=>lock())
