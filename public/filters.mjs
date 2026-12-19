import {normalize,matches,connectCity} from './discovery.mjs'
const zones={'America/Sao_Paulo':'Brasília','America/Manaus':'Manaus','America/Rio_Branco':'Rio Branco','America/Noronha':'Fernando de Noronha'}
const days=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado']
const clocks=new Map()
function localTime(zone,now){
 if(!clocks.has(zone))clocks.set(zone,new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}))
 const parts=Object.fromEntries(clocks.get(zone).formatToParts(now).map(x=>[x.type,x.value]))
 return [['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(parts.weekday),Number(parts.hour)*60+Number(parts.minute)]
}
export function available(p,now=Date.now()){
 const hours=p.work_hours
 if(hours?.length!==14||Date.parse(p.returns_at)>now)return false
 const [day,time]=localTime(p.work_zone||'America/Sao_Paulo',now)
 const i=day*2,prev=(i+12)%14
 const a=hours[i],b=hours[i+1]
 return (a>=0&&time>=a&&(a>b||time<b))||(hours[prev]>hours[prev+1]&&time<hours[prev+1])
}
export function matchesFilters(p,f,now=Date.now()){
 if(!matches(p,f)||f.available&&!available(p,now))return false
 if(f.category&&p.category!==f.category||f.place&&p.card_place!==f.place)return false
 if(f.district&&normalize(f.district)!==normalize(p.district))return false
 if(f.q&&!normalize([p.name,p.bio,p.category,p.services,p.card_title,p.district].join(' ')).includes(normalize(f.q)))return false
 if(f.video&&!p.media?.some(m=>m.type==='video')||f.reviewed&&!p.reviewed_video||f.rated&&!(p.review_count>0))return false
 if((f.minAge||f.maxAge)&&!(p.card_age>=Number(f.minAge||18)&&p.card_age<=Number(f.maxAge||120)))return false
 if(f.low||f.high||f.minutes){
  return (p.card_prices||[]).some(t=>t?.amount>0&&t.amount>=Number(f.low||0)&&t.amount<=Number(f.high||Infinity)&&(!f.minutes||t.minutes===Number(f.minutes)))
 }
 return true
}
const hm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const zoneOptions=p=>Object.entries(zones).map(([key,label])=>`<option value="${key}" ${p.work_zone===key?'selected':''}>${label}</option>`).join('')
export function schedule(p){
 return `<form class="box stack spaced" id="weekly">
 <h3>Horários de atendimento</h3><p>Esta agenda define quando seu perfil aparece em “Disponível agora”. O aviso de retorno tem prioridade.</p>
 <label>Fuso horário<select name="zone">${zoneOptions(p)}</select></label>
 ${days.map((day,i)=>{
  const start=p.work_hours?.[2*i]??-1,end=p.work_hours?.[2*i+1]??-1
  const mode=start<0?'closed':end===1440?'all':'range'
  return `<div class="shift"><label>${day}<select name="mode${i}" aria-label="Atendimento ${day}"><option value="closed">Fechado</option><option value="all" ${mode==='all'?'selected':''}>24 horas</option><option value="range" ${mode==='range'?'selected':''}>Por horário</option></select></label>
  <div ${mode!=='range'?'hidden':''}><label>Das<input type="time" name="start${i}" value="${mode==='range'?hm(start):'09:00'}"></label><label>Até<input type="time" name="end${i}" value="${mode==='range'?hm(end):'18:00'}"></label></div></div>`
 }).join('')}
 <small>Se o fim for antes do início, o atendimento termina no dia seguinte.</small>
 <button class="btn">Salvar horários</button></form>`
}
export function readSchedule(data){
 return days.flatMap((day,i)=>{
  if(data['mode'+i]==='all')return [0,1440]
  if(data['mode'+i]!=='range')return [-1,-1]
  const times=['start','end'].map(k=>{
   const [h,m]=data[k+i].split(':').map(Number)
   return 60*h+m
  })
  if(times.some(t=>!Number.isInteger(t))||times[0]===times[1])throw Error('Confira os horários de '+day+'.')
  return times
 })
}
export function hoursInfo(p){
 if(!p.work_hours)return ''
 return `<details class="weekly-info"><summary>Horários de atendimento · ${zones[p.work_zone]||'Brasília'}</summary>${days.map((d,i)=>{
  const start=p.work_hours[2*i],end=p.work_hours[2*i+1]
  return `<div><span>${d}</span><b>${start<0?'Fechado':end===1440?'24 horas':hm(start)+' – '+hm(end)+(start>end?' (+1 dia)':'')}</b></div>`
 }).join('')}</details>`
}
const priceOn=f=>!!(f.low||f.high||f.minutes)
const extra=f=>!!(f.q||f.category||f.place||f.district||f.video||f.reviewed||f.rated||f.minAge||f.maxAge)
const svg=path=>`<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`
const down=svg('M6 9l6 6 6-6')
export function toolbar(list,f){
 const demos=list.filter(p=>p.sample).length,real=list.length-demos
 const count=real+' '+(real===1?'acompanhante':'acompanhantes')
 return `<div class="quick">
 <button type="button" data-open="all" aria-haspopup="dialog" class="${extra(f)?'chosen':''}">${svg('M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10M8 4v4m8 2v4m-8 2v4')}Filtros${down}</button>
 <button type="button" data-open="now" aria-pressed="${!!f.available}">Disponível agora</button>
 <button type="button" data-open="price" aria-haspopup="dialog" class="${priceOn(f)?'chosen':''}">${svg('M12 2v20m5-16H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H6')}Preço${down}</button></div>
 <div class="count-line"><div role="status"><strong>${count}</strong>${demos?`<small> + ${demos} ${demos===1?'exemplo':'exemplos'}</small>`:''}</div>
 ${f.segment||f.city||f.available||priceOn(f)||extra(f)?'<button type="button" data-action="clear">Limpar filtros</button>':''}</div>`
}
export function bindFilters({root,all,filter:f,esc,categories,cityOptions,apply}){
 const weekly=root.querySelector('#weekly')
 if(weekly)weekly.onchange=e=>{
  if(e.target.name.startsWith('mode'))e.target.closest('.shift').querySelector('div').hidden=e.target.value!=='range'
 }
 const bar=root.querySelector('.quick')
 if(!bar)return
 bar.onclick=e=>{
  const mode=e.target.closest('button')?.dataset.open
  if(!mode)return
  if(mode==='now'){apply({...f,available:!f.available});return}
  const full=mode==='all'
  const options=(arr,value)=>arr.map(v=>`<option ${v===value?'selected':''}>${esc(v)}</option>`).join('')
  const check=(key,label)=>`<label class="check"><input type="checkbox" name="${key}" ${f[key]?'checked':''}>${label}</label>`
  const field=(key,label,max,price=false)=>`<label>${label}<input name="${key}" type="number" inputmode="${price?'decimal':'numeric'}" step="${price?'0.01':'1'}" min="${price?0:18}" max="${max}" value="${esc(f[key])}" placeholder="Sem limite"></label>`
  const durations=[...new Set(all.flatMap(p=>(p.card_prices||[]).map(t=>t?.minutes).filter(Number.isInteger)))].sort((a,b)=>a-b)
  const modal=document.createElement('dialog')
  modal.className='filter-sheet'
  modal.setAttribute('aria-labelledby','filter-name')
  modal.innerHTML=`<form><header><h2 id="filter-name">${full?'Todos os filtros':'Faixa de preço'}</h2><button type="button" aria-label="Fechar" data-close>×</button></header>
  <div class="filter-body">
  ${full?`<label>Nome, serviço ou especialidade<input name="q" value="${esc(f.q)}" placeholder="O que você procura?"></label>
  <div class="city-field"><label for="filter-city">Cidade</label><input id="filter-city" type="search" name="city" value="${esc(f.city)}" placeholder="Todas as cidades"></div>
  <label>Bairro<select name="district"></select></label>
  <label>Área profissional<select name="category"><option value="">Todas as áreas</option>${options(categories,f.category)}</select></label>
  <label>Local de atendimento<select name="place"><option value="">Todos</option><option value="with" ${f.place==='with'?'selected':''}>Com local</option><option value="without" ${f.place==='without'?'selected':''}>Sem local</option></select></label>
  <div class="filter-pair">${field('minAge','Idade mínima',120)}${field('maxAge','Idade máxima',120)}</div>
  ${check('available','Disponível agora')}${check('video','Com vídeo')}${check('reviewed','Vídeo revisado')}${check('rated','Com avaliações')}
  <h3>Faixa de preço</h3>`:''}
  <div class="filter-pair">${field('low','Mínimo (R$)',999999,true)}${field('high','Máximo (R$)',999999,true)}</div>
  <label>Duração<select name="minutes"><option value="">Qualquer duração</option>${durations.map(n=>`<option value="${n}" ${Number(f.minutes)===n?'selected':''}>${n} min</option>`).join('')}</select></label>
  <p class="fine">A faixa de preço e a duração devem corresponder à mesma opção da tabela.</p>
  </div><div class="filter-footer"><p role="alert"></p><button type="button" data-reset>Limpar</button><button class="btn">Aplicar filtros</button></div></form>`
  document.body.append(modal)
  modal.onclose=()=>modal.remove()
  const form=modal.querySelector('form')
  if(full){
   const city=form.elements.city
   function districts(value){
    const areas=[...new Set(all.filter(p=>matches(p,{city:value,segment:f.segment})).map(p=>p.district).filter(Boolean))].sort()
    form.elements.district.innerHTML='<option value="">Todos os bairros</option>'+options(areas,f.district)
   }
   districts(f.city)
   connectCity(city,cityOptions,districts)
   city.oninput=()=>districts(city.value)
  }
  modal.querySelector('[data-close]').onclick=()=>modal.close()
  modal.querySelector('[data-reset]').onclick=()=>{
   modal.close()
   apply(full?{segment:f.segment,city:f.city,q:'',category:''}:{...f,low:'',high:'',minutes:''})
  }
  form.onsubmit=event=>{
   event.preventDefault()
   event.stopPropagation()
   const next={...f,...Object.fromEntries(new FormData(form))}
   if(full)for(const input of form.querySelectorAll('[type=checkbox]'))next[input.name]=input.checked
   const err=modal.querySelector('[role=alert]')
   if(next.low&&next.high&&Number(next.low)>Number(next.high)){err.textContent='O mínimo não pode superar o máximo.';return}
   if(next.minAge&&next.maxAge&&Number(next.minAge)>Number(next.maxAge)){err.textContent='Confira a faixa de idade.';return}
   modal.close()
   apply(next)
  }
  modal.showModal()
 }
}
