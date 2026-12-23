const toggle=document.querySelector('.menu-toggle');
const nav=document.querySelector('#nav');
toggle.addEventListener('click',()=>nav.classList.toggle('open'));
nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>nav.classList.remove('open')));
document.querySelector('#year').textContent=new Date().getFullYear();
const sections=[...document.querySelectorAll('main section[id]')];
const links=[...nav.querySelectorAll('a')];
window.addEventListener('scroll',()=>{let current='home';sections.forEach(section=>{if(window.scrollY>=section.offsetTop-150)current=section.id});links.forEach(link=>link.classList.toggle('active',link.getAttribute('href')==='#'+current));},{passive:true});

// Cursor-following light, gentle parallax and 3D card tilt.
const finePointer=window.matchMedia('(pointer:fine)').matches;
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if(finePointer&&!reduceMotion){
  let targetX=0,targetY=0,currentX=0,currentY=0,raf=0;
  const cards=[...document.querySelectorAll('.service-card')];
  const move=(event)=>{
    targetX=event.clientX-window.innerWidth/2;
    targetY=event.clientY-window.innerHeight/2;
    document.documentElement.style.setProperty('--mx',`${event.clientX}px`);
    document.documentElement.style.setProperty('--my',`${event.clientY}px`);
  };
  const animate=()=>{
    currentX+=(targetX-currentX)*.10; currentY+=(targetY-currentY)*.10;
    document.documentElement.style.setProperty('--pointer-x',`${currentX}px`);
    document.documentElement.style.setProperty('--pointer-y',`${currentY}px`);
    raf=requestAnimationFrame(animate);
  };
  window.addEventListener('pointermove',move,{passive:true});
  animate();
  cards.forEach(card=>{
    card.addEventListener('pointermove',event=>{
      const r=card.getBoundingClientRect();
      const x=event.clientX-r.left, y=event.clientY-r.top;
      const rx=((y/r.height)-.5)*-7, ry=((x/r.width)-.5)*8;
      card.style.setProperty('--card-x',`${x}px`);
      card.style.setProperty('--card-y',`${y}px`);
      card.style.transform=`perspective(850px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-5px)`;
    });
    card.addEventListener('pointerleave',()=>{card.style.transform='';});
  });
}
const form=document.querySelector('#project-form'),api=AWNY_CONFIG.API_BASE_URL
function choose(a,i){a.onclick=()=>{form.elements.type.selectedIndex=i+1}}
document.querySelectorAll('.service-card').forEach((card,i)=>{
 const a=document.createElement('a');a.href='#request';a.className='text-link';a.textContent=tr('اطلب الخدمة ←','Request service →');choose(a,i);card.append(a)
})
document.querySelectorAll('.package-card a').forEach((a,i)=>choose(a,[0,3,1][i]))
form.onsubmit=async e=>{
 e.preventDefault()
 const btn=form.querySelector('button'),out=document.querySelector('#receipt')
 btn.disabled=true;out.textContent=tr('جاري إرسال طلبك…','Submitting…')
 try{
 const res=await fetch(api+'/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(form)),lang:englishUI?'en':'ar'}),signal:AbortSignal.timeout(15000)})
 if(!res.ok){out.textContent=res.status===400?tr('راجع الاسم والبريد والتفاصيل.','Check your name, email and description.'):tr('تعذّر إرسال الطلب. حاول لاحقًا أو راسلنا على mawny4333@gmail.com','Unable to submit. Please retry or email mawny4333@gmail.com');return}
 const {id}=await res.json();if(!id)throw Error()
 reviewSection.hidden=true;tracker.elements.namedItem('email').value=form.elements.namedItem('email').value;tracker.elements.namedItem('id').value=id;resultBox.textContent='';form.reset();out.textContent=tr('استلمنا طلبك رقم ','Your reference is ')+id+tr(' . احتفظ بالرقم، وهنرد عليك بالإيميل.','. Save this number. We will reply by email.');const go=document.createElement('a');go.href='#track';go.className='text-link';go.textContent=tr(' متابعة الطلب ←',' Track order →');out.append(go)
 }catch{out.textContent=tr('تعذّر تأكيد الاستلام. تواصل معنا على mawny4333@gmail.com','Unable to confirm receipt. Contact mawny4333@gmail.com')}finally{btn.disabled=false}
}
let selectedCategory='all',allProjects=[]
const filters=document.querySelector('#workFilters')
filters.onclick=e=>{if(e.target.dataset.cat){selectedCategory=e.target.dataset.cat;display(allProjects)}}
function display(list){
 allProjects=list
 for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.cat===selectedCategory))
 list=list.filter(x=>selectedCategory==='all'||selectedCategory===(x.category||(x.title==='MOSHA STORE'?'store':'web')))
 const works=document.querySelector('#works')
 works.replaceChildren()
 if(!list.length){works.textContent=tr('مفيش أعمال منشورة في القسم ده حاليًا.','No published projects in this category yet.');return}
 list.forEach(({title,description,url,category,en,features,featuresEn},i)=>{
 const row=document.createElement('article')
 row.className='project'
 row.innerHTML='<div><small></small><h3 dir="auto"></h3><p></p></div><div><a class="button ghost" target="_blank" rel="noopener">زيارة المشروع ↗</a> <a class="text-link" href="#request">اطلب مشروع مشابه ←</a></div>'
 row.querySelector('small').textContent=String(i+1).padStart(2,'0')+'   /   AWNY WEB'
 row.querySelector('h3').textContent=title;row.querySelector('p').textContent=englishUI&&en?en:description
 if(englishUI){row.querySelector('a').textContent='View project ↗';row.querySelector('.text-link').textContent='Request a similar project →'}
 const details=englishUI?featuresEn||features:features
 if(details){
 const more=document.createElement('details'),label=document.createElement('summary'),text=document.createElement('p')
 label.textContent=tr('تفاصيل التنفيذ','Project details');text.textContent=details;more.append(label,text);row.firstChild.append(more)
 }
 if(url)row.querySelector('a').href=url;else row.querySelector('a').remove()
 row.querySelector('.text-link').onclick=()=>{
 const match=window.catalog?.find(x=>x.id===(category==='store'||title==='MOSHA STORE'?4:category==='design'?3:1))
 if(match)form.elements.type.value=match.title
 else form.elements.type.selectedIndex=form.elements.type.options.length-1
 if(!form.elements.details.value)form.elements.details.value=tr('مشروع مشابه لـ ','Similar to ')+title+' — '
 }
 works.append(row)
 })
}
display([{title:'MOSHA STORE',description:tr('صمّمنا وطوّرنا موشا ستور لعرض الملابس والإكسسوارات الرجالي.','We built MOSHA STORE for men’s fashion and accessories.'),url:'https://mosha-store-production.up.railway.app/'}])
fetch(api+'/api/projects').then(r=>r.json()).then(data=>{if(Array.isArray(data))display(data)}).catch(()=>{})

