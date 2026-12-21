// The desktop: login, windows, terminal input, map, meters and saving.
{
const $ = id => document.getElementById(id), KEY = 'hackerz.save.1';
const S = { user: '', money: 0, xp: 0, done: {}, upg: {}, pot: {}, cur: null, objs: [], home: {}, hist: [], peak: 0, bigHints: 0, strikes: 0, cracked: [] };
let waiting = null, busy = false, hIdx = 0, level = 0, open = null, sound = null, on = false, pulse = 0, graded = null;
const money = n => '$' + Math.round(n).toLocaleString('en-US'), rank = () => RANKS.filter(r => S.xp >= r[0]).pop()[1];
const hintText = h => typeof h === 'function' ? h() : h, wide = () => innerWidth > 1080;

// ---------- saving ----------
function save() {
  if (!on) return; const p = '/home/' + S.user + '/'; S.home = Object.fromEntries(Object.entries(G.home.files).filter(([k]) => k.startsWith(p)).map(([k, f]) => [k.slice(p.length), f.d ? f : { c: f.c, o: f.o, m: f.m }]));
  Object.assign(S, { pot: G.pot, cur: G.cur?.id || null, objs: G.objs, hist: G.history.slice(-80), peak: G.peak, bigHints: G.bigHints, strikes: G.strikes || 0, cracked: [...G.cracked.keys()] });
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
}
function valid(d) { return d && typeof d === 'object' && typeof d.user === 'string' && /^[a-z][a-z0-9_-]{0,13}$/.test(d.user) && d.done && typeof d.done === 'object'; }
function stored() { try { const d = JSON.parse(localStorage.getItem(KEY)); return valid(d) ? d : null; } catch { return null; } }

// ---------- terminal ----------
G.out = (t, cls) => { const f = document.createDocumentFragment(); for (const l of String(t).split('\n')) { const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = l; f.append(d); } $('log').append(f); while ($('log').childElementCount > 900) $('log').firstChild.remove(); $('scr').scrollTop = 1e9; pulse = Math.min(1, pulse + .15); };
G.ask = (label, secret) => new Promise((ok, no) => { waiting = { ok, no, label, secret }; prompt(); });
function prompt() {
  const s = G.s, home = s.user === 'root' ? '/root' : '/home/' + s.user, cwd = s.cwd === home ? '~' : s.cwd.startsWith(home + '/') ? '~' + s.cwd.slice(home.length) : s.cwd;
  $('ps').textContent = waiting ? waiting.label : `${s.user}@${s.host.name}:${cwd}${s.user === 'root' ? '#' : '$'}`; $('cmd').classList.toggle('secret', !!waiting?.secret);
  $('line').classList.toggle('busy', busy && !waiting); $('line').classList.toggle('root', s.user === 'root' && !waiting); $('termt').textContent = `Terminal: ${s.user}@${s.host.name} ${s.host.ip}`; $('scr').scrollTop = 1e9;
}
async function enter(v) {
  if (waiting) { const w = waiting; waiting = null; echo(w.label, w.secret ? '' : v); prompt(); w.ok(v); return; }
  if (busy) return; echo($('ps').textContent + ' ', v); if (!v.trim()) return; G.history.push(v); hIdx = G.history.length; busy = true; prompt(); click(1);
  try { await run(v); } catch (e) { if (e.message !== '^C') G.out(e instanceof Err ? e.message : 'bash: internal error: ' + e.message, 'err'); if (!(e instanceof Err)) console.error(e); }
  busy = false; waiting = null; prompt(); save();
}
function echo(p, v) { const d = document.createElement('div'); d.className = 'cmd'; const s = document.createElement('span'); s.textContent = p; d.append(s, v); $('log').append(d); $('scr').scrollTop = 1e9; }
function stop() { if (!busy && !waiting) { echo($('ps').textContent + ' ', $('cmd').value + '^C'); $('cmd').value = ''; return; } G.abort = true; const w = waiting; waiting = null; w?.no(new Err('^C')); }
function complete() {
  if (waiting) return; const i = $('cmd'), v = i.value, m = v.match(/(\S*)$/)[1], first = /(^|[|;&]\s*|sudo\s+)\S*$/.test(v) && !m.includes('/'); let c = [];
  if (first) c = Object.keys(CMD).filter(k => k.startsWith(m) && (!CMD[k].kit || G.host.player)); else { const eq = m.lastIndexOf('=') + 1, q = m.slice(eq), cut = q.lastIndexOf('/') + 1, d = q.slice(0, cut), b = q.slice(cut); try { const p = FS.abs(G.s, d || '.'); c = FS.list(G.s, p).filter(k => k.startsWith(b) && (b || k[0] !== '.')).map(k => m.slice(0, eq) + d + k + (FS.isDir(G.host, normPath(p + '/' + k)) ? '/' : '')); } catch {} }
  if (!c.length) return; let pre = c[0]; for (const k of c) while (!k.startsWith(pre)) pre = pre.slice(0, -1);
  if (pre.length > m.length || c.length === 1) i.value = v.slice(0, v.length - m.length) + pre + (c.length === 1 && !pre.endsWith('/') ? ' ' : ''); else { echo($('ps').textContent + ' ', v); G.out(c.map(k => k.replace(/.*\/(?=.)/, '')).join('  ')); }
}
function hist(d) { if (waiting) return; hIdx = Math.max(0, Math.min(G.history.length, hIdx + d)); $('cmd').value = G.history[hIdx] || ''; }
$('line').onsubmit = e => { e.preventDefault(); const v = $('cmd').value; if (busy && !waiting) return; $('cmd').value = ''; enter(v); };
$('cmd').onkeydown = e => {
  if (e.key === 'Tab' && !e.shiftKey && $('cmd').value) { e.preventDefault(); complete(); } else if (e.key === 'ArrowUp') { e.preventDefault(); hist(-1); } else if (e.key === 'ArrowDown') { e.preventDefault(); hist(1); }
  else if (e.ctrlKey && e.key === 'c' && $('cmd').selectionStart === $('cmd').selectionEnd && !String(getSelection())) { e.preventDefault(); stop(); } else if (e.ctrlKey && e.key === 'l') { e.preventDefault(); G.ui('clear'); }
  if (e.key.length === 1) click(0);
};
$('scr').onclick = e => { if (!String(getSelection())) $('cmd').focus({ preventScroll: true }); };
const KEYS = [['Tab', complete], ['Up', () => hist(-1)], ['Ctrl C', stop], ...['|', '/', '-', '~', '"', "'", '>', '.'].map(c => [c, () => { const i = $('cmd'), p = i.selectionStart; i.setRangeText(c, p, i.selectionEnd, 'end'); }])];
$('keys').innerHTML = KEYS.map((k, i) => `<button type="button" data-k="${i}">${esc(k[0])}</button>`).join('');
$('keys').onpointerdown = e => e.preventDefault(); $('keys').onclick = e => { const k = e.target.dataset.k; if (k) { KEYS[k][1](); $('cmd').focus(); } };

// ---------- sound ----------
function tone(f, t, v, type = 'square') { if (!sound) return; const o = sound.createOscillator(), g = sound.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, sound.currentTime); g.gain.exponentialRampToValueAtTime(.0001, sound.currentTime + t); o.connect(g).connect(sound.destination); o.start(); o.stop(sound.currentTime + t); }
const click = k => tone(k ? 420 : 1500 + Math.random() * 500, k ? .06 : .018, .02);
$('snd').onclick = () => { if (sound) { sound.close(); sound = null; } else { try { sound = new AudioContext(); tone(660, .15, .04, 'triangle'); } catch {} } $('snd').textContent = 'Sound ' + (sound ? 'on' : 'off'); $('snd').setAttribute('aria-pressed', !!sound); };

