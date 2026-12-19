import test from 'node:test'
import assert from 'node:assert/strict'
import {matchesFilters,available,readSchedule,toolbar} from '../public/filters.mjs'
const monday=Date.parse('2026-12-14T12:00:00Z')
const p={city:'São Paulo - SP',segment:'women',card_age:24,card_place:'with',district:'Moema',review_count:1,work_hours:readSchedule({mode1:'range',start1:'09:00',end1:'17:00'}),card_prices:[{minutes:30,amount:100},{minutes:60,amount:200}]}
test('Disponibilidade por fuso, início inclusivo, fim exclusivo, pausa e ausência de agenda',()=>{
 assert.ok(available(p,monday))
 assert.ok(!available(p,monday-1))
 assert.ok(!available(p,monday+28800000))
 assert.ok(!available({...p,work_zone:'America/Manaus'},monday))
 assert.ok(!available({...p,returns_at:new Date(monday+100).toISOString()},monday))
 assert.ok(!available({},monday))
})
test('Atendimento de sábado para domingo',()=>{
 const night={work_hours:readSchedule({mode6:'range',start6:'22:00',end6:'02:00'})}
 assert.ok(available(night,Date.parse('2026-12-13T04:00:00Z')))
 assert.ok(!available(night,Date.parse('2026-12-13T05:00:00Z')))
})
test('Preço e duração devem corresponder à mesma linha',()=>{
 assert.ok(!matchesFilters(p,{high:'150',minutes:'60'}))
 assert.ok(matchesFilters(p,{low:'100',high:'100',minutes:'30'}))
 assert.ok(!matchesFilters({}, {low:'1'}))
})
test('Combina localização, faixa etária, disponibilidade e avaliação',()=>{
 const filter={district:'moema',city:'São Paulo - SP',segment:'women',minAge:'22',maxAge:'30',available:true,place:'with',rated:true}
 assert.ok(matchesFilters(p,filter,monday))
 assert.ok(!matchesFilters(p,{...filter,city:'Rio das Ostras - RJ'},monday))
 assert.ok(!matchesFilters(p,{...filter,video:true},monday))
 assert.match(toolbar([p,{sample:true}],filter),/1 acompanhante<\/strong><small> \+ 1 exemplo/)
})
