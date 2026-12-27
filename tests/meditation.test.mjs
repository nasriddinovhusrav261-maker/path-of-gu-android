import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMeditation, meditate } from '../www/core/game.js';

test('meditation caps and full aperture is unchanged', () => {
  assert.deepEqual(calculateMeditation({essence:95,max_essence:100}),{before:95,after:100,recovered:5,changed:true});
  assert.equal(calculateMeditation({essence:100,max_essence:100}).changed,false);
  assert.equal(calculateMeditation({essence:4,max_essence:100}).after,14);
});
test('meditation writes only essence inside transaction', async () => {
  const writes=[]; const db={transaction:fn=>fn(db),query:async()=>[{essence:4,max_essence:100}],run:async(...args)=>writes.push(args)};
  await meditate(db); assert.equal(writes.length,1); assert.match(writes[0][0],/essence/); assert.deepEqual(writes[0][1],[14,1]);
});