// ---------- events from the shell ----------
G.ui = (k, d) => {
  if (k === 'clear') $('log').textContent = '';
  if (k === 'open') show(d); if (k === 'hint') hint(true); if (k === 'save') save();
  if (k === 'objective') { level = 0; tone(880, .12, .05, 'triangle'); setTimeout(() => tone(1320, .25, .05, 'triangle'), 110); save(); }
  if (k === 'blocked') tone(110, .7, .09, 'sawtooth'); if (k === 'strike') tone(160, .5, .08, 'sawtooth');
  if (k === 'heat') { pulse = 1; meters(); return; }
  paint();
};
function hint(term) {
  const c = G.cur, i = G.objs.indexOf(false); if (!c || i < 0) { if (term) G.out(c ? 'Nothing left to find. Type "report".' : 'Open the contract board first: jobs'); return; }
  if (level < 3) { level++; if (level === 3) { G.bigHints++; save(); } } const h = hintText(c.obj[i].h[level - 1]); if (term) { G.out(`Hint ${level} of 3 for: ${c.obj[i].t}`, 'dim'); G.out(h, 'why'); } job();
}
function meters() { const h = Math.round(G.heat), b = document.querySelector('.risk'); $('risk').textContent = h + '%'; $('riskbar').style.width = h + '%'; b.classList.toggle('mid', h >= 40 && h < 75); b.classList.toggle('hot', h >= 75); }
function paint() { meters(); $('funds').textContent = money(S.money); $('rank').textContent = rank(); $('where').textContent = G.cur ? `${G.cur.client}, ${G.cur.place}` : 'No active contract'; $('dock').querySelector('[data-win=report]').classList.toggle('call', !!G.cur && G.objs.every(Boolean)); job(); map(); topo(); }

