export const localDate=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(now)
export function totals(rows,day=localDate()){
 const values={day:0,week:0,month:0,year:0,total:0,cost:0}
 const start=new Date(day+'T12:00:00Z')
 start.setUTCDate(start.getUTCDate()-6)
 const since=start.toISOString().slice(0,10)
 for(const t of rows){
  if(t.date>day)continue
  const cents=Math.round(Number(t.amount)*100)
  if(t.kind==='expense'){values.cost+=cents;continue}
  values.total+=cents
  if(t.date===day)values.day+=cents
  if(t.date>=since)values.week+=cents
  if(t.date.slice(0,7)===day.slice(0,7))values.month+=cents
  if(t.date.slice(0,4)===day.slice(0,4))values.year+=cents
 }
 return Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v/100]))
}
const actions={warn:'Enviar aviso',mute:'Suspender chat',unmute:'Liberar chat',block:'Bloquear conta',unblock:'Desbloquear conta',remove:'Excluir conta',hide:'Retirar mensagem',inspect:'Consultar conversa',profile:'Alterar perfil'}
const date=t=>new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'})
export function management({db,esc,money,route,panel,kpi,status,transactions,rest,act,refresh,toast,live}){
 const path=route()
 const accounts=db.users.filter(u=>u.role!=='admin'&&!u.removed_at)
 const professionals=accounts.filter(u=>u.role==='professional')
 const clients=accounts.filter(u=>u.role==='client')
 const person=id=>db.users.find(u=>u.id===id)
 const name=id=>esc(person(id)?.name||'Conta indisponível')
 const profile=u=>db.profiles.find(p=>p.user_id===u.id)
 const pending=db.profiles.filter(p=>p.status==='pending')
 const muted=u=>Date.parse(u.muted_until)>Date.now()
 const button=(u,key)=>`<button class="op ${key==='remove'?'destructive':''}" data-op="${key}" data-user="${u.id}">${actions[key]}</button>`
 function tools(u){
  if(!u||u.removed_at||u.role==='admin')return ''
  return `<div class="ops">${u.active?button(u,'warn')+button(u,muted(u)?'unmute':'mute'):''}${button(u,u.active?'block':'unblock')}${button(u,'remove')}</div>`
 }
 const badge=(label,kind='')=>`<span class="state ${kind}">${label}</span>`
 function row(u){
  const p=profile(u)
  return `<article class="member" data-search="${esc([u.name,u.email,p?.name,p?.city].join(' '))}" data-state="${!u.active?'inactive':p?.status||'active'}">
   <div class="identity"><b>${esc(u.name.slice(0,1).toUpperCase())}</b><div><strong>${esc(p?.name||u.name)}</strong><small>${p?esc(u.name)+' · ':''}${esc(u.email)}</small></div></div>
   <div class="states">${u.active?badge('Ativa','good'):badge('Bloqueada','bad')}${muted(u)?badge('Chat suspenso até '+date(u.muted_until)):''}
   ${p?badge(status(p.status),p.status==='approved'?'good':''):u.role==='professional'?badge('Perfil incompleto'):''}</div>
   ${p?`<div class="ops"><a class="op primary" href="#/admin/review/${p.id}">Revisar perfil</a><label><input type="checkbox" data-feature="${p.id}" ${p.featured?'checked':''}> Destaque</label></div>`:''}
   ${tools(u)}</article>`
 }
 function list(rows,pro){
  return `<section class="box roster"><div class="ops"><input type="search" aria-label="Pesquisar contas" placeholder="Buscar por nome ou e-mail" id="account-search"><select id="account-state" aria-label="Estado da conta"><option value="">Todas as contas (${rows.length})</option>${pro?'<option value="pending">Pendentes</option><option value="approved">Aprovados</option><option value="blocked">Perfil bloqueado</option><option value="active">Perfil incompleto</option>':'<option value="active">Ativas</option>'}<option value="inactive">Contas bloqueadas</option></select></div>
  ${rows.sort((a,b)=>Number(profile(b)?.status==='pending')-Number(profile(a)?.status==='pending')).map(row).join('')}<p id="no-users" ${rows.length?'hidden':''}>Nenhuma conta encontrada.</p></section>`
 }
 const day=localDate(),v=totals(db.transactions,day)
 const summary=`<div class="metrics">${kpi('Hoje',money(v.day),'Receitas do dia')}${kpi('Últimos 7 dias',money(v.week),'Inclui hoje')}${kpi('Este mês',money(v.month),'Do dia 1 até hoje')}${kpi('Este ano',money(v.year),'Desde janeiro')}</div>
 <p class="fine">Receitas registradas no financeiro até ${day.split('-').reverse().join('/')} · Horário de Brasília</p>`
 function overview(){
  const days=Array.from({length:7},(_,i)=>{
   const d=new Date(day+'T12:00:00Z')
   d.setUTCDate(d.getUTCDate()-6+i)
   const key=d.toISOString().slice(0,10)
   return {label:key.slice(8)+'/'+key.slice(5,7),value:totals(db.transactions,key).day}
  })
  const max=Math.max(1,...days.map(x=>x.value))
  return summary+`<div class="admin-grid"><section class="box"><h3>Receita diária</h3>
  ${days.map(d=>`<div class="trend"><small>${d.label}</small><span><i style="width:${d.value*100/max}%"></i></span><strong>${money(d.value)}</strong></div>`).join('')}</section>
  <section class="box queue"><h3>Revisão de perfis</h3><a href="#/admin/profiles"><b>${pending.length}</b> aguardando revisão ›</a>
  ${pending.slice(0,3).map(p=>`<a href="#/admin/review/${p.id}">${esc(p.name)} ›</a>`).join('')}
  <a href="#/admin/users">Clientes ativos <strong>${clients.filter(u=>u.active).length}</strong></a>
  <a href="#/admin/profiles">Profissionais <strong>${professionals.length}</strong></a>
  <a href="#/admin/chats">Consultar conversas ›</a></section></div>
  <div class="box"><h3>Movimentações recentes</h3>${transactions(5)}</div>`
 }
 function finance(){
  return summary+`<div class="metrics">${kpi('Receita acumulada',money(v.total),'Até hoje')}${kpi('Despesas',money(v.cost),'Até hoje')}${kpi('Saldo',money(v.total-v.cost),'Receitas menos despesas')}</div>
 <div class="box"><h3>Novo lançamento</h3><form id="tx-form" class="formgrid spaced">
 <label>Descrição<input name="description" required maxlength="120"></label><label>Tipo<select name="kind"><option value="income">Receita</option><option value="expense">Despesa</option></select></label>
 <label>Valor (R$)<input name="amount" type="number" min="0.01" step="0.01" required></label><label>Data<input type="date" name="date" value="${day}" required></label><button class="btn">Registrar lançamento</button></form></div>
 <div class="box"><h3>Todos os lançamentos</h3>${transactions()}</div>`
 }
 function page(){
  const [title,content]=({
   '/admin/profiles':['Profissionais',()=>list(professionals,true)],
   '/admin/users':['Clientes',()=>list(clients,false)],
   '/admin/finance':['Financeiro',finance],
   '/admin/chats':['Conversas',()=>'<div class="box" id="records">Buscando conversas…</div>'],
   '/admin/log':['Histórico de ações',()=>'<div class="box" id="records">Carregando histórico…</div>']
  })[path]||['Visão geral',overview]
  return panel(title,content(),'admin')
 }
 const rpc=(key,data)=>rest('rpc/'+key,'',{method:'POST',body:JSON.stringify(data)})
 function mount(){
  const main=document.querySelector('.panel .main')
  if(!main)return
  const records=main.querySelector('#records')
  const search=main.querySelector('#account-search')
  if(search){
   const state=main.querySelector('#account-state')
   search.oninput=state.onchange=()=>{
    let visible=0
    for(const item of main.querySelectorAll('.member')){
     item.hidden=!item.dataset.search.toLowerCase().includes(search.value.trim().toLowerCase())||!!state.value&&state.value!==item.dataset.state
     if(!item.hidden)visible++
    }
    main.querySelector('#no-users').hidden=!!visible
   }
  }
  let thread=null
  async function listing(before=null){
   const log=path==='/admin/log'
   const rows=log?await rest('moderation_log','select=*&order=id.desc&limit=50'+(before?'&id=lt.'+before:'')):await rpc('admin_threads',{before_id:before})
   if(!records.isConnected)return
   if(!before)records.innerHTML=log?'<h3>Registro de moderação</h3>':'<h3>Conversas reais</h3><p>O acesso ao conteúdo exige justificativa e fica registrado.</p><input type="search" id="thread-filter" aria-label="Filtrar conversas carregadas" placeholder="Buscar nas conversas carregadas">'
   records.querySelector('[data-more]')?.remove()
   const html=rows.map(t=>log?`<article class="record"><small>${date(t.created_at)} · ${name(t.actor)}</small><strong>${esc(actions[t.action])} · ${name(t.subject)}${t.peer_id?' / '+name(t.peer_id):''}${t.message_id?' · #'+t.message_id:''}</strong><p>${esc(t.action==='profile'?status(t.reason):t.reason)}</p></article>`:
    `<article class="record"><strong>${name(t.first_id)} / ${name(t.second_id)}</strong><small>${date(t.last_time)} · ${t.total} mensagens</small><button class="op" data-op="inspect" data-user="${t.first_id}" data-peer="${t.second_id}">Consultar conversa</button></article>`).join('')
   records.insertAdjacentHTML('beforeend',html||'<p>Não há outros registros.</p>')
   const filter=records.querySelector('#thread-filter')
   if(filter){
    filter.oninput=()=>{
     for(const row of records.querySelectorAll('.record'))row.hidden=!row.textContent.toLowerCase().includes(filter.value.trim().toLowerCase())
    }
    filter.oninput()
   }
   if(rows.length===50)records.insertAdjacentHTML('beforeend',`<button class="op" data-more="${log?rows.at(-1).id:rows.at(-1).latest}">Carregar mais</button>`)
  }
  async function inspect(before=null){
   const rows=await rpc('inspect_chat',{...thread,before_id:before})
   if(!records.isConnected)return
   if(!before){
    records.innerHTML=`<button class="op" data-back>‹ Todas as conversas</button>
     ${[thread.person,thread.peer].map(id=>`<article class="record"><strong>${name(id)}</strong>${tools(person(id))}</article>`).join('')}<div id="history"></div>`
   }
   const history=records.querySelector('#history')
   history.querySelector('[data-older]')?.remove()
   const next=rows.length===50?`<button class="op" data-older="${rows.at(-1).id}">Ver anteriores</button>`:''
   history.insertAdjacentHTML('afterbegin',next+rows.reverse().map(m=>`<article class="evidence ${m.sender===thread.person?'left':'right'}">
   <strong>${name(m.sender)}</strong><small>${date(m.created_at)} · #${m.id}</small><p>${esc(m.body)}</p>
   ${m.hidden_at?badge('Retirada em '+date(m.hidden_at),'bad'):person(m.sender)?.removed_at?'':`<button class="op destructive" data-op="hide" data-user="${m.sender}" data-msg="${m.id}">Retirar mensagem</button>`}</article>`).join(''))
  }
  function promptAction(d){
   const op=d.op
   const explanation={
    inspect:'A consulta ficará registrada com seu nome, a data e o motivo.',
    warn:'O usuário verá este aviso ao acessar o site.',
    mute:'Durante a suspensão, a pessoa poderá ler o histórico, mas não enviar mensagens.',
    remove:'Esta ação é irreversível. Remove o perfil, avaliações e favoritos, anonimiza a conta na aplicação e impede acesso. O cadastro de autenticação, arquivos e histórico de moderação e conversas permanecem armazenados.',
    hide:'A mensagem será substituída por um aviso para os participantes. O texto original ficará no histórico da moderação.',
    block:'Impede acesso ao site e retira o perfil do catálogo até o desbloqueio.'
   }
   const dlg=document.createElement('dialog')
   dlg.className='admin-dialog'
   dlg.innerHTML=`<form class="stack"><h2>${actions[op]}</h2><strong>${name(d.user)}${d.peer?' / '+name(d.peer):''}</strong>
    <p>${esc(explanation[op]||'A alteração ficará registrada.')}</p>
    ${op==='mute'?'<label>Duração<select name="minutes"><option value="15">15 minutos</option><option value="60">1 hora</option><option value="1440">24 horas</option><option value="10080">7 dias</option></select></label>':''}
    <label>${['warn','hide','mute'].includes(op)?'Mensagem para o usuário':'Justificativa interna'}<textarea name="note" required minlength="3" maxlength="500"></textarea></label>
    ${op==='remove'?'<label>Digite EXCLUIR para confirmar<input required pattern="EXCLUIR" autocomplete="off"></label>':''}
    <div class="ops"><button class="op" type="button">Cancelar</button><button type="submit" class="btn ${op==='remove'?'danger':''}">${actions[op]}</button></div></form>`
   main.append(dlg)
   dlg.onclose=()=>dlg.remove()
   dlg.querySelector('button').onclick=()=>dlg.close()
   dlg.querySelector('form').onsubmit=async e=>{
    e.preventDefault();e.stopPropagation()
    const data=new FormData(e.target),note=data.get('note').trim()
    if(note.length<3)return
    const send=dlg.querySelector('[type=submit]')
    send.disabled=true
    try{
     if(op==='inspect'){
      thread={person:d.user,peer:d.peer,note}
      await inspect()
     }else{
      await rpc('moderate',{target:d.user,operation:op,note,minutes:Number(data.get('minutes'))||null,msg:d.msg||null})
      toast('Ação registrada')
      if(op==='hide'&&thread)await inspect()
      else await act(refresh)
     }
     dlg.close()
    }catch(e){send.disabled=false;let error=dlg.querySelector('[role=alert]');if(!error){error=document.createElement('p');error.role='alert';dlg.append(error)}error.textContent=e.message}
   }
   dlg.showModal()
  }
  main.addEventListener('click',e=>{
   const b=e.target.closest('button')
   if(!b)return
   const d=b.dataset
   if(d.op)promptAction(d)
   if(d.back!==undefined||d.more||d.older){
    b.disabled=true
    const task=d.older?inspect(d.older):listing(d.more||null)
    task.catch(e=>{b.disabled=false;toast(e.message)})
   }
  })
  if(records)listing().catch(e=>records.textContent=e.message)
 }
 return {page,mount}
}
