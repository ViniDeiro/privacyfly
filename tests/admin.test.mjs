import {totals,localDate} from '../public/admin.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'

test('Conta faturamento por período, ignora futuros e separa despesas',()=>{
 const rows=[
  ['2025-10-31','55.10'],['2025-12-31','10.15'],['2026-01-01','8.20'],
  ['2026-01-02','100.30'],['2026-01-02','22.01','expense'],['2026-01-03','111.40']
 ].map(([date,amount,kind='income'])=>({date,amount,kind}))
 assert.deepEqual(totals(rows,'2026-01-02'),{day:100.30,week:118.65,month:108.50,year:108.50,total:173.75,cost:22.01})
})
test('Usa a meia-noite de Brasília',()=>{
 assert.equal(localDate(new Date('2026-01-01T02:59:00Z')),'2025-12-31')
 assert.equal(localDate(new Date('2026-01-01T03:00:00Z')),'2026-01-01')
})
