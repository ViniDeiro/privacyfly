import test from 'node:test'
import assert from 'node:assert/strict'
import {conversation,activeStories,demoReply} from '../public/social.mjs'

test('respostas de teste não confirmam preços ou agendamentos',()=>{
 assert.match(demoReply('tem horário amanhã?'),/não faz agendamentos/)
 assert.match(demoReply('Qual o valor?'),/perfil real/)
 assert.match(demoReply('olá'),/teste/)
})

test('chat seleciona só o par e traz as mais recentes primeiro',()=>{
 const rows=[['a','b'],['b','c'],['b','a'],['a','c']].map(([sender,recipient],id)=>({sender,recipient,id}))
 assert.deepEqual(conversation(rows,'a','b').map(m=>m.id),[2,0])
})
test('story expira em 24h e requer mídia ainda aprovada',()=>{
 const p={id:'p',media:[{url:'video',type:'video'}]}
 const stories=[{profile_id:'p',url:'video',created_at:new Date(0).toISOString()}]
 assert.equal(activeStories(stories,[p],true,86399999)[0].media.type,'video')
 assert.equal(activeStories(stories,[p],true,86400000).length,0)
 assert.equal(activeStories(stories,[],true,100).length,0)
 assert.equal(activeStories(stories,[{...p,media:[]}],true,100).length,0)
})
