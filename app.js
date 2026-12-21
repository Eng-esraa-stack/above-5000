/* city,cat,own,year,area,fee,exec,name */
const S={c:'الكل',t:'الكل'};
const $=id=>document.getElementById(id),F=n=>Math.round(n).toLocaleString('en-US');
const uniq=i=>[...new Set(D.map(r=>r[i]))];
const cities=uniq(0).sort((a,b)=>D.filter(r=>r[0]==b).length-D.filter(r=>r[0]==a).length);
const cats=uniq(1).sort();
function chips(el,list,key){$(el).innerHTML=['الكل',...list].map(v=>`<button class="chip${S[key]==v?' on':''}" data-k="${key}" data-v="${v}">${key=='t'&&TC[v]?`<i class="dt" style="background:${TC[v]}"></i>`:''}${v}</button>`).join('')}
function agg(rows,i,val){const m={};rows.forEach(r=>{m[r[i]]=(m[r[i]]||0)+val(r)});return Object.entries(m).sort((a,b)=>b[1]-a[1])}
function bars(el,e,fmt,cls,click){const mx=Math.max(1,...e.map(x=>x[1]));$(el).innerHTML=e.length?e.map(([k,v])=>`<div class="r ${cls||''}${click?' cl':''}" ${click?`data-k="c" data-v="${k}"`:''}><span title="${k}">${k}</span><div class="tr"><i style="width:${v/mx*100}%"></i></div><b>${fmt(v)}</b></div>`).join(''):'<p class="sub">لا بيانات</p>'}
function render(){
 fillSel();chips('ft',cats,'t');
 const bt=D.filter(r=>S.t=='الكل'||r[1]==S.t),R=bt.filter(r=>S.c=='الكل'||r[0]==S.c);
 const area=R.reduce((s,r)=>s+r[4],0),fees=R.filter(r=>r[5]!=null),fs=fees.reduce((s,r)=>s+r[5],0);
 const gov=R.filter(r=>r[2]=='حكومي').length,done=R.filter(r=>r[6]=='مكتمل').length;
 $('k').innerHTML=[['عدد المشروعات',F(R.length),''],['إجمالي المساحة',(area/1e6).toFixed(2),'مليون م²'],['متوسط المساحة',F(R.length?area/R.length:0),'م²'],['رسوم التراخيص',(fs/1e6).toFixed(1),'مليون جنيه'],['مشروعات حكومية',F(gov),R.length?Math.round(gov/R.length*100)+'٪ من الإجمالي'.replace('٪','%'):''],['مكتملة التنفيذ',F(done),R.length?Math.round(done/R.length*100)+'%':'']].map(k=>`<div class="kc"><small>${k[0]}</small><strong>${k[1]}</strong> <em>${k[2]}</em></div>`).join('');
 const ec=S.c=='الكل'?bt:R;
 stack('bc',bt,()=>1);
 stack('ba',bt,r=>r[4]/1000);
 pie('bt',agg(D.filter(r=>S.c=='الكل'||r[0]==S.c),1,()=>1));bars('bo',agg(R,2,()=>1),F,'o');
 const ord=['مكتمل','متقدم (٧٥٪+)','جارٍ (أقل من ٧٥٪)','متوقف / مفسوخ','أرض فضاء','غير محدد'];
 pie('be',agg(R,6,()=>1).sort((a,b)=>ord.indexOf(a[0])-ord.indexOf(b[0])));
 const yb={};R.forEach(r=>{const b=Math.floor(r[3]/5)*5;yb[b]=(yb[b]||0)+1});
 const ys=Object.keys(yb).map(Number).sort((a,b)=>a-b),my=Math.max(1,...Object.values(yb));
 $('by').innerHTML=ys.map(y=>`<div><b style="font-size:11px">${yb[y]}</b><i style="height:${yb[y]/my*100*.8}%"></i><span>${y}</span></div>`).join('');
 bars('bf',agg(fees,0,r=>r[5]).map(([k,v])=>[k,v/1000]),F);
 $('nf').textContent=fees.length;
 $('tb').innerHTML=[...R].sort((a,b)=>b[4]-a[4]).slice(0,10).map((r,i)=>`<tr><td>${i+1}</td><td>${r[7]}</td><td>${r[0]}</td><td><span class="bd" style="background:${TC[r[1]]}">${r[1]}</span></td><td>${F(r[4])}</td><td>${r[3]}</td></tr>`).join('');
}
const PC=['var(--s1)','var(--s2)','var(--s3)','var(--s4)','var(--s5)','var(--s6)'];
const TC={'فندقي':'var(--th)','سياحي':'var(--tt)','سكني':'var(--ts)'};
const CM={bt:TC,be:{'مكتمل':'var(--s1)','متقدم (٧٥٪+)':'var(--s2)','جارٍ (أقل من ٧٥٪)':'var(--s3)','متوقف / مفسوخ':'var(--s4)','أرض فضاء':'var(--s5)','غير محدد':'var(--s6)'}};
function stack(el,rows,val){const m={};rows.forEach(r=>{const o=m[r[0]]=m[r[0]]||{t:0};o[r[1]]=(o[r[1]]||0)+val(r);o.t+=val(r)});const e=Object.entries(m).sort((a,b)=>b[1].t-a[1].t),mx=Math.max(1,...e.map(x=>x[1].t));$(el).innerHTML=e.map(([k,o])=>`<div class="r cl" data-k="c" data-v="${k}"><span title="${k}">${k}</span><div class="tr" style="display:flex">${Object.keys(TC).filter(c=>o[c]).map(c=>`<i style="width:${o[c]/mx*100}%;background:${TC[c]};border-radius:0"></i>`).join('')}</div><b>${F(o.t)}</b></div>`).join('')}
function fillSel(){const s=$('sc');if(!s.options.length)s.innerHTML=['الكل',...cities].map(v=>`<option>${v}</option>`).join('');s.value=S.c}
function pie(el,e){const t=e.reduce((s,x)=>s+x[1],0);if(!t){$(el).innerHTML='<p class="sub">لا بيانات</p>';return}let a=-Math.PI/2;const p=e.map(([k,v],i)=>{const f=v/t,c=(CM[el]||{})[k]||PC[i%6];if(f>=.9999)return `<circle cx="80" cy="80" r="76" style="fill:${c}"/>`;const b=a+f*2*Math.PI,x1=80+76*Math.cos(a),y1=80+76*Math.sin(a),x2=80+76*Math.cos(b),y2=80+76*Math.sin(b);a=b;return `<path d="M80 80L${x1} ${y1}A76 76 0 ${f>.5?1:0} 1 ${x2} ${y2}Z" style="fill:${c}" stroke="var(--card)" stroke-width="2"><title>${k}: ${v}</title></path>`}).join('');$(el).innerHTML=`<div class="pw"><svg viewBox="0 0 160 160" width="160" height="160">${p}</svg><div class="lg">${e.map(([k,v],i)=>`<div><i style="background:${(CM[el]||{})[k]||PC[i%6]}"></i>${k} <b>${F(v)}</b> (${Math.round(v/t*100)}%)</div>`).join('')}</div></div>`}
function setTheme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem('th',t)}catch(e){}$('tg').textContent=t=='dark'?'☀️ نهاري':'🌙 ليلي'}
let st=null;try{st=localStorage.getItem('th')}catch(e){}
setTheme(st||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));
document.addEventListener('click',e=>{if(e.target.id=='tg')setTheme(document.documentElement.dataset.theme=='dark'?'light':'dark')});
document.addEventListener('change',e=>{if(e.target.id=='sc'){S.c=e.target.value;render()}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-k]');if(!t)return;const k=t.dataset.k,v=t.dataset.v;S[k]=S[k]==v?'الكل':v;render()});
render();