function job() {
  const c = G.cur, n = G.objs.indexOf(false);
  $('now').textContent = !c ? 'No active contract. Tap to pick one.' : n < 0 ? 'All done. Tap to write the report.' : `${n + 1} of ${c.obj.length}: ${c.obj[n].t}`;
  if (!c) { $('jobin').innerHTML = '<h3>Between jobs</h3><p>Pick your next contract from the board.</p><button class="go" data-win="jobs">Open contracts</button>'; return; }
  $('jobin').innerHTML = `<div><h3>${c.title}</h3><p class="dim">${c.client}</p></div><ol>${c.obj.map((o, i) => `<li class="${G.objs[i] ? 'done' : i === n ? 'cur' : ''}"><span>${esc(o.t)}</span></li>`).join('')}</ol>` +
    (n < 0 ? '<button class="go" data-win="report">Write the report</button>' : `<div class="hints">${c.obj[n].h.slice(0, level).map(h => `<p>${esc(hintText(h))}</p>`).join('')}${level < 3 ? `<button id="hintb">${['I need a nudge', 'Which tool?', 'Show the command (5% off the fee)'][level]}</button>` : ''}</div>`) + `<p class="brief">${esc(c.brief)}</p><p class="dim">Learning: ${c.skill}</p>`;
}
$('jobin').onclick = e => { if (e.target.id === 'hintb') hint(false); };
$('now').onclick = () => { const c = G.cur; if (!c) show('jobs'); else if (G.objs.every(Boolean)) show('report'); else tab('job'); };

