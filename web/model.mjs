export const labels = {count:'Cheques issued', amount:'Cheque value', share:'Share of payment count', valueShare:'Share of payment value'};
export function metric(row, key) {
  if (!row) return null;
  const [, , , total, totalCents, , , , , , , count, cents] = row;
  if (key === 'count') return count;
  if (key === 'amount') return cents / 100;
  if (key === 'share') return total ? 100 * count / total : null;
  if (key === 'valueShare') return totalCents ? 100 * cents / totalCents : null;
  throw new Error('Unknown measure');
}
export function format(value, key) {
  if (value === null) return 'Unavailable';
  if (key === 'amount') return new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(value);
  if (key === 'share' || key === 'valueShare') return value.toFixed(2) + '%';
  return value.toLocaleString('en-CA');
}
export function monthsUntil(months, period, window) {
  const available = months.filter(month => month <= period);
  return window === 'all' ? available : available.slice(-Number(window));
}
export function csvCell(value) {
  return '"' + String(value ?? '').replaceAll('"','""') + '"';
}

// Rank the published department/product rows. Compare shares before rounding.
// Cross-multiplication keeps close ratios and exact ties stable even for large CAD totals.
export function ranked(rows, programs, measure, order='high', query='', minimum=0) {
  const needle=query.trim().toLowerCase();
  const selected=Object.entries(rows).flatMap(([id,row])=>{
    const value=metric(row,measure);
    if (value===null || row[3]<minimum || !(programs[id]+' '+id).toLowerCase().includes(needle)) return [];
    const money=measure==='amount'||measure==='valueShare';
    const fraction=measure==='share'||measure==='valueShare';
    return [{id,row,value,n:BigInt(row[money?12:11]),d:BigInt(fraction?row[money?4:3]:1)}];
  });
  const diff=(a,b)=>a.n*b.d-b.n*a.d;
  selected.sort((a,b)=>{
    const delta=diff(a,b);
    return delta===0n ? a.id.localeCompare(b.id) : (delta>0n?1:-1)*(order==='low'?1:-1);
  });
  selected.forEach((item,i)=>{item.rank=i&&diff(item,selected[i-1])===0n?selected[i-1].rank:i+1;});
  return selected;
}
