import {lessons,score,completeLesson} from './learning.mjs';
const $=s=>document.querySelector(s), root=$('#app'), cfg=window.PRIVACY_FLY_CONFIG||{}, live=!!(cfg.url&&cfg.key), base=cfg.url?.replace(/\/$/,'');
document.documentElement.dataset.theme=localStorage.getItem('privacyfly-theme')||'light';$('#theme').addEventListener('click',()=>{let t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;localStorage.setItem('privacyfly-theme',t)});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}), fmt=v=>new Date(v).toLocaleDateString('pt-BR'), uid=()=>crypto.randomUUID(), today=()=>new Date().toISOString().slice(0,10);
const categories=['Modelo','Fotografia','Produção de eventos','Consultoria de imagem','Maquiagem','Criadora de conteúdo'];
const demoPeople=[['Isabela Martins','Modelo','São Paulo','A beleza está nos detalhes. Trabalho com editoriais, campanhas e produções de moda.',0],['Camila Nogueira','Fotografia','Rio de Janeiro','Fotografia de retrato e direção criativa para marcas e projetos autorais.',1],['Marina Costa','Produção de eventos','São Paulo','Experiência em eventos corporativos, culturais e experiências de marca.',2],['Valentina Rocha','Consultoria de imagem','Curitiba','Consultoria de estilo e imagem pessoal com foco em autenticidade.',3],['Laura Almeida','Maquiagem','Campinas','Maquiagem profissional para editoriais e eventos.',4],['Bianca Luz','Criadora de conteúdo','Belo Horizonte','Conteúdo audiovisual para marcas e projetos criativos.',5]].map(([name,category,city,bio,n])=>({id:'p'+n,user_id:n===0?'professional':'u'+n,name,category,city,bio,status:'approved',featured:n<3,photo:'',media:[],views:220+n*187,created_at:'2026-11-01'}));
demoPeople.push(...['Helena Duarte','Nina Azevedo','Sofia Ribeiro','Maya Carvalho','Cecília Reis','Olívia Melo'].map((name,i)=>({id:'p'+(i+6),user_id:'u'+(i+6),name,category:'Modelo',city:['São Paulo','Rio de Janeiro','Curitiba','Campinas','Belo Horizonte','São Paulo'][i],bio:'Perfil fictício de demonstração de portfólio editorial de moda. As fotografias são ilustrativas.',status:'approved',featured:false,photo:'assets/lifestyle-'+i+'.jpg',media:[],views:0,created_at:'2026-11-01'})));
const demoUsers=[{id:'admin',name:'Administradora',email:'admin@privacyfly.local',role:'admin',active:true},{id:'professional',name:'Isabela Martins',email:'profissional@privacyfly.local',role:'professional',active:true},{id:'client',name:'Cliente Demo',email:'cliente@privacyfly.local',role:'client',active:true},...demoPeople.slice(1).map(p=>({id:p.user_id,name:p.name,email:p.name.split(' ')[0].toLowerCase()+'@privacyfly.local',role:'professional',active:true}))];
const initial={profiles:demoPeople,users:demoUsers,transactions:[{id:'t1',description:'Assinaturas de divulgação',kind:'income',amount:2490,date:'2026-11-06'},{id:'t2',description:'Planos de divulgação',kind:'income',amount:1780,date:'2026-11-13'},{id:'t3',description:'Infraestrutura',kind:'expense',amount:349,date:'2026-11-15'},{id:'t4',description:'Marketing',kind:'expense',amount:800,date:'2026-11-20'}],favorites:[]};
let db, session, current, filter={q:'',city:'',category:''}, busy=false;
try{db=JSON.parse(localStorage.getItem('privacyfly-demo-v1'))||structuredClone(initial);session=JSON.parse(localStorage.getItem('privacyfly-session-v1'))}catch{db=structuredClone(initial)}
if(!live){for(const p of demoPeople){const old=db.profiles.find(x=>x.id===p.id);if(!old)db.profiles.push(structuredClone(p));else if(/^assets\/editorial-[0-5]\.jpg$/.test(old.photo||''))old.photo=p.photo}for(const u of demoUsers)if(!db.users.some(x=>x.id===u.id))db.users.push(structuredClone(u))}
if(live&&session?.demo)session=null;if(!live&&!session?.demo)session=null;
function save(){if(!live)localStorage.setItem('privacyfly-demo-v1',JSON.stringify(db));localStorage.setItem('privacyfly-session-v1',JSON.stringify(session||null))}
function toast(msg){const t=$('#toast');t.textContent=msg;t.style.display='block';clearTimeout(t.timer);t.timer=setTimeout(()=>t.style.display='none',3500)}
let renewing;
async function renewSession(){
 if(!session?.refresh_token||session.expires_at*1000>Date.now()+60000)return;
 if(!renewing){
  const previous=session;
  renewing=api('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:previous.refresh_token})})
    .then(next=>{if(session===previous){session=next;save()}})
    .finally(()=>{renewing=null});
 }
 await renewing;
}
async function api(path,opt={}){
 if(!path.startsWith('/auth/v1/'))await renewSession();
 const response=await fetch(base+path,{...opt,headers:{apikey:cfg.key,...(session?.access_token?{Authorization:'Bearer '+session.access_token}:{}),'Content-Type':'application/json',...opt.headers}});const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{data=raw}if(!response.ok)throw Error(data?.msg||data?.message||data?.error_description||data?.error||'Não foi possível concluir a operação.');return data}
const rest=(table,query='',opt={})=>api('/rest/v1/'+table+'?'+query,opt);
const assetUrls=new Map();
const mediaURL=path=>/^assets\/(?:portrait|lifestyle)-[0-5]\.jpg$/.test(path)?path:live?(assetUrls.get(path)||''):path;
async function refresh(){await fetchData();await updateCities();if(!live)return;const paths=[...new Set(db.profiles.flatMap(p=>[p.photo,...(p.media||[]).map(m=>m.url)]).filter(Boolean))];assetUrls.clear();await Promise.all(paths.map(async path=>{try{const result=await api('/storage/v1/object/sign/portfolio/'+path.split('/').map(encodeURIComponent).join('/'),{method:'POST',body:JSON.stringify({expiresIn:600})});assetUrls.set(path,base+'/storage/v1'+result.signedURL)}catch{}}))}
let checking=false
async function checkNotices(){
 const user=current
 if(!live||!user||checking||document.hidden)return
 checking=true
 try{
  const [state]=await rest('accounts','id=eq.'+user.id+'&select=active,muted_until')
  if(user!==current||!state)return
  if(!state.active){
   session=null;current=null;save();cleanupSocial?.()
   root.innerHTML=auth('login')
   go('/login')
   toast('Esta conta está desativada.')
   return
  }
  user.muted_until=state.muted_until
  if(user.role==='admin')return
  const notices=await rest('user_notices','recipient=eq.'+user.id+'&seen=eq.false&order=id.desc&limit=10')
  if(user!==current)return
  const muted=Date.parse(state.muted_until)>Date.now()
  const form=root.querySelector('.inbox form:not(.trial)')
  if(form)form.querySelector('button').disabled=muted
  const container=root.querySelector('main')
  if(!container)return
  let strip=container.querySelector('.notices')
  if(!strip){strip=document.createElement('section');strip.className='notices';container.prepend(strip)}
  const html=(muted?`<div role="status">Envio de mensagens suspenso até ${new Date(state.muted_until).toLocaleString('pt-BR')}.</div>`:'')+notices.map(n=>`<div><strong>Aviso da equipe</strong><p>${esc(n.body)}</p><button class="op" data-seen="${n.id}">Entendi</button></div>`).join('')
  if(strip.innerHTML!==html)strip.innerHTML=html
 }catch(e){console.warn('Avisos indisponíveis',e.message)}
 finally{checking=false}
}
document.addEventListener('click',async e=>{
 const id=e.target.closest('[data-seen]')?.dataset.seen
 if(!id)return
 try{await rest('user_notices','id=eq.'+id,{method:'PATCH',body:JSON.stringify({seen:true})});checkNotices()}catch(e){toast(e.message)}
})
setInterval(checkNotices,15000)
document.addEventListener('visibilitychange',checkNotices)
async function allRows(table,order='id'){
 const rows=[]
 while(true){
  const page=await rest(table,'select=*&order='+order+'&limit=500&offset='+rows.length)
  rows.push(...page)
  if(page.length<500)return rows
 }
}
async function fetchData(){if(!live){current=db.users.find(x=>x.id===session?.id);return}try{await renewSession()}catch{session=null;save()}current=null;if(session?.access_token){try{const u=await api('/auth/v1/user');current=(await rest('accounts','id=eq.'+u.id+'&select=*'))[0];if(!current?.active){session=null;current=null;save()}}catch{session=null;save()}}db.profiles=await rest('public_profiles','select=*&order=featured.desc,name.asc');db.users=[];db.transactions=[];db.favorites=[];db.progress=[];if(current){db.progress=await rest('lesson_progress','select=id,points,date&order=date.asc');db.favorites=await rest('favorites','select=*&user_id=eq.'+current.id);if(current.role==='professional'){const mine=await rest('profiles','user_id=eq.'+current.id+'&select=*');if(mine.length){
 const [schedule]=await rest('my_card_return','select=returns_at')
 const published=db.profiles.find(p=>p.user_id===current.id)
 mine[0]={...published,...mine[0],returns_at:schedule?.returns_at}
}db.profiles=[...db.profiles.filter(p=>p.user_id!==current.id),...mine]}if(current.role==='admin'){[db.profiles,db.users,db.transactions]=await Promise.all([allRows('profiles'),allRows('accounts','created_at.desc,id'),allRows('transactions','date.desc,id')])}}}
async function change(table,operation,data,query=''){if(live){await rest(table,query,{method:operation,body:operation==='DELETE'?undefined:JSON.stringify(data),headers:{Prefer:'return=minimal'}})}else{const key=table==='accounts'?'users':table;const list=db[key];if(operation==='POST')list.push(data);else{const [field,match]=query.split('=eq.');if(operation==='PATCH')list.filter(x=>String(x[field])===match).forEach(x=>Object.assign(x,data));else db[key]=list.filter(x=>String(x[field])!==match)}save()}await refresh()}
const route=()=>location.hash.slice(1)||'/';const go=r=>{location.hash=r};const dashboard=()=>current?.role==='admin'?'/admin':current?.role==='professional'?'/professional':'/account';
const logo='<a class="brand pf-brand" href="#/"><span class="pf-brand-icon"><img src="assets/privacy-fly.svg" alt=""></span><span>Privacy<span class="pf-brand-accent">Fly</span><small>SUA PRIVACIDADE, SUA LIBERDADE</small></span></a>';
function portrait(p,extra=''){const photo=p?.photo?mediaURL(p.photo):(!live&&/^p[0-5]$/.test(p?.id)?`assets/portrait-${p.id.slice(1)}.jpg`:'');return `<div class="portrait ${photo?'':'placeholder'}">${photo?`<img src="${esc(photo)}" alt="${esc(p.name)}" loading="lazy">`:''}${extra}</div>`}
const navPaths={
 'Visão geral':'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 'Profissionais':'M3 7h18v13H3zM8 7V4h8v3M3 12q9 4 18 0M12 13v3',
 'Clientes':'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 20a7 6 0 0 1 14 0M17 5a4 4 0 0 1 0 7m1 3q4 1 4 5',
 'Financeiro':'M3 4v17h18M7 16v-4m5 4V5m5 11V9',
 'Histórico':'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2',
 'Início':'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
 'Favoritos':'M12 21 3.9 13C-1 7.8 5.5.5 11 5.4l1 1 1-1C18.5.5 25 7.8 20.1 13Z',
 'Chat':'M21.5 11.5c0 5-4.3 9-9.5 9a10 10 0 0 1-4.2-.9L3 21l1.3-4.3A8.6 8.6 0 0 1 2.5 11.5c0-5 4.3-9 9.5-9s9.5 4 9.5 9ZM8 10h8m-8 4h5',
 'Segurança':'M12 2 3.5 5.5V11c0 5.5 4.5 9 8.5 11 4-2 8.5-5.5 8.5-11V5.5ZM8 12l2.7 2.7 5.4-5.4',
 'Minha área':'M16.2 7a4.2 4.2 0 1 1-8.4 0 4.2 4.2 0 0 1 8.4 0ZM4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1Z'
}
function navIcon(label){
 return `<svg class="nav-icon" aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${navPaths[label]}"/></svg>`
}
function mobileNav(r){
 const links=[['/','Início'],['/favorites','Favoritos'],['/chat','Chat'],['/about','Segurança'],[current?dashboard():'/login','Minha área']]
 return links.filter(([url])=>current?.role!=='admin'||url!=='/chat').map(([url,label])=>{
  const selected=r===url||(url==='/chat'&&r.startsWith('/chat/'))||(url==='/'&&r.startsWith('/profile/'))
  return `<a href="#${url}" ${selected?'class="selected" aria-current="page"':''}>${navIcon(label)}<span>${label}</span></a>`
 }).join('')
}
function header(){return `<div class="pf-header"><div class="wrap"><header class="nav">${logo}<nav class="navlinks"><a class="${route()==='/'?'nav-active':''}" href="#/">Descobrir</a><a class="${route()==='/favorites'?'nav-active':''}" href="#/favorites">${navIcon('Favoritos')} Favoritos</a><a href="#/about">Sobre nós</a></nav><div class="actions">${current?`${current.role!=="admin"?`<a class="btn small" href="#/chat">${navIcon('Chat')} Chat</a>`:""}<a class="btn secondary" href="#${dashboard()}">Minha área</a><button class="btn small" data-action="logout">Sair</button>`:`<a class="btn secondary" href="#/login">Entrar</a><a class="btn" href="#/register">Criar conta</a>`}</div></header></div></div>`}
function footer(){return `<footer class="pf-footer"><div class="wrap"><div class="pf-footer-main"><div>${logo}<p>Um espaço para descobrir portfólios e talentos independentes.</p></div><div><h3>Explorar</h3><a href="#/">Catálogo</a><a href="#/favorites">Favoritos</a></div><div><h3>Minha conta</h3><a href="#/login">Entrar</a><a href="#/register">Criar conta</a></div><div><h3>Informações</h3><a href="#/about">Diretrizes e privacidade</a><a href="#/about">Sobre a plataforma</a></div></div><div class="footer"><span>© 2026 Privacy Fly. Todos os direitos reservados.</span><span>Diretório de portfólios profissionais.</span></div></div></footer>`}
function publicPage(content){return (!live?'<div class="demo">Ambiente demonstrativo • dados fictícios</div>':'')+header()+`<main class="wrap">${content}</main>`+footer()}
const fav=p=>db.favorites.some(f=>f.profile_id===p.id&&f.user_id===current?.id);
import {listing,editor,profileInfo,photos as cardPhotos,setupEditor,bindCards,readPrices} from './cards.mjs'
bindCards()
let pendingRecipient=''
document.addEventListener('click',e=>{
 const link=e.target.closest('[data-chat-target]')
 if(link)pendingRecipient=link.dataset.chatTarget
})
function afterLogin(){
 const peer=pendingRecipient
 pendingRecipient=''
 go(peer&&current?.role==='client'&&directory().some(p=>p.user_id===peer)?'/chat/'+peer:dashboard())
}
const samples=['Isabela Martins','Sofia Ribeiro','Nina Azevedo','Helena Duarte','Maya Carvalho','Clara Santos'].map((name,i)=>({
 id:'demo-'+i,user_id:'sample-'+i,sample:true,segment:'women',name,photo:'assets/portrait-'+i+'.jpg',media:[{type:'image',url:'assets/lifestyle-'+i+'.jpg'}],city:'São Paulo',
 card_city:['back','new',''][i%3],card_place:i%2?'without':'with',card_title:'Campanhas e editoriais de moda',
 card_prices:[{minutes:30,amount:100+i*10},{minutes:60,amount:200+i*20}],
 card_age:25+i,returns_at:i===0?'2026-12-20T08:30:00Z':null,
 district:['Pinheiros','Jardins','Moema','Bela Vista','Itaim Bibi','Vila Mariana'][i],category:'Modelo',
 bio:'Exemplo de portfólio para campanhas de moda e produções fotográficas. Este perfil é fictício e não recebe mensagens.',
 services:'Ensaios fotográficos, Editoriais de moda, Campanhas de marca',
 created_at:'2026-12-19T12:49:00Z'
}))
function directory(){
 const real=approved()
 return live?[...real,...samples]:real
}
const locationText=p=>[p.district,p.city].filter(Boolean).map(esc).join(' · ')
const badges=p=>p.sample?'<span>Demonstração</span>':(p.online?'<span class="recent">Ativa há pouco</span>':'')+(p.reviewed_video?'<span>Vídeo revisado</span>':'')
function card(p){return listing(p,mediaURL,current,fav(p))}
import {segments,cityIndex,connectCity,matches} from './discovery.mjs'
const citySource=fetch('cidades.json').then(res=>res.json()).catch(()=>[])
let cityOptions=cityIndex([])
async function updateCities(){
 const towns=await citySource
 const pinned=live?await rest('featured_cities','select=city&order=city.asc').catch(()=>[]):[]
 db.featuredCities=pinned.map(x=>x.city)
 cityOptions=cityIndex(towns,db.featuredCities,directory().map(p=>p.city))
}
function discoveryUI(r){
 const professionalCity=$('#professional-city')
 if(professionalCity)connectCity(professionalCity,cityOptions)
 if(r==='/admin/profiles'&&current?.role==='admin'&&live){
  const details=document.createElement('details')
  details.className='city-admin box'
  details.innerHTML=`<summary>Cidades em destaque</summary><p>Escolha quais municípios aparecem primeiro nas sugestões. Todos continuam disponíveis na busca.</p>
   <form class="ops"><div class="city-field"><input id="pin-city" name="city" placeholder="Pesquisar município" aria-label="Município" required></div><button class="op primary">Destacar cidade</button></form>
   <div class="ops">${db.featuredCities.map(c=>`<button class="op" data-unpin="${esc(c)}" aria-label="Retirar destaque de ${esc(c)}">${esc(c)} ×</button>`).join('')}</div>`
  $('.roster').before(details)
  connectCity($('#pin-city'),cityOptions)
  details.querySelector('form').onsubmit=e=>{
   e.preventDefault();e.stopPropagation()
   const city=$('#pin-city').value
   if(db.featuredCities.includes(city))return toast('Cidade já destacada.')
   act(async()=>{await rest('featured_cities','',{method:'POST',body:JSON.stringify({city})});await updateCities();toast('Cidade destacada')})
  }
  details.onclick=e=>{
   const city=e.target.dataset.unpin
   if(city)act(async()=>{await rest('featured_cities','city=eq.'+encodeURIComponent(city),{method:'DELETE'});await updateCities();toast('Destaque retirado')})
  }
 }
 if(r!=='/')return
 connectCity($('#main-city'),cityOptions,city=>{filter.city=city;render()})
 root.querySelectorAll('[data-segment]').forEach(btn=>btn.onclick=e=>{
  const value=btn.dataset.segment
  filter.segment=filter.segment===value?'':value
  render()
  if(e.detail===0)root.querySelector('[data-segment="'+value+'"]').focus({preventScroll:true})
 })
}
function home(){
 const all=directory()
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 const list=all.filter(p=>norm([p.name,p.bio,p.category,p.services,p.district].join(' ')).includes(norm(filter.q))&&matches(p,filter)&&(!filter.category||p.category===filter.category))
 if(filter.sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name))
 else if(filter.sort==='recent')list.sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))
 else list.sort((a,b)=>Number(!!b.featured)-Number(!!a.featured))

 return publicPage(`<section class="finder"><h1>Encontre profissionais</h1>
 <form id="filters"><div class="city-field"><input type="search" id="main-city" name="city" value="${esc(filter.city)}" placeholder="Todas as cidades" aria-label="Buscar por cidade"></div>
 <input type="hidden" name="q" value="${esc(filter.q)}"><input type="hidden" name="category" value="${esc(filter.category)}"><input type="hidden" name="sort" value="${esc(filter.sort||'featured')}"><button class="btn">Buscar</button></form>
 <div class="segments" role="group" aria-label="Filtrar perfis">${Object.entries(segments).map(([id,label])=>`<button type="button" data-segment="${id}" aria-pressed="${filter.segment===id}">${label}</button>`).join('')}</div></section>
 <section id="catalogo"><div class="results-title"><h2>${segments[filter.segment]||(filter.q||filter.category?'Resultados':'Destaques')}${filter.city?' em '+esc(filter.city):''}</h2><div class="pf-sort-controls"></div></div>
 ${filter.segment||filter.q||filter.category||filter.city||filter.sort&&filter.sort!=='featured'?`<button class="btn secondary small" data-action="clear">Limpar filtros · ${list.length} resultados</button>`:''}
 <div class="listings">${list.map(card).join('')}</div>${list.length?'':'<p>Nenhum perfil encontrado. Tente outra cidade ou categoria.</p>'}</section>
 <aside class="join-banner"><div><h2>Divulgue seu trabalho</h2><p>Crie seu perfil e converse direto com clientes.</p></div><a class="btn" href="#${current?dashboard():'/register'}">${current?'Minha área':'Criar perfil'}</a></aside>`)
}
function profile(id){
 const p=directory().find(p=>p.id===id)
 if(!p)return publicPage('<p class="empty">Perfil indisponível.</p>')
 const videos=(p.media||[]).filter(m=>m.type==='video')
 const mainVideo=videos.find(v=>v.url===p.reviewed_video)||videos[0]
 const photos=(p.media||[]).filter(m=>m.type!=='video'&&!m.cardOnly)
 return publicPage(`<a class="backlink" href="#/">‹ Voltar ao catálogo</a><section class="person">
 <div>${portrait(p,`<div class="labels">${badges(p)}</div>`)}</div>
 <div class="profile-details"><span class="eyebrow">${esc(p.category)}</span><h1>${esc(p.name)}</h1><p>${locationText(p)}</p>
 <div class="row">${p.sample?(current?.role==='client'?`<a class="btn" href="#/chat/${p.user_id}">Testar conversa</a>`:'<small>Perfil ilustrativo • sem atendimento</small>'):`${!current||current.role==='client'?`<a class="btn" href="#${current?'/chat/'+esc(p.user_id):'/login'}">Conversar</a>`:''}<button class="btn secondary" data-fav="${esc(id)}">${fav(p)?'♥ Salvo':'♡ Favoritar'}</button>`}
 <button class="btn secondary" data-share-profile="${esc(id)}">Compartilhar</button></div>
 <div id="person-stories"></div>${profileInfo(p)}<h2>Sobre mim</h2><p class="bio">${esc(p.bio)}</p>
 <h2>Serviços</h2><div class="services">${(p.services||p.category).split(/[,;\n]/).map(x=>x.trim()).filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join('')}</div></div></section>
 <div class="person-sections"><section id="presentation"><h2>Vídeo de apresentação</h2>${mainVideo?`<video controls playsinline preload="metadata" src="${esc(mediaURL(mainVideo.url))}"></video>${p.reviewed_video?'<p>Vídeo revisado pela equipe.</p>':''}`:'<p>Ainda não há vídeo publicado.</p>'}</section>
 <section id="ratings"><h2>Avaliações</h2><p>${p.sample?'Avaliações indisponíveis em perfis de demonstração.':'Ainda não há avaliações publicadas.'}</p></section></div>
 <h2 id="portfolio">Portfólio</h2><div class="gallery profile-gallery">${p.photo||!live?portrait(p):''}${[...photos,...videos.filter(v=>v!==mainVideo)].map(m=>mediaItem(m)).join('')}</div>
 <h2>Outros perfis</h2><div class="listings">${directory().filter(x=>x.id!==id).slice(0,4).map(card).join('')}</div>`)
}
const approved=()=>db.profiles.filter(p=>p.status==='approved'&&(!db.users.length||db.users.some(u=>u.id===p.user_id&&u.active)));
function mediaItem(m,remove=false){return `<div class="media-item">${m.type==='video'?`<video controls preload="metadata" src="${esc(mediaURL(m.url))}"></video>`:`<img src="${esc(mediaURL(m.url))}" alt="Imagem de portfólio" loading="lazy">`}${remove?`<button class="btn danger small" data-media-remove="${esc(m.id)}">Excluir</button>`:''}</div>`}
async function loadRatings(id,moderate=false){
 const target=document.getElementById(moderate?'review-panel':'ratings')
 if(!live||!target||!approved().some(p=>p.id===id)&&!moderate)return
 const query='profile_id=eq.'+encodeURIComponent(id)+'&order=created_at.desc'
 const rows=await rest(moderate?'profile_reviews':'published_reviews',query)
 if(!target.isConnected)return
 const avg=rows.length?(rows.reduce((sum,x)=>sum+x.rating,0)/rows.length).toFixed(1):''
 target.innerHTML=`<h2>Avaliações ${avg?'· '+avg+' / 5':''}</h2>${rows.map(x=>`<div class="rating"><strong>${x.rating} / 5</strong> · ${fmt(x.created_at)}<p>${esc(x.comment)}</p>${moderate?`<button class="btn small" data-review="${x.id}" data-publish="${!x.approved}">${x.approved?'Ocultar':'Publicar'}</button>`:''}</div>`).join('')||'<p>Nenhuma avaliação publicada.</p>'}`
 if(moderate||current?.role!=='client')return
 const own=await rest('profile_reviews',query+'&client_id=eq.'+current.id)
 if(own.length){
  target.insertAdjacentHTML('beforeend',`<small>${own[0].approved?'Sua avaliação foi publicada.':'Sua avaliação aguarda revisão.'}</small> <button class="btn secondary small" data-erase-review="${own[0].id}">Excluir minha avaliação</button>`)
  return
 }
 const can=await rest('rpc/can_review','',{method:'POST',body:JSON.stringify({target:id})})
 target.insertAdjacentHTML('beforeend',can?`<form id="rating-form" class="stack" data-profile="${id}"><label>Nota<select name="rating">${[5,4,3,2,1].map(x=>`<option value="${x}">${x} / 5</option>`).join('')}</select></label><label>Comentário público<textarea name="comment" required minlength="2" maxlength="500" placeholder="Não inclua dados pessoais"></textarea></label><button class="btn">Enviar para revisão</button></form>`:'<small>Você pode avaliar depois de trocar mensagens com a profissional.</small>')
}
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 if(d.review&&current?.role==='admin')act(()=>rest('profile_reviews','id=eq.'+d.review,{method:'PATCH',body:JSON.stringify({approved:d.publish==='true'})}))
 if(d.eraseReview&&confirm('Excluir sua avaliação?'))act(()=>rest('profile_reviews','id=eq.'+d.eraseReview,{method:'DELETE'}))
 if(d.videoReview!==undefined&&current?.role==='admin')act(async()=>{
  await rest('rpc/directory_action','',{method:'POST',body:JSON.stringify({target:d.target,video:d.videoReview})})
  toast(d.videoReview?'Vídeo marcado como revisado':'Selo removido')
 })

})
async function presence(){
 if(!live||document.hidden||current?.role!=='professional'||mine()?.status!=='approved')return
 await rest('rpc/directory_action','',{method:'POST',body:JSON.stringify({target:mine().id})}).catch(()=>{})
}
setInterval(presence,60000)
function directoryUI(r){
 const main=root.querySelector('main.wrap')
 if(main&&(r==='/account'||r==='/'||r.startsWith('/profile/')||r.startsWith('/chat')||r==='/favorites'||r==='/about')){
  main.insertAdjacentHTML('afterend',`<nav class="dock" aria-label="Navegação principal">${mobileNav(r)}</nav>`)
 }
 if(r.startsWith('/profile/'))loadRatings(r.split('/')[2]).catch(e=>toast(e.message))
 if(r.startsWith('/admin/review/'))loadRatings(r.split('/')[3],true).catch(e=>toast(e.message))
 presence()
}
let adminInvite=''
function registration(){
 const match=route().match(/^\/register\/admin\/([a-f0-9]{32})$/)
 if(match){
  adminInvite=match[1]
  history.replaceState(null,'',location.pathname+'#/register/admin')
 }
 const admin=route().startsWith('/register/admin')
 if(admin&&!adminInvite)return publicPage('<section class="box auth"><h2>Abra o link privado</h2><p>Para criar sua conta administrativa, abra novamente o link que recebeu.</p><a href="#/login">Já tenho uma conta</a></section>')
 const choice=(role,title,details,path)=>`<label class="account-choice">
  <input type="radio" name="role" value="${role}" ${role==='client'?'checked':''}>
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>
  <span><strong>${title}</strong><small>${details}</small></span></label>`
 return publicPage(`<section class="box auth signup">
 <span class="eyebrow">Privacy Fly</span>
 <h2>${admin?'Cadastro Administrativo':'Crie sua conta'}</h2>
 <p>${admin?'Use seu e-mail e escolha uma senha para acessar o painel.':'Escolha como você quer usar a plataforma.'}</p>
 <form id="auth-form" data-type="register">
 ${admin?'<input type="hidden" name="role" value="admin">':`<fieldset class="account-choices" aria-label="Tipo de conta">
 ${choice('client','Cliente','Encontre perfis, salve favoritos e converse.','M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6')}
 ${choice('professional','Profissional','Divulgue seu trabalho e receba mensagens.','M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM8 7V4h8v3M3 12q9 4 18 0M12 13v3')}
 </fieldset>`}
 <label class="field">Nome completo<input name="name" required maxlength="100" autocomplete="name"></label>
 <label class="field">E-mail<input type="email" name="email" required autocomplete="email"></label>
 <label class="field">Senha<input type="password" name="password" required minlength="8" autocomplete="new-password" placeholder="Pelo menos 8 caracteres"></label>
 <button class="btn">${admin?'Criar conta administrativa':'Criar conta e entrar'}</button>
 </form><p class="signup-login">Já tem uma conta? <a href="#/login">Entrar</a></p></section>`)
}
function auth(type){let forgot=type==='forgot',reset=type==='reset';return publicPage(`<section class="box auth"><span class="eyebrow">Área segura</span><h2>${forgot?'Recupere sua senha':reset?'Nova senha':'Bem-vindo de volta'}</h2><p>${forgot?'Enviaremos um link ao seu e-mail.':reset?'Escolha uma nova senha.':'Acesse sua conta para continuar.'}</p><form id="auth-form" data-type="${type}">${reset?'':'<div class="field"><label>E-mail</label><input type="email" name="email" required></div>'}${forgot?'':'<div class="field"><label>Senha</label><input type="password" name="password" minlength="8" required autocomplete="'+(reset?'new-password':'current-password')+'"></div>'}<button class="btn">${forgot?'Enviar link':reset?'Salvar senha':'Entrar'}</button></form>${!forgot&&!reset?'<div class="row" style="justify-content:space-between;font-size:14px"><a href="#/forgot">Esqueci a senha</a><a href="#/register">Criar conta</a></div>':''}${!live&&!forgot&&!reset?'<div class="stack spaced"><p>Explore o ambiente de demonstração:</p><button class="btn secondary" data-demo="admin">Acessar como administrador</button><button class="btn secondary" data-demo="professional">Acessar como profissional</button><button class="btn secondary" data-demo="client">Acessar como cliente</button></div>':''}</section>`)}
const status=s=>({approved:'Aprovado',pending:'Pendente',blocked:'Bloqueado'}[s]||s);
function panel(title,content,role){const links=role==='admin'?[['/admin','Visão geral'],['/admin/profiles','Profissionais'],['/admin/users','Clientes'],['/admin/chats','Conversas'],['/admin/finance','Financeiro'],['/admin/log','Histórico']]:[['/professional','Visão geral'],['/professional/edit','Meu perfil'],['/professional/card','Meu cartão'],['/professional/media','Fotos e vídeos'],['/stories','Stories'],['/chat','Chat']];return `<div class="panel ${role==='admin'?'admin-shell':''}"><aside class="side">${logo}${links.map(([link,label])=>`<a href="#${link}" class="${route()===link||link==='/admin/profiles'&&route().startsWith('/admin/review/')?'active':''}">${role==='admin'?navIcon(label==='Conversas'?'Chat':label):''}${label}</a>`).join('')}<div class="bottom stack"><a href="#/">Voltar ao site</a><button data-action="logout">Sair</button></div></aside><main class="main">${!live?'<div class="demo">Demonstração • alterações salvas neste navegador</div>':''}<div class="topline"><div><span class="eyebrow">${role==='admin'?'Administração':'Área profissional'}</span><h1>${title}</h1></div><div class="row"><a class="btn secondary small" href="#/">Site público</a><button class="btn small" data-action="logout">Sair</button></div></div>${content}</main></div>`}
function kpi(title,value,sub){return `<div class="box kpi"><span>${title}</span><strong>${value}</strong><small>${sub}</small></div>`}
function table(headers,rows){return `<div class="tablewrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(row=>`<tr>${row.map(x=>`<td>${x}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}">Nenhum registro.</td></tr>`}</tbody></table></div>`}
function transactions(limit=db.transactions.length){return table(['Data','Descrição','Tipo','Valor','Ações'],db.transactions.slice(0,limit).map(t=>[fmt(t.date+'T12:00:00'),esc(t.description),t.kind==='income'?'Receita':'Despesa',money(t.amount),`<button class="btn danger small" data-tx-delete="${esc(t.id)}">Excluir</button>`]))}
import {management} from './admin.mjs'
function adminTools(){return management({db,esc,money,route,panel,kpi,status,transactions,rest,act,refresh,toast,live})}
function adminBase(){return adminTools().page()}
const mine=()=>db.profiles.find(p=>p.user_id===current?.id);
function admin(){const r=route();if(!r.startsWith('/admin/review/'))return adminBase();const p=db.profiles.find(x=>x.id===r.split('/')[3]);if(!p)return panel('Perfil indisponível','<a class="btn secondary" href="#/admin/profiles">Voltar</a>','admin');return panel('Revisar perfil',`<a class="btn secondary small" href="#/admin/profiles">Voltar aos profissionais</a><div class="two"><div class="box">${portrait(p)}<div class="spaced"><h2>${esc(p.name)}</h2><p>${esc(p.category)} · ${esc(p.city)}</p><p>Categoria do anúncio · ${segments[p.segment]||'Não definida'}</p><p class="spaced">${esc(p.bio)}</p></div></div><div class="box stack"><h3>Moderação</h3><span class="badge ${esc(p.status)}">${status(p.status)}</span><label>Estado do perfil</label><select data-profile-status="${esc(p.id)}"><option value="approved" ${p.status==='approved'?'selected':''}>Aprovar</option><option value="pending" ${p.status==='pending'?'selected':''}>Pendente</option><option value="blocked" ${p.status==='blocked'?'selected':''}>Bloquear</option></select><p>Confira o conteúdo e os direitos de uso antes de aprovar.</p></div></div><div class="box"><p>${esc(p.district)} · ${esc(p.services)}</p><h3>Cartão para revisão</h3>${profileInfo(p)}<div class="gallery">${cardPhotos(p).map(url=>mediaItem({url})).join('')}</div><h3>Portfólio para revisão</h3>${p.media?.length?`<div class="gallery">${p.media.map(m=>mediaItem(m)+(m.type==='video'?`<button class="btn small" data-video-review="${esc(m.url)}" data-target="${p.id}">Marcar vídeo como revisado</button>`:'')).join('')}</div>`:'<div class="empty">Nenhum arquivo enviado.</div>'}<button class="btn secondary small" data-video-review="" data-target="${p.id}">Remover selo de vídeo</button></div><div class="box" id="review-panel"></div>`,'admin')}
function professional(){let p=mine(),r=route(), title='Visão geral', content='';if(r==='/professional/edit'||!p){title='Meu perfil';content=`<div class="box"><h3>Informações públicas</h3><p>Alterações no perfil passam por aprovação da equipe.</p><form id="profile-form" class="formgrid spaced"><div class="field"><label>Nome de divulgação</label><input name="name" value="${esc(p?.name||current.name)}" required maxlength="100"></div><div class="field"><label>Área profissional</label><select name="category">${categories.map(c=>`<option ${p?.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></div><div class="field city-field"><label for="professional-city">Cidade</label><input id="professional-city" name="city" value="${esc(p?.city)}" required maxlength="100"></div>
 <div class="field"><label for="segment">Exibir meu anúncio em</label><select id="segment" name="segment" required><option value="">Escolha uma categoria</option>${Object.entries(segments).map(([id,label])=>`<option value="${id}" ${p?.segment===id?'selected':''}>${label}</option>`).join('')}</select></div><div class="field wide"><label>Bairro</label><input name="district" maxlength="70" value="${esc(p?.district)}"></div><div class="field wide"><label>Serviços (separe por vírgulas)</label><textarea name="services" maxlength="1000">${esc(p?.services)}</textarea></div><div class="field wide"><label>Biografia</label><textarea name="bio" maxlength="2000" required>${esc(p?.bio)}</textarea></div><button class="btn">Salvar e enviar para revisão</button></form></div>`}else if(r==='/professional/card'){title='Meu cartão';content=editor(p,mediaURL)}else if(r==='/professional/media'){title='Fotos e vídeos';content=`<div class="box"><h3>Foto principal</h3><p>Envie uma imagem profissional, com autorização de uso.</p><div class="spaced" style="max-width:190px">${portrait(p)}</div><form id="cover-form" class="stack spaced"><input type="file" name="file" accept="image/jpeg,image/png,image/webp" required><button class="btn">Atualizar foto de perfil</button></form></div><div class="box spaced"><h3>Portfólio de mídias</h3><p>Imagens e vídeos de trabalhos profissionais. Máximo de 10 MB por arquivo.</p><form id="media-form" class="stack spaced"><input type="file" name="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" required><small>O primeiro vídeo será a apresentação até a equipe revisar um vídeo específico.</small><button class="btn">Adicionar mídia</button></form>${p.media?.length?`<div class="gallery">${p.media.map(m=>(m.cardOnly?'<div>Exclusiva do cartão':'')+mediaItem(m,true)+(m.cardOnly?'</div>':'')).join('')}</div>`:'<div class="empty">Nenhuma mídia cadastrada.</div>'}</div>`}else{content=`<p>Olá, ${esc(current.name)}. ${p.status==='pending'?'Seu perfil aguarda análise interna. Você pode completar os dados e enviar mídias enquanto aguarda.':p.status==='blocked'?'Seu perfil foi bloqueado pela equipe.':'Seu perfil está publicado.'}</p><div class="kpis">${kpi('Visualizações',p.views||0,'Total do perfil')}${kpi('Mídias',p.media?.length||0,'Arquivos no portfólio')}${kpi('Status',status(p.status),'Situação do perfil')}</div><div class="box"><h3>Seu perfil profissional</h3><p class="spaced">${esc(p.name)} · ${esc(p.category)} · ${esc(p.city)}</p><div class="row spaced"><a class="btn" href="#/professional/edit">Editar informações</a><a class="btn secondary" href="#/professional/card">Meu cartão</a><a class="btn secondary" href="#/professional/media">Gerenciar mídias</a>${p.status==='approved'?`<a class="btn secondary" href="#/profile/${esc(p.id)}">Ver perfil público</a>`:''}</div></div>`}return panel(title,content,'professional')}
import {mountSocial} from './social.mjs';
let cleanupSocial;
function render(){
 cleanupSocial?.();
 let r=route();
 if(!r.startsWith('/register/admin'))adminInvite='';
 if(r==='/account'&&current?.role==='client'){
  root.innerHTML=publicPage(`<section class="box auth stack"><span class="eyebrow">Minha área</span><h2>${esc(current.name)}</h2><a class="btn" href="#/chat">Minhas conversas</a><a class="btn secondary" href="#/favorites">Meus favoritos</a><button class="btn secondary" data-action="logout">Sair</button></section>`)
 }else if(r==='/chat'||r.startsWith('/chat/')||r==='/stories'){
   if(!current||current.role==='admin'){go('/login');return}
   root.innerHTML=publicPage('<section class="section" id="social"></section>')
 }else if(r.startsWith('/admin')){if(current?.role!=='admin'){go('/login');return}root.innerHTML=admin()}else if(r.startsWith('/professional')){if(current?.role!=='professional'){go('/login');return}root.innerHTML=professional()}else if(r.startsWith('/profile/'))root.innerHTML=profile(r.split('/')[2]);else if(r==='/register'||r.startsWith('/register/admin'))root.innerHTML=registration();else if(['/login','/forgot','/reset'].includes(r))root.innerHTML=auth(r.slice(1));else if(r==='/favorites'){if(!current){go('/login');return}let list=approved().filter(fav);root.innerHTML=publicPage(`<section class="section"><h2>Meus favoritos</h2><p>Seus talentos salvos.</p><div class="spaced">${list.length?`<div class="listings">${list.map(card).join('')}</div>`:'<div class="box empty">Ainda não há favoritos. <a href="#/">Explorar perfis</a></div>'}</div></section>`)}else if(r==='/about')root.innerHTML=publicPage('<section class="section stack"><h2>Sobre a Privacy Fly</h2><p>A Privacy Fly é um diretório para divulgação de portfólios de serviços profissionais lícitos. O conteúdo é sujeito a revisão. Não é permitido publicar conteúdo sexual explícito, dados de terceiros sem autorização, ofertas ilícitas, exploração ou perfis de menores.</p><h3>Privacidade</h3><p>As informações de conta são restritas ao titular e à administração autorizada. A versão pública mostra apenas informações de portfólio aprovadas.</p></section>');else root.innerHTML=home();
 if(current?.role==='admin'&&r.startsWith('/admin'))adminTools().mount()
 discoveryUI(r);
 setupEditor();
 directoryUI(r);
 cleanupSocial=mountSocial({root,r,current,live,rest,approved:()=>r==='/'?directory().filter(p=>matches(p,filter)):directory(),mediaURL,esc,toast,users:db.users});
 checkNotices()
}
async function act(fn){if(busy)return;busy=true;try{await fn();render()}catch(e){toast(e.message||'Ocorreu um erro.')}finally{busy=false}}
document.addEventListener('click',e=>{let b=e.target.closest('button,a[data-scroll]');if(!b)return;if(b.dataset.scroll){e.preventDefault();document.getElementById(b.dataset.scroll)?.scrollIntoView({behavior:'smooth'});return}const d=b.dataset;if(d.action==='clear'){filter={q:'',city:'',category:''};render()}if(d.action==='logout')act(async()=>{if(live&&session)try{await renewSession();await api('/auth/v1/logout',{method:'POST'})}catch{}session=null;save();await refresh();go('/')});if(d.demo&&!live)act(async()=>{session={demo:true,id:d.demo};save();await refresh();go(dashboard())});if(d.fav)act(async()=>{if(!current){go('/login');return}let f=db.favorites.find(x=>x.profile_id===d.fav&&x.user_id===current.id);await change('favorites',f?'DELETE':'POST',f?null:{id:uid(),user_id:current.id,profile_id:d.fav},f?'id=eq.'+f.id:'');toast(f?'Favorito removido':'Perfil salvo')});if(d.txDelete&&current?.role==='admin')act(async()=>{if(confirm('Excluir este lançamento?')){await change('transactions','DELETE',null,'id=eq.'+d.txDelete);toast('Lançamento excluído')}});if(d.mediaRemove&&current?.role==='professional')act(async()=>{let p=mine();if(confirm('Remover esta mídia do portfólio?')){await change('profiles','PATCH',{media:p.media.filter(m=>m.id!==d.mediaRemove),card_photos:(p.card_photos||[]).filter(url=>!p.media.some(m=>m.id===d.mediaRemove&&m.url===url)),status:'pending'},'id=eq.'+p.id);toast('Mídia removida')}})});

document.addEventListener('change',e=>{let x=e.target;if(current?.role!=='admin')return;if(x.dataset.profileStatus)act(async()=>{await change('profiles','PATCH',{status:x.value},'id=eq.'+x.dataset.profileStatus);toast('Status atualizado')});if(x.dataset.feature)act(async()=>{await change('profiles','PATCH',{featured:x.checked},'id=eq.'+x.dataset.feature);toast('Destaque atualizado')})});
async function upload(file){if(!file||file.size>10*1024*1024)throw Error('Selecione um arquivo de até 10 MB.');const allowed=['image/jpeg','image/png','image/webp','video/mp4','video/webm'];if(!allowed.includes(file.type))throw Error('Formato de mídia não permitido.');if(!live){if(file.size>1024*1024)throw Error('Na demonstração, use arquivo de até 1 MB.');return new Promise((resolve,reject)=>{let f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(file)})}const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'})[file.type],path=current.id+'/'+uid()+'.'+ext;await api('/storage/v1/object/portfolio/'+path,{method:'POST',body:file,headers:{'Content-Type':file.type,'x-upsert':'false'}});return path}
document.addEventListener('submit',e=>{e.preventDefault();let f=e.target,data=Object.fromEntries(new FormData(f));if(f.id==='filters'){filter={...filter,...data};render();return}act(async()=>{if(['card-form','card-upload','return-form'].includes(f.id)&&current?.role==='professional'){
 const p=mine()
 if(!p||p.status==='blocked')throw Error('Perfil indisponível.')
 if(f.id==='return-form'){
  const moment=e.submitter?.name==='clear'||!data.moment?null:new Date(data.moment).toISOString()
  if(moment&&Date.parse(moment)<=Date.now())throw Error('Escolha um horário futuro.')
  if(live)await rest('rpc/set_card_return','',{method:'POST',body:JSON.stringify({target:p.id,moment})})
  else{p.returns_at=moment;save()}
  p.returns_at=moment
  toast(moment?'Horário atualizado':'Aviso retirado')
  return
 }
 let patch
 if(f.id==='card-upload'){
  if(!data.file.type.startsWith('image/'))throw Error('Escolha uma foto.')
  if(p.media.length>=30)throw Error('Limite de 30 mídias atingido.')
  const url=await upload(data.file)
  patch={media:[...p.media,{url,type:'image',id:uid(),cardOnly:true}],card_photos:[...cardPhotos(p).slice(0,29),url]}
 }else{
  const selected=new FormData(f).getAll('card_photos')
  if(!selected.length&&cardPhotos(p).length)throw Error('Escolha ao menos uma foto.')
  if(selected.length>30)throw Error('Selecione até 30 fotos.')
  patch={card_photos:selected,card_age:data.card_age?Number(data.card_age):null,card_title:data.card_title.trim(),card_city:data.card_city,card_place:data.card_place,card_prices:readPrices(f)}
 }
 await change('profiles','PATCH',{...patch,status:'pending'},'id=eq.'+p.id)
 toast('Cartão enviado para revisão')
 return
}
if(f.id==='rating-form'){await rest('profile_reviews','',{method:'POST',body:JSON.stringify({profile_id:f.dataset.profile,rating:Number(data.rating),comment:data.comment.trim()})});toast('Avaliação enviada para revisão');return}if(f.id==='auth-form'){const t=f.dataset.type;if(t==='forgot'){if(!live){toast('Recuperação de senha requer configuração do backend.');return}await api('/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+'/'),{method:'POST',body:JSON.stringify({email:data.email})});toast('Se a conta existir, você receberá um e-mail.');go('/login');return}if(t==='reset'){if(!live)throw Error('Recuperação indisponível na demonstração.');await api('/auth/v1/user',{method:'PUT',body:JSON.stringify({password:data.password})});toast('Senha alterada');go('/login');return}if(t==='register'){
 const admin=data.role==='admin';
 if(admin&&!live)throw Error('O cadastro administrativo exige conexão com o Supabase.');
 if(live){
 const metadata={name:data.name,role:data.role};
 if(admin)metadata.invite=adminInvite;
 const res=await api('/auth/v1/signup',{method:'POST',body:JSON.stringify({email:data.email,password:data.password,data:metadata})}).catch(error=>{
   if(admin&&/database error/i.test(error.message))throw Error('Não foi possível cadastrar. Verifique se o convite está válido e ainda não foi usado.');
   throw error;
 });
if(res.access_token)session=res;else{toast('Confirme seu e-mail para entrar.');go('/login');return}}else{if(db.users.some(u=>u.email===data.email))throw Error('E-mail já cadastrado.');const id=uid();db.users.push({id,name:data.name,email:data.email,role:data.role,active:true});session={id,demo:true};save()}save();await refresh();afterLogin();return}if(!live){throw Error('Use os botões de demonstração. Login real exige configurar o Supabase.')}session=await api('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:data.email,password:data.password})});save();await refresh();if(!current)throw Error('Conta não habilitada.');afterLogin()}else if(f.id==='tx-form'&&current?.role==='admin'){const amount=Number(data.amount);if(!Number.isFinite(amount)||amount<=0)throw Error('Valor inválido.');await change('transactions','POST',{id:uid(),description:data.description,kind:data.kind,amount,date:data.date});toast('Lançamento registrado')}else if(f.id==='profile-form'&&current?.role==='professional'){let p=mine();await change('profiles',p?'PATCH':'POST',p?{...data,status:'pending'}:{...data,id:uid(),user_id:current.id,status:'pending',media:[]},p?'id=eq.'+p.id:'');toast('Perfil enviado para revisão');go('/professional')}else if(['cover-form','media-form'].includes(f.id)&&current?.role==='professional'){const p=mine(),file=data.file;if(f.id==='cover-form'&&!file.type.startsWith('image/'))throw Error('Envie uma imagem.');let url=await upload(file);await change('profiles','PATCH',f.id==='cover-form'?{photo:url,status:'pending'}:{media:[...(p.media||[]),{id:uid(),url,type:file.type.startsWith('video/')?'video':'image'}],status:'pending'},'id=eq.'+p.id);toast('Mídia enviada para aprovação')}})});
let lastViewed='';async function recordView(){let path=route();if(!path.startsWith('/profile/')){lastViewed='';return}if(lastViewed===path)return;lastViewed=path;const p=approved().find(x=>x.id===path.split('/')[2]);if(!p)return;if(live)await api('/rest/v1/rpc/record_view',{method:'POST',body:JSON.stringify({profile_id:p.id})}).catch(()=>{});else{p.views=(p.views||0)+1;save()}}
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);recordView()});
document.addEventListener('click',async e=>{const button=e.target.closest('[data-share-profile]');if(!button)return;try{await navigator.clipboard.writeText(location.origin+location.pathname+'#/profile/'+encodeURIComponent(button.dataset.shareProfile));toast('Link copiado')}catch{toast('Copie o endereço da barra do navegador.')}});
document.addEventListener('click',e=>{const chip=e.target.closest('[data-category]');if(!chip)return;filter={...filter,category:chip.dataset.category};render()});
document.addEventListener('change',e=>{if(!e.target.matches('[data-sort]'))return;filter={...filter,sort:e.target.value};render()});

// General-purpose portfolio discovery and safety guidance.
function enhancePublic(){
 const main=root.querySelector('main.wrap');if(!main||main.dataset.enhanced)return;main.dataset.enhanced='true';
 if(route()==='/about'){
  main.innerHTML=`<section class="pf-guidelines"><span class="eyebrow">CENTRAL DE SEGURANÇA</span><h1>Regras e privacidade</h1><p>Conheça os princípios de publicação e convivência da Privacy Fly.</p><div class="pf-guideline-grid"><article><h2>Conteúdo responsável</h2><p>Publique somente trabalhos profissionais lícitos, com autorização de quem aparece nas mídias. Não publique conteúdo sexual explícito, ofertas ilícitas ou dados de terceiros.</p></article><article><h2>Conversas e moderação</h2><p>Mensagens reais ficam armazenadas. A administração pode consultá-las para apurar incidentes com justificativa registrada. Mensagens retiradas e conversas de contas excluídas podem permanecer no histórico interno.</p></article><article><h2>Proteção de identidade</h2><p>Não compartilhe documentos, senhas ou informações financeiras em perfis públicos. A plataforma exibe somente portfólios aprovados.</p></article><article><h2>Prevenção de golpes</h2><p>Desconfie de cobranças inesperadas, ameaças e mensagens que solicitem senhas ou códigos de confirmação. Não efetue pagamentos sob pressão.</p></article><article><h2>Moderação e consentimento</h2><p>Imagens e vídeos devem respeitar direitos autorais, consentimento e a privacidade das pessoas. Conteúdo que viole essas regras pode ser removido.</p></article></div><p class="muted">Estas são diretrizes operacionais preliminares; a política de privacidade e os termos definitivos precisam de revisão jurídica antes do lançamento.</p></section>`;return;
 }
 if(route()!=='/')return;
 const form=main.querySelector('#filters');if(!form)return;

 const controls=main.querySelector('.pf-sort-controls');if(controls){const btn=document.createElement('button');btn.type='button';btn.className='btn secondary small pf-advanced-btn';btn.textContent='Filtros';controls.prepend(btn);const modal=document.createElement('dialog');modal.className='pf-filter-dialog';modal.innerHTML=`<div class="pf-dialog-head"><div><span class="eyebrow">PORTFÓLIOS</span><h2>Filtros avançados</h2></div><button type="button" class="btn secondary small" data-dialog-close>Fechar</button></div><form class="pf-dialog-form"><label>Nome ou especialidade<input name="q" value="${esc(filter.q||'')}" placeholder="Digite um termo"></label><div class="city-field"><label for="filter-city">Cidade</label><input type="search" id="filter-city" name="city" value="${esc(filter.city)}" placeholder="Todas as cidades"></div><label>Área profissional<select name="category"><option value="">Todas</option>${categories.map(c=>`<option ${filter.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label>Ordenação<select name="sort"><option value="featured">Destaques</option><option value="name">Nome A–Z</option><option value="recent">Recentes</option></select></label><div class="pf-dialog-actions"><button type="button" class="btn secondary" data-dialog-clear>Limpar</button><button class="btn">Aplicar filtros</button></div></form>`;main.append(modal);connectCity(modal.querySelector('#filter-city'),cityOptions);modal.querySelector('[name=sort]').value=filter.sort||'featured';btn.addEventListener('click',()=>modal.showModal());modal.querySelector('[data-dialog-close]').addEventListener('click',()=>modal.close());modal.querySelector('[data-dialog-clear]').addEventListener('click',()=>{filter={q:'',city:'',category:'',sort:'featured'};modal.close();render()});modal.querySelector('form').addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();const data=Object.fromEntries(new FormData(e.target));filter={...filter,...data};modal.close();render()});}
}
new MutationObserver(enhancePublic).observe(root,{childList:true});
function learningLedger(){if(live)return current?{[current.id]:db.progress}:{};try{const data=JSON.parse(localStorage.getItem('pf-learning-v1')||'{}');return data&&typeof data==='object'&&!Array.isArray(data)?data:{}}catch{return {}}}
function learningPanel(){
 const main=root.querySelector('main.wrap');if(!main||main.querySelector('.pf-learning'))return;
 if(route()==='/')return;
 if(route()!=='/about')return;
 const section=document.createElement('section');section.className='pf-learning pf-learning-section';const all=learningLedger(),id=current?.id||'visitor',ledger=Array.isArray(all[id])?all[id]:[];const balance=score(ledger);
 section.innerHTML=`<div class="pf-learning-top"><div><span class="eyebrow">CENTRAL DE APRENDIZADO</span><h2>Conquistas de segurança</h2><p>Responda às atividades e acompanhe seu progresso.</p></div><div class="pf-learning-score"><strong>${balance}</strong><span>pontos educativos</span></div></div><p class="pf-learning-note">${live?(current?'Progresso salvo na sua conta.':'Entre para salvar seu progresso.'):'Demonstração armazenada neste navegador.'} Pontos não possuem valor financeiro, não são transferíveis e não podem ser resgatados.</p><div class="pf-learning-grid">${lessons.map(l=>{const done=ledger.some(x=>x.id===l.id);return `<article class="pf-lesson"><span class="badge">${done?'Concluída':l.points+' pontos'}</span><h3>${esc(l.title)}</h3><p>${esc(l.question)}</p>${done?'<p>Atividade concluída.</p>':`<form data-lesson="${l.id}">${l.options.map((o,i)=>`<label><input required name="answer" type="radio" value="${i}"> ${esc(o)}</label>`).join('')}<button class="btn small">Confirmar resposta</button></form>`}</article>`}).join('')}</div><h3>Histórico de atividades</h3><div class="pf-learning-history">${ledger.length?ledger.map(x=>`<div><span>${esc(lessons.find(l=>l.id===x.id)?.title||'Atividade')}</span><span>${esc(fmt(x.date))}</span><strong>+${Number(x.points)||0}</strong></div>`).join(''):'<p>Nenhuma atividade concluída.</p>'}</div>`;
 main.append(section);
 section.addEventListener('submit',async e=>{const form=e.target.closest('[data-lesson]');if(!form)return;e.preventDefault();e.stopPropagation();const data=new FormData(form);if(!data.has('answer'))return;const result=completeLesson(ledger,form.dataset.lesson,Number(data.get('answer')));if(!result.ok){toast(result.reason==='duplicate'?'Atividade já concluída.':'Resposta incorreta. Tente novamente.');return}if(live){if(!current){go('/login');return}try{await rest('lesson_progress','',{method:'POST',body:JSON.stringify({id:form.dataset.lesson})});if(current?.id!==id)return;db.progress.push(result.ledger.at(-1))}catch{toast('Não foi possível salvar o progresso.');return}}else{all[id]=result.ledger;try{localStorage.setItem('pf-learning-v1',JSON.stringify(all))}catch{toast('Não foi possível salvar o progresso.');return}}toast('Atividade concluída!');section.remove();learningPanel()});
}
new MutationObserver(learningPanel).observe(root,{childList:true});
async function boot(){try{if(live&&location.hash.includes('access_token=')){let q=new URLSearchParams(location.hash.slice(1));session={access_token:q.get('access_token'),refresh_token:q.get('refresh_token'),expires_at:Number(q.get('expires_at')||Date.now()/1000+3600)};save();history.replaceState(null,'',location.pathname+'#'+(q.get('type')==='recovery'?'/reset':'/'))}await refresh();render();await recordView()}catch(e){root.innerHTML=publicPage(`<div class="box empty">Não foi possível carregar a plataforma: ${esc(e.message)}</div>`)}}boot();