// ---------- map and network ----------
const XY = ([a, o]) => [(o + 180) / 360 * 1000, (82 - a) / 140 * 440];
$('map').innerHTML = `${Array.from({ length: 9 }, (_, i) => `<path class="grid" d="M${(i + 1) * 100} 0V440"/>`).join('')}${[1, 2, 3].map(i => `<path class="grid" d="M0 ${i * 110}H1000"/>`).join('')}<path class="land" d="${WORLD.land}"/><path class="bord" d="${WORLD.borders}"/><g id="route"></g>`;
function map() {
  const c = G.cur, pts = [HQ, c?.relay, c?.at].filter(Boolean).map(XY), far = pts.length > 1; let g = '';
  for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i], l = Math.hypot(x - a, y - b); if (l > 1) g += `<path class="arc" d="M${a} ${b}Q${(a + x) / 2} ${Math.max(8, (b + y) / 2 - l * .3)} ${x} ${y}"/>`; }
  pts.forEach(([x, y], i) => { const last = i === pts.length - 1; g += `<circle cx="${x}" cy="${y}" r="${last ? 7 : 5}"/>`; if (last) { g += `<circle class="ring" cx="${x}" cy="${y}" r="15"/><text x="${x > 700 ? x - 22 : x + 22}" y="${y + 34}" text-anchor="${x > 700 ? 'end' : 'start'}">${c ? c.place : 'Edinburgh'}</text>`; } });
  $('route').innerHTML = g; $('mapt').textContent = c?.relay ? `Edinburgh, through one relay, to ${c.place}. The client knows which address you come from.` : 'You are on your own machine in Edinburgh.';
}
function topo() {
  const v = $('topo'), W = v.clientWidth || 300, H = v.clientHeight || 140, hs = G.hosts, near = hs.filter(h => h.nets.includes('vpn') && (G.known.has(h.ip) || h.oos)), deep = hs.filter(h => !h.nets.includes('vpn') && G.known.has(h.ip)), pos = new Map([[G.home, [Math.max(48, W * .15), H / 2]]]);
  near.forEach((h, i) => pos.set(h, [W * (deep.length ? .5 : .72), H * (i + 1) / (near.length + 1)])); deep.forEach((h, i) => pos.set(h, [W - 58, H * (i + 1) / (deep.length + 1)])); const piv = near.find(h => h.nets.length > 1);
  v.setAttribute('viewBox', `0 0 ${W} ${H}`); let s = ''; const P = h => pos.get(h);
  for (const h of [...near, ...deep]) { if (h.oos) continue; const a = P(deep.includes(h) ? piv || G.home : G.home), b = P(h); s += `<line class="${G.owned.has(h.ip) ? 'on' : ''}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`; }
  for (const [h, [x, y]] of pos) s += `<g class="${h.oos ? 'oos' : h.player || G.owned.has(h.ip) ? 'own' : ''} ${G.host === h ? 'here' : ''}"><rect x="${x - 11}" y="${y - 11}" width="22" height="22"/><text x="${x}" y="${y - 19}">${h.name}</text><text class="s" x="${x}" y="${y + 28}">${h.oos ? 'out of scope' : h.seen ? h.seen + ' open port' + (h.seen > 1 ? 's' : '') : h.ip}</text></g>`;
  v.innerHTML = s;
}
const bars = []; function traffic() {
  const c = $('traf'), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== w) c.width = w; if (c.height !== h) c.height = h; const n = Math.ceil(w / 6); bars.push(.05 + Math.random() * .07 + pulse * (.45 + Math.random() * .45)); while (bars.length > n) bars.shift();
  const x = c.getContext('2d'); x.clearRect(0, 0, w, h); bars.forEach((b, i) => { x.fillStyle = b > .6 ? '#ffd27d' : b > .25 ? '#7dffb4' : '#2f8276'; const k = Math.min(1, b) * (h - 10); x.fillRect((n - bars.length + i) * 6, h - k, 4, k); }); pulse *= .8;
}
setInterval(() => { if (on && !document.hidden) traffic(); }, 180);
setInterval(() => { if (on && G.heat > 0 && !document.hidden) { G.heat = Math.max(0, G.heat - (G.has('cool') ? .9 : .45)); meters(); } }, 1000);
const ro = new ResizeObserver(() => on && topo()); ro.observe($('topo'));

