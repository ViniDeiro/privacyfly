import test from 'node:test'
import assert from 'node:assert/strict'
import {photos,countdown,listing,readPrices} from '../public/cards.mjs'
test('fotos do cartão seguem a ordem escolhida, sem vídeos ou arquivos removidos',()=>{
 const p={photo:'cover',media:[{type:'video',url:'film'},{url:'other'},{url:'only',cardOnly:true}],card_photos:['only','film','cover','deleted']}
 assert.deepEqual(photos(p),['only','cover'])
 assert.deepEqual(photos({...p,card_photos:[]}),['cover','other','only'])
})
test('aviso de retorno expira e usa horas e minutos',()=>{
 const now=Date.parse('2026-12-19T16:00Z')
 assert.equal(countdown('2026-12-19T18:00Z',now),'Volto em 2 horas')
 assert.equal(countdown('2026-12-19T17:00Z',now),'Volto em 1 hora')
 assert.equal(countdown('2026-12-19T17:20Z',now),'Volto em 1h20')
 assert.equal(countdown('2026-12-19T16:00Z',now),'')
 assert.equal(countdown(null,now),'')
})
test('cartão usa a conversa individual e não inventa opções ausentes',()=>{
 const html=listing({name:'<teste>',id:'p',user_id:'a',media:[],bio:'<script>'},x=>x,{role:'client'},false)
 assert.match(html,/href="#\/chat\/a"/)
 assert.doesNotMatch(html,/Nova na cidade|Com local|<script>|<details>/)
})
test('valores preservam a primeira duração e recusam repetidas',()=>{
 const form=rows=>({querySelectorAll:()=>rows.map(([min,price])=>({querySelector:s=>({value:s.includes('minutes')?min:price})}))})
 assert.deepEqual(readPrices(form([[60,120],[30,70]])),[{minutes:60,amount:120},{minutes:30,amount:70}])
 assert.throws(()=>readPrices(form([[30,120],[30,70]])))
})
