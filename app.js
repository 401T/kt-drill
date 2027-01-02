function startApp(B,ENV){
const app=document.getElementById('app'), bar=document.getElementById('bar');
B.qs.forEach((q,i)=>{if(q.id==null)q.id=i});
const BYID=new Map(B.qs.concat(B.yq||[]).map(q=>[String(q.id),q]));
B.links.forEach(q=>BYID.set(q.id,q));
const SCRIPT=new Map(B.scripts.map(x=>[x.t,x]));
(B.yosou||[]).forEach(e=>e.g.forEach((g,i)=>SCRIPT.set(`y${e.no}-${i+1}`,Object.assign({yo:1},g)))); // the fixed rounds: scene, texts and questions belong together
const CIRC='①②③④⑤⑥⑦⑧⑨';
const TYPES=[['c1','空欄補充'],['c2','空欄の組合せ（2つ）'],['c3','空欄の組合せ（3つ）'],['c32','語句群から選ぶ組合せ'],
 ['cts','語句と記述の組合せ'],['css','記述と記述の組合せ'],['pos4','最も適当なもの'],['neg4','適当でないもの'],['tf2','正誤の組合せ（2つ）'],['tf3','正誤の組合せ（3つ）'],
 ['all3','すべて選ぶ'],['two4','二つ選ぶ'],['abcd','a・b／c・dから選ぶ'],['match','語句と説明の対応'],['pmatch','人物と説明の対応'],['person','人物の判定'],['order','年代整序（カード）'],['calc','計算・資料'],['fig','資料の読み取り']];
const TYPE_NAME=Object.fromEntries(TYPES);
const KEY='kousei-ct-v2';
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let store=ls.get(KEY)||{}; store.wrong=store.wrong||{}; store.hist=store.hist||{}; store.yo=store.yo||{};
// the ranges follow the 53 units of the handout (u:2); results kept for the old 30-page ranges do not fit them
const toUnits=o=>{if(o.u!==2){o.hist={};o.u=2}return o}; toUnits(store);
const save=()=>ls.set(KEY,store);
let cfg={chunks:[0],count:20,types:TYPES.map(t=>t[0]),mode:'all',limit:'none',tab:'unit'};
const c0=ls.get(KEY+'-cfg'); if(c0) {cfg=Object.assign(cfg,c0);if(!c0.v2)cfg.types=[...cfg.types,'fig'];if(c0.u!==2)cfg.chunks=[0]}
cfg.chunks=new Set(cfg.chunks); cfg.types=new Set(cfg.types.filter(t=>TYPE_NAME[t]));
const saveCfg=()=>ls.set(KEY+'-cfg',{chunks:[...cfg.chunks],count:cfg.count,types:[...cfg.types],mode:cfg.mode,limit:cfg.limit,tab:cfg.tab,v2:1,u:2});
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- typesetting helpers ---------- */
const cn=ch=>{const k=CIRC.indexOf(ch);return `<span class="cn">${k+1}</span>`};
const UMARK='ⓐⓑⓒⓓⓔⓕ';
// circled letters: outlines come with the data (drawn from Heisei Mincho)
function umark(l,sub){return `<svg class="um${sub?' sub':''}" viewBox="0 -880 1000 1000" role="img" aria-label="${l}"><path d="${B.umg[l]}"/></svg>`}
function circ(s){return s.replace(/[①-⑨]/g,cn)}
// stem / label text: escape, blanks, answer box, circled numbers, bold latin labels, gothic katakana labels
function fmt(s,no){
  let h=esc(s).replace(/&lt;u&gt;/g,'<u>').replace(/&lt;\/u&gt;/g,'</u>');
  h=h.replace(/⟦(.+?)⟧/g,'<span class="blank">$1</span>');
  h=h.replace(/«»/g,no!=null?`<span class="abox"><span class="n">${no}</span></span>`:'');
  h=h.replace(/下線部([ⓐ-ⓕ])/g,(m,c)=>'下線部'+umark(String.fromCharCode(97+UMARK.indexOf(c)),false));
  h=circ(h);
  h=h.replace(/(<span class="(?:cn|blank)">[^<]*<\/span>[～・](?:<span class="(?:cn|blank)">[^<]*<\/span>))/g,'<span class="nb">$1</span>');
  // standalone latin labels (生徒A, 記述a・b, カードa～c, A国) are set in bold serif, as on the printed paper
  h=h.replace(/(^|[^\x00-\x7f])([a-eA-EXYT])(?=[^\x00-\x7f]|$)/g,'$1<span class="L">$2</span>');
  h=h.replace(/(<\/span>[～・と])([a-eA-E])(?=[^\x00-\x7f]|$)/g,'$1<span class="L">$2</span>');
  h=h.replace(/([^ァ-ヶー]|^)([アイウエ])(?=[～・とのにで])/g,'$1<span class="K">$2</span>').replace(/([～・])([アイウエ])(?![ァ-ヶー])/g,'$1<span class="K">$2</span>');

  h=h.replace(/(誤っているもの|適当でないもの)/g,'<span class="K">$1</span>');
  return matB(h);
}
// names of the materials (図, 表1, メモ, 会話文 …) are set in gothic wherever they are mentioned
function matB(h){return h.replace(/(^|[^一-龯々ァ-ヶー])(会話文|先生の説明|資料|メモ|カード|ノート|記事|図|表)(\d(?:・\d)?)?(?=中|[^一-龯々ァ-ヶー]|$)(?![すしされせわるっりろ])/g,(m,a,w,n)=>`${a}<span class="K">${w}${n||''}</span>`)}
const CJK=/[\u3041-\u30ff\u3400-\u9fff]/;
function wa(h){ // as printed: "が 2023 年", "実質 GDP の" — space only where the neighbour is kana or kanji
  return h.replace(/[A-Za-z0-9][A-Za-z0-9.%\-/]*/g,(m,i,s)=>{
    if(s[i-1]==='&'||s[i+m.length]===';') return m;
    const L=CJK.test(s[i-1]||''), R=CJK.test(s[i+m.length]||'');
    if(!L&&!R) return m;
    return `<span class="wa${L?'':' s'}${R?'':' e'}">${m}</span>`;
  });
}
function body(s){ // passages & statements: blanks only
  return wa(esc(s)).replace(/⟦(.+?)⟧/g,'<span class="blank">$1</span>');
}
function lab(s){ // short option labels like "アとイ", "b → c → d", "aとc" — one pass, so inserted tags are never re-scanned
  return esc(s).replace(/[アイウエ]|[a-e]/g,ch=>/[a-e]/.test(ch)?`<span class="L">${ch}</span>`:`<span class="K">${ch}</span>`);
}
function hashOf(n){let x=n*2654435761>>>0;return x}

const UNITQ=B.qs.filter(q=>!q.x); // x: needs two units at once, or was left out of the handout; still used in the set papers
const countBy={}; UNITQ.forEach(q=>{countBy[q.chunk]=(countBy[q.chunk]||0)+1});
const pageOf=q=>`No.${B.chunks[q.chunk].no} ${esc(B.chunks[q.chunk].t)} p.${q.p}`;
function pool(){
  let p=UNITQ.filter(q=>cfg.chunks.has(q.chunk)&&cfg.types.has(q.type));
  if(cfg.mode==='wrong') p=p.filter(q=>store.wrong[q.id]);
  return p;
}
function sheet(inner,cls=''){return `<div class="sw"><section class="paper ${cls}">${inner}</section></div>`}
let T=null, timer=null;
/* ---------- fields, forms, cumulative record ---------- */
const FIELDS={K:'憲法・人権・司法',S:'政治機構・選挙・地方自治',I:'国際政治',E:'経済のしくみ・金融',F:'財政',W:'国際経済',H:'社会保障・消費者・環境',L:'労働',R:'倫理'};
const FORMS={combo:'組合せ',single:'一つ選ぶ',all:'すべて選ぶ',tf:'正誤の組合せ',calc:'計算',order:'年代整序'};
const FORM_OF={c1:'single',c2:'combo',c3:'combo',c32:'combo',cts:'combo',css:'combo',pos4:'single',neg4:'single',tf2:'tf',tf3:'tf',all3:'all',two4:'combo',abcd:'combo',match:'combo',pmatch:'combo',person:'single',order:'order',calc:'calc'};
const formOf=q=>q.form||FORM_OF[q.type]||'single';
const metaOf=q=>B.meta[q.s];
const fieldOf=q=>metaOf(q).f;
const hasFig=q=>!!(q.fig||q.table);
store.stat=store.stat||{f:{},m:{},fig:[0,0]};
store.sets=store.sets||[]; store.used=store.used||{}; store.setNo=store.setNo||0;
const pct=([a,b])=>b?Math.round(a/b*100):0;
function meterRows(o,name){return Object.entries(o).filter(([k])=>name(k)).map(([k,v])=>`<tr><td>${esc(name(k))}</td><td class="r">${v[0]}/${v[1]}</td><td class="r">${pct(v)}%</td><td class="r"><span class="meter"><i style="width:${pct(v)}%"></i></span></td></tr>`).join('')}
const wrongQs=()=>Object.keys(store.wrong).map(k=>BYID.get(k)).filter(Boolean);
const mmss=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;

/* ---------- cover ---------- */
const partOn=p=>{for(let c=p.a;c<=p.b;c++)if(!cfg.chunks.has(c))return false;return true};
function unitTab(){
  const card=(ch,c)=>{const h=store.hist[c], last=h&&h[h.length-1];
    return `<button class="rg" id="rg${c}" data-c="${c}" aria-pressed="${cfg.chunks.has(c)}"><span class="pp"><span class="no">No.${ch.no}</span><i>p.${ch.from}–${ch.to}・${countBy[c]||0}問</i></span><span class="ut">${esc(ch.t)}</span><span class="sc">${esc(ch.secs.length>4?ch.secs.slice(0,3).join('・')+' ほか':ch.secs.join('・'))}</span>${last?`<span class="hs">前回 ${last.c}/${last.n}問正解（${last.d}）</span>`:''}</button>`};
  const rg=B.parts.map((p,k)=>`<div class="part"><h4>${esc(p.t)}<small>No.${p.a+1}–${p.b+1}</small></h4><button class="chip" data-part="${k}">${partOn(p)?'この部を解除':'この部を選択'}</button></div><div class="ranges">${B.chunks.slice(p.a,p.b+1).map((ch,i)=>card(ch,p.a+i)).join('')}</div>`).join('');
  return `<h3>出題範囲<small>複数選択可</small><span style="flex:1"></span><button class="chip" id="allr">すべて選択</button><button class="chip" id="noner">選択解除</button></h3>
      ${rg}
      <h3>出題形式<small>${TYPES.length}形式</small><span style="flex:1"></span><button class="chip" id="allt">すべて</button><button class="chip" id="nonet">解除</button></h3>
      <div class="chips">${TYPES.map(([k,n])=>`<button class="chip" data-t="${k}" aria-pressed="${cfg.types.has(k)}">${n}</button>`).join('')}</div>
      <h3>出題方法</h3>
      <div class="chips"><button class="chip" data-m="all" aria-pressed="${cfg.mode==='all'}">範囲内からランダム</button><button class="chip" data-m="wrong" aria-pressed="${cfg.mode==='wrong'}">前に間違えた問題のみ</button></div>
      <h3>問題数</h3>
      <div class="chips" style="align-items:center"><input class="num" id="cnt" type="number" inputmode="numeric" min="1" step="1" value="${cfg.count}" aria-label="問題数"><span>問</span>
      ${[12,20,32,50,100].map(n=>`<button class="chip" data-n="${n}">${n}問</button>`).join('')}<button class="chip" data-n="all">範囲内すべて</button></div>
      <p class="hint" id="avail"></p>
      <h3>時間</h3>
      <div class="chips"><button class="chip" data-l="none" aria-pressed="${cfg.limit!=='auto'}">計るだけ</button><button class="chip" data-l="auto" aria-pressed="${cfg.limit==='auto'}">制限あり（<span id="lim"></span>）</button></div>
      <div class="startrow"><button class="btn primary" id="start">試験開始</button></div>`;
}
function yoTab(){
  return `<h3>予想問題<small>全${B.yosou.length}回</small></h3>
      <p class="hint">本番と同じ大問6題・解答番号32・100点・60分。1回ごとに場面・資料・問いを固定してあり，何度解いても同じ内容です。</p>
      <table class="bd yolist">${B.yosou.map(e=>{const r=store.yo[e.no];return `<tr><td>第${e.no}回</td><td class="r">${r?`${r.d}　${mmss(r.sec)}`:''}</td><td class="r">${r?`${r.sc}点${r.n>1?`（最高${r.best}点）`:''}`:'未受験'}</td><td class="r"><button class="chip" data-yo="${e.no}">${r?'もう一度解く':'始める'}</button></td></tr>`}).join('')}</table>`;
}
function setTab(){
  const past=store.sets.slice().reverse().slice(0,12).map(s=>`<tr><td>第${s.no}回</td><td class="r">${s.d}</td><td class="r">${s.sc}点</td><td class="r">${mmss(s.sec)}</td><td class="r"><button class="chip" data-redo="${s.no}">もう一度解く</button></td></tr>`).join('');
  return `<h3>1回分のかたち</h3>
      <table class="bd plan"><tr><td>大問</td><td class="r">6題</td></tr><tr><td>問題数</td><td class="r">32問</td></tr><tr><td>配点</td><td class="r">100点</td></tr><tr><td>試験時間</td><td class="r">60分</td></tr></table>
      <p class="hint">第1・2問は「公共」，第3～5問は国内の政治と経済・国際・社会と労働，第6問は探究学習です。大問ごとに一つの場面があり，問いは話の流れに沿って進みます。場面と問題は毎回変わり，最近出たものは後回しになります。</p>
      <div class="startrow"><button class="btn primary" id="startset">第${store.setNo+1}回を始める</button></div>
      ${past?`<h3>これまでの回</h3><table class="bd">${past}</table>`:''}`;
}
function recTab(){
  const w=wrongQs(), by={}; w.forEach(q=>{const k=q.p+'|'+q.s;(by[k]=by[k]||[]).push(q)});
  const keys=Object.keys(by).sort((a,b)=>parseInt(a)-parseInt(b)||a.localeCompare(b));
  return `<h3>間違えた問題<small>${w.length}問</small><span style="flex:1"></span>${w.length?`<button class="chip" id="redoall">${w.length>32?'この中から32問':'すべて'}解き直す</button>`:''}</h3>
      ${w.length?`<table class="bd">${keys.map(k=>`<tr><td>${pageOf(by[k][0])}　${esc(B.secs[by[k][0].s][1])}</td><td class="r">${by[k].length}問</td><td class="r"><button class="chip" data-rw="${k}">解き直す</button></td></tr>`).join('')}</table>`:`<p class="hint">まだありません。間違えた問題は，ここに${B.W}の順に並びます。</p>`}
      <h3>分野別の正答率</h3>${Object.keys(store.stat.f).length?`<table class="bd">${meterRows(store.stat.f,k=>FIELDS[k])}</table>`:'<p class="hint">採点すると表示されます。</p>'}
      <h3>設問の型別の正答率</h3>${Object.keys(store.stat.m).length?`<table class="bd">${meterRows(store.stat.m,k=>FORMS[k])}${store.stat.fig[1]?meterRows({x:store.stat.fig},()=>'うち図・表・資料を読む問題'):''}</table>`:'<p class="hint">採点すると表示されます。</p>'}
      <h3>記録を別の端末へ移す</h3>
      <p class="hint">「書き出す」を押すと，下の欄に記録が文字で出ます。それをコピーし，移した先の欄に貼り付けて「読み込む」を押します。読み込むと，移した先の記録は置き換わります。</p>
      <textarea class="io" id="io" rows="4" aria-label="記録の文字列" spellcheck="false"></textarea>
      <div class="chips"><button class="chip" id="exp">書き出す</button><button class="chip" id="cpy">コピー</button><button class="chip" id="imp">読み込む</button></div>`;
}
function renderCover(){
  T=null; clearInterval(timer);
  const cur=ls.get(KEY+'-cur'), tab=cfg.tab||'unit';
  bar.innerHTML=`<span class="ttl">確認テスト</span><span class="sp"></span><span class="stat">問題総数 ${B.qs.length.toLocaleString()}問・${TYPES.length}形式</span>`;
  const left=cur?cur.ans.filter(a=>a==null).length:0;
  app.innerHTML=`<div class="wrap single"><div class="sheets">${sheet(`<div class="body">
    <h1 class="subj">公共<span class="c">，</span>政治<span class="c">・</span>経済</h1>
    ${cur?`<div class="notice resume"><p>${cur.kind==='yo'?`予想問題 第${cur.no}回`:cur.kind==='set'?`セット演習 第${cur.no}回`:'単元テスト'}が途中です（残り${left}問）。</p><div class="startrow"><button class="btn primary" id="resume">続きから解く</button><button class="btn" id="drop">やめて消す</button></div></div>`:''}
    <div class="tabs" role="tablist">${[['unit','単元テスト'],['yo','予想問題'],['set','セット演習'],['rec','記録']].map(([k,n])=>`<button role="tab" data-tab="${k}" aria-selected="${tab===k}">${n}</button>`).join('')}</div>
    <div class="ctl">${tab==='yo'?yoTab():tab==='set'?setTab():tab==='rec'?recTab():unitTab()}<div class="err" id="err" role="status"></div></div>
    <div class="notice"><h2>注意事項</h2><ol>
      <li>解答は，問題中の選択肢を押すか，解答用紙の該当する番号の楕円を塗りつぶすこと。同じ箇所をもう一度押すと消える。</li>
      <li>解答番号は，問題中の <span class="abox" style="margin:0">1</span> などで示してある。</li>
      <li>解いている途中の答えは，1問ごとにこの端末へ保存される。閉じている間，時間は進まない。</li>
      <li>「採点する」を押すと，正誤・解説・${B.W}のページが表示される。</li></ol></div>
    </div><div class="ft">— 表紙 —</div>`,'first')}</div></div>`;
  const on=(s,f)=>{const e=$(s);if(e)e.onclick=f}, all=(s,f)=>app.querySelectorAll(s).forEach(b=>b.onclick=()=>f(b));
  all('[data-tab]',b=>{cfg.tab=b.dataset.tab;saveCfg();const y=scrollY;renderCover();scrollTo(0,y)});
  on('#resume',()=>resume(cur)); on('#drop',()=>{ls.del(KEY+'-cur');renderCover()});
  if(tab==='unit'){
    const upd=()=>{const n=pool().length,m=Math.min(cfg.count,n);$('#avail').textContent=`選択中の条件で出題できる問題：${n.toLocaleString()}問`;$('#start').disabled=!n;$('#lim').textContent=`${limitFor(m)/60}分`;saveCfg()};
    const re=()=>{saveCfg();const y=scrollY;renderCover();scrollTo(0,y)};
    all('.rg',b=>{const c=+b.dataset.c;cfg.chunks.has(c)?cfg.chunks.delete(c):cfg.chunks.add(c);b.setAttribute('aria-pressed',cfg.chunks.has(c));app.querySelectorAll('[data-part]').forEach(x=>x.textContent=partOn(B.parts[x.dataset.part])?'この部を解除':'この部を選択');upd()});
    all('[data-part]',b=>{const p=B.parts[b.dataset.part],on=partOn(p);for(let c=p.a;c<=p.b;c++)on?cfg.chunks.delete(c):cfg.chunks.add(c);re()});
    on('#allr',()=>{B.chunks.forEach((_,c)=>cfg.chunks.add(c));re()});
    on('#noner',()=>{cfg.chunks.clear();re()});
    on('#allt',()=>{TYPES.forEach(t=>cfg.types.add(t[0]));re()});
    on('#nonet',()=>{cfg.types.clear();re()});
    all('[data-t]',b=>{const t=b.dataset.t;cfg.types.has(t)?cfg.types.delete(t):cfg.types.add(t);b.setAttribute('aria-pressed',cfg.types.has(t));upd()});
    all('[data-m]',b=>{cfg.mode=b.dataset.m;app.querySelectorAll('[data-m]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.m===cfg.mode));upd()});
    all('[data-l]',b=>{cfg.limit=b.dataset.l;app.querySelectorAll('[data-l]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.l===cfg.limit));upd()});
    all('[data-n]',b=>{const v=b.dataset.n==='all'?pool().length:+b.dataset.n;$('#cnt').value=v;cfg.count=v;upd()});
    $('#cnt').oninput=e=>{cfg.count=Math.max(1,parseInt(e.target.value)||1);upd()};
    on('#start',()=>{
      if(!cfg.chunks.size){$('#err').textContent='出題範囲を一つ以上選んでください。';return}
      const p=pool(); if(!p.length){$('#err').textContent='条件に合う問題がありません。出題範囲か出題形式を選び直してください。';return}
      startTest(p,Math.min(cfg.count,p.length));
    });
    upd();
  }
  on('#startset',()=>startSet());
  all('[data-yo]',b=>startYo(+b.dataset.yo));
  all('[data-redo]',b=>redoSet(+b.dataset.redo));
  on('#redoall',()=>startTest(null,0,shuffle(wrongQs()).slice(0,32)));
  all('[data-rw]',b=>{const [p,s]=b.dataset.rw.split('|').map(Number);startTest(null,0,shuffle(wrongQs().filter(q=>q.p===p&&q.s===s)).slice(0,32))});
  on('#exp',()=>{$('#io').value=JSON.stringify({kt:2,store});$('#io').select();$('#err').textContent='記録を書き出しました。コピーしてください。'});
  on('#cpy',async()=>{const t=$('#io');if(!t.value)t.value=JSON.stringify({kt:2,store});try{await navigator.clipboard.writeText(t.value);$('#err').textContent='コピーしました。'}catch(e){t.select();$('#err').textContent='自動でコピーできませんでした。選択された文字を手でコピーしてください。'}});
  on('#imp',()=>{let o=null;try{o=JSON.parse($('#io').value)}catch(e){}
    if(!o||o.kt!==2||!o.store||!o.store.wrong){$('#err').textContent='記録として読み取れませんでした。書き出した文字を全部貼り付けてください。';return}
    store=toUnits(o.store);save();renderCover();$('#err').textContent='記録を読み込みました。'});
  window.scrollTo(0,0);
}
const limitFor=n=>Math.max(5,Math.round(n*60/32))*60;
/* ---------- building a test ---------- */
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function pickBalanced(p,n){
  // spread over sections and over question types
  const by={}; p.forEach(q=>{const k=q.s+'|'+q.type;(by[k]=by[k]||[]).push(q)});
  const keys=shuffle(Object.keys(by)); keys.forEach(k=>shuffle(by[k]));
  const out=[]; let i=0;
  while(out.length<n){let added=false;for(const k of keys){if(by[k].length>i){out.push(by[k][i]);added=true;if(out.length>=n)break}}if(!added)break;i++}
  return out;
}
const LEAD_TYPES=new Set(['pos4','neg4','tf2','tf3','all3','two4','abcd','match']);
function castAB(q,xy){
  // printed papers use students A and B in the 公共 part and X and Y in the 政治・経済 part
  const m=xy===true?{A:'X',B:'Y',X:'X',Y:'Y'}:{X:'A',Y:'B'};
  const c=Object.assign({},q);
  if(q.yo){c.stem=q.solo;return c}
  delete c._um;
  if(c.stem) c.stem=c.stem.replace(/生徒([ABXY])/g,(s,x)=>'生徒'+(m[x]||x));
  if(c.spk) c.spk=c.spk.map(x=>m[x]||x);
  if(c.sp) c.sp=c.sp.map(x=>m[x]||x);
  return c;
}
function chunkInto(list,first){
  const out=[]; let cur=null;
  list.forEach(q=>{const cap=(first&&out.length===0)?4:6; if(!cur||cur.length>=cap){cur=[];out.push(cur)} cur.push(q)});
  // a 大問 needs at least two questions and at most six (one underline mark each)
  if(out.length>1&&out[out.length-1].length<2){
    const last=out[out.length-1], prev=out[out.length-2];
    if(prev.length>2) last.unshift(prev.pop()); else {out.pop(); prev.push(...last)}
  }
  return out;
}
function startTest(p,n,fixed){
  const pick=(fixed||pickBalanced(p,n)).map(q=>castAB(q)).sort((a,b)=>a.chunk-b.chunk||a.p-b.p||a.s-b.s);
  // questions that can hang off underlined phrases of a lead text, and questions that carry their own scene
  let led=pick.filter(q=>LEAD_TYPES.has(q.type)), own=pick.filter(q=>!LEAD_TYPES.has(q.type));
  if(led.length<2){own=pick;led=[]}
  const groups=[...chunkInto(led,true).map(qs=>({qs,lead:true})),...chunkInto(own,false).map(qs=>({qs,lead:false}))];
  groups.sort((a,b)=>a.qs[0].chunk-b.qs[0].chunk||a.qs[0].p-b.qs[0].p);
  groups.forEach(g=>{if(g.lead&&g.qs.length<2)g.lead=false});
  begin({kind:'unit',limit:cfg.limit==='auto'?limitFor(pick.length):0,groups});
}
// t: {kind,no,limit,sec,groups:[{qs,lead,th,k}],pts,ans}
function begin(t){
  t.groups.forEach(g=>{if(g.sc) setScript(g); else if(g.th!=null) setLead(g); else buildLead(g)});
  t.groups.forEach(g=>g.qs=g.qs.flatMap(q=>q.type==='link'?linkPair(q):[q]));
  t.qs=[].concat(...t.groups.map(g=>g.qs));
  t.qs.forEach((q,i)=>{if(q.type==='pick')Object.defineProperty(q,'ans',{get:()=>t.ans[i]==null?-1:t.ans[i]});
    if(q.type==='link')Object.defineProperty(q,'ans',{get:()=>t.ans[i-1]==null?-1:q.by[t.ans[i-1]]})});

  t.pts=t.pts||t.qs.filter(q=>q.type!=='pick').map(()=>3);
  if(t.pts.length<t.qs.length){const p=t.pts.slice();t.pts=t.qs.map(q=>q.type==='pick'?0:p.shift())}
  t.ans=t.ans||new Array(t.qs.length).fill(null);
  t.sec=t.sec||0; t.done=false; T=t; keep(); renderTest(false);
}
function pack(t){return {kind:t.kind,no:t.no,limit:t.limit,sec:t.sec,pts:t.pts,ans:t.ans,g:t.groups.map(g=>({q:g.qs.filter(q=>q.type!=='pick').map(q=>q.id),l:g.lead?1:0,th:g.th,k:g.k,sc:g.sc}))}}
function unpack(c){
  const groups=c.g.map(g=>({qs:g.q.map(i=>BYID.get(String(i))),lead:!!g.l,th:g.th,k:g.k,sc:g.sc}));
  if(groups.some(g=>g.qs.some(q=>!q)||g.sc&&!SCRIPT.has(g.sc))) return null;
  groups.forEach((g,gi)=>g.qs=g.qs.map(q=>castAB(q,!!g.sc&&gi>1)));
  return {kind:c.kind,no:c.no,limit:c.limit,sec:c.sec,pts:c.pts,ans:c.ans&&c.ans.slice(),groups};
}
function keep(){if(T&&!T.done)ls.set(KEY+'-cur',pack(T))}
function resume(c){const t=unpack(c);if(!t){ls.del(KEY+'-cur');renderCover();return}begin(t)}
const PTS=[3,3,3,3,3,3,3,4,3,3,3,3,3,4,3,3,3,3,3,4,3,3,3,3,3,4,3,3,3,3,3,3];
function startYo(no){const e=B.yosou.find(x=>x.no===no);begin({kind:'yo',no,limit:3600,pts:PTS.slice(),groups:e.g.map((g,i)=>({sc:`y${no}-${i+1}`,qs:g.q.map(id=>Object.assign({},BYID.get(id)))}))})}
function redoSet(no){const s=store.sets.find(x=>x.no===no);if(!s)return;const t=unpack(Object.assign({kind:'set',limit:3600,sec:0,ans:null},s,{sec:0,ans:null}));if(t)begin(t);else $('#err').textContent='この回の問題は今の版にないため，開けませんでした。'}

/* ---------- one full paper: 12 + 13 + 19 + 19 + 19 + 18 = 100 points, 32 questions ---------- */
const rnd=()=>Math.random();
const FIG_MAX=9, CALC_MAX=2;
function gramsOf(q){
  if(q._g) return q._g;
  const t=[q.topic,...(q.stmts||[]).map(x=>x[1]),...(q.passage||[]).map(x=>Array.isArray(x)?x[1]:x),...Object.values(q.key||{}),...(q.cands||[]).flatMap(c=>c[2].map(x=>x[1])),...(q.O||[]).flatMap(o=>o.map(x=>x[1])),...(q.cards||[]).map(x=>x[1]),...(q.memo||[]),q.fig?q.stem:''].join('').replace(/[，。、・「」⟦⟧アイウエa-e①-⑨\s]/g,'');
  const s=new Set(); for(let i=0;i+3<=t.length;i++) s.add(t.slice(i,i+3)); return q._g=s;
}
function alike(a,b){const A=gramsOf(a),C=gramsOf(b);let n=0;const [s,l]=A.size<C.size?[A,C]:[C,A];s.forEach(x=>{if(l.has(x))n++});return s.size?n/s.size:0}
let SETPOOL=null;
function setPool(){ // section -> type -> questions; figures and calculations are kept apart
  if(SETPOOL) return SETPOOL;
  SETPOOL={};
  B.qs.forEach(q=>{if(q.type==='c1')return;const t=hasFig(q)?'fig':q.type,o=SETPOOL[q.s]=SETPOOL[q.s]||{};(o[t]=o[t]||[]).push(q)});
  B.links.forEach(q=>{const o=SETPOOL[q.s]=SETPOOL[q.s]||{};(o.link=o.link||[]).push(q)});
  return SETPOOL;
}
function weigh(q){const u=store.used[q.id];if(u==null)return 1;const d=store.setNo+1-u;return d<=5?.001:d<=15?.05:.4}
function draw(list,ok){
  // weighted draw without replacement; stops at the first question that fits
  const a=list.map(q=>[Math.pow(rnd(),1/weigh(q)),q]).sort((x,y)=>y[0]-x[0]);
  for(const [,q] of a) if(ok(q)) return q;
  return null;
}
// what each step of a story may be asked with, and how often a form appears in one printed paper
const ROLE={W:{c2:3,c32:3,c3:2,cts:1},K:{pos4:12,neg4:2,all3:3,tf2:1,two4:1.3,abcd:.4,match:2},M:{css:3,cts:1},M6:{css:3,cts:1,pos4:2.4,all3:.7},D:{fig:1},N:{calc:1},O:{order:1}};
const CAP={neg4:2,tf2:2,two4:2,abcd:1,match:3,all3:3,order:1,calc:2,fig:FIG_MAX,c3:3};
function order(o){return Object.entries(o).map(([k,w])=>[Math.pow(rnd(),1/w),k]).sort((x,y)=>y[0]-x[0]).map(x=>x[1])}
function pickScripts(){
  const last=store.sets.slice(-3).flatMap(x=>x.g.map(g=>g.sc)), times={}; store.sets.forEach(x=>x.g.forEach(g=>times[g.sc]=(times[g.sc]||0)+1));
  // 3rd-5th: home politics and economy / the world / society and work, in any order; the 6th is always an inquiry
  const z=shuffle(['zA','zB','zC'])[0], mid=shuffle(['A','B','C']);
  if(rnd()<.35) mid[mid.indexOf(z[1])]=shuffle(mid.filter(x=>x!==z[1]))[0];
  const keys=['k1','k2',...mid,z], out=[];
  // scenes that lean on the same topics do not meet in one paper
  for(const n of shuffle(keys.map((_,i)=>i))){
    const c=shuffle(B.scripts.filter(x=>x.k===keys[n]&&!out.includes(x))).sort((x,y)=>last.includes(x.t)-last.includes(y.t)||(times[x.t]||0)-(times[y.t]||0));
    const x=c.find(x=>matching([...out.filter(Boolean),x].flatMap(y=>y.Q.map(b=>({b})))));
    if(!x) return null; out[n]=x;
  }
  return out;
}
// give every step its own topic: a matching between the 32 steps and the topic clusters, random but without overlaps
function matching(beats){
  const own=new Map(), fig=i=>{const f=(setPool()[i]||{}).fig;return f?Math.max(...f.map(weigh)):0};
  const wish=beats.map(({b})=>{const c={};b.s.forEach(i=>{const k=B.meta[i].c;c[k]=Math.max(c[k]||0,/^N?L?D/.test(b.r.replace('DL','D'))?.05+fig(i):1)});return order(c)});
  const seat=(n,seen)=>{for(const c of wish[n]){if(seen.has(c))continue;seen.add(c);if(!own.has(c)||seat(own.get(c),seen)){own.set(c,n);return true}}return false};
  for(const n of shuffle(beats.map((_,i)=>i)))if(!seat(n,new Set()))return false;
  own.forEach((n,c)=>beats[n].c=c); return true;
}
function trySet(sc){
  const P=setPool(), chosen=[], clusters=new Set(), cnt={};
  const r=rnd(); let links=r<.5?0:r<.75?1:2;             // two of the five papers so far ask for a stance first
  const ok=q=>!clusters.has(metaOf(q).c)&&!chosen.some(x=>alike(x,q)>.45);
  const groups=sc.map(x=>({x,qs:x.Q.map(()=>null)}));
  const beats=groups.flatMap((g,gi)=>g.x.Q.map((b,k)=>({g,gi,b,k})));
  if(!matching(beats)) return 0;
  for(const {g,gi,b,k,c} of shuffle(beats).sort((x,y)=>(y.b.r==='D')-(x.b.r==='D'))){
    let q=null; const secs=()=>shuffle(b.s.filter(i=>B.meta[i].c===c));
    const kind=q=>hasFig(q)?'fig':q.type;
    const get=t=>{if((cnt[t]||0)>=(CAP[t]||99)||t!=='fig'&&g.qs.filter(x=>x&&kind(x)===t).length>1)return null;for(const i of secs()){const f=draw((P[i]||{})[t]||[],ok);if(f)return f}return null};
    if(links&&b.r.includes('L')&&!g.link){q=get('link');if(q){links--;g.link=true}}
    const tiers=b.r.replace('L','').replace('M',gi>1?'M6':'M').split('/');
    for(let i=0;i<tiers.length&&!q;i++){const more=i<tiers.length-1;
      if(more&&gi>1&&rnd()<.12) continue;
      for(const t of order(ROLE[tiers[i]])){q=get(t);if(q&&more&&weigh(q)<.01&&rnd()<.9)q=null;if(q)break}}
    if(!q) for(const t of order(ROLE[tiers[tiers.length-1]])){q=get(t);if(q)break}
    if(!q) return null;
    g.qs[k]=q;chosen.push(q);clusters.add(metaOf(q).c);const t=kind(q);cnt[t]=(cnt[t]||0)+1;
  }
  if((cnt.fig||0)<6) return null;
  // the 18-point 大問 is the third, fourth or fifth; a 大問 with a stance question is never the short one
  const lows=[2,3,4].filter(i=>!groups[i].link); if(!lows.length) return null;
  const low=shuffle(lows)[0], pts=[];
  const HARD={all:5,calc:4,tf:3,combo:2,single:0,order:1}, h=q=>q.type==='link'?99:HARD[formOf(q)]+(hasFig(q)?3:0)+(q.O.length>6?1:0);
  groups.forEach((g,gi)=>{const p=g.qs.map(()=>3);
    if(gi&&gi!==low){let b=0;g.qs.forEach((q,i)=>{if(h(q)>h(g.qs[b]))b=i});p[b]=4}
    pts.push(...p)});
  return {groups:groups.map(({x,qs})=>({qs,sc:x.t,lead:true})),pts};
}
function makeSet(){for(let i=0;i<200;i++){const sc=pickScripts();if(sc)for(let j=0;j<12;j++){const s=trySet(sc);if(s)return s}}throw new Error('set')}
function startSet(){
  const s=makeSet();
  store.setNo++; s.groups.forEach(g=>g.qs.forEach(q=>{store.used[q.id]=store.setNo})); save();
  s.groups.forEach((g,gi)=>g.qs=g.qs.map(q=>castAB(q,gi>1)));
  begin({kind:'set',no:store.setNo,limit:3600,groups:s.groups,pts:s.pts});
}
/* ---------- the story of one 大問 ---------- */
const PLAIN=/^生徒([XY])は，@について(?:図書館で)?調べた。$/;
function opening(b,k,q){ // the sentence that carries the story to this question
  const u='下線部'+UMARK[k], h=hashOf(+String(q.id).replace(/\D/g,'')+k*7)%4, m=PLAIN.exec(b.o);
  let o=b.o;
  if(m&&k&&ROLE.K[q.type]) o=['@について，','@に関連して，','生徒'+m[1]+'は，@について調べた。','@に関心をもった生徒'+m[1]+'は，教科書や資料集を読み直した。'][h];
  else if(m) o=['生徒'+m[1]+'は，@について図書館で調べた。','@に関心をもった生徒'+m[1]+'は，授業で配られた資料を読み直した。',b.o,'@について，生徒'+m[1]+'は授業で学んだことを確認した。'][h];
  return o.replace('@',u);
}
function setScript(g){
  const x=SCRIPT.get(g.sc);
  g.lead={x,n:g.qs.length};
  if(x.yo){g.qs.forEach(q=>{q.stem=BYID.get(q.id).stem});return}
  g.qs.forEach((q,k)=>{
    const o=opening(x.Q[k],k,q), T=q.topic, S=q.stem, who=(q.sp||q.spk||[]).includes('T'), c=/生徒X/.test(o+x.I)?'XY':'AB';
    const m=/(?:メモ|ノート|会話文|先生の説明)中の[^]*$/.exec(S);
    let t=S;
    if(q.passage&&m) t={memo:`次のメモは，${T}についてまとめたものである。`,note:`次のノートは，${T}について授業で学んだ内容を整理したものである。`,
      teacher:`質問を受けた先生Tは，${T}について次のように説明した。`,talk:`次の会話文は，${T}について${who?'先生Tと話した':`生徒${c[0]}と生徒${c[1]}が話し合った`}ときのものである。`}[q.ctx||'memo']+m[0];
    if(q.type==='order') t=S.replace(/^生徒[A-Z]は，授業で扱った出来事について調べ，次のカードa～cにまとめた。/,'次のカードa～cは，そのとき調べた出来事をまとめたものである。');
    q.stem=o+(q.type==='link'?'その中で，':'')+t;
  });
}
function linkPair(q){
  const base={id:q.id,s:q.s,p:q.p,chunk:q.chunk,topic:q.topic,form:'combo'};
  return [Object.assign({},base,{type:'pick',_um:q._um,stem:q.stem+'これらの立場に関して，後の(1)・(2)に答えよ。',pos:q.pos,O:[[['','立場a']],[['','立場b']]]}),
    Object.assign({},base,{type:'link',stem:'',stmts:q.stmts,O:q.O,by:q.by})];
}
const MEMO_LINES=['${0}について，授業で学んだ内容を整理する。','${1}について，新聞やニュースで具体的な事例を探す。','${2}について，異なる立場の意見を比べる。','${3}について，これまでの制度の変化を確かめる。','${4}について，疑問に思った点を先生に質問する。','${5}について，調べた内容を発表用の資料にまとめる。'];
function setLead(g){
  const t=B.themes[g.th], n=g.qs.length;
  g.qs.forEach((q,k)=>q._um=UMARK[k]);
  const items=g.qs.map((q,k)=>({mark:UMARK[k],topic:q.topic}));
  const L=g.k?{who:null,intro:`${t.intro}次のメモは，その内容をまとめたものである。メモを読み，後の問い`,lines:MEMO_LINES}
    :{who:['A','B'],intro:`${t.intro}次の会話文を読み，後の問い`,lines:g.qs.map((q,k)=>metaOf(q).h.replace('{}','${'+k+'}'))};
  g.lead={L,items,n};
}
const LEADS=[
  {who:['A','B'],kind:'talk',intro:'生徒Aと生徒Bは，これまでの授業を振り返りながら，探究学習のテーマについて話し合っている。次の会話文を読み，後の問い',
   lines:['探究学習のテーマを決めるために，これまでの授業を振り返ってみよう。最初に学んだのは${0}だったね。','そうだね。その後に学んだ${1}も興味深かったよ。','${2}は，ニュースでもよく話題になっているね。','${3}についても，もう一度確かめておきたいな。','${4}とのつながりも考えてみると面白そうだね。','最後に，${5}についても調べてみよう。']},
  {who:['T','A'],kind:'talk',intro:'先生Tと生徒Aが，定期考査に向けてこれまでの授業内容を確認している。次の会話文を読み，後の問い',
   lines:['これまでの授業では，${0}などについて学んできましたね。','はい。${1}の内容が特に印象に残っています。','${2}も，ほかの単元と深く関わっていますよ。','${3}については，もう少し詳しく知りたいと思いました。','では，${4}についても一緒に確認しましょう。','${5}も，考査の前に復習しておきます。']},
  {who:null,kind:'memo',intro:'生徒Aは，探究学習のテーマを考えるため，授業で扱った内容を次のメモに書き出した。メモを読み，後の問い',
   lines:['${0}について，授業の要点を整理する。','${1}について，具体的な事例を調べる。','${2}について，重要な用語の意味を確認する。','${3}について，ほかの単元との関係を考える。','${4}について，疑問に思った点を先生に質問する。','${5}について，調べた内容を発表用の資料にまとめる。']}
];
function buildLead(g){
  const want=g.lead; g.lead=null;
  if(!want){g.intro=null;return}
  const lq=g.qs;
  const L=LEADS[hashOf(g.qs[0].id)%LEADS.length];
  const items=[]; lq.slice(0,6).forEach((q,k)=>{q._um=UMARK[k];items.push({mark:UMARK[k],topic:q.topic})});
  g.lead={L,items};
}
function nOpts(q){return q.O.length}

/* ---------- figures, tables, documents: black and white, as in the printed papers ---------- */
// Weights, dashes, markers and greys are measured from the 2025 and 2026 papers (1 unit = 1 pt, 1 em = 10 pt).
const DASH=[['.85',''],['1.13','3 2'],['1.7','0 3'],['1.42','5 1 1 1'],['.85','6 2']];
const svgT=(x,y,s,a='middle',x2='')=>`<text x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" text-anchor="${a}" ${x2}>${esc(s)}</text>`;
const LN=.43,INK='stroke="currentColor"';
function mark(k,x,y){return k===0?`<circle cx="${x}" cy="${y}" r="2.5" fill="currentColor"/>`:k===1?`<path d="M${x} ${y-3.3}l2.9 5h-5.8z" fill="var(--paper)" ${INK} stroke-width="${LN}"/>`:k===2?`<rect x="${x-2.75}" y="${y-2.75}" width="5.5" height="5.5" fill="currentColor"/>`:k===3?`<path d="M${x-2.2} ${y-2.2}l4.4 4.4m0 -4.4l-4.4 4.4" ${INK} stroke-width=".6" fill="none"/>`:`<circle cx="${x}" cy="${y}" r="2.5" fill="var(--paper)" ${INK} stroke-width="${LN}"/>`}
const HATCH=`<defs><pattern id="h0" width="2.83" height="2.83" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M1.4 0V2.83" ${INK} stroke-width=".34"/></pattern><pattern id="h1" width="2.83" height="2.83" patternUnits="userSpaceOnUse"><circle cx=".7" cy=".7" r=".42" fill="currentColor"/><circle cx="2.1" cy="2.1" r=".42" fill="currentColor"/></pattern></defs>`;
const FILL=['#c9c9c9','url(#h0)','#8a8a8a','var(--paper)','url(#h1)'];
const lineAt=(d,q)=>`<path d="${d}" fill="none" ${INK} stroke-width="${DASH[q.dash||0][0]}" stroke-dasharray="${DASH[q.dash||0][1]}" ${q.dash===2?'stroke-linecap="round"':'stroke-linejoin="miter"'}/>`;
let FW=360; // drawing width in pt; narrower on a phone, so that the lettering keeps the size of the text
const numJ=v=>{const k=Math.round(v*100)/100;return Math.abs(k).toLocaleString('en-US').replace(/^/,k<0?'－':'')};
const half=t=>String(t).replace(/^（/,'（');
const tw=t=>[...String(t)].reduce((w,c)=>w+(/[\x00-\x7f（）「」]/.test(c)?5:10),0);
// years: written in full first and at the turn of the century, then by two digits
function yearLabels(x,shown,gap,ev=1){let prev='',at=-99;return x.map((t,i)=>{if(!shown(i))return null;const m=/^(1[89]|20)(\d\d)$/.exec(t);if(!m)return t;const r=m[1]===prev||(i-at)*gap<22||at>=0&&gap*ev<17||prev&&gap*ev<17?m[2]:t;prev=m[1];at=r.length>2?i:-99;return r})}
function lineFig(f){
  const stk=f.kind==='stack',bar=f.kind==='bar'||stk,n=f.x.length,ticks=[];
  for(let v=f.ymin;v<=f.ymax+1e-9;v+=f.step)ticks.push(Math.round(v*100)/100);
  const nw=Math.max(...ticks.map(v=>tw(numJ(v)))),W=f.square?Math.min(FW,250):Math.min(FW,330),l=nw+8,r=f.xl&&!f.square?tw(f.xl)+8:14,t=f.yl?22:8;
  const long=!/^\d{2,4}$/.test(f.x[0])&&!f.square&&f.x.some(z=>/～/.test(z));
  const b=(long?42:16)+(f.square&&f.xl?14:0),H=f.square?W-l-r+t+b:t+b+(ticks.length>6?165:140);
  const pad=bar?0:(f.series.some(q=>q.mk!=null)&&!f.square?Math.min(12,(W-l-r)/n*.45):f.square?0:6);
  const X=i=>l+(bar?(i+.5)/n*(W-l-r):pad+i/(n-1)*(W-l-r-2*pad)),Y=v=>H-b-(v-f.ymin)/(f.ymax-f.ymin)*(H-t-b);
  let ev=f.every||1;const gap=X(1)-X(0),wide=long?12:Math.max(...f.x.map((z,i)=>tw(/^(1[89]|20)\d\d$/.test(z)?'00':z)))+(f.x.some(z=>/^\d{4}$/.test(z))&&f.every?7:3);
  if(!f.square)while(gap*ev<wide)ev++;
  const base=f.every>1&&/^\d{4}$/.test(f.x[0])?(ev-(+f.x[0]%ev))%ev:0;
  const shown=i=>f.square||(i-base>=0&&(i-base)%ev===0),lab=yearLabels(f.x,shown,gap,ev),first=lab.findIndex(z=>z!=null),nudge=/^\d{4}$/.test(lab[first])&&!f.square?Math.max(0,17-gap*ev):0;
  let s=HATCH;
  if(f.square) s+=`<path d="M${l} ${t}H${W-r}V${H-b}H${l}z" fill="none" ${INK} stroke-width="${LN}"/>`;
  ticks.forEach(k=>{s+=(f.square?`<path d="M${l} ${Y(k)}h3" ${INK} stroke-width="${LN}"/>`:`<path d="M${l} ${Y(k)}H${W-r}" ${INK} stroke-width="${LN}"/>`)+svgT(l-5,Y(k)+3.6,f.step<1&&k?k.toFixed(1):numJ(k),'end')});
  f.x.forEach((x,i)=>{
    if(!bar)s+=`<path d="M${X(i)} ${H-b}v-${ev>1&&!shown(i)?2:3.4}" ${INK} stroke-width="${LN}"/>`;
    if(lab[i]==null)return;
    if(long){const m=/^(\d+)～(\d+)/.exec(x);if(m){s+=svgT(X(i),H-b+12.5,m[1])+svgT(X(i),H-b+36,m[2])+`<path d="M${X(i)+.9} ${H-b+15.5}c-2.4 2.2 -2.4 3.2 -.9 4.6s1.5 2.6 -.9 4.8" fill="none" ${INK} stroke-width=".6"/>`}else{const k=/^(\d+)歳?(以上)$/.exec(x);s+=k?svgT(X(i),H-b+12.5,k[1])+svgT(X(i),H-b+24,k[2]):svgT(X(i),H-b+12.5,x)}}
    else s+=svgT(X(i)-(i===first?nudge:0),H-b+12.5,lab[i]);
  });
  if(stk){ // stacked columns: positive parts upward, negative parts downward; a line on top for the total
    const w=Math.min(20,(W-l-r)/n*.6),up=f.x.map(()=>0),dn=f.x.map(()=>0);
    f.series.filter(q=>!q.ln).forEach((q,j)=>q.y.forEach((v,i)=>{if(!v)return;const a=v>0?up[i]:dn[i],z=a+v;v>0?up[i]=z:dn[i]=z;const box=`x="${X(i)-w/2}" y="${Y(Math.max(a,z))}" width="${w}" height="${Math.abs(Y(a)-Y(z))}"`;s+=`<rect ${box} fill="var(--paper)"/><rect ${box} fill="${FILL[j]}" ${INK} stroke-width="${LN}"/>`}));
    if(f.ymin<0)s+=`<path d="M${l} ${Y(0)}H${W-r}" ${INK} stroke-width=".85"/>`;
    f.series.filter(q=>q.ln).forEach(q=>{s+=lineAt(q.y.map((v,i)=>(i?'L':'M')+X(i).toFixed(2)+' '+Y(v).toFixed(2)).join(''),q);q.y.forEach((v,i)=>{s+=mark(q.mk||0,X(i),Y(v))})});
  }
  else if(bar){const m=f.series.length,w=Math.min(16.6,(W-l-r)/n*.72/m);f.series.forEach((q,j)=>q.y.forEach((v,i)=>{const x=X(i)-w*m/2+j*w,y0=Y(Math.max(0,f.ymin)),box=`x="${x}" y="${Math.min(Y(v),y0)}" width="${w}" height="${Math.abs(Y(v)-y0)}"`;s+=`<rect ${box} fill="var(--paper)"/><rect ${box} fill="${FILL[j]}" ${INK} stroke-width="${LN}"/>`}))}
  else f.series.forEach(q=>{s+=lineAt(q.y.map((v,i)=>v==null?'':(i&&q.y[i-1]!=null?'L':'M')+X(i).toFixed(2)+' '+Y(v).toFixed(2)).join(''),q);if(q.mk!=null)q.y.forEach((v,i)=>{if(v!=null)s+=mark(q.mk,X(i),Y(v))});if(q.lab&&f.square)s+=svgT(X(q.lab[0]),Y(q.lab[1]),q.name,'middle','class="halo"')});
  if(f.yl)s+=svgT(l-5+(tw(f.yl)>nw?Math.max(0,tw(f.yl)-l+6):0),t-9,f.yl,'end');
  if(f.xl)s+=f.square?svgT((l+W-r)/2,H-3,f.xl):svgT(W-r+7,H-b+12.5,f.xl,'start');
  if(long)s+=svgT(W-r+1,H-b+12.5,'（歳）','start');
  const only=f.series.length===1&&!f.square, lg=!f.square&&!only?`<div class="lg">${f.series.map((q,j)=>`<span>${bar&&!q.ln?`<svg viewBox="0 0 15 10" style="width:1.5em">${`<rect x=".2" y=".2" width="14.6" height="9.6" fill="${FILL[j]}" ${INK} stroke-width="${LN}"/>`}</svg>`:`<svg viewBox="0 0 21 10" style="width:2.1em">${lineAt('M.5 5H20.5',q)}${q.mk!=null?mark(q.mk,10.5,5):''}</svg>`}${cell(q.name)}</span>`).join('')}</div>`:'';
  return `<svg class="g" viewBox="0 0 ${W} ${H}" style="width:${W/10}em" role="img" aria-label="${esc(f.title||'図')}">${s}</svg>${lg}`;
}
// 100% bars lying on their side, one row for each country or year
function hbarFig(f){
  const W=Math.min(FW,350),nw=Math.max(...f.rows.map(r=>tw(r[0])))+8,h=17,g=12,w=W-nw-10,t=4;let s=HATCH;
  f.rows.forEach(([n,v],i)=>{const y=t+i*(h+g),S=v.reduce((a,b)=>a+b,0);let x=nw;s+=svgT(nw-5,y+h/2+3.6,n,'end',/^[A-Z]$/.test(n)?'class="lat"':'');
    v.forEach((z,j)=>{const d=z/S*w,box=`x="${x.toFixed(2)}" y="${y}" width="${d.toFixed(2)}" height="${h}"`;s+=`<rect ${box} fill="var(--paper)"/><rect ${box} fill="${FILL[(j+3)%5]}" ${INK} stroke-width="${LN}"/>`;const k=z.toFixed(1);if(d>tw(k)+3)s+=svgT(x+d/2,y+h/2+3.6,k,'middle','class="halo"');x+=d})});
  const b=t+f.rows.length*(h+g)-g+4;s+=`<path d="M${nw} ${b}H${nw+w}" ${INK} stroke-width="${LN}"/>`;[0,20,40,60,80,100].forEach(k=>{s+=`<path d="M${nw+w*k/100} ${b}v3" ${INK} stroke-width="${LN}"/>`+svgT(nw+w*k/100,b+13,k)});s+=svgT(W,b+25,'（％）','end');
  return `<svg class="g" viewBox="0 0 ${W} ${b+28}" style="width:${W/10}em" role="img" aria-label="${esc(f.title||'図')}">${s}</svg><div class="lg">${f.cats.map((c,j)=>`<span><svg viewBox="0 0 15 10" style="width:1.5em"><rect x=".2" y=".2" width="14.6" height="9.6" fill="${FILL[(j+3)%5]}" ${INK} stroke-width="${LN}"/></svg>${cell(c)}</span>`).join('')}</div>`;
}
function pieFig(f){
  const W=Math.min(FW,300),R0=62,H=184,cx=W/2,cy=92,S=f.parts.reduce((a,p)=>a+p[1],0);let a=-Math.PI/2,s=HATCH;
  const at=(r,t)=>[cx+r*Math.cos(t),cy+r*Math.sin(t)].map(v=>v.toFixed(2)).join(' ');
  f.parts.forEach(([n,v],j)=>{const e=a+v/S*2*Math.PI,m=(a+e)/2,big=e-a>Math.PI?1:0,d=`M${at(R0,a)}A${R0} ${R0} 0 ${big} 1 ${at(R0,e)}L${at(f.mid?30:0,e)}${f.mid?`A30 30 0 ${big} 0 ${at(30,a)}`:''}z`;
    s+=`<path d="${d}" fill="var(--paper)"/><path d="${d}" fill="${FILL[(j+3)%5]}" ${INK} stroke-width="${LN}"/>`;
    const lx=cx+(R0+9)*Math.cos(m),ly=cy+(R0+13)*Math.sin(m),an=Math.cos(m)>.18?'start':Math.cos(m)<-.18?'end':'middle';
    const bl=/^⟦(.)⟧$/.exec(n);if(bl){const bx=an==='start'?lx:an==='end'?lx-22:lx-11;s+=`<rect x="${bx}" y="${ly-9}" width="22" height="12.4" fill="var(--paper)" ${INK} stroke-width=".85"/>`+svgT(bx+11,ly+1.2,bl[1])}else s+=svgT(lx,ly,n,an);
    s+=svgT(lx,ly+(bl?14:11.5),v.toFixed(1)+'％',an);a=e});
  if(f.mid)f.mid.split('/').forEach((t,i,z)=>{s+=svgT(cx,cy+3.6+(i-(z.length-1)/2)*12,t)});
  return `<svg class="g" viewBox="0 0 ${W} ${H}" style="width:${W/10}em" role="img" aria-label="${esc(f.title||'図')}">${s}</svg>`;
}
// points on two scales; a pair of points for one country is joined, open for the earlier year and filled for the later one
function dotFig(f){
  const W=Math.min(FW,300),t=22,b=30,T=(a,z,d)=>{const o=[];for(let v=a;v<=z+1e-9;v+=d)o.push(Math.round(v*100)/100);return o},ys=T(f.ymin,f.ymax,f.step),xs=T(f.xmin,f.xmax,f.xstep);
  const l=Math.max(...ys.map(v=>tw(numJ(v))))+9,r=16,H=Math.min(W*.8,220),X=v=>l+(v-f.xmin)/(f.xmax-f.xmin)*(W-l-r),Y=v=>H-b-(v-f.ymin)/(f.ymax-f.ymin)*(H-t-b);
  let s=`<path d="M${l} ${t}H${W-r}V${H-b}H${l}z" fill="none" ${INK} stroke-width="${LN}"/>`;
  ys.forEach(v=>{s+=`<path d="M${l} ${Y(v)}h3" ${INK} stroke-width="${LN}"/>`+svgT(l-5,Y(v)+3.6,numJ(v),'end')});xs.forEach(v=>{s+=`<path d="M${X(v)} ${H-b}v-3" ${INK} stroke-width="${LN}"/>`+svgT(X(v),H-b+12.5,numJ(v))});
  s+=svgT(2,t-9,f.yl,'start')+svgT((l+W-r)/2,H-3,f.xl);let o='';
  f.pts.forEach(([n,p,at])=>{if(p.length>1)s+=lineAt('M'+p.map(([x,y])=>X(x).toFixed(2)+' '+Y(y).toFixed(2)).join('L'),{dash:0});p.forEach(([x,y],i)=>{o+=mark(p.length>1&&!i?4:0,X(x),Y(y))});
    const [x,y]=p[p.length-1],q={r:[6,3.6,'start'],l:[-6,3.6,'end'],t:[0,-6,'middle'],b:[0,13,'middle'],u:[5,-6,'start'],d:[5,13,'start']}[at];o+=svgT(X(x)+q[0],Y(y)+q[1],n,q[2],/^[A-Z]$/.test(n)?'class="halo lat"':'class="halo"')});
  return `<svg class="g" viewBox="0 0 ${W} ${H}" style="width:${W/10}em" role="img" aria-label="${esc(f.title||'図')}">${s+o}</svg>`;
}
// two points: a straight line; more: a smooth curve through them (Catmull-Rom)
function curve(p){let s=`M${p[0].map(v=>v.toFixed(2)).join(' ')}`;if(p.length<3)return s+'L'+p[1].map(v=>v.toFixed(2)).join(' ');for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;s+='C'+[b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1]].map(v=>v.toFixed(2)).join(' ')}return s}
function sdFig(f){
  const yl=f.yl||'価格',xl=f.xl||'数量',W=Math.min(FW,250),H=175,l=34,b=18,X=x=>l+x*(W-l-34),Y=y=>H-b-y*(H-b-14);
  let s=`<defs><marker id="ah" viewBox="0 0 6 4.4" refX="6" refY="2.2" markerWidth="6" markerHeight="4.4" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L6 2.2L0 4.4z" fill="currentColor"/></marker></defs><path d="M${l} 6V${H-b}H${W-26}M${l-1.5} 10l1.5 -4l1.5 4M${W-30} ${H-b-1.5}l4 1.5l-4 1.5" fill="none" ${INK} stroke-width="${LN}"/>`+(tw(yl)>20?svgT(l+7,11,yl,'start'):svgT(l-5,12,yl,'end'))+(tw(xl)>20?svgT(W-3,H-b+13,xl,'end'):svgT(W-23,H-b+3.6,xl,'start'))+svgT(l-5,H-b+12,'O','end');
  f.curves.forEach(([n,p,d])=>{const c=p[p.length-1];s+=`<path d="${curve(p.map(([x,y])=>[X(x),Y(y)]))}" fill="none" ${INK} stroke-width=".85" ${d?'stroke-dasharray="3 2"':''}/>`+(p.length>2?svgT(X(p[2][0])+4,Y(p[2][1])+10,n,'start','class="lat"'):svgT(X(c[0])+(c[0]?4:-5),Y(c[1])+3.6,n,c[0]?'start':'end','class="lat"'))});
  (f.arrows||[]).forEach(([a,c])=>{s+=`<path d="M${X(a[0])} ${Y(a[1])}L${X(c[0])} ${Y(c[1])}" ${INK} stroke-width=".85" marker-end="url(#ah)"/>`});
  return `<svg class="g sd" viewBox="0 0 ${W} ${H}" style="width:${W/10}em" role="img" aria-label="${esc(f.title||'図')}">${s}</svg>`;
}
const LT=l=>/^[A-Z]$/.test(l)?`<span class="L">${l}</span>`:`<span class="K">${l}</span>`;
const cell=t=>/^[A-Z]国?$/.test(t)?`<span class="L">${t[0]}</span>${t.slice(1)}`:wa(esc(t)).replace(/⟦(.+?)⟧/g,'<span class="blank">$1</span>');
function figHTML(f){
  const cap=(f.no||f.title)?`<b>${wa(esc(f.no||(f.kind==='table'||f.kind==='bs'?'表':f.kind==='doc'?'':'図')))}</b>${f.title?`<span>${wa(esc(f.title))}</span>`:''}`:'';
  const fn=(k,l,t)=>`<p class="fn ${k}"><span class="lb">${l}</span>${k==='n3'?wa(esc(t)).replace(/([表図]\d)/g,'<span class="K">$1</span>'):matB(wa(esc(t)))}</p>`;
  const notes=(f.note||[]),nt=notes.map((t,i)=>notes.length>1?fn('n2',`（注${i+1}）`,t):fn('n1','（注）',t)).join('')+(f.src?fn('n3','（出所）',f.src):'');
  const cp=cap?`<div class="cap"><span></span><span class="cl">${cap}</span><span class="un">${esc((f.unit||''))}</span></div>`:'';
  if(f.kind==='doc') return `<div class="fig doc">${cap?`<div class="ptitle">${cap}</div>`:''}<div class="box">${f.paras.map(t=>`<p>${matB(cell(t))}</p>`).join('')}</div>${nt}</div>`;
  if(f.kind==='table'){const sh=f.rows.every(r=>r[0].length<6);
    return `<div class="fig ctable">${cp}<div class="tw"><table>${f.head.length?`<tr>${f.head.map(h=>`<th${h.length<8?' class="w"':''}>${cell(h)}</th>`).join('')}</tr>`:''}${f.rows.map(r=>`<tr>${r.map((c,k)=>`<td class="${k&&/^[－＋\d.,％]+$/.test(c)?'n':!k&&!sh||c.length>9?'l':''}${c.length<9?' w':''}">${cell(c)}</td>`).join('')}</tr>`).join('')}</table></div>${nt}</div>`}
  if(f.kind==='bs'){const col=a=>a.map(([n,v])=>`<div style="flex:${v}"><span>${esc(n)}</span><span>${v.toLocaleString()}</span></div>`).join('');
    return `<div class="fig ctable">${cp}<div class="bs"><div>${col(f.left)}</div><div>${col(f.right)}</div></div>${nt}</div>`}
  return `<div class="fig">${cp}<div class="frame">${({sd:sdFig,hbar:hbarFig,pie:pieFig,scatter:dotFig}[f.kind]||lineFig)(f)}</div>${nt}</div>`;
}
/* ---------- rendering questions ---------- */
function ctxBlock(q){
  const ps=(q.passage||[]).map(x=>Array.isArray(x)?x:[1,x]);
  if(q.ctx==='talk'){
    const sp=q.sp||['A','B'];
    const spk=q.spk||null;
    const lines=spk?ps.map(x=>x[1]):[`「${q.topic}」について，授業で学んだことを確認しておこう。`].concat(ps.map(x=>x[1]));
    return `<div class="talk">${lines.map((t,k)=>`<p><span class="sp"><b>${spk?spk[k]:sp[k%2]}</b>：</span>${body(/^⟦.⟧$/.test(t)?(k%3?'それから，'+t+'ということも学んだね。':'たしか，'+t+'という内容もあったよ。'):t)}</p>`).join('')}</div>`;
  }
  const title={note:'ノート',memo:'メモ',teacher:'先生の説明'}[q.ctx]||'メモ';
  const cls=q.ctx||'memo';
  const BUL=['','○','・','－'];
  return `<div class="ptitle">${title}</div><div class="box ${cls}">${ps.map(([lv,t])=>`<p class="l${lv}">${cls==='memo'?BUL[lv]:''}${body(t)}</p>`).join('')}</div>`;
}
function candBlock(q){
  if(!q.cands) return '';
  return q.cands.map(([bl,what,list,isTerm])=>{
    const h=`<div class="h"><span class="blank">${bl}</span>に${what}</div>`;
    if(isTerm&&list.every(x=>x[1].length<=14)) return `<div class="cand">${h}<div class="row">${list.map(([l,t])=>`<span><span class="L">${l}</span>${wa(esc(t))}</span>`).join('')}</div></div>`;
    return `<div class="cand">${h}<div class="list">${list.map(([l,t])=>`<p><span class="L">${l}</span>${wa(esc(t))}</p>`).join('')}</div></div>`;
  }).join('');
}
function stmtBlock(list){
  return `<div class="stl">${list.map(([l,t])=>{const isK=/[ア-エ]/.test(l);return `<p><span class="lb ${isK?'K':'L'}">${l}</span>${wa(esc(t))}</p>`}).join('')}</div>`;
}
// options sit on the paper's tab stops: second column at 18em, three columns every 12em; anything longer goes one per line
const wlen=s=>[...String(s)].reduce((w,c)=>w+(c.charCodeAt(0)<128?.55:1),0);
function pickCols(maxW,n){
  if(maxW<=11.4&&n!==4&&n!==8) return 3;
  if(maxW<=17.4) return 2;
  return 1;
}
const colStyle=c=>c===3?'grid-template-columns:12em 12em minmax(0,1fr);column-gap:0':c===2?'grid-template-columns:18em minmax(0,1fr);column-gap:0':'grid-template-columns:minmax(0,1fr)';
function optsBlock(q,i,review){
  const O=q.O, n=O.length, a=T.ans[i];
  const cls=k=>{let c='opt';if(a===k)c+=' sel';if(review){if(k===q.ans)c+=' right';else if(a===k)c+=' wrong'}return c};
  const isPair=O[0].length>1||O[0][0][0]!=='';
  if(!isPair){
    const texts=O.map(o=>o[0][1]);
    const labelish=['all3','two4','abcd','order','yorder','link'].includes(q.type);
    const maxW=2+Math.max(...texts.map(wlen));
    const cols=pickCols(maxW,n);
    const one=cols===1?' txt':'', st=q.type==='all3'||(n===7&&labelish)?'':colStyle(cols);
    return `<div class="opts${st?'':' seven'}" style="${st}">${O.map((o,k)=>`<div class="${cls(k)}${one}" role="button" tabindex="0" aria-pressed="${a===k}" data-i="${i}" data-k="${k}">${cn(CIRC[k])}<span class="ot">${labelish?lab(o[0][1]):wa(esc(o[0][1]))}</span></div>`).join('')}</div>`;
  }
  const dash=!!q.od;
  const maxW=2+Math.max(...O.map(o=>o.reduce((s,[l,t])=>s+(l?1+(dash?1.8:1):0)+wlen(t),0)+2.2*(o.length-1)));
  const cols=pickCols(maxW,n);
  if(cols===1){
    return `<div class="opts" style="grid-template-columns:minmax(0,1fr)">${O.map((o,k)=>`<div class="${cls(k)} grid" role="button" tabindex="0" aria-pressed="${a===k}" data-i="${i}" data-k="${k}">${cn(CIRC[k])}${o.map(([l,t])=>`<span class="cell ot${dash?' d':''}">${l?LT(l):''}${dash?`<span class="dash">—</span><span class="L">${esc(t)}</span>`:`<span class="tx">${wa(esc(t))}</span>`}</span>`).join('')}</div>`).join('')}</div>`;
  }
  return `<div class="opts" style="${colStyle(cols)}">${O.map((o,k)=>`<div class="${cls(k)}" role="button" tabindex="0" aria-pressed="${a===k}" data-i="${i}" data-k="${k}">${cn(CIRC[k])}<span class="ot">${o.map(([l,t])=>`<span class="seg${dash?' d':''}">${l?LT(l):''}${dash?`<span class="dash">—</span><span class="${/^[a-e]$/.test(t)?'L':''}">${esc(t)}</span>`:`<span class="tx">${wa(esc(t))}</span>`}</span>`).join('')}</span></div>`).join('')}</div>`;
}
function tableBlock(tb){
  return `<div class="ctable"><div class="cap"><b>${esc(tb.cap)}</b><span>${esc(tb.unit||'')}</span></div><div style="overflow-x:auto"><table><tr>${tb.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr>${tb.rows.map(r=>`<tr>${r.map((c,k)=>k?`<td class="n">${esc(c)}</td>`:`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div></div>`;
}
// a question of a fixed round is a list of blocks, set in the order they are written
function blkHTML(q,b){
  if(b.t==='f') return figHTML(b.f);
  if(b.t==='w') return candBlock({cands:b.cands});
  if(b.t==='s') return stmtBlock(b.l);
  if(b.t==='m') return `<div class="terms">${b.l.map(([l,t])=>`<span><span class="K">${l}</span>${wa(esc(t))}</span>`).join('')}</div>`;
  if(b.t==='d') return `<div class="cards">${b.l.map(([l,t])=>`<div class="card"><div><p><span class="L">${l}</span>${wa(esc(t))}</p></div></div>`).join('')}</div>`;
  if(b.ctx==='talk') return `<div class="talk">${b.ps.map((t,k)=>`<p><span class="sp"><b>${b.spk[k]}</b>：</span>${matB(body(t))}</p>`).join('')}</div>`;
  const memo=b.ctx==='memo';
  return `${b.title?`<div class="ptitle">${wa(esc(b.title))}</div>`:''}<div class="box ${memo?'memo':'note'}">${b.ps.map(t=>`<p class="l${memo&&/^[・－]/.test(t)?2:1}">${matB(body(t))}</p>`).join('')}</div>`;
}
function qHTML(q,i,review){
  const no=i+1;
  if(q.type==='pick') return `<div class="q" id="q${i}"><p class="stem"><span class="qn">問<span>${T.qno[i]}</span></span>${fmt(q.stem,no).replace('(1)・(2)','<span class="K">(1)</span>・<span class="K">(2)</span>')}</p><div class="box stance">${q.pos.map((t,k)=>`<p><span class="K">立場<span class="L">${'ab'[k]}</span></span>　${wa(esc(t))}</p>`).join('')}</div><p class="stem sub"><span class="qn">(1)</span>${fmt('まず，あなたが支持する立場を選び，立場aを選択する場合には①を，立場bを選択する場合には②をマークせよ。«»なお，(1)でどちらを選んでも，(2)の問いには，それぞれに対応する適当な選択肢がある。',no)}</p>${optsBlock(q,i,review)}${review?expHTML(q,i):''}</div>`;
  if(q.type==='link') return `<div class="q sub" id="q${i}">${review?`<span class="mark">${T.ans[i]===q.ans?'○':'×'}</span>`:''}<p class="stem sub"><span class="qn">(2)</span>${fmt('(1)で選択した立場の根拠として適当なものを，次の記述ア～エのうちから二つ選び，その組合せとして最も適当なものを，後の①～⑥のうちから一つ選べ。«»',no)}</p>${stmtBlock(q.stmts)}${optsBlock(q,i,review)}${review?expHTML(q,i):''}</div>`;
  let stem=q.stem;
  if(q.blk){
    const mk=review?`<span class="mark" aria-label="${T.ans[i]===q.ans?'正解':'不正解'}">${T.ans[i]===q.ans?'○':'×'}</span>`:'';
    return `<div class="q" id="q${i}">${mk}<p class="stem"><span class="qn">問<span>${T.qno[i]}</span></span>${fmt(stem,no)}</p>${q.blk.map(b=>blkHTML(q,b)).join('')}${optsBlock(q,i,review)}${review?expHTML(q,i):''}</div>`;
  }
  if(q._um) stem=`下線部${q._um}に関連して，`+stem;
  let h=`<p class="stem"><span class="qn">問<span>${T.qno[i]}</span></span>${fmt(stem,no)}</p>`;
  if(q.passage) h+=ctxBlock(q);
  if(q.cands) h+=candBlock(q);
  if(q.table) h+=tableBlock(q.table);
  if(q.memo) h+=`<div class="ptitle">メモ</div><div class="box memo">${q.memo.map(t=>`<p>○${wa(esc(t)).replace(/この人物/g,'<u>この人物</u>')}</p>`).join('')}</div>`;
  if(q.terms) h+=`<div class="terms">${q.terms.map(([l,t])=>`<span><span class="K">${l}</span>${wa(esc(t))}</span>`).join('')}</div>`;
  if(q.cards) h+=`<div class="cards">${q.cards.map(([l,t])=>`<div class="card"><div><p><span class="L">${l}</span>${wa(esc(t))}</p></div></div>`).join('')}</div>`;
  if(q.fig) h+=q.fig.map(figHTML).join('');
  if(q.stmts) h+=stmtBlock(q.stmts);
  h+=optsBlock(q,i,review);
  if(review) h+=expHTML(q,i);
  const mk=review?`<span class="mark" aria-label="${T.ans[i]===q.ans?'正解':'不正解'}">${T.ans[i]===q.ans?'○':'×'}</span>`:'';
  return `<div class="q" id="q${i}">${mk}${h}</div>`;
}
function srcLine(q){const s=B.secs[q.s];return `出典：${B.W} ${pageOf(q)}　${esc(s[1])}`}
function filledPassage(q){
  const key=q.key||{};
  return (q.passage||[]).map(x=>Array.isArray(x)?x:[1,x]).map(([lv,t])=>`<p style="padding-left:${lv-1}em">${esc(t).replace(/⟦(.+?)⟧/g,(m,l)=>key[l]!=null?`<span class="fill"><small>${l}</small>${esc(key[l])}</span>`:m)}</p>`).join('');
}
function expHTML(q,i){
  if(q.type==='pick') return `<div class="exp"><p>どちらの立場を選んでもよい。(2)で，選んだ立場に合う根拠を選べば得点になる。</p></div>`;
  if(q.type==='link') return `<div class="exp"><h4>正解 ${q.ans<0?'（(1)が無解答のため採点できない）':cn(CIRC[q.ans])}${T.ans[i]==null?'　（無解答）':T.ans[i]===q.ans?'':'　あなたの解答 '+cn(CIRC[T.ans[i]])}</h4>${q.by.map((k,j)=>`<p>立場<span class="L">${'ab'[j]}</span>の根拠：${lab(q.O[k][0][1])}（${cn(CIRC[k])}）</p>`).join('')}<div class="src">${srcLine(q)}</div></div>`;
  const ok=T.ans[i]===q.ans;
  let h=`<div class="exp"><h4>正解 ${cn(CIRC[q.ans])}${T.ans[i]==null?'　（無解答）':ok?'':'　あなたの解答 '+cn(CIRC[T.ans[i]])}</h4>`;
  if(q.passage) h+=filledPassage(q);
  if(q.key&&q.yo) h+=`<p>${Object.entries(q.key).map(([l,t])=>`<span class="K">${l}</span>　<span class="fill">${wa(esc(t))}</span>`).join('<br>')}</p>`;
  if(q.why) q.why.forEach(([l,okk,t])=>{h+=`<p>${/[ア-エ]/.test(l)?`<span class="K">${l}</span>`:circ(l)}　${okk?'<span class="okk">正しい。</span>':'<span class="ng">誤り。</span>'}${wa(esc(t))}</p>`});
  if(q.pair) q.pair.forEach(([l,a,m,t])=>{h+=`<p><span class="K">${l}</span>　${esc(a)} → <span class="L">${m}</span>　<span style="color:var(--ink-sub)">${wa(esc(t))}</span></p>`});
  if(q.ord) h+=`<p>${q.ord.map(([l,y])=>`<span class="L">${l}</span>（${esc(y)}）`).join(' → ')}</p>`;
  if(q.exp) q.exp.forEach(([l,okk,right,wrong,tt])=>{
    const L=/[ア-エ]/.test(l)?`<span class="K">${l}</span>`:/[a-e]/.test(l)?`<span class="L">${l}</span>`:circ(l);
    h+= okk?`<p>${L}　<span class="okk">正しい。</span></p>`:(right==null?`<p>${L}　<span class="ng">誤り。</span>正しくは，${esc(tt)}</p>`:`<p>${L}　<span class="ng">誤り。</span>「${esc(wrong)}」ではなく「<span class="fill">${esc(right)}</span>」が正しい。<br><span style="color:var(--ink-sub)">${esc(tt).split(esc(right)).join('<span class="fill">'+esc(right)+'</span>')}</span></p>`);
  });
  if(q.type==='person') h+=`<p>この人物は <span class="fill">${esc(q.name)}</span>。</p>`;
  if(q.type==='match'||q.type==='pmatch'){
    const P=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]][q.ans];
    q.terms.forEach(([l,t],k)=>{h+=`<p><span class="K">${l}</span>　${esc(t)} → <span class="L">${'abc'[P[k]]}</span>　<span style="color:var(--ink-sub)">${esc(q.stmts[P[k]][1]).replace(/この人物/g,esc(t))}</span></p>`});
  }
  if(q.type==='order'){
    const idx=[0,1,2].sort((a,b)=>q.years[a]-q.years[b]);
    h+=`<p>${idx.map(k=>`<span class="L">${'abc'[k]}</span>（${q.years[k]}年）`).join(' → ')}</p>`;
  }
  if(q.ex) h+=`<p>${q.yo?wa(esc(q.ex)):esc(q.ex)}</p>`;
  const u=B.updates[q.s], upd=u&&!q.yo?`<p class="upd"><b>現在</b>${esc(u)}</p>`:'';
  return h+`${upd}<div class="src">${srcLine(q)}</div></div>`;
}
const QR=n=>`<span class="K">問1</span>～<span class="K">${n}</span>`;
const under=t=>esc(t).replace(/\{([a-f]):(.)([^}]*)\}/g,(m,l,a,r)=>`<span class="nb">${umark(l,true)}<span class="ul">${a}</span></span><span class="ul">${r}</span>`);
function scriptHTML(g,gi,pts){
  const {x,n}=g.lead, tail={none:'次の問い',talk:'次の会話文を読み，後の問い'}[x.F]||'これに関して，後の問い';
  let h=`<p class="dai"><span class="no">第<b>${gi+1}</b>問</span>${fmt(x.I+tail)}（${QR(n)}）に答えよ。（配点　${pts}）</p>`;
  if(x.F==='none') return h;
  if(x.F==='talk') return h+`<div class="talk lead-talk">${x.B.map(l=>`<p><span class="sp"><b>${l[0]}</b>：</span>${under(l.slice(2))}</p>`).join('')}</div>`;
  if(x.F==='plan') return h+`<div class="plan-fig">${x.B.map((l,k)=>{const [t,...it]=l.split('|');return `${k?'<div class="arw" aria-hidden="true"></div>':''}<div class="st"><div class="sh">${under(t)}</div><div class="si">${it.map(v=>`<p>・${under(v)}</p>`).join('')}</div></div>`}).join('')}</div>`;
  const para=x.F==='note'||x.F==='news';
  let up=false; // items sit one step to the right of the heading above them
  return h+`<div class="ptitle lead-memo-t" style="margin-left:2em">${esc(x.ft)}</div><div class="box ${para?'note':'memo'} lead-memo" style="margin-left:2em">${x.B.map(l=>{const c=l[0];if(/[Ⅰ-Ⅵ第「]/.test(c))up=true;const lv=para||/[Ⅰ-Ⅵ第「]/.test(c)?1:c==='〇'?(up?2:1):2;return `<p class="l${lv}">${under(l)}</p>`}).join('')}</div>`;
}
function leadHTML(g,gi,first,last,pts){
  if(!g.lead) return `<p class="dai"><span class="no">第<b>${gi+1}</b>問</span>次の問い（${QR(last-first+1)}）に答えよ。（配点　${pts}）</p>`;
  if(g.lead.x) return scriptHTML(g,gi,pts);
  const {L,items}=g.lead;
  const lines=items.map((it,k)=>L.lines[k].replace('${'+k+'}',`<span class="nb">${umark(String.fromCharCode(97+k),true)}<span class="ul">${esc(it.topic.slice(0,1))}</span></span><span class="ul">${esc(it.topic.slice(1))}</span>`));
  let h=`<p class="dai"><span class="no">第<b>${gi+1}</b>問</span>${fmt(L.intro)}（${QR(last-first+1)}）に答えよ。（配点　${pts}）</p>`;
  if(L.who) h+=`<div class="talk lead-talk">${lines.map((t,k)=>`<p><span class="sp"><b>${L.who[k%2]}</b>：</span>${t}</p>`).join('')}</div>`;
  else h+=`<div class="ptitle lead-memo-t" style="margin-left:2em">メモ</div><div class="box memo lead-memo" style="margin-left:2em">${lines.map(t=>`<p class="l1">○${t}</p>`).join('')}</div>`;
  return h;
}
const paperHTML=(html,first)=>`<div class="sw"><section class="paper${first?' first':''}">${first?'':'<div class="hd">公共<span class="mc">，</span>政治<span class="mc">・</span>経済</div>'}<div class="body">${html}</div><div class="ft"></div></section></div>`;
function renderTest(review){
  const n=T.qs.length;
  const starts=[]; T.groups.forEach(g=>{const f=T.qs.indexOf(g.qs[0]);g.qs.forEach(()=>starts.push(f))});
  T.groupStart=i=>starts[i];
  T.qno=[]; T.groups.forEach(g=>{let k=0;g.qs.forEach(q=>T.qno.push(q.type==='link'?k:++k))});
  app.innerHTML=`<div class="wrap"><div class="sheets">${paperHTML('<div class="fig"><div class="frame"><i id="fw" style="display:block"></i><i id="fe" style="display:block;width:1em"></i></div></div>',true)}</div></div>`;
  FW=Math.max(170,Math.min(360,Math.floor($('#fw').getBoundingClientRect().width/$('#fe').getBoundingClientRect().width*10)));
  // one long sheet for each 大問 first; it is cut into pages below, once the real heights are known
  const papers=T.groups.map((g,gi)=>{
    const first=T.qs.indexOf(g.qs[0]), last=first+g.qs.length-1, pts=T.pts.slice(first,last+1).reduce((a,b)=>a+b,0);
    return paperHTML((gi===0?`<h1 class="subj">公共<span class="c">，</span>政治<span class="c">・</span>経済</h1><div class="range"><span class="paren">(</span><span class="lab">解答番号</span><span class="abox" style="margin:0">1</span><span>～</span><span class="abox" style="margin:0">${n}</span><span class="paren">)</span></div>`:'')+leadHTML(g,gi,first,last,pts)+g.qs.map((q,k)=>qHTML(q,first+k,review)).join(''),gi===0);
  }).join('');
  app.innerHTML=`<div class="wrap"><div class="sheets">${review?resultHTML():''}${papers}</div>${sheetHTML(review)}</div>`;
  const W=(els,k)=>els.map(x=>x.getBoundingClientRect().width).reduce((m,x)=>Math.max(m,x),0);
  const jobs=[...app.querySelectorAll('.opts')].map(o=>{
    const fs=parseFloat(getComputedStyle(o).fontSize), rows=[...o.children].map(r=>[...r.querySelectorAll('.cell,.seg')]), w=[];
    if(rows[0].length>1) rows[0].forEach((_,j)=>{w[j]=W(rows.map(r=>r[j]).filter(Boolean))/fs});
    const wide=[...o.children].some(r=>r.scrollWidth>r.clientWidth+fs*.6)||o.scrollWidth>o.clientWidth+fs*.6;
    // printed rule: columns line up in every choice; a gap narrower than 2em is used only when 2em does not fit
    const n=w.length, sum=w.reduce((a,b)=>a+b,0), one=o.clientWidth/fs-2.1, col=o.children[0].clientWidth/fs-2.9;
    const gap=x=>n>1?Math.min(2,(x-sum)/(n-1)):2, g1=gap(col), g2=gap(one);
    return {o,rows,w,one,mode:n<2?(wide?'wrap':''):!wide&&g1>=1.95?'':g2>=.7?'one':'wrap',g:g2};
  });
  jobs.forEach(({o,rows,w,one,mode,g})=>{
    if(mode) o.style.gridTemplateColumns='minmax(0,1fr)';
    if(mode==='wrap'){o.classList.add('wrapall');
      if(w.length) [...o.children].forEach((r,k)=>{if(rows[k][0].parentNode===r){const s=document.createElement('span');s.className='ot cells';rows[k].forEach(c=>{c.classList.remove('ot');s.appendChild(c)});r.appendChild(s)}})}
    if(w.length) rows.forEach(r=>r.forEach((c,j)=>{const last=j===r.length-1;
      if(mode==='wrap'){if(w[j]<one)c.style.minWidth=w[j].toFixed(2)+'em';if(!last)c.style.marginRight='1.6em'}
      else if(!last){c.style.minWidth=w[j].toFixed(2)+'em';if(mode==='one')c.style.marginRight=(g-.02).toFixed(2)+'em'}}));
  });
  paginate(); bind(review); updBar(review); window.scrollTo(0,0);
}
// fill each page as the printed booklet does; a question is never split
function paginate(){
  const plan=[...app.querySelectorAll('.paper')].map(p=>{
    const fs=parseFloat(getComputedStyle(p).fontSize), body=p.querySelector('.body'), top=body.getBoundingClientRect().top, lim=(p.clientWidth/fs<45?150:p.classList.contains('first')?63:60)*fs;
    let start=top; const cuts=[]; const kids=[...body.children];
    kids.forEach((k,i)=>{const r=k.getBoundingClientRect(); if(i&&k.classList.contains('q')&&!k.classList.contains('sub')&&kids[i-1].classList.contains('q')&&r.bottom-start>lim){cuts.push(k);start=r.top}});
    return {sw:p.parentNode,cuts};
  });
  plan.forEach(({sw,cuts})=>{
    let after=sw;
    cuts.forEach((k,i)=>{const t=document.createElement('div');t.innerHTML=paperHTML('',false);const s=t.firstChild,b=s.querySelector('.body');
      let x=k;while(x&&x!==cuts[i+1]){const y=x.nextElementSibling;b.appendChild(x);x=y}
      after.after(s);after=s});
  });
  app.querySelectorAll('.paper').forEach((p,k)=>{const pn=150+k;p.classList.toggle('odd',pn%2===1);
    p.querySelector('.ft').innerHTML=`— <span class="d">${pn}</span> —<span class="code">(<span class="d">0602</span>—<span class="d">${pn}</span>)</span>`});
}
function sheetHTML(review){
  const rows=T.qs.map((q,i)=>`<tr><td class="no">${i+1}</td><td>${[1,2,3,4,5,6,7,8,9,0].map(d=>{const k=d===0?9:d-1;return `<button class="ov${T.ans[i]===k?' on':''}${review&&q.ans===k?' right':''}" data-i="${i}" data-k="${k}" aria-label="解答番号${i+1}に${d}をマーク" ${review?'disabled':''}>${d}</button>`}).join('')}</td></tr>`).join('');
  return `<aside class="ms" id="ms"><div class="mh"><span>解　答　用　紙</span><span id="msc" style="letter-spacing:0"></span></div><div class="scroll"><table><tr><th>解答<br>番号</th><th>解　　答　　欄</th></tr>${rows}</table></div></aside>`;
}
const marked=()=>T.ans.filter(a=>a!=null).length;
function tick(){
  if(!T||T.done) return;
  if(!document.hidden) T.sec++;
  paintClock(); if(T.sec%10===0) keep();
  if(T.limit&&T.sec===T.limit) timeUp();
}
function paintClock(){const el=$('#tm');if(!el)return;const left=T.limit-T.sec;el.textContent=T.limit?(left>=0?`残り ${mmss(left)}`:`超過 ${mmss(-left)}`):mmss(T.sec);el.classList.toggle('late',!!T.limit&&left<=300)}
function timeUp(){$('#cf').innerHTML=`<span class="stat">試験時間が終わりました。</span><button class="btn" id="no">延長して解く</button><button class="btn primary" id="yes">採点する</button>`;$('#no').onclick=()=>updBar(false);$('#yes').onclick=grade}
function updBar(review){
  clearInterval(timer);
  const name=T.kind==='yo'?`予想問題 第${T.no}回`:T.kind==='set'?`第${T.no}回`:'単元テスト';
  if(review){
    bar.innerHTML=`<span class="ttl">採点結果</span><span class="sp"></span><button class="btn ms-toggle" id="mst">解答用紙</button><button class="btn" id="home">表紙に戻る</button>`;
  }else{
    bar.innerHTML=`<span class="ttl">${name}</span><span class="stat" id="tm" role="timer"></span><span class="stat" id="mk"></span><span class="sp"></span><button class="btn ms-toggle" id="mst">解答用紙</button><span id="cf" class="confirm"><button class="btn" id="quit">中断</button><button class="btn primary" id="grade">採点する</button></span>`;
    paintClock(); timer=setInterval(tick,1000);
    $('#grade').onclick=()=>{const left=T.qs.length-marked();
      if(left>0){$('#cf').innerHTML=`<span class="stat">未マークが${left}問あります。採点しますか？</span><button class="btn" id="no">戻る</button><button class="btn primary" id="yes">採点する</button>`;$('#no').onclick=()=>updBar(false);$('#yes').onclick=grade}else grade()};
    $('#quit').onclick=()=>{keep();cfg.tab=T.kind;renderCover()};
    updMarks();
  }
  const ht=$('#home'); if(ht) ht.onclick=()=>{cfg.tab=T.kind;renderCover()};
  const mt=$('#mst'); if(mt) mt.onclick=()=>$('#ms').classList.toggle('open');
}
function updMarks(){const t=`${marked()}/${T.qs.length}`;const a=$('#mk');if(a)a.innerHTML='<i style="font-style:normal">マーク済 </i>'+t;const b=$('#msc');if(b)b.textContent=t}
function setAns(i,k){
  if(T.done||k>=T.qs[i].O.length) return;
  T.ans[i]=T.ans[i]===k?null:k;
  document.querySelectorAll(`#q${i} .opt`).forEach(el=>{const on=+el.dataset.k===T.ans[i];el.classList.toggle('sel',on);el.setAttribute('aria-pressed',on)});
  document.querySelectorAll(`.ov[data-i="${i}"]`).forEach(el=>el.classList.toggle('on',+el.dataset.k===T.ans[i]));
  updMarks(); keep();
}
function bind(review){
  if(review) return;
  app.querySelectorAll('.opt').forEach(el=>{el.onclick=()=>setAns(+el.dataset.i,+el.dataset.k);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setAns(+el.dataset.i,+el.dataset.k)}}});
  app.querySelectorAll('.ov').forEach(el=>el.onclick=()=>setAns(+el.dataset.i,+el.dataset.k));
}
const bump=(o,k,ok)=>{const v=o[k]=o[k]||[0,0];v[1]++;if(ok)v[0]++};
function grade(){
  clearInterval(timer); T.done=true;
  let c=0,pt=0; T.qs.forEach((q,i)=>{if(q.type==='pick')return;const ok=T.ans[i]===q.ans;if(ok){c++;pt+=T.pts[i];delete store.wrong[q.id]}else store.wrong[q.id]=1;
    bump(store.stat.f,fieldOf(q),ok);bump(store.stat.m,formOf(q),ok);if(hasFig(q)){store.stat.fig[1]++;if(ok)store.stat.fig[0]++}});
  T.correct=c; T.score=pt;
  const d=new Date(),ds=`${d.getMonth()+1}/${d.getDate()}`;
  if(T.kind==='yo'){const o=store.yo[T.no]||{n:0,best:0};store.yo[T.no]={sc:pt,d:ds,sec:T.sec,n:o.n+1,best:Math.max(o.best,pt)}}
  else if(T.kind==='set'){const s=pack(T);delete s.limit;delete s.kind;Object.assign(s,{sc:pt,d:ds});store.sets=store.sets.filter(x=>x.no!==T.no);store.sets.push(s);store.sets.sort((a,b)=>a.no-b.no);if(store.sets.length>30)store.sets.shift()}
  else [...new Set(T.qs.map(q=>q.chunk))].forEach(ch=>{const qq=T.qs.map((q,i)=>[q,i]).filter(([q])=>q.chunk===ch&&q.type!=='pick');const cc=qq.filter(([q,i])=>T.ans[i]===q.ans).length;(store.hist[ch]=store.hist[ch]||[]).push({c:cc,n:qq.length,d:ds});if(store.hist[ch].length>20)store.hist[ch].shift()});
  save(); ls.del(KEY+'-cur'); renderTest(true);
}
function resultHTML(){
  const n=T.qs.filter(q=>q.type!=='pick').length,c=T.correct,full=T.pts.reduce((a,b)=>a+b,0),score=T.kind!=='unit'?T.score:Math.round(c*100/n),bf={},bm={},fg=[0,0];
  T.qs.forEach((q,i)=>{if(q.type==='pick')return;const ok=T.ans[i]===q.ans;bump(bf,fieldOf(q),ok);bump(bm,formOf(q),ok);if(hasFig(q)){fg[1]++;if(ok)fg[0]++}});
  let f=0; const dai=T.groups.map((g,gi)=>{let a=0,b=0;g.qs.forEach((q,k)=>{b+=T.pts[f+k];if(T.ans[f+k]===q.ans)a+=T.pts[f+k]});f+=g.qs.length;return [gi,a,b]});
  const w=T.qs.map((q,i)=>[q,i]).filter(([q,i])=>q.type!=='pick'&&T.ans[i]!==q.ans);
  return sheet(`<div class="hd">採点結果</div><div class="body">
   <div class="score"><div class="big">${score}<small> 点／100点</small></div><div class="meta">正答 ${c}問 ／ ${n}問${T.kind!=='unit'?'':`（素点 ${T.score}／${full}）`}<br>解答時間 ${Math.floor(T.sec/60)}分${String(T.sec%60).padStart(2,'0')}秒${T.limit&&T.sec>T.limit?`（${mmss(T.sec-T.limit)}超過）`:''}</div></div>
   <div class="startrow" style="justify-content:flex-start;margin:0 0 1.4em"><button class="btn primary" id="retryW" ${w.length?'':'disabled'}>間違えた${w.length}問を解き直す</button><button class="btn" id="again">${T.kind==='yo'?'同じ回をもう一度解く':T.kind==='set'?'次の回を始める':'同じ条件で新しく出題'}</button><button class="btn" id="home2">表紙に戻る</button></div>
   ${T.kind!=='unit'?`<div class="ctl"><h3>大問別の得点</h3></div><table class="bd">${dai.map(([g,a,b])=>`<tr><td>第${g+1}問</td><td class="r">${a}／${b}点</td><td class="r"><span class="meter"><i style="width:${a/b*100}%"></i></span></td></tr>`).join('')}</table>`:''}
   <div class="ctl"><h3>分野別</h3></div><table class="bd">${meterRows(bf,k=>FIELDS[k])}</table>
   <div class="ctl"><h3>設問の型別</h3></div><table class="bd">${meterRows(bm,k=>FORMS[k])}${fg[1]?meterRows({x:fg},()=>'うち図・表・資料を読む問題'):''}</table>
   ${w.length?`<div class="ctl"><h3>間違えた問題と見直すページ</h3></div><table class="bd">${w.map(([q,i])=>`<tr><td><a href="#q${i}" data-go="${i}">解答番号${i+1}</a>　${esc(B.secs[q.s][1])}</td><td class="r">${pageOf(q)}</td></tr>`).join('')}</table>`:''}
   </div><div class="ft">— 結果 —</div>`,'odd');
}
document.addEventListener('click',e=>{
  if(!T||!T.done) return;
  const id=e.target.id, go=e.target.dataset&&e.target.dataset.go;
  if(go!=null){e.preventDefault();document.getElementById('q'+go).scrollIntoView()}
  if(id==='retryW'){const w=T.qs.filter((q,i)=>q.type!=='pick'&&T.ans[i]!==q.ans).map(q=>BYID.get(String(q.id)));startTest(null,0,w)}
  if(id==='again'){if(T.kind==='yo')startYo(T.no);else if(T.kind==='set')startSet();else{const p=pool();if(p.length)startTest(p,Math.min(cfg.count,p.length));else renderCover()}}
  if(id==='home2'){cfg.tab=T.kind;renderCover()}
});
document.addEventListener('visibilitychange',keep); addEventListener('pagehide',keep);
renderCover();
return {makeSet,startSet,startYo,setPool,begin,B,get T(){return T},store:()=>store,alike,metaOf,formOf,hasFig,grade};
}
