// From repository root after locked npm install: node tests/study-continuity-contract.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({entryPoints:['src/app/services/study-continuity.ts'],bundle:true,format:'esm',platform:'node',write:false});
const {QUIZ_DRAFT_KEY,QUIZ_HISTORY_KEY,RECALL_DECKS_KEY,readQuizDraft,writeQuizDraft,clearQuizDraft,appendQuizResult,saveMissedQuestions,readRecallDecks,dueCards,correctCount,localDay}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
class StorageFixture {
  data=new Map();
  getItem(k){return this.data.get(k)??null;}
  setItem(k,v){if(this.failWrites) throw new Error('quota exceeded');this.data.set(k,v);}
  removeItem(k){this.data.delete(k);}
}
const storage = new StorageFixture();
const q = n => ({question:'Synthetic question '+n, options:['right','wrong','other'], correctAnswer:0, explanation:'synthetic explanation'});
const active = {version:1,id:'attempt-fixture',topic:'HTTP',difficulty:'medium',sourceName:'fixture.txt',questions:[q(1),q(2),q(3)],currentIndex:0,elapsedMs:0,status:'active'};
assert.equal(readQuizDraft(storage).kind,'empty');
const raw=writeQuizDraft(active,null,storage);
assert.deepEqual(readQuizDraft(storage).draft,active);
assert.throws(()=>writeQuizDraft({...active,version:2},raw,storage),/Invalid/);
assert.throws(()=>writeQuizDraft({...active,currentIndex:1},raw,storage),/Invalid/);
assert.throws(()=>writeQuizDraft({...active,questions:[{...q(1),userAnswer:4},q(2),q(3)]},raw,storage),/Invalid/);
assert.throws(()=>writeQuizDraft(active,null,storage),/another tab/);
assert.throws(()=>clearQuizDraft(null,storage),/another tab/);
storage.failWrites=true;
assert.throws(()=>writeQuizDraft({...active,elapsedMs:500},raw,storage),/quota/);
assert.equal(storage.getItem(QUIZ_DRAFT_KEY),raw);
storage.failWrites=false;
storage.setItem(QUIZ_DRAFT_KEY,'{broken');
assert.equal(readQuizDraft(storage).kind,'invalid');
assert.throws(()=>writeQuizDraft(active,null,storage),/another tab/);
assert.equal(storage.getItem(QUIZ_DRAFT_KEY),'{broken');
clearQuizDraft('{broken',storage);
const completed={...active,status:'completed',currentIndex:2,finishedAt:1798416000000,elapsedMs:90000,questions:[{...q(1),userAnswer:1},{...q(2),userAnswer:0},{...q(3),userAnswer:0}]};
writeQuizDraft(completed,null,storage);
assert.throws(()=>appendQuizResult(active,storage),/Complete/);
const previous={id:'legacy',topic:'Earlier',difficulty:'easy',score:50,totalQuestions:4,timestamp:1798400000000,custom:'preserved'};
storage.setItem(QUIZ_HISTORY_KEY,JSON.stringify([previous]));
appendQuizResult(completed,storage);appendQuizResult(completed,storage);
const history=JSON.parse(storage.getItem(QUIZ_HISTORY_KEY));
assert.equal(history.length,2);assert.deepEqual(history[0],previous);
assert.equal(history[1].correctAnswers,2);assert.equal(history[1].score,67);
assert.equal(history[1].timeTaken,2);assert.equal(correctCount(history[1]),2);
assert.throws(()=>appendQuizResult({...completed,questions:completed.questions.map((item)=>({...item,userAnswer:0}))},storage),/differently/);
storage.setItem(QUIZ_HISTORY_KEY,'[{"broken":true}]');
assert.throws(()=>appendQuizResult(completed,storage));assert.equal(storage.getItem(QUIZ_HISTORY_KEY),'[{"broken":true}]');
const deck=saveMissedQuestions(completed,storage,1798416000000);
assert.equal(deck.cards.length,1);assert.equal(deck.cards[0].sourceName,'fixture.txt');assert.equal(deck.cards[0].front,'Synthetic question 1');
assert.ok(deck.cards[0].back.includes('right'));assert.equal(dueCards(deck,1798416000000).length,1);
assert.equal(saveMissedQuestions(completed,storage).id,deck.id);assert.equal(readRecallDecks(storage).length,1);
const edited={...deck,name:'My own edited deck'};
storage.setItem(RECALL_DECKS_KEY,JSON.stringify([edited]));
assert.equal(saveMissedQuestions(completed,storage).name,'My own edited deck');
storage.setItem(RECALL_DECKS_KEY,'not json');
assert.throws(()=>saveMissedQuestions(completed,storage));assert.equal(storage.getItem(RECALL_DECKS_KEY),'not json');
assert.equal(localDay(new Date(2026,11,28,23,59)),'2026-12-28');
console.log('PASS: draft round-trip, schema/answer/order validation, stale-tab protection, failed-write retention, explicit invalid-state discard, idempotent completion with exact counts, conflict/malformed history retention, source-linked missed deck and due queue, existing user edits preserved, malformed decks and local date.');
