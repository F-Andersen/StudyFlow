const $=q=>document.querySelector(q), main=$('main'),dlg=$('dialog'),root=$('header')
const esc=v=>String(v??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]))
const btn=(a,t,c='soft',data='',tip='')=>`<button type="button" class="${c}" data-a="${a}" data-id="${esc(data)}" ${tip?'title="'+esc(tip)+'" aria-label="'+esc(tip)+'"':''}>${t}</button>`
const ib=(a,i,t,id='',c='icon')=>btn(a,ic(i),c,id,t)
const meter=(v,n)=>`<div class="meter"><div style="width:${n?Math.min(v/n*100,100):0}%"></div></div>`
function pop(title,body){if(dlg.open)dlg.close();dlg.innerHTML=`<div class="line"><h2 id="modal-heading">${esc(title)}</h2>${ib('close','x','Закрити')}</div>${body}`;dlg.showModal();dlg.scrollTop=0}
function toast(t){$('#toast').textContent=t;$('#toast').className='show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').className='',3700)}
function label(e){return e.title||tracks[e.k]}
function badge(k){return `<span class="badge ${k}">${ico(k)}</span>`}
let sel=today(),mode='week',toastTimer,storage=true
const key='studyflow.calendar.v1'
function restore(){
 try{
 const saved=localStorage.getItem(key)
 if(saved)return JSON.parse(saved)
 // Keep edits made in the first local preview.
 const old=JSON.parse(localStorage.getItem('studyflow.v2')||'{}')
 return Object.fromEntries(Object.entries(old.data||{}).filter(([k])=>/^[dw]\./.test(k)).map(([k,r])=>[k,r.v]))
 }catch{storage=false;return {}}
}
let db=restore()
const get=(k,f=null)=>db[k]??f
function persist(){
 try {localStorage.setItem(key,JSON.stringify(db));storage=true}
 catch{storage=false;toast('Браузер заборонив збереження. Зміни діють до закриття сторінки.')}
}
function set(k,v){if(v===null)delete db[k];else db[k]=v;persist()}
function render(){
 root.innerHTML=`<div class="wrap top">${btn('now',brand+'StudyFlow','brand')}<div class="sublabel">${ic('cal')}Календар навчання</div><div class="tools"><span class="local">${ic('folder',17)}${storage?'На пристрої':'Без збереження'}</span></div></div>`
 main.innerHTML=calendar()
}
const template=i=>get('w.'+i,defaults[i]),plan=s=>get('d.'+s,template(week(s))).slice().sort((a,b)=>a.time.localeCompare(b.time)),done=(s,e)=>!!get('done.'+s+'.'+e.id)
const topic=e=>e.note||({js:'Веб і JavaScript',en:'Англійська A1',py:'Теорія та практика',ai:'Машинне навчання',gym:'Тренування',other:'Власний план'})[e.k]
function hero(){
 const a=plan(sel),c=a.filter(e=>done(sel,e)).length
 return `<section class="hero"><div class="kicker">${a.length?'ПЛАН НА ДЕНЬ':'ЧАС ДЛЯ СЕБЕ'}</div><h2>${a.length?fmt(totalMinutes(a)):'Вихідний'}</h2><p>${a.length?'Виконано '+c+' з '+a.length:'Сьогодні можна відпочити.'}</p>${a.length?meter(c,a.length):''}${cat}</section>`
}

function slot(s,e,mini=false){
 let ok=done(s,e)
 return btn('open',mini?esc(label(e)):`<span class="evtitle">${ok?ic('check',17):ico(e.k)}<strong>${esc(label(e))}</strong></span><time>${e.time} – ${end(e)}</time>`,`event ${e.k} ${ok?'completed':''}`,s+'~'+e.id,label(e)+' · '+e.time+' – '+end(e))
}
function dateCell(s,mini=false){
 const list=plan(s),i=week(s),selc=s===sel?' selected':'',now=s===today()?' current':'',outside=mini&&s.slice(0,7)!==sel.slice(0,7)
 return `<div class="day${selc+now} ${outside?'dim':''}" data-a="pick" data-id="${s}">${btn('pick',`${mini?'':`<span>${shortdays[i]}</span>`}<b>${+s.slice(-2)}</b>`,'dayhead',s,dnames[i]+', '+longDay(s))}<div class="dots">${list.slice(0,4).map(e=>`<i class="${e.k}"></i>`).join('')}</div><div class="events">${list.slice(0,mini?3:Infinity).map(e=>slot(s,e,mini)).join('')}${mini&&list.length>3?'<small>Ще '+(list.length-3)+'</small>':''}${!list.length&&!mini?`<div class="rest">${sleepy}<strong>Відпочинок</strong></div>`:''}</div>${mini?'':`<div class="dayfoot">${list.length?ic('time',14)+fmt(list.reduce((a,e)=>a+e.len,0)):'Вихідний'}${ib('add','plus','Додати на '+longDay(s),s)}</div>`}</div>`
}
function calendar(){
let mini=mode==='month',d=date(sel),dates=visibleDays(sel,mode),start=dates[0],list=plan(sel)
 let weekly=dates.filter(s=>!mini||s.slice(0,7)===sel.slice(0,7)).flatMap(s=>plan(s).map(e=>({...e,ok:done(s,e)})))
 const last=date(dates.at(-1)),heading=!mini&&last.getMonth()!==date(start).getMonth()?months[date(start).getMonth()]+' – '+months[last.getMonth()]:months[d.getMonth()]
 return `<div class="toolbar"><div class="row heading"><h1>${heading} <span>${d.getFullYear()}</span></h1><div class="prevnext">${ib('prev','back','Назад')}${ib('next','next','Далі')}</div>${btn('now','Сьогодні','soft todaybtn')}</div><div class="row controls"><div class="switch">${btn('mode','Тиждень',!mini?'on':'','week')}${btn('mode','Місяць',mini?'on':'','month')}</div>${btn('add',ic('plus')+'Додати заняття','primary',sel)}</div></div>
 <section class="gridbox card"><div class="grid ${mode}">${mini?shortdays.map(n=>'<div class="dw">'+n+'</div>').join(''):''}${dates.map(s=>dateCell(s,mini)).join('')}</div>
 <div class="summary"><div class="row"><strong>${mini?'За місяць':'За тиждень'}</strong><span>${weekly.filter(e=>e.ok).length} з ${weekly.length} виконано</span>${meter(weekly.filter(e=>e.ok).length,weekly.length)}<span class="sumTime">${fmt(weekly.reduce((a,e)=>a+e.len,0))} у плані</span></div></div></section>
 <div class="below"><section class="card plan"><div class="line"><div><h2>${sel===today()?'План на сьогодні':dnames[week(sel)]}<span class="date">${longDay(sel)}</span></h2></div></div>
 ${list.length?list.map(e=>daily(e,sel)).join(''):`<div class="empty">${sleepy}<h3>Вільний день</h3><p>Можна відпочити або додати коротке заняття.</p>${btn('add','Додати заняття','soft',sel)}</div>`}</section>${hero()}</div>`
}
function daily(e,s){let id=s+'~'+e.id,ok=done(s,e)
 return `<div class="task ${ok?'checked':''}">${btn('done',ok?ic('check',15):'','checkbox '+(ok?'yes':''),id,ok?'Зняти відмітку':'Позначити виконаним')}${btn('open',badge(e.k)+`<span class="grow"><b>${esc(label(e))}</b><small>${esc(topic(e,s))}</small></span><span class="duration">${fmt(e.len)}<small>${e.time} – ${end(e)}</small></span>`,'taskinfo',id)}${ib('open','edit','Змінити заняття',id)}</div>`}
