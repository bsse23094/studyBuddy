import assert from 'node:assert/strict';
import {build} from 'esbuild';
const output=await build({entryPoints:['src/app/services/focus-continuity.ts'],bundle:true,format:'esm',platform:'node',write:false});
const {FOCUS_DRAFT_KEY,FOCUS_HISTORY_KEY,readFocus,writeFocus,clearFocus,remainingFocus,settleFocus,pauseFocus,resumeFocus,appendFocus}=await import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].text).toString('base64'));
class Storage { data=new Map(); getItem(k){return this.data.get(k)??null}setItem(k,v){if(this.fail)throw Error('quota');this.data.set(k,v)}removeItem(k){this.data.delete(k)} }
const storage=new Storage();
const d={version:1,id:'fixture',topic:'Synthetic block',duration:1,startedAt:1000,status:'running',remainingMs:60000,deadline:61000,clockStyle:'digital',color:'#D4AF37',subtopics:[],selectedSubtopics:[]};
const raw=writeFocus(d,null,storage);assert.deepEqual(readFocus(storage).draft,d);
assert.equal(remainingFocus(d,11000),50000);assert.equal(remainingFocus(d,0),60000);assert.equal(remainingFocus(d,70000),0);
const paused=pauseFocus(d,11000);assert.equal(remainingFocus(paused,100000),50000);assert.equal(settleFocus(paused,100000),paused);
const resumed=resumeFocus(paused,100000);assert.equal(resumed.deadline,150000);const completed=settleFocus(resumed,180000);assert.equal(completed.finishedAt,150000);assert.equal(completed.status,'completed');
assert.throws(()=>writeFocus({...d,duration:0},raw,storage),/Invalid/);assert.throws(()=>writeFocus(d,null,storage),/another tab/);
storage.fail=true;assert.throws(()=>writeFocus(paused,raw,storage),/quota/);assert.equal(storage.getItem(FOCUS_DRAFT_KEY),raw);storage.fail=false;
storage.setItem(FOCUS_DRAFT_KEY,'{broken');assert.equal(readFocus(storage).kind,'invalid');assert.throws(()=>clearFocus(raw,storage),/another tab/);clearFocus('{broken',storage);
const old={topic:'Legacy block',duration:25,completed:true,startTime:'2026-12-01T12:00:00Z',custom:'retained'};
storage.setItem(FOCUS_HISTORY_KEY,JSON.stringify([old]));assert.throws(()=>appendFocus(d,storage),/Complete/);
appendFocus(completed,storage);appendFocus(completed,storage);assert.deepEqual(JSON.parse(storage.getItem(FOCUS_HISTORY_KEY))[0],old);assert.equal(JSON.parse(storage.getItem(FOCUS_HISTORY_KEY)).length,2);
assert.throws(()=>appendFocus({...completed,topic:'different'},storage),/different details/);storage.setItem(FOCUS_HISTORY_KEY,'{broken');assert.throws(()=>appendFocus(completed,storage));assert.equal(storage.getItem(FOCUS_HISTORY_KEY),'{broken');
console.log('PASS: wall-clock countdown, pause exclusion, expiry cap, idempotent completion, malformed recovery, invalid duration, stale-tab guard, failed write retention, legacy history preserved.');
