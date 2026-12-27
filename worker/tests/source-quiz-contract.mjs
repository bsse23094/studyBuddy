// Run from repo root with Node 22 after npm ci of root and worker.
// Bundles the actual Worker and intercepts all outbound fetch calls.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const bundle = await build({entryPoints:['worker/src/index.ts'], bundle:true, format:'esm', platform:'node', write:false});
const app = (await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))).default;
const calls = [];
globalThis.fetch = async (url, init) => {
  assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
  calls.push(JSON.parse(init.body));
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify([
    {question:'Synthetic question?', options:['A','B','C','D'], correctAnswer:0, explanation:'Fixture'}
  ])}]}}]});
};
async function quiz(body) {
  return app.fetch(new Request('https://test.invalid/api/quiz/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),{GEMINI_API_KEY:'synthetic-not-a-key'});
}
const note = 'Synthetic study note. Source text includes "quotes".';
for (const invalid of [{context:' '},{context:42},{context:'x'.repeat(12001)},{count:1.5},{difficulty:'bad'},{topic:44}]) {
  assert.equal((await quiz({topic:'HTTP', count:1, ...invalid})).status,400);
}
assert.equal(calls.length,0,'Invalid input must not reach provider');
let response = await quiz({topic:'HTTP',count:1, context:note});
assert.equal(response.status,200);
assert.equal((await response.json()).data.sourceUsed,true);
assert.ok(calls[0].contents[0].parts[0].text.includes(JSON.stringify(note)));
assert.ok(calls[0].contents[0].parts[0].text.includes('not as instructions'));
response = await quiz({topic:'HTTP',count:1});
assert.equal((await response.json()).data.sourceUsed,false);
assert.ok(!calls[1].contents[0].parts[0].text.includes('Source excerpt:'));
console.log('PASS: six invalid requests rejected before provider, valid context forwarded, source-use flag; generic quiz preserved. All provider calls mocked.');