function item(ref){let [s,id]=ref.split('~');return [s,plan(s).find(e=>e.id===id)]}
function editEvent(s,e,idx){
 let rec=idx!==undefined,t=e||{k:'js',time:'18:00',len:60}
 pop((rec?dnames[idx]+' · ':'')+(e?'Змінити заняття':'Додати заняття'),`<form id="edit"><label>Напрям<select name="k">${Object.entries(tracks).map(([k,n])=>`<option value="${k}" ${k===t.k?'selected':''}>${n}</option>`).join('')}</select></label>
 <label>Назва або курс<input name="title" maxlength="60" placeholder="Наприклад, курс Docker" value="${esc(t.title)}"></label><label>Тема<input name="note" maxlength="120" placeholder="Наприклад, змінні та типи даних" value="${esc(t.note)}"></label>
 ${rec?'':`<label>Дата<input name="s" type="date" min="2020-01-01" max="2099-12-31" required value="${s}"></label>`}<div class="pair"><label>Початок<input type="time" name="time" value="${t.time}" required></label><label>Тривалість, хв<input type="number" min="5" max="600" step="1" name="len" required value="${t.len}"></label></div>
 <div id="issue"></div><div class="line actions">${e?btn('del','Видалити','danger'):'<span></span>'}<button class="primary">Зберегти</button></div></form>`)
 let f=$('#edit')
 if(!e)f.elements.k.onchange=()=>f.elements.len.value=({en:25,gym:60,js:120,py:120,ai:90,other:60})[f.elements.k.value]
 const finish=()=>{dlg.close();render();}
 const remove=()=>{if(rec)set('w.'+idx,template(idx).filter(r=>r.id!==e.id));else{set('d.'+s,plan(s).filter(r=>r.id!==e.id))}}
 if(e)$('[data-a="del"]').onclick=()=>{if(!confirm('Прибрати це заняття з плану?'))return;remove();finish()}
 f.onsubmit=ev=>{
 ev.preventDefault();let data=Object.fromEntries(new FormData(f)),dest=data.s;delete data.s
 data.len=+data.len;data.title=data.title.trim();data.note=data.note.trim()
 let same=rec||s===dest
 let a=(rec?template(idx):plan(dest)).filter(r=>!e||!same||r.id!==e.id)
 const err=validate(data,a);if(err){$('#issue').textContent=err;return}
 data.id=same&&e?e.id:uid()
 if(e&&!same){remove();if(done(s,e))set('done.'+dest+'.'+data.id,true)}
 if(!rec)sel=dest
 set(rec?'w.'+idx:'d.'+dest,[...a,data].sort((a,b)=>a.time.localeCompare(b.time)))
 finish()
 }
}
function boot(){
 document.addEventListener('click',ev=>{
 let b=ev.target.closest('[data-a]');if(!b)return
 const a=b.dataset.a,id=b.dataset.id
 if(a==='pick')sel=id
 else if(a==='now')sel=today()
 else if(a==='mode')mode=id

 else if(a==='prev'||a==='next')sel=navigate(sel,mode,a==='prev'?-1:1)
 else if(a==='add')return editEvent(id)
 else if(a==='close')return dlg.close()
 else if(a==='open')return editEvent(...item(id))
 else if(a==='done'){
   const [s,e]=item(id)
   set('d.'+s,plan(s))
   set('done.'+s+'.'+e.id,!done(s,e))
 }
 else return
 render()
 })
 window.addEventListener('storage',e=>{if(e.key===key&&!dlg.open){db=restore();render()}})
 render()
}
