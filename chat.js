(()=>{
 const $=id=>document.getElementById(id),panel=$('awny-chat'),launch=$('chat-launch'),form=$('chat-form'),name=$('chat-name'),input=$('chat-input'),log=$('chat-messages'),state=$('chat-state')
 const upload=picker(form)
 const storage='awny.live.1'
 let secret='',last=0,seen=0,busy=false,pending=false,version=0,temporary=false
 try{secret=localStorage.getItem(storage)||'';seen=Number(localStorage.getItem(storage+'.seen'))||0}catch{temporary=true}
 function intro(){log.textContent='';const p=document.createElement('p');p.textContent=tr('أهلًا بيك! اكتب سؤالك أو تفاصيل مشروعك هنا، وعوني هيرد عليك في نفس المحادثة.','Welcome! Send your question or brief and Awny will reply here.');log.append(p)}
 intro()
 function remember(id){seen=id;$('newReply').hidden=true;try{localStorage.setItem(storage+'.seen',id)}catch{}}
 function draw(rows){
  if(!rows.length)return
  name.hidden=true;name.required=false
  const latest=rows[rows.length-1]
  if(!panel.hidden&&!document.hidden)remember(latest.id)
  else if(latest.author==='awny'&&latest.id>seen)$('newReply').hidden=false
  if(latest.id<=last)return
  const scroll=!last||log.scrollHeight-log.scrollTop-log.clientHeight<70||latest.author==='visitor'
  for(const m of rows.filter(m=>m.id>last)){
   const el=document.createElement('div'),time=document.createElement('small')
   el.className='chat-bubble '+(m.author==='visitor'?'user':'bot')
   time.textContent=(m.author==='visitor'?tr('أنت','You'):tr('عوني','Awny'))+' · '+new Date(m.sent).toLocaleTimeString(tr('ar-EG','en-GB'),{hour:'2-digit',minute:'2-digit'})
   el.append(time,m.body)
   attach(el,m,async()=>{const r=await fetch(AWNY_CONFIG.API_BASE_URL+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,download:m.id})});return r.json()})
   mark(el,m,'visitor');log.append(el)
  }
  last=latest.id;if(scroll)log.scrollTop=log.scrollHeight
 }
 async function sync(message='',file=null){
  if(!secret&&!message){
 if(!panel.hidden&&!document.hidden)fetch(AWNY_CONFIG.API_BASE_URL+'/api/public',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(r=>r.json()).then(d=>$('presence').textContent=d.online?tr('عوني متصل الآن','Awny is online'):tr('اترك رسالة لعوني','Leave Awny a message')).catch(()=>{})
 return}
  if(!message&&(busy||pending||document.hidden))return
  const v=++version
  if(message){
   pending=true;form.querySelector('button').disabled=true;state.textContent=tr('جاري الإرسال…','Sending…')
   if(!secret){secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
   try{localStorage.setItem(storage,secret)}catch{temporary=true}}
  }
  busy=true
  try{
   const res=await awnyFetch(AWNY_CONFIG.API_BASE_URL+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,name:name.value.trim(),message,file,read:!panel.hidden&&!document.hidden})},45000)
   const data=await res.json()
   if(v!==version)return
   if(!res.ok||!Array.isArray(data.messages))throw Error()
   draw(data.messages);receipt(log,data.seen)
   if(data.online!==undefined)$('presence').textContent=data.online?tr('عوني متصل الآن','Awny is online'):tr('اترك رسالة لعوني','Leave Awny a message')
   if(file)upload.reset()
   if(message&&message===input.value.trim())input.value=''
   state.textContent=temporary?tr('المتابعة متاحة في الصفحة دي فقط.','Only available on this page.'):data.messages[data.messages.length-1]?.author==='visitor'?tr('اتسجلت رسالتك. هتلاقي الرد هنا.','Message saved. Replies will appear here.'):''
  }catch{if(v===version)state.textContent=message?tr('تعذّر تأكيد الإرسال. راجع المحادثة قبل إعادة المحاولة.','Could not confirm delivery. Check the chat before retrying.'):tr('تعذّر تحديث المحادثة. بنحاول تاني.','Unable to update. Retrying…')}
  finally{if(v===version)busy=false;if(message){pending=false;form.querySelector('button').disabled=false}}
 }
 function toggle(open){
  panel.hidden=!open;launch.hidden=open;launch.setAttribute('aria-expanded',String(open))
  if(open){remember(last);log.scrollTop=log.scrollHeight;(name.hidden?input:name).focus();sync()}else launch.focus()
 }
 launch.onclick=()=>toggle(true);$('chat-close').onclick=()=>toggle(false)
 panel.onkeydown=e=>{if(e.key==='Escape')toggle(false)}
 form.onsubmit=async e=>{e.preventDefault();if(pending||(!input.value.trim()&&!upload.file.files.length))return;if(!name.hidden&&!name.value.trim()){name.focus();return}
 try{const file=await upload.get();if(!pending)await sync(input.value.trim()||'📎',file)}catch(err){state.textContent=err.message}}
 function clearChat(){
  ++version;secret='';busy=false;last=seen=0;name.hidden=false;name.required=true;form.reset();upload.reset();intro();state.textContent='';$('newReply').hidden=true
 }
 $('forget').onclick=()=>{if(!pending&&confirm(tr('هتفقد الوصول للمحادثة من المتصفح ده. الرسائل هتفضل عند الإدارة. تكمل؟','Forget this chat in this browser? The conversation stays with the studio.'))){
  try{localStorage.removeItem(storage);localStorage.removeItem(storage+'.seen')}catch{}clearChat()
 }}
 window.addEventListener('storage',e=>{if(e.key===storage){clearChat();secret=e.newValue||'';sync()}})
 document.addEventListener('visibilitychange',()=>sync())
 sync();let ticks=0;setInterval(()=>{if(!panel.hidden||++ticks%4===0)sync()},4000)
})()
