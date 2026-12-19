// Place a strip at a row boundary. Never repeat a creator within the interleaved strips.
export function storyLayout(count,creators,columns){
 if(!count||!creators)return []
 const step=columns===1?(count<=4?2:count<=12?3:4):columns*(count>columns*4?2:1)
 const slots=Math.min(Math.max(1,Math.floor((count-1)/step)),Math.max(1,Math.floor(creators/3)))
 return Array.from({length:slots},(_,i)=>({
  after:Math.min(count,Math.max(step,Math.round(Math.ceil(count/columns)*(i+1)/(slots+1))*columns)),
  start:Math.floor(i*creators/slots),
  end:Math.floor((i+1)*creators/slots)
 }))
}
const day=86400000
const read=key=>JSON.parse(localStorage.getItem('pf-'+key)||'[]')
const write=(key,data)=>localStorage.setItem('pf-'+key,JSON.stringify(data))
const stamp=date=>new Date(date).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
export function conversation(rows,me,peer){
 return rows.filter(m=>m.sender===me&&m.recipient===peer||m.sender===peer&&m.recipient===me).reverse()
}
export function portfolio(p,live){
 const cover=p.photo||(!live&&/^p[0-5]$/.test(p.id)?'assets/portrait-'+p.id.slice(1)+'.jpg':'')
 return [...(cover?[{url:cover}]:[]),...(p.media||[]).filter(m=>!m.cardOnly&&m.type!=='audio')]
}
export function activeStories(rows,profiles,live,now=Date.now()){
 return rows.flatMap(row=>{
  const p=profiles.find(p=>p.id===row.profile_id)
  const media=p&&portfolio(p,live).find(m=>m.url===row.url)
  return media&&Date.parse(row.created_at)+day>now?[{...row,p,media}]:[]
 })
}

