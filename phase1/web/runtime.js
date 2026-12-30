/* Act & Connect web runtime: a Firebase stand-in for window.claude, then the Artifact source (../src/act-connect.html)
   loaded and run in this page. Participants are signed in anonymously and enter with code + password;
   the researcher opens index.html?console and signs in with Google. Access rules: firestore.rules. */
(function(){
'use strict';
var CONF = { firebase: window.ACT_CONNECT_FIREBASE }, SRC = '../src/act-connect.html';
// text in the Artifact source that only makes sense on claude.ai
var SWAPS = [
[
"server_not_connected: 'Google Sheets 커넥터가 연결돼 있지 않습니다. claude.ai 설정의 커넥터에서 추가한 뒤 [다시 시도]를 누르세요.'",
"server_not_connected: '시트 연결(Apps Script)이 아직 설정되지 않았습니다. 운영 매뉴얼의 「배포판 시트 연결」을 마친 뒤 [다시 시도]를 누르세요.'"
],
[
"needs_reauth: 'Google Sheets 연결이 만료됐습니다. claude.ai 설정의 커넥터에서 다시 연결한 뒤 [다시 시도]를 누르세요.'",
"needs_reauth: '시트 연결(Apps Script)이 요청을 거절했습니다. 연결 주소와 비밀값을 확인한 뒤 [다시 시도]를 누르세요.'"
]
];
var CONSOLE = /(^|[?&])console(=|&|$)/.test(location.search.slice(1));
var fb = firebase.initializeApp(CONF.firebase, CONSOLE ? 'console' : 'participant'); // separate sign-ins per role
var auth = fb.auth(), fs = fb.firestore();
var state = { user: null, owner: false };
var readyResolve; var ready = new Promise(function(r){ readyResolve = r; });

/* ---------- sign-in ---------- */
function gate(html){ var g = document.getElementById('acGate'); if (!g) { g = document.createElement('div'); g.id = 'acGate'; document.body.appendChild(g); } g.innerHTML = html; }
function ungate(){ var g = document.getElementById('acGate'); if (g) g.remove(); }
function finish(u, owner){ state.user = u; state.owner = !!owner; ungate(); readyResolve(); }
function consoleGate(msg){
  gate('<div><h2>Act &amp; Connect · 연구자</h2><p>' + (msg || '구글 계정으로 로그인하세요') + '</p><button type="button" id="acSignIn">구글 계정으로 로그인</button></div>');
  document.getElementById('acSignIn').onclick = function(){ var p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    auth.signInWithPopup(p).catch(function(e){ consoleGate('로그인하지 못했습니다 (' + (e.code || e.message) + ')'); }); };
}
var started = false;
auth.onAuthStateChanged(function(u){
  if (started) return;
  if (!CONSOLE) { if (u) { started = true; finish(u, false); } else auth.signInAnonymously().catch(function(e){ gate('<div><h2>Act &amp; Connect</h2><p>연결하지 못했습니다. 잠시 뒤 새로고침해 주세요.</p></div>'); console.error(e); }); return; }
  if (!u || u.isAnonymous) { consoleGate(); return; }
  // researchers are listed only in firestore.rules: a researcher can read the response pool, nobody else can
  gate('<div><p>확인 중…</p></div>');
  fs.collection('pool').limit(1).get().then(function(){ started = true; finish(u, true); }, function(e){
    if (e && e.code !== 'permission-denied') { consoleGate('확인하지 못했습니다 (' + (e.code || e.message) + '). 새로고침해 주세요'); return; }
    gate('<div><h2>Act &amp; Connect · 연구자</h2><p>연구자로 등록되지 않은 계정입니다. 아래 UID를 보안 규칙에 추가해야 합니다.</p><p class="mono" id="acUid">' + u.uid + '</p><button type="button" id="acOut">다른 계정으로 로그인</button></div>');
    document.getElementById('acOut').onclick = function(){ auth.signOut(); }; });
});

/* ---------- db: the Artifact's document store on Firestore ----------
   Each document keeps its full JSON in _j (Firestore refuses nested arrays and undefined); top-level plain
   values are copied beside it so where()/orderBy() keep working. */
var KEY = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
function enc(d){ d = d == null ? {} : JSON.parse(JSON.stringify(d)); var o = { _j: JSON.stringify(d) };
  for (var k in d) { var v = d[k]; if (!KEY.test(k)) continue;
    if (v === null || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v.length <= 700)) o[k] = v; }
  return o; }
function dec(s){ if (!s.exists) return undefined; var x = s.data(); if (x && typeof x._j === 'string') { try { return JSON.parse(x._j); } catch (e) {} } if (x) delete x._j; return x; }
function err(e){ var c = (e && e.code) || ''; return { code: c === 'not-found' ? 'not_found' : c === 'permission-denied' ? 'forbidden' : c.replace(/-/g, '_') || 'error', message: (e && e.message) || String(e) }; }
function wrap(s){ var d = dec(s); return { id: s.id, exists: s.exists, data: function(){ return d === undefined ? undefined : JSON.parse(JSON.stringify(d)); }, metadata: {} }; }
function qsnap(q){ var docs = q.docs.map(wrap); return { docs: docs, size: docs.length, empty: !docs.length, metadata: {},
  docChanges: function(){ return q.docChanges().map(function(c){ return { type: c.type, doc: wrap(c.doc) }; }); } }; }
function docRef(path){ var r = fs.doc(path); return { id: r.id, path: path,
  get: function(){ return ready.then(function(){ return r.get(); }).then(wrap, function(e){ throw err(e); }); },
  set: function(d){ return ready.then(function(){ return r.set(enc(d)); }).catch(function(e){ throw err(e); }); },
  update: function(d){ return ready.then(function(){ return fs.runTransaction(function(tx){ return tx.get(r).then(function(s){
      if (!s.exists) throw { code: 'not-found', message: 'no doc' }; tx.set(r, enc(Object.assign({}, dec(s), JSON.parse(JSON.stringify(d))))); }); }); }).catch(function(e){ throw err(e); }); },
  delete: function(){ return ready.then(function(){ return r.delete(); }).catch(function(e){ throw err(e); }); },
  onSnapshot: function(next, bad){ var off = null, dead = false; ready.then(function(){ if (!dead) off = r.onSnapshot(function(s){ next(wrap(s)); }, function(e){ if (bad) bad(err(e)); }); });
    return function(){ dead = true; if (off) off(); }; },
  collection: function(c){ return colRef(path + '/' + c); } }; }
function colRef(path, mods){ mods = mods || [];
  function build(){ var q = fs.collection(path); mods.forEach(function(m){ q = q[m[0]].apply(q, m[1]); }); return q; }
  function more(m, a){ return colRef(path, mods.concat([[m, a]])); }
  return { path: path,
    doc: function(id){ return docRef(path + '/' + (id || fs.collection(path).doc().id)); },
    where: function(f, op, v){ return more('where', [f, op, v]); },
    orderBy: function(f, d){ return more('orderBy', [f, d || 'asc']); },
    limit: function(n){ return more('limit', [n]); },
    get: function(){ return ready.then(function(){ return build().get(); }).then(qsnap, function(e){ throw err(e); }); },
    onSnapshot: function(next, bad){ var off = null, dead = false; ready.then(function(){ if (!dead) off = build().onSnapshot(function(q){ next(qsnap(q)); }, function(e){ if (bad) bad(err(e)); }); });
      return function(){ dead = true; if (off) off(); }; } }; }
var db = { doc: docRef, collection: function(p){ return colRef(p); } };

/* ---------- user: participants carry no account id, so the page keys their run by code + password ---------- */
var user = { isOwner: function(){ return ready.then(function(){ return state.owner; }); },
  canEdit: function(){ return ready.then(function(){ return state.owner; }); }, can: async function(){ return null; },
  id: function(){ return ready.then(function(){ return state.owner ? state.user.uid : null; }); },
  me: function(){ return ready.then(function(){ return { id: state.owner ? state.user.uid : null, name: '', email: null }; }); } };

var downloads = { save: async function(r){ var blob = new Blob([r.data], { type: (r.mimeType || 'text/plain') + ';charset=utf-8' }); var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = r.filename; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000); return { status: 'saved' }; } };

