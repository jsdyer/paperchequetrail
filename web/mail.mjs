import {monthNames,statuses,summarize,evidence} from './mail-model.mjs';
const $=id=>document.getElementById('mail-'+id);
const node=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const params=new URL(location.href).searchParams;
const cash=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const format=(v,unit)=>v==null?'No row':unit?cash.format(v/100):v.toLocaleString('en-CA');
const pick=$('product'), year=$('year'), scope=$('scope'), unit=$('unit');
let rows,index,group,ticket=0,selectedMonth=Number(params.get('trayMonth'))-1;
function draw(focus=false) {
  const u=Number(unit.value);
  const {selected,monthly,peak,totals}=summarize(rows,pick.value,u);
  if(!(monthly[selectedMonth])) selectedMonth=monthly.findIndex(row=>row?.[0]===Math.max(...monthly.map(r=>r?.[0]??-1)));
  const fmt=v=>format(v,u);
  $('totals').replaceChildren(...statuses.map((name,i)=>{
    const tag=node('div','','postmark type'+i);
    tag.append(node('span',name),node('strong',fmt(totals[i])));
    return tag;
  }));
  $('months').replaceChildren();
  monthly.forEach((month,i)=>{
    const button=node('button'), bars=node('span','','letters');
    button.type='button';
    button.disabled=!month;
    const desc=month?statuses.map((s,k)=>s+' '+fmt(month[k])).join(', '):'No row';
    button.setAttribute('aria-label',monthNames[i]+' · '+desc);
    button.title=desc;
    button.setAttribute('aria-pressed',i===selectedMonth);
    if(month) month.forEach((v,k)=>{
      const bar=node('span','','type'+k);
      bar.style.height=(100*v/(peak||1))+'%';
      bars.append(bar);
    });
    else bars.textContent='—';
    button.append(bars,node('span',monthNames[i]));
    button.onclick=()=>{selectedMonth=i;draw(true);};
    $('months').append(button);
    if(focus && i===selectedMonth) button.focus({preventScroll:true});
  });
  const y=year.value.split('-')[Number(selectedMonth>8)];
  const at=selected.filter(r=>r[0]===selectedMonth+1);
  $('month').textContent=monthNames[selectedMonth]+' '+y+' · fiscal month '+(selectedMonth+1)+' · '+at.length+' records';
  $('reading').textContent=statuses.map((s,i)=>s+' '+fmt(monthly[selectedMonth][i])).join(' · ');
  $('rows').replaceChildren(...at.map(r=>{
    const row=node('tr');
    row.append(...[r[3],r[2],r[1],...statuses.map((_,i)=>fmt(r[4+i*2+u]))].map(value=>node('td',value)));
    return row;
  }));
  const months=monthly.filter(Boolean).length;
  $('period').textContent=scope.selectedOptions[0].textContent+' · '+year.value+' · '+months+' of 12 months with records · '+selected.length.toLocaleString('en-CA')+' source rows · '+unit.selectedOptions[0].textContent;
  $('scale').textContent='Tap a month to inspect it. Each bar runs from zero to '+fmt(peak)+' on the same scale. A dash means no matching record.';
  $('save').onclick=()=>{
    const a=node('a');
    a.download=group+'-'+pick.value+'.csv';
    a.href=URL.createObjectURL(new Blob([evidence(selected)],{type:'text/csv'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  };
  if(location.hash==='#mail' || focus) saveView();
}
function saveView(){
  const url=new URL(location.href);
  for(const [name,v] of Object.entries({trayYear:year.value,trayScope:scope.value,trayProduct:pick.value,trayUnit:unit.value,trayMonth:selectedMonth+1}))url.searchParams.set(name,v);
  url.hash='mail';
  history.replaceState(null,'',url);
}
async function load(key) {
  const r=await fetch('./postissue/'+key+'.json');
  if(!r.ok) throw new Error();
  return r.json();
}
async function update(initial=false) {
  const t=++ticket;
  $('output').hidden=true; $('period').textContent='Opening the mail tray…';
  const wanted=initial?params.get('trayProduct'):pick.value;
  pick.disabled=unit.disabled=true;
  try {
    const key=scope.value+'-'+year.value;
    const records=await load(key);
    if(t!==ticket)return;
    group=key; rows=records;
    const products=[...new Set(rows.map(r=>r[1]))];
    const name=code=>index.products[code]||'Product';
    products.sort((a,b)=>name(a).localeCompare(name(b))||a.localeCompare(b));
    pick.replaceChildren(new Option('All products','all'),...products.map(code=>new Option(name(code)+' · '+code,code)));
    pick.value=products.includes(wanted)?wanted:'all';
    $('unavailable').hidden=!wanted||wanted==='all'||pick.value===wanted;
    pick.disabled=unit.disabled=false;
    for(const b of $('presets').querySelectorAll('button'))b.disabled=b.value!=='all' && !products.includes(b.value);
    $('output').hidden=false;
    draw();
    if(!initial) saveView();
  } catch {if(t===ticket) $('period').textContent='Could not open this edition. Try another year or use the CSV below.';}
}
function fillYears(wanted) {
  const list=Object.keys(index.coverage).filter(g=>g.startsWith(scope.value+'-')).sort().reverse();
  const years=list.map(g=>g.slice(scope.value.length+1));
  year.replaceChildren(...years.map((y,i)=>new Option(y+(index.coverage[list[i]].length===12?'':' · partial'),y)));
  year.value=years.includes(wanted)?wanted:years[list.findIndex(k=>index.coverage[k].length===12)]||years[0];
}
try {
  index=await load('index');
  $('stamp').textContent='Post-issue file retrieved '+index.retrieved+' · '+index.row_count.toLocaleString('en-CA')+' rows';
  scope.value=params.get('trayScope')==='foreign'?'foreign':'domestic';
  unit.value=params.get('trayUnit')==='1'?'1':'0';
  fillYears(params.get('trayYear'));
  year.onchange=()=>update();
  scope.onchange=()=>{fillYears(year.value);update();};
  unit.onchange=pick.onchange=()=>{$('unavailable').hidden=true;draw();saveView();};
  for(const b of $('presets').querySelectorAll('button'))b.onclick=()=>{pick.value=b.value;pick.onchange();};
  $('filters').hidden=false;
  await update(true);
  if(location.hash==='#mail')document.getElementById('mail').scrollIntoView();
} catch {$('period').textContent='Post-issue records unavailable. Open the federal CSV below.';}
