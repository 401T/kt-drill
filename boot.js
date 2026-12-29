// Opens the encrypted data, then starts the app. The key itself is never stored in readable form:
// the browser keeps a non-extractable CryptoKey in IndexedDB, so the app opens offline without asking again.
(async()=>{
const app=document.getElementById('app'),bar=document.getElementById('bar');
const db=()=>new Promise((ok,ng)=>{const r=indexedDB.open('kt-drill',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error)});
const idb=async(m,...a)=>{const d=await db();return new Promise((ok,ng)=>{const r=d.transaction('k',m==='get'?'readonly':'readwrite').objectStore('k')[m](...a);r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error)})};
const u8=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let sw='serviceWorker'in navigator?navigator.serviceWorker.register('sw.js').catch(()=>null):null;
let meta;
try{meta=await(await fetch('data/meta.json')).json()}catch(e){app.innerHTML='<div class="gate"><h1>確認テスト</h1><p>データを読み込めませんでした。通信できる場所で一度開いてください。</p></div>';return}
const open=async(key,name)=>{const b=new Uint8Array(await(await fetch('data/'+meta.files[name])).arrayBuffer());
  return crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:new TextEncoder().encode(name)},key,b.subarray(12))};
const derive=async pw=>{const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw.normalize('NFKC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:u8(meta.salt),iterations:meta.iterations},k,{name:'AES-GCM',length:256},false,['decrypt'])};
async function start(key){
  const raw=await open(key,'bank');
  const B=JSON.parse(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  const f=await open(key,'fonts'), n=new DataView(f).getUint32(0), dir=JSON.parse(new TextDecoder().decode(new Uint8Array(f,4,n)));
  await Promise.all(dir.map(async d=>{const ff=new FontFace(d.family,f.slice(4+n+d.at,4+n+d.at+d.len),d.desc);await ff.load();document.fonts.add(ff)}));
  bar.hidden=false; window.KT=startApp(B,{});
  if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});
}
let saved=null; try{saved=await idb('get',meta.salt)}catch(e){}
if(saved){try{await start(saved);return}catch(e){console.error(e)}}
app.innerHTML='<div class="gate"><h1>確認テスト</h1><form id="f"><label for="pw">パスワード</label><input id="pw" type="password" autocomplete="current-password" autocapitalize="off" required><button class="btn primary">開く</button><p id="m" role="status"></p></form></div>';
const m=document.getElementById('m');
document.getElementById('f').onsubmit=async e=>{e.preventDefault();m.textContent='確認しています…';
  let key; try{key=await derive(document.getElementById('pw').value);await open(key,'check')}catch(e){m.textContent='パスワードが違います。';return}
  m.textContent='問題を読み込んでいます…';
  try{await idb('put',key,meta.salt)}catch(e){}
  try{await start(key)}catch(e){console.error(e);m.textContent='読み込めませんでした。通信を確かめて，もう一度開いてください。'}};
})();
