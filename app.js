/* 화면과 편지. 학생용 사이트에서는 Firebase에, 체험판에서는 이 기기에만 저장한다.
   읽고 쓰는 권한은 서버 규칙(rules.json)이 검사하므로, 이 파일을 고쳐도 남의 편지는 읽을 수 없다. */
{
const $ = id => document.getElementById(id), V = Village;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const FB = { apiKey: 'AIzaSyDu0P-tYg3n9qoIHSnuy7PJ_Bed0EblHeU', authDomain: 'snow-letter-village.firebaseapp.com', databaseURL: 'https://snow-letter-village-default-rtdb.asia-southeast1.firebasedatabase.app', projectId: 'snow-letter-village', appId: '1:749832932182:web:61301e656dc6bb562124f7' };
const LIVE = location.hostname.endsWith('.github.io'), LOCAL = location.hostname === 'localhost', NET = LIVE || LOCAL; // LOCAL: 규칙 시험용
const K = o => Object.keys(o || {}), AN = K(V.ANIMALS), CO = K(V.COLORS), MAX = 280;
const LOOK = ['animal', 'skin', 'hair', 'hairC', 'top', 'topC', 'bottom', 'botC', 'scarf', 'scarfC', 'hat', 'hatC', 'pet'];
const bytes = t => [...t].reduce((n, c) => n + (c.charCodeAt(0) > 127 ? c.length * 2 : 1), 0); // 한글 2, 영어·숫자 1
const wait = ms => new Promise(r => setTimeout(r, ms)), shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('snow-village|' + s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const N1 = '눈 별 달 솔 꽃 콩 봄 숲 밤 빵 귤 감 구름 초코 우유 딸기'.split(' '), N2 = '송이 님이 돌이 순이 냥이 멍이 토끼 빛나 콩이 나래 방울 뭉치 둥이 누리 마루'.split(' ');
const TEXTS = ['올해 같은 반이어서 정말 좋았어. 내년에도 자주 인사하자!','모둠 활동 때 네가 먼저 도와줘서 든든했어. 고마워.','너랑 급식 먹으면서 얘기한 시간이 제일 재밌었어.','발표할 때 떨지 않는 모습이 정말 멋졌어!','코딩하다 막혔을 때 알려 줘서 고마워. 네 덕분에 완성했어.','늘 웃으면서 인사해 줘서 아침마다 기분이 좋았어.','체육대회 때 응원 소리 최고였어. 내년에도 부탁해!','겨울방학 따뜻하게 보내고 새 학년에 또 만나자.','네가 그린 그림 진짜 귀여웠어. 다음에 또 보여 줘.'];
const h = (a, b = 0) => { let x = (a * 374761393 + b * 668265263) | 0; x = (x ^ (x >>> 13)) * 1274126177; return (x ^ (x >>> 16)) >>> 0; };
const autoLook = i => { const p = (a, n) => a[h(i, n) % a.length]; return { animal: h(i, 1) % 2 ? 'person' : p(AN.slice(1), 2), skin: p(['a', 'b', 'c'], 3), hair: p(K(V.HAIRS), 4), hairC: p(['black', 'brown', 'tan', 'black', 'brown'], 5), top: p(K(V.TOPS), 6), topC: p(CO, 7), bottom: p(K(V.BOTTOMS), 8), botC: p(['navy', 'brown', 'black', 'cream', 'green'], 9), scarf: p(['none', 'scarf'], 10), scarfC: p(CO, 11), hat: p(['none', 'none', ...K(V.HATS)], 12), hatC: p(CO, 13), pet: h(i, 14) % 3 ? 'none' : p(AN.slice(1), 15) }; };
const TEACHER = { animal: 'person', skin: 'a', hair: 'pony', hairC: 'brown', top: 'knit', topC: 'sky', bottom: 'skirt', botC: 'navy', scarf: 'scarf', scarfC: 'pink', hat: 'none', hatC: 'red', pet: 'robot' };

/* ---------- 데이터 아끼기: 무료 요금제는 내려받기가 한 달 10GB라서 학생마다 한도를 둔다 ---------- */
const Use = { u: null, LIVE: 18e6, ALL: 32e6, // 학생 한 명의 한 달 한도: 친구 움직임 18MB, 모두 합쳐 32MB(240명이 다 써도 약 7.7GB)
  get() { const m = new Date().toISOString().slice(0, 7), who = 'village-use-' + (S.me || ''); if (this.k !== who) { this.k = who; try { this.u = JSON.parse(localStorage.getItem(who)); } catch (e) { this.u = null; } } if (!this.u || this.u.m !== m) this.u = { m, all: 0, live: 0 }; return this.u; }, // 노트북을 같이 써도 학생마다 따로 센다
  add(n, live) { const u = this.get(), k = this.k; u.all += n; if (live) u.live += n; clearTimeout(this.t); this.t = setTimeout(() => { try { localStorage.setItem(k, JSON.stringify(u)); } catch (e) {} }, 1000); },
  live() { const u = this.get(); return u.live < this.LIVE && u.all < this.ALL; }, ok() { return this.get().all < this.ALL; } };

/* ---------- 저장소: get(경로), patch({ 경로: 값 }) ---------- */
const DB = NET ? {
  uid: null, tok: null, rt: null,
  async start() {
    if (LOCAL) { this.uid = localStorage.uid || (localStorage.uid = (await (await fetch('/__auth')).json()).uid); return; }
    const load = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = `https://www.gstatic.com/firebasejs/10.12.5/firebase-${f}-compat.js`; s.onload = ok; s.onerror = no; document.head.append(s); });
    await load('app'); await Promise.all([load('auth'), load('database')]); firebase.initializeApp(FB); const au = firebase.auth(); await new Promise(r => { const off = au.onAuthStateChanged(() => { off(); r(); }); }); if (!au.currentUser) await au.signInAnonymously(); this.uid = au.currentUser.uid; this.rt = firebase.database();
  },
  async req(p, o) { const t = LOCAL ? this.uid : await firebase.auth().currentUser.getIdToken(), r = await fetch(`${LOCAL ? '' : FB.databaseURL}/${p}.json?auth=${t}`, o); if (r.status === 401 || r.status === 403) throw Object.assign(new Error('denied'), { denied: true }); if (!r.ok) throw new Error('net'); const x = await r.text(); Use.add(new Blob([x]).size + 700); return JSON.parse(x); },
  get(p) { return this.req(p); }, patch(o) { return this.req('', { method: 'PATCH', body: JSON.stringify(o) }); }
} : { // 체험판
  KEY: 'letter-village-3d-v3', uid: 'demo', tree: null,
  async start() { try { this.tree = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) {} if (!this.tree || !this.tree.stu) this.tree = this.seed(); },
  seed() { const t = { stu: {}, orn: { T: { T: {} } }, inbox: { T: {} }, sent: {}, cfg: {} }; let k = 0, n = 0; const all = [];
    for (let c = 1; c <= 8; c++) { const cl = '20' + c; t.stu[cl] = {}; t.orn[cl] = {}; for (let i = 1; i <= 30; i++, k++) { const s = cl + String(i).padStart(2, '0'); all.push(s); t.stu[cl][s] = { n: N1[k % 16] + N2[k % 15], l: JSON.stringify(autoLook(k)) }; } }
    all.concat('T').forEach((s, i) => { const m = 3 + h(i, 9) % 8, b = i - i % 30, c = s === 'T' ? 'T' : s.slice(0, 3); for (let q = 0; q < m; q++) { const f = all[(q % 4 === 3 ? b + 31 * q : b + (i + 3 + q * 7) % 30) % 240]; if (f === s || f === '20101' && q > 1 || (t.sent[f] || {})[s]) continue; const id = 'x' + n++, o = Pix.ids[h(i, q + 20) % 12]; ((t.inbox[s] = t.inbox[s] || {}))[id] = { f, o, c, t: 1.7e12 + n * 6e4, x: s === 'T' ? '선생님, 올해 정보 수업 정말 재미있었어요. 감사합니다!' : TEXTS[h(i, q + 40) % TEXTS.length] }; (t.orn[c][s] = t.orn[c][s] || {})[id] = o; (t.sent[f] = t.sent[f] || {})[s] = 1; } }); return t; },
  async get(p) { return JSON.parse(JSON.stringify(p.split('/').reduce((o, k) => o == null ? null : o[k] ?? null, this.tree))); },
  async patch(o) { for (const p in o) { const k = p.split('/'), z = k.pop(); let t = this.tree; for (const q of k) t = t[q] = t[q] || {}; if (o[p] === null) delete t[z]; else t[z] = o[p]; } try { localStorage.setItem(this.KEY, JSON.stringify(this.tree)); } catch (e) {} }
};
let ready = null; const boot = () => ready = ready || DB.start().catch(e => { ready = null; throw e; });

