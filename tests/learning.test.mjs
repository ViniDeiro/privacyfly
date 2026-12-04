import assert from 'node:assert/strict';
import {lessons,score,completeLesson} from '../public/learning.mjs';
let ledger=[];
assert.equal(score(ledger),0);
assert.equal(completeLesson(ledger,'fraud',0).ok,false);
assert.equal(completeLesson(ledger,'missing',0).ok,false);
for(const lesson of lessons){const result=completeLesson(ledger,lesson.id,lesson.answer);assert.equal(result.ok,true);ledger=result.ledger}
assert.equal(score(ledger),30);
assert.equal(completeLesson(ledger,'fraud',2).reason,'duplicate');
assert.equal(score(ledger),30);
console.log('Educational score tests passed');
