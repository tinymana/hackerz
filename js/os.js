// The desktop: windows, dock, launcher, notifications, sound and saving.
const $ = id => document.getElementById(id), KEY = 'hackerz.save.1';
const S = { user: '', money: 0, xp: 0, done: {}, upg: {}, pot: {}, inst: {}, cur: null, objs: [], home: {}, hist: [], peak: 0, bigHints: 0, strikes: 0, cracked: [], skills: {}, gd: 0, gn: 0, offers: [], mail: [], chat: [], read: {}, answers: {}, jar: {}, daily: {}, guided: false, wall: 'map', theme: 'teal', size: 14, wins: 0, losses: 0, pid: '', sec: '', el: 0 };
const BLANK = JSON.stringify(S);
const money = n => '$' + Math.round(n).toLocaleString('en-US'), rank = () => RANKS.filter(r => S.xp >= r[0]).pop()[1];
let live = false;
const ICON = {
  term: ['#33424a', '<path d="M6 8l4 4-4 4M12.5 16H18"/>'], browser: ['#1c5f8f', '<circle cx="12" cy="12" r="7.5"/><path d="M4.5 12h15M12 4.5c5 5 5 10 0 15M12 4.5c-5 5-5 10 0 15"/>'], mail: ['#2a8f7c', '<path d="M4.5 7h15v10.500h-15zM4.500 7.500l7.500 6 7.500-6"/>'],
  chat: ['#8a5a2a', '<path d="M5 6h14v9.500h-7L8 19v-3.500H5z"/>'], files: ['#3a6fa8', '<path d="M4 7h6l2 2h8v9.500H4z"/>'], edit: ['#54606b', '<path d="M7 4.500h10v15H7zM9.500 9h5M9.500 12h5M9.500 15h3"/>'], notes: ['#a08a2e', '<path d="M6 4.500h12v15H6zM9 4.500v15M11.500 9H15.500M11.500 12.500h4"/>'],
  report: ['#9c4a3c', '<path d="M6 4.500h8l4 4v11H6zM9 15l2 2 4-5"/>'], net: ['#1f6b5a', '<circle cx="6.500" cy="12" r="2"/><circle cx="17" cy="7" r="2"/><circle cx="17" cy="17" r="2"/><path d="M8.300 11l7-3.200M8.300 13l7 3.200"/>'], shop: ['#6b4a8f', '<path d="M6 9h12l-1 10H7zM9 9c0-5 6-5 6 0"/>'],
  online: ['#2f8f4a', '<path d="M5 19V13M10 19V9M15 19V5M20 19V11"/>'], duel: ['#a13a5a', '<path d="M5 5l12 12M19 5L7 17M15 19l4-4M5 15l4 4"/>'], log: ['#35424a', '<path d="M5 7h14M5 11h9M5 15h12M5 19h6"/>'], set: ['#4a5560', '<circle cx="12" cy="12" r="3"/><path d="M12 4.500v3M12 16.500v3M4.500 12h3M16.500 12h3M6.700 6.700l2.100 2.100M15.200 15.200l2.100 2.100M17.300 6.700l-2.100 2.100M8.800 15.200l-2.100 2.100"/>']
};
const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="background:${ICON[k][0]}">${ICON[k][1]}</svg>`;
const APPS = {}; // id: { name, icon, w, h, many, draw(win, arg), tick(win) }

const OS = {
  wins: [], z: 10, n: 0,
  small: () => innerWidth < 720,
  open(id, arg) {
    const A = APPS[id]; if (!A) return; $('launch').hidden = true; $('apps').setAttribute('aria-expanded', false); let w = !A.many && this.wins.find(x => x.id === id);
    if (!w) {
      const el = document.createElement('section'), W = innerWidth, H = innerHeight - 40, k = this.n++ % 6, ww = Math.min(A.w, W - 24), hh = Math.min(A.h, H - 90), spot = A.at ? A.at(W, H, ww, hh) : [(W - ww) / 2 + (k - 2.5) * 30, (H - 80 - hh) / 2 + (k - 2) * 22]; el.className = 'w ' + id; el.setAttribute('role', 'dialog');
      el.style.cssText = `left:${Math.max(8, Math.min(W - ww - 8, spot[0]))}px;top:${Math.max(6, Math.min(H - hh - 70, spot[1]))}px;width:${ww}px;height:${hh}px`; el.innerHTML = `<header>${icon(A.icon)}<h2>${A.name}</h2>${A.many ? '<button data-w="new" aria-label="New window">+</button>' : ''}<button data-w="min" aria-label="Minimise">&#8211;</button><button data-w="max" aria-label="Maximise">&#9633;</button><button data-w="close" aria-label="Close">&#10005;</button></header><div class="wb"></div><i class="rs"></i>`;
      w = { id, el, body: el.querySelector('.wb'), A, title(t) { el.querySelector('h2').textContent = t; el.setAttribute('aria-label', t); } }; w.title(A.name); this.wins.push(w); $('wins').append(el); this.wire(w); w.arg = arg; A.draw(w, arg);
    } else { w.el.hidden = false; if (arg !== undefined || A.redraw) { w.arg = arg; A.draw(w, arg); } }
    this.focus(w); return w;
  },
  focus(w) { if (!w) return; w.el.hidden = false; w.el.style.zIndex = ++this.z; this.top = w; for (const x of this.wins) x.el.classList.toggle('on', x === w); w.A.focus?.(w); this.dock(); },
  close(w) { w.A.close?.(w); w.el.remove(); this.wins = this.wins.filter(x => x !== w); this.next(); },
  next() { const v = this.wins.filter(x => !x.el.hidden).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]; this.top = v; v ? this.focus(v) : this.dock(); },
  wire(w) {
    const el = w.el, h = el.querySelector('header'); el.addEventListener('pointerdown', () => { if (this.top !== w) this.focus(w); }, true);
    h.addEventListener('click', e => { const a = e.target.closest('button')?.dataset.w; if (a === 'close') this.close(w); if (a === 'min') { el.hidden = true; this.next(); } if (a === 'max') el.classList.toggle('max'); if (a === 'new') this.open(w.id); });
    h.addEventListener('dblclick', e => { if (!e.target.closest('button')) el.classList.toggle('max'); });
    const drag = (t, f) => { let o = null; t.addEventListener('pointerdown', e => { if (e.target.closest('button') || el.classList.contains('max') || this.small()) return; o = [e.clientX, e.clientY, el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]; t.setPointerCapture(e.pointerId); }); t.addEventListener('pointermove', e => { if (o) f(e.clientX - o[0], e.clientY - o[1], o); }); t.addEventListener('pointerup', () => o = null); t.addEventListener('pointercancel', () => o = null); };
    drag(h, (x, y, o) => { el.style.left = Math.max(100 - o[4], Math.min(innerWidth - 100, o[2] + x)) + 'px'; el.style.top = Math.max(0, Math.min(innerHeight - 120, o[3] + y)) + 'px'; });
    drag(el.querySelector('.rs'), (x, y, o) => { el.style.width = Math.max(320, o[4] + x) + 'px'; el.style.height = Math.max(200, o[5] + y) + 'px'; });
  },
  // Redraw open windows that show changing things.
  poke(...ids) { for (const w of this.wins) if (ids.includes(w.id)) w.A.update ? w.A.update(w) : w.A.draw(w); this.dock(); this.bar(); },
  dock() {
    const p = ['files', 'browser', 'term', 'mail', 'chat', 'notes', 'report', 'online', 'set'], more = [...new Set(this.wins.map(w => w.id))].filter(i => !p.includes(i)), n = unread();
    $('dock').innerHTML = [...p, ...more].map(i => { const ws = this.wins.filter(w => w.id === i); return `<button data-app="${i}" class="${ws.length ? 'run' : ''} ${this.top?.id === i ? 'on' : ''}" aria-label="${APPS[i].name}">${icon(APPS[i].icon)}${i === 'mail' && n ? `<b>${n}</b>` : ''}<span>${APPS[i].name}</span></button>`; }).join('');
  },
  bar() {
    const c = G.cur, h = Math.round(G.heat); $('jobchip').hidden = !c; if (c) $('jobchip').textContent = c.client; $('trace').hidden = !c || !G.hosts.length || !!G.tap; $('risk').textContent = h + '%'; $('riskbar').style.width = h + '%'; $('trace').className = h >= 75 ? 'hot' : h >= 40 ? 'mid' : ''; $('who').textContent = S.user;
    const d = new Date(); $('clock').textContent = d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) + '  ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  },
  toast(title, text = '', act) { const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<strong></strong><p></p>`; t.firstChild.textContent = title; t.lastChild.textContent = text; t.tabIndex = 0; const go = () => { t.remove(); act?.(); }; t.onclick = go; t.onkeydown = e => { if (e.key === 'Enter') go(); }; $('toasts').append(t); while ($('toasts').childElementCount > 3) $('toasts').firstChild.remove(); setTimeout(() => t.remove(), 5000 + text.length * 55); },
  look() { document.body.dataset.theme = S.theme; document.body.dataset.wall = S.wall; document.body.style.setProperty('--ts', S.size + 'px'); }
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-app]')?.dataset.app; if (a) { const ws = OS.wins.filter(w => w.id === a), w = ws.sort((p, q) => q.el.style.zIndex - p.el.style.zIndex)[0]; if (w && e.target.closest('#dock')) { if (OS.top === w && !w.el.hidden) { w.el.hidden = true; OS.next(); } else OS.focus(w); } else OS.open(a); return; }
  if (!e.target.closest('#launch,#apps')) { $('launch').hidden = true; $('apps').setAttribute('aria-expanded', false); }
});
const HIDE = ['duel', 'log'];
function drawApps() { const q = $('find').value.toLowerCase(); $('lapps').innerHTML = Object.entries(APPS).filter(([i, a]) => !HIDE.includes(i) && (a.name + ' ' + (a.tags || '')).toLowerCase().includes(q)).map(([i, a]) => `<button data-app="${i}">${icon(a.icon)}<span>${a.name}</span></button>`).join('') || '<p>No app with that name.</p>'; }
$('apps').onclick = () => { const h = $('launch').hidden; $('launch').hidden = !h; $('apps').setAttribute('aria-expanded', h); if (h) { $('find').value = ''; drawApps(); $('find').focus(); } };
$('find').oninput = drawApps; $('find').onkeydown = e => { if (e.key === 'Enter') $('lapps').querySelector('button')?.click(); if (e.key === 'Escape') $('launch').hidden = true; };
$('jobchip').onclick = () => OS.open('mail', 'cur');
addEventListener('keydown', e => { if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 't' && live) { e.preventDefault(); OS.open('term'); } });

let sound = null;
function tone(f, t, v, type = 'triangle') { if (!sound) return; const o = sound.createOscillator(), g = sound.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, sound.currentTime); g.gain.exponentialRampToValueAtTime(.0001, sound.currentTime + t); o.connect(g).connect(sound.destination); o.start(); o.stop(sound.currentTime + t); }
const chime = () => { tone(880, .12, .05); setTimeout(() => tone(1320, .25, .05), 110); };
$('snd').onclick = () => { if (sound) { sound.close(); sound = null; } else { try { sound = new AudioContext(); tone(660, .15, .04); } catch {} } $('snd').textContent = 'Sound ' + (sound ? 'on' : 'off'); $('snd').setAttribute('aria-pressed', !!sound); };

function save() {
  if (!live) return; const p = '/home/' + S.user + '/'; S.home = Object.fromEntries(Object.entries(G.home.files).filter(([k]) => k.startsWith(p) && !k.endsWith('/live.log')).map(([k, f]) => [k.slice(p.length), f.d ? f : { c: f.c, o: f.o, m: f.m }]));
  if (!G.tap && !G.cur?.duel) Object.assign(S, { cur: G.cur?.id || null, objs: G.objs, peak: G.peak, bigHints: G.bigHints, strikes: G.strikes || 0, cracked: [...G.cracked.keys()], el: G.cur ? Date.now() - G.t0 : 0 }); Object.assign(S, { pot: G.pot, inst: G.inst, hist: G.history.slice(-80) });
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
}
function valid(d) { return d && typeof d === 'object' && typeof d.user === 'string' && /^[a-z][a-z0-9_-]{0,13}$/.test(d.user) && d.done && typeof d.done === 'object'; }
function stored() { try { const d = JSON.parse(localStorage.getItem(KEY)); return valid(d) ? d : null; } catch { return null; } }
