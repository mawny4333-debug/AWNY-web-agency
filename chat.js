(() => {
  const launch=document.getElementById('chat-launch'), panel=document.getElementById('awny-chat');
  const close=document.getElementById('chat-close'), form=document.getElementById('chat-form');
  const input=document.getElementById('chat-input'), messages=document.getElementById('chat-messages');
  if(!launch||!panel||!form)return;
  const api=(window.AWNY_CONFIG?.API_BASE_URL||'').replace(/\/$/,'');
  let sessionId=localStorage.getItem('awny_chat_session');
  if(!sessionId){sessionId=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random());localStorage.setItem('awny_chat_session',sessionId);}
  launch.addEventListener('click',()=>{panel.hidden=false;launch.hidden=true;input.focus();});
  close.addEventListener('click',()=>{panel.hidden=true;launch.hidden=false;});
  function bubble(text,who){const el=document.createElement('div');el.className='chat-bubble '+who;el.textContent=text;messages.appendChild(el);messages.scrollTop=messages.scrollHeight;return el;}
  form.addEventListener('submit',async e=>{
    e.preventDefault();const message=input.value.trim();if(!message)return;
    bubble(message,'user');input.value='';const pending=bubble('جاري تجهيز الرد…','bot');
    try{
      const response=await fetch(api+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId,message})});
      if(!response.ok)throw new Error('backend unavailable');
      const data=await response.json();pending.textContent=data.reply||'وصلت رسالتك. فريق الدعم هيتابع معاك.';
    }catch(_){
      pending.textContent='الشات المباشر قيد التفعيل حالياً. تقدر تتواصل فوراً مع دعم واتساب من الزر أسفل المحادثة.';
    }
    messages.scrollTop=messages.scrollHeight;
  });
})();