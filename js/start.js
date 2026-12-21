// Sign-in.
function start(d) {
  Object.assign(S, JSON.parse(BLANK), d); G.user = S.user; G.upg = S.upg; G.pot = S.pot; G.inst = S.inst; G.history = [...S.hist]; G.cur = null; G.objs = []; G.hosts = []; G.boot(); desk = G.term;
  for (const [k, f] of Object.entries(S.home)) if (f && typeof f.m === 'string') G.home.files['/home/' + S.user + '/' + k] = f;
  const c = getJob(S.cur); if (c && !c.duel) { const k = JSON.parse(JSON.stringify(S)); G.load(c); G.objs = c.obj.map((_, i) => !!k.objs[i]); G.peak = k.peak || 0; G.bigHints = k.bigHints || 0; G.strikes = k.strikes || 0; G.t0 = Date.now() - (k.el || 0); k.cracked.forEach(x => G.cracked.set(x, 1)); }
  Music.i = Math.max(0, Music.all().findIndex(t => t.id === S.track)); Music.show(); OS.look(); $('lock').hidden = true; $('desk').hidden = false; live = true; OS.dock(); OS.bar(); save(); if (!calm()) { $('boot').innerHTML = LOGO + `<p>${OSNAME}</p><i></i>`; $('boot').hidden = false; $('boot').animate([{ opacity: 1 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 1100 }).onfinish = () => { $('boot').hidden = true; }; $('dock').animate([{ transform: 'var(--dt) translate(var(--dx),var(--dy))' }, { transform: 'var(--dt)' }], { duration: 420, delay: 850, fill: 'backwards', easing: 'cubic-bezier(.2,.9,.25,1)' }); }
}
const old = stored();
function face() { const v = $('handle').value.trim(); $('face').textContent = (v[0] || '?').toUpperCase(); } $('handle').oninput = face;
if (old) { $('handle').value = old.user; $('motd').textContent = 'Welcome back'; } face();
$('login').onsubmit = e => {
  e.preventDefault(); let u = $('handle').value.toLowerCase().replace(/[^a-z0-9_-]/g, '').replace(/^[^a-z]+/, '').slice(0, 14) || 'operator'; if (['root', 'daemon'].includes(u)) u = 'notroot';
  if (old && old.user === u) { start(old); setTimeout(() => { const n = unread(); if (n) OS.toast(`${n} new ${n > 1 ? 'messages' : 'message'}`, G.cur ? `You are still working for ${G.cur.client}.` : 'There is work in your inbox.', () => OS.open('mail')); }, 700); }
  else if (old && !e.target.dataset.sure) { e.target.dataset.sure = 1; $('motd').textContent = `This replaces ${old.user}'s saved game`; $('enter').textContent = 'Press again to start new'; } else { start({ user: u }); setTimeout(() => OS.toast('New mail from Mags', 'Your first day at Lantern Row Security.', () => OS.open('mail', 'c0')), 900); }
};
// Keeps the player at the desk when a new version of a hosted page reloads it.
const hot = window.claude?.hot; hot?.snapshot(() => { save(); return { in: live }; }); hot?.ready?.(d => { const s = d?.in && stored(); if (s && !live) start(s); });
if (matchMedia('(pointer:fine)').matches) $('handle').focus();
addEventListener('beforeunload', save); addEventListener('visibilitychange', () => { if (document.hidden) save(); });
