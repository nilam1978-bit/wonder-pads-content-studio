import {test} from 'node:test';import assert from 'node:assert/strict';
import {designKey,parseBackup,saveDesign} from '../src/design-store.js';
const input=JSON.stringify({__petal:'project',project:{name:'Quote',canvases:[{w:1080,h:1350,elements:[]}]}});
test('only well-formed project backups and owner-scoped IDs are accepted',()=>{
 assert.equal(designKey('Nilam1978-bit','quote-1'),'designs/nilam1978-bit/quote-1.json');assert.throws(()=>designKey('owner','../other'));assert.throws(()=>designKey('../owner','x'));assert.throws(()=>parseBackup('{}'));assert.throws(()=>parseBackup(input.replace('1080','-1080')));assert.equal(parseBackup(input).project.name,'Quote');
});
test('new writes cannot overwrite an existing cloud copy',async()=>{
 let options;const bucket={put:async(key,value,opts)=>{options=opts;assert.equal(JSON.parse(value).project.name,'Quote');return {etag:'abc123'};}};
 await saveDesign(bucket,'owner','quote',input);assert.equal(options.onlyIf.get('If-None-Match'),'*');
 await saveDesign(bucket,'owner','quote',input,'abc123');assert.equal(options.onlyIf.get('If-Match'),'"abc123"');
 await assert.rejects(saveDesign({put:async()=>null},'owner','quote',input,'old'),/changed/);
});
