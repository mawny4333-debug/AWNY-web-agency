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
  const art=document.querySelector('.hero-art');
  art?.addEventListener('pointermove',event=>{
    const r=art.getBoundingClientRect();
    const x=(event.clientX-r.left)/r.width-.5;
    const y=(event.clientY-r.top)/r.height-.5;
    art.style.setProperty('--art-x',`${x*12}px`);
    art.style.setProperty('--art-y',`${y*12}px`);
  });
}

// Lead form: prepare a WhatsApp message for the site owner.
document.querySelector('#project-form')?.addEventListener('submit',event=>{event.preventDefault();const data=new FormData(event.currentTarget);const message=`طلب جديد من موقع AWNY web%0Aالاسم: ${encodeURIComponent(data.get('name'))}%0Aنوع المشروع: ${encodeURIComponent(data.get('type'))}%0Aالتفاصيل: ${encodeURIComponent(data.get('details')||'لم يحدد بعد')}`;window.open(`https://wa.me/201220343149?text=${message}`,'_blank','noopener');});
// Reveal sections gently as they enter the viewport.
if('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('in-view');observer.unobserve(entry.target)}}),{threshold:.12});document.querySelectorAll('.work-card,.package-card,.request-box').forEach(el=>observer.observe(el));}

// Switch between the three illustrated mascot poses.
const mascotImage=document.querySelector('#mascot-image');
const poseButtons=[...document.querySelectorAll('.pose-btn')];
const poseFiles={ok:'assets/mascot-ok.png',mug:'assets/mascot-mug.png',laptop:'assets/mascot-laptop.png'};
poseButtons.forEach(button=>button.addEventListener('click',()=>{
  const pose=button.dataset.pose;
  if(!mascotImage||!poseFiles[pose])return;
  mascotImage.style.opacity='0';
  window.setTimeout(()=>{mascotImage.src=poseFiles[pose];mascotImage.alt=({ok:'شخصية AWNY تعمل إشارة تمام',mug:'شخصية AWNY تحمل مج الباشمبرمج',laptop:'شخصية AWNY تحمل لابتوب'}[pose]);mascotImage.style.opacity='1';},130);
  poseButtons.forEach(item=>item.classList.toggle('active',item===button));
}));
