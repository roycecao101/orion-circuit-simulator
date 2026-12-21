import { names, units, symbols, pins, example } from './studio-components.js';
import { solve } from './studio-solver.js';
import { parseConfiguration } from './studio-config.js';
const $=id=>document.getElementById(id),board=$('board');
let c,sel,tool='',first='',result,error,drag,zoom=1,cx=0,cy=0,historyBack=[],future=[];
const part=id=>c.parts.find(a=>a.id===id),snap=x=>Math.round(x/10)*10;
function point(k){let a=part(k.slice(0,-1)),d=pins(a).length===1?0:k.endsWith('a')?-50:50;return [a.x+d*[1,0,-1,0][a.r/90],a.y+d*[0,1,0,-1][a.r/90]]}
function fmt(x,u){if(!Number.isFinite(x))return '—';if(Math.abs(x)<1e-12)x=0;let scale=Math.abs(x)>=1000?1000:Math.abs(x)>=1||!x?1:Math.abs(x)>=.001?.001:.000001;return +((x/scale).toPrecision(5))+' '+({'1000':'k','1':'','0.001':'m','0.000001':'µ'}[scale])+u}
function hint(t){$('hint').textContent=t}
function mode(t=''){tool=t;first='';for(let b of document.querySelectorAll('[data-tool]'))b.classList.toggle('active',b.dataset.tool===t);hint(t==='wire'?'Pick two terminal dots. Reuse a dot to branch.':t==='probe'?'Select the red terminal, then the black terminal.':t?'Tap the grid to place '+names[t].toLowerCase()+'.':'Drag parts or the grid. Click two dots to wire. Esc cancels.');draw()}
function snapshot(){historyBack.push(JSON.stringify(c));if(historyBack.length>75)historyBack.shift();future=[]}
function restore(next){c=next;sel='';tool=first='';fit();refresh();mode()}
function fit(){let x=c.parts.map(a=>a.x),y=c.parts.map(a=>a.y);cx=x.length?(Math.min(...x)+Math.max(...x))/2:0;cy=y.length?(Math.min(...y)+Math.max(...y))/2:0;zoom=1;draw()}
function draw(){
 let width=board.clientWidth||600,height=board.clientHeight||500;
 let size=Math.max(630,...c.parts.map(a=>Math.abs(a.x-cx)*2+260)),high=Math.max(520,...c.parts.map(a=>Math.abs(a.y-cy)*2+230));
 if(!drag?.pan&&zoom===1&&!drag){board.base=Math.max(size/width,high/height)}
 let s=(board.base||1)/zoom;board.setAttribute('viewBox',[cx-width*s/2,cy-height*s/2,width*s,height*s].join(' '));
 let html='',used=new Set;
 c.wires.forEach(([a,b],i)=>{let [x,y]=point(a),[u,v]=point(b),bend=part(a.slice(0,-1)).r%180===90||a.startsWith('G')?[x,v]:[u,y];
 if(a.startsWith('J')&&b.startsWith('R'))bend=[u,y];if(a.startsWith('R')&&b.startsWith('R')&&x!==u&&y!==v&&part(a.slice(0,-1)).r===0)bend=[u,y];
 let d='M'+x+' '+y+'L'+bend.join(' ')+'L'+u+' '+v;
 html+='<path d="'+d+'" stroke="'+(sel==='w'+i?'#ffbc65':'var(--cyan)')+'" stroke-width="2.6" fill="none"/><path data-id="w'+i+'" d="'+d+'" fill="none" stroke="transparent" stroke-width="15" cursor="pointer"/>'});
 for(let a of c.parts){let on=a.id===sel,col=on?'#facc15':'var(--text)',vertical=a.r%180!==0;
 html+='<g data-id="'+a.id+'" transform="translate('+a.x+' '+a.y+')"><g transform="rotate('+a.r+')"><rect x="-42" y="-20" width="84" height="40" rx="9" fill="'+(on?'#ffbd6112':'transparent')+'" stroke="'+(on?'#e7aa59':'none')+'" stroke-dasharray="5 4"/><path d="'+(a.t==='S'&&a.v?'M-50 0H50':symbols[a.t])+'" fill="none" stroke="'+col+'" stroke-width="2.8" stroke-linejoin="round"/></g>';
 if(!'GJ'.includes(a.t)){let tx=vertical?36:0,ty=vertical?-6:-48;html+='<text x="'+tx+'" y="'+ty+'" fill="'+col+'" text-anchor="'+(vertical?'start':'middle')+'">'+a.id+'</text><text x="'+tx+'" y="'+(ty+21)+'" fill="var(--muted)" text-anchor="'+(vertical?'start':'middle')+'">'+(a.t==='S'?a.v?'Closed':'Open':fmt(a.v,units[a.t]))+'</text>'}
 html+='</g>'}
 for(let a of c.parts)for(let k of pins(a)){let [x,y]=point(k),v=result?.voltage(k);html+='<circle data-pin="'+k+'" cx="'+x+'" cy="'+y+'" r="6" stroke="var(--cyan)" stroke-width="2" fill="'+(first===k?'#facc15':'var(--bg)')+'"/>';
 if(result&&Number.isFinite(v)&&!used.has(v)&&a.t!=='G'&&c.parts.length<=7){used.add(v);html+='<text x="'+(x+(a.r%180===0&&k.endsWith('b')?48:-14))+'" y="'+(y-13)+'" text-anchor="end" fill="var(--cyan)">'+fmt(v,'V')+'</text>'}}
 board.innerHTML=html
}
function metric(l,v){return '<div class="metric">'+l+'<b>'+v+'</b></div>'}
function refresh(){
 result=null;error='';try{result=solve(c)}catch(e){error=e.message}
 $('status').textContent=result?'● DC solved':c.parts.length?'○ Check circuit':'○ Empty schematic';$('status').style.color=result?'var(--cyan)':'#ffbe68';
 let a=part(sel),r=result?.results[sel],d='<h2>Inspector</h2>';
 if(a){d+='<h3>'+a.id+' · '+names[a.t]+'</h3>';
 if(units[a.t])d+='<label>'+({R:'Resistance',V:'Voltage',I:'Current'}[a.t])+' ('+units[a.t]+')<input type="number" step="any" id="val" value="'+a.v+'"></label><button id="apply">Apply value</button>';
 if(a.t==='S')d+='<button id="toggle">'+(a.v?'Open':'Close')+' switch</button>';
 if(r)d+=metric('Voltage',fmt(r.v,'V'))+metric('Current',fmt(r.i,'A'))+metric(r.p<0?'Delivered':'Absorbed',fmt(Math.abs(r.p),'W'));
 }else d+=sel?'<h3>Wire</h3><small>'+c.wires[+sel.slice(1)].join(' — ')+'</small>':'<small>Select a part to edit its value or inspect readings.</small>';
 $('details').innerHTML=d;
 if($('apply')){$('apply').onclick=()=>{let v=$('val').valueAsNumber;if(!Number.isFinite(v)||Math.abs(v)>1e9||a.t==='R'&&v<1e-6)return hint('Use a finite value up to 1 billion. Minimum resistance is 1 µΩ.');if(v!==a.v){snapshot();a.v=v;refresh();hint('Value updated.')}};$('val').onkeydown=e=>{if(e.key==='Enter')$('apply').click()}}
 if($('toggle'))$('toggle').onclick=()=>{snapshot();a.v=1-a.v;refresh()};
 $('totals').innerHTML='<h2>DC analysis</h2>'+(result?metric('Power supplied',fmt(Object.values(result.results).reduce((s,r)=>s+(r.p===null?0:Math.max(0,-r.p)),0),'W'))+Object.entries(result.results).map(([id,r])=>metric(id+' current',fmt(r.i,'A'))).join('')+metric('KCL residual',fmt(result.kclResidual,'A'))+metric('Power balance',fmt(result.powerBalance,'W'))+'<small>Signed currents follow the first terminal to the second. Negative source current indicates delivery for positive voltage.</small>':'<small>'+error+'</small>');
 $('undo').disabled=!historyBack.length;$('redo').disabled=!future.length;$('rotate').disabled=!a||'GJ'.includes(a.t);$('remove').disabled=!sel;draw()
}
for(let t in names){let b=document.createElement('button');b.dataset.tool=t;b.innerHTML='<svg viewBox="-55 -40 110 80"><path d="'+symbols[t]+'" stroke="currentColor" stroke-width="5" fill="none"/></svg>'+names[t];b.onclick=()=>mode(tool===t?'':t);$('parts').append(b)}
for(let t of ['wire','probe']){$(t).dataset.tool=t;$(t).onclick=()=>mode(tool===t?'':t)}
function pos(e){let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());return [p.x,p.y]}
board.onpointerdown=e=>{
 let [x,y]=pos(e),k=e.target.dataset.pin,id=e.target.closest('[data-id]')?.dataset.id;
 if(names[tool]){if(c.parts.length>=100)return hint('Limit of 100 parts reached.');snapshot();let n=1;while(part(tool+n))n++;sel=tool+n;c.parts.push({id:sel,t:tool,x:snap(x),y:snap(y),r:0,v:({V:12,I:.001,R:1000,S:1})[tool]??0});mode();refresh();return}
 if(k){if(!first){first=k;hint('Selected '+k+'. Choose the second terminal.');draw();return}
 if(tool==='probe'){let v=result?.voltage(first)-result?.voltage(k);hint(first+' − '+k+' = '+fmt(v,'V'));first='';draw();return}
 if(k!==first&&!c.wires.some(w=>w.includes(first)&&w.includes(k))){snapshot();c.wires.push([first,k])}
 first='';refresh();hint('Select two more terminals to wire.');return}
 if(first||tool){mode();return}
 sel=id||'';refresh();let a=part(sel);
 if(a||!id){board.setPointerCapture(e.pointerId);drag={a,pan:!id,x,y,cx,cy,px:e.clientX,py:e.clientY,ax:a?.x,ay:a?.y}}
};
board.onpointermove=e=>{if(!drag)return;let d=drag;if(d.pan){cx=d.cx-(e.clientX-d.px)*board.base/zoom;cy=d.cy-(e.clientY-d.py)*board.base/zoom}
 else{let [x,y]=pos(e);x=snap(d.ax+x-d.x);y=snap(d.ay+y-d.y);if(!d.changed&&(x!==d.ax||y!==d.ay)){snapshot();d.changed=true}d.a.x=x;d.a.y=y}draw()};
