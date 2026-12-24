export const monthNames='Apr May Jun Jul Aug Sep Oct Nov Dec Jan Feb Mar'.split(' ');
export const statuses=['Returned','Cancelled','Reproduced','Duplicated'];
export function summarize(rows, product, unit) {
  const selected=rows.filter(r=>product==='all'||r[1]===product);
  function total(group) {
    return group.length ? statuses.map((_,i)=>group.reduce((sum,row)=>sum+row[4+i*2+unit],0)) : null;
  }
  const monthly=monthNames.map((_,i)=>total(selected.filter(r=>r[0]===i+1)));
  const peak=Math.max(0,...monthly.flat().filter(v=>v!=null));
  return {selected,monthly,peak,totals:total(selected)};
}
export function evidence(rows) {
  const heading=['FiscalMonth','Product','Department','CSVRow',...statuses.flatMap(s=>[s+'Volume',s+'Cents'])];
  return [heading,...rows].map(r=>r.join(',')).join('\r\n');
}
