const englishUI=document.documentElement.lang==='en'
const tr=(ar,en)=>englishUI?en:ar
function picker(parent){
 const label=document.createElement('label'),file=document.createElement('input'),title=document.createElement('span')
 file.type='file';file.accept='.jpg,.jpeg,.png,.pdf,.txt';file.className='filePick'
 const hint=tr('＋ إرفاق ملف','＋ Attach')+' · JPG PNG PDF TXT · 2 MB'
 title.textContent=hint;label.className='attachment';label.append(file,title);parent.prepend(label)
 file.onchange=()=>{title.textContent=file.files[0]?.name||hint}
 return {file,reset(){file.value='';title.textContent=hint},async get(){
 const item=file.files[0];if(!item)return null
 const ext=item.name.split('.').pop().toLowerCase().replace(/^jpeg$/,'jpg')
 if(!['jpg','png','pdf','txt'].includes(ext)||!item.size||item.size>2097152)throw Error(tr('راجع نوع الملف وحجمه.','Check file type and size.'))
 const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('File error'));reader.readAsDataURL(item)})
 return {ext,data}
 }}
}
function attach(el,m,load){
 if(!m.ext)return
 const button=document.createElement('button');button.type='button';button.textContent=tr('تنزيل','Download')+' ↓ '+m.ext.toUpperCase()
 button.onclick=async()=>{
 button.disabled=true
 try{
 const file=await load()
 if(!file?.data||file.ext!==m.ext)throw Error()
 const picture=['jpg','png'].includes(file.ext)
 const blob=new Blob([Uint8Array.from(atob(file.data),x=>x.charCodeAt(0))],{type:picture?(file.ext==='jpg'?'image/jpeg':'image/png'):'application/octet-stream'})
 if(picture&&!el.querySelector('img')){
 const img=document.createElement('img');img.alt=tr('معاينة المرفق','Attachment preview')
 const preview=URL.createObjectURL(blob);img.onload=img.onerror=()=>URL.revokeObjectURL(preview);img.src=preview;el.append(img)
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='AWNY-'+m.id+'.'+file.ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch{button.textContent=tr('إعادة التنزيل','Retry download')}finally{button.disabled=false}
 }
 el.append(button)
}
function receipt(log,seen){
 for(const el of log.querySelectorAll('[data-mid]'))el.textContent=Number(el.dataset.mid)<=seen?tr('✓✓ تمت القراءة','✓✓ Read'):tr('✓ تم الإرسال','✓ Sent')
}
function mark(el,m,who){
 if(m.author!==who)return
 const small=document.createElement('small');small.dataset.mid=m.id;el.append(small)
}

// Avoid depending on AbortSignal.timeout in older mobile browsers.
async function awnyFetch(url, options, milliseconds) {
 const controller = typeof AbortController === 'function' ? new AbortController() : null
 let timer
 try {
  const deadline = new Promise((_,reject)=>{
   timer=setTimeout(()=>{
    reject(new Error(tr('انتهت مهلة الاتصال. راجع اتصالك وحاول مرة أخرى.','Connection timed out. Please retry.')))
    if(controller)controller.abort()
   },milliseconds)
  })
  const request=fetch(url,controller?{...options,signal:controller.signal}:options)
  return await Promise.race([request,deadline])
 } finally { clearTimeout(timer) }
}