board.onpointerup=board.onpointercancel=()=>{drag=null;refresh()};
$('examples').onchange=e=>{snapshot();restore(example(e.target.selectedIndex));e.target.selectedIndex=0};
$('blank').onclick=()=>{snapshot();restore(example(0))};
$('undo').onclick=()=>{if(!historyBack.length)return;future.push(JSON.stringify(c));restore(JSON.parse(historyBack.pop()))};
$('redo').onclick=()=>{if(!future.length)return;historyBack.push(JSON.stringify(c));restore(JSON.parse(future.pop()))};
$('rotate').onclick=()=>{let a=part(sel);if(!a||'GJ'.includes(a.t))return;snapshot();a.r=(a.r+90)%360;refresh()};
$('remove').onclick=()=>{if(!sel)return;snapshot();if(part(sel)){let ks=pins(part(sel));c.parts=c.parts.filter(a=>a.id!==sel);c.wires=c.wires.filter(w=>!w.some(k=>ks.includes(k)))}else c.wires.splice(+sel.slice(1),1);sel='';first='';refresh()};
$('solve').onclick=()=>{if($('apply'))$('apply').click();refresh();hint(result?'DC solution updated. Use Probe to measure between terminals.':error)};
$('plus').onclick=()=>{zoom=Math.min(5,zoom*1.25);draw()};$('minus').onclick=()=>{zoom=Math.max(.25,zoom/1.25);draw()};$('fit').onclick=fit;
function download(name,data){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}

