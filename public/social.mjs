const day=86400000
const read=key=>JSON.parse(localStorage.getItem('pf-'+key)||'[]')
const write=(key,data)=>localStorage.setItem('pf-'+key,JSON.stringify(data))
const stamp=date=>new Date(date).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
export function conversation(rows,me,peer){
 return rows.filter(m=>m.sender===me&&m.recipient===peer||m.sender===peer&&m.recipient===me).reverse()
}
export function portfolio(p,live){
 const cover=p.photo||(!live&&/^p[0-5]$/.test(p.id)?'assets/portrait-'+p.id.slice(1)+'.jpg':'')
 return [...(cover?[{url:cover}]:[]),...(p.media||[])]
}
export function activeStories(rows,profiles,live,now=Date.now()){
 return rows.flatMap(row=>{
  const p=profiles.find(p=>p.id===row.profile_id)
  const media=p&&portfolio(p,live).find(m=>m.url===row.url)
  return media&&Date.parse(row.created_at)+day>now?[{...row,p,media}]:[]
 })
}

export function mountSocial({root,r,current,live,rest,approved,mediaURL,esc,toast,users}){
 const box=root.querySelector('#social'), profiles=approved(), me=current?.id
 const professional=current?.role==='professional'
 const post=data=>({method:'POST',body:JSON.stringify(data)})
 const rpc=(name,args={})=>rest('rpc/'+name,'',post(args))
 let stopped=false,timer,dialog
 const fail=e=>{if(!stopped)toast(e.message)}
 if(r.startsWith('/chat')&&box) chat()
 else if(r==='/'||r.startsWith('/profile/')||r==='/stories') stories()
 return ()=>{stopped=true;clearTimeout(timer);dialog?.close()}

 function chat(){
  const peer=r.split('/')[2]
  box.innerHTML='<h2>Conversas</h2><div class="box inbox">Carregando…</div>'
  const pane=box.querySelector('.inbox')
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
   page.forEach(m=>messages.set(m.id,m))
   if(!before||older)previous.hidden=page.length<50
   if(messages.size===before)return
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
       (professional?'Quando um cliente escrever, a conversa aparecerá aqui.':'Abra um perfil e toque em Conversar. <a href="#/">Explorar perfis</a>')
      return
     }
     const name=professional?list.find(m=>m.peer===peer)?.display_name:profiles.find(p=>!p.sample&&p.user_id===peer)?.name
     if(!name){pane.textContent='Conversa indisponível.';return}
     pane.innerHTML=`<a href="#/chat">‹ Todas as conversas</a><h3>${esc(name)}</h3>
      <button hidden class="earlier">Mensagens anteriores</button>
      <div class="chatlog" role="log">Envie uma mensagem para começar.</div>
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
   section.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
    const group=items.filter(s=>people[i].sample?s.p.sample:s.p===people[i])
    const start=group.findIndex(s=>s.p===people[i])
    view([...group.slice(start),...group.slice(0,start)])
   })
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
     <div><button ${i?'':'disabled'}>‹ Anterior</button>${s.p.sample?'Demonstração':s.p===mine?'<button class="remove">Excluir</button>':current?.role==='client'?`<a href="#/chat/${esc(s.p.user_id)}">Conversar</a>`:''}<button>Próximo ›</button></div>`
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
