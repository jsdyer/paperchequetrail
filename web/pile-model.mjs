// Each side is one Receiver General department/product, never all rows sharing a name.
const featuredMonth = '2026-07';

export function ledgerKey(key) {
  return ['period', 'measure', 'window', 'limit', 'order', 'minimum', 'query', 'first', 'second'].includes(key)
    || key.startsWith('tray');
}

export function pileRoute({hash, search}) {
  const params = new URLSearchParams(hash.slice(1));
  if (hash && !params.has('piles')) return null;
  if ([...new URLSearchParams(search).keys()].some(ledgerKey)) return null;
  const month = params.get('piles');
  return {
    pair: params.get('pair') || 'paper',
    month: month && month !== 'july' ? month : featuredMonth,
    answer: params.get('view') === 'answer'
  };
}

export function roundLink({month, pair, answer}) {
  const params = new URLSearchParams({piles: month === featuredMonth ? 'july' : month});
  if (pair !== 'paper') params.set('pair', pair);
  params.set('view', answer ? 'answer' : 'play');
  return '#' + params;
}

export function rounds({pairs, series, names}) {
  const games = [];
  for (const [pair, [, first, second]] of Object.entries(pairs)) {
    for (const month of Object.keys(series[first]).sort().reverse()) {
      const sides = [first, second].map(code => {
        const row = series[code][month];
        if (!row) return null;
        const [count, cents, sourceRow] = row;
        if (count <= 0 || cents <= 0) return null;
        return {code, name: names[code], count, cents, sourceRow};
      });
      const [a, b] = sides;
      if (!a || !b || a.cents === b.cents) continue;
      const winner = a.cents > b.cents ? a : b;
      const gap = Math.abs(a.cents - b.cents);
      const href = '?' + new URLSearchParams({period: month, first, second, measure:'amount'}) + '#compare';
      games.push({month, pair, sides, winner, gap, href});
    }
  }
  return games;
}

// Visit another pair and month each time, walking through the whole edition.
export function nextRound(games, current) {
  const pairs = [...new Set(games.map(g => g.pair))];
  const i = pairs.indexOf(current.pair);
  const options = games.filter(g => g.pair === pairs[(i + 1) % pairs.length]);
  // Stagger each pair by a month. Return to the first pair one month later
  // in the sequence, so a four-round cycle does not skip 3 out of 4 months.
  const index = games.filter(g => g.pair === current.pair).indexOf(current);
  const next = i + 1 < pairs.length ? index + 1 : index - pairs.length + 2;
  return options[((next % options.length) + options.length) % options.length];
}

export function yearResults(games, game) {
  const year = game.month.slice(0, 4);
  const months = games.filter(g => g.pair === game.pair && g.month.startsWith(year)).reverse();
  const wins = game.sides.map(s => months.filter(g => g.winner.code === s.code).length);
  return {year, months, wins};
}
