import test from 'node:test';
import assert from 'node:assert/strict';
import {rounds, nextRound, yearResults, pileRoute, roundLink} from '../web/pile-model.mjs';

const july = '2026-07';
const rows = {
  pairs:{paper:['Payables vs OAS','079-4000000000','014-3020000000']},
  names:{'079-4000000000':'Accounts payable','014-3020000000':'Old Age Security'},
  series:{
    '079-4000000000':{[july]:[57,24813841814,19920],'2026-08':[0,0,20000],'2026-09':[1,101,20100],'2026-10':[1,99,20200]},
    '014-3020000000':{[july]:[166450,15870632997,19835],'2026-08':[3,198,20001],'2026-09':[2,101,20101]}
  }
};

test('compares actual cheque cents, excludes zero counts, ties and missing rows', () => {
  const games = rounds(rows);
  assert.equal(games.length,1);
  const [game] = games;
  assert.equal(game.winner.count,57);
  assert.equal(game.winner.cents,24813841814);
  assert.equal(game.winner.sourceRow,19920);
  assert.equal(game.gap,8943208817);
  assert.equal(game.href,'?period=2026-07&first=079-4000000000&second=014-3020000000&measure=amount#compare');
});

test('play and answer round-trip without capturing old links', () => {
  const route = (hash='',search='') => pileRoute({hash,search});
  assert.deepEqual(route(),{pair:'paper',month:july,answer:false});
  assert.equal(roundLink(route()),'#piles=july&view=play');
  assert.equal(route('#piles=july&view=answer').answer,true);
  const second = {month:'2025-01',pair:'credits',answer:true};
  assert.deepEqual(route(roundLink(second)),second);
  for (const hash of ['#ranking','#compare','#mail','#main']) assert.equal(route(hash),null);
  for (const query of ['?period=2026-10','?query=pension','?trayYear=2025-2026','?measure=amount']) {
    assert.equal(route('',query), null);
  }
  assert.deepEqual(route('','?utm_source=coolcode'),route());
});

test('next round cycles all four pairs and months, year strip keeps calendar order', () => {
  const edition = structuredClone(rows);
  for (const pair of ['extra','another','last']) edition.pairs[pair] = rows.pairs.paper;
  for (const [i, values] of Object.values(edition.series).entries()) {
    for (const m of ['2025-12','2026-01','2026-02']) values[m] = [2,100 + i,5];
  }
  const games = rounds(edition);
  let game = games[0];
  const played = new Set();
  for (let i=0; i<games.length; i++) {
    played.add(game);
    const next = nextRound(games,game);
    assert.notEqual(next.pair,game.pair);
    game = next;
  }
  assert.equal(played.size,16);
  assert.equal(game,games[0]);
  const {months,wins} = yearResults(games,games[0]);
  assert.deepEqual(months.map(r => r.month),['2026-01','2026-02',july]);
  assert.deepEqual(wins,[1,2]);
});