/* ---------- 상태 ---------- */
const S = { me: null, name: '', tea: false, stu: {}, orn: {}, sent: {}, cfg: {}, tlook: null };
let screen = 'title', town = '', draft = {}, set = {}, lite = false, timer = 0;
const mem = (k, v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem('v3' + k)); sessionStorage.setItem('v3' + k, JSON.stringify(v)); } catch (e) { return null; } };
try { set = JSON.parse(localStorage.getItem('village-set')) || {}; } catch (e) {} const keep = () => { try { localStorage.setItem('village-set', JSON.stringify(set)); } catch (e) {} };
const clsOf = id => id === 'T' ? 'T' : id.slice(0, 3), clsName = c => c === 'T' ? '' : `${c[0]}학년 ${+c.slice(1)}반`, home = () => S.me && S.me !== 'T' ? clsOf(S.me) : K(S.stu).sort()[0] || '';
const isH = id => id !== 'T' && id.endsWith('00'), SEATS = 30, pad = i => String(i).padStart(2, '0'), empty = id => !!((S.stu[clsOf(id)] || {})[id] || {}).e;
// 학년마다 1~8반, 반마다 1~30번 자리를 미리 만든다. 학생이 들어오면 그 자리에 이름이 붙는다. 번호 00은 담임선생님, e는 아직 빈 자리
function fix(stu) {
  const G = new Set(K(stu).map(c => c[0])); if (S.me && S.me !== 'T') G.add(S.me[0]); if (!G.size) G.add('2'); const off = S.cfg.off || {}, cs = new Set(K(stu)); G.forEach(g => { for (let i = 1; i <= 8; i++) cs.add(g + pad(i)); });
  cs.forEach(c => { const o = stu[c] = stu[c] || {}, t = o[c + '00']; if (!t || !t.n) o[c + '00'] = { ...t, n: '담임선생님' }; for (let i = 1; i <= SEATS; i++) { const q = c + pad(i); if (o[q] && !o[q].e) continue; if (off[q]) delete o[q]; else o[q] = { n: i + '번 친구', e: 1 }; } }); return stu;
}
const rawName = id => (((S.stu[clsOf(id)] || {})[id]) || { n: '친구' }).n, nameOf = id => id === 'T' ? '선생님' : isH(id) && !/선생님|쌤/.test(rawName(id)) ? rawName(id) + ' 선생님' : rawName(id), who = id => id === 'T' ? '선생님' : `${clsName(clsOf(id))} ${nameOf(id)}`;
const lookOf = id => { let l = null; try { l = JSON.parse(id === 'T' ? S.tlook : S.stu[clsOf(id)][id].l); } catch (e) {} const o = {}, d = id === 'T' ? TEACHER : autoLook(+id); LOOK.forEach(k => o[k] = l && typeof l[k] === 'string' ? l[k] : d[k]); return o; };
const person = id => ({ id, name: nameOf(id), ...lookOf(id) }), kids = c => K(S.stu[c]).sort(), orns = id => { const o = (S.orn[clsOf(id)] || {})[id] || {}; return K(o).sort().map(k => Pix.ids.includes(o[k]) ? o[k] : 'ball'); };
const wrote = id => !!S.sent[id], left = () => S.me === 'T' ? [] : kids(home()).filter(s => s !== S.me && !wrote(s)), free = () => S.me === 'T' || isH(S.me) || !left().length, need = () => { const L = left(), f = L.filter(s => !isH(s)).length, t = L.length > f; return f && t ? `친구 ${f}명과 담임선생님께` : t ? '담임선생님께' : `친구 ${f}명에게`; };
async function pull(all) { // 서버에서 새로 읽기. 바뀐 것이 있으면 true
  const c = [...new Set([town, home(), 'T'])].filter(Boolean), sc = all ? c.filter(x => x !== 'T') : [], got = await Promise.all([...c.map(x => x === 'T' && all && pull.n++ % 5 && S.orn.T ? S.orn.T : DB.get('orn/' + x)), ...sc.map(x => DB.get('stu/' + x))]), o = got.slice(0, c.length); let ch = false; // 전체 명단(240명)이 아니라 보고 있는 반만 읽는다
  const stu = all ? { ...S.stu } : null; sc.forEach((x, i) => { const v = got[c.length + i]; if (v) stu[x] = v; else delete stu[x]; }); if (stu) fix(stu);
  if (all) { const a = JSON.stringify(stu || {}); if (a !== JSON.stringify(S.stu)) { const nm = o => JSON.stringify(K(o).sort().map(k => [k, o[k].n])), n = nm((stu || {})[town] || {}) !== nm(S.stu[town] || {}); S.stu = stu || {}; ch = n ? 'town' : true; } }
  c.forEach((x, i) => { if (JSON.stringify(S.orn[x] || {}) !== JSON.stringify(o[i] || {})) { S.orn[x] = o[i] || {}; ch = ch || true; } }); return ch;
}
pull.n = 0; const fresh = async () => { if (NET && Date.now() - (fresh.t || 0) > 60000) { fresh.t = Date.now(); S.stu = fix(await DB.get('stu') || {}); } }; // 다른 반까지 전체 명단
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- 공통 화면 ---------- */
function toast(t) { $('toast').firstElementChild.textContent = t; $('toast').classList.add('on'); clearTimeout(timer); timer = setTimeout(() => $('toast').classList.remove('on'), 3600); }
let back = null;
function modal(title, html, wide, prev) { $('mBack').hidden = !prev; $('mBack').onclick = prev || null; if ($('modal').hidden) back = document.activeElement; V.stop(); $('toast').classList.remove('on'); $('mT').textContent = title; $('mB').innerHTML = html; $('mB').scrollTop = 0; $('modal').classList.toggle('wide', !!wide); $('modal').hidden = $('veil').hidden = false; $('mX').focus({ preventScroll: true }); }
function close() { $('modal').hidden = $('veil').hidden = true; back && back.blur && back.blur(); }
const on = (id, f) => { const e = $(id); if (e) e.onclick = f; }, busy = async (b, f) => { if (b.disabled) return; b.disabled = true; try { await f(); } finally { b.disabled = false; } };
$('mX').onclick = $('veil').onclick = close; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('modal').hidden) close(); });
const NO = '연결이 잘 안 돼요. 인터넷을 확인하고 다시 눌러 주세요.';
function show(s) { screen = s; $('title').hidden = s !== 'title'; $('dress').hidden = s !== 'dress'; $('hud').hidden = s !== 'play'; $('lite').hidden = s !== 'lite'; if (gl) { V.sleep(s === 'lite'); V.setMode(s === 'lite' ? 'title' : s); } if (s === 'play') hud(); mem('at', s); Live.go(); }
function hud() { if (!S.me) return; const L = kids(town).filter(s => s !== S.me), n = L.filter(wrote).length; $('progT').textContent = `${clsName(town)} ${n}/${L.length}`; $('progB').style.width = (L.length ? n / L.length * 100 : 0) + '%'; $('bMine').textContent = `내 편지 ${orns(S.me).length}`; near(V.near); }
function near(t) { $('near').hidden = !t; if (t) $('nearB').textContent = t.id === 'GATE' ? '다른 반 마을로 가기' : t.id === S.me ? '내 편지 읽기' : wrote(t.id) ? (free() ? `${t.name}에게 하나 더 쓰기` : '이미 편지를 썼어요') : `${t.name}에게 편지 달기`; }
function use() { const t = V.near; if (!t || !$('modal').hidden) return; t.id === 'GATE' ? travel() : t.id === S.me ? mine() : compose(t.id); }
const refresh = () => { if (gl) V.setLetters(orns); if (screen === 'lite') drawLite(); hud(); };
function rebuild() { if (gl) { V.setClass(kids(town).map(person)); if (!NET) V.setNpcs(kids(town).filter(s => s !== S.me && !isH(s)).filter((s, i) => i % 3 === 0).slice(0, 9).map(person)); else V.setNpcs([]); } Live.go(true); refresh(); }
async function move(c, at) { if (c !== town) { town = c; await pull(); if (gl) V.home(); rebuild(); } if (at) { document.body.classList.contains('touch') ? V.visit(at) : V.goTo(at); } }
async function travel(prev) { prev = typeof prev === 'function' ? prev : null; try { if (free()) await fresh(); } catch (e) {}
  if (!free()) { return modal('아직 갈 수 없어요', `<p style="margin-top:0">우리 반 친구 모두와 담임선생님께 편지를 쓰면 다른 반 마을 문이 열려요.<br>아직 ${need()} 더 써야 해요.</p><div class="row"><button class="go" id="gf">남은 사람 보기</button></div>`, 0, prev), on('gf', () => find(() => travel(prev))); }
  modal('마을 이동', `<p style="margin-top:0">어느 반 마을로 갈까요?</p><div class="menu" id="tv">${K(S.stu).sort().map(c => `<button data-id="${c}" ${c === town ? 'disabled' : ''}>${clsName(c)}${c === town ? ' · 여기' : ''}</button>`).join('')}</div>`, 0, prev);
  $('tv').onclick = async e => { const b = e.target.closest('button'); if (!b || b.disabled) return; try { await move(b.dataset.id); close(); toast(`${clsName(town)} 마을에 도착했어요`); } catch (x) { toast(NO); } };
}