const trials=new Map()
export function demoReply(message){
 const text=message.toLowerCase()
 if(/horário|agenda|disponível|amanhã/.test(text))return 'Este perfil é de teste e não faz agendamentos. Em uma conversa real, a profissional pode combinar os horários com você.'
 if(/preço|valor|quanto/.test(text))return 'Este perfil é ilustrativo. Para consultar valores, abra um perfil real e toque em Conversar.'
 return 'Sua mensagem de teste apareceu aqui! Em uma conversa real, a profissional recebe a mensagem e responde pelo próprio site.'
}
function trialChat(pane,p,me,esc){
 const key=me+'/'+p.user_id
 const log=trials.get(key)||[]
 trials.set(key,log)
 pane.innerHTML=`<a href="#/chat">‹ Todas as conversas</a>
 <div class="contact"><img src="${esc(p.photo)}" alt=""><div><strong>${esc(p.name)}</strong><small>Demonstração · respostas automáticas</small></div></div>
 <p class="trial-note">Só você vê este teste. As mensagens somem ao recarregar a página.</p>
 <div class="chatlog" role="log"></div>
 <form class="trial"><input aria-label="Mensagem de teste" placeholder="Escreva uma mensagem…" maxlength="2000" required autocomplete="off"><button class="btn">Enviar</button></form>`
 const form=pane.querySelector('form'),input=form.querySelector('input'),area=pane.querySelector('.chatlog')
 function draw(){
  area.innerHTML='<div class="bubble">Olá! Este é um chat de demonstração. Escreva algo para testar.</div>'+log.map(m=>`<div class="bubble sent">${esc(m.body)}<small>${stamp(m.date)}</small></div><div class="bubble">${esc(demoReply(m.body))}<small>Resposta automática</small></div>`).join('')
  area.scrollTop=area.scrollHeight
 }
 draw()
 form.onsubmit=e=>{
  e.preventDefault()
  e.stopPropagation()
  const body=input.value.trim()
  if(!body)return
  log.push({body,date:Date.now()})
  if(log.length>50)log.shift()
  input.value=''
  draw()
  input.focus()
 }
}
export function mountSocial({root,r,current,live,rest,approved,mediaURL,esc,toast,users}){
 if(!current)trials.clear()
 const box=root.querySelector('#social'), profiles=approved(), me=current?.id
 const professional=current?.role==='professional'
 const post=data=>({method:'POST',body:JSON.stringify(data)})
 const rpc=(name,args={})=>rest('rpc/'+name,'',post(args))
 let stopped=false,timer,dialog,observer
 const fail=e=>{if(!stopped)toast(e.message)}
 if(r.startsWith('/chat')&&box) chat()
 else if(r==='/'||r.startsWith('/profile/')||r==='/stories') stories()
 return ()=>{stopped=true;observer?.disconnect();clearTimeout(timer);dialog?.close()}

 function chat(){
  const peer=r.split('/')[2]
  box.innerHTML='<h2>Conversas</h2><div class="box inbox">Carregando…</div>'
  const pane=box.querySelector('.inbox')
  const demo=profiles.find(p=>p.sample&&p.user_id===peer)
  if(!professional&&demo){
   trialChat(pane,demo,me,esc)
   return
  }
  if(!professional&&!peer){
   const examples=profiles.filter(p=>p.sample)
   const real=profiles.filter(p=>!p.sample)
   const link=p=>`<a class="contact" href="#/chat/${esc(p.user_id)}">${p.photo?`<img src="${esc(mediaURL(p.photo))}" alt="">`:''}<div><strong>${esc(p.name)}</strong><small>${p.sample?'Resposta automática':esc(p.city)}</small></div><span>${p.sample?'Testar':'Conversar'}</span></a>`
   const used=examples.filter(p=>trials.has(me+'/'+p.user_id))
   pane.insertAdjacentHTML('afterend',`<section class="chat-start box"><h3>Nova conversa</h3>
    ${real.length?real.slice(0,4).map(link).join('')+'<a href="#/">Ver todos os perfis</a>':'<p>Ainda não há profissionais disponíveis para conversar.</p>'}
    ${examples.length?`<h3>Testar o chat</h3><p>Conversa de demonstração, sem envio para outra pessoa.</p>${(used.length?used:examples.slice(0,1)).map(link).join('')}`:''}</section>`)
  }
  const inbox=()=>live?rpc('chat_inbox'):Array.from(new Set(read('messages').reverse()
   .filter(m=>[m.sender,m.recipient].includes(me)).map(m=>m.sender===me?m.recipient:m.sender)))
   .flatMap(id=>{
    const u=users.find(u=>u.id===id&&u.active)
    const p=profiles.find(p=>p.user_id===id)
    return u&&(p||u.role==='client')?[{...conversation(read('messages'),me,id)[0],peer:id,display_name:p?.name||u.name}]:[]
   })
  const history=older=>live?rpc('chat_history',{peer,older}):conversation(read('messages'),me,peer).filter(m=>!older||m.id<older).slice(0,50)
  let log,previous,loading=false
  const messages=new Map()
  async function load(older){
   const page=await history(older)
   if(stopped)return
   const before=messages.size
   const changed=page.some(m=>messages.get(m.id)?.body!==m.body)
   page.forEach(m=>messages.set(m.id,m))
   if(!before||older)previous.hidden=page.length<50
   if(!changed)return
   const height=log.scrollHeight, bottom=height-log.scrollTop-log.clientHeight<70
   const rows=[...messages.values()].sort((a,b)=>a.id-b.id)
   previous.value=rows[0].id
   log.innerHTML=rows.map(m=>`<div class="bubble ${m.sender===me?'sent':''}">${esc(m.body)}<small>${stamp(m.created_at)}</small></div>`).join('')
   if(older)log.scrollTop+=log.scrollHeight-height
   else if(bottom||!before||rows.at(-1).sender===me)log.scrollTop=log.scrollHeight
  }
  async function poll(){
   try{
    if(!log){
     const list=await inbox()
     if(stopped)return
     if(!peer){
      pane.innerHTML=list.map(m=>`<a href="#/chat/${esc(m.peer)}"><strong>${esc(m.display_name)}</strong> · ${stamp(m.created_at)}<div>${esc(m.body)}</div></a>`).join('')||
       (professional?'Quando um cliente escrever, a conversa aparecerá aqui.':'Suas conversas aparecerão aqui após o primeiro envio.')
      return
     }
     const name=professional?list.find(m=>m.peer===peer)?.display_name:profiles.find(p=>!p.sample&&p.user_id===peer)?.name
     if(!name){pane.textContent='Conversa indisponível.';return}
     pane.innerHTML=`<a href="#/chat">‹ Todas as conversas</a><h3>${esc(name)}</h3>
      <button hidden class="earlier">Mensagens anteriores</button>
      <small>Conversas ficam salvas e podem ser consultadas pela equipe para apurar incidentes. <a href="#/about">Saiba mais</a></small><div class="chatlog" role="log">Envie uma mensagem para começar.</div>
      <form><input aria-label="Mensagem" placeholder="Escreva uma mensagem…" maxlength="2000" required autocomplete="off"><button class="btn">Enviar</button></form>`
     log=pane.querySelector('.chatlog')
     previous=pane.querySelector('.earlier')
     previous.onclick=()=>load(Number(previous.value)).catch(fail)
     const form=pane.querySelector('form'),input=form.querySelector('input')
     form.onsubmit=async e=>{
      e.preventDefault();e.stopPropagation()
      const body=input.value.trim()
      if(!body||loading)return
      loading=input.disabled=true
      try{
       if(live)await rpc('send_message',{peer,content:body})
       else{
        const rows=read('messages')
        rows.push({id:rows.length+1,sender:me,recipient:peer,body,created_at:new Date().toISOString()})
        write('messages',rows)
       }
       input.value=''
       await load()
      }catch(e){fail(e)}finally{loading=input.disabled=false;input.focus()}
     }
    }
    await load()
   }catch(e){fail(e);if(!log)pane.textContent='Não foi possível carregar as conversas.'}
   finally{if(!stopped)timer=setTimeout(poll,4000)}
  }
  poll()
 }

 function stories(){
  const mine=profiles.find(p=>p.user_id===me)
  const section=document.createElement('section')
  section.className='story-section'
  if(box)box.append(section)
  else if(r==='/')root.querySelector('.finder')?.after(section)
  else root.querySelector('#person-stories')?.append(section)
  if(!section.isConnected)return
  const grid=r==='/'?root.querySelector('#catalogo .featured-grid'):null
  let items=[]
  const preview=m=>m.type==='video'?`<video muted playsinline preload="metadata" src="${esc(mediaURL(m.url))}"></video>`:`<img alt="" src="${esc(mediaURL(m.url))}">`
  async function update(){
   const rows=live?await rest('stories','select=*&order=created_at.asc'):read('stories')
   if(stopped)return
   const examples=profiles.filter(p=>p.sample).map(p=>({profile_id:p.id,url:p.photo,created_at:p.created_at}))
   items=activeStories([...rows,...examples],profiles,live).filter(s=>!box?r==='/'||r==='/profile/'+s.p.id:s.p===mine)
   const people=[...new Set(items.map(s=>s.p))]
   section.innerHTML=people.length||box||professional?`<div class="row"><h2>Stories</h2>${items.some(s=>s.p.sample)?'<small>Exemplos ilustrativos</small>':''}${professional&&!box?'<a class="btn secondary small" href="#/stories">+ Publicar</a>':''}</div>
    <div class="story-strip">${people.map(p=>`<button>${preview(items.find(s=>s.p===p).media)}${esc(p.name.split(' ')[0])}</button>`).join('')}</div>`:''
   const openPerson=p=>{
    const group=items.filter(s=>p.sample?s.p.sample:s.p===p)
    const start=group.findIndex(s=>s.p===p)
    view([...group.slice(start),...group.slice(0,start)])
   }
   section.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>openPerson(people[i]))
   if(grid){
    const cards=[...grid.querySelectorAll('.fly-card')]
    const paint=()=>{
     const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length
     const signature=JSON.stringify([columns,items.map(s=>[s.id,s.p.id,s.url])])
     if(signature===grid.dataset.storySignature)return
     grid.dataset.storySignature=signature
     grid.querySelectorAll('.story-break').forEach(el=>el.remove())
     for(const block of storyLayout(cards.length,people.length,columns)){
      const row=document.createElement('section')
      const group=people.slice(block.start,block.end)
      row.className='story-break'
      row.innerHTML=`<div class="row"><h3>Stories</h3>${group.some(p=>p.sample)?'<small>Inclui demonstrações</small>':''}</div>
       <div class="reel-list">${group.map(p=>`<button type="button" aria-label="Ver stories de ${esc(p.name)}">${preview(items.find(s=>s.p===p).media)}<span>${esc(p.name.split(' ')[0])}</span></button>`).join('')}</div>`
      row.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>openPerson(group[i]))
      cards[block.after-1].after(row)
     }
    }
    paint()
    observer?.disconnect()
    observer=new ResizeObserver(paint)
    observer.observe(grid)
   }
   if(box&&professional){
    const choices=mine?portfolio(mine,live):[]
    section.insertAdjacentHTML('beforeend',`<p>Escolha uma foto ou vídeo aprovado para exibir por 24 horas.</p>
     <div class="story-strip publish">${choices.map(m=>`<button>${preview(m)}Publicar</button>`).join('')}</div>
     <a class="btn secondary" href="#/professional/media">Enviar mídia para aprovação</a>`)
    section.querySelectorAll('.publish button').forEach((b,i)=>b.onclick=async()=>{
     b.disabled=true
     try{
      const data={profile_id:mine.id,url:choices[i].url}
      if(live)await rest('stories','',post(data))
      else write('stories',[...read('stories').filter(s=>Date.parse(s.created_at)+day>Date.now()),{...data,id:crypto.randomUUID(),created_at:new Date().toISOString()}])
      toast('Story publicado');await update()
     }catch(e){fail(e);b.disabled=false}
    })
   }
   clearTimeout(timer)
   timer=setTimeout(()=>update().catch(fail),Math.min(60000,...items.map(s=>Math.max(100,Date.parse(s.created_at)+day-Date.now()))))
  }
  update().catch(fail)
  function view(group){
   const d=dialog=document.createElement('dialog')
   d.className='story-view'
   document.body.append(d)
   let index=0,next,expiry,startX
   d.addEventListener('touchstart',e=>{startX=e.touches[0].clientX},{passive:true})
   d.addEventListener('touchend',e=>{
    if(e.target.closest('video')||startX==null)return
    const distance=e.changedTouches[0].clientX-startX
    startX=null
    if(distance < -55)show(index+1)
    if(distance > 55&&index>0)show(index-1)
   })
   d.addEventListener('keydown',e=>{
    if(e.target.closest('video'))return
    if(e.key==='ArrowLeft'&&index>0)show(index-1)
    if(e.key==='ArrowRight')show(index+1)
   })
   d.onclose=()=>{clearTimeout(next);clearTimeout(expiry);d.remove()}
   function show(i){
    clearTimeout(next);clearTimeout(expiry)
    const s=group[i]
    if(!s)return d.close()
    index=i
    const left=Date.parse(s.created_at)+day-Date.now()
    if(left<=0)return show(i+1)
    expiry=setTimeout(()=>show(i+1),left)
    d.classList.toggle('example',!!s.p.sample)
    d.innerHTML=`<div class="story-track" aria-hidden="true">${group.map((_,n)=>`<span class="${n<i?'done':n===i?'playing':''}"></span>`).join('')}</div><div><a href="#/profile/${esc(s.p.id)}">${esc(s.p.name)}${s.p.sample?' · Demo':''}</a> ${i+1}/${group.length}<button aria-label="Fechar">×</button></div>
     ${s.media.type==='video'?`<video controls autoplay playsinline src="${esc(mediaURL(s.url))}"></video>`:preview(s.media)}
     <div><button ${i?'':'disabled'}>‹ Anterior</button>${s.p.sample?(current?.role==='client'?`<a href="#/chat/${s.p.user_id}">Testar chat</a>`:'Demonstração'):s.p===mine?'<button class="remove">Excluir</button>':current?.role==='client'?`<a href="#/chat/${esc(s.p.user_id)}">Conversar</a>`:''}<button>Próximo ›</button></div>`
    d.querySelector('button').onclick=()=>d.close()
    d.querySelector('div:last-child button').onclick=()=>show(i-1)
    d.lastElementChild.lastElementChild.onclick=()=>show(i+1)
    const video=d.querySelector('video')
    d.querySelector('a').onclick=()=>d.close()
    if(video){
     const track=d.querySelector('.playing')
     video.ontimeupdate=()=>{if(video.duration)track.style.setProperty('--progress',(100*video.currentTime/video.duration)+'%')}
     video.onended=()=>show(i+1)
    }
    else next=setTimeout(()=>show(i+1),6500)
    const remove=d.querySelector('.remove')
    if(remove)remove.onclick=async()=>{
     clearTimeout(next)
     if(!confirm('Excluir este story?'))return
     try{
      if(live)await rest('stories','id=eq.'+s.id,{method:'DELETE'})
      else write('stories',read('stories').filter(x=>x.id!==s.id))
      d.close();await update()
     }catch(e){fail(e)}
    }
   }
   d.showModal();show(0)
  }
 }
}
