import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matches,cityIndex} from '../public/discovery.mjs'
const cities=JSON.parse(readFileSync(new URL('../public/cidades.json',import.meta.url)))
const priority=['Rio das Ostras - RJ','Rio de Janeiro - RJ','Rio das Pedras - SP']
const index=cityIndex(cities,priority,['São Paulo'])
test('apresenta os três exemplos em Rio e ignora acentos',()=>{
 assert.deepEqual(index.suggest(' RIO ').slice(0,3),priority)
 assert.equal(index.resolve('sao paulo'),'São Paulo - SP')
 assert.equal(index.resolve('Rio'),null)
 assert.ok(index.suggest('sao p').includes('São Paulo - SP'))
})
test('combina categoria e cidade, respeita UF e não infere categoria',()=>{
 assert.ok(matches({city:'São Paulo',segment:'women'},{city:'São Paulo - SP',segment:'women'}))
 assert.ok(!matches({city:'Bonito - MS',segment:'men'},{city:'Bonito - PE',segment:'men'}))
 assert.ok(!matches({city:'Rio das Ostras'},{segment:'trans'}))
 assert.ok(matches({city:'Rio das Ostras',segment:'trans'},{segment:'trans'}))
 assert.ok(matches({},{}))
})
test('exige estado para nomes ambíguos',()=>{
 assert.equal(index.resolve('Bonito'),null)
 assert.equal(index.resolve('bonito - ms'),'Bonito - MS')
})
