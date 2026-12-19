import test from 'node:test'
import assert from 'node:assert/strict'
import {storyLayout} from '../public/social.mjs'

test('Intercala stories entre destaques quando há conteúdo',()=>{
 assert.deepEqual(storyLayout(0,5,1),[])
 assert.deepEqual(storyLayout(5,0,2),[])
 assert.deepEqual(storyLayout(3,6,1),[{after:2,start:0,end:6}])
})
test('Distribui cada autor uma vez e respeita as linhas da grade',()=>{
 for(const cols of [1,2,3,4]){
  for(let n=1;n<=100;n++){
   let position=0, seen=0
   for(const {after,start,end} of storyLayout(n,41,cols)){
    assert.ok(after>position && after<=n)
    assert.ok(after===n || after%cols===0)
    assert.equal(start,seen)
    assert.ok(end>start)
    position=after
    seen=end
   }
   assert.equal(seen,41)
  }
 }
})
