// 게임 진행: 첫 화면 → 질문 → 섞기 → 뽑기 → 뒤집어 읽기, 그리고 도감과 지난 점괘
{
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // ── 저장 (이 브라우저에만) ──
  const KEY = 'red-curtain-tarot';
  const save = { seen: {}, log: [], back: 0, m: .6, f: .8 };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
  const seenN = () => CARDS.filter(c => save.seen[c.id]).length;
  if (!BACKS[save.back] || BACKS[save.back].need > seenN()) save.back = 0;

  const TOPICS = [
    { id: 'day', name: '오늘 하루', sub: '오늘의 분위기', pic: sun(50, 50, 21) },
    { id: 'love', name: '사랑', sub: '마음과 인연', pic: P('M50 34 q-20 -26 -40 -4 q-12 24 40 58 q52 -34 40 -58 q-20 -22 -40 4Z', RED) },
    { id: 'work', name: '일·공부', sub: '시험, 직장, 도전', pic: wand(36, 50, 84, 24) + sword(62, 52, 72, -24) },
    { id: 'money', name: '돈', sub: '벌이와 씀씀이', pic: coin(38, 60, 26) + coin(66, 40, 26) }
  ];
  const TOPIC = { love: '사랑', work: '일·공부', money: '돈' };
  const SPREADS = [
    { id: 'one', name: '한 장', sub: '짧고 또렷하게', pos: ['오늘의 열쇠'], w: '230px', fig: '<i></i>' },
    { id: 'yn', name: '예·아니오', sub: '마음속 질문 하나', pos: ['대답'], w: '230px', fig: '<i>?</i>', cls: ' q' },
    { id: 'three', name: '세 장', sub: '어제, 오늘, 내일', pos: ['지나온 길', '지금', '다가올 길'], w: '170px', fig: '<i></i><i></i><i></i>' },
    { id: 'five', name: '다섯 장', sub: '깊이 들여다보기', pos: ['지금 상황', '걸림돌', '숨은 마음', '할 일', '결과'], w: '140px', fig: '<i></i><i></i><i></i><i></i><i></i>', cls: ' f' }
  ];
  let topic = 'day', spread = SPREADS[2], deck = [], picks = [], cur = 'home', opened = [], focusI = -1, saved = false;

  // ── 조사: 받침에 따라 고른다 ──
  const josa = (w, a, b) => {
    const ch = w.at(-1), n = '0123456789'.indexOf(ch);
    const has = n >= 0 ? [1, 1, 0, 1, 0, 0, 1, 1, 1, 0][n] : (ch.charCodeAt(0) - 44032) % 28 > 0;
    return w + (has ? a : b);
  };

  // ── 카드 조각 ──
  const faceHTML = (c, rev) => `<span class="fc${rev ? ' rev' : ''}"><span class="pic"><img src="${artOf(c.id)}" alt=""><b>${c.name}</b></span></span>`;
  const backCSS = i => `background-image:url("${backOf(i ?? save.back)}")`;
  const flat = (c, tag = 'button', extra = '') => `<${tag} class="card flat" ${tag === 'button' ? 'type="button"' : ''} ${extra} aria-label="${c.name}"><span>${faceHTML(c, 0)}</span></${tag}>`;

  // ── 화면 바꾸기 ──
  function show(id) {
    cur = id; $('app').dataset.s = id;
    for (const s of document.querySelectorAll('.scr')) s.hidden = s.id !== id;
    $('toHome').style.visibility = id === 'home' ? 'hidden' : '';
    $('toBook').hidden = id === 'home' || id === 'book';
    $('toLog').hidden = id === 'log' || !save.log.length;
    $(id).scrollTop = 0;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    const h = $(id).querySelector('h2[tabindex]'); if (h) h.focus({ preventScroll: true });
    if (id === 'home') { $('cnt').textContent = `${seenN()}/78`; fitCat(); }
  }

  // ── 그림: 장막, 고양이 ──
  for (const c of document.querySelectorAll('.cur')) {
    c.innerHTML = `<path d="M0 0H100Q98 170 62 268Q48 304 46 318Q74 380 82 500H0Z" fill="#a31f30"/>` +
      [[12, 10, 9], [32, 22, 24], [54, 32, 42], [76, 40, 60]].map(([a, b, d], i) => `<path d="M${a} 0Q${a - 1} 180 ${b} 300Q${b + 1} 390 ${d} 500H${d + 8}Q${b + 9} 390 ${b + 5} 300Q${a + 9} 180 ${a + 11} 0Z" fill="${i % 2 ? '#8a1628' : '#7a1022'}"/>`).join('') +
      `<path d="M100 0Q98 170 62 268Q48 304 46 318Q74 380 82 500" fill="none" stroke="#f0b13a" stroke-width="4" vector-effect="non-scaling-stroke"/><path d="M0 300Q26 326 50 312L49 328Q24 342 0 318Z" fill="#f0b13a" stroke="#2a1320" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  }
  const turban = P('M-31 -43 Q-40 -84 0 -90 Q40 -84 31 -43 Q0 -56 -31 -43Z', TEAL) + T('M-30 -56 Q0 -82 26 -78 M-22 -48 Q6 -70 33 -64', '#0f4a4b', 3) + P('M4 -84 Q12 -112 30 -116 Q32 -98 14 -82Z', WH) + C(0, -52, 7.5, GOLD) + C(0, -52, 3.6, RED, 1.6);
  const candle = (x, y) => `<g opacity=".22">${C(x, y - 74, 34, GOLD, 0)}</g><g class="flame">${P(`M${x} ${y - 94} Q${x + 13} ${y - 72} ${x} ${y - 62} Q${x - 13} ${y - 72} ${x} ${y - 94}Z`, ORG, 2) + P(`M${x} ${y - 82} Q${x + 6} ${y - 70} ${x} ${y - 64} Q${x - 6} ${y - 70} ${x} ${y - 82}Z`, '#fbe08a', 0)}</g>` + R(x - 9, y - 60, 18, 56, PAP) + P(`M${x - 9} ${y - 52} q5 14 8 0 q4 8 6 -2 V${y - 60} H${x - 9}Z`, WH, 0) + E(x, y - 2, 21, 6, GOLD);
  $('scene').innerHTML = P('M120 300 V118 Q240 -76 360 118 V300Z', GOLD) + P('M132 300 V122 Q240 -52 348 122 V300Z', '#12474f') + moon(178, 84, 17) + dots([[212, 40, 2.4], [292, 66, 2.4], [326, 128, 2.4], [150, 142, 2.4], [262, 30, 1.8], [316, 176, 2]]) + star(306, 98, 8, GOLD, 4, 1.6) + star(158, 186, 7, GOLD, 4, 1.6) +
    P('M168 304 Q160 214 206 196 H274 Q320 214 312 304Z', '#2b1a2b') + `<g id="catF" style="cursor:pointer">` + G(240, 150, 1.42, 0, catHead() + turban) + '</g>' + P('M196 220 Q240 246 284 220 Q282 236 240 246 Q198 236 196 220Z', RED) + coin(240, 247, 14) +
    [186, 294].map(x => E(x, 282, 24, 16, '#2b1a2b') + T(`M${x - 8} 288 v7 M${x + 8} 288 v7`, PAP, 2)).join('') + candle(92, 292) + candle(388, 292);
  for (const b of document.querySelectorAll('.cat')) b.innerHTML = `<svg viewBox="-64 -120 128 176">${catHead() + turban}</svg>`;
  const meow = el => { Sound.meow(); if (!calm) el.animate([{ transform: 'none' }, { transform: 'translateY(-6px) rotate(-3deg)' }, { transform: 'none' }], 420); };
  document.addEventListener('click', e => { const c = e.target.closest('.cat,#catF'); if (c) meow(c); });
  addEventListener('pointermove', e => {
    for (const p of document.querySelectorAll('.scr:not([hidden]) .pup')) {
      const r = p.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, d = Math.hypot(dx, dy) || 1;
      p.setAttribute('transform', `translate(${(dx / d * Math.min(6, d / 30)).toFixed(1)} ${(dy / d * Math.min(3, d / 50)).toFixed(1)})`);
    }
  }, { passive: true });

  $('show').innerHTML = ['m18', 'm19', 'm17'].map(i => flat(CARD[i])).join('');
  $('show').onclick = e => { const b = e.target.closest('.card'); if (b) { const i = [...$('show').children].indexOf(b); Sound.reveal('m', i === 0); spark(b); } };

  // ── 질문 화면 ──
  const radios = (box, list, get, set, pic) => {
    box.innerHTML = list.map((o, i) => `<button type="button" role="radio" data-i="${i}">${pic(o)}<b>${o.name}</b><small>${o.sub}</small></button>`).join('');
    const mark = () => [...box.children].forEach((b, i) => { const on = get(list[i]); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    box.onclick = e => { const b = e.target.closest('button'); if (!b) return; set(list[b.dataset.i]); Sound.pass(b.dataset.i / 5 + .2); mark(); };
    box.onkeydown = e => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const i = (list.findIndex(get) + k + list.length) % list.length; box.children[i].click(); box.children[i].focus(); };
    mark(); return mark;
  };
  radios($('topics'), TOPICS, o => o.id === topic, o => topic = o.id, o => `<svg viewBox="0 0 100 100" aria-hidden="true">${o.pic}</svg>`);
  radios($('spreads'), SPREADS, o => o === spread, o => spread = o, o => `<div class="mini${o.cls || ''}" aria-hidden="true">${o.fig}</div>`);

  // ── 섞기 ──
  let mats = [], mixed = 0, lastGrain = 0, raf = 0;
  function startMix() {
    show('mix');
    mixed = 0; gauge();
    $('mixSay').textContent = '질문을 떠올리며 카드를 문질러 섞어 보세요.';
    const m = $('mat'), W = m.clientWidth, H = m.clientHeight, cw = clamp(Math.min(W * .16, H * .3), 46, 100);
    m.innerHTML = '';
    mats = Array.from({ length: 34 }, (_, i) => {
      const el = new Image(); el.src = backOf(save.back); el.alt = ''; el.draggable = false; el.style.width = cw + 'px'; m.append(el);
      return { el, w: cw, h: cw * 1.7, x: W / 2 - cw / 2 + i * .35, y: H / 2 - cw * .85 - i * .5, r: 0, vx: 0, vy: 0, vr: 0 };
    });
    cancelAnimationFrame(raf); step();
  }
  function step() {
    const W = $('mat').clientWidth, H = $('mat').clientHeight;
    for (const c of mats) {
      c.x += c.vx; c.y += c.vy; c.r += c.vr; c.vx *= .9; c.vy *= .9; c.vr *= .9;
      if (c.x < 8) { c.x = 8; c.vx *= -.5; } if (c.x > W - c.w - 8) { c.x = W - c.w - 8; c.vx *= -.5; }
      if (c.y < 8) { c.y = 8; c.vy *= -.5; } if (c.y > H - c.h - 8) { c.y = H - c.h - 8; c.vy *= -.5; }
      c.el.style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px) rotate(${c.r.toFixed(1)}deg)`;
    }
    if (cur === 'mix') raf = requestAnimationFrame(step);
  }
  function gauge() {
    const k = Math.min(1, mixed / 100); $('gauge').firstElementChild.style.transform = `scaleX(${k})`; $('gauge').setAttribute('aria-valuenow', Math.round(k * 100));
    const was = $('toPick').disabled; $('toPick').disabled = k < 1;
    if (was && k >= 1) { $('mixSay').textContent = '잘 섞였어요. 더 섞어도 되고, 이제 뽑아도 돼요.'; Sound.pick(); }
  }
  function rub(x, y, dx, dy) {
    const v = Math.hypot(dx, dy); if (v < 1) return;
    const reach = Math.max(80, $('mat').clientWidth * .13);
    for (const c of mats) {
      const d = Math.hypot(c.x + c.w / 2 - x, c.y + c.h / 2 - y); if (d > reach) continue;
      const k = (1 - d / reach) * (.18 + Math.random() * .34);
      c.vx += dx * k + (Math.random() - .5) * v * .18; c.vy += dy * k + (Math.random() - .5) * v * .18; c.vr += (Math.random() - .5) * Math.min(14, v * .7);
    }
    mixed += Math.min(6, v / 15); gauge();
    const t = performance.now(); if (t - lastGrain > 42) { lastGrain = t; Sound.grain(v / 40); }
  }
  let rubAt = null;
  $('mat').onpointerdown = e => { rubAt = [e.clientX, e.clientY]; try { $('mat').setPointerCapture(e.pointerId); } catch { } };
  $('mat').onpointermove = e => { if (!rubAt) return; const r = $('mat').getBoundingClientRect(); rub(e.clientX - r.left, e.clientY - r.top, e.clientX - rubAt[0], e.clientY - rubAt[1]); rubAt = [e.clientX, e.clientY]; };
  $('mat').onpointerup = $('mat').onpointercancel = () => rubAt = null;
  $('auto').onclick = async () => {
    $('auto').disabled = true; Sound.riffle();
    const W = $('mat').clientWidth, H = $('mat').clientHeight; let px = W / 2, py = H / 2;
    for (let i = 0; i < 46 && cur === 'mix'; i++) {
      const a = i * .55, k = .1 + i / 46 * .3, x = W / 2 + Math.cos(a) * W * k, y = H / 2 + Math.sin(a) * H * k;
      rub(x, y, x - px, y - py); px = x; py = y; await wait(26);
    }
    mixed = Math.max(mixed, 100); gauge(); $('auto').disabled = false;
  };

  // ── 뽑기 ──
  const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  let fan = [], hot = -1, busy = false;
  function startPick() {
    deck = CARDS.map(c => c.id);
    for (let i = deck.length - 1; i > 0; i--) { const j = rnd(i + 1);[deck[i], deck[j]] = [deck[j], deck[i]]; }
    deck = deck.map(id => ({ id, rev: rnd(100) < 35 ? 1 : 0 }));
    picks = []; opened = []; saved = false; hot = -1; busy = false;
    show('pick'); say();
    $('slots').innerHTML = spread.pos.map(p => `<div class="slot"><div></div>${p}</div>`).join('');
    $('luck').disabled = false;
    $('fan').innerHTML = '';
    fan = deck.map(() => { const el = new Image(); el.src = backOf(save.back); el.alt = ''; el.draggable = false; $('fan').append(el); return { el }; });
    layFan(true); Sound.fan();
  }
  const say = () => { const n = spread.pos.length - picks.length; $('pickSay').textContent = n ? (picks.length ? `${n}장 더 골라 주세요.` : `마음이 가는 카드 ${n === 1 ? '한' : n === 3 ? '세' : '다섯'} 장을 골라 주세요.`) : '좋아요. 이제 뒤집어 볼까요?'; };
  let geo = {};
  function layFan(open) {
    const W = $('fan').clientWidth, H = $('fan').clientHeight; if (!W || !H) return;
    const rows = W < 560 ? 3 : W < 1040 ? 2 : 1, per = 78 / rows, cw = clamp(Math.min(W * .15, H / (rows === 1 ? 1.95 : rows === 2 ? 2.9 : 3.5)), 34, 118), ch = cw * 1.7, bend = Math.min(34, H * .08);
    const gap = rows > 1 ? Math.min(ch * .82, (H - ch - bend - 16) / (rows - 1)) : 0, top = Math.max(14, (H - (gap * (rows - 1) + ch + bend)) / 2), left = 8 + cw * .08, st = (W - cw - left * 2) / (per - 1);
    geo = { rows, per, cw, ch, bend, gap, top, left, st };
    fan.forEach((f, i) => {
      const r = Math.floor(i / per), k = i % per, t = k / (per - 1) * 2 - 1;
      f.x = left + k * st; f.y = top + r * gap + t * t * bend; f.r = t * 7; f.row = r; f.k = k;
      f.el.style.width = cw + 'px';
      if (open && !calm) { f.el.style.transform = `translate(${W / 2 - cw / 2}px,${H}px)`; setTimeout(() => place(i), 30 + i * 8); } else place(i);
    });
  }
  function place(i) { const f = fan[i]; if (!f) return; f.el.style.transform = `translate(${f.x.toFixed(1)}px,${(f.y - (i === hot ? geo.ch * .2 : 0)).toFixed(1)}px) rotate(${f.r.toFixed(1)}deg)`; }
  function heat(i) {
    if (i === hot || i < 0) return; const o = hot; hot = i; if (o >= 0) place(o); place(i); Sound.pass(fan[i].k / (geo.per - 1));
  }
  function near(x, y) {
    let row = 0; for (let r = 0; r < geo.rows; r++) if (y >= geo.top + r * geo.gap - 6) row = r;
    let best = -1, bd = 1e9;
    fan.forEach((f, i) => { if (f.gone || f.row !== row) return; const d = Math.abs(f.x + (f.k === geo.per - 1 ? geo.cw / 2 : geo.st / 2) - x); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  const at = e => { const r = $('fan').getBoundingClientRect(); return near(e.clientX - r.left, e.clientY - r.top); };
  $('fan').onpointerdown = e => { if (!busy) heat(at(e)); };
  $('fan').onpointermove = e => { if (!busy && (e.pointerType === 'mouse' || e.buttons)) heat(at(e)); };
  $('fan').onpointerup = e => { if (!busy) { const i = at(e); heat(i); take(i); } };
  $('fan').onkeydown = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: geo.per, ArrowUp: -geo.per }[e.key];
    if (d) { e.preventDefault(); let i = hot < 0 ? 38 : hot; do i = (i + d + 78) % 78; while (fan[i].gone); heat(i); }
    if ((e.key === 'Enter' || e.key === ' ') && hot >= 0 && !busy) { e.preventDefault(); take(hot); }
  };
  async function take(i) {
    if (i < 0 || busy || fan[i].gone || picks.length >= spread.pos.length) return;
    busy = true; const run = deck;
    const f = fan[i], n = picks.length, from = f.el.getBoundingClientRect(), slot = $('slots').children[n], to = slot.firstElementChild.getBoundingClientRect();
    f.gone = 1; f.el.style.visibility = 'hidden'; hot = -1; picks.push(deck[i]); Sound.pick();
    if (!calm) {
      const c = new Image(); c.src = backOf(save.back); c.className = 'fly'; c.alt = ''; c.style.width = geo.cw + 'px'; document.body.append(c);
      const a = c.animate([{ transform: `translate(${from.left}px,${from.top}px)` }, { transform: `translate(${(from.left + to.left) / 2}px,${Math.min(from.top, to.top) - 10}px) scale(1.12) rotate(6deg)`, offset: .5 }, { transform: `translate(${to.left}px,${to.top}px) scale(${to.width / geo.cw})`, transformOrigin: '0 0' }], { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
      await Promise.race([a.finished.catch(() => { }), wait(600)]); c.remove();
    }
    if (deck !== run || cur !== 'pick') return;
    slot.classList.add('on'); slot.firstElementChild.style.cssText = backCSS(); say(); busy = false;
    if (picks.length === spread.pos.length) { busy = true; $('luck').disabled = true; await wait(650); if (deck === run && cur === 'pick') startRead(); }
  }
  $('luck').onclick = async () => {
    $('luck').disabled = true; const run = deck;
    while (picks.length < spread.pos.length && cur === 'pick' && deck === run) { if (!busy) { let i; do i = rnd(78); while (fan[i].gone); heat(i); await wait(160); await take(i); } else await wait(60); }
  };

  // ── 읽기 ──
  const LEAD = {
    '오늘의 열쇠': n => `지금 필요한 이야기를 ${josa(n, '이', '가')} 들고 왔어요.`,
    '대답': n => `질문에 답하러 ${josa(n, '이', '가')} 나왔어요.`,
    '지나온 길': n => `지나온 자리에 ${josa(n, '이', '가')} 놓였어요. 지금의 바탕이 된 이야기예요.`,
    '지금': n => `지금 당신 앞에 ${josa(n, '이', '가')} 있어요.`,
    '다가올 길': n => `이대로 걸어가면 ${josa(n, '을', '를')} 만나게 돼요.`,
    '지금 상황': n => `지금의 모습을 ${josa(n, '이', '가')} 보여 줘요.`,
    '걸림돌': (n, good) => `${josa(n, '이', '가')} 길 한가운데 서 있어요. ${good ? '좋은 카드도 이 자리에서는 지나치면 짐이 된다는 뜻이에요.' : '이 이야기를 풀면 길이 열려요.'}`,
    '숨은 마음': n => `마음 깊은 곳에 ${josa(n, '이', '가')} 숨어 있었어요.`,
    '할 일': n => `${josa(n, '이', '가')} 해야 할 일을 알려 줘요.`,
    '결과': n => `이 흐름의 끝에서 ${josa(n, '이', '가')} 기다려요.`
  };
  const good = p => { const y = CARD[p.id].yes; return p.rev ? [1, 0, 1][y] : y; };
  function total() {
    const n = picks.length, cs = picks.map(p => CARD[p.id]), last = picks[n - 1], out = [];
    if (spread.id === 'yn') { const g = good(last); return [['아니오', '아직은 반반', '예'][g], [['지금은 때가 아니라고 말해요. 서두르지 말고 카드가 짚어 준 부분부터 살펴보세요.', '어느 쪽으로도 기울 수 있어요. 카드가 말하는 조건이 갖춰지면 답이 바뀌어요.', '카드가 고개를 끄덕여요. 마음이 정한 쪽으로 움직여도 좋아요.'][g]]]; }
    const big = cs.filter(c => c.suit === 'm').length, rev = picks.filter(p => p.rev).length;
    if (n > 1) {
      out.push(big * 2 >= n ? `${n}장 가운데 ${big}장이 메이저 카드예요. 가볍게 지나갈 일이 아니라 한 시기를 가르는 큰 이야기예요.` : big ? `큰 흐름을 짚는 메이저 카드 ${cs.filter(c => c.suit === 'm').map(c => `‘${c.name}’`).join(', ')}에 특히 귀를 기울이세요. 나머지는 매일의 선택에 달려 있어요.` : '메이저 카드가 없어요. 운명보다 오늘의 작은 선택이 결과를 만드는 때예요.');
      const cnt = {}; cs.forEach(c => c.suit !== 'm' && (cnt[c.suit] = (cnt[c.suit] || 0) + 1));
      const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
      if (top && top[1] > 1) out.push({ w: '완드가 겹쳐 나왔어요. 생각보다 행동이 답을 가져다줘요.', c: '컵이 겹쳐 나왔어요. 이 문제의 뿌리는 사실보다 감정에 있어요.', s: '소드가 겹쳐 나왔어요. 머릿속이 복잡하니 말과 판단을 또렷하게 하는 것이 먼저예요.', p: '펜타클이 겹쳐 나왔어요. 돈, 몸, 시간처럼 손에 잡히는 것부터 챙기세요.' }[top[0]]);
      if (rev * 2 > n) out.push('뒤집힌 카드가 많아요. 밖에서 막힌 것이 아니라 안에서 머뭇거리고 있다는 뜻이니, 속도를 늦추고 마음부터 살피세요.');
      else if (!rev) out.push('뒤집힌 카드가 하나도 없어요. 힘이 막힘없이 흐르고 있어요.');
      const d = good(last) - good(picks[0]);
      out.push(d > 0 ? '뒤로 갈수록 밝아지는 흐름이에요. 지금 힘든 부분은 풀리는 쪽으로 움직이고 있어요.' : d < 0 ? '뒤로 갈수록 조심스러워지는 흐름이에요. 마지막 카드의 이야기를 미리 챙겨 두면 충분히 비켜 갈 수 있어요.' : good(last) === 2 ? '처음부터 끝까지 고르게 밝은 흐름이에요. 스스로를 믿어도 좋아요.' : '큰 오르내림 없이 이어지는 흐름이에요. 작은 변화 하나가 방향을 바꿔요.');
    } else out.push(last.rev ? '뒤집혀 나온 카드는 나쁜 뜻이 아니라, 힘이 안쪽으로 향해 있다는 신호예요. 오늘은 속도보다 마음을 먼저 살피세요.' : '바로 선 카드는 힘이 밖으로 뻗는다는 신호예요. 카드가 말하는 쪽으로 한 걸음 움직여 보세요.');
    return ['', out];
  }
  function startRead(from) {
    show('read'); focusI = -1; if (!from) opened = [];
    $('spread').style.setProperty('--w', spread.w);
    $('spread').innerHTML = picks.map((p, i) => `<figure><button type="button" class="card${opened.includes(i) ? ' open' : ''}" data-i="${i}" aria-label="${spread.pos[i]} 카드 뒤집기"><span><span class="bk" style='${backCSS()}'></span>${faceHTML(CARD[p.id], p.rev)}</span></button>${spread.pos[i]}</figure>`).join('');
    if (opened.length) sel(opened.at(-1)); else $('text').innerHTML = '';
    talk();
  }
  const talk = () => { const n = picks.length - opened.length; $('readSay').textContent = !n ? '모두 펼쳤어요. 카드를 누르면 풀이를 다시 볼 수 있어요.' : opened.length ? `아직 ${n}장이 남았어요. 다음 카드도 뒤집어 보세요.` : picks.length > 1 ? '왼쪽부터 한 장씩 눌러서 뒤집어 보세요.' : '카드를 눌러서 뒤집어 보세요.'; };
  $('spread').onclick = async e => {
    const b = e.target.closest('.card'); if (!b) return; const i = +b.dataset.i, p = picks[i], run = picks;
    if (opened.includes(i)) { Sound.click(); sel(i); return; }
    opened.push(i); b.classList.add('open'); Sound.flip(); Sound.reveal(CARD[p.id].suit, p.rev);
    b.setAttribute('aria-label', `${spread.pos[i]}: ${CARD[p.id].name} ${p.rev ? '역방향' : '정방향'}`);
    await wait(calm ? 0 : 380); if (cur !== 'read' || picks !== run) return;
    spark(b); sel(i); talk();
    if (opened.length === picks.length && !saved) finish();
  };
  function finish() {
    saved = true;
    const before = seenN(), fresh = picks.filter(p => !save.seen[p.id]).length;
    picks.forEach(p => save.seen[p.id] = (save.seen[p.id] || 0) + 1);
    save.log.unshift({ t: Date.now(), topic, spread: spread.id, cards: picks }); save.log.length = Math.min(save.log.length, 30); keep();
    const now = seenN(), nb = BACKS.find(b => b.need > before && b.need <= now), run = picks;
    $('toLog').hidden = false;
    got = nb ? `도감에 새 카드 ${fresh}장! 카드 뒷면 ‘${nb.name}’도 열렸어요.` : fresh ? `도감에 새 카드 ${fresh}장이 들어왔어요. (${now}/78)` : '';
    sel(focusI);
    setTimeout(() => { if (picks === run && cur === 'read') { nb ? Sound.unlock() : Sound.done(); } }, picks.length > 1 ? 1500 : 1900);
  }
  let got = '';
  function sel(i) {
    focusI = i; const p = picks[i], c = CARD[p.id], r = p.rev;
    document.querySelectorAll('#spread .card').forEach((b, k) => b.setAttribute('aria-current', k === i));
    const rows = topic === 'day' ? Object.keys(TOPIC).map(k => [TOPIC[k], c[k][r]]) : [[TOPIC[topic], c[topic][r]]];
    let h = `<div class="sheet"><p class="pos">${spread.pos[i]}</p><h3>${c.name}${r ? ' (역방향)' : ''}</h3><p class="key">${c.key[r]}</p><p>${LEAD[spread.pos[i]](c.name, good(p) === 2)}</p><p>${c.text[r]}</p><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></div>`;
    if (opened.length === picks.length) {
      const [ans, lines] = total();
      h += `<div class="sheet">${ans ? `<p class="pos">카드의 대답</p><p class="ans">${ans}</p>` : '<h3>전체 흐름</h3>'}${lines.map(l => `<p style="margin-top:10px">${l}</p>`).join('')}<blockquote>${CARD[picks.at(-1).id].say}</blockquote></div>` +
        (got ? `<p id="got">${got}</p>` : '') +
        `<div class="row" id="acts"><button class="btn go" type="button" data-a="again">다시 점 보기</button><button class="btn" type="button" data-a="copy">풀이 복사</button>${voice() ? '<button class="btn" type="button" data-a="talk">소리 내어 읽기</button>' : ''}</div>`;
    }
    $('text').innerHTML = h;
  }
  const plain = () => [`${TOPICS.find(t => t.id === topic).name}, ${spread.name}`, ...picks.map((p, i) => { const c = CARD[p.id]; return `${spread.pos[i]}: ${c.name}${p.rev ? ' (역방향)' : ''}\n${c.text[p.rev]}${topic === 'day' ? '' : ' ' + c[topic][p.rev]}`; }), [total()[0], ...total()[1]].filter(Boolean).join(' '), CARD[picks.at(-1).id].say].join('\n\n');
  const voice = () => 'speechSynthesis' in window && speechSynthesis.getVoices().find(v => v.lang.startsWith('ko'));
  if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', () => { if (cur === 'read' && focusI >= 0 && opened.length === picks.length && !$('text').querySelector('[data-a=talk]')) sel(focusI); });
  $('text').onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; Sound.click();
    if (b.dataset.a === 'again') show('ask');
    if (b.dataset.a === 'copy') { try { await navigator.clipboard.writeText(plain()); b.textContent = '복사했어요'; } catch { b.textContent = '복사하지 못했어요'; } }
    if (b.dataset.a === 'talk') {
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
      const u = new SpeechSynthesisUtterance(plain()); u.lang = 'ko-KR'; u.voice = voice(); u.rate = .95;
      const back = () => { Sound.setVol('m', save.m); b.textContent = '소리 내어 읽기'; };
      u.onend = u.onerror = back; Sound.setVol('m', save.m * .35); b.textContent = '그만 읽기'; speechSynthesis.speak(u);
    }
  };

  // ── 도감 ──
  let tab = 'all';
  function openBook() {
    show('book'); const n = seenN();
    $('bookT').textContent = `카드 도감 ${n}/78`; $('bookB').style.width = n / 78 * 100 + '%';
    $('backs').innerHTML = BACKS.map((b, i) => `<button type="button" role="radio" aria-checked="${i === save.back}" data-i="${i}" ${b.need > n ? 'disabled' : ''}><span style='${backCSS(i)}'></span>${b.name}${b.need > n ? `<br>${b.need}장 모으면 열려요` : ''}</button>`).join('');
    grid();
  }
  function grid() {
    $('tabs').innerHTML = [['all', '전체'], ...Object.entries(SUITS).map(([k, s]) => [k, s.name])].map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === tab}">${t}</button>`).join('');
    $('grid').innerHTML = CARDS.filter(c => tab === 'all' || c.suit === tab).map(c => save.seen[c.id] ? flat(c, 'button', `data-id="${c.id}"`) : '<div class="no" role="img" aria-label="아직 만나지 못한 카드">?</div>').join('');
  }
  $('backs').onclick = e => { const b = e.target.closest('button:not(:disabled)'); if (!b) return; save.back = +b.dataset.i; keep(); Sound.flip();[...$('backs').children].forEach((x, i) => x.setAttribute('aria-checked', i === save.back)); };
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.k; Sound.click(); grid(); };
  $('grid').onclick = e => {
    const b = e.target.closest('.card'); if (!b) return; const c = CARD[b.dataset.id];
    $('info').innerHTML = `${flat(c, 'div')}<div><h3>${c.name}</h3><p>${SUITS[c.suit].name}: ${SUITS[c.suit].note}. 지금까지 ${save.seen[c.id]}번 만났어요.</p>${[0, 1].map(r => `<h4>${r ? '역방향' : '정방향'}: ${c.key[r]}</h4><p>${c.text[r]}</p>`).join('')}<button class="btn x" type="button">닫기</button></div>`;
    $('info').showModal(); Sound.flip(); Sound.reveal(c.suit, 0);
  };
  for (const d of [$('info'), $('snd')]) d.onclick = e => { if (e.target === d || e.target.closest('.x')) { Sound.click(); d.close(); } };

  // ── 지난 점괘 ──
  function openLog() {
    show('log');
    $('list').innerHTML = save.log.length ? save.log.map((l, i) => { const d = new Date(l.t); return `<button type="button" data-i="${i}"><span>${l.cards.map(p => `<img class="${p.rev ? 'r' : ''}" src="${artOf(p.id)}" alt="">`).join('')}</span><div><b>${TOPICS.find(t => t.id === l.topic).name}, ${SPREADS.find(s => s.id === l.spread).name}</b>${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</div></button>`; }).join('') : '<p class="none">아직 본 점이 없어요.</p>';
  }
  function reopen(l) { topic = l.topic; spread = SPREADS.find(s => s.id === l.spread); picks = l.cards; opened = picks.map((_, i) => i); saved = true; got = ''; startRead(true); sel(0); refreshAsk(); }
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) { Sound.click(); reopen(save.log[b.dataset.i]); } };
  const refreshAsk = () => { [...$('topics').children].forEach((b, i) => { const on = TOPICS[i].id === topic; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });[...$('spreads').children].forEach((b, i) => { const on = SPREADS[i] === spread; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); };

  // ── 반짝임 ──
  function spark(el) {
    if (calm) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, src = svg(star(50, 50, 44, GOLD, 4, 6), 100, 100);
    for (let i = 0; i < 14; i++) {
      const s = new Image(), a = i / 14 * 6.28 + Math.random() * .4, d = r.width * (.7 + Math.random() * .6), k = .5 + Math.random() * .9; s.src = src; s.alt = ''; s.className = 'spark'; document.body.append(s);
      s.animate([{ transform: `translate(${x - 9}px,${y - 9}px) scale(0)`, opacity: 1 }, { transform: `translate(${x - 9 + Math.cos(a) * d}px,${y - 9 + Math.sin(a) * d}px) scale(${k}) rotate(90deg)`, opacity: 1, offset: .6 }, { transform: `translate(${x - 9 + Math.cos(a) * d * 1.15}px,${y + 8 + Math.sin(a) * d * 1.15}px) scale(0) rotate(160deg)`, opacity: 0 }], { duration: 800 + Math.random() * 350, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => s.remove(), 1300);
    }
  }

  // ── 단추와 소리 ──
  const on = (id, f) => $(id).addEventListener('click', () => { Sound.click(); f(); });
  on('begin', () => show('ask')); on('toHome', () => show('home')); on('goBook', openBook); on('toBook', openBook); on('toLog', openLog);
  on('toMix', startMix); on('toPick', startPick);
  on('toSnd', () => $('snd').showModal());
  for (const [id, k] of [['vm', 'm'], ['vf', 'f']]) { $(id).value = save[k] * 100; Sound.vol[k] = save[k]; $(id).oninput = e => { save[k] = e.target.value / 100; Sound.setVol(k, save[k]); if (k === 'f') Sound.pass(save.f); }; $(id).onchange = keep; }
  addEventListener('click', () => Sound.start(), true); addEventListener('keydown', () => Sound.start(), true);
  document.addEventListener('visibilitychange', () => document.hidden ? Sound.pause() : Sound.resume());
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (cur === 'pick') layFan(); fitCat(); }, 120); });
  // 좁고 긴 화면에서는 고양이를 키워 빈자리를 채운다
  const fitCat = () => { const s = $('scene'); if (cur === 'home') s.setAttribute('preserveAspectRatio', s.clientWidth / s.clientHeight < 1.5 ? 'xMidYMax slice' : 'xMidYMax meet'); };

  // 새 판이 올라와 화면이 다시 열려도 보던 점괘로 돌아온다
  const hotAPI = window.claude?.hot;
  hotAPI?.snapshot?.(() => cur === 'read' && saved ? { l: { topic, spread: spread.id, cards: picks } } : {});
  const boot = d => { show('home'); if (d?.l?.cards) reopen(d.l); };
  hotAPI?.ready ? hotAPI.ready(boot) : boot(hotAPI?.data);
}
