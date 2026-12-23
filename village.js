/* 3D 마을: 복셀 모델, 캐릭터, 카메라, 이동. 화면(UI)과 편지 데이터는 app.js가 맡는다. */
const Pix = (() => {
  const PAL = { r:'#e0687a',R:'#b94a62',w:'#ffffff',g:'#5bb39a',G:'#3f8f7a',y:'#ffd966',Y:'#e0a93c',b:'#8ec9ee',B:'#4e93cc',p:'#f7a8bd',k:'#2a3a4e',n:'#b27d56',s:'#cfdce8',o:'#f4a24a' };
  const M = {
    ball:['....yyy....','....y.y....','...rrrrr...','..rrrrrrr..','.rwwrrrrrr.','.rwrrrrrrr.','.wwwwwwwww.','.rrrrrrrrr.','..rrrrrrR..','...rrrRR...','...........'],
    wreath:['...ggggg...','..gGgrgGg..','.ggg...ggg.','.gr.....gg.','.gg.....rg.','.gG.....gg.','.ggg...ggg.','..grRrRrg..','...rr.rr...','...r...r...','...........'],
    gift:['...pp.pp...','...p.p.p...','.bbbbpbbbb.','.BBBBpBBBB.','..bbbpbbb..','..bbbpbbb..','..ppppppp..','..bbbpbbb..','..bbbpbbB..','..BBBpBBB..','...........'],
    bell:['...rr.rr...','....rrr....','....yyy....','...ywyyy...','...ywyyy...','...yyyyY...','..yyyyyyY..','.yyyyyyyyY.','.YYYYYYYYY.','.....n.....','...........'],
    sock:['...wwwwww..','...wwwwww..','....rrrr...','....rrrr...','....wwww...','....rrrr...','..rrrrrr...','.rrrrrrR...','.wrrrrR....','..wRRR.....','...........'],
    snowman:['...kkkkk...','...kkkkk...','..kkkkkkk..','...wwwww...','...wkwkw...','...wwoww...','..bbbbbbb..','..wwwkwbw..','..wwwwwbw..','..wwwkwww..','...wwwww...'],
    cane:['...rrww....','..rrwwrr...','..ww..rr...','..rr..ww...','......ww...','......rr...','......rr...','......ww...','......ww...','......rr...','...........'],
    star:['.....y.....','.....y.....','....yyy....','.yyywyyyyy.','..yywyyyy..','...yyyyy...','...yyyyY...','..yyyYyyY..','..yY...Yy..','...........','...........'],
    heart:['...........','..rr...rr..','.rwrr.rrrr.','.wrrrrrrrr.','.rrrrrrrrr.','.rrrrrrrrr.','..rrrrrrR..','...rrrrR...','....rrR....','.....R.....','...........'],
    bunny:['..ww...ww..','..wp...pw..','..wp...pw..','..wwwwwww..','.wwwwwwwww.','.wwkwwwkww.','.wwkwwwkww.','.wpwwpwwpw.','.wwwwwwwww.','..wwwwwww..','...........'],
    robot:['.....p.....','.....s.....','.sssssssss.','.skkkkkkks.','.skbkkkbks.','bskbkkkbksb','bskkkkkkksb','.skkbbbkks.','.sssssssss.','..s.sss.s..','...........'],
    flake:['.....b.....','..b..b..b..','...b.b.b...','....bbb....','..b.bwb.b..','.bbbbwbbbb.','..b.bwb.b..','....bbb....','...b.b.b...','..b..b..b..','.....b.....']
  };
  const NAMES = { ball:'구슬',wreath:'리스',gift:'선물',bell:'종',sock:'양말',snowman:'눈사람',cane:'지팡이 사탕',star:'별',heart:'하트',bunny:'토끼',robot:'로봇',flake:'눈꽃' };
  const cache = {};
  function canvas(id) { // 1px 테두리를 둘러 어디에 달아도 잘 보이게
    if (cache[id]) return cache[id];
    const c = document.createElement('canvas'); c.width = c.height = 13; const x = c.getContext('2d'), m = M[id];
    const on = (i, j) => m[j] && m[j][i] && m[j][i] !== '.';
    for (let j = -1; j < 12; j++) for (let i = -1; i < 12; i++) {
      if (on(i, j)) x.fillStyle = PAL[m[j][i]];
      else if (on(i-1,j)||on(i+1,j)||on(i,j-1)||on(i,j+1)) x.fillStyle = 'bunny snowman robot flake'.includes(id) ? '#5d86ae' : '#fffaf0';
      else continue;
      x.fillRect(i + 1, j + 1, 1, 1);
    }
    return cache[id] = c;
  }
  const url = id => canvas(id).toDataURL();
  return { ids: Object.keys(M), NAMES, canvas, url };
})();

