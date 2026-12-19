const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const cityLabel=v=>v==='new'?'Nova na cidade':v==='back'?'De volta à cidade':''
const placeLabel=v=>v==='with'?'Com local':v==='without'?'Sem local':''
const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:0,maximumFractionDigits:2})
const duration=n=>n%60?`${n} min`:n===60?'1 hora':`${n/60} horas`
const paths={
 next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',down:'m5 9 7 7 7-7',
 time:'M21 12a9 9 0 1 1-9-9m0 4v6l4 2M17 3h4v4m0-4-5 5',
 pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 home:'M3 10 12 2l9 8v10H3zM9 20v-7h6v7',
 eye:'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 hide:'M3 3 21 21M9 5q7-2 13 7l-3 4M5 8l-3 4q6 10 15 6M9 10a3 3 0 0 0 4 5',
 chat:'M21 12a9 9 0 0 1-13 8l-5 1 1-5a9 9 0 1 1 17-4ZM8 10h8m-8 4h5',
 heart:'M12 21 4 13C-2 6 6 0 12 6 18 0 26 6 20 13Z',
 star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
 photo:'M3 5h18v15H3zM3 17l6-6 5 5 3-3 4 4M17 9h.1',
 video:'M2 6h13v12H2zm13 4 7-4v12l-7-4',
 age:'M3 5h18v14H3zM11 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM6 16q3-5 6 0m3-6h3m-3 4h3'
}
const icon=key=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`
export function countdown(value,now=Date.now()){
 const mins=Math.ceil((Date.parse(value)-now)/60000)
 if(!(mins>0))return ''
 const hours=Math.floor(mins/60),rest=mins%60
 if(hours>=48)return 'Volto em '+Math.ceil(mins/1440)+' dias'
 if(hours&&rest)return `Volto em ${hours}h${String(rest).padStart(2,'0')}`
 return 'Volto em '+(hours?duration(hours*60):mins+' min')
}
export function photos(p){
 const all=[...new Set([p.photo,...(p.media||[]).filter(m=>m.type!=='video'&&m.type!=='audio').map(m=>m.url)].filter(Boolean))]
 const chosen=(p.card_photos||[]).filter(url=>all.includes(url))
 return chosen.length?chosen:all
}
const prices=p=>(p.card_prices||[]).filter(t=>Number.isInteger(t?.minutes)&&t.minutes>0&&Number.isFinite(t.amount)&&t.amount>0)
const priceRows=p=>prices(p).map(t=>`<div><b>${money(t.amount)}</b> · ${duration(t.minutes)}</div>`).join('')
function clock(p){
 const label=countdown(p.returns_at)
 return label?`<span class="fly-time" data-until="${esc(p.returns_at)}">${icon('time')}<span>${label}</span></span>`:''
}
export function profileInfo(p){
 return `<div class="fly-info">${[cityLabel(p.card_city),placeLabel(p.card_place),p.card_age?p.card_age+' anos':''].filter(Boolean).map(v=>`<span>${esc(v)}</span>`).join('')}${clock(p)}</div>
 ${p.card_title?`<h3>${esc(p.card_title)}</h3>`:''}${prices(p).length?`<h2>Valores</h2><div class="fly-rates">${priceRows(p)}</div>`:''}`
}
export function listing(p,mediaURL,current,favorite){
 const items=photos(p),path='#/profile/'+esc(p.id)
 const media=p.media||[],videos=media.filter(m=>m.type==='video').length
 const count=new Set([p.photo,...media.filter(m=>!m.cardOnly&&m.type!=='video'&&m.type!=='audio').map(m=>m.url)].filter(Boolean)).size
 const first=prices(p)[0],place=placeLabel(p.card_place),city=cityLabel(p.card_city)
 const chat=current&&current.role!=='client'?path:current?'#/chat/'+esc(p.user_id):'#/login'
 const stat=(section,n,one,many)=>`<a href="${path}" data-section="${section}"><strong>${n}</strong>${n===1?one:many}</a>`
 const location=[p.district,p.city].filter(Boolean).map(esc).join(', ')
 return `<article class="fly-card" data-step="0">
 <div class="fly-cover">
 <a class="fly-image" href="${path}" aria-label="Ver perfil de ${esc(p.name)}">${items.map((url,i)=>`<img ${i?'hidden':''} src="${esc(mediaURL(url))}" loading="lazy" alt="${esc(p.name)} · foto ${i+1}">`).join('')||'<span>Sem foto</span>'}</a>
 <div class="fly-badges">${clock(p)}${city?`<span class="fly-city">${city}</span>`:''}</div>
 <button type="button" class="fly-arrow left" aria-label="Foto anterior" data-move="-1" hidden>${icon('prev')}</button>
 <button type="button" class="fly-arrow right" aria-label="Próxima foto ou resumo" data-move="1">${icon('next')}</button>
 <div class="fly-summary" hidden>${stat('presentation',videos,'Vídeo','Vídeos')}${stat('portfolio',count,'Foto','Fotos')}${stat('ratings',Number(p.review_count)||0,'Avaliação','Avaliações')}<a href="${path}">Ver perfil</a></div>
 <div class="fly-caption">
 <div>${p.sample?'<small>Demonstração</small>':p.reviewed_video?'<small>Vídeo revisado</small>':p.online?'<small>Ativa há pouco</small>':''}
 <a href="${path}" class="fly-name">${esc(p.name)}</a>
 <span class="fly-line">${icon('pin')}<span>${esc(p.district||p.city)}</span></span></div>
 <div class="fly-side">${first?`<details><summary><span class="fly-first"><b>${money(first.amount)}</b> | ${duration(first.minutes)}</span><span class="fly-values">Valores</span>${icon('down')}</summary><div class="fly-prices">${priceRows(p)}</div></details>`:''}
 ${place?`<span class="fly-place">${icon('home')}${place}</span>`:''}</div>
 </div></div>
 <section class="fly-more" hidden>
 <div class="fly-head"><strong>${esc(p.card_title||p.category)}</strong>${p.sample?'':`<button type="button" data-fav="${esc(p.id)}" aria-label="Favoritar" aria-pressed="${favorite}">${icon('heart')}</button>`}</div>
 <div class="fly-columns"><div>
 <a href="${path}" data-section="ratings">${icon('star')}Ver avaliações</a>
 ${p.card_age?`<span>${icon('age')}${esc(p.card_age)} anos</span>`:''}
 <span>${icon('video')}${videos} ${videos===1?'vídeo':'vídeos'}</span>
 ${place?`<span>${icon('home')}${place}</span>`:''}
 <span>${icon('pin')}${location}</span></div>
 <div><p>${esc(p.bio)}</p><a href="${path}">Ver perfil</a></div></div></section>
 <div class="fly-actions"><a href="${chat}" ${!current?`data-chat-target="${esc(p.user_id)}"`:''}>${icon('chat')}${current&&current.role!=='client'?'Ver perfil':p.sample?'Testar chat':'Conversar'}</a>
 <button type="button" data-expand aria-expanded="false">${icon('eye')}Ver mais</button></div></article>`
}
export function compactListing(p,mediaURL,current,favorite){
 const path='#/profile/'+esc(p.id)
 const image=photos(p)[0]
 const rates=prices(p).sort((a,b)=>a.amount-b.amount||a.minutes-b.minutes)
 const place=placeLabel(p.card_place)
 const audio=p.media?.find(m=>m.type==='audio')
 const video=p.media?.some(m=>m.type==='video')
 const chat=current&&current.role!=='client'?path:current?'#/chat/'+esc(p.user_id):'#/login'
 return `<article class="fly-card standard-card">
 <a class="fly-image" href="${path}" aria-label="Ver perfil de ${esc(p.name)}">${image?`<img loading="lazy" src="${esc(mediaURL(image))}" alt="${esc(p.name)}">`:'Sem foto'}
 ${p.sample?'<small>Demonstração</small>':''}</a>
 <div class="standard-info">
 <small>${esc(p.card_title||p.category)}</small>
 <div class="standard-title"><a href="${path}">${esc(p.name)}</a>${p.sample?'':`<button type="button" data-fav="${esc(p.id)}" aria-label="Favoritar ${esc(p.name)}" aria-pressed="${favorite}">${icon('heart')}</button>`}</div>
 ${audio?`<label>Ouça minha voz<audio controls preload="none" src="${esc(mediaURL(audio.url))}"></audio></label>`:''}
 <p>${esc(p.bio)}</p>
 ${rates.length?`<details><summary>A partir de <b>${money(rates[0].amount)} ${icon('down')}</b>${duration(rates[0].minutes)}</summary><div class="fly-prices">${priceRows(p)}</div></details>`:''}
 <a href="${path}" data-section="ratings">${icon('star')} Ver avaliações</a>
 <div class="facts">${p.card_age?`<span>${icon('age')} ${esc(p.card_age)} anos</span>`:''}
 ${place?`<span>${icon('home')} ${place}</span>`:''}
 <span>${icon('pin')} ${esc(p.district||p.city)}</span></div>
 ${video?`<a href="${path}" data-section="presentation">${icon('video')} Ver vídeo</a>`:''}
 ${clock(p)}
 </div>
 <div class="fly-actions">${current&&current.role!=='client'?'':`<a href="${chat}" ${current?'':`data-chat-target="${esc(p.user_id)}"`}>${icon('chat')}${current&&current.role!=='client'?'Ver perfil':p.sample?'Testar chat':'Conversar'}</a>`}
 <a href="${path}">${icon('eye')}Ver perfil</a></div></article>`
}
function move(card,delta){
 const images=card.querySelectorAll('.fly-image img'),last=Math.max(1,images.length)
 const index=Math.min(last,Math.max(0,Number(card.dataset.step)+delta))
 card.dataset.step=index
 images.forEach((img,i)=>img.hidden=i!==Math.min(images.length-1,index))
 card.classList.toggle('at-end',index===last)
 card.querySelector('.fly-summary').hidden=index!==last
 card.querySelector('.left').hidden=!index
 card.querySelector('.right').hidden=index===last
 card.querySelector('.fly-image').inert=index===last
}
export function bindCards(){
 let touch=null,skip=0
 document.addEventListener('touchstart',e=>{
  const cover=e.target.closest('.fly-cover')
  touch=cover&&e.touches.length===1?{cover,x:e.touches[0].clientX,y:e.touches[0].clientY}:null
 },{passive:true})
 document.addEventListener('touchend',e=>{
  if(!touch)return
  const {cover,x,y}=touch
  touch=null
  const dx=e.changedTouches[0].clientX-x
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-y)){
   move(cover.closest('.fly-card'),dx<0?1:-1)
   skip=Date.now()+350
  }
 })
 document.addEventListener('click',e=>{
  const target=e.target.closest('button,a,summary')
  const card=target?.closest('.fly-card')
  document.querySelectorAll('.fly-card details[open]').forEach(d=>{if(!d.contains(e.target))d.open=false})
  if(!card)return
  if(Date.now()<skip){e.preventDefault();return}
  if(target.tagName==='SUMMARY')requestAnimationFrame(()=>{if(target.parentElement.open)target.nextElementSibling.scrollIntoView({block:'nearest'})})
  if(target.dataset.move)move(card,Number(target.dataset.move))
  if(target.dataset.expand!==undefined){
   const info=card.querySelector('.fly-more')
   info.hidden=!info.hidden
   card.classList.toggle('expanded',!info.hidden)
   target.setAttribute('aria-expanded',String(!info.hidden))
   target.innerHTML=info.hidden?icon('eye')+'Ver mais':icon('hide')+'Ocultar'
   if(!info.hidden)card.scrollIntoView({block:'nearest',behavior:'smooth'})
  }
  if(target.dataset.section){
   const id=target.dataset.section
   const scroll=()=>document.getElementById(id)?.scrollIntoView({block:'start'})
   if(location.hash===target.hash)scroll()
   else window.addEventListener('hashchange',scroll,{once:true})
  }
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape')document.querySelectorAll('.fly-card details[open]').forEach(d=>d.open=false)
 })
 setInterval(()=>{
  for(const node of document.querySelectorAll('[data-until]')){
   const text=countdown(node.dataset.until)
   if(!text)node.remove()
   else node.querySelector('span').textContent=text
  }
 },15000)
}
function priceInput(t={}){
 return `<div class="rate-entry"><label>Minutos<input type="number" min="1" max="1440" name="minutes" value="${esc(t.minutes)}" placeholder="30"></label>
 <label>Preço (R$)<input name="amount" type="number" min="0.01" max="999999" step="0.01" value="${esc(t.amount)}" placeholder="100"></label>
 <button class="btn secondary small" type="button" data-drop-rate aria-label="Remover valor">Remover</button></div>`
}
export function readPrices(form){
 const result=[]
 for(const row of form.querySelectorAll('.rate-entry')){
  const minutes=Number(row.querySelector('[name=minutes]').value)
  const amount=Number(row.querySelector('[name=amount]').value)
  if(!minutes&&!amount)continue
  if(!Number.isInteger(minutes)||minutes<1||minutes>1440||!Number.isFinite(amount)||amount<=0||amount>999999)throw Error('Preencha os minutos e o preço de cada linha.')
  if(result.some(t=>t.minutes===minutes))throw Error('Use uma duração diferente para cada preço.')
  result.push({minutes,amount})
 }
 return result
}
export function editor(p,mediaURL){
 const option=(val,title,choice)=>`<option value="${val}" ${choice===val?'selected':''}>${title}</option>`
 const urls=photos({...p,card_photos:[]})
 const chosen=photos(p)
 const ordered=[...new Set([...chosen,...urls])]
 const time=Date.parse(p.returns_at)>Date.now()?new Date(p.returns_at):null
 const date=time?new Date(time.getTime()-time.getTimezoneOffset()*60000).toISOString().slice(0,16):''
 return `<div class="box stack"><h3>Horário de retorno</h3>
 <form class="stack" id="return-form"><label>Volto em (horário deste dispositivo)<input type="datetime-local" name="moment" value="${date}"></label>
 <small>O aviso desaparece quando o horário chegar. Alterar o retorno não exige nova revisão.</small>
 <div class="row"><button class="btn">Salvar horário</button><button class="btn secondary" name="clear" formnovalidate>Retirar aviso</button></div></form></div>
 <div class="box spaced"><h3>Fotos exclusivas do cartão</h3><p>Estas fotos não aparecem na galeria do perfil. Você também pode usar as fotos do portfólio abaixo.</p>
 <form id="card-upload" class="stack"><input type="file" name="file" accept="image/jpeg,image/png,image/webp" required><button class="btn secondary">Adicionar foto exclusiva</button></form></div>
 <form id="card-form" class="box stack spaced">
 <h3>Fotos do cartão</h3><p>Selecione as imagens e use as setas para mudar a ordem. A primeira foto será a capa.</p>
 <div class="card-picker">${ordered.map(url=>`<div><label><img src="${esc(mediaURL(url))}" alt=""><input type="checkbox" name="card_photos" value="${esc(url)}" ${chosen.includes(url)?'checked':''}>${p.media.some(m=>m.url===url&&m.cardOnly)?'Exclusiva':'Perfil'}</label>
 <div class="row"><button type="button" data-order="-1" aria-label="Mover para antes">${icon('prev')}</button><button type="button" data-order="1" aria-label="Mover para depois">${icon('next')}</button></div></div>`).join('')||'Adicione uma foto ao cartão ou ao perfil.'}</div>
 <label>Chamada curta<input name="card_title" maxlength="80" value="${esc(p.card_title)}"></label>
 <label>Idade exibida (opcional)<input name="card_age" type="number" min="18" max="120" value="${esc(p.card_age)}"></label>
 <label>Selo da cidade<select name="card_city"><option value="">Sem selo</option>${['new','back'].map(v=>option(v,cityLabel(v),p.card_city)).join('')}</select></label>
 <label>Local de atendimento<select name="card_place"><option value="">Não informar</option>${['with','without'].map(v=>option(v,placeLabel(v),p.card_place)).join('')}</select></label>
 <h3>Tabela de preços</h3><small>A primeira linha aparece no cartão. O perfil mostra a tabela completa.</small>
 <div id="card-rates">${(prices(p).length?prices(p):[{}]).map(priceInput).join('')}</div>
 <button type="button" data-add-rate class="btn secondary">Adicionar valor</button>
 <button class="btn">Salvar cartão e enviar para revisão</button></form>`
}
export function setupEditor(){
 const form=document.getElementById('card-form')
 if(!form)return
 form.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const rates=form.querySelector('#card-rates')
  if(b.hasAttribute('data-add-rate')&&rates.children.length<10)rates.insertAdjacentHTML('beforeend',priceInput())
  if(b.hasAttribute('data-drop-rate'))b.parentElement.remove()
  if(b.dataset.order){
   const item=b.parentElement.parentElement
   const other=b.dataset.order==='1'?item.nextElementSibling:item.previousElementSibling
   if(other)b.dataset.order==='1'?other.after(item):other.before(item)
  }
 })
}
