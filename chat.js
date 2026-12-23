(()=>{
 const $=id=>document.getElementById(id),panel=$('awny-chat'),launch=$('chat-launch'),form=$('chat-form'),name=$('chat-name'),input=$('chat-input'),log=$('chat-messages'),state=$('chat-state')
 const storage='awny.live.1'
 let secret='',last=0,seen=0,busy=false,pending=false,version=0,temporary=false
 try{secret=localStorage.getItem(storage)||'';seen=Number(localStorage.getItem(storage+'.seen'))||0}catch{temporary=true}
 function intro(){log.textContent='';const p=document.createElement('p');p.textContent='أهلًا بيك! اكتب سؤالك أو تفاصيل مشروعك هنا، وعوني هيرد عليك في نفس المحادثة.';log.append(p)}
 intro()
 function remember(id){seen=id;$('newReply').hidden=true;try{localStorage.setItem(storage+'.seen',id)}catch{}}
 function draw(rows){
  if(!rows.length)return
  name.hidden=true;name.required=false
  const latest=rows.at(-1)
  if(!panel.hidden&&!document.hidden)remember(latest.id)
  else if(latest.author==='awny'&&latest.id>seen)$('newReply').hidden=false
  if(latest.id<=last)return
  const scroll=!last||log.scrollHeight-log.scrollTop-log.clientHeight<70||latest.author==='visitor'
  for(const m of rows.filter(m=>m.id>last)){
   const el=document.createElement('div'),time=document.createElement('small')
   el.className='chat-bubble '+(m.author==='visitor'?'user':'bot')
   time.textContent=(m.author==='visitor'?'أنت':'عوني')+' · '+new Date(m.sent).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})
   el.append(time,m.body);log.append(el)
  }
  last=latest.id;if(scroll)log.scrollTop=log.scrollHeight
 }
 async function sync(message=''){
  if(!secret&&!message)return
  if(!message&&(busy||pending||document.hidden))return
  const v=++version
  if(message){
   pending=true;form.querySelector('button').disabled=true;state.textContent='جاري الإرسال…'
   if(!secret){secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
   try{localStorage.setItem(storage,secret)}catch{temporary=true}}
  }
  busy=true
  try{
   const res=await fetch(AWNY_CONFIG.API_BASE_URL+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,name:name.value.trim(),message}),signal:AbortSignal.timeout(12000)})
   const data=await res.json()
   if(v!==version)return
   if(!res.ok||!Array.isArray(data.messages))throw Error()
   draw(data.messages)
   if(message&&message===input.value.trim())input.value=''
   state.textContent=temporary?'المتابعة متاحة في الصفحة دي فقط.':data.messages.at(-1)?.author==='visitor'?'اتسجلت رسالتك. هتلاقي الرد هنا.':''
  }catch{if(v===version)state.textContent=message?'تعذّر تأكيد الإرسال. راجع المحادثة قبل إعادة المحاولة.':'تعذّر تحديث المحادثة. بنحاول تاني.'}
  finally{if(v===version)busy=false;if(message){pending=false;form.querySelector('button').disabled=false}}
 }
 function toggle(open){
  panel.hidden=!open;launch.hidden=open;launch.setAttribute('aria-expanded',String(open))
  if(open){remember(last);log.scrollTop=log.scrollHeight;(name.hidden?input:name).focus();sync()}else launch.focus()
 }
 launch.onclick=()=>toggle(true);$('chat-close').onclick=()=>toggle(false)
 panel.onkeydown=e=>{if(e.key==='Escape')toggle(false)}
 form.onsubmit=e=>{e.preventDefault();if(pending||!input.value.trim())return;if(!name.hidden&&!name.value.trim()){name.focus();return}sync(input.value.trim())}
 function clearChat(){
  ++version;secret='';busy=false;last=seen=0;name.hidden=false;name.required=true;form.reset();intro();state.textContent='';$('newReply').hidden=true
 }
 $('forget').onclick=()=>{if(!pending&&confirm('هتفقد الوصول للمحادثة من المتصفح ده. الرسائل هتفضل عند الإدارة. تكمل؟')){
  try{localStorage.removeItem(storage);localStorage.removeItem(storage+'.seen')}catch{}clearChat()
 }}
 window.addEventListener('storage',e=>{if(e.key===storage){clearChat();secret=e.newValue||'';sync()}})
 document.addEventListener('visibilitychange',()=>sync())
 sync();let ticks=0;setInterval(()=>{if(!panel.hidden||++ticks%4===0)sync()},4000)
})()
