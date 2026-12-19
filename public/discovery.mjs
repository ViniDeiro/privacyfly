export const segments={women:'Mulheres',men:'Homens',trans:'Trans'}
export const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ')
const cityName=city=>city.replace(/ - [A-Z]{2}$/i,'')
export function matches(p,filter){
 const city=normalize(filter.city)
 return (!filter.segment||p.segment===filter.segment)&&(!city||normalize(p.city)===city||
 (!/ - [A-Z]{2}$/i.test(p.city)&&normalize(p.city)===cityName(city)))
}
export function cityIndex(cities,featured=[],existing=[]){
 const names=new Map()
 for(const city of cities){
  const key=normalize(cityName(city))
  if(!names.has(key))names.set(key,city)
  else names.set(key,null)
 }
 const selected=existing.map(v=>names.get(normalize(v))||v).filter(Boolean)
 const options=[...new Set([...featured,...selected,...cities])]
 const keys=options.map(normalize)
 function suggest(value){
  const q=normalize(value)
  if(!q)return options.slice(0,8)
  const start=[],inside=[]
  for(let i=0;i<keys.length;i++){
   if(keys[i].startsWith(q))start.push(options[i])
   else if(inside.length<10&&keys[i].includes(q))inside.push(options[i])
   if(start.length===10)break
  }
  return [...start,...inside].slice(0,10)
 }
 return {suggest,resolve:v=>options[keys.indexOf(normalize(v))]||names.get(normalize(v))||null}
}
export function connectCity(input,index,choose){
 const wrap=input.parentElement
 const list=document.createElement('div')
 list.id='city-'+input.id
 list.className='city-list'
 list.hidden=true
 list.role='listbox'
 list.setAttribute('aria-label','Sugestões de cidades')
 wrap.append(list)
 input.setAttribute('role','combobox')
 input.setAttribute('aria-controls',list.id)
 input.setAttribute('aria-autocomplete','list')
 input.setAttribute('aria-expanded','false')
 input.autocomplete='off'
 let active=-1
 const close=()=>{
  list.hidden=true
  active=-1
  input.setAttribute('aria-expanded','false')
  input.removeAttribute('aria-activedescendant')
 }
 const select=value=>{
  input.value=value
  input.setCustomValidity('')
  close()
  if(choose)choose(value)
 }
 function show(){
  close()
  list.replaceChildren()
  const choices=index.suggest(input.value)
  if(!input.required)choices.unshift('')
  choices.forEach((city,i)=>{
   const option=document.createElement('button')
   option.type='button'
   option.tabIndex=-1
   option.role='option'
   option.id=list.id+'-'+i
   option.textContent=city||'Todas as cidades'
   option.dataset.value=city
   option.onmousedown=e=>e.preventDefault()
   option.onclick=()=>select(city)
   list.append(option)
  })
  if(choices.length===(input.required?0:1)){
   const note=document.createElement('small')
   note.textContent='Nenhuma cidade encontrada'
   list.append(note)
  }
  list.hidden=false
  input.setAttribute('aria-expanded','true')
 }
 input.addEventListener('focus',()=>{input.select();show()})
 input.addEventListener('click',()=>{if(list.hidden)show()})
 input.addEventListener('input',()=>{input.setCustomValidity('');show()})
 input.addEventListener('blur',()=>setTimeout(()=>{if(!wrap.contains(document.activeElement))close()},160))
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(!list.hidden)e.preventDefault();close();return}
  if(e.key==='Tab'){close();return}
  const arrows=['ArrowDown','ArrowUp'].includes(e.key)
  if(arrows&&list.hidden)show()
  const items=[...list.querySelectorAll('button')]
  if(e.key==='Enter'&&!list.hidden&&active>=0){e.preventDefault();select(items[active].dataset.value);return}
  if(!arrows||!items.length)return
  e.preventDefault()
  active=active<0?(e.key==='ArrowUp'?items.length-1:input.value&&!input.required&&items.length>1?1:0):(active+(e.key==='ArrowDown'?1:-1)+items.length)%items.length
  items.forEach((el,i)=>el.setAttribute('aria-selected',String(i===active)))
  input.setAttribute('aria-activedescendant',items[active].id)
  items[active].scrollIntoView({block:'nearest'})
 })
 input.form.addEventListener('submit',e=>{
  const text=input.value.trim()
  if(!text&&!input.required){input.value='';return}
  const resolved=index.resolve(text)
  if(!resolved){
   e.preventDefault()
   e.stopImmediatePropagation()
   input.setCustomValidity('Escolha uma cidade da lista.')
   input.reportValidity()
   show()
  }else{input.value=resolved;close()}
 },true)
}