const tracker=document.getElementById('tracker'),resultBox=document.getElementById('progressResult')
const translatedStatus=s=>englishUI?({'جديد':'New','قيد التنفيذ':'In progress','مكتمل':'Completed','ملغي':'Cancelled'})[s]||s:s
const reviewSection=document.getElementById('reviewSection')
let lookup=0
tracker.oninput=()=>{reviewSection.hidden=true;lookup++;resultBox.replaceChildren()}
tracker.onsubmit=async e=>{
 e.preventDefault()
 reviewSection.hidden=true;const version=++lookup
 resultBox.textContent=tr('بنراجع الطلب…','Looking up your order…')
 try{
 const r=await fetch(api+'/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(tracker))),signal:AbortSignal.timeout(12000)})
 const data=await r.json()
 if(version!==lookup)return
 if(!r.ok){resultBox.textContent=r.status===404?tr('راجع رقم الطلب والإيميل مع بعض.','Check your order number and email together.'):r.status===429?tr('محاولات كتير. جرّب بعد دقيقة.','Too many attempts. Try in a minute.'):tr('تعذّر عرض الطلب حاليًا.','Order information is unavailable.');return}
 resultBox.replaceChildren()
 const title=document.createElement('strong');title.textContent=(englishUI?window.catalog?.find(x=>x.title===data.type)?.en||data.type:data.type)+' · '+translatedStatus(data.status)
 reviewSection.hidden=data.status!=='مكتمل'
 document.getElementById('reviewMsg').textContent=''
 resultBox.append(title)
 const stages=['جديد','قيد التنفيذ','مكتمل']
 if(stages.includes(data.status)){
 const rail=document.createElement('div');rail.className='rail'
 stages.forEach((s,i)=>{const step=document.createElement('span');step.textContent=translatedStatus(s);if(i<=stages.indexOf(data.status))step.className='done';rail.append(step)})
 resultBox.append(rail)
 }
 const summary=document.createElement('p')
 summary.textContent=tr('سعر المشروع  ·  ','Project price · ')+(data.price?data.price+tr(' جنيه مصري',' EGP'):tr('لم يُحدّد بعد','To be confirmed'))+tr('\nموعد التسليم  ·  ','\nDelivery date · ')+(data.due||tr('لم يُحدّد بعد','To be confirmed'))+tr('\nآخر تحديث  ·  ','\nUpdated · ')+new Date(data.updated).toLocaleString(tr('ar-EG','en-GB'))
 resultBox.append(summary)
 }catch{if(version===lookup)resultBox.textContent=tr('تعذّر الاتصال. جرّب مرة تانية.','Connection failed. Please retry.')}
}
