'use strict';
const $=id=>document.getElementById(id);
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
const states=['作業中','完了','中断','再開待ち','承認待ち','未確認'];
const kinds=['実績','試験','予定','未確認'];
const badge=(txt,cls)=>el('span',txt,'badge '+(cls||''));
const sc=s=>s==='完了'?'done':s==='中断'||s==='再開待ち'||s==='承認待ち'?'attention':'';
const kc=k=>k==='実績'?'actual':k==='試験'?'test':k==='予定'?'plan':'';
const date=v=>{if(!v)return '未確認';const d=new Date(v);return isNaN(d)?'未確認':new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'medium',timeStyle:'short'}).format(d)+' JST'};
function open(title, txt, state, kind, time, source){
 const d=$('detailBody');d.replaceChildren(el('h3',title),badge(state,sc(state)),' ',badge(kind,kc(kind)),el('p',txt),el('p','最後の確認：'+date(time),'soft'));
 if(source)d.append(el('p','確認元：'+source,'soft'));
 if(!$('detail').open)$('detail').showModal();
}
let model=null;
function itemButton(title,sub,handler,cls){
 const b=el('button',null,cls);b.type='button';b.append(el('b',title),el('small',sub));b.addEventListener('click',handler);return b;
}
function timeline(){
 if(!model)return;
 const chosen=model.events.filter(x=>(!$('status').value||x.state===$('status').value)&&(!$('kind').value||x.kind===$('kind').value)).sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
 $('timeline').replaceChildren(...chosen.map(x=>{const li=el('li');const b=itemButton(x.title,[date(x.at),x.actor,x.state,x.kind].join(' · '),()=>open(x.title,x.detail,x.state,x.kind,x.at,x.source),'node event');li.append(b);return li;}));
 if(!chosen.length)$('timeline').append(el('li','条件に合う記録はありません。','soft'));
}
function link(label,href){
 try{let u=new URL(href);if(u.protocol!=='https:')return null;const a=el('a',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}
}
const num=(x,suffix)=>Number.isFinite(x)?new Intl.NumberFormat('ja-JP').format(x)+suffix:'未確認';
function render(d){
 model=d;
 $('content').hidden=false;
 $('fresh').replaceChildren(badge(d.mode,d.mode==='実績'?'actual':'test'),badge('記録更新 '+date(d.updatedAt)));
 $('loadStatus').textContent=d.mode==='実績'?'実際の記録を端末内で表示中':'架空データです。実際の稼働・売上ではありません。';
 const people=new Map(d.roles.map(x=>[x.name,x]));
 function person(x){
  const candidate=d.events.filter(y=>y.actor===x.name&&y.kind==='実績'&&y.at).sort((a,b)=>b.at.localeCompare(a.at))[0];
  return itemButton(x.icon+' '+x.name,(candidate?.state||x.state||'未確認')+' · '+(x.role||''),()=>open(x.name,(x.role||'')+'。'+(candidate?.title||x.detail||'現在の作業は未確認。'),candidate?.state||x.state||'未確認',candidate?.kind||x.kind||'未確認',candidate?.at||x.at,candidate?.source||x.source),'node');
 }
 $('team').replaceChildren(...d.roles.map(person));
 $('flows').replaceChildren(...d.flows.map(f=>{
  const r=el('div',null,'flow');const a=people.get(f.from),b=people.get(f.to);if(!a||!b)return r;
  const pick=(p)=>itemButton(p.name,'',()=>open(p.name,p.role+'。'+(p.detail||''),p.state||'未確認',p.kind||'未確認',p.at,p.source));
  r.append(pick(a),el('strong','→','connector'),pick(b),el('span',f.label,'caption'));return r;
 }));
 timeline();
 const m=d.revenue||{}, tile=(label,value,description)=>{const box=el('div',null,'metric');box.append(el('span',label),el('b',value),el('small',description));return box;};
 $('metrics').replaceChildren(tile('確定売上',num(m.sales,'円'),'確認済みの売上。推計とは別'),tile('利益',num(m.profit,'円'),'確定収益と関連費用が揃った時のみ'),tile('販売件数',num(m.orders,'件'),m.window||'期間未確認'),tile('追加費用',num(m.extraCost,'円'),m.costScope||'費用範囲未確認'));
 const chart=el('div',null,'chart'), first=Number.isFinite(m.orders)&&m.orders>0?Math.min(m.orders,1):0;
 const row=(label,value,max)=>{const div=el('div'), bar=el('div',null,'bar'), ink=el('span');ink.style.width=Math.round(100*value/max)+'%';bar.setAttribute('aria-hidden','true');bar.append(ink);div.append(el('b',label),bar);chart.append(div);};
 if(d.goal?.start&&d.goal?.end){
  const start=Date.parse(d.goal.start),end=Date.parse(d.goal.end);const elapsed=Math.floor((Date.parse(d.updatedAt)-start)/86400000);
  if(end>start&&Number.isFinite(elapsed)){const days=Math.round((end-start)/86400000);row('30日計画：'+Math.max(0,Math.min(days,elapsed))+' / '+days+'日',Math.max(0,Math.min(days,elapsed)),days);}
 }
 if(Number.isFinite(m.orders)&&m.goalComparable===true)row('初回販売の目安：'+first+' / 1件',first,1);
 else chart.append(el('p','対象期間の販売件数は未確認。','soft'));
 chart.append(el('p','初収益：'+(Number.isFinite(m.sales)?m.sales>0?'確認済み':'未達（記録範囲内）':'未確認')+'｜仕組み：'+(d.goal?.system||'未確認'),'soft'));
 const summary=el('p','確認元：'+(m.source||'未確認')+'｜'+date(m.at)+'｜推計ロイヤリティ '+num(m.estimate,'円')+'｜KENP '+num(m.kenp,'ページ'),'soft');
 $('goal').replaceChildren(chart,summary,el('p','推計ロイヤリティ、クリック、表示数を確定売上・利益として扱いません。数字は記録した時点の値です。','notice'));
 $('product').replaceChildren(...d.products.map(x=>{const box=el('div',null,'note');box.append(el('b',x.title),' ',badge(x.stage,'plan'),el('p',x.detail));const a=link('公開先',x.url);if(a)box.append(a);return box;}));
 $('research').replaceChildren(...d.research.map(x=>{const box=el('article',null,'note'), detail=el('details');detail.append(el('summary','かんたん解説'),el('p',x.plain));box.append(el('h3',x.title),badge(x.stage,'test'),el('p',x.use),el('small',x.limit),detail);const a=link('一次資料を読む',x.url);if(a)box.append(a);return box;}));
}
function validate(x){
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const strings=(v,keys)=>obj(v)&&keys.every(k=>typeof v[k]==='string');
 if(!obj(x)||x.schema!==1||!['実績','架空デモ'].includes(x.mode)||!Number.isFinite(Date.parse(x.updatedAt)))return false;
 const shape={roles:['name','icon','role'],flows:['from','to','label'],events:['title','actor','detail','state','kind'],products:['title','stage','detail'],research:['title','stage','use','plain','limit']};
 if(!Object.entries(shape).every(([k,v])=>Array.isArray(x[k])&&x[k].length<=1000&&x[k].every(y=>strings(y,v))))return false;
 return x.events.every(y=>states.includes(y.state)&&kinds.includes(y.kind)&&(!y.at||typeof y.at==='string'&&Number.isFinite(Date.parse(y.at))))&&obj(x.goal)&&obj(x.revenue);
}
$('status').addEventListener('change',timeline);$('kind').addEventListener('change',timeline);
$('closeDetail').addEventListener('click',()=>$('detail').close());
function clearView(){model=null;$('snapshotText').value='';$('content').hidden=true;$('snapshot').value='';$('fresh').replaceChildren();$('loadStatus').textContent='データ未選択';if($('detail').open)$('detail').close();for(const id of ['team','flows','timeline','metrics','goal','product','research'])$(id).replaceChildren();}
$('clear').addEventListener('click',clearView);
function importSnapshot(text){
 if(text.length>2097152)throw Error();
 const data=JSON.parse(text.replace(/^﻿/,'').trim());
 if(!validate(data))throw Error();
 render(data);
}
function importError(){ $('loadStatus').textContent='記録を読み込めません。GitHubから保存した最新版か、記録の内容全体を使ってください。'; }
$('snapshot').addEventListener('change',async ev=>{
 const entry=ev.target.files[0];
 if(!entry)return;
 try{if(entry.size>2097152)throw Error();importSnapshot(await entry.text());$('snapshotText').value='';}
 catch{importError();}
 finally{ev.target.value='';}
});
$('loadText').addEventListener('click',()=>{
 try{importSnapshot($('snapshotText').value);$('snapshotText').value='';}
 catch{importError();}
});
$('demo').addEventListener('click',()=>render({schema:1,mode:'架空デモ',updatedAt:'2026-12-07T12:00:00+09:00',roles:[{name:'企画係（架空）',icon:'🌱',role:'試験の計画'},{name:'確認係（架空）',icon:'🔎',role:'結果の照合'}],flows:[{from:'企画係（架空）',to:'確認係（架空）',label:'架空の確認依頼'}],events:[{title:'リンクの点検を引き継いだ',detail:'これは表示確認のための架空ケースです。',actor:'企画係（架空）',at:'2026-12-07T11:00:00+09:00',source:'架空サンプル',state:'再開待ち',kind:'試験'}],revenue:{orders:2,estimate:123,sales:null,profit:null,extraCost:0,goalComparable:true,source:'架空レポート',window:'架空の期間'},goal:{start:'2026-12-06T00:00:00+09:00',end:'2027-01-05T00:00:00+09:00',system:'架空の計画'},products:[],research:[]}));