/* ---------- 들어오기 ---------- */
async function attempt(k) { // 비밀번호 확인 전 시도를 기록한다(서버가 2초에 한 번, 30분에 8번으로 제한)
  if (!NET) return; const p = 'try/' + DB.uid, v = await DB.get(p); let n = 1; if (v && Date.now() - v.t < 1800000) { n = v.n + 1; if (n > 8) throw Object.assign(new Error(), { many: true }); const w = 2300 - (Date.now() - v.t); if (w > 0) await wait(Math.min(w, 2300)); }
  await DB.patch({ [p]: { k, n, t: { '.sv': 'timestamp' } } });
}
const lErr = t => { $('lErr').hidden = !t; $('lErr').textContent = t || ''; $('lTip').hidden = !!t; };
$('login').onsubmit = e => {
  e.preventDefault(); lite = (e.submitter && e.submitter.id === 'enterL') || !gl; const s = $('lSid').value.trim(), n = $('lName').value.replace(/\s/g, ''), p = $('lPin').value.trim();
  if (!/^[1-3]\d{4}$/.test(s)) return lErr('학번 5자리를 넣어 주세요. 예: 2학년 1반 1번은 20101'); if (!n) return lErr('이름을 넣어 주세요.'); if (!/^\d{4}$/.test(p)) return lErr('비밀번호는 숫자 4자리로 넣어 주세요.');
  lErr(''); busy($('enter'), async () => { const t = $('enter').textContent; $('enter').textContent = '들어가는 중'; $('enterL').disabled = true;
    try { await boot(); const k = NET ? await sha(s + p) : 'x'; await attempt(k); const c = s.slice(0, 3), o = { [`mem/${DB.uid}`]: { s, c, n, k }, [`pin/${s}`]: k, [`stu/${c}/${s}/n`]: n }; if (!NET) delete o[`pin/${s}`]; await DB.patch(o); $('lPin').value = ''; if (NET && p === FIRST) newPin(s, c, n); else await enter(s); }
    catch (x) { lErr(x.many ? '여러 번 틀려서 잠시 잠겼어요. 30분 뒤에 다시 해 주세요.' : x.denied ? '학번, 이름, 비밀번호를 다시 확인해 주세요. 비밀번호를 잊었다면 선생님께 말해 주세요.' : NO); }
    $('enter').textContent = t; $('enterL').disabled = false; });
};
const FIRST = '1234'; // 초기화 비밀번호: 이걸로 들어오면 새 비밀번호를 정해야 한다
function newPin(s, c, n) {
  modal('새 비밀번호 정하기', `<form id="pf"><p style="margin-top:0">1234는 모두가 아는 비밀번호예요. 나만 아는 비밀번호 4자리를 정해 주세요. 다음부터 이 비밀번호로 들어와요.</p><input type="password" id="pn" inputmode="numeric" maxlength="4" placeholder="새 비밀번호 4자리" aria-label="새 비밀번호 4자리" autocomplete="off"><p class="err" id="pe" role="alert"></p><div class="row"><button class="go" id="pg" type="submit">정하고 들어가기</button></div></form>`); $('pn').focus();
  $('pf').onsubmit = e => { e.preventDefault(); const p = $('pn').value.trim(), say = t => $('pe') && ($('pe').textContent = t); if (!/^\d{4}$/.test(p)) return say('숫자 4자리로 넣어 주세요.'); if (p === FIRST) return say('1234 말고 다른 숫자로 정해 주세요.'); say('');
    busy($('pg'), async () => { try { const k = await sha(s + p); await attempt(k); await DB.patch({ [`mem/${DB.uid}`]: { s, c, n, k }, [`pin/${s}`]: k }); close(); await enter(s); } catch (x) { say(x.many ? '여러 번 시도해서 잠시 잠겼어요. 30분 뒤에 다시 해 주세요.' : x.denied ? '처음 화면에서 다시 들어와 주세요.' : NO); } }); };
}
async function enter(id, at) {
  S.me = id; S.tea = id === 'T' || S.tea; [S.stu, S.cfg, S.tlook, S.sent] = (await Promise.all([DB.get('stu'), DB.get('cfg'), DB.get('tlook'), DB.get('sent/' + id)])).map((v, i) => v || (i === 2 ? null : {}));
  fix(S.stu); town = at && at.town && S.stu[at.town] ? at.town : home(); await pull(); S.name = nameOf(id); mem('me', id); mem('lite', lite);
  if (lite) { liteTab = 'f'; show('lite'); return drawLite(); }
  if (gl) V.setMe(person(id)); rebuild(); const has = id === 'T' ? S.tlook : S.stu[clsOf(id)][id].l;
  if (at) { show('play'); at.pos && V.pos(at.pos); } else if (!has || !NET) dress(); else { show('play'); first(); }
}
function first() { if (!set.seen3) { set.seen3 = 1; keep(); help(); } else if (S.me !== 'T' && orns(S.me).length) toast(`내 트리에 편지가 ${orns(S.me).length}통 있어요`); arrive(); }
async function leave() { close(); mem('me', null); mem('tea', null); Live.stop(); S.me = null; S.tea = false; S.sent = {}; draft = {}; mem("draft", {}); show("title"); try { await DB.patch({ [`mem/${DB.uid}`]: null, [`tmem/${DB.uid}`]: null }); } catch (e) {} }

/* ---------- 캐릭터 ---------- */
let edit = null, tabK = 0;
let dressed = false; function dress() { dressed = screen === 'play'; edit = person(S.me); V.setMe(edit); picks(); show('dress'); }
const face = o => { const u = V.portrait({ skin: 'a', hair: 'bob', hairC: 'brown', hat: 'none', scarfC: 'pink', ...o }); return u ? `<img alt="" src="${u}">` : ''; };
const TABS = [['캐릭터', 'animal', 'ANIMALS', 'skin', 'SKINS'], ['머리', 'hair', 'HAIRS', 'hairC', 'HAIRC'], ['상의', 'top', 'TOPS', 'topC', 'COLORS'], ['하의', 'bottom', 'BOTTOMS', 'botC', 'COLORS'], ['모자', 'hat', 'HATS', 'hatC', 'COLORS'], ['목도리', 'scarf', 'SCARFS', 'scarfC', 'COLORS'], ['펫', 'pet', 'ANIMALS']];
function picks() {
  const [n, key, src, ck, cs] = TABS[tabK], hu = edit.animal === 'person', colors = ck && (tabK > 0 || hu) && !(edit[key] === 'none' && key !== 'hair');
  $('dTabs').innerHTML = TABS.map((t, i) => `<button role="tab" data-i="${i}" aria-selected="${i === tabK}">${t[0]}</button>`).join('');
  const list = key === 'pet' ? ['none', ...AN.slice(1)] : K(V[src]), lab = v => v === 'none' ? '없음' : V[src][v].n || V[src][v], pic = v => key === 'animal' ? face({ animal: v, hair: edit.hair, hairC: edit.hairC }) : key === 'hair' ? face({ animal: 'person', skin: edit.skin, hair: v, hairC: edit.hairC }) : key === 'pet' && v !== 'none' ? face({ animal: v }) : key === 'hat' ? face({ ...edit, hat: v }) : '';
  $('dOpts').innerHTML = key === 'hair' && !hu ? '<p class="nt" style="grid-column:1/-1">머리 모양은 사람 캐릭터에서 고를 수 있어요.</p>' : list.map(v => `<button type="button" data-k="${key}" data-v="${v}" aria-pressed="${edit[key] === v}">${pic(v)}${lab(v)}</button>`).join('');
  $('dOpts').classList.toggle('txt', ['top', 'bottom', 'scarf'].includes(key)); $('dCol').hidden = !(colors && !(key === 'hair' && !hu)); if (ck) $('dCol').innerHTML = K(V[cs]).map(v => `<button type="button" data-k="${ck}" data-v="${v}" aria-pressed="${edit[ck] === v}" aria-label="${V[cs][v][0]}"><b style="background:${V[cs][v][1]}"></b></button>`).join('');
}
$('dTabs').onclick = e => { const b = e.target.closest('button'); if (b) { tabK = +b.dataset.i; picks(); } };
$('dress').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const { k, v } = b.dataset; edit[k] = v; V.setMe(edit); picks(); V.act.jump(); const f = $('dress').querySelector(`[data-k="${k}"][data-v="${v}"]`); f && f.focus({ preventScroll: true }); });
$('dRnd').onclick = () => { Object.assign(edit, autoLook(Math.random() * 1e6 | 0)); V.setMe(edit); picks(); V.act.jump(); };
$('dBack').onclick = () => { if (!dressed) return leave(); V.setMe(person(S.me)); show('play'); };
$('dressOk').onclick = e => busy(e.currentTarget, async () => { const o = {}; LOOK.forEach(k => o[k] = edit[k]); const l = JSON.stringify(o); try { await DB.patch({ [S.me === 'T' ? 'tlook' : `stu/${clsOf(S.me)}/${S.me}/l`]: l }); if (S.me === 'T') S.tlook = l; else S.stu[clsOf(S.me)][S.me].l = l; show('play'); first(); } catch (x) { toast(NO); } });
let arrT = 0; function arrive() { // 체험판에서만: 친구가 내 트리에 편지를 달아 주는 모습
  clearTimeout(arrT); if (NET) return; arrT = setTimeout(async () => { if (screen !== 'play') return; const c = clsOf(S.me), f = kids(home()).find(s => s !== S.me && !isH(s) && !((DB.tree.sent[s] || {})[S.me])); if (!f) return; const id = newId(); await DB.patch({ [`inbox/${S.me}/${id}`]: { f, o: 'heart', c, x: TEXTS[+f % TEXTS.length], t: Date.now() }, [`orn/${c}/${S.me}/${id}`]: 'heart', [`sent/${f}/${S.me}`]: 1 }); await pull(); refresh(); toast(`${nameOf(f)}님이 내 트리에 편지를 달았어요!`); }, 40000); }

/* ---------- 함께 접속한 친구 ---------- */
const Live = { ref: null, key: '', last: '', k: 0, a: '', t: 0,
  go(force) { if (!DB.rt) return; const want = screen === 'play' && S.me && !document.hidden && !S.cfg.nolive && Use.live() ? town : ''; if (want === this.key && !force) return; this.stop(); if (!want) return; this.key = want; try { DB.rt.goOnline(); const r = this.ref = DB.rt.ref('pos/' + want), my = r.child(DB.uid); my.onDisconnect().remove(); const f = s => { Use.add(190, 1); if (!Use.live()) { this.stop(); return toast('친구들 움직임은 잠시 쉬어요. 편지는 그대로 쓸 수 있어요'); } if (s.key !== DB.uid) this.put(s.key, s.val()); }; r.on('child_added', f); r.on('child_changed', f); r.on('child_removed', s => { delete this.v[s.key]; V.remote(s.key, null); }); this.last = ''; this.at = 0; this.t = setInterval(() => { if (Date.now() - this.at >= this.gap()) this.send(); }, 250); } catch (e) {} },
  gap() { const n = K(this.v).length; return n < 6 ? 1000 : n < 14 ? 1600 : 2500; }, // 사람이 많을수록 위치를 드물게 보낸다
  v: {}, seen: 0, again() { for (const u in this.v) this.put(u, this.v[u]); },
  put(uid, v) { this.v[uid] = v; const p = String(v).split('|'), sid = p[0]; if (sid === S.me) return; if (sid !== 'T' && (!(S.stu[clsOf(sid)] || {})[sid] || empty(sid))) { if (/^\d{5}$/.test(sid) && Date.now() - this.seen > 12000) { this.seen = Date.now(); setTimeout(() => tick(true), 1500); } return; } const o = person(sid); V.remote(uid, { sid, name: o.name, look: o, key: sid + LOOK.map(k => o[k]).join(), x: +p[1] || 0, z: +p[2] || 0, r: +p[3] || 0, a: p[4], k: p[5] }); },
  send(a) { if (!this.ref) return; if (a) { this.a = a; this.k = (this.k + 1) % 100; } const s = V.state(); if (!s) return; const v = [S.me, s[0].toFixed(1), s[1].toFixed(1), (s[2] % 6.283).toFixed(1), this.a, this.k].join('|'); if (v !== this.last) { this.last = v; this.at = Date.now(); this.ref.child(DB.uid).set(v).catch(() => { if (Date.now() - this.seen > 12000) { this.seen = Date.now(); tick(true); } }); } },
  stop() { clearInterval(this.t); for (const u in this.v) V.remote(u, null); this.v = {}; if (this.ref) { this.ref.off(); this.ref.child(DB.uid).remove().catch(() => {}); this.ref = null; DB.rt.goOffline(); } this.key = ''; } };