// ---------- windows ----------
function tab(t) { $('grid').dataset.tab = t; document.querySelectorAll('#dock .t').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); if (t === 'term') $('cmd').focus(); if (t === 'side') topo(); }
function show(w) { open = w; const [t, b] = WIN[w](); $('wint').textContent = t; $('winb').innerHTML = b; $('win').hidden = false; $('winb').scrollTop = 0; $('winx').focus(); }
function hide() { $('win').hidden = true; open = null; if (wide() || $('grid').dataset.tab === 'term') $('cmd').focus(); }
function shuffled(c, qi) { const r = rng(c.id.charCodeAt(1) * 31 + qi * 7 + 3), a = c.quiz[qi].a.map((t, i) => [r(), i]); return a.sort((p, q) => p[0] - q[0]).map(p => p[1]); }
const unlocked = i => i === 0 || S.done[CONTRACTS[i - 1].id];
const WIN = {
  jobs: () => ['Contracts', CONTRACTS.map((c, i) => { const d = S.done[c.id], cur = G.cur?.id === c.id; return `<div class="item ${unlocked(i) ? '' : 'lock'}"><div><h3>${c.title}</h3><p>${c.client}, ${c.place}</p><p class="dim">${c.skill}</p></div><div class="row"><span class="m">${d ? 'Grade ' + d + '. Replay pays ' + money(c.pay * .25) : money(c.pay)}</span>${cur ? '<button data-act="back">Active</button>' : unlocked(i) ? `<button class="${d ? '' : 'go'}" data-take="${c.id}">${d ? 'Replay' : 'Accept'}</button>` : '<span class="dim">Finish the one before</span>'}</div></div>`; }).join('')],
  manual: () => ['Field manual', `<div class="man"><p>What each technique is, how testers use it, and how defenders stop it.</p>${MANUAL.map(m => `<details ${G.cur?.id === m.x ? 'open' : ''}><summary>${esc(m.t)}</summary><p>${esc(m.b)}</p>${m.c ? `<pre>${esc(m.c.join('\n'))}</pre>` : ''}<p><b>Defence.</b> ${esc(m.d)}</p></details>`).join('')}<details><summary>Where to practise for real, legally</summary>${PRACTICE.map(p => `<p><a href="${p[1]}" target="_blank" rel="noopener">${p[0]}</a><br>${p[2]}</p>`).join('')}</details></div>`],
  shop: () => ['Upgrades', `<p>You have ${money(S.money)}.</p>` + UPGRADES.map(u => `<div class="item"><div><h3>${u.name}</h3><p>${u.d}</p></div>${S.upg[u.id] ? '<span class="m">Installed</span>' : `<button data-buy="${u.id}" ${S.money < u.cost ? 'disabled' : ''}>Buy for ${money(u.cost)}</button>`}</div>`).join('')],
  settings: () => ['Settings', `<h3>Progress</h3><p>Your game saves in this browser. To move it to another device, copy this code and paste it there.</p><textarea id="code" rows="4" readonly aria-label="Your save code">${b64e(JSON.stringify(S))}</textarea><div class="row"><button data-act="copy">Copy code</button></div><h3>Load a save code</h3><textarea id="codein" rows="3" aria-label="Paste a save code"></textarea><div class="row"><button data-act="load">Load it</button></div><p id="setmsg" role="status"></p><h3>Start over</h3><div class="row"><button data-act="wipe">Erase my progress</button></div>`],
  report() {
    const c = G.cur; if (graded) return result(); if (!c) return ['Report', '<p>No active contract. Take one from the contract board first.</p>'];
    if (!G.objs.every(Boolean)) return ['Report', `<h3>Not ready yet</h3><p>${G.objs.filter(Boolean).length} of ${c.obj.length} objectives are done. The report opens when you have finished them all.</p>`];
    return [`Report for ${c.client}`, `<p>The client pays for this part. Pick the best answer to each.</p><form id="rep">${c.quiz.map((q, i) => `<fieldset class="q"><legend>${esc(q.q)}</legend>${shuffled(c, i).map(k => `<label><input type="radio" name="q${i}" value="${k}" required><span>${esc(q.a[k])}</span></label>`).join('')}</fieldset>`).join('<br>')}<br><button class="go">Send the report</button></form>`];
  }
};
function grade(ans) {
  const c = G.cur, right = ans.filter(a => a === 0).length, frac = right / ans.length, again = !!S.done[c.id], bill = []; let p = c.pay * (again ? .25 : 1); bill.push([again ? 'Replay fee' : 'Contract fee', p]);
  const cut = (t, f) => { if (f) { bill.push([t, p * f]); } }; if (frac < 1) cut(`Report answers, ${right} of ${ans.length} right`, -(1 - frac) * .4); const live = c.hosts().length > 0; if (live && G.peak < 50) cut('Stayed under 50% trace risk', .2); if (G.strikes) cut('Out-of-scope attempts', -Math.min(.5, .25 * G.strikes)); if (G.bigHints) cut('Commands shown by hints', -.05 * Math.min(6, G.bigHints));
  const tot = Math.max(0, bill.reduce((s, b) => s + b[1], 0)), sc = frac * 60 + (!live || G.peak < 50 ? 20 : G.peak < 90 ? 10 : 0) + Math.max(0, 20 - G.bigHints * 4) - (G.strikes || 0) * 20, g = sc >= 96 ? 'S' : sc >= 80 ? 'A' : sc >= 60 ? 'B' : 'C', old = S.done[c.id], before = rank();
  S.money += tot; if (!again) S.xp += c.xp; if (!old || 'SABC'.indexOf(g) < 'SABC'.indexOf(old)) S.done[c.id] = g; graded = { c, ans, bill, tot, g, up: rank() !== before && rank() }; G.cur = null; G.objs = []; G.hosts = []; G.stack.length = 1; G.heat = 0; save(); tone(523, .3, .05, 'triangle'); setTimeout(() => tone(784, .5, .05, 'triangle'), 160); paint(); prompt(); show('report');
}
function result() {
  const { c, ans, bill, tot, g, up } = graded, i = CONTRACTS.indexOf(c), nx = CONTRACTS[i + 1];
  return [`Report accepted: ${c.client}`, `<div class="grade"><strong aria-label="Grade ${g}">${g}</strong><div class="bill">${bill.map(b => `<span>${esc(b[0])}</span><span>${b[1] < 0 ? '-' : ''}${money(Math.abs(b[1]))}</span>`).join('')}<b>Paid</b><b>${money(tot)}</b></div></div>${up ? `<h3>Promoted to ${up}</h3>` : ''}<h3>What we told them to fix</h3><p>${esc(c.fix)}</p>${c.quiz.map((q, k) => `<div class="q"><legend>${esc(q.q)}</legend>${ans[k] !== 0 ? `<label class="wrong"><span></span>${esc(q.a[ans[k]])}</label>` : ''}<label class="right"><span></span>${esc(q.a[0])}</label><p>${esc(q.w)}</p></div>`).join('')}${nx ? `<button class="go" data-take="${nx.id}">Next contract: ${nx.title}</button>` : `<h3>That is every contract</h3><p>You have now done a full engagement from a blank prompt to root. The next step is a real practice range. Start with <a href="${PRACTICE[0][1]}" target="_blank" rel="noopener">${PRACTICE[0][0]}</a>: it is free and legal, and it uses the same commands you just learned.</p>`}`];
}
function take(id) {
  const c = CONTRACTS.find(x => x.id === id); if (!c || !unlocked(CONTRACTS.indexOf(c))) return; if (busy) stop(); graded = null; level = 0; G.load(c); hide(); tab('term'); $('log').textContent = '';
  G.out(`NEW CONTRACT: ${c.title}`, 'ok'); G.out(`${c.client}, ${c.place}\n`, 'dim'); G.out(c.brief); G.out(`\nIn scope: ${c.scope.in.join('\n          ')}`); if (c.scope.out.length) G.out(`Off limits: ${c.scope.out.join('\n            ')}`, 'err'); G.out('\nType help for commands, hint if you are stuck.\n', 'dim'); prompt(); paint(); save();
}
$('winb').addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'rep') { const f = new FormData(e.target); grade(G.cur.quiz.map((_, i) => +f.get('q' + i))); } });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.win) { if (d.win === open) hide(); else { if (d.win !== 'report') graded = null; show(d.win); } } else if (d.tab) { hide(); tab(d.tab); } else if (d.take) take(d.take); else if (d.buy) { const u = UPGRADES.find(x => x.id === d.buy); if (S.money >= u.cost && !S.upg[u.id]) { S.money -= u.cost; S.upg[u.id] = 1; G.upg = S.upg; save(); paint(); show('shop'); } }
  else if (d.act === 'back') hide(); else if (d.act === 'copy') navigator.clipboard?.writeText($('code').value).then(() => { $('setmsg').textContent = 'Copied.'; }, () => { $('code').select(); $('setmsg').textContent = 'Selected. Copy it with your keyboard.'; });
  else if (d.act === 'load') { try { const s = JSON.parse(b64d($('codein').value)); if (!valid(s)) throw 0; start(s); hide(); } catch { $('setmsg').textContent = 'That is not a HACKERZ save code.'; } }
  else if (d.act === 'wipe') { if (d.sure) { try { localStorage.removeItem(KEY); } catch {} on = false; location.reload(); } else { d.sure = 1; b.textContent = 'Press again to erase everything'; } }
});
$('winx').onclick = hide; addEventListener('keydown', e => { if (e.key === 'Escape' && open) hide(); });
{ const w = $('win'), h = w.querySelector('header'); let o = null; h.onpointerdown = e => { if (e.target.closest('button') || innerWidth <= 600) return; const r = w.getBoundingClientRect(); o = [e.clientX - r.left, e.clientY - r.top]; h.setPointerCapture(e.pointerId); w.style.margin = 0; }; h.onpointermove = e => { if (!o) return; w.style.left = Math.max(80 - w.offsetWidth, Math.min(innerWidth - 80, e.clientX - o[0])) + 'px'; w.style.top = Math.max(0, Math.min(innerHeight - 50, e.clientY - o[1])) + 'px'; }; h.onpointerup = () => o = null; }

