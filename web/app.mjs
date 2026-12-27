import {labels, metric, format, monthsUntil, csvCell, ranked} from './model.mjs?v=rank1';
const get = id => document.getElementById(id);
const controls = ['first','second','period','measure','window','order','limit','minimum','query'];
const historic = new Map();
let index, revision = 0, csv = '';
const periodLabel = value => new Intl.DateTimeFormat('en-CA',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value+'-01T12:00:00Z'));
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
async function load(name) {
  const response = await fetch('./data/'+name+'.json');
  if (!response.ok) throw new Error('Missing data');
  return response.json();
}
function option(id, value, label) { get(id).add(new Option(label,value)); }
function svg(tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  if (text !== undefined) node.textContent = text;
  return node;
}
// Lay out the chart in CSS pixels on small screens so the axis labels stay readable.
let reflowChart;
const chartWidth=()=>Math.max(260,Math.min(760,get('chart').clientWidth));
window.addEventListener('resize',()=>reflowChart?.());
function trend(months, entries, measure, selected=months.length-1) {
  const width=chartWidth();
  const plot = svg('svg',{viewBox:'0 0 '+width+' 205',role:'img','aria-label':labels[measure]+' by month. Values and source rows appear in the following table.'});
  const values = entries.flatMap(([,rows]) => months.map(m => metric(rows[m],measure))).filter(v => v !== null);
  const ceiling = Math.max(1,...values), left=63, right=width-13, top=12, bottom=171;
  const x = i => left+(right-left)*i/Math.max(1,months.length-1);
  const y = v => bottom-(bottom-top)*v/ceiling;
  for (const v of [0,ceiling/2,ceiling]) {
    const suffix = measure.includes('hare') ? '%' : '';
    const tick = (measure === 'amount' ? '$' : '')+Intl.NumberFormat('en-CA',{notation:'compact',maximumFractionDigits:1}).format(v)+suffix;
    plot.append(svg('line',{x1:left,y1:y(v),x2:right,y2:y(v),stroke:'#dce1d5'}),svg('text',{x:left-6,y:y(v)+4,'text-anchor':'end',fill:'#46574e','font-size':13},tick));
  }
  entries.forEach(([,rows],seriesIndex) => {
    const colour = seriesIndex ? '#9d452c' : '#246454';
    let path='', connected=false;
    months.forEach((month,i) => {
      const v=metric(rows[month],measure);
      if (v===null) { connected=false; return; }
      path+=(connected?'L':'M')+x(i)+' '+y(v)+' ';
      connected=true;
      const point=svg('circle',{cx:x(i),cy:y(v),r:Math.min(2.1,(right-left)/months.length*.5),fill:colour});
      point.append(svg('title',{},month+' · '+format(v,measure)));
      plot.append(point);
    });
    plot.append(svg('path',{d:path,fill:'none',stroke:colour,'stroke-width':2.25,'stroke-dasharray':seriesIndex?'6 3':'none'}));
  });
  const slider=get('inspect');
  slider.max=months.length-1;
  slider.disabled=months.length===1;
  slider.value=selected;
  reflowChart=()=>{
    if (width!==chartWidth()) trend(months,entries,measure,slider.valueAsNumber);
  };
  const mark=svg('line',{y1:top,y2:bottom,stroke:'#254844','stroke-width':1.6,'stroke-dasharray':'2 3','pointer-events':'none'});
  plot.append(mark);
  function inspect() {
    const i=slider.valueAsNumber, month=months[i];
    mark.setAttribute('x1',x(i));
    mark.setAttribute('x2',x(i));
    get('inspect-month').textContent=periodLabel(month);
    const values=entries.map(([id,rows])=>{
      const line=element('div',index.programs[id]+' · '+id.split('-')[0]);
      line.append(element('strong',format(metric(rows[month],measure),measure)));
      return line;
    });
    get('inspect-values').replaceChildren(...values);
    slider.setAttribute('aria-valuetext',[periodLabel(month),...entries.map(([id,rows])=>
      index.programs[id]+' '+format(metric(rows[month],measure),measure))].join(', '));
  }
  slider.oninput=inspect;
  plot.onclick=event=>{
    // Convert a tap from CSS pixels into chart units, including any SVG letterboxing.
    const position=new DOMPoint(event.clientX,event.clientY).matrixTransform(plot.getScreenCTM().inverse());
    slider.value=Math.round((position.x-left)/(right-left)*(months.length-1));
    inspect();
  };
  inspect();
  plot.append(svg('text',{x:left,y:198,fill:'#46574e','font-size':14},months[0]));
  if (months.length>1) plot.append(svg('text',{x:right,y:198,'text-anchor':'end',fill:'#46574e','font-size':14},months.at(-1)));
  get('chart').replaceChildren(plot);
}
function sourceLink(row) {
  const link=element('a','CSV row '+row[0]);
  link.href=index.source+'#row='+row[0]; return link;
}
function card(id, rows, period, measure) {
  const row=rows[period], card=element('article',undefined,'card');
  const [dept,code]=id.split('-');
  card.append(element('h3',index.programs[id]),element('p','Dept '+dept+' · Product '+code,'code'),element('p',format(metric(row,measure),measure),'big'),element('p',labels[measure]+' · '+periodLabel(period)));
  if (!row) {card.append(element('p','No record for this department and product this month.'));return card;}
  const prior=String(Number(period.slice(0,4))-1)+period.slice(4), priorValue=metric(rows[prior],measure);
  card.append(element('p',format(row[11],'count')+' cheques out of '+format(row[3],'count')+' total payments.'),
              element('p',periodLabel(prior)+' · '+format(priorValue,measure)), sourceLink(row));
  return card;
}
let rankCSV = '';
const monthly = new Map();
function download(text, name) {
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
  const a=element('a'); a.href=url; a.download=name; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function showFirst(item,period,measure) {
  // Keep the space for the slip while typing, even for an empty ranking.
  get('slip').hidden=false;
  const {id,value}=item || {};
  get('slip-date').dateTime=period;
  get('slip-date').textContent=periodLabel(period);
  get('slip-name').textContent=item?index.programs[id]:'No matching rows';
  get('slip-unit').textContent=labels[measure]+(measure==='amount'?' (CAD)':'');
  get('slip-value').textContent=item?format(value,measure):'—';
  get('slip-code').textContent=id || '';
  get('slip-open').hidden=!item;
  get('slip-open').onclick=item?()=>chooseProgram('first',id):null;
}
function drawRanking(rows,period,measure) {
  const order=get('order').value, limit=get('limit').value;
  const matches=ranked(rows,index.programs,measure,order,get('query').value,Number(get('minimum').value));
  const shown=limit==='all'?matches:matches.slice(0,Number(limit));
  showFirst(shown[0],period,measure);
  const money=measure==='amount'||measure==='valueShare';
  const share=measure==='share'||measure==='valueShare';
  const ceiling=share?100:Math.max(0,...shown.map(x=>x.value));
  const heading=labels[measure]+' · '+periodLabel(period);
  get('compare-period').textContent=heading;
  get('rank-summary').textContent=shown.length
    ? heading+' · '+shown.length+' of '+matches.length+' matching rows · '+(order==='high'?'highest':'lowest')+' first'
    : 'No matching rows for '+periodLabel(period)+'. Try another month, clear the search or lower the minimum.';
  get('rank-note').textContent=share
    ? 'Each percentage uses '+(money?'the dollar value':'the number')+' of all payments in that row. Bars run to 100%. Small programs can rank highly with very few cheques. Use the minimum payment count to narrow the list.'
    : 'Bars start at zero and scale to the largest displayed '+(money?'cheque value in Canadian dollars.':'cheque count.')+' Choose a program to chart its history, or use “Compare” to put it beside your first selection.';
  const lines=[['Rank','Month','Department','Product','Program','Cheques','Cheque cents CAD','All payments','All cents CAD',labels[measure],'Source row']];
  const items=shown.map(({id,row,value,rank})=>{
    const name=index.programs[id];
    lines.push([rank,period,...id.split('-'),name,row[11],row[12],row[3],row[4],value,row[0]]);
    const li=element('li'), info=element('div'), result=element('div',undefined,'result');
    const select=element('button',name,'program');
    select.type='button';
    select.onclick=()=>chooseProgram('first',id);
    info.append(select,element('small',id+' · '),sourceLink(row));
    const countText=format(row[11],'count')+' of '+format(row[3],'count')+' payments';
    const amountText=format(row[12]/100,'amount')+' of '+format(row[4]/100,'amount');
    result.append(element('strong',format(value,measure)),element('small',money?amountText:countText));
    const bar=element('span',undefined,'track'), fill=element('span');
    fill.style.width=(ceiling?100*value/ceiling:0)+'%';
    bar.setAttribute('aria-hidden','true');bar.append(fill);result.append(bar);
    const current=id===get('first').value;
    const compare=element('button',current?'View chart':'Compare','against');
    compare.type='button';
    compare.setAttribute('aria-label',current?'View chart for '+name:'Compare '+name+' ('+id+') with '+index.programs[get('first').value]);
    compare.onclick=()=>chooseProgram(current?'first':'second',id);
    li.append(element('span',String(rank),'position'),info,result,compare);
    return li;
  });
  get('leaders').replaceChildren(...items);
  rankCSV=lines.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
  get('rank-download').disabled=!shown.length;
}
async function chooseProgram(slot,id) {
  if (slot==='second' && id===get('first').value) {
    // Keep the selected row visible without plotting a duplicate line.
    get('second').value='';
  } else {
    if (slot==='first' && id===get('second').value) get('second').value=get('first').value;
    get(slot).value=id;
  }
  try {
    await render();
    get('compare').focus();
    get('compare').scrollIntoView();
  } catch { reportError(); }
}

async function render(preserveLink=false) {
  const ticket=++revision;
  const [first,second,period,measure,window]=controls.map(id=>get(id).value);
  get('compare-month').value=period;
  get('compare-measure').value=measure;
  get('earlier').disabled=period===index.start;
  get('later').disabled=get('latest').disabled=period===index.through;
  get('clear-filters').disabled=!get('query').value && get('minimum').value==='0';
  const ids=[...new Set([first,second].filter(Boolean))];
  get('rank-download').disabled=true;
  get('download').disabled=true;
  get('slip-open').disabled=true;
  if (!monthly.has(period)) monthly.set(period,await load('month-'+period));
  const entries=await Promise.all(ids.map(async id=>{
    if (!historic.has(id)) historic.set(id,await load(id));
    return [id,historic.get(id)];
  }));
  if (ticket!==revision) return;
  drawRanking(monthly.get(period),period,measure);
  const months=monthsUntil(index.months,period,window);
  get('status').textContent=index.row_count.toLocaleString('en-CA')+' published rows · '+periodLabel(index.start)+' – '+periodLabel(index.through);
  get('cards').replaceChildren(...entries.map(([id,data])=>card(id,data,period,measure)));
  get('legend').replaceChildren(...ids.map(id=>element('span',index.programs[id]+' · '+id.split('-')[0])));
  const head=element('tr');head.append(element('th','Month'),...ids.map(id=>element('th',index.programs[id]+' · '+id.split('-')[0])));
  get('theads').replaceChildren(head);
  const lines=[['Calendar month','Department','Product code','Program','Fiscal year','Fiscal month','Source CSV row','Total payments','Total cents CAD','Cheque count','Cheque cents CAD',labels[measure]]];
  const records=[...months].reverse().map(month=>{
    const tr=element('tr');tr.append(element('th',month));
    for (const [id,history] of entries) {
      const row=history[month], v=metric(row,measure), td=element('td',format(v,measure));
      if (row) td.append(' · ',sourceLink(row));
      tr.append(td);
      lines.push([month,...id.split('-'),index.programs[id],row?.[1],row?.[2],row?.[0],row?.[3],row?.[4],row?.[11],row?.[12],v]);
    }
    return tr;
  });
  csv=lines.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
  get('rows').replaceChildren(...records);
  get('results').hidden=false;
  trend(months,entries,measure);
  get('slip-open').disabled=false;
  get('download').disabled=false;
  if (preserveLink) return;
  const url=new URL(location.href);
  if (url.hash.startsWith('#piles=')) url.hash='';
  for (const key of controls) {
    if (key==='query' && !get(key).value) url.searchParams.delete(key);
    else url.searchParams.set(key,get(key).value);
  }
  history.replaceState(null,'',url);
}
function reportError(){ get('slip').hidden=true; get('rank-download').disabled=true; get('leaders').replaceChildren(); get('rank-summary').textContent='Ranking unavailable. Reload to retry.'; get('results').hidden=true; get('status').textContent='This edition could not be loaded. Reload to try again or use the federal CSV linked in the guide.'; }
async function start() {
  index=await load('index');
  option('second','','No comparison');
  const programs=Object.entries(index.programs).sort((a,b)=>a[1].localeCompare(b[1])||a[0].localeCompare(b[0]));
  for (const [key,name] of programs) for (const id of ['first','second']) option(id,key,name+' · '+key);
  for (const month of [...index.months].reverse()) option('period',month,periodLabel(month));
  const defaults={first:'014-3020000000',second:'014-3030000000',period:index.through,measure:'count',window:'24',order:'high',limit:'10',minimum:'0'};
  const requested=new URLSearchParams(location.search);
  for (const id of controls) {
    const input=get(id), value=requested.get(id);
    if (id==='query') {
      input.value=(value||'').slice(0,input.maxLength);
      input.addEventListener('input',()=>render().catch(reportError));
      continue;
    }
    input.value=[...input.options].some(o=>o.value===value)?value:defaults[id];
    input.addEventListener('change',()=>render().catch(reportError));
  }
  for (const [control,mirror] of [['period','compare-month'],['measure','compare-measure']]) {
    get(mirror).replaceChildren(...[...get(control).options].map(o=>o.cloneNode(true)));
    get(mirror).onchange=()=>{
      get(control).value=get(mirror).value;
      render().catch(reportError);
    };
  }
  for (const [id,step] of [['earlier',1],['later',-1],['latest',0]]) {
    get(id).onclick=()=>{
      const calendar=get('period');
      calendar.selectedIndex=step?calendar.selectedIndex+step:0;
      render().catch(reportError);
    };
  }
  get('clear-filters').onclick=()=>{
    get('query').value='';
    get('minimum').value='0';
    get('query').focus();
    render().catch(reportError);
  };
  get('edition').textContent='Retrieved '+index.retrieved+' · '+index.program_count+' department and product combinations. The CSV row numbers refer to this source edition.';
  get('csvsource').href=index.source; get('guide').href=index.definitions;
  await render(true);
  if (location.hash==='#compare') get('compare').scrollIntoView();
}
get('download').addEventListener('click',()=>download(csv,'paper-cheques-'+get('period').value+'.csv'));
get('rank-download').addEventListener('click',()=>download(rankCSV,'cheque-ranking-'+get('period').value+'-'+get('measure').value+'.csv'));
start().catch(reportError);
