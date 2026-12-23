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
 const a=document.createElement('a');a.href='#request';a.className='text-link';a.textContent='اطلب الخدمة ←';choose(a,i);card.append(a)
})
document.querySelectorAll('.package-card a').forEach((a,i)=>choose(a,[0,3,1][i]))
form.onsubmit=async e=>{
 e.preventDefault()
 const btn=form.querySelector('button'),out=document.querySelector('#receipt')
 btn.disabled=true;out.textContent='جاري إرسال طلبك…'
 try{
 const res=await fetch(api+'/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form))),signal:AbortSignal.timeout(15000)})
 if(!res.ok){out.textContent=res.status===400?'راجع الاسم والبريد والتفاصيل.':'تعذّر إرسال الطلب. حاول لاحقًا أو راسلنا على mawny4333@gmail.com';return}
 const {id}=await res.json();if(!id)throw Error()
 form.reset();out.textContent='استلمنا طلبك رقم '+id+' . احتفظ بالرقم، وهنرد عليك بالإيميل.'
 }catch{out.textContent='تعذّر تأكيد الاستلام. تواصل معنا على mawny4333@gmail.com'}finally{btn.disabled=false}
}
function display(list){
 const works=document.querySelector('#works')
 works.replaceChildren()
 if(!list.length){works.textContent='هنضيف أعمال جديدة قريب.';return}
 list.forEach(({title,description,url},i)=>{
 const row=document.createElement('article')
 row.className='project'
 row.innerHTML='<div><small></small><h3 dir="auto"></h3><p></p></div><div><a class="button ghost" target="_blank" rel="noopener">زيارة المشروع ↗</a> <a class="text-link" href="#request">اطلب مشروع مشابه ←</a></div>'
 row.querySelector('small').textContent=String(i+1).padStart(2,'0')+'   /   AWNY WEB'
 row.querySelector('h3').textContent=title;row.querySelector('p').textContent=description
 if(url)row.querySelector('a').href=url;else row.querySelector('a').remove()
 if(title==='MOSHA STORE')choose(row.querySelector('.text-link'),3)
 works.append(row)
 })
}
display([{title:'MOSHA STORE',description:'صمّمنا وطوّرنا موشا ستور لعرض الملابس والإكسسوارات الرجالي.',url:'https://mosha-store-production.up.railway.app/'}])
fetch(api+'/api/projects').then(r=>r.json()).then(data=>{if(Array.isArray(data))display(data)}).catch(()=>{})