let beat = 0; const tick = async now => { if (!S.me || document.hidden || !['play', 'lite'].includes(screen) || !NET) return; beat++; if (!now && !Use.ok() && beat % 10) return; try { const n = orns(S.me).length; if (beat % 3 === 0) { S.cfg = await DB.get('cfg') || {}; Live.go(); } const ch = await pull(true); if (ch === 'town') rebuild(); else if (ch) { refresh(); Live.again(); } if (orns(S.me).length > n) toast('내 트리에 새 편지가 달렸어요!'); } catch (e) { if (e.denied && S.me && S.me !== 'T') { await leave(); lErr('선생님이 내보냈거나 비밀번호를 초기화했어요. 내 학번과 이름으로 다시 들어와 주세요.'); } } }; setInterval(tick, 60000);
document.addEventListener('visibilitychange', () => Live.go()); // 다른 탭을 보는 동안에는 받지 않는다

/* ---------- 편지 쓰기 ---------- */
const BAD = /시[1!ㅣ]*발|씨[1!]*발|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|지랄|ㅈㄹ|존나|ㅈㄴ|개새|새끼|닥쳐|꺼져|찐따|죽어|느금|엠창|미친[놈년]/;
function compose(id, prev, said) { prev = typeof prev === 'function' ? prev : null;
  if (wrote(id) && !free()) return modal('이미 편지를 썼어요', `<p style="margin-top:0">${esc(nameOf(id))}에게 하나 더 쓰려면 우리 반 친구 모두와 담임선생님께 먼저 써야 해요.<br>아직 ${need()} 더 써야 해요.</p><div class="row"><button class="go" id="gf">남은 사람 보기</button></div>`, 0, prev), on('gf', () => find());
  if (clsOf(id) !== home() && id !== 'T' && !free()) return travel(); const d = draft[id] = draft[id] || { orn: 'ball', text: '' };
  modal(`${who(id)}에게`, `<h3 style="margin-top:0">어떤 오너먼트를 달아 줄까요?</h3><div class="pick" id="orn">${Pix.ids.map(o => `<button type="button" data-o="${o}" aria-label="${Pix.NAMES[o]}" aria-pressed="${o === d.orn}"><img alt="" src="${Pix.url(o)}"></button>`).join('')}</div>
  <div class="paper"><textarea id="txt" aria-label="편지 내용" placeholder="고마웠던 일이나 응원하는 말을 써 주세요"></textarea><div class="ft"><span id="cnt"></span><span>${esc(nameOf(S.me))} 보냄</span></div></div><p class="err" id="err" role="alert"></p><div class="row">${free() ? '<button id="more">달고 하나 더 쓰기</button>' : '<button id="later">나중에 쓰기</button>'}<button class="go" id="send">트리에 달기</button></div>`, 0, prev); if (said) $('err').innerHTML = `<span style="color:#2c7a63">${esc(said)}</span>`;
  const t = $('txt'), c = () => { d.text = t.value; const n = bytes(t.value); $('cnt').textContent = `${n}/${MAX}바이트`; $('cnt').style.color = n > MAX ? '#b8402f' : ''; mem('draft', draft); }; t.value = d.text; t.oninput = c; c();
  $('orn').onclick = e => { const b = e.target.closest('button'); if (!b) return; d.orn = b.dataset.o; $('orn').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  const send = again => e => busy(e.currentTarget, async () => {
    const x = t.value.trim(); if (bytes(x) > MAX) return $('err').textContent = `조금만 줄여 주세요. ${bytes(x) - MAX}바이트가 넘었어요.`; if (x.length < 5) return $('err').textContent = '다섯 글자 이상 써 주세요.'; if (BAD.test(x.replace(/[\s.~!@^*_-]/g, ''))) return $('err').textContent = '친구가 속상할 수 있는 말이 있어요. 다른 말로 바꿔 주세요.';
    $('err').textContent = ''; const k = newId(), cl = clsOf(id), i = orns(id).length, had = free();
    try { await DB.patch({ [`inbox/${id}/${k}`]: { f: S.me, o: d.orn, x, t: Date.now(), c: cl }, [`orn/${cl}/${id}/${k}`]: d.orn, [`sent/${S.me}/${id}`]: (S.sent[id] || 0) + 1 }); } catch (z) { return $('err').textContent = z.denied ? '편지를 보낼 수 없어요. 처음 화면에서 다시 들어와 주세요.' : NO; }
    S.sent[id] = (S.sent[id] || 0) + 1; ((S.orn[cl] = S.orn[cl] || {})[id] = S.orn[cl][id] || {})[k] = d.orn; delete draft[id]; mem('draft', draft); hud(); if (again) { refresh(); return compose(id, prev, `${nameOf(id)}의 트리에 달았어요. 하나 더 써 보세요!`); } close();
    const done = () => { refresh(); toast(`${nameOf(id)}의 트리에 편지를 달았어요!`); if (!had && free()) finished(); }; if (screen === 'play' && V.near && V.near.id === id) V.hang(id, d.orn, i, done); else done();
  }); on('more', send(true)); on('later', close); $('send').onclick = send(false);
  if (!document.body.classList.contains('touch')) t.focus();
}
function finished() { setTimeout(() => { modal('우리 반 편지 완성!', `<div class="seal">${['star', 'gift', 'heart', 'bell', 'star'].map(o => `<img alt="" src="${Pix.url(o)}">`).join('')}</div><p style="text-align:center">우리 반 친구 모두와 담임선생님께 편지를 썼어요.<br>이제 다른 반 마을에도 가고, 같은 친구에게 또 쓸 수도 있어요!</p><div class="row"><button id="f1">우리 반에 있기</button><button class="go" id="f2">다른 반으로 가기</button></div>`); on('f1', close); on('f2', travel); if (screen === 'play') V.act.dance(); }, 900); }

/* ---------- 편지 읽기 ---------- */
const TOP = ['#8ec9ee', '#f4a6ba', '#7fcdb4', '#e9bf52', '#b9aeea'], arr = o => K(o).map(id => ({ id, ...o[id] })).filter(l => l.x).sort((a, b) => a.t - b.t);
let box = [];
async function mine() {
  modal('내 편지', '<p>편지를 가져오는 중이에요.</p>'); const n = orns(S.me).length;
  try { S.cfg = await DB.get('cfg') || {}; if (S.cfg.seal && S.me !== 'T') throw { denied: true }; box = arr(await DB.get('inbox/' + S.me)); }
  catch (e) { if (!e.denied) return modal('내 편지', `<p>${NO}</p>`); if (!S.cfg.seal || S.me === 'T') return modal('내 편지', '<p>비밀번호가 바뀌어 로그인이 풀렸어요. 처음 화면에서 다시 들어와 주세요.</p><div class="row"><button class="go" id="rl">다시 들어가기</button></div>'), on('rl', leave); return modal('내 편지', `<div class="seal">${orns(S.me).slice(0, 12).map(o => `<img alt="" src="${Pix.url(o)}">`).join('')}</div><p style="text-align:center">편지 ${n}통이 도착했어요.<br>선생님이 열어 주시면 읽을 수 있어요!</p>`); }
  box.length ? read(box.length - 1) : (modal('내 편지', '<p>아직 도착한 편지가 없어요. 친구에게 먼저 편지를 달아 볼까요?</p><div class="row"><button class="go" id="ff">친구 찾기</button></div>'), on('ff', find));
}
function read(i) {
  const L = box; i = (i + L.length) % L.length; const l = L[i], o = Pix.ids.includes(l.o) ? l.o : 'ball';
  modal('내 편지', `<div class="letter" style="--c:${TOP[i % 5]}"><img alt="${Pix.NAMES[o]}" src="${Pix.url(o)}"><p>${esc(l.x)}</p><div class="fr">${esc(who(l.f))} 보냄</div></div><div class="row" style="margin-top:14px"><button id="pv">이전</button><span class="pos">${i + 1} / ${L.length}</span><button id="nx">다음</button></div><div class="row" style="margin-top:10px"><button id="rp">답장 쓰기</button><button class="go" id="pdf1">PDF로 저장</button></div>`);
  on('pv', () => read(i - 1)); on('nx', () => read(i + 1)); on('pdf1', () => pdf([S.me], { [S.me]: L })); on('rp', () => compose(l.f, () => read(i)));
}
function find(prev) { prev = typeof prev === 'function' ? prev : null; // 안 쓴 친구를 먼저, 열 때마다 새로 섞어서
  const cs = K(S.stu).sort(), can = free(); modal('친구 찾기', `<div class="two"><select id="qc" aria-label="반">${(can ? cs : [home()]).map(c => `<option value="${c}" ${c === town ? 'selected' : ''}>${clsName(c)}</option>`).join('')}</select><input type="text" id="q" placeholder="이름 검색" aria-label="이름 검색"></div>${can ? '' : `<p class="nt">${need()} 더 쓰면 다른 반도 갈 수 있어요.</p>`}<div class="list" id="fl"></div>`, 1, prev);
  let L = []; const mix = () => { L = shuffle(['T', ...kids($('qc').value)].filter(s => s !== S.me)); draw(); }, card = p => `<button data-id="${p}">${face(person(p))}<span>${esc(nameOf(p))}</span></button>`, draw = () => { const q = $('q').value.trim(), A = L.filter(p => nameOf(p).includes(q)), a = A.filter(p => !wrote(p)), b = A.filter(wrote); $('fl').innerHTML = (a.length ? `<p class="sec">아직 안 쓴 사람 ${a.length}명</p>` + a.map(card).join('') : '') + (b.length ? `<p class="sec">편지를 쓴 사람 ${b.length}명</p>` + b.map(card).join('') : '') || '<p>찾는 이름이 없어요.</p>'; };
  $('q').oninput = draw; $('qc').onchange = mix; mix();
  $('fl').onclick = async e => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.id, c = $('qc').value; close(); if (screen === 'lite') { town = c; return visitLite(id); } try { await move(id === 'T' ? town : c, id); toast(document.body.classList.contains('touch') ? `${nameOf(id)}의 트리에 왔어요` : `${nameOf(id)}의 트리로 걸어가요`); } catch (x) { toast(NO); } };
}
function help(prev) { prev = typeof prev === 'function' ? prev : null; const t = document.body.classList.contains('touch'); modal('마을 규칙', `<ol class="rules"><li>친구의 트리를 찾아가 오너먼트를 고르고 편지를 써요. 한글로 ${MAX / 2}자쯤 쓸 수 있어요.</li><li>우리 반 친구 모두와 담임선생님께 쓰면 다른 반 마을에도 가고, 같은 친구에게 여러 번 쓸 수도 있어요.</li><li>아직 안 들어온 친구는 ‘5번 친구’처럼 번호로 보여요. 먼저 써 두면 들어왔을 때 읽을 수 있어요.</li><li>쓴 편지는 받은 친구와 선생님만 읽어요.</li><li>한 번 단 편지는 고칠 수 없어요. 친구가 읽고 웃을 수 있는 말만 써요.</li></ol><p class="nt">${t ? '왼쪽 조이스틱으로 걷고, 화면을 밀면 둘러봐요. 친구 찾기에서 이름을 누르면 그 트리 앞으로 바로 가요.' : '방향키나 WASD로 걷고, 트리 앞에서 F를 누르면 편지를 써요. 트리를 눌러도 그곳으로 걸어가요.'}</p><div class="row"><button class="go" id="ok">좋아요</button></div>`, 0, prev); on('ok', close); }
function menu() {
  const L = screen === 'lite'; modal('메뉴', `<div class="menu">${L ? '' : `<button id="m3">시간: ${V.TIMES[V.time].n}</button><button id="m4">도트 화면: ${V.pixel ? '켬' : '끔'}</button>`}<button id="m5">오르골: ${Music.on ? '켬' : '끔'}</button><button id="m2">마을 규칙</button><button id="m8">마을 이동</button>${gl ? `<button id="m9">${L ? '마을 걸어 다니기' : '간편하게 쓰기'}</button>` : ''}${S.me === 'T' ? '<button id="m6">교사용 화면</button>' : ''}<button id="m7">처음으로(나가기)</button></div><p class="nt">함께 쓰는 노트북이라면 끝나고 꼭 처음으로를 눌러 주세요.</p>`);
  on('m2', () => help(menu)); on('m3', () => { const k = K(V.TIMES); V.setTime(k[(k.indexOf(V.time) + 1) % 3]); set.time = V.time; keep(); $('m3').textContent = '시간: ' + V.TIMES[V.time].n; }); on('m4', () => { V.pixel = !V.pixel; set.sharp = !V.pixel; keep(); $('m4').textContent = '도트 화면: ' + (V.pixel ? '켬' : '끔'); }); on('m5', () => { Music.toggle(); $('m5').textContent = '오르골: ' + (Music.on ? '켬' : '끔'); }); on('m8', () => travel(menu)); on('m6', () => teacher(0)); on('m7', leave);
  on('m9', () => { close(); lite = !L; mem('lite', lite); if (lite) { liteTab = 'f'; show('lite'); drawLite(); } else { V.setMe(person(S.me)); rebuild(); show('play'); } });
}

