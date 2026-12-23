self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('push',e=>{
 let kind
 try{kind=e.data.json().kind}catch{}
 const chat=kind==='chat'
 const message=chat?'وصلتك رسالة من عميل. افتح المحادثات للرد.':kind==='order'?'وصلك طلب خدمة جديد. افتح الطلبات لمراجعته.':'إشعارات عوني ويب شغّالة على الجهاز ده.'
 const options={body:message,lang:'ar',dir:'rtl',icon:'/admin-icon.png',data:{tab:chat?'chats':'inbox'},silent:false}
 if(chat){options.tag='awny-chat';options.renotify=true}
 e.waitUntil(self.registration.showNotification('AWNY web',options))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 const tab=event.notification.data?.tab==='chats'?'chats':'inbox'
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  const admin=windows.find(w=>new URL(w.url).pathname==='/admin.html')
  if(admin){admin.postMessage({awnyTab:tab});return admin.focus()}
  return self.clients.openWindow('/admin.html#'+tab)
 })())
})
