// The website's front page: a working terminal on the first client job, and the soundtrack.
{
const $ = i => document.getElementById(i), log = $('log'), scr = $('scr'), inp = $('cmd'), ps = $('ps'); let wait = null, busy = false, hist = [], hi = 0;
let listed = false;
const down = () => { scr.scrollTop = 1e9; }, line = (t, c) => { for (const l of String(t).split('\n')) { const d = document.createElement('div'); if (c) d.className = c; d.textContent = l; log.append(d); } down(); }, echo = (p, v) => { const d = document.createElement('div'), s = document.createElement('span'); d.className = 'c'; s.textContent = p; d.append(s, v); log.append(d); };
const prompt = () => { const s = G.s, h = '/home/' + s.user; ps.textContent = wait ? wait.label : `${s.user}@${s.host.name}:${s.cwd.replace(h, '~')}$`; down(); };
G.user = 'guest'; G.boot(); G.inst = { nmap: 1, gobuster: 1, john: 1, hashid: 1, whatweb: 1, 'redis-tools': 1 }; G.load(CONTRACTS[1]); G.objs[0] = true;
G.out = (t, c) => line(t, c); G.ask = label => { const T = G.term; return new Promise((ok, no) => { wait = { ok, no, label }; next(); prompt(); }).then(v => { G.term = T; return v; }); };
G.ui = (k, i, o) => { if (k === 'clear') log.textContent = ''; if (k === 'open' || k === 'hint') line('That is part of the full game. Press Play now.', 'win'); if (k === 'objective' && i) setTimeout(() => { line('\n' + (i === 3 ? 'You did it. ' : 'Found something. ') + o.why, 'win'); if (i === 3) line('That is the first client job. There are plenty more: press Play now.\n', 'win'); next(); }, 0); };
function next() {
  if (G.objs[3]) { $('next').innerHTML = '<a class="btn" href="play/">Play now</a>'; return; } const got = G.home.files['/home/guest/patrons_export.csv'], c = wait ? (/password/.test(wait.label) ? '(press Enter)' : /^Name/.test(wait.label) ? 'anonymous' : got ? 'bye' : listed ? 'get patrons_export.csv' : 'ls') : !G.objs[1] ? 'nmap -sV 10.20.1.5' : got ? 'cat patrons_export.csv' : 'ftp 10.20.1.5'; $('next').innerHTML = [c, ...(wait ? [] : ['help'])].map(x => `<button type="button">${esc(x)}</button>`).join('');
}
async function go(v) {
  if (wait) { const w = wait; wait = null; if (/^ftp>/.test(w.label) && v.trim() === 'ls') listed = true; echo(w.label, /password/.test(w.label) ? '' : v); w.ok(v); setTimeout(() => { next(); prompt(); }, 0); return; } if (busy) return; echo(ps.textContent + ' ', v); if (!v.trim()) return; hist.push(v); hi = hist.length; busy = true;
  try { await run(v); } catch (e) { line(e instanceof Err ? e.message : 'Something went wrong.', 'err'); } busy = false; wait = null; next(); prompt();
}
$('line').onsubmit = e => { e.preventDefault(); if (busy && !wait) return; const v = inp.value; inp.value = ''; go(v); };
inp.onkeydown = e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); hi = Math.max(0, Math.min(hist.length, hi + (e.key === 'ArrowUp' ? -1 : 1))); inp.value = hist[hi] || ''; } if (e.ctrlKey && e.key === 'c' && busy) { G.abort = true; const w = wait; wait = null; w?.no(new Err('^C')); } };
scr.onclick = () => { if (!String(getSelection())) inp.focus({ preventScroll: true }); }; $('next').onclick = e => { const b = e.target.closest('button'); if (b && !(busy && !wait)) go(b.textContent === '(press Enter)' ? '' : b.textContent); };
line('Welcome to Lantern Row Security.\nTarget: Brightwater Library, 10.20.1.5. You have written permission.\n', 'dim'); prompt(); next();

// ---------- soundtrack ----------
const T = [['cold-boot', 'Cold Boot', 'Dark synthwave', '#5d3bb0'], ['graveyard-shift', 'Graveyard Shift', 'Lo-fi', '#8a5324'], ['packet-storm', 'Packet Storm', 'Drum and bass', '#1b6590'], ['intrusion', 'Intrusion', 'Industrial techno', '#962a3a']], P = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3l11 7-11 7z"/></svg>', Q = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>', wave = (p, c) => `<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">${p.map((v, i) => `<rect x="${i * 4}" y="${50 - v / 2}" width="2.6" height="${Math.max(3, v)}" fill="${c}"/>`).join('')}</svg>`;
$('trk').innerHTML = T.map((t, i) => `<button type="button" data-i="${i}" style="--c:${t[3]}" aria-label="Play ${t[1]}"><i>${P}</i><span><b>${t[1]}</b>${t[2]}</span><span class="w">${wave(PEAKS[t[0]], '#ffffff59')}<div>${wave(PEAKS[t[0]], '#fff')}</div></span><em>3:00</em></button>`).join('').replace(/<span class="w">(.*?)<\/div><\/span>/gs, '<div class="w">$1</div></div>');
let au = null, cur = -1; const B = [...$('trk').children], face = () => B.forEach((b, i) => { const on = i === cur && au && !au.paused; b.querySelector('i').innerHTML = on ? Q : P; b.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + T[i][1]); });
$('trk').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; if (i === cur) { au.paused ? au.play() : au.pause(); return; } au?.pause(); if (cur >= 0) B[cur].style.setProperty('--p', '0%'); cur = i; au = new Audio(`assets/music/${T[i][0]}.mp3`); au.volume = .6; const a = au; a.onplay = a.onpause = a.onended = face; a.ontimeupdate = () => { if (a === au && a.duration) b.style.setProperty('--p', a.currentTime / a.duration * 100 + '%'); }; a.play().catch(face); };
$('wm').innerHTML = `<path fill="#12433f" d="${WORLD.land}"/><path fill="none" stroke="#1f6b62" stroke-width=".7" d="${WORLD.borders}"/>`;
}