/* ---------- 간편 모드: 걷지 않고 트리를 눌러 방문한다 ---------- */
let liteTab = 'f', liteOrder = [], liteKey = '';
function treeArt(cv, L) { // 도트 트리 그림
  cv.width = 104; cv.height = 116; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; const px = (a, b, w, hh, c) => { x.fillStyle = c; x.fillRect(a, b, w, hh); }; px(46, 98, 12, 12, '#94694f'); px(8, 108, 88, 6, '#e4f0fa');
  for (const [t, b, w0, w1] of [[62, 100, 14, 46], [38, 72, 9, 36], [16, 46, 2, 26]]) for (let y = t; y < b; y += 2) { const w = Math.round((w0 + (w1 - w0) * (y - t) / (b - t)) / 2) * 2; for (let i = -w; i < w; i += 2) px(52 + i, y, 2, 2, y > b - 5 ? ((i + y) % 6 ? '#ffffff' : '#dcebf8') : i < -w + 2 || i >= w - 2 ? '#3c8073' : (i * 3 + y * 5) % 14 ? '#4f9b8d' : '#5fae9d'); }
  x.drawImage(Pix.canvas('star'), 41, 0, 22, 22); L.slice(-20).forEach((o, i) => { const r = [[52, 84], [30, 88], [74, 88], [42, 62], [63, 62], [52, 40], [18, 91], [86, 91], [40, 86], [64, 86], [52, 58], [30, 66], [75, 66], [43, 45], [61, 45], [52, 28], [24, 84], [80, 84], [46, 74], [59, 74]][i]; x.drawImage(Pix.canvas(o), r[0] - 6, r[1] - 6); });
}
function drawLite() {
  if (screen !== 'lite') return; const c = town, L = kids(c).filter(s => s !== S.me); $('lTop').textContent = '눈 내리는 편지 마을'; $('lTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === liteTab)); const B = $('lBody');
  if (liteTab === 'm') { const n = orns(S.me).length; B.innerHTML = `<div class="one"><canvas class="big"></canvas><h2>${esc(nameOf(S.me))}의 트리</h2><p class="nt">편지 ${n}통이 달려 있어요</p><div class="row"><button class="go" id="lm">내 편지 읽기</button></div></div>`; treeArt(B.querySelector('canvas'), orns(S.me)); on('lm', mine); return; }
  if (liteTab !== 'f') { const id = liteTab; B.innerHTML = `<div class="one"><canvas class="big"></canvas><h2>${esc(nameOf(id))}의 트리</h2><p class="nt">편지 ${orns(id).length}통${wrote(id) ? ' · 내가 쓴 편지도 있어요' : ''}</p><div class="row"><button id="lb">목록으로</button><button class="go" id="lw">${wrote(id) ? (free() ? '하나 더 쓰기' : '이미 썼어요') : '편지 달기'}</button></div></div>`; treeArt(B.querySelector('canvas'), orns(id)); on('lb', () => { liteTab = 'f'; liteKey = ''; drawLite(); }); on('lw', () => compose(id)); return; }
  const key = c + L.length; if (key !== liteKey) { liteKey = key; liteOrder = shuffle(['T', ...L]); } const O = [...liteOrder.filter(s => !wrote(s)), ...liteOrder.filter(wrote)], n = L.filter(wrote).length;
  B.innerHTML = `<div class="bar">${clsName(c)} ${L.length}명 중 ${n}명에게 썼어요${c === home() && n === L.length && L.length ? '. 이제 다른 반에도 갈 수 있어요!' : ''}</div><div id="lGrid">${O.map(s => `<button data-id="${s}" class="${wrote(s) ? 'done' : ''}"><canvas></canvas>${esc(nameOf(s))}<small>${wrote(s) ? '썼어요' : '편지 ' + orns(s).length}</small></button>`).join('')}</div>`;
  $('lGrid').querySelectorAll('button').forEach(b => treeArt(b.firstChild, orns(b.dataset.id))); $('lGrid').onclick = e => { const b = e.target.closest('button'); if (b) visitLite(b.dataset.id); };
}
function visitLite(id) { liteTab = id; $('lite').scrollTop = 0; pull().then(drawLite).catch(() => {}); drawLite(); }
$('lTabs').onclick = e => { const b = e.target.closest('button'); if (b) { liteTab = b.dataset.t; liteKey = ''; drawLite(); } }; $('lMenu').onclick = menu;

/* ---------- 선생님 ---------- */
let tCls = '', TD = null;
const TM = location.hash === '#teacher'; if (NET) addEventListener('hashchange', () => location.reload()); // 주소 끝이 #teacher면 교사용: 학생 로그인 칸 없이 비밀번호만 받는다
$('tRow').hidden = NET && !TM; if (TM) { $('login').querySelectorAll('.in, #lTip, #sRow').forEach(e => e.hidden = true); $('tEnter').classList.add('go'); document.title = '편지 마을 교사용'; }
$('tEnter').onclick = () => { if (S.tea && S.me === 'T') return teacher(0); modal('교사용', '<form id="tf0"><input type="password" id="tpw" placeholder="교사용 비밀번호" aria-label="교사용 비밀번호" autocomplete="off"><p class="err" id="tpe" role="alert"></p><div class="row"><button class="go" id="tgo" type="submit">들어가기</button></div></form>'); $('tpw').focus(); $('tf0').onsubmit = e => { e.preventDefault(); const p = $('tpw').value.trim(); if (!p) return; $('tpe').textContent = ''; busy($('tgo'), async () => { try { await boot(); if (NET) { const k = await sha(p); await attempt(k); await DB.patch({ ['tmem/' + DB.uid]: k }); } S.tea = true; S.me = 'T'; mem('tea', 1); mem('me', 'T'); S.stu = fix(await DB.get('stu') || {}); S.tlook = await DB.get('tlook'); town = home(); S.sent = await DB.get('sent/T') || {}; await teacher(0); } catch (x) { $('tpe') && ($('tpe').textContent = x.many ? '여러 번 틀려서 잠시 잠겼어요. 30분 뒤에 다시 해 주세요.' : x.denied ? '비밀번호가 맞지 않아요.' : NO); } }); }; };
async function teacher(tab = 0) {
  if (!S.tea) return; try { const [stu, orn, sent, cfg] = await Promise.all(['stu', 'orn', 'sent', 'cfg'].map(p => DB.get(p))); S.cfg = cfg || {}; S.stu = fix(stu || {}); S.orn = orn || {}; TD = { sent: sent || {} }; } catch (e) { if (e.denied) { S.tea = false; mem('tea', null); mem('me', null); return $('tEnter').click(); } return modal('교사용 화면', `<p>${NO}</p>`); }
  const cs = K(S.stu).sort(); if (!cs.includes(tCls)) tCls = cs[0] || ''; const opts = (all) => (all ? '<option value="">모든 반</option>' : '') + cs.map(c => `<option value="${c}" ${c === tCls && !all ? 'selected' : ''}>${clsName(c)}</option>`).join('');
  const total = () => K(S.stu).reduce((n, c) => n + kids(c).filter(s => !isH(s) && !empty(s)).length, 0), swi = (id, t, d, v) => `<div class="sw"><p>${t}<small>${d}</small></p><button id="${id}" aria-pressed="${!!v}">${v ? '켬' : '끔'}</button></div>`;
  const body = [
    cs.length ? `<div class="two"><select id="tk" aria-label="반">${opts()}</select><button class="go" id="tv3">마을로 들어가기</button></div><p class="nt" id="tq"></p><table class="tb" id="tt"></table>` : '<p>아직 들어온 학생이 없어요. 학생이 학번과 이름을 넣고 들어오면 저절로 명단에 생겨요.</p>',
    `<p class="nt" style="margin-top:0">반마다 1~30번 자리가 있고, 학생이 들어오면 이름이 저절로 붙어요. 다른 학생이 들어왔거나 이름이 틀렸으면 관리를 눌러 주세요.</p>${cs.length ? `<select id="tk" aria-label="반">${opts()}</select>` : ''}<p class="nt" id="tq"></p><table class="tb" id="rt"></table>${swi('cl', '명단에 있는 학생만 들어오기', '켜면 새 학생은 못 들어와요. 우리 학생이 모두 들어온 다음 켜 주세요', S.cfg.closed)}<h3>한꺼번에 넣기</h3><p class="nt" style="margin-top:0">엑셀에서 학번과 이름 두 칸을 복사해 붙여 넣어 주세요. 담임선생님 이름은 번호 00으로 넣으면 바뀌어요(예: 20100 김하늘).</p><textarea class="names" id="tn" aria-label="학번과 이름" placeholder="20101 홍길동&#10;20102 김하늘&#10;20201 이바다"></textarea><p class="err" id="te" role="alert"></p><div class="row"><button class="go" id="ts">명단에 넣기</button></div>`,
    `<div class="two"><select id="tk" aria-label="반">${opts(1)}</select><input type="text" id="tf" placeholder="이름이나 내용 검색" aria-label="검색"></div><p class="nt" id="tq">편지를 가져오는 중이에요.</p><div class="log" id="tl"></div>`,
    `${swi('se', '편지 잠그기', '켜면 학생이 받은 편지를 읽을 수 없어요. 트리에 달린 개수는 보여요', S.cfg.seal)}${swi('nl', '친구 움직임 끄기', '켜면 걸어 다니는 친구가 안 보이고 데이터를 아껴요. 편지는 그대로 쓸 수 있어요', S.cfg.nolive)}<h3>받은 편지 PDF</h3><div class="two"><select id="tk" aria-label="반">${opts()}</select><button class="go" id="tp">반 전체 PDF 저장</button></div><p class="nt" id="pp" role="status"></p><h3>교사용 비밀번호 바꾸기</h3><div class="two"><input type="password" id="np" placeholder="새 비밀번호 4자 이상" aria-label="새 비밀번호" autocomplete="new-password"><button id="npb">바꾸기</button></div><p class="nt" id="npt" role="status">추측하기 어려운 비밀번호가 좋아요.</p>`][tab];
  modal('교사용 화면', `<div class="tabs" role="tablist">${['현황', '명단', '편지', '설정'].map((t, i) => `<button role="tab" aria-selected="${i === tab}" data-i="${i}">${t}</button>`).join('')}</div>${body}`, 1);
  $('mB').querySelector('.tabs').onclick = e => { const b = e.target.closest('button'); b && teacher(+b.dataset.i); };
  const flip = (id, k) => on(id, e => busy(e.currentTarget, async () => { const v = !S.cfg[k]; try { await DB.patch({ ['cfg/' + k]: v || null }); S.cfg[k] = v; $(id).setAttribute('aria-pressed', v); $(id).textContent = v ? '켬' : '끔'; } catch (x) { toast(NO); } }));
  if (tab === 0 && cs.length) {
    const r = () => { tCls = $('tk').value; const L = kids(tCls), row = L.map(s => { const m = TD.sent[s] || {}; return { s, got: orns(s).length, w: L.filter(q => q !== s && m[q]).length, all: K(m).length, inn: !!(S.stu[tCls][s].l || K(m).length) }; }).sort((a, b) => a.got - b.got || a.s - b.s); const st = row.filter(x => !isH(x.s) && !empty(x.s)); $('tq').textContent = `학생 ${st.length}명 · 편지 ${row.reduce((n, x) => n + x.got, 0)}통 · 다 쓴 학생 ${st.filter(x => x.w >= L.length - 1).length}명. 편지를 적게 받은 사람부터 보여요.`; $('tt').innerHTML = `<tr><th>학생</th><th>받음</th><th>우리 반에 씀</th><th></th></tr>` + row.map(x => `<tr><td>${isH(x.s) ? '' : +x.s.slice(3) + '번 '}${esc(nameOf(x.s))}</td><td class="${x.got < 3 ? 'lo' : ''}">${x.got}통</td><td>${x.w}/${L.length - 1}</td><td><button data-s="${x.s}">관리</button></td></tr>`).join(''); }; $('tk').onchange = r; r();
    $('tt').onclick = e => { const b = e.target.closest('button'); if (b) manage(b.dataset.s, 0); };
    on('tv3', async () => { town = tCls; close(); try { lite = !gl; await enter('T', { town: tCls }); } catch (x) { toast(NO); } });
  }
  if (tab === 1) {
    let pin = {}, lk = 0; const r = () => { if ($('tk')) tCls = $('tk').value; const L = tCls ? kids(tCls) : [], st = L.filter(q => !isH(q) && !empty(q)), gone = K(S.cfg.off || {}).filter(q => clsOf(q) === tCls && !L.includes(q)); $('tq').textContent = `${clsName(tCls)} ${st.length}명 들어옴 · 모두 ${total()}명`; $('rt').innerHTML = L.length ? '<tr><th>학번</th><th>이름</th><th>접속</th><th></th></tr>' + [...L, ...gone].sort().map(q => `<tr><td>${q}</td><td>${gone.includes(q) || empty(q) ? '' : esc(nameOf(q))}</td><td>${gone.includes(q) ? '없는 번호' : empty(q) ? '빈 자리' : pin[q] ? '들어옴' : '아직'}</td><td><button data-s="${q}">관리</button></td></tr>`).join('') : ''; };
    const box = $('rt'), look = async () => { if (document.hidden) return; try { const whole = !tCls || lk++ % 8 === 0, q = tCls, [a, b] = await Promise.all([DB.get(whole ? 'stu' : 'stu/' + q), DB.get('pin')]); if ($('rt') !== box || $('modal').hidden) return; const was = K(S.stu).sort().join(); S.stu = fix(whole ? a || {} : { ...S.stu, [q]: a || {} }); pin = b || {}; const now = K(S.stu).sort(); if (now.join() !== was) { if (!$('tk')) { if (!$('tn').value) return teacher(1); } else $('tk').innerHTML = now.map(c => `<option value="${c}" ${c === tCls ? 'selected' : ''}>${clsName(c)}</option>`).join(''); } r(); } catch (e) {} };
    if (!NET) kids(tCls || '').forEach(q => pin[q] = 1); if ($('tk')) $('tk').onchange = r; r(); look(); const tm = setInterval(() => $('rt') !== box || $('modal').hidden ? clearInterval(tm) : look(), 15000); // 15초마다 새로 들어온 학생을 보여 준다
    box.onclick = e => { const b = e.target.closest('button'); if (b) manage(b.dataset.s, 1); };
    flip('cl', 'closed'); on('ts', e => busy(e.currentTarget, async () => {
    const err = t => { $('te').textContent = t; }, up = {}, cnt = {}; let n = 0; for (const x of $('tn').value.split('\n').map(x => x.trim()).filter(Boolean)) { const m = x.match(/^([1-3]\d\d)(\d\d)[\s,]+(.+)$/); if (!m) return err(`이 줄을 읽지 못했어요: ${x.slice(0, 20)}`); const name = m[3].replace(/\s/g, '').slice(0, 12); up[`stu/${m[1]}/${m[1] + m[2]}/n`] = name; cnt[m[1]] = 1; n++; }
    if (!n) return err('명단을 넣어 주세요.'); try { await DB.patch(up); await teacher(1); toast(`${K(cnt).length}개 반 ${n}명을 넣었어요`); } catch (x) { err(NO); } })); }
  if (tab === 2) { let L = []; try { const [a, b] = await Promise.all([DB.get('inbox'), DB.get('hid')]); for (const [o, hid] of [[a, 0], [b, 1]]) for (const to in o || {}) arr(o[to]).forEach(l => L.push({ ...l, to, hid })); L.sort((x, y) => y.t - x.t); } catch (e) { $('tq') && ($('tq').textContent = NO); return; } if (!$('tl')) return;
    const r = () => { const c = $('tk').value, q = $('tf').value.trim(), F = L.filter(l => (!c || clsOf(l.to) === c) && (!q || (who(l.f) + who(l.to) + l.x).includes(q))); $('tq').textContent = `편지 ${F.length}통${F.length > 100 ? ' 중 최근 100통' : ''}`; $('tl').innerHTML = F.slice(0, 100).map(l => `<div class="${l.hid ? 'off' : ''}"><span><small>${esc(who(l.f))} → ${esc(who(l.to))}</small><p>${esc(l.x)}</p></span><button data-id="${esc(l.id)}">${l.hid ? '보이기' : '숨기기'}</button></div>`).join(''); }; $('tk').onchange = $('tf').oninput = r; r();
    $('tl').onclick = e => { const b = e.target.closest('button'); if (!b) return; busy(b, async () => { const l = L.find(x => x.id === b.dataset.id), v = { f: l.f, o: l.o, x: l.x, t: l.t, c: l.c }, c = clsOf(l.to); try { await DB.patch(l.hid ? { [`hid/${l.to}/${l.id}`]: null, [`inbox/${l.to}/${l.id}`]: v, [`orn/${c}/${l.to}/${l.id}`]: l.o } : { [`inbox/${l.to}/${l.id}`]: null, [`orn/${c}/${l.to}/${l.id}`]: null, [`hid/${l.to}/${l.id}`]: v }); l.hid = !l.hid; r(); } catch (x) { toast(NO); } }); }; }
  if (tab === 3) { flip('se', 'seal'); flip('nl', 'nolive'); on('tp', e => busy(e.currentTarget, async () => { const c = $('tk').value, say = t => $('pp') && ($('pp').textContent = t); say('편지를 가져오는 중이에요.'); try { const a = await DB.get('inbox') || {}, b = {}; kids(c).forEach(s => b[s] = arr(a[s])); await pdf(kids(c).filter(s => !empty(s) || b[s].length), b, say, clsName(c)); } catch (x) { say(NO); } })); on('npb', e => busy(e.currentTarget, async () => { const p = $('np').value.trim(); if (p.length < 4) return $('npt').textContent = '4자 이상으로 넣어 주세요.'; try { if (NET) { const k = await sha(p); await DB.patch({ tcode: k, ['tmem/' + DB.uid]: k }); } $('np').value = ''; $('npt').textContent = NET ? '바꿨어요. 다음부터 새 비밀번호로 들어와 주세요.' : '체험판에서는 비밀번호를 쓰지 않아요.'; } catch (x) { $('npt').textContent = NO; } })); }
}
async function moveSid(a, b, n) { // 학번을 바꾸면 트리, 받은 편지, 쓴 기록, 보낸 사람 표시를 모두 새 학번으로 옮긴다
  const ca = clsOf(a), cb = clsOf(b), [stu, orn, sent, inbox, hid] = (await Promise.all(['stu', 'orn', 'sent', 'inbox', 'hid'].map(p => DB.get(p)))).map(v => v || {}); if ((stu[cb] || {})[b]) return false;
  const me = (stu[ca] || {})[a] || {}, up = { [`stu/${cb}/${b}`]: me.l ? { n, l: me.l } : { n }, [`stu/${ca}/${a}`]: null, ['pin/' + b]: NET ? await sha(b + FIRST) : 'x', ['pin/' + a]: null };
  for (const [box, o] of [['inbox', inbox], ['hid', hid]]) { const v = {}; for (const id in o[b] || {}) if (o[b][id].f !== a) v[id] = o[b][id]; for (const id in o[a] || {}) v[id] = { ...o[a][id], c: cb }; up[`${box}/${b}`] = K(v).length ? v : null; up[`${box}/${a}`] = null; for (const to in o) if (to !== a && to !== b) for (const id in o[to]) if (o[to][id].f === a) up[`${box}/${to}/${id}/f`] = b; }
  { const v = {}; for (const id in up['inbox/' + b] || {}) v[id] = up['inbox/' + b][id].o; up[`orn/${cb}/${b}`] = K(v).length ? v : null; up[`orn/${ca}/${a}`] = null; } // 새 자리에 먼저 와 있던 편지와 합친다
  if (sent[a]) { const v = { ...sent[a] }; delete v[b]; up['sent/' + b] = K(v).length ? v : null; up['sent/' + a] = null; } for (const f in sent) if (f !== a && f !== b && sent[f][a]) { up[`sent/${f}/${b}`] = sent[f][a] + (sent[f][b] || 0); up[`sent/${f}/${a}`] = null; }
  await DB.patch(up); return true;
}
async function kick(s) { // 내보내기: 로그인과 이름을 지워 빈 자리로 돌린다. 받은 편지는 자리에 남고, 쓴 편지는 숨긴다
  const inbox = await DB.get('inbox') || {}, up = { [`stu/${clsOf(s)}/${s}`]: null, ['pin/' + s]: null, ['sent/' + s]: null }; for (const to in inbox) for (const id in inbox[to]) { const l = inbox[to][id]; if (l.f === s) { up[`inbox/${to}/${id}`] = null; up[`orn/${clsOf(to)}/${to}/${id}`] = null; up[`hid/${to}/${id}`] = l; } } await DB.patch(up);
}
function seat(s, tab, gone) { // 아직 아무도 없는 자리
  const c = clsOf(s), say = t => $('gt') && ($('gt').textContent = t); modal(`${clsName(c)} ${+s.slice(3)}번 자리`, gone ? `<p style="margin-top:0">없는 번호로 표시해서 마을에 트리가 보이지 않아요.</p><div class="row"><button class="go" id="g5">다시 자리 만들기</button></div><p class="nt" id="gt" role="status"></p>` : `<p style="margin-top:0">아직 아무도 들어오지 않았어요. 학생이 학번 ${s}로 들어오면 이름이 붙고, 그동안 온 편지도 읽을 수 있어요.</p><input type="text" id="gn" maxlength="12" placeholder="이름 미리 넣기(안 넣어도 돼요)" aria-label="이름"><div class="row"><button id="g5">없는 번호로 표시</button><button class="go" id="g0">이름 저장</button></div><p class="nt" id="gt" role="status">전학 등으로 비어 있는 번호는 없는 번호로 표시해 주세요. 그래야 학생들이 우리 반을 다 쓸 수 있어요.</p>`, 0, () => teacher(tab));
  on('g5', e => busy(e.currentTarget, async () => { try { await DB.patch({ ['cfg/off/' + s]: gone ? null : true }); await teacher(tab); } catch (x) { say(NO); } })); on('g0', e => busy(e.currentTarget, async () => { const n = $('gn').value.replace(/\s/g, ''); if (!n) return say('이름을 넣어 주세요.'); try { await DB.patch({ [`stu/${c}/${s}/n`]: n }); await teacher(tab); } catch (x) { say(NO); } }));
}
function manage(s, tab) {
  if (!(S.stu[clsOf(s)] || {})[s]) return seat(s, tab, 1); if (empty(s)) return seat(s, tab);
  const go = () => teacher(tab), c = clsOf(s), H = isH(s), say = t => $('gt') && ($('gt').textContent = t);
  modal(who(s), `<div class="two"><label class="nt">학번<input type="text" id="gs" inputmode="numeric" maxlength="5" value="${s}" ${H ? 'disabled' : ''}></label><label class="nt">이름<input type="text" id="gn" maxlength="12" value="${esc(rawName(s))}"></label></div><div class="row"><button class="go" id="g0">고친 내용 저장</button></div><p class="nt" id="gt" role="status"></p><h3>${H ? '담임선생님 입장' : '비밀번호와 내보내기'}</h3><p class="nt" style="margin-top:0">${H ? '받은 편지는 설정 탭의 반 전체 PDF에 함께 담겨요. 직접 들어와 읽게 하려면 비밀번호를 만들어 전해 주세요.' : '초기화하면 비밀번호가 1234가 되고, 1234로 들어오면 바로 새 비밀번호를 정해요. 다른 학생이 이 번호로 들어왔다면 내보내 주세요.'}</p><div class="row">${H ? '<button id="h1">비밀번호 만들기</button>' : '<button id="g1">1234로 초기화</button><button id="g2">내보내기</button>'}</div>`, 0, go);
  on('g0', e => busy(e.currentTarget, async () => { const n = $('gn').value.replace(/\s/g, '').slice(0, 12), b = $('gs').value.trim(); if (!n) return say('이름을 넣어 주세요.'); if (!/^[1-3]\d{4}$/.test(b) || (!H && isH(b))) return say('학번 5자리를 다시 확인해 주세요.'); if (b === s && n === rawName(s)) return say('바뀐 내용이 없어요.');
    try { if (b === s) { await DB.patch({ [`stu/${c}/${s}/n`]: n }); S.stu[c][s].n = n; $('mT').textContent = who(s); return say('이름을 고쳤어요. 다음부터 고친 이름으로 들어와야 해요.'); } if (!await moveSid(s, b, n)) return say(`${b}번은 이미 명단에 있어요.`); S.stu = fix(await DB.get('stu') || {}); tCls = clsOf(b); manage(b, tab); $('gt').textContent = `학번을 ${b}(으)로 옮겼어요. 비밀번호는 1234예요. 학생이 새 학번으로 다시 들어와야 해요.`; } catch (x) { say(NO); } }));
  on('g1', e => busy(e.currentTarget, async () => { try { await DB.patch({ ['pin/' + s]: NET ? await sha(s + FIRST) : 'x' }); say('비밀번호를 1234로 초기화했어요. 학생에게 바로 들어와 새 비밀번호를 정하라고 해 주세요.'); } catch (x) { say(NO); } }));
  let sure = 0; on('g2', e => busy(e.currentTarget, async () => { if (!sure++) { $('g2').textContent = '정말 내보내기'; return say('로그인이 풀리고 빈 자리가 돼요. 이 학생이 쓴 편지는 숨겨지고, 받은 편지는 자리에 남아요. 한 번 더 누르면 내보내요.'); } try { await kick(s); await teacher(tab); toast(S.cfg.closed ? '내보냈어요. 새 학생이 들어오려면 ‘명단에 있는 학생만 들어오기’를 꺼 주세요' : '내보냈어요. 이제 맞는 학생이 들어오면 돼요'); } catch (x) { say(NO); } }));
  on('h1', e => busy(e.currentTarget, async () => { const p = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000); try { await DB.patch({ ['pin/' + s]: NET ? await sha(s + p) : 'x', [`stu/${c}/${s}/n`]: rawName(s) }); say(`학번 ${s}, 이름 ${rawName(s)}, 비밀번호 ${p}. 이 비밀번호는 다시 볼 수 없으니 적어 두세요.`); } catch (x) { say(NO); } }));
}