$('save').onclick=()=>download('orion-studio.json',JSON.stringify({studio:1,...c},null,2));
$('load').onclick=()=>$('file').click();
$('file').onchange=async e=>{try{let f=e.target.files[0];if(!f)return;if(f.size>200000)throw 1;let {studio,parts,wires}=JSON.parse(await f.text());if(studio!==1||!Array.isArray(parts)||!Array.isArray(wires)||parts.length>100||wires.length>500)throw 1;
 parseConfiguration({studio,parts,wires});snapshot();restore({parts,wires})
 }catch{hint('Invalid Studio JSON. Current circuit kept.')}finally{e.target.value=''}};
window.onkeydown=e=>{if(e.target.matches('input,select'))return;if(e.key==='Escape')mode();if(e.key==='Delete'||e.key==='Backspace')$('remove').click();if(e.key==='r')$('rotate').click();if((e.metaKey||e.ctrlKey)&&e.key==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}};
window.onresize=fit;restore(example(1));sel='R1';refresh();

$('store').onclick=()=>{try{localStorage.setItem('orion-studio-v1',JSON.stringify({studio:1,...c}));hint('Circuit saved in this browser.')}catch{hint('Browser storage unavailable. Export JSON to keep this circuit.')}};
$('recall').onclick=()=>{try{const raw=localStorage.getItem('orion-studio-v1');if(!raw)return hint('No Circuit Studio save in this browser.');const next=parseConfiguration(JSON.parse(raw));snapshot();restore(next);hint('Saved circuit loaded.')}catch{hint('Unable to load Studio save. Current circuit kept.')}};
