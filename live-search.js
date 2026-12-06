(()=>{'use strict';
const input=document.getElementById('search'),panel=document.getElementById('liveResults'),modal=document.getElementById('modal'),detail=document.getElementById('detail');
if(!input||!panel||!modal||!detail)return;
let timer=0,seq=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=v=>String(v||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const img=x=>x?.image?.original||x?.image?.medium||'';
function message(s){panel.innerHTML='<div class="live-empty">'+esc(s)+'</div>';panel.classList.add('open')}
function close(){modal.classList.remove('open');panel.classList.remove('open')}
document.getElementById('close')?.addEventListener('click',close);
modal.addEventListener('click',e=>{if(e.target===modal)close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
function row(item){
 const b=document.createElement('button');b.type='button';b.className='live-result';b.style.cssText='width:100%;text-align:left;color:inherit;background:transparent;border:0;font:inherit';
 b.innerHTML=(item.poster?'<img loading="lazy" src="'+esc(item.poster)+'" alt="">':'<div style="width:48px;height:68px;flex:none;background:#30232d;border-radius:6px"></div>')+'<span><b>'+esc(item.title)+'</b><small>'+esc(item.kind)+' · '+esc(item.year||'год не указан')+(item.rating?' · ★ '+item.rating:'')+'</small></span>';
 b.addEventListener('click',()=>item.open());panel.appendChild(b);
}
async function wikiSearch(q){
 const u='https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbsearchentities',search:q,language:'ru',uselang:'ru',type:'item',limit:'8',format:'json',origin:'*'});
 const d=await fetch(u).then(r=>{if(!r.ok)throw Error();return r.json()});
 return (d.search||[]).filter(x=>x.id).map(x=>({id:x.id,title:x.label||q,year:'',poster:'',kind:'Кино и телевидение · Wikidata',open:()=>openWiki(x.id,x.label||q)}));
}
async function tvSearch(q){
 const d=await fetch('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(q)).then(r=>{if(!r.ok)throw Error();return r.json()});
 return Promise.all(d.slice(0,8).map(async x=>{
  const s=x.show,aka=await fetch('https://api.tvmaze.com/shows/'+s.id+'/akas').then(r=>r.ok?r.json():[]).catch(()=>[]);
  const ru=aka.find(a=>a.country?.code==='RU'||a.country?.name==='Russia');
  return {id:s.id,title:ru?.name||s.name,year:(s.premiered||'').slice(0,4),poster:img(s),rating:s.rating?.average,kind:'Сериал · TVmaze',open:()=>openTV(s.id)};
 }));
}
async function openTV(id){
 detail.innerHTML='<div class="detail-wide"><p>Загружаем карточку сериала…</p></div>';modal.classList.add('open');
 const [r,ep]=await Promise.all([fetch('https://api.tvmaze.com/shows/'+id+'?embed[]=cast&embed[]=crew'),fetch('https://api.tvmaze.com/shows/'+id+'/episodes')]);
 if(!r.ok)throw Error('Карточка сериала недоступна');
 const s=await r.json(),e=s._embedded||{},cast=(e.cast||[]).slice(0,24).map(v=>v.person?.name).filter(Boolean),crew=(e.crew||[]).filter(v=>/director/i.test(v.type||'')).map(v=>v.person?.name).filter(Boolean);
 const seasons={};(ep.ok?await ep.json():[]).forEach(v=>(seasons[v.season||1]??=[]).push(v));
 const seasonHtml=Object.entries(seasons).map(([n,arr])=>'<details class="season"><summary>Сезон '+esc(n)+' · '+arr.length+' серий</summary>'+arr.map(v=>'<div class="episode">Серия '+esc(v.number||'—')+': '+esc(v.name||'Без названия')+(v.airdate?' · '+esc(v.airdate):'')+'</div>').join('')+'</details>').join('');
 const aka=await fetch('https://api.tvmaze.com/shows/'+id+'/akas').then(x=>x.ok?x.json():[]).catch(()=>[]),ru=aka.find(a=>a.country?.code==='RU'||a.country?.name==='Russia');
 detail.innerHTML='<div class="detail-wide"><div class="detail-top">'+(img(s)?'<img src="'+esc(img(s))+'" alt="">':'')+'<div><div class="eyebrow">СЕРИАЛ · '+esc((s.premiered||'').slice(0,4))+'</div><h2>'+esc(ru?.name||s.name)+'</h2><div class="meta">'+(s.rating?.average?'★ '+s.rating.average+' · ':'')+esc((s.genres||[]).join(' / '))+'</div><p>'+esc(clean(s.summary)||'Описание не опубликовано.')+'</p><p class="note">Источник: TVmaze · рейтинг по оценкам пользователей TVmaze</p></div></div>'+people('В ролях',cast)+people('Режиссёры',crew)+'<div class="detail-section"><h3>Сезоны и серии</h3><div class="season-list">'+(seasonHtml||'Сведения о сериях отсутствуют')+'</div></div></div>';
}
function people(title,arr){return arr?.length?'<div class="detail-section"><h3>'+title+'</h3><p>'+arr.map(esc).join(' · ')+'</p></div>':''}
async function openWiki(id,fallback){
 detail.innerHTML='<div class="detail-wide"><p>Загружаем сведения из открытой базы…</p></div>';modal.classList.add('open');
 const u='https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbgetentities',ids:id,props:'labels|descriptions|claims',languages:'ru|en',format:'json',origin:'*'});
 const d=await fetch(u).then(r=>{if(!r.ok)throw Error();return r.json()}),e=d.entities?.[id];if(!e)throw Error('Не удалось получить сведения');
 const c=e.claims||{},claim=p=>c[p]?.[0]?.mainsnak?.datavalue?.value;
 const ids=['P57','P161','P136'].flatMap(p=>(c[p]||[]).map(v=>v.mainsnak?.datavalue?.value?.id).filter(Boolean));
 let labels={};if(ids.length){const q=await fetch('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbgetentities',ids:[...new Set(ids)].join('|'),props:'labels',languages:'ru|en',format:'json',origin:'*'})).then(r=>r.json()).catch(()=>({}));labels=q.entities||{}}
 const names=p=>(c[p]||[]).map(v=>{const id=v.mainsnak?.datavalue?.value?.id,ent=labels[id];return ent?.labels?.ru?.value||ent?.labels?.en?.value}).filter(Boolean);
 const title=e.labels?.ru?.value||e.labels?.en?.value||fallback,desc=e.descriptions?.ru?.value||e.descriptions?.en?.value||'Описание не добавлено в открытую базу.';
 const file=claim('P18'),poster=file?'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(file)+'?width=600':'';
 const date=claim('P577')?.time||'',year=date.slice(1,5),rating='';
 detail.innerHTML='<div class="detail-wide"><div class="detail-top">'+(poster?'<img src="'+esc(poster)+'" alt="">':'')+'<div><div class="eyebrow">КИНО · '+esc(year)+'</div><h2>'+esc(title)+'</h2><p>'+esc(desc)+'</p><p class="note">Источник: Wikidata. Оценка не опубликована в карточке источника.</p><p class="note"><a href="https://www.wikidata.org/wiki/'+esc(id)+'" target="_blank" rel="noopener">Открыть источник ↗</a></p></div></div>'+people('Режиссёр',names('P57'))+people('В ролях',names('P161'))+people('Жанры',names('P136'))+'</div>';
}
async function search(q,n){
 message('Ищем по русским названиям в открытых каталогах…');
 const results=await Promise.allSettled([wikiSearch(q),tvSearch(q)]);
 if(n!==seq)return;
 const items=results.flatMap(x=>x.status==='fulfilled'?x.value:[]);
 const unique=[...new Map(items.map(x=>[x.kind+':'+x.id,x])).values()];
 panel.innerHTML='';
 if(!unique.length){message('Ничего не найдено. Попробуй другое написание или оригинальное название.');return}
 for(const kind of ['Сериал · TVmaze','Кино и телевидение · Wikidata']){
  const group=unique.filter(x=>x.kind===kind);if(!group.length)continue;
  const h=document.createElement('div');h.className='live-heading';h.textContent=kind==='Сериал · TVmaze'?'Сериалы':'Фильмы и другие записи';panel.appendChild(h);group.forEach(row);
 }
 panel.classList.add('open');
}
input.addEventListener('input',()=>{clearTimeout(timer);const q=input.value.trim();if(q.length<2){panel.classList.remove('open');return}const n=++seq;timer=setTimeout(()=>search(q,n).catch(()=>message('Поиск временно недоступен. Попробуй ещё раз.')),450)});
document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))panel.classList.remove('open')});
})();