/* ---------- PDF (페이지를 그림으로 그려 담는다) ---------- */
function wrap(x, t, w) { const out = []; for (const para of t.split('\n')) { let s = ''; for (const c of para) { if (x.measureText(s + c).width > w && s) { const k = s.lastIndexOf(' '); if (k > s.length * .5 && c !== ' ') { out.push(s.slice(0, k)); s = s.slice(k + 1) + c; } else { out.push(s); s = c.trim(); } } else s += c; } out.push(s); } return out; }
function pages(id, L) {
  const W = 1240, H = 1754, P = []; let c, x, ys;
  const page = first => { c = document.createElement('canvas'); c.width = W; c.height = H; x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#eaf4fb'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; for (let i = 0; i < 260; i++) x.fillRect(h(i, 1) % W, h(i, 2) % H, 8, 8); ys = [first ? 270 : 70, first ? 270 : 70, first ? 270 : 70];
    if (first) { x.fillStyle = '#2f6e9e'; x.fillRect(0, 0, W, 210); x.drawImage(V.face[id], 60, 30, 150, 150); x.fillStyle = '#fff'; x.font = 'bold 52px Galmuri11,sans-serif'; x.fillText(`${nameOf(id)}의 편지 트리`, 240, 104); x.font = '28px Galmuri11,sans-serif'; x.fillText(`${clsName(id.slice(0, 3))} 편지 ${L.length}통`, 240, 156); } P.push(c); };
  page(true); const cw = 360, gx = 20;
  L.forEach((l, i) => { x.font = '25px "Gowun Dodum",sans-serif'; const li = wrap(x, l.x, cw - 48), hh = 78 + li.length * 37 + 52; let k = ys.indexOf(Math.min(...ys)); if (ys[k] + hh > H - 50) { page(false); k = 0; } const X = 60 + k * (cw + gx), Y = ys[k];
    x.fillStyle = '#c3dbee'; x.fillRect(X - 3, Y - 3, cw + 6, hh + 9); x.fillStyle = '#fff'; x.fillRect(X, Y, cw, hh); x.fillStyle = TOP[i % 5]; x.fillRect(X, Y, cw, 38); x.drawImage(Pix.canvas(l.o), X + cw - 76, Y + 6, 65, 65); x.fillStyle = '#1e3550'; x.font = '25px "Gowun Dodum",sans-serif'; li.forEach((t, j) => x.fillText(t, X + 24, Y + 86 + j * 37)); x.fillStyle = '#2f6e9e'; x.textAlign = 'right'; x.font = '22px Galmuri11,sans-serif'; x.fillText(who(l.f) + ' 보냄', X + cw - 24, Y + hh - 20); x.textAlign = 'left'; ys[k] += hh + 26; });
  if (!L.length) { x.fillStyle = '#1e3550'; x.font = '30px Galmuri11,sans-serif'; x.fillText('아직 도착한 편지가 없어요.', 60, 330); }
  return P;
}
async function pdf(ids, box, say = toast, cls = '') { // box: { 학번: 편지 목록 }
  try {
    await Promise.all(['bold 52px Galmuri11', '28px Galmuri11', '25px "Gowun Dodum"'].map(f => document.fonts.load(f, ids.flatMap(i => (box[i] || []).map(l => l.x + nameOf(l.f))).join('') + ids.map(nameOf).join('') + '0123456789학년반선생님의편지트리통보냄아직도착한없어요'))); V.face = V.face || {};
    for (const id of ids) { const u = V.portrait(person(id)), im = new Image(); im.src = u || Pix.url('robot'); await im.decode(); V.face[id] = im; }
    const img = []; for (let i = 0; i < ids.length; i++) { say(`PDF 만드는 중 ${i + 1}/${ids.length}`); for (const c of pages(ids[i], box[ids[i]] || [])) img.push(new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .88))).arrayBuffer())); await new Promise(r => setTimeout(r)); }
    const en = new TextEncoder(), parts = []; let len = 0; const off = [], add = b => { b = typeof b === 'string' ? en.encode(b) : b; parts.push(b); len += b.length; }, obj = (n, s, bin) => { off[n] = len; add(`${n} 0 obj\n${s}`); if (bin) { add('stream\n'); add(bin); add('\nendstream'); } add('\nendobj\n'); };
    add('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${img.length}/Kids[${img.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`);
    img.forEach((b, i) => { const n = 3 + i * 3, q = `q 595 0 0 842 0 0 cm /I Do Q`; obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`); obj(n + 1, `<</Length ${q.length}>>`, q); obj(n + 2, `<</Type/XObject/Subtype/Image/Width 1240/Height 1754/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>`, b); });
    const x = len, N = off.length; add(`xref\n0 ${N}\n0000000000 65535 f \n` + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer<</Size ${N}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    const data = new Blob(parts, { type: 'application/pdf' }), filename = (ids.length > 1 ? cls + ' 편지 마을' : nameOf(ids[0]) + '의 편지 트리') + '.pdf'; window.lastPdf = data;
    const d = window.claude && claude.use ? await claude.use('downloads') : null;
    if (d) await d.save({ filename, data }); else if (!window.claude) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); } else return say('여기서는 파일을 저장할 수 없어요.');
    say('PDF를 저장했어요');
  } catch (e) { say('PDF 저장이 취소되었거나 실패했어요. 다시 눌러 주세요.'); }
}

/* ---------- 오르골: 징글벨 (1857, 저작권 만료) ---------- */
const Music = { on: false, n: 0, toggle() { this.on = !this.on; clearInterval(this.t); if (!this.on) return; this.c = this.c || new (window.AudioContext || webkitAudioContext)(); this.c.resume(); this.n = 0; let at = this.c.currentTime + .1; const seq = [[4,1],[4,1],[4,2],[4,1],[4,1],[4,2],[4,1],[7,1],[0,1.5],[2,.5],[4,4],[5,1],[5,1],[5,1.5],[5,.5],[5,1],[4,1],[4,1.5],[4,.5],[7,1],[7,1],[5,1],[2,1],[0,4]];
  this.t = setInterval(() => { while (at < this.c.currentTime + .6) { const [s, l] = seq[this.n++ % seq.length], o = this.c.createOscillator(), g = this.c.createGain(); o.type = 'triangle'; o.frequency.value = 523.25 * 2 ** (s / 12); g.gain.setValueAtTime(.09, at); g.gain.exponentialRampToValueAtTime(.0005, at + 1.1); o.connect(g).connect(this.c.destination); o.start(at); o.stop(at + 1.2); at += l * .36; } }, 150); } };

/* ---------- 터치 ---------- */
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch'); addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
{ const j = $('joy'), k = j.firstElementChild; let id = null; const mv = e => { const r = j.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 44, y = (e.clientY - r.top - r.height / 2) / 44; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } k.style.transform = `translate(${x * 36}px,${y * 36}px)`; V.input.x = x; V.input.z = y; V.input.touch = true; }; j.onpointerdown = e => { id = e.pointerId; j.setPointerCapture(id); mv(e); }; j.onpointermove = e => e.pointerId === id && mv(e); j.onpointerup = j.onpointercancel = () => { id = null; k.style.transform = ''; V.input.x = V.input.z = 0; }; }

/* ---------- 개발자 도구·우클릭 막기 (가리개일 뿐, 실제 보호는 서버 규칙이 한다) ---------- */
if (LIVE) { addEventListener('contextmenu', e => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); }); addEventListener('keydown', e => { const k = e.code; if (k === 'F12' || (e.ctrlKey || e.metaKey) && (e.shiftKey || e.altKey) && ['KeyI', 'KeyJ', 'KeyC', 'KeyK'].includes(k) || (e.ctrlKey || e.metaKey) && ['KeyU', 'KeyS'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); }

/* ---------- 시작 ---------- */
$('bFind').onclick = find; $('bMine').onclick = mine; $('bMenu').onclick = menu; $('bLook').onclick = dress; $('nearB').onclick = use;
for (const [b, a] of [['aJump', 'jump'], ['aHi', 'hi'], ['aBall', 'ball'], ['aDance', 'dance']]) $(b).onclick = e => { V.act[a](); e.currentTarget.blur(); };
$('kMore').onclick = e => { const v = $('keys').classList.toggle('on'); e.currentTarget.setAttribute('aria-expanded', v); set.keys = v; keep(); e.currentTarget.blur(); }; if (set.keys) $('kMore').click();
let gl = true; try { V.init($('cv'), $('labels'), { near, use, busy: () => !$('modal').hidden, act: a => Live.send(a), demo: () => !NET }); } catch (e) { gl = false; $('enter').hidden = true; $('enterL').classList.add('go'); }
if (gl) { if (set.time) V.setTime(set.time); if (set.sharp) V.pixel = false; }
draft = mem('draft') || {};
if (LOCAL) window.__t = { DB, Live, S };
(async () => {
  if (!NET) { await boot(); S.stu = fix(await DB.get('stu')); S.orn = DB.tree.orn; town = '201'; if (gl) { V.setClass(kids(town).map(person)); V.setLetters(orns); } $('lSid').value = '20101'; $('lName').value = nameOf('20101'); $('lPin').value = '0000'; $('lTip').textContent = '체험판이에요. 예시 학생으로 그대로 들어가 보세요'; }
  else if (gl) { V.setClass([]); V.setLetters(() => []); }
  document.fonts.load('bold 22px Galmuri11', '선생님마을이동').catch(() => {}).then(() => { if (screen === 'title' && gl) { V.setClass(kids(town).map(person)); V.setLetters(orns); } });
  if (NET) boot().catch(() => {});
  if (TM) { if (!mem('tea')) return $('tEnter').click(); try { await boot(); S.tea = true; S.me = 'T'; await teacher(0); } catch (e) { S.tea = false; $('tEnter').click(); } return; }
  const id = mem('me'); if (id) try { await boot(); S.tea = !!mem('tea'); lite = !!mem('lite') || !gl; await enter(id, { town: mem('town'), pos: mem('pos') }); } catch (e) { mem('me', null); S.me = null; show('title'); }
})();
addEventListener('pagehide', () => { if (S.me && screen === 'play') { mem('town', town); mem('pos', V.pos()); } });
}
