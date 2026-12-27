import {ledgerKey, pileRoute, roundLink, rounds, nextRound, yearResults} from './pile-model.mjs';
import {format} from './model.mjs?v=rank1';

const get = id => document.getElementById('pile-' + id);
const cad = cents => format(cents / 100, 'amount');
const count = side => format(side.count, 'count');
const dates = new Intl.DateTimeFormat('en-CA', {month:'long', year:'numeric', timeZone:'UTC'});

function span(cls, text = '') {
  const s = document.createElement('span');
  s.className = cls;
  s.textContent = text;
  return s;
}

function svg(tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  return el;
}

function illustration(fraction) {
  const art = svg('svg', {viewBox:'0 0 220 126', 'aria-hidden':true});
  const height = Math.max(1, Math.round(fraction * 20));
  // Stack depth is proportional to count with a single visible sheet at minimum.
  art.append(svg('path', {d:'M8 102L62 68L210 87L154 123Z', fill:'#092c2e', opacity:'.18'}));
  for (let i = 0; i < height; i++) {
    art.append(svg('path', {
      d:'M0 0h180v90H0Z', fill:i%4 === 0 ? 'var(--tint)' : 'var(--stock)',
      stroke:'var(--pen)', 'stroke-width':'2', transform:`matrix(.76 .12 -.6 .37 67 ${62 - i*3})`
    }));
  }
  art.append(svg('use', {href:'#cheque-slip', transform:`matrix(.76 .12 -.6 .37 67 ${62 - height*3})`}));
  return art;
}

function card(game, side, answer, select) {
  const el = document.createElement(answer ? 'article' : 'button');
  const [a, b] = game.sides;
  el.className = 'pile-card';
  if (!answer) {
    el.id = a.count === b.count ? (side === a ? 'pile-first' : 'pile-second')
      : (side.count === Math.min(a.count, b.count) ? 'pile-small' : 'pile-large');
    el.type = 'button';
    el.onclick = () => select(side);
  }
  const dept = side.code.split('-')[0];
  el.title = side.name + ' · ' + side.code + ' · CSV row ' + side.sourceRow;
  el.append(
    span('pile-name', side.name),
    span('pile-dept', 'Dept ' + dept),
    illustration(side.count / Math.max(...game.sides.map(s => s.count))),
    span('pile-count', count(side)),
    span('pile-unit', 'cheques')
  );
  if (!answer) {
    el.append(span('pile-guess', 'Pick this pile'));
  } else {
    const bar = span('pile-bar');
    const ink = span('pile-ink');
    ink.style.width = (100 * side.cents / game.winner.cents) + '%';
    bar.setAttribute('aria-hidden', 'true');
    bar.append(ink);
    el.append(
      span('pile-total', cad(side.cents)), bar,
      span('pile-avg', cad(side.cents / side.count) + ' avg.'),
    );
  }
  return el;
}

function drawYear(games, game, show) {
  const {year, months, wins} = yearResults(games, game);
  const [a, b] = game.sides;
  get('split').textContent = year + ' wins · ' + a.name + ' ' + wins[0] + ' – ' + wins[1] + ' ' + b.name;
  const strip = get('months');
  strip.replaceChildren(...months.map((row, i) => {
    const btn = document.createElement('button');
    const label = dates.format(new Date(row.month + '-01T12:00:00Z'));
    const left = row.winner.code === a.code;
    btn.type = 'button';
    btn.className = left ? 'pile-left' : 'pile-right';
    btn.title = label + ' · ' + row.winner.name + ' led by ' + cad(row.gap);
    btn.setAttribute('aria-label', btn.title);
    btn.setAttribute('aria-pressed', game === row);
    btn.append(label.slice(0,3), span('pile-pointer', left ? '←' : '→'));
    btn.onclick = () => {
      show(row, true);
      strip.children[i].focus({preventScroll:true});
      if (get('title').getBoundingClientRect().top < 60) {
        document.getElementById('piles').scrollIntoView();
      }
    };
    return btn;
  }));
}

function mount() {
  const data = JSON.parse(get('data').textContent);
  const games = rounds(data);
  const pairs = [...new Set(games.map(g => g.pair))];
  if (!games.length) return;
  const pair = get('pair'), month = get('month'), next = get('next');
  for (const key of pairs) pair.add(new Option(data.pairs[key][0], key));
  get('source').title = 'Domestic payments · Retrieved ' + data.retrieved;
  document.querySelector('.mast h1').textContent = 'Federal cheque ledger';
  let current, revealed;
  function show(game, answer = false, choice = null, save = true) {
    if (!game) return;
    if (game.pair !== current?.pair) {
      pair.value = game.pair;
      month.replaceChildren(...games.filter(g => g.pair === game.pair).map(g =>
        new Option(dates.format(new Date(g.month + '-01T12:00:00Z')), g.month)));
    }
    current = game;
    revealed = answer;
    month.value = game.month;
    get('open').href = game.href;
    const loser = game.sides.find(s => s !== game.winner);
    const winnerName = game.sides[0].count === game.sides[1].count
      ? game.winner.name + ' wins' : count(game.winner) + ' cheques beat ' + count(loser);
    get('title').textContent = answer ? winnerName : 'Which pile is worth more?';
    const feedback = choice ? (choice === game.winner ? 'Correct! ' : 'The other pile wins. ') : '';
    get('verdict').textContent = answer
      ? feedback + game.winner.name + ' totalled ' + cad(game.gap) + ' more.'
      : 'Pick a pile to see both totals.';
    get('cards').replaceChildren(...game.sides.map(s => card(game, s, answer, side => show(game, true, side))));
    get('year').hidden = !answer;
    if (answer) drawYear(games, game, show);
    if (save) {
      const url = new URL(location.href);
      for (const key of [...url.searchParams.keys()]) {
        if (ledgerKey(key)) url.searchParams.delete(key);
      }
      url.hash = roundLink({...game, answer});
      history.replaceState(null, '', url);
    }
    if (choice) {
      next.focus({preventScroll:true});
      if (get('title').getBoundingClientRect().top < 60) {
        document.getElementById('piles').scrollIntoView();
      }
    }
  }
  pair.onchange = () => show(games.find(g => g.pair === pair.value && g.month === month.value)
    || games.find(g => g.pair === pair.value));
  month.onchange = () => show(games.find(g => g.pair === pair.value && g.month === month.value), revealed);
  function play(game) {
    show(game);
    document.getElementById('piles').scrollIntoView();
    get('cards').firstElementChild.focus({preventScroll:true});
  }
  next.onclick = () => play(nextRound(games, current));
  get('replay').onclick = () => play(current);
  return route => {
    const initial = games.find(g => g.month === route.month && g.pair === route.pair);
    show(initial || games[0], Boolean(initial && route.answer), null, false);
    document.getElementById('piles').hidden = false;
  };
}

let openGame;
function readLink() {
  const route = pileRoute(location);
  if (!route) return;
  openGame ??= mount();
  openGame?.(route);
}
readLink();
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#piles=')) {
    readLink();
    document.getElementById('piles').scrollIntoView();
  }
});
