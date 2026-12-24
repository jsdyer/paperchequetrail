import {summarize} from '../web/mail-model.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
test('Two departments, explicit zero and absent months',()=>{
  const rows=[[1,'001','01',2,1,22,0,0,0,0,0,0],[1,'001','02',3,3,78,0,0,0,0,0,0],[2,'002','03',4,0,0,0,0,0,0,0,0]];
  assert.equal(summarize(rows,'001',0).totals[0],4);
  assert.equal(summarize(rows,'001',1).totals[0],100);
  assert.equal(summarize(rows,'001',1).monthly[1],null);
  assert.equal(summarize(rows,'all',1).monthly[1][0],0);
});