const Village = (() => {
  const T = THREE, $ = Math, TAU = $.PI * 2;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---------- 복셀 도형 ---------- */
  class Vox {
    constructor() { this.m = new Map(); }
    k(x, y, z) { return (x + 128) * 65536 + (y + 128) * 256 + z + 128; }
    set(x, y, z, c) { const k = this.k(x, y, z); c ? this.m.set(k, [x, y, z, c]) : this.m.delete(k); return this; }
    has(x, y, z) { return this.m.has(this.k(x, y, z)); }
    box(x0, x1, y0, y1, z0, z1, c, round = 0) {
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const e = (x === x0 || x === x1) + (y === y0 || y === y1) + (z === z0 || z === z1);
        if (round && e >= 4 - round) continue;
        this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
      } return this;
    }
    geo(s = .1) {
      const P = [], N = [], C = [], I = [], col = {}, F = [
        [1,0,0,[[1,0,1],[1,0,0],[1,1,0],[1,1,1]]], [-1,0,0,[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]],
        [0,1,0,[[0,1,1],[1,1,1],[1,1,0],[0,1,0]]], [0,-1,0,[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]],
        [0,0,1,[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]], [0,0,-1,[[1,0,0],[0,0,0],[0,1,0],[1,1,0]]]];
      for (const [x, y, z, c] of this.m.values()) {
        const k = col[c] || (col[c] = new T.Color(c));
        for (const [a, b, d, q] of F) {
          if (this.has(x + a, y + b, z + d)) continue;
          const i = P.length / 3;
          for (const v of q) { P.push((x + v[0] - .5) * s, (y + v[1]) * s, (z + v[2] - .5) * s); N.push(a, b, d); C.push(k.r, k.g, k.b); }
          I.push(i, i + 1, i + 2, i, i + 2, i + 3);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
    }
  }
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), glow = new T.MeshBasicMaterial({ vertexColors: true });
  const mesh = (g, m = mat, cast = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = m === mat; return o; };

  /* ---------- 캐릭터 ---------- */
  const ANIMALS = {
    person:{ n:'사람', fur:'#ffe0c8', lt:'#ffe0c8', in:'#f7a8bd' },
    bunny:{ n:'토끼', fur:'#ffffff', lt:'#ffffff', in:'#f7a8bd' }, hamster:{ n:'햄스터', fur:'#f2c58d', lt:'#fff8ee', in:'#f7a8bd' },
    puppy:{ n:'강아지', fur:'#f6e3c8', lt:'#ffffff', in:'#b07c52' }, robot:{ n:'로봇', fur:'#dfe8f1', lt:'#8ec9ee', in:'#f4a6ba' },
    cat:{ n:'고양이', fur:'#b9c6d3', lt:'#ffffff', in:'#f7a8bd' }, penguin:{ n:'펭귄', fur:'#41597a', lt:'#ffffff', in:'#f4a24a' },
    bear:{ n:'곰', fur:'#c39468', lt:'#f3dfc4', in:'#f3dfc4' }, fox:{ n:'여우', fur:'#f09a5c', lt:'#fff6ea', in:'#5b4238' } };
  const COLORS = { red:['빨강','#e0566a'], pink:['분홍','#f7b0c2'], butter:['노랑','#f6d06a'], green:['초록','#4fa58c'], sky:['하늘','#8ecbf0'], navy:['남색','#3d5c85'], lilac:['보라','#b9aeea'], brown:['갈색','#a87650'], cream:['크림','#fff0d6'], black:['검정','#3b4252'] };
  const SKINS = { a:['밝은 살구','#ffe6d3'], b:['살구','#fbd3b4'], c:['밀빛','#e8b58c'], d:['갈색','#b98058'], e:['진갈색','#8a5a3e'] };
  const HAIRC = { black:['검정','#38333f'], brown:['갈색','#7a4d33'], tan:['밝은 갈색','#b98556'], blond:['금발','#f0cd76'], pink:['분홍','#f4a6ba'], sky:['하늘','#8ecbf0'], silver:['은색','#d5dde6'], mint:['민트','#8fd9be'] };
  const HAIRS = { long:'긴 머리', pony:'묶은 머리', bob:'단발', twin:'양갈래', bun:'똥머리', short:'짧은 머리', side:'가르마', curly:'곱슬' };
  const TOPS = { santa:'산타 옷', coat:'코트', knit:'니트', school:'교복', hood:'후드티' }, BOTTOMS = { pants:'바지', skirt:'치마' };
  const SCARFS = { none:'없음', scarf:'목도리' }, HATS = { none:'없음', beanie:'털모자', santa:'산타 모자', ribbon:'리본', muff:'귀마개', crown:'눈꽃 왕관' };
  const col = (t, k, d) => (t[k] || t[d])[1], EYE = '#33302f', WH = '#ffffff', U = .07;
  const dark = (h, f) => '#' + new T.Color(h).multiplyScalar(f).getHexString();
  Vox.prototype.ell = function (cx, cy, cz, a, b, c, color, p = 2.5, ok) {
    for (let x = $.floor(cx - a); x <= cx + a; x++) for (let y = $.floor(cy - b); y <= cy + b; y++) for (let z = $.floor(cz - c); z <= cz + c; z++)
      if ($.abs((x - cx) / a) ** p + $.abs((y - cy) / b) ** p + $.abs((z - cz) / c) ** p <= 1 && (!ok || ok(x, y, z))) this.set(x, y, z, typeof color === 'function' ? color(x, y, z) : color);
    return this; };
  function headGeo(L) {
    const a = ANIMALS[L.animal] ? L.animal : 'bunny', A = { ...ANIMALS[a] }, v = new Vox(), hu = a === 'person', bot = a === 'robot', hatC = col(COLORS, L.hatC, 'red');
    if (hu) A.fur = A.lt = col(SKINS, L.skin, 'a');
    if (bot) v.box(-7, 7, 0, 12, -6, 6, A.fur, 2); else v.ell(0, 6, 0, hu ? 7 : 7.6, hu ? 6.2 : 6.6, hu ? 6.2 : 6.6, A.fur, 2.7);
    const front = (x, y) => { for (let z = 10; z > -2; z--) if (v.has(x, y, z)) return z; return null; };
    const pt = (x, y, c, out = 0) => { const z = front(x, y); if (z !== null) v.set(x, y, z + out, c); }, both = (x, y, c) => { pt(x, y, c); pt(-x, y, c); };
    if (bot) {
      for (let x = -5; x <= 5; x++) for (let y = 2; y <= 10; y++) if (!($.abs(x) === 5 && (y === 2 || y === 10))) pt(x, y, '#2b4668');
      for (const y of [5, 6, 7]) { both(3, y, '#8ff4ff'); both(2, y, '#8ff4ff'); } both(5, 4, '#f7a8bd'); both(4, 4, '#f7a8bd'); both(1, 4, '#8ff4ff'); pt(0, 3, '#8ff4ff');
      for (const s of [-1, 1]) v.box(s * 8, s * 8, 4, 8, -2, 2, '#8ec9ee', 1);
      if (!L.hat || L.hat === 'none') v.box(0, 0, 13, 15, 0, 0, '#9fb2c4').ell(0, 17, 0, 1.7, 1.7, 1.7, '#f4a6ba');
    } else {
      if (a === 'penguin') for (let x = -5; x <= 5; x++) for (let y = 1; y <= 8; y++) if (!($.abs(x) < 1 && y > 6) && !($.abs(x) === 5 && y > 7)) pt(x, y, WH);
      if (a === 'hamster') { for (let x = -5; x <= 5; x++) for (let y = 0; y <= 4; y++) pt(x, y, A.lt); for (const y of [9, 10, 11]) pt(0, y, '#d99c5c'); }
      if (a === 'fox') for (let y = 1; y <= 4; y++) for (let x = 3; x <= 7; x++) both(x, y, A.lt);
      if (a === 'puppy') for (let x = 2; x <= 5; x++) for (let y = 4; y <= 8; y++) pt(x, y, '#dcb48a');
      if (a === 'cat') for (const x of [-2, 0, 2]) for (const y of [10, 11]) pt(x, y, '#8596a8');
      if (a === 'bear' || a === 'puppy' || a === 'fox') v.ell(0, 3, 6, 2.9, 1.9, 1.7, A.lt, 2.2);
      for (const y of [4, 5, 6]) { both(3, y, EYE); both(4, y, EYE); } pt(-4, 6, WH); pt(3, 6, WH);
      both(5, 3, '#fba9b8'); both(6, 3, '#fba9b8'); 
      if (a === 'penguin') v.box(-1, 1, 3, 4, 6, 8, A.in).set(-1, 4, 8, null).set(1, 4, 8, null);
      else if (hu) { both(2, 3, '#b5656a'); both(1, 2, '#b5656a'); pt(0, 2, '#b5656a'); }
      else { const n = a === 'bear' || a === 'puppy' || a === 'fox' ? EYE : '#ef8fa6'; for (const x of [-1, 0, 1]) pt(x, 4, n); both(1, 2, '#c9808c'); pt(0, 3, '#c9808c'); }
      for (const s of [-1, 1]) {
        const bx = (x0, x1, y0, y1, z0, z1, c, r) => v.box($.min(s * x0, s * x1), $.max(s * x0, s * x1), y0, y1, z0, z1, c, r);
        if (a === 'bunny') { bx(2, 5, 12, 20, -1, 0, A.fur, 2); bx(3, 4, 13, 18, 0, 0, A.in); }
        if (a === 'hamster' || a === 'bear') { v.ell(s * 5.5, 11.6, 0, 2.7, 2.7, 1.2, A.fur, 2); v.ell(s * 5.5, 11.6, 1, 1.6, 1.6, .6, A.in, 2); }
        if (a === 'cat' || a === 'fox') for (let i = 0; i < 5; i++) { bx(3 + (i >> 1), 7 - (i * .7 | 0), 11 + i, 11 + i, -1, 0, a === 'fox' && i > 2 ? A.in : A.fur); if (i < 3) bx(4, 5, 11 + i, 11 + i, 0, 0, A.in); }
        if (a === 'puppy') bx(7, 8, 2, 10, -2, 1, A.in, 2);
      }
    }
    if (hu) {
      const h = L.hair in HAIRS ? L.hair : 'bob', hc = col(HAIRC, L.hairC, 'brown'), hd = dark(hc, .82), tone = (x, y, z) => (x * 2 + z) % 7 === 0 ? hd : hc;
      const part = { long: 1, pony: 1, bun: 1 }[h], low = { short: 5, side: 4, curly: 4 }[h] ?? (h === 'long' || h === 'bob' ? -9 : 2);
      const fr = x => part ? 11.2 - $.abs(x) * .75 : h === 'side' ? 7.5 + (x + 3) * .45 : h === 'short' ? 8.4 + ($.abs(x) % 2) : h === 'curly' ? 8.2 : 7.6;
      v.ell(0, 6.6, -.4, 8, 7.3, 7.2, tone, 2.5, (x, y, z) => (z < 2 || y > fr(x) || $.abs(x) > (y < 7 ? 6 : 9)) && (y >= low || z < -3 && y > 1) && !(low > 0 && z >= 1 && y < 6));
      if (h === 'long') { v.box(-6, 6, -7, 4, -6, -4, tone, 2); for (const s of [-1, 1]) v.box($.min(s * 6, s * 7), $.max(s * 6, s * 7), -5, 5, -4, 1, tone, 2); }
      if (h === 'bob') for (const s of [-1, 1]) v.box($.min(s * 6, s * 7), $.max(s * 6, s * 7), -1, 5, -4, 2, tone, 2);
      if (h === 'pony') { v.box(-1, 1, 8, 10, -9, -8, col(COLORS, L.scarfC, 'pink')); v.ell(0, 8, -10, 2.8, 2.8, 2, tone, 2); v.ell(0, 2, -10, 2.3, 7, 1.9, tone, 2); }
      if (h === 'twin') for (const s of [-1, 1]) { v.box(s * 8, s * 8, 5, 7, -2, 0, col(COLORS, L.scarfC, 'pink')); v.ell(s * 10, 2.5, -1, 2.4, 5.4, 2.3, tone, 2); }
      if (h === 'bun' && L.hat !== 'beanie' && L.hat !== 'santa') v.ell(0, 15, -1, 3.6, 2.9, 3.6, tone, 2.2);
      if (h === 'curly') for (let i = 0; i < 17; i++) { const q = i * 2.4, r = i < 11 ? 6.6 : 3.4, y = i < 11 ? 9 + (i % 3) * 1.2 : 13; v.ell($.sin(q) * r, y, $.cos(q) * r * .85 - .5, 2.5, 2.4, 2.5, tone, 2); }
    }
    const hat = L.hat;
    if (hat === 'beanie' || hat === 'santa') {
      v.ell(0, 8, 0, 8.6, 7.8, 7.9, (x, y) => hat === 'beanie' && (x + 20) % 3 === 0 ? dark(hatC, .85) : hatC, 2.5, (x, y) => y >= 11); v.ell(0, 10, 0, 9, 1.6, 8.3, WH, 2.6);
      if (hat === 'beanie') v.ell(0, 17.4, 0, 2.6, 2.4, 2.6, WH, 2); else { v.ell(2, 15, 0, 4.4, 2.6, 3.4, hatC, 2); v.ell(6, 15.5, 0, 3.2, 1.7, 2, hatC, 2); v.ell(9, 13.6, 0, 2.2, 2.2, 2.2, WH, 2); }
    }
    if (hat === 'ribbon') { for (const s of [-1, 1]) v.ell(s * 2.8, 14, 2, 2.4, 2.2, 1.2, hatC, 2); v.box(0, 0, 13, 15, 1, 3, dark(hatC, .8)); }
    if (hat === 'muff') { for (let i = 0; i <= 24; i++) { const q = i / 24 * $.PI; v.set($.round($.cos(q) * 8.6), $.round(5 + $.sin(q) * 9.4), 0, hatC).set($.round($.cos(q) * 8.6), $.round(5 + $.sin(q) * 9.4), 1, hatC); } for (const s of [-1, 1]) v.ell(s * 9, 5, 0, 1.7, 3.3, 3.3, WH, 2.2); }
    if (hat === 'crown') { for (let i = 0; i < 40; i++) { const q = i / 40 * TAU, x = $.round($.sin(q) * 5), z = $.round($.cos(q) * 4.4); v.box(x, x, 13, 14 + (i % 5 === 0 ? 2 : 0), z, z, i % 5 ? '#bfe3fa' : WH); } v.set(0, 14, 5, '#f4a6ba'); }
    return v.geo(U);
  }
  function makeChar(o) {
    const L = { ...o }, a = L.animal = ANIMALS[L.animal] ? L.animal : 'bunny', skin = a === 'person' ? col(SKINS, L.skin, 'a') : ANIMALS[a].fur;
    const c = col(COLORS, L.topC, 'red'), d = dark(c, .72), b = col(COLORS, L.botC, 'navy'), sk = L.bottom === 'skirt', sc = L.scarf === 'scarf' ? col(COLORS, L.scarfC, 'pink') : null, root = new T.Group(), body = new T.Group(); root.add(body);
    const t = new Vox(), tp = L.top in TOPS ? L.top : 'coat';
    for (let y = 0; y <= 8; y++) { const w = 4.9 - y * .14, k = 3.7 - y * .08; for (let x = -5; x <= 5; x++) for (let z = -4; z <= 4; z++) { if ($.abs(x / w) ** 2.6 + $.abs(z / k) ** 2.6 > 1) continue; const f = z >= 3 || z === 2 && !($.abs(x / w) ** 2.6 + $.abs(3 / k) ** 2.6 <= 1); let q = c;
      if (tp === 'santa') q = y === 0 || y === 8 ? WH : y === 3 ? (f && $.abs(x) < 2 ? '#ffd966' : '#3a3a46') : f && x === 0 && y > 3 ? WH : c;
      if (tp === 'coat') q = y === 8 ? WH : y === 0 ? d : f && $.abs(x) === 1 && y % 3 === 2 ? '#fff6de' : f && x === 0 ? d : c;
      if (tp === 'knit') q = y === 0 || y === 8 ? d : y === 4 || y === 5 ? ((x + y + 20) % 2 ? WH : c) : c;
      if (tp === 'school') q = y >= 7 ? WH : f && $.abs(x) < 2 && y === 6 ? '#3d5c85' : f && x === 0 && y > 3 ? '#3d5c85' : f && x === 0 && y % 2 ? WH : c;
      if (tp === 'hood') q = y === 0 || f && $.abs(x) < 3 && y === 2 || y === 8 ? d : f && $.abs(x) === 1 && y > 4 ? WH : c;
      t.set(x, y, z, q); } }
    if (sk) for (let y = -2; y <= 0; y++) t.ell(0, y, 0, 5.6 - y * .5, .6, 4.4 - y * .5, (x, q, z) => y === -2 && tp === 'santa' ? WH : (x + z + 20) % 3 === 0 ? dark(b, .85) : b, 2.4); else t.ell(0, 0, 0, 4.7, .6, 3.6, b, 2.6);
    if (sc) { t.ell(0, 8.4, 0, 5.2, 1.3, 4.4, sc, 2.4); t.box(2, 3, 3, 8, 4, 4, (x, y) => y === 3 ? WH : sc); }
    const tl = ANIMALS[a].fur; if (a === 'bunny') t.ell(0, 2, -4.5, 1.8, 1.8, 1.8, WH, 2); if (a === 'cat') t.box(0, 1, 1, 2, -6, -4, tl).box(0, 1, 2, 7, -7, -6, tl); if (a === 'fox') t.ell(0, 3, -7, 2.2, 2.4, 4, (x, y, z) => z < -8 ? WH : tl, 2); if (a === 'puppy') t.box(0, 1, 2, 5, -5, -4, tl); if (a === 'bear' || a === 'hamster') t.ell(0, 2, -4.2, 1.3, 1.3, 1.3, tl, 2);
    const torso = mesh(t.geo(U)); torso.position.y = .24; body.add(torso); const head = mesh(headGeo(L)); head.position.y = .82; body.add(head);
    const arm = new Vox().box(-1, 1, -6, 0, -1, 1, (x, y) => y === -5 && tp === 'santa' ? WH : y <= -6 ? (sc || skin) : c, 1).box(-1, 1, -7, -7, -1, 1, sc || skin, 1).geo(U);
    const boot = a === 'penguin' ? ANIMALS.penguin.in : a === 'robot' ? '#8ca0b5' : tp === 'school' ? '#3b4252' : '#8a6a52', foot = new Vox().box(-1, 1, 2, 4, -1, 1, sk ? (a === 'person' ? WH : skin) : b).box(-1, 1, 0, 1, -1, 2, boot).box(-1, 1, 2, 2, -1, 1, WH).geo(U);
    const limb = (g, x, y) => { const p = new T.Group(); p.position.set(x, y, 0); p.add(mesh(g)); return p; };
    const aL = limb(arm, .37, .8), aR = limb(arm, -.37, .8), fL = limb(foot, .16, 0), fR = limb(foot, -.16, 0); body.add(aL, aR); root.add(fL, fR);
    const ch = { root, body, head, aL, aR, fL, fR, ph: rnd() * 9, wave: 0, dance: 0, vy: 0, y: 0, sq: 0, look: L }; root.traverse(o => { o.receiveShadow = false; });
    if (L.pet && L.pet !== 'none' && ANIMALS[L.pet]) ch.pet = makePet(L.pet); return ch;
  }
  function makePet(k) {
    const A = ANIMALS[k], g = new T.Group(), b = new Vox().ell(0, 3, -1, 4.6, 3.4, 5.4, k === 'robot' ? '#c6d4e2' : A.fur, 2.4).ell(0, 3, 3, 3, 2.6, 2, A.lt, 2.2); for (const x of [-2, 2]) for (const z of [-4, 2]) b.box(x - 1, x + 1, -2, 0, z - 1, z + 1, k === 'penguin' ? A.in : A.fur); b.ell(0, 5, -6.6, 1.3, 2, 1.3, k === 'puppy' ? A.in : A.fur, 2); b.ell(0, 6, 2.4, 3.8, .7, 3, '#e0566a', 2.2);
    const m = mesh(b.geo(U)), h = mesh(headGeo({ animal: k })); m.position.y = .14; h.position.set(0, .4, .24); h.scale.setScalar(.86); g.add(m, h); g.scale.setScalar(.56); return { g, h, t: 0 };
  }
  function follow(c, dt) { // 펫이 주인 옆을 따라 통통 뛴다
    const q = c.pet; if (!q) return; const p = c.root.position, a = c.root.rotation.y, g = q.g.position, tx = p.x + $.cos(a) * .95 - $.sin(a) * .25, tz = p.z - $.sin(a) * .95 - $.cos(a) * .25; let dx = tx - g.x, dz = tz - g.z, d = $.hypot(dx, dz);
    if (d > 9) { g.x = tx; g.z = tz; d = 0; } const v = d > .12 ? $.min(d * 5, 11) : 0; if (v) { g.x += dx / d * v * dt; g.z += dz / d * v * dt; } q.t += dt * (v > .6 ? 11 : 2.4); if (v > .6) turn(q.g, $.atan2(dx, dz), 10 * dt); else turn(q.g, a, 4 * dt);
    g.y = v > .6 ? $.abs($.sin(q.t)) * .2 : 0; q.h.rotation.z = v > .6 ? 0 : $.sin(q.t) * .07;
  }
  function animate(c, speed, dt) {
    c.ph += dt * (speed > .3 ? 5 + speed * 1.15 : 2.2); const w = $.min(1, speed / 4), s = $.sin(c.ph);
    c.fL.rotation.x = s * .9 * w; c.fR.rotation.x = -s * .9 * w; c.fL.position.y = $.max(0, s) * .1 * w; c.fR.position.y = $.max(0, -s) * .1 * w;
    c.aL.rotation.set(-s * .8 * w, 0, .18); c.aR.rotation.set(s * .8 * w, 0, -.18);
    if (c.wave > 0) { c.wave -= dt; c.aR.rotation.set(0, 0, -2.5 + $.sin(c.wave * 14) * .4); }
    c.vy -= 22 * dt; c.y += c.vy * dt; if (c.y <= 0) { if (c.vy < -3) c.sq = .22; c.y = 0; c.vy = 0; }
    if (c.y > 0) { c.aL.rotation.z = 1.5; c.aR.rotation.z = -1.5; }
    const dn = c.dance > 0 && speed < .5; if (c.dance > 0) { c.dance -= dt; if (speed >= .5 && !c.rem) c.dance = 0; }
    c.sq *= $.exp(-9 * dt);
    const b = $.abs($.cos(c.ph)) * .07 * w + (1 - w) * (.5 + s * .5) * .015;
    c.body.position.y = b; c.body.rotation.z = s * .05 * w; c.body.rotation.x = .1 * w; c.body.scale.set(1 + c.sq * .7, 1 - c.sq, 1 + c.sq * .7);
    c.head.rotation.z = -s * .05 * w; c.root.position.y = c.y;
    if (dn) { const q = clock * 9, k = $.sin(q), beat = $.floor(clock * 9 / TAU) % 4; // 댄스: 팔 번갈아 들기, 엉덩이 흔들기, 한 바퀴 돌기
      c.aL.rotation.set(0, 0, beat < 2 ? 1.5 + k * 1.1 : 2.6 + k * .3); c.aR.rotation.set(0, 0, beat < 2 ? -1.5 + k * 1.1 : -2.6 + k * .3); c.body.rotation.z = k * .16; c.body.position.y = $.abs(k) * .12; c.head.rotation.z = -k * .2; c.fL.position.y = $.max(0, k) * .14; c.fR.position.y = $.max(0, -k) * .14; if (beat === 3) c.root.rotation.y += dt * 9; }
    follow(c, dt);
  }
  const jump = (c, v = 7.2) => { if (c.y <= 0) { c.vy = v; c.y = .01; } };

  /* ---------- 트리 ---------- */
  const TS = .32, trunk = 2, LAY = 18;
  const tr = y => y < 5 ? 7 - y * .7 : y < 10 ? 5.7 - (y - 5) * .7 : y < 14 ? 4.4 - (y - 10) * .8 : $.max(.4, 2.6 - (y - 14) * .65);
  function treeGeo() {
    const v = new Vox(); v.box(-1, 1, 0, trunk, -1, 1, '#94694f');
    for (let y = 0; y < LAY; y++) { const r = tr(y); for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) if (x * x + z * z <= r * r + .4) v.set(x, y + trunk, z, (x * 3 + y * 5 + z * 7) % 5 ? '#4f9b8d' : '#5fae9d'); }
    for (const [x, y, z] of [...v.m.values()]) if (y >= trunk && !v.has(x, y + 1, z)) { const q = (x * 5 + z * 3 + y) % 4; if (q) v.set(x, y, z, q === 1 ? '#dcebf8' : '#ffffff'); }
    return v.geo(TS);
  }
  const slot = (i, face) => { // 편지 i번이 달리는 자리: 앞쪽부터 나선으로
    const k = i % 36, y = [2.2, 6.6, 11, 3.6, 8.2][k % 5] + ((k * .37) % 1) * 1.3, a = face + (k % 2 ? 1 : -1) * $.ceil(k / 2) * .41 + (i > 35 ? .2 : 0), r = (tr($.floor(y)) + .9) * TS;
    return { a, x: $.sin(a) * r, y: (y + trunk) * TS, z: $.cos(a) * r };
  };
  const STAR = ['....y....','....y....','...yyy...','yyyywyyyy','.yywyyyy.','..yyyyy..','..yyyyy..','.yyy.yyy.','.yy...yy.'];
  const starGeo = () => { const v = new Vox(); STAR.forEach((r, j) => [...r].forEach((c, i) => c !== '.' && v.box(i - 4, i - 4, 8 - j, 8 - j, 0, 1, c === 'w' ? '#fff6d4' : '#ffd966'))); return v.geo(.12); };

  /* ---------- 장면 ---------- */
  let R, scene, cam, sun, hemi, sky, W = 1, H = 1, pixel = true, time = 'dusk', labels, cb = {};
  const world = { trees: [], solids: [], npcs: [], dyn: null, gate: { id: 'GATE' } }, WR = 43, POND = { x: 0, z: 36, r: 6.2 };
  let me = null, mode = 'title', yaw = 0, pitch = .36, dist = 8.5, curDist = 8.5, vel = new T.Vector3(), goal = null, stuck = 0, near = null, clock = 0, marker, orns = {}, bulbs = [], glows = [], snow, balls = [], fly = null, prints, slow = 0, lowQ = false;
  const input = { x: 0, z: 0, run: false };

  const TIMES = {
    day:{ n:'낮', top:'#7fbdec', hor:'#eef7ff', fog:'#e3f1fc', h:['#ffffff','#c6dcf2',2.1], s:['#fff4e0',1.35], g:.0 },
    dusk:{ n:'저녁', top:'#4d73b8', hor:'#dcd6f2', fog:'#b7c9ec', h:['#f0f4ff','#a9bce4',2.35], s:['#ffe9d6',1.7], g:.62 },
    night:{ n:'밤', top:'#152550', hor:'#5a78b8', fog:'#4c69a8', h:['#c2d3fa','#6a82ba',1.8], s:['#d6e2ff',1.05], g:.8 } };
  function setTime(t) {
    time = TIMES[t] ? t : 'dusk'; const q = TIMES[time];
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, q.top); g.addColorStop(.36, q.top); g.addColorStop(.5, q.hor); g.addColorStop(1, q.fog); x.fillStyle = g; x.fillRect(0, 0, 64, 128);
    if (time !== 'day') { seed = 5; x.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { x.globalAlpha = .4 + rnd() * .6; x.fillRect(rnd() * 64 | 0, rnd() * 52 | 0, 1, 1); } }
    const t2 = new T.CanvasTexture(c); t2.colorSpace = T.SRGBColorSpace; t2.magFilter = T.NearestFilter; t2.wrapS = T.RepeatWrapping; t2.repeat.x = 6; sky.material.map = t2; sky.material.needsUpdate = true;
    scene.fog.color.set(q.fog); hemi.color.set(q.h[0]); hemi.groundColor.set(q.h[1]); hemi.intensity = q.h[2]; sun.color.set(q.s[0]); sun.intensity = q.s[1];
    glows.forEach(m => { m.opacity = q.g * m.userData.k; });
  }
  function groundTex() {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), U = N / 100; seed = 3;
    x.fillStyle = '#f7fbff'; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 26000; i++) { x.fillStyle = ['#e9f2fb','#ffffff','#dfebf7'][i % 3]; x.fillRect(rnd() * N | 0, rnd() * N | 0, 1 + rnd() * 3 | 0, 1); }
    const im = x.getImageData(0, 0, N, N), d = im.data;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const X = (i + .5) / U - 50, Z = (j + .5) / U - 50, r = $.hypot(X, Z), a = $.atan2(X, Z), wob = $.sin(a * 13) * .12 + $.sin(a * 29) * .08; let col = null;
      const spoke = $.abs($.sin(a * 3)) * r / 3, path = $.abs(r - 9 + wob) < 1.5 || $.abs(r - 21.6 + wob) < 1.25 || $.abs(r - 33 + wob) < 1.1 || (r > 9 && r < 33 && spoke < 1.05);
      if (path || $.abs(X) < 1.4 && Z < -32 && Z > -40 || r < 9) { // 둥글게 깐 돌바닥, 틈에는 눈
        const q = r / .82, ri = $.floor(q), cnt = $.max(6, $.round(TAU * (ri + .5) * .82 / 1.25)), u = (a / TAU + .5) * cnt + (ri % 2) * .5, ci = $.floor(u) % cnt, arc = TAU * r / cnt, e = $.min(q - ri, 1 - q + ri) * .82, f = $.min(u % 1, 1 - u % 1) * arc, t = (ri * 7 + ci * 5) % 6;
        if (e > .07 && f > .07) col = [[205, 214, 232], [221, 226, 240], [226, 217, 224], [198, 212, 234], [233, 226, 226], [212, 222, 240]][t]; else col = [250, 252, 255]; }
      const p = $.hypot(X - POND.x, Z - POND.z); if (p < POND.r + .5) col = p > POND.r ? [255, 255, 255] : (i + j) % 17 < 2 && (i * 3 + j) % 7 < 4 ? [235, 248, 255] : p > POND.r - .5 ? [142, 201, 238] : [172, 218, 246];
      if (col) { const k = (j * N + i) * 4; d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; }
    }
    x.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.anisotropy = 4; return t;
  }
  function glowDisc(x, z, r, color, k = 1) {
    if (!glowDisc.t) { const c = document.createElement('canvas'); c.width = c.height = 32; const q = c.getContext('2d'); for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const d = $.hypot(i - 15.5, j - 15.5) / 16; q.fillStyle = `rgba(255,255,255,${$.max(0, 1 - d) ** 1.4})`; q.fillRect(i, j, 1, 1); } glowDisc.t = new T.CanvasTexture(c); glowDisc.g = new T.PlaneGeometry(2, 2).rotateX(-$.PI / 2); }
    const m = new T.MeshBasicMaterial({ map: glowDisc.t, color, transparent: true, depthWrite: false }); m.userData.k = k; glows.push(m);
    const o = new T.Mesh(glowDisc.g, m); o.scale.setScalar(r); o.position.set(x, .03 + glows.length * .0004, z); return o;
  }
  function inst(g, m, list, cast = true) { // list: [x,y,z,scale,rotY,color?]
    const o = new T.InstancedMesh(g, m, list.length), q = new T.Object3D(), c = new T.Color();
    list.forEach((p, i) => { q.position.set(p[0], p[1], p[2]); q.scale.setScalar(p[3] || 1); q.rotation.y = p[4] || 0; q.updateMatrix(); o.setMatrixAt(i, q.matrix); if (p[5]) o.setColorAt(i, c.set(p[5])); });
    o.castShadow = cast; o.receiveShadow = m === mat; o.frustumCulled = false; return o;
  }
  function houseGeo(wall, roof, door) {
    const v = new Vox(), g = new Vox(), dk = dark(roof, .7);
    v.box(-6, 6, 0, 7, -5, 5, (x, y) => (y % 3 === 0 && (x + y) % 4 === 0) ? dark(wall, .85) : wall);
    for (let i = 0; i <= 7; i++) v.box(-7 + i, 7 - i, 8 + i, 8 + i, -6, 6, (x, y, z) => $.abs(x) === 7 - i ? ((z + i) % 5 === 0 ? roof : '#ffffff') : $.abs(z) === 6 ? dk : wall);
    v.box(-1, 1, 16, 16, -6, 6, '#ffffff'); v.box(3, 4, 12, 16, -3, -2, '#c98b73'); v.box(3, 4, 17, 17, -3, -2, '#ffffff');
    v.box(-1, 1, 0, 4, 6, 6, door); v.set(1, 2, 7, '#ffd966'); v.box(-2, 2, 5, 5, 6, 7, '#ffffff');
    for (const s of [-1, 1]) { v.box($.min(s * 3, s * 5), $.max(s * 3, s * 5), 2, 2, 6, 6, '#ffffff'); g.box($.min(s * 3, s * 5), $.max(s * 3, s * 5), 3, 5, 5, 5, '#ffe39a'); for (let y = 3; y <= 5; y++) for (let x = 3; x <= 5; x++) v.set(s * x, y, 5, null); v.box(s * 6, s * 6, 3, 5, -1, 1, null); g.box(s * 6, s * 6, 3, 5, -1, 1, '#ffe39a'); }
    g.box(-1, 1, 9, 11, 6, 6, '#ffe39a'); v.box(-1, 1, 9, 11, 6, 6, null);
    return [v.geo(.4), g.geo(.4)];
  }
  function build() {
    scene = new T.Scene(); scene.fog = new T.Fog('#b7c9ec', 26, 88);
    cam = new T.PerspectiveCamera(50, 1, 1, 260);
    hemi = new T.HemisphereLight(); scene.add(hemi); sun = new T.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .06; scene.add(sun, sun.target);
    sky = new T.Mesh(new T.SphereGeometry(200, 24, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, depthWrite: false })); scene.add(sky);
    const gr = new T.Mesh(new T.PlaneGeometry(100, 100).rotateX(-$.PI / 2), new T.MeshLambertMaterial({ map: groundTex() })); gr.receiveShadow = true; scene.add(gr);
    const out = new T.Mesh(new T.RingGeometry(49, 200, 40).rotateX(-$.PI / 2), new T.MeshLambertMaterial({ color: '#f3f8ff' })); out.position.y = -.02; scene.add(out);
    seed = 21;
    const hills = []; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; hills.push([$.sin(a) * (74 + rnd() * 14), -3, $.cos(a) * (74 + rnd() * 14), 11 + rnd() * 10]); }
    scene.add(inst(new T.SphereGeometry(1, 8, 6).scale(1.3, .8, 1.3), new T.MeshLambertMaterial({ color: '#eaf3ff', flatShading: true }), hills, false));
    // 숲
    const pv = new Vox(); pv.box(0, 0, 0, 1, 0, 0, '#86603f'); [[3, 2], [3, 3], [2, 4], [2, 5], [1, 6], [1, 7], [0, 8]].forEach(([r, y]) => pv.box(-r, r, y, y, -r, r, y % 2 ? '#ffffff' : '#5c9fa8', r > 1 ? 2 : 0));
    const pines = []; for (let i = 0; i < 230; i++) { const a = rnd() * TAU, r = 45.5 + rnd() * 22; pines.push([$.sin(a) * r, 0, $.cos(a) * r, .8 + rnd() * .9, rnd() * 6]); } scene.add(inst(pv.geo(.55), mat, pines, false));
    // 집
    const HC = [['#fff3dc','#5da6dd','#b27d56'],['#fbdce5','#d7778f','#94694f'],['#d3f0e3','#94694f','#4fa58c'],['#e5e0fa','#8c80d4','#2f4c6e'],['#ffefb0','#5bb39a','#b27d56'],['#d3eafb','#3d5c85','#e07e98']];
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU + .02; const hx = $.sin(a) * 39.5, hz = $.cos(a) * 39.5; if ($.hypot(hx - POND.x, hz - POND.z) < 10) continue; const [g, l] = houseGeo(...HC[i % 6]); const h = new T.Group(); h.add(mesh(g), mesh(l, glow, false)); h.position.set(hx, 0, hz); h.rotation.y = a + $.PI; scene.add(h); world.solids.push([hx, hz, 3.3]); scene.add(glowDisc(hx - $.sin(a) * 4, hz - $.cos(a) * 4, 3.4, '#ffcf87', .9)); }
    // 가로등
    const lp = new Vox().box(-1, 1, 0, 0, -1, 1, '#3d5c85').box(0, 0, 1, 20, 0, 0, '#3d5c85').box(-2, 2, 21, 21, -2, 2, '#3d5c85', 2).box(-2, 2, 25, 25, -2, 2, '#3d5c85').box(-1, 1, 26, 26, -1, 1, '#ffffff'), lg = new Vox().box(-1, 1, 22, 24, -1, 1, '#fff0b8');
    const lamps = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .35; lamps.push([$.sin(a) * 11.2, 0, $.cos(a) * 11.2]); const b = i / 6 * TAU + .3; lamps.push([$.sin(b) * 23.4, 0, $.cos(b) * 23.4]); }
    scene.add(inst(lp.geo(.16), mat, lamps), inst(lg.geo(.16), glow, lamps, false)); lamps.forEach(([x, , z]) => { world.solids.push([x, z, .35]); scene.add(glowDisc(x, z, 3.6, '#ffd48f')); });
    // 전구줄: 가로등 사이에 늘어뜨린다
    const wp = [], gb = [], GC = ['#ffd966', '#ff9fb2', '#9fd8ff', '#a8ecc8', '#fff3d0'];
    for (const st of [0, 1]) for (let i = 0; i < 6; i++) { const A = lamps[i * 2 + st], B = lamps[(i * 2 + 2) % 12 + st], m = st ? 22 : 13; let pr = null; for (let k = 0; k <= m; k++) { const t = k / m, w = [A[0] + (B[0] - A[0]) * t, 3.9 - $.sin(t * $.PI) * (st ? .75 : .3) + (st ? .5 : 0) * $.sin(t * $.PI), A[2] + (B[2] - A[2]) * t]; if (pr) wp.push(...pr, ...w); pr = w; if (k && k < m) gb.push([w[0], w[1] - .2, w[2], 1, 0, GC[k % 5]]); } }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#3d5c85' })), inst(new T.BoxGeometry(.13, .17, .13), new T.MeshBasicMaterial(), gb, false));
    // 마을 문: 다른 반으로 가는 길
    const gt = new Vox(); for (const x of [-9, 9]) gt.box(x - 1, x + 1, 0, 14, -1, 1, (X, y) => (y >> 1) % 2 ? '#ffffff' : '#e0566a'); for (let i = 0; i <= 40; i++) { const q = i / 40 * $.PI; gt.ell($.cos(q) * 9, 14 + $.sin(q) * 6, 0, 1.7, 1.7, 1.7, i % 5 ? '#4fa58c' : i % 2 ? '#ffd966' : '#e0566a', 2); } gt.box(-7, 7, 13, 17, 0, 1, '#a87650');
    const gate = mesh(gt.geo(.2)); gate.position.set(0, 0, -38); scene.add(gate); for (const x of [-1.8, 1.8]) world.solids.push([x, -38, .5]); scene.add(glowDisc(0, -37, 3.6, '#ffd48f'));
    world.sign = new T.Mesh(new T.PlaneGeometry(2.6, .87), new T.MeshLambertMaterial({ map: signTex('마을 이동') })); world.sign.position.set(0, 3.08, -37.68); scene.add(world.sign);
    // 눈사람, 썰매, 선물, 벤치
    const sm = new Vox().box(-4, 4, 0, 6, -4, 4, '#ffffff', 2).box(-3, 3, 7, 12, -3, 3, '#ffffff', 2).box(-3, 3, 7, 7, -3, 3, '#7fc1ea').box(1, 2, 4, 6, 5, 5, '#7fc1ea').box(-3, 3, 13, 13, -3, 3, '#3d5c85').box(-2, 2, 14, 16, -2, 2, '#3d5c85').box(-2, 2, 14, 14, -2, 2, '#e0687a').box(0, 0, 9, 9, 4, 6, '#f4a24a').box(-7, -5, 4, 4, 0, 0, '#8a6a52').box(5, 7, 5, 5, 0, 0, '#8a6a52');
    for (const s of [-1, 1]) sm.set(s * 2, 10, 3, EYE).set(s * 2, 11, 3, EYE); sm.set(0, 3, 4, EYE).set(0, 5, 4, EYE);
    const sg = sm.geo(.15); [[6.2, 30.6, .3], [-15, -15.5, .8], [22, 5.5, -1.5]].forEach(([x, z, r]) => { const s = mesh(sg); s.position.set(x, 0, z); s.rotation.y = r + $.PI; scene.add(s); world.solids.push([x, z, .8]); });
    const sl = new Vox(); for (const s of [-3, 3]) sl.box(s, s, 0, 0, -6, 7, '#d6a34c').box(s, s, 1, 3, 7, 7, '#d6a34c').box(s, s, 1, 1, -4, -4, '#d6a34c').box(s, s, 1, 1, 4, 4, '#d6a34c'); sl.box(-4, 4, 2, 2, -6, 5, '#e0687a').box(-4, 4, 3, 5, -6, -6, '#e0687a').box(-3, 0, 3, 6, -5, -2, '#8ec9ee').box(-2, -2, 3, 7, -5, -2, '#ffffff').box(1, 3, 3, 5, -3, 1, '#ffd966').box(-2, 1, 3, 5, 0, 3, '#b9aeea');
    const sled = mesh(sl.geo(.17)); sled.position.set(-7.2, 0, 31.6); sled.rotation.y = 2.2; scene.add(sled); world.solids.push([-7.2, 31.6, 1.2]);
    const gi = (c, r) => new Vox().box(-2, 2, 0, 3, -2, 2, (x, y, z) => x === 0 || z === 0 ? r : c).box(-1, 1, 4, 4, 0, 0, r).geo(.18); const gs = [gi('#8ec9ee', '#ffffff'), gi('#e0687a', '#ffd966'), gi('#b9aeea', '#ffffff'), gi('#7fcdb4', '#ffffff')];
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + .2, r = 3.6 + (i % 3) * .5, o = mesh(gs[i % 4]); o.position.set($.sin(a) * r, 0, $.cos(a) * r); o.rotation.y = i; o.scale.setScalar(.9 + (i % 2) * .4); scene.add(o); }
    const be = new Vox().box(-6, 6, 3, 3, -1, 1, '#b27d56').box(-6, 6, 5, 6, -2, -2, '#b27d56').box(-5, -5, 0, 4, -1, 1, '#3d5c85').box(5, 5, 0, 4, -1, 1, '#3d5c85').box(-6, 6, 7, 7, -2, -2, '#ffffff').geo(.16);
    const bs = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .75; bs.push([$.sin(a) * 11, 0, $.cos(a) * 11, 1, a + $.PI]); world.solids.push([$.sin(a) * 11, $.cos(a) * 11, .8]); } scene.add(inst(be, mat, bs));
    // 안내 화살표
    const mk = new Vox(); [[0, 0], [1, 1], [2, 2], [3, 3]].forEach(([r, y]) => mk.box(-r, r, y, y, 0, 1, '#ff8fa3')); mk.box(-1, 1, 4, 7, 0, 1, '#ff8fa3'); marker = mesh(mk.geo(.2), glow, false); marker.visible = false; scene.add(marker);
    // 눈
    const n = 1500, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = rnd() * 40 - 20; const sgeo = new T.BufferGeometry(); sgeo.setAttribute('position', new T.BufferAttribute(p, 3));
    snow = new T.Points(sgeo, new T.PointsMaterial({ color: '#ffffff', size: .13, transparent: true, opacity: .95, fog: false })); snow.frustumCulled = false; scene.add(snow);
    // 발자국
    prints = new T.InstancedMesh(new T.PlaneGeometry(.22, .3).rotateX(-$.PI / 2), new T.MeshBasicMaterial({ color: '#9db9dc', transparent: true, opacity: .55, depthWrite: false }), 160); prints.count = 0; prints.i = 0; prints.d = 0; prints.frustumCulled = false; scene.add(prints);
  }

  /* ---------- 반 트리 배치 ---------- */
  function signTex(name) {
    const c = document.createElement('canvas'); c.width = 96; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#a87650'; x.fillRect(0, 0, 96, 32); x.fillStyle = '#94643f'; x.fillRect(0, 10, 96, 1); x.fillRect(0, 21, 96, 1);
    x.fillStyle = '#fff6de'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 22px Galmuri11, "Gowun Dodum", sans-serif'; x.fillText(name.slice(0, 9), 48, 17, 90); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; return t;
  }
  let tGeo, sGeo, bGeo;
  function setClass(roster) {
    if (world.dyn) { scene.remove(world.dyn); world.dyn.traverse(o => { if (o.userData.own) { o.geometry.dispose(); o.material.map && o.material.map.dispose(); } }); world.trees.forEach(t => t.lb.remove()); }
    glows = glows.filter(m => !m.userData.tree); world.sign.material.map.dispose(); world.sign.material.map = signTex('마을 이동'); goal = null; marker.visible = false; marker.t = null; const G = world.dyn = new T.Group(); scene.add(G); world.trees = []; world.solids = world.solids.filter(s => !s[3]);
    tGeo = tGeo || treeGeo(); sGeo = sGeo || starGeo();
    const n = roster.length, inner = $.min(12, $.max(6, $.round(n * .37))), outer = $.max(0, n - inner), put = (o, x, z, a, sc) => { const lb = document.createElement('div'); lb.className = 'lb tree'; lb.textContent = o.name + (o.id === 'T' ? ' 트리' : '의 트리'); labels.append(lb); world.trees.push({ id: o.id, name: o.name, x, z, a, sc, lb, n: 0 }); world.solids.push([x, z, 1.5 * sc, 1]); };
    put({ id: 'T', name: '선생님' }, 0, 0, 0, 1.55);
    roster.forEach((o, i) => { const inn = i < inner, k = inn ? i : i - inner, m = inn ? $.min(inner, n) : outer, a = (k + .5) / m * TAU, r = inn ? 15.5 : 27.5; put(o, $.sin(a) * r, $.cos(a) * r, a + $.PI, 1); });
    G.add(inst(tGeo, mat, world.trees.map(t => [t.x, 0, t.z, t.sc, t.a])), inst(sGeo, glow, world.trees.map(t => [t.x, (trunk + LAY - .4) * TS * t.sc, t.z, t.sc, t.a]), false));
    const board = new Vox().box(-7, 7, 5, 10, 0, 0, '#a87650').box(-7, 7, 11, 11, -1, 1, '#ffffff').box(-1, 1, 0, 4, 0, 0, '#86603f').geo(.15), bl = [];
    for (const t of world.trees) {
      const s = $.sin(t.a), c = $.cos(t.a), f = 2.75 * t.sc, side = 1.35 * t.sc; t.fx = t.x + s * f; t.fz = t.z + c * f; const sx = t.fx + c * side, sz = t.fz - s * side; bl.push([sx, 0, sz, 1, t.a]); world.solids.push([sx, sz, .6, 1]);
      const p = new T.Mesh(new T.PlaneGeometry(2.1, .8), new T.MeshLambertMaterial({ map: signTex(t.name) })); p.userData.own = 1; p.position.set(sx + s * .09, 1.22, sz + c * .09); p.rotation.y = t.a; G.add(p);
      const d = glowDisc(t.x, t.z, 4.4 * t.sc, '#ffd9a0', .85); d.material.userData.tree = 1; G.add(d);
    }
    G.add(inst(board, mat, bl)); setTime(time); near = null;
  }
  function setLetters(count) { // count(treeId) → 오너먼트 id 배열
    const G = world.dyn; Object.values(orns).forEach(o => { G.remove(o); o.dispose(); }); orns = {}; bulbs.forEach(o => { G.remove(o); o.dispose(); }); bulbs = [];
    const by = {}, bb = [[], []], BC = ['#ffe08a', '#a8dcff', '#ffb3c6', '#b6f0d8'];
    for (const t of world.trees) {
      const L = count(t.id); t.n = L.length;
      L.forEach((id, i) => { const p = slot(i, 0), c = $.cos(t.a), s = $.sin(t.a); (by[id] = by[id] || []).push([t.x + (p.x * c + p.z * s) * t.sc, p.y * t.sc, t.z + (-p.x * s + p.z * c) * t.sc, t.sc, p.a + t.a]); });
      const m = $.min(34, 8 + L.length * 3); for (let i = 0; i < m; i++) { const y = .4 + i / m * (LAY - 3), a = i * 2.39 + t.x, r = (tr($.floor(y)) + .35) * TS * t.sc; bb[i % 2].push([t.x + $.sin(a) * r, (y + trunk) * TS * t.sc, t.z + $.cos(a) * r, t.sc, a, BC[i % 4]]); }
    }
    for (const id in by) { if (!setLetters[id]) { const x = new T.CanvasTexture(Pix.canvas(id)); x.colorSpace = T.SRGBColorSpace; x.magFilter = x.minFilter = T.NearestFilter; x.generateMipmaps = false; setLetters[id] = new T.MeshBasicMaterial({ map: x, alphaTest: .5, side: T.DoubleSide }); } orns[id] = inst(setLetters.g || (setLetters.g = new T.PlaneGeometry(.82, .82)), setLetters[id], by[id], false); G.add(orns[id]); }
    bGeo = bGeo || new T.BoxGeometry(.15, .15, .15); bulbs = bb.map(l => { const o = inst(bGeo, new T.MeshBasicMaterial(), l, false); G.add(o); return o; });
  }

  /* ---------- 캐릭터 배치 ---------- */
  function tag(name, cls) { const e = document.createElement('div'); e.className = 'lb ' + cls; e.textContent = name; labels.append(e); return e; }
  function setMe(o) {
    const old = me; const c = makeChar(o); c.lb = tag(o.name, 'me'); c.id = o.id;
    if (old) { c.root.position.copy(old.root.position); c.root.rotation.y = old.root.rotation.y; scene.remove(old.root); old.lb.remove(); if (old.pet) { scene.remove(old.pet.g); if (c.pet) { c.pet.g.position.copy(old.pet.g.position); c.pet.g.rotation.copy(old.pet.g.rotation); } } } else { c.root.position.set(.6, 0, 8.9); c.root.rotation.y = $.PI / 2; }
    scene.add(c.root); if (c.pet) scene.add(c.pet.g); me = c; return c;
  }
  function setNpcs(list) {
    world.npcs.forEach(c => { scene.remove(c.root); c.pet && scene.remove(c.pet.g); c.lb.remove(); }); seed = 77;
    world.npcs = (list || []).map((o, i) => { const c = makeChar(o); c.lb = tag(o.name, ''); c.name = o.name; c.id = o.id; const a = i / list.length * TAU + .4, r = i % 2 ? 21.6 : 9.2; c.root.position.set($.sin(a) * r, 0, $.cos(a) * r); c.root.rotation.y = rnd() * 6; c.wait = rnd() * 4; scene.add(c.root); if (c.pet) { c.pet.g.position.copy(c.root.position); scene.add(c.pet.g); } return c; });
  }
  function emote(c, id) { let i = c.lb.querySelector('i'); if (i) i.remove(); i = document.createElement('i'); i.innerHTML = `<img alt="" src="${Pix.url(id)}">`; c.lb.append(i); c.emo = 2.4; }
  function hit(p, rad) { // 나무·집·호수 밖으로 밀어내기
    for (const [x, z, r] of world.solids) { const dx = p.x - x, dz = p.z - z, d = $.hypot(dx, dz), m = r + rad; if (d < m) { const k = d > .001 ? m / d : 1; p.x = x + (dx || .01) * k; p.z = z + (dz || .01) * k; } }
    const d = $.hypot(p.x, p.z); if (d > WR) { p.x *= WR / d; p.z *= WR / d; }
  }
  const turn = (o, a, k) => { let d = (a - o.rotation.y) % TAU; if (d > $.PI) d -= TAU; if (d < -$.PI) d += TAU; o.rotation.y += d * $.min(1, k); };
  function print(p, a, side) { const q = print.o || (print.o = new T.Object3D()); q.position.set(p.x + $.cos(a) * side * .2, .025, p.z - $.sin(a) * side * .2); q.rotation.y = a; q.updateMatrix(); prints.setMatrixAt(prints.i, q.matrix); prints.i = (prints.i + 1) % 160; prints.count = $.min(160, prints.count + 1); prints.instanceMatrix.needsUpdate = true; }

  function step(dt) {
    clock += dt; const p = me && me.root.position;
    if (mode === 'play') {
      let ix = input.x, iz = input.z, l = $.hypot(ix, iz); const sp = input.run || l > .92 && input.touch ? 9 : 5.6; let wx = 0, wz = 0;
      if (l > .1) { goal = null; marker.visible = !!marker.t; if (l > 1) { ix /= l; iz /= l; } const s = $.sin(yaw), c = $.cos(yaw); wx = (ix * c + iz * s) * sp; wz = (-ix * s + iz * c) * sp; }
      else if (goal) { const dx = goal.x - p.x, dz = goal.z - p.z, d = $.hypot(dx, dz); if (d < .5) { const g = goal; goal = null; if (g.face) { me.face = $.atan2(g.face.x - p.x, g.face.z - p.z); } marker.visible = false; marker.t = null; } else { const v = $.min(7.5, d * 4 + 1); wx = dx / d * v; wz = dz / d * v; if (goal.side) { [wx, wz] = [wx * .3 - wz * goal.side, wz * .3 + wx * goal.side]; if ((goal.t -= dt) < 0) goal.side = 0; } } }
      const ice = $.hypot(p.x - POND.x, p.z - POND.z) < POND.r, k = 1 - $.exp(-(ice ? 1.1 : 13) * dt); vel.x += (wx - vel.x) * k; vel.z += (wz - vel.z) * k;
      const ox = p.x, oz = p.z; p.x += vel.x * dt; p.z += vel.z * dt; hit(p, .45);
      const mv = $.hypot(p.x - ox, p.z - oz) / dt, want = $.hypot(wx, wz);
      if (goal && !goal.side) { stuck = mv < want * .45 ? stuck + dt : 0; if (stuck > .2) { goal.side = goal.side0 = goal.side0 || (rnd() < .5 ? 1 : -1); goal.t = .55; stuck = 0; if (++goal.tries > 14) { p.x = goal.x; p.z = goal.z; } } }
      if (want > .2) { me.face = null; turn(me.root, $.atan2(wx, wz), 12 * dt); } else if (me.face != null) turn(me.root, me.face, 9 * dt);
      animate(me, ice ? mv * .25 : mv, dt);
      if (goal && !drag.on) turn2(dt); prints.d += mv * dt; if (prints.d > .55 && me.y <= 0 && !ice) { prints.d = 0; print(p, me.root.rotation.y, prints.i % 2 ? 1 : -1); }
      let b = null, bd = 9; for (const t of world.trees) { const d = $.hypot(t.x - p.x, t.z - p.z) - 1.5 * t.sc; if (d < 3 && d < bd) { bd = d; b = t; } } if (!b && $.hypot(p.x, p.z + 37.4) < 3) b = world.gate; if (b !== near) { near = b; cb.near && cb.near(b); }
    } else if (me) animate(me, 0, dt);
    for (const c of world.npcs) {
      const q = c.root.position; let v = 0;
      if (c.rem) { const m = c.rem, dx = m.x - q.x, dz = m.z - q.z, d = $.hypot(dx, dz); if (d > 14) { q.x = m.x; q.z = m.z; } else if (d > .08) { v = $.min(d * 2.2 + .5, 11); const k = $.min(1, v * dt / d); q.x += dx * k; q.z += dz * k; } if (c.dance <= 0) turn(c.root, d > .5 ? $.atan2(dx, dz) : m.r, 9 * dt); animate(c, v < .8 ? 0 : v, dt); continue; }
      if (c.wait > 0) { c.wait -= dt; if (c.wait <= 0) { const t = world.trees[1 + $.floor($.random() * (world.trees.length - 1))] || world.trees[0]; c.t = { x: t.fx + $.random() * 1.6 - .8, z: t.fz + $.random() * 1.6 - .8, a: t.a + $.PI, life: 14 }; } }
      else if (c.t) { let dx = c.t.x - q.x, dz = c.t.z - q.z, d = $.hypot(dx, dz); c.t.life -= dt; if (d < .6 || c.t.life < 0) { c.wait = 2 + $.random() * 5; if (d < .6) { c.face = c.t.a; if ($.random() < .6) emote(c, ['heart', 'star', 'gift', 'flake'][$.random() * 4 | 0]); } c.t = null; } else { v = 3.2; dx /= d; dz /= d; const o = $.sin(clock * .7 + c.ph) * .3, x = dx - dz * o, z = dz + dx * o, bx = q.x, bz = q.z; q.x += x * v * dt; q.z += z * v * dt; hit(q, .45); if ($.hypot(q.x - bx, q.z - bz) < v * dt * .5) { q.x += -dz * v * dt; q.z += dx * v * dt; hit(q, .45); } c.face = $.atan2(q.x - bx, q.z - bz); } }
      if (c.face != null) turn(c.root, c.face, 8 * dt); animate(c, v, dt);
    }
    balls = balls.filter(b => { b.v.y -= 14 * dt; b.o.position.addScaledVector(b.v, dt); let end = b.o.position.y < .05; for (const c of [me, ...world.npcs]) if (!end && c && c !== b.by && c.root.position.distanceTo(b.o.position) < 1.3) { end = true; jump(c, 5); emote(c, 'flake'); if (c === me || c.rem) continue; c.face = $.atan2(p.x - c.root.position.x, p.z - c.root.position.z); c.wait = 2; c.t = null; } if (end) scene.remove(b.o); return !end; });
    if (fly) { fly.t += dt / 1.1; const t = $.min(1, fly.t), e = t * t * (3 - 2 * t); fly.o.position.lerpVectors(fly.a, fly.b, e); fly.o.position.y += $.sin(t * $.PI) * 2; fly.o.quaternion.copy(cam.quaternion); fly.o.scale.setScalar(1.5 - e * .5); if (t >= 1) { scene.remove(fly.o); const f = fly.done; fly = null; f && f(); } }
    for (const c of [me, ...world.npcs]) if (c && c.emo > 0 && (c.emo -= dt) <= 0) { const i = c.lb.querySelector('i'); i && i.remove(); }
    if (marker.visible) { marker.position.y = 7.4 + $.sin(clock * 5) * .3; marker.rotation.y = clock * 2; }
    bulbs.forEach((b, i) => { const on = reduced || $.sin(clock * 3.2 + i * $.PI) > -.2; b.material.color.setScalar(on ? 1 : .55); });
    const a = snow.geometry.attributes.position, A = a.array, c0 = cam.position; for (let i = 0; i < A.length; i += 3) { A[i + 1] -= dt * (1.5 + (i % 7) * .12); A[i] += $.sin(clock + i) * dt * .35; if (A[i + 1] < -20) A[i + 1] += 40; A[i] = ((A[i] - c0.x + 20) % 40 + 40) % 40 + c0.x - 20; A[i + 2] = ((A[i + 2] - c0.z + 20) % 40 + 40) % 40 + c0.z - 20; } a.needsUpdate = true; snow.position.set(0, 12, 0);
    camera(dt); sun.target.position.copy(mode === 'title' || !p ? sky.position.set(0, 0, 0) : p); sun.position.copy(sun.target.position).add(sun.off || (sun.off = new T.Vector3(18, 30, 14))); sky.position.copy(cam.position);
  }
  function turn2(dt) { const a = $.atan2(-vel.x, -vel.z); let d = (a - yaw) % TAU; if (d > $.PI) d -= TAU; if (d < -$.PI) d += TAU; yaw += d * $.min(1, 1.6 * dt); }
  const look = new T.Vector3();
  function camera(dt) {
    if (mode === 'title' || !me) { const a = reduced ? .6 : clock * .05 + .6, k = W < H ? 1.25 : 1; cam.position.set($.sin(a) * 25 * k, 10.5 * k, $.cos(a) * 25 * k); cam.lookAt(0, W < H ? 3.4 : 2.2, 0); return; }
    const p = me.root.position;
    if (mode === 'dress') { const a = me.root.rotation.y + .25, n = W < 760; cam.position.set(p.x + $.sin(a) * (n ? 5.7 : 4.6), 1.7, p.z + $.cos(a) * (n ? 5.7 : 4.6)); const s = n ? 0 : 1.15; cam.lookAt(p.x + $.cos(a) * s, n ? -.6 : 1, p.z - $.sin(a) * s); return; }
    const cy = $.cos(pitch), sy = $.sin(pitch), sx = $.sin(yaw), cz = $.cos(yaw); let d = dist * (W < H ? 1.12 : 1);
    outer: for (let q = 2; q < d; q += .4) { const x = p.x + sx * cy * q, z = p.z + cz * cy * q, y = 1.5 + sy * q; for (const t of world.trees) { const ly = (y / t.sc / TS) - trunk; if (ly < LAY && $.hypot(x - t.x, z - t.z) < (tr($.max(0, ly)) * TS + .4) * t.sc) { d = $.max(3.4, q - .5); break outer; } } if (y < 4.6) for (const w of world.solids) if (w[2] === .35 && $.hypot(x - w[0], z - w[1]) < .75) { d = $.max(3.4, q - .6); break outer; } }
    curDist += (d - curDist) * $.min(1, (d < curDist ? 9 : 3) * dt); cam.position.set(p.x + sx * cy * curDist, 1.5 + sy * curDist, p.z + cz * cy * curDist); cam.lookAt(p.x, 1.5, p.z);
  }
  const vv = new T.Vector3();
  function place(e, x, y, z, max) { const d = $.hypot(x - cam.position.x, z - cam.position.z); vv.set(x, y, z).project(cam); const on = mode === 'play' && d < max && vv.z < 1 && $.abs(vv.x) < 1.15 && $.abs(vv.y) < 1.1; if (on !== e._on) { e._on = on; e.style.display = on ? '' : 'none'; } if (on) { e.style.transform = `translate(${$.round((vv.x + 1) * W / 2)}px,${$.round((1 - vv.y) * H / 2)}px) translate(-50%,-100%)`; e.style.zIndex = 999 - d * 10 | 0; e.style.opacity = d > max - 5 ? (max - d) / 5 : 1; } }
  function draw() {
    R.render(scene, cam);
    for (const t of world.trees) place(t.lb, t.fx, t.id === 'T' ? 3.1 : 2.35, t.fz, 25);
    for (const c of [me, ...world.npcs]) if (c) place(c.lb, c.root.position.x, c.root.position.y + 2.3, c.root.position.z, 24);
  }
  function resize() { W = innerWidth; H = innerHeight; const k = pixel ? $.max(2, $.round(H / 380)) : 1 / $.min(1.5, devicePixelRatio || 1); R.setPixelRatio(1); R.setSize($.ceil(W / k), $.ceil(H / k), false); cam.aspect = W / H; cam.fov = W < H ? 60 : 50; cam.updateProjectionMatrix(); }

  /* ---------- 입력 ---------- */
  const drag = { on: false }, keys = {};
  function bind(cv) {
    const pts = new Map(); let pinch = 0;
    cv.addEventListener('pointerdown', e => { if (mode !== 'play') return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag.on = true; drag.m = pts.size > 1 ? 99 : 0; pinch = 0; });
    cv.addEventListener('pointermove', e => { const q = pts.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = $.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dist = $.min(16, $.max(4, dist * pinch / d)); pinch = d; return; }
      drag.m += $.abs(dx) + $.abs(dy); if (drag.m > 6) { yaw -= dx * .006; pitch = $.min(1.2, $.max(.08, pitch + dy * .005)); } });
    const up = e => { if (!pts.delete(e.pointerId)) return; if (!pts.size) drag.on = false; if (e.type === 'pointerup' && drag.m <= 6) tap(e.clientX, e.clientY); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); dist = $.min(16, $.max(4, dist * (1 + e.deltaY * .001))); }, { passive: false });
    const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName), K = { ArrowUp:'u', KeyW:'u', ArrowDown:'d', KeyS:'d', ArrowLeft:'l', KeyA:'l', ArrowRight:'r', KeyD:'r' };
    const upd = () => { input.x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); input.z = (keys.d ? 1 : 0) - (keys.u ? 1 : 0); };
    addEventListener('keydown', e => { if (typing(e) || mode !== 'play' || cb.busy && cb.busy() || e.ctrlKey || e.metaKey) return; if (K[e.code]) { keys[K[e.code]] = 1; input.touch = false; upd(); e.preventDefault(); } input.run = e.shiftKey; if (e.code === 'Space') { e.preventDefault(); act.jump(); } if (!e.repeat) { if (e.code === 'KeyF') { e.preventDefault(); cb.use && cb.use(); } if (e.code === 'KeyQ') act.hi(); if (e.code === 'KeyE') act.ball(); if (e.code === 'KeyR') act.dance(); } });
    addEventListener('keyup', e => { if (K[e.code]) { keys[K[e.code]] = 0; upd(); } input.run = e.shiftKey; }); addEventListener('blur', stop);
  }
  function stop() { for (const k in keys) keys[k] = 0; input.x = input.z = 0; input.run = false; }
  const ray = new T.Raycaster();
  function tap(x, y) { ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const o = ray.ray.origin, d = ray.ray.direction; // 트리를 누르면 그 트리로, 땅을 누르면 그 자리로
    let hitT = null, hd = 1e9; for (const t of world.trees) { const s = new T.Sphere(new T.Vector3(t.x, 2.6 * t.sc, t.z), 2.5 * t.sc), q = ray.ray.intersectSphere(s, new T.Vector3()); if (q) { const l = q.distanceTo(o); if (l < hd && l < 45) { hd = l; hitT = t; } } }
    if (near === world.gate && d.y > -.3) { cb.use(); return; } if (hitT) { if (hitT === near) cb.use && cb.use(); else goTo(hitT.id); return; } if (d.y < -.02) { const k = -o.y / d.y; if (k < 60) { const px = o.x + d.x * k, pz = o.z + d.z * k; if ($.hypot(px, pz) < WR) goal = { x: px, z: pz, tries: 0 }; } } }
  function goTo(id) { const t = world.trees.find(t => t.id === id); if (!t) return; const s = $.sin(t.a), c = $.cos(t.a), f = t.id === 'T' ? 4.9 : 4; goal = { x: t.x + s * f - c * .8, z: t.z + c * f + s * .8, face: t, tries: 0 }; marker.position.set(t.x, 7.4, t.z); if (t.sc > 1) marker.position.y = 11; marker.visible = true; marker.t = t; }
  function visit(id) { const t = world.trees.find(t => t.id === id); if (!t || !me) return; const s = $.sin(t.a), c = $.cos(t.a), f = t.id === 'T' ? 4.9 : 4; goal = null; marker.visible = false; marker.t = null; vel.set(0, 0, 0); me.root.position.set(t.x + s * f - c * .8, 0, t.z + c * f + s * .8); hit(me.root.position, .45); const a = $.atan2(t.x - me.root.position.x, t.z - me.root.position.z); me.root.rotation.y = a; yaw = a + $.PI; curDist = 4; jump(me, 5); }
  const said = a => cb.act && cb.act(a);
  function toss(c) { const o = mesh(act.g || (act.g = new Vox().box(-1, 1, 0, 2, -1, 1, '#ffffff', 1).geo(.12))), a = c.root.rotation.y; o.position.copy(c.root.position); o.position.y += 1; scene.add(o); balls.push({ o, by: c, v: new T.Vector3($.sin(a) * 12, 4.2, $.cos(a) * 12) }); c.wave = .25; }
  /* 함께 접속한 친구: 서버에서 받은 위치로 부드럽게 옮긴다 */
  function remote(id, s) { // s: { look, name, x, z, r, a, k } 또는 null
    let c = world.npcs.find(c => c.rem && c.rem.id === id);
    if (!s || c && c.key !== s.key) { if (c) { scene.remove(c.root); c.pet && scene.remove(c.pet.g); c.lb.remove(); world.npcs = world.npcs.filter(x => x !== c); } if (!s) return; c = null; }
    if (!c) { c = makeChar(s.look); c.key = s.key; c.lb = tag(s.name, ''); c.name = s.name; c.id = s.sid; c.root.position.set(s.x, 0, s.z); c.root.rotation.y = s.r; c.rem = { id, k: s.k }; scene.add(c.root); if (c.pet) { c.pet.g.position.copy(c.root.position); scene.add(c.pet.g); } world.npcs.push(c); }
    const m = c.rem; m.x = s.x; m.z = s.z; m.r = s.r; if (m.k !== s.k) { m.k = s.k; if (s.a === 'h') { c.wave = 1.6; emote(c, 'heart'); } if (s.a === 'd') { c.dance = 7; emote(c, 'star'); } if (s.a === 'j') jump(c); if (s.a === 'b') toss(c); if (s.a === 'w') { c.wave = 1; emote(c, 'gift'); } }
  }
  const act = {
    jump() { if (me) { jump(me); said('j'); } },
    dance() { if (!me) return; goal = null; me.dance = 7; me.face = null; emote(me, 'star'); said('d'); if (cb.demo && cb.demo()) for (const c of world.npcs) if (!c.rem && c.root.position.distanceTo(me.root.position) < 8) { c.dance = 6; c.wait = 6; c.t = null; } },
    hi() { if (!me) return; me.wave = 1.6; emote(me, 'heart'); said('h'); let n = 0; for (const c of world.npcs) if (!c.rem && c.root.position.distanceTo(me.root.position) < 9 && n++ < 4) { c.wave = 2; c.wait = 2.5; c.t = null; c.face = $.atan2(me.root.position.x - c.root.position.x, me.root.position.z - c.root.position.z); emote(c, 'heart'); } },
    ball() { if (me && balls.length < 6) { toss(me); said('b'); } }
  };
  function hang(treeId, orn, i, done) { const t = world.trees.find(t => t.id === treeId), q = slot(i, 0), c = $.cos(t.a), s = $.sin(t.a), m = new T.Mesh(new T.PlaneGeometry(.82, .82), new T.MeshBasicMaterial({ map: new T.CanvasTexture(Pix.canvas(orn)), alphaTest: .5, side: T.DoubleSide })); m.material.map.magFilter = T.NearestFilter; m.material.map.colorSpace = T.SRGBColorSpace; m.material.map.minFilter = T.NearestFilter; scene.add(m);
    const a = me.root.position.clone(); a.y += 1.8; fly = { o: m, t: 0, a, b: new T.Vector3(t.x + (q.x * c + q.z * s) * t.sc, q.y * t.sc, t.z + (-q.x * s + q.z * c) * t.sc), done: () => { done(); jump(me, 5); emote(me, 'star'); } }; said('w'); me.wave = 1; me.face = $.atan2(t.x - a.x, t.z - a.z); goal = null; }
  function portrait(look, size = 68) { if (!R) return ''; // 목록용 얼굴 그림
    const key = ['animal', 'skin', 'hair', 'hairC', 'hat', 'hatC', 'scarfC'].map(k => look[k]).join(); portrait.c = portrait.c || {}; if (portrait.c[key]) return portrait.c[key];
    if (!portrait.r) { portrait.s = new T.Scene(); const h = new T.HemisphereLight('#ffffff', '#c9dcf0', 2.6), d = new T.DirectionalLight('#ffffff', 1.1); d.position.set(1, 2, 3); portrait.s.add(h, d); portrait.k = new T.OrthographicCamera(-.82, .82, 1.32, -.32, .1, 20); portrait.k.position.set(0, .25, 6); portrait.t = new T.WebGLRenderTarget(size, size); portrait.t.texture.colorSpace = T.SRGBColorSpace; portrait.r = 1; }
    const g = mesh(headGeo(look)); g.rotation.y = -.25; portrait.s.add(g); const bg = R.getClearAlpha(); R.setClearAlpha(0); R.setRenderTarget(portrait.t); R.clear(); R.render(portrait.s, portrait.k); const b = new Uint8Array(size * size * 4); R.readRenderTargetPixels(portrait.t, 0, 0, size, size, b); R.setRenderTarget(null); R.setClearAlpha(bg); portrait.s.remove(g); g.geometry.dispose();
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size); for (let j = 0; j < size; j++) im.data.set(b.subarray((size - 1 - j) * size * 4, (size - j) * size * 4), j * size * 4); x.putImageData(im, 0, 0); return portrait.c[key] = c.toDataURL();
  }
  let last = 0, run = true;
  function loop(t) { if (!run) return; requestAnimationFrame(loop); const raw = (t - last) / 1000 || .016; last = t; step($.min(.05, raw)); draw();
    if (raw < .5) { slow = slow * .97 + raw * .03; if (!lowQ && clock > 5 && slow > .045) { lowQ = true; R.shadowMap.enabled = false; sun.castShadow = false; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } } }
  function init(cv, lab, on) {
    labels = lab; cb = on; R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = T.BasicShadowMap; build(); setTime('dusk'); resize(); addEventListener('resize', resize); bind(cv); requestAnimationFrame(loop);
  }
  return { init, setClass, setLetters, setMe, setNpcs, portrait, goTo, visit, remote, hang, act, stop, state: () => me ? [me.root.position.x, me.root.position.z, me.root.rotation.y] : null, sleep(v) { if (v) run = false; else if (!run) { run = true; requestAnimationFrame(loop); } }, setTime, TIMES, ANIMALS, COLORS, SKINS, HAIRC, HAIRS, TOPS, BOTTOMS, SCARFS, HATS, input,
    home() { if (me) { me.root.position.set(.6, 0, 8.9); me.root.rotation.y = $.PI / 2; yaw = -$.PI / 2 - .45; vel.set(0, 0, 0); } },
    get time() { return time; }, get pixel() { return pixel; }, set pixel(v) { pixel = v; resize(); }, get near() { return near; }, get npcs() { return world.npcs; },
    setMode(m) { mode = m; stop(); goal = null; world.npcs.forEach(c => { c.root.visible = m !== 'dress'; if (c.pet) c.pet.g.visible = m !== 'dress'; }); if (m === 'play' && me) { yaw = me.root.rotation.y + $.PI - .45; pitch = .36; curDist = 4; } if (m === 'dress' && me) { me.root.rotation.y = $.PI / 2; me.root.position.set(.6, 0, 8.9); } },
    pos(v) { if (v) { me.root.position.set(v[0], 0, v[1]); yaw = v[2]; } return [me.root.position.x, me.root.position.z, yaw]; }, emote: (c, i) => emote(c, i),
    test: { pause() { run = false; }, step(n, dt = .033) { for (let i = 0; i < n; i++) step(dt); draw(); }, get info() { return R.info.render; } } };
})();