// ---------- login ----------
function start(d) {
  Object.assign(S, d); G.user = S.user; G.upg = S.upg ||= {}; G.pot = S.pot ||= {}; G.history = [...(S.hist || [])]; hIdx = G.history.length; G.cur = null; G.objs = []; G.hosts = []; G.boot(); graded = null; level = 0;
  for (const [k, f] of Object.entries(S.home || {})) if (f && typeof f.m === 'string') G.home.files['/home/' + S.user + '/' + k] = f;
  const c = CONTRACTS.find(x => x.id === S.cur); if (c) { const o = [...S.objs], pk = S.peak, bh = S.bigHints, st = S.strikes, cr = S.cracked || []; G.load(c); G.objs = c.obj.map((_, i) => !!o[i]); G.peak = pk || 0; G.bigHints = bh || 0; G.strikes = st || 0; cr.forEach(k => G.cracked.set(k, 1)); }
  $('title').hidden = true; $('desk').hidden = false; document.body.className = ''; on = true; $('log').textContent = ''; tab('term'); prompt(); paint(); save();
}
async function bootUp(fresh) {
  const q = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1; busy = true; prompt(); for (const l of ['kestrel boot 6.8.0-49-generic', 'mounting encrypted home ......... ok', 'tunnel to client networks ....... ok', 'loading conscience .............. ok']) { G.out(l, 'dim'); click(1); await sleep(170 * q); } busy = false; prompt();
  if (fresh) take('c0'); else { G.out(`\nWelcome back, ${S.user}. ${rank()}, ${money(S.money)}.`, 'ok'); G.out(G.cur ? `Active contract: ${G.cur.title}. Remote logins were closed when you left.\nNext: ${G.cur.obj[G.objs.indexOf(false)]?.t || 'write the report'}\n` : 'Type jobs to open the contract board.\n'); prompt(); if (!G.cur) show('jobs'); }
}
const old = stored(); if (old) { $('handle').value = old.user; $('enter').textContent = 'Log back in'; $('motd').textContent = `Welcome back, ${old.user}. ${Object.keys(old.done).length} of ${CONTRACTS.length} contracts finished.`; }
$('login').onsubmit = e => {
  e.preventDefault(); let u = $('handle').value.toLowerCase().replace(/[^a-z0-9_-]/g, '').replace(/^[^a-z]+/, '').slice(0, 14) || 'operator'; if (['root', 'daemon'].includes(u)) u = 'notroot';
  if (old && old.user === u) { start(old); bootUp(false); } else if (old && !e.target.dataset.sure) { e.target.dataset.sure = 1; $('motd').textContent = `This replaces ${old.user}'s saved game in this browser. Press again to go ahead.`; $('enter').textContent = 'Start a new game'; } else { start({ ...S, user: u }); bootUp(true); }
};
// Keeps the player at the desk when a new version of a hosted page reloads it.
const hot = window.claude?.hot; hot?.snapshot(() => { save(); return { in: on }; }); hot?.ready?.(d => { const s = d?.in && stored(); if (s) start(s); });
if (matchMedia('(pointer:fine)').matches) $('handle').focus();
window.HZ = { G, S, enter, take, get busy() { return busy; }, get asking() { return !!waiting; } };
}
