(()=>{
 const node=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el}
 const by=id=>document.getElementById(id),grid=document.querySelector('.service-grid'),select=form.elements.namedItem('type')
 let visitor=''
 try{visitor=localStorage.getItem('awny.visitor')||crypto.randomUUID();localStorage.setItem('awny.visitor',visitor)}catch{}
 function renderServices(offers){
 const selected=select.value
 select.replaceChildren(new Option(tr('اختار نوع المشروع','Choose a service'),''));grid.replaceChildren()
 const pick=(a,o)=>{a.onclick=()=>{select.value=o?.title||tr('مشروع آخر','Other project')}}
 for(const [i,o] of offers.entries()){
 const title=englishUI?o.en:o.title,card=node('article','','service-card')
 const order=node('a',tr('اطلب الخدمة ←','Request service →'),'text-link')
 order.href='#request';pick(order,o)
 const option=new Option(title,o.title);select.add(option)
 card.append(node('div',['⌘','◈','✳','▣','↗','✉'][o.id-1]||'✦','service-icon'),node('h3',title),node('p',englishUI?o.english:o.description),node('strong',o.price?tr('من ','From ')+o.price+tr(' جنيه',' EGP'):tr('السعر حسب المشروع','Custom quote'),'offerPrice'),order,node('span',String(i+1).padStart(2,'0'),'service-number'))
 grid.append(card)
 }
 select.add(new Option(tr('مشروع آخر','Other project'),tr('مشروع آخر','Other project')))
 if([...select.options].some(o=>o.value===selected))select.value=selected
 document.querySelectorAll('.package-card a').forEach((a,i)=>pick(a,offers.find(o=>o.id===[1,4,2][i])))
 }
 const reviews=by('reviewsList')
 by('review').querySelector('button').disabled=false
 fetch(api+'/api/public',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({visitor})}).then(r=>r.json()).then(data=>{
 if(!data.offers)throw Error()
 window.catalog=data.offers;renderServices(data.offers)
 reviews.textContent=data.reviews.length?'':tr('لسه مفيش تقييمات منشورة. بعد استلام مشروعك تقدر تضيف رأيك من تتبّع الطلب.','No published reviews yet. Review a completed project through order tracking.')
 for(const r of data.reviews){
 const a=node('article','','box');a.dir='auto'
 a.append(node('strong',r.alias),node('div','★'.repeat(r.stars),'stars'),node('p',r.body));reviews.append(a)
 }
 }).catch(()=>{reviews.textContent=tr('تعذّر تحميل التقييمات حاليًا.','Reviews unavailable.')})
 const review=by('review')
 review.onsubmit=async e=>{
 e.preventDefault()
 const out=by('reviewMsg'),btn=review.querySelector('button')
 btn.disabled=true
 try{
 const r=await fetch(api+'/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(tracker)),...Object.fromEntries(new FormData(review))})})
 out.textContent=r.ok?tr('شكرًا! تقييمك في انتظار المراجعة.','Thanks! Your review is awaiting approval.'):r.status===409?tr('الطلب ده اتقيّم قبل كده.','This order has already been reviewed.'):tr('راجع البيانات وحالة الطلب.','Check your details and order status.')
 if(r.ok)review.reset()
 }catch{out.textContent=tr('تعذّر الإرسال.','Could not submit.')}finally{btn.disabled=false}
 }
})()