/* ---------- mcp: the console's Google Sheets calls go to an Apps Script web app bound to the sheet ----------
   Its address and secret sit in sync/endpoint, which only the researcher can read. */
var mcp = { callTool: async function(server, tool, input){
  await ready; if (!state.owner) throw { code: 'not_granted' };
  var ep = null; try { var s = await fs.doc('sync/endpoint').get(); ep = dec(s); } catch (e) {}
  if (!ep || !ep.url || !ep.secret) throw { code: 'server_not_connected' };
  var res; try { res = await fetch(ep.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ secret: ep.secret, tool: tool, input: input }), redirect: 'follow' }); }
  catch (e) { throw { code: 'network', message: String(e && e.message || e) }; }
  var j = null; try { j = await res.json(); } catch (e) { throw { code: 'bad_response', message: 'HTTP ' + res.status }; }
  if (j && j.ok) return { payload: j.payload };
  if (j && j.error === 'forbidden') throw { code: 'needs_reauth' };
  throw { code: 'tool_error', message: (j && j.error) || 'HTTP ' + res.status }; } };
window.ActConnectWeb = { setSheetEndpoint: function(url, secret){ return ready.then(function(){ return fs.doc('sync/endpoint').set(enc({ url: url, secret: secret, updatedAt: Date.now() })); }); },
  signOut: function(){ return auth.signOut().then(function(){ location.reload(); }); } };

window.claude = { use: async function(n){ return ({ db: db, user: user, downloads: downloads, mcp: CONSOLE ? mcp : null })[n] || null; } };

/* ---------- load the Artifact source and run it in this page ---------- */
fetch(SRC, { cache: 'no-cache' }).then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function(t){
  SWAPS.forEach(function(w){ t = t.split(w[0]).join(w[1]); });
  var tpl = document.createElement('template'); tpl.innerHTML = t;
  Array.prototype.slice.call(tpl.content.childNodes).forEach(function(n){
    if (n.nodeName === 'TITLE') { document.title = n.textContent; return; }
    if (n.nodeName === 'SCRIPT') { var s = document.createElement('script'); s.textContent = n.textContent; document.body.appendChild(s); return; }
    document.body.appendChild(n); });
}).catch(function(e){ gate('<div><h2>Act &amp; Connect</h2><p>화면을 불러오지 못했습니다. 새로고침해 주세요.</p></div>'); console.error(e); });
})();
