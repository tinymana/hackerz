// The simulated Linux shell. Pure logic: it prints through G.out and asks through G.ask, both set by ui.js.
function normPath(p) { const o = []; for (const s of p.split('/')) { if (s === '..') o.pop(); else if (s && s !== '.') o.push(s); } return '/' + o.join('/'); }
const base = p => p.split('/').pop(), dir = p => p.replace(/\/[^/]*$/, '') || '/';
class Err extends Error {}

const G = {
  user: 'op', home: null, hosts: [], term: { stack: [], later: [], abort: false }, terms: new Set(), inst: {}, cur: null, objs: [], heat: 0, peak: 0, cracked: new Map(), pot: {}, upg: {}, speed: 1, env: {}, history: [], known: new Set(), owned: new Set(), bigHints: 0,
  out() {}, ask() {}, ui() {},
  // Every terminal window has its own logins. G.term is the one whose command is running right now;
  // wait() and G.ask() put it back after each pause, so several can work at the same time.
  get stack() { return this.term.stack; }, get later() { return this.term.later; }, set later(v) { this.term.later = v; }, get abort() { return this.term.abort; }, set abort(v) { this.term.abort = v; },
  newTerm() { const t = { stack: [{ host: this.home, user: this.user, cwd: '/home/' + this.user }], later: [], abort: false }; this.terms.add(t); return t; },
  dropAll() { for (const t of this.terms) t.stack.length = 1; },
  as(t, f) { const o = this.term; this.term = t; try { return f(); } finally { this.term = o; } },
  get s() { return this.stack[this.stack.length - 1]; },
  get host() { return this.s.host; },
  has(id) { return !!this.upg[id]; },
  boot() { this.home = gateway(this.user); this.terms = new Set(); this.term = this.newTerm(); },
  load(c) {
    this.cur = c; this.hosts = c.hosts(); this.objs = c.obj.map(() => false); this.heat = this.peak = 0; this.cracked = new Map(); this.bigHints = 0; this.known = new Set(); this.owned = new Set(); this.strikes = 0; this.dropAll(); this.t0 = Date.now(); this.stale = false;
    c.setup?.(this); this.ui('job');
  },
  emit(e, d = {}) {
    const c = this.cur; if (!c) return;
    c.obj.forEach((o, i) => { if (!this.objs[i] && o.on?.(e, d, this)) this.complete(i); });
  },
  complete(i) {
    this.objs[i] = true; const o = this.cur.obj[i];
    this.ui('objective', i, o);
  },
  // In a duel, everything you do is written to the defender's log.
  tell(k, text) { this.tap?.({ src: this.exit, k, text }); },
  noise(n) {
    if (this.tap) return;
    if (!this.cur || this.host.player === undefined && !n) return;
    this.heat = Math.min(100, this.heat + n * (this.cur.alert || 2) * (this.has('quiet') ? .6 : 1)); this.peak = Math.max(this.peak, this.heat);
    if (this.heat >= 100) { this.heat = 45; this.dropAll(); this.ui('blocked'); throw new Err('\n*** BLOCKED. The client\'s defenders saw you and cut your connection.\n    Mags has talked them into letting you continue. Go gently: nmap -T2, fewer gobuster threads, shorter scans.'); }
    this.ui('heat');
  },
  find(t) {
    if (t === 'localhost' || t === '127.0.0.1') return this.host;
    const all = [this.home, ...this.hosts], local = this.host.files['/etc/hosts']?.c.split('\n').find(l => l.split(/\s+/).slice(1).includes(t)); if (local) t = local.split(/\s+/)[0];
    return all.find(h => h.ip === t || h.dns === t || h.alt === t);
  },
  reach(t) {
    const h = this.find(t); if (!h) return null;
    if (this.cut && !h.player) throw new Err(`Connection to ${t} timed out.\nYour address ${this.exit} has been blocked. Type "rotate" for a new one.`);
    if (h.oos && this.host.nets.some(n => h.nets.includes(n))) {
      this.strikes++; this.ui('strike');
      throw new Err(`*** STOPPED BEFORE SENDING. ${t} belongs to ${h.oos}. It is out of scope.\n    On a real job this would be an offence, and the end of your contract. Your fee has been cut.\n    Type "scope" to see what you may touch.`);
    }
    return h === this.host || this.host.nets.some(n => h.nets.includes(n)) ? h : null;
  }
};

// ---------- files ----------
const FS = {
  abs(s, p) { if (p === '~' || p.startsWith('~/')) p = (s.user === 'root' ? '/root' : '/home/' + s.user) + p.slice(1); return normPath(p.startsWith('/') ? p : s.cwd + '/' + p); },
  isDir(h, p) { return p === '/' || h.files[p]?.d === 1 || Object.keys(h.files).some(k => k.startsWith(p + '/')); },
  can(h, u, p, bit) { if (u === 'root') return true; const f = h.files[p]; if (!f) return bit !== 2; const m = f.m.slice(-3); return !!(+(f.o === u ? m[0] : m[2]) & bit); },
  walk(h, u, p) { let q = ''; for (const s of p.split('/').filter(Boolean).slice(0, -1)) { q += '/' + s; if (!this.can(h, u, q, 1)) return false; } return true; },
  read(s, p, as = p) {
    const h = s.host; if (!this.walk(h, s.user, p)) throw new Err(`${as}: Permission denied`);
    if (this.isDir(h, p)) throw new Err(`${as}: Is a directory`); const f = h.files[p]; if (!f) throw new Err(`${as}: No such file or directory`);
    if (!this.can(h, s.user, p, 4)) throw new Err(`${as}: Permission denied`);
    G.later.push(['read', { path: p, host: h.ip, user: s.user }]); return f.c;
  },
  list(s, p, as = p) {
    const h = s.host; if (!this.walk(h, s.user, p) || !this.can(h, s.user, p, 4)) throw new Err(`cannot open directory '${as}': Permission denied`);
    const pre = p === '/' ? '/' : p + '/', n = new Set(); for (const k in h.files) if (k.startsWith(pre)) n.add(k.slice(pre.length).split('/')[0]); return [...n].filter(Boolean).sort((a, b) => a.replace(/^\./, '').localeCompare(b.replace(/^\./, '')));
  },
  write(s, p, c, x = {}) {
    const h = s.host, f = h.files[p]; if (this.isDir(h, p)) throw new Err(`${p}: Is a directory`); if (!this.isDir(h, dir(p))) throw new Err(`${p}: No such file or directory`);
    const d = dir(p); let q = d; while (!h.files[q] && q !== '/') q = dir(q); const df = h.files[q];
    const ok = s.user === 'root' || (f ? this.can(h, s.user, p, 2) : df && this.can(h, s.user, q, 2)); if (!ok) throw new Err(`${p}: Permission denied`);
    h.files[p] = f ? { ...f, c } : F(c, s.user, x.m || '644'); if (h.cron === p && !s.sys && !h.repairable) cronSoon(h); if (h.player || h.repairable) G.ui('save');
  },
  mode(f, isd) { const o = f?.m || '755', b = [...o.slice(-3)].map(n => (n & 4 ? 'r' : '-') + (n & 2 ? 'w' : '-') + (n & 1 ? 'x' : '-')).join(''); return (isd ? 'd' : '-') + (o.length === 4 && o[0] === '4' ? b.slice(0, 2) + 's' + b.slice(3) : b); }
};

// Root's scheduled job: runs the script a few seconds after someone edits it. Knows cat, cp, chmod and echo.
function cronSoon(h) {
  if (h.cronT) return; const T = G.term; G.out('(cron runs this script every minute. Give it a few seconds.)', 'dim');
  h.cronT = setTimeout(() => {
    h.cronT = 0; if (!G.hosts.includes(h)) return; const O = G.term; G.term = T; const s = { host: h, user: 'root', cwd: '/', sys: 1 }, l = G.later; let did = false;
    for (const line of h.files[h.cron].c.split('\n')) { if (!line.trim() || line[0] === '#') continue; let ws = [], out = null, app = 0; const go = () => { try { const [n, ...a] = ws; let t = ''; const P = q => FS.abs(s, q); if (base(n || '') === 'cat') t = FS.read(s, P(a[0])); else if (n === 'echo') t = a.join(' ') + '\n'; else if (base(n || '') === 'cp') { CMD.cp.f(a, { s }); did = true; } else if (base(n || '') === 'chmod') { CMD.chmod.f(a, { s }); did = true; } if (out) { FS.write(s, P(out), (app && h.files[P(out)]?.c || '') + t); if (n === 'cat') did = true; } } catch (e) { if (!(e instanceof Err)) throw e; } ws = []; out = null; };
      try { const T = tokenize(line, s); for (let i = 0; i < T.length; i++) { if (T[i].op === ';' || T[i].op === '&&') go(); else if (T[i].op === '>' || T[i].op === '>>') { app = T[i].op === '>>'; out = T[++i]?.v; } else if (!T[i].op) ws.push(T[i].v); } go(); } catch (e) { if (!(e instanceof Err)) throw e; } }
    G.later = l; G.tell('sys', `CRON[${2000 + Math.floor(Math.random() * 900)}]: (root) CMD (${h.cron})`); if (did) { G.out('\n(cron: root just ran the script)', 'dim'); G.emit('cronrun', { host: h.ip }); } G.term = O;
  }, 5000 * Math.max(.05, G.speed));
}

// ---------- parsing ----------
function tokenize(line, s) {
  const t = []; let cur = '', q = null, has = false, glob = false; const push = () => { if (has) t.push({ v: cur, glob }); cur = ''; has = glob = false; };
  const vars = { USER: s.user, HOME: s.user === 'root' ? '/root' : '/home/' + s.user, PWD: s.cwd, HOSTNAME: s.host.name, SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin', ...G.env };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q !== "'" && c === '\\' && i + 1 < line.length && (!q || /["\\$`]/.test(line[i + 1]))) { cur += line[++i]; has = true; }
    else if (q) { if (c === q) q = null; else if (c === '$' && q === '"' && /[A-Z_a-z]/.test(line[i + 1] || '')) { const m = line.slice(i + 1).match(/^\w+/)[0]; cur += vars[m] ?? ''; i += m.length; } else cur += c; }
    else if (c === '"' || c === "'") { q = c; has = true; }
    else if (/\s/.test(c)) push();
    else if (c === '#' && !has) break;
    else if (c === '$' && /[A-Z_a-z]/.test(line[i + 1] || '')) { const m = line.slice(i + 1).match(/^\w+/)[0]; cur += vars[m] ?? ''; has = true; i += m.length; }
    else if (/[|;&<>]/.test(c)) {
      if (c === '>' && cur === '2') { cur = ''; has = false; const m = line.slice(i).match(/^>\s*(\/dev\/null|&1)/); if (m) { i += m[0].length - 1; t.push({ op: '2>' }); continue; } }
      push(); const two = line.slice(i, i + 2); if (['||', '&&', '>>'].includes(two)) { t.push({ op: two }); i++; } else t.push({ op: c });
    }
    else { cur += c; has = true; if (c === '*') glob = true; }
  }
  if (q) throw new Err(`bash: unexpected end of line while looking for matching ${q}`); push(); return t;
}
function expand(tok, s) {
  if (!tok.glob || /^-|=/.test(tok.v)) return [tok.v];
  const p = tok.v.includes('/') ? FS.abs(s, tok.v) : null, d = p ? dir(p) : s.cwd, re = new RegExp('^' + base(tok.v).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
  let n = []; try { n = FS.list(s, d).filter(x => re.test(x) && x[0] !== '.'); } catch {} return n.length ? n.map(x => p ? (tok.v.slice(0, tok.v.lastIndexOf('/') + 1) + x) : x) : [tok.v];
}
async function run(line) {
  G.abort = false; const s0 = G.s, toks = tokenize(line, s0); if (!toks.length) return;
  let seq = [[]], ops = []; for (const t of toks) if ([';', '&&', '||'].includes(t.op)) { ops.push(t.op); seq.push([]); } else seq[seq.length - 1].push(t);
  let ok = true;
  for (let i = 0; i < seq.length; i++) { if (i && ops[i - 1] === '&&' && !ok || i && ops[i - 1] === '||' && ok) continue; if (seq[i].length) ok = await pipeline(seq[i]); if (G.abort) break; }
}
async function pipeline(toks) {
  const cmds = [{ a: [], quiet: false }]; let inp = null, outf = null, app = false;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], c = cmds[cmds.length - 1];
    if (t.op === '|') cmds.push({ a: [] }); else if (t.op === '2>') c.quiet = true;
    else if (t.op === '&') throw new Err('bash: a bare & sends the command to the background. If it is part of a URL, put the URL in "double quotes".');
    else if (t.op === '>' || t.op === '>>') { outf = toks[++i]?.v; app = t.op === '>>'; if (!outf) throw new Err('bash: syntax error near unexpected token `newline\''); }
    else if (t.op === '<') inp = FS.read(G.s, FS.abs(G.s, toks[++i]?.v || '')); else c.a.push(...expand(t, G.s));
  }
  G.later = []; let text = inp, ok = true; const s = G.s;
  for (let i = 0; i < cmds.length; i++) {
    const last = i === cmds.length - 1 && !outf, buf = [];
    if (!cmds[i].a.length) throw new Err('bash: syntax error near unexpected token `|\'');
    const x = { s, in: text, quiet: cmds[i].quiet, tty: last, emit(l = '', cls) { if (last) G.out(l, cls); else buf.push(l); }, err(m) { ok = false; if (!this.quiet) G.out(m, 'err'); } };
    try { const r = await exec(cmds[i].a, x); text = (buf.length ? buf.join('\n') + '\n' : '') + (r ?? ''); }
    catch (e) { if (!(e instanceof Err)) throw e; ok = false; text = buf.length ? buf.join('\n') + '\n' : ''; if (e.message && !cmds[i].quiet) G.out(e.message, 'err'); if (G.abort) return false; }
    if (last && text) G.out(text.replace(/\n$/, ''));
  }
  if (outf && outf !== '/dev/null') { const p = FS.abs(s, outf); FS.write(s, p, (app && s.host.files[p]?.c || '') + (text || '')); }
  const l = G.later; G.later = []; for (const [e, d] of l) G.emit(e, d); return ok;
}
async function exec(a, x) {
  const n = base(a[0]), c = CMD[n];
  if (a[0].includes('/') && !c) { const p = FS.abs(x.s, a[0]), b = x.s.host.files[p]; if (b?.c === '\x7fELF bash') { if (b.m.length === 4 && a.includes('-p')) return rootShell(x); return ''; } if (!b) throw new Err(`bash: ${a[0]}: No such file or directory`); throw new Err(`bash: ${a[0]}: scripts cannot be run in this simulation. Read it with cat instead.`); }
  if (!c || c.kit && !x.s.host.player) { const near = Object.keys(CMD).find(k => k.length > 2 && [...k].sort().join('') === [...n].sort().join('')); throw new Err(`bash: ${n}: command not found` + (c ? `\nThat tool is on your own machine, not on ${x.s.host.name}.` : near ? `\nDid you mean ${near}?` : '')); }
  if (c.pkg && x.s.host.player && !G.inst[c.pkg]) throw new Err(`Command '${n}' not found, but can be installed with:\nsudo apt install ${c.pkg}`);
  const own = x.s.host.files['/usr/bin/' + n]; if (own?.m.length === 4 && own.m[0] === '4' && !x.sudo && ['find', 'less', 'vim', 'awk', 'env', 'python3'].includes(n)) x = { ...x, sudo: true, via: 'suid', s: { ...x.s, user: 'root' } };
  return c.f(a.slice(1), x);
}
const SHELL = /(^|[^\w])(ba|da)?sh\b/;
const wait = async (ms, crack) => { const T = G.term, f = (G.has('cpu') ? .5 : 1) * (crack && G.has('gpu') ? .1 : 1) * G.speed, end = Date.now() + ms * f; while (Date.now() < end) { await sleep(Math.min(60, Math.max(0, end - Date.now()))); G.term = T; if (T.abort) throw new Err('^C'); } };
// Splits flags from operands. vals lists the flags that take a value.
function opts(a, vals = '') {
  const o = { _: [] }, V = vals.split(' ').filter(Boolean);
  for (let i = 0; i < a.length; i++) { const t = a[i]; if (t[0] !== '-' || t === '-') o._.push(t); else if (V.includes(t)) (o[t] ||= []).push(a[++i] ?? ''); else { const v = V.find(v => v.length === 2 && t.startsWith(v) && t.length > 2 && t[1] !== '-'); if (v) (o[v] ||= []).push(t.slice(2)); else if (t.startsWith('--') || t.length === 2) o[t] = true; else for (const c of t.slice(1)) o['-' + c] = true; } } return o;
}
const input = (x, files, name) => { if (files.length) return files.map(f => f === '-' ? x.in || '' : FS.read(x.s, FS.abs(x.s, f), `${name}: ${f}`)).join(''); if (x.in == null) throw new Err(`${name}: give it a file, or pipe something into it. Try: man ${name}`); return x.in; };
const lines = t => { const l = t.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
const joinl = l => l.length ? l.join('\n') + '\n' : '';
const toRe = (p, i, ext) => { try { return new RegExp(ext ? p : p.replace(/([+?{}()|])/g, '\\$1').replace(/\\\\([+?{}()|])/g, '$1'), i ? 'i' : ''); } catch { throw new Err('grep: invalid pattern'); } };

function login(h, user, svc = 'ssh') {
  G.stack.push({ host: h, user, cwd: user === 'root' ? '/root' : FS.isDir(h, '/home/' + user) ? '/home/' + user : '/', via: svc }); G.owned.add(h.ip); G.known.add(h.ip);
  G.out(`Welcome to Ubuntu 24.04 LTS (${h.name})\nLast login: Sun Dec 20 21:14:09 2026`); G.ui('session'); G.later.push(['login', { host: h.ip, user, svc }]); G.tell('ssh', `sshd: Accepted login for ${user}`);
}
function rootShell(x) { const s = x.s; G.stack.push({ host: s.host, user: 'root', cwd: s.cwd, via: 'sudo' }); G.ui('session'); G.out('# You are now root.', 'ok'); G.later.push(['root', { host: s.host.ip, via: x.via || 'bash' }]); G.tell('priv', `sudo: session opened for user root(uid=0) on ${s.host.name}`); }

// ---------- http ----------
function http(url, o = {}) {
  if (/\s/.test(url)) throw new Err('curl: (3) URL rejected: Malformed input to a URL function\nA URL cannot contain spaces. Write + or %20 instead.');
  const m = url.match(/^(?:(https?):\/\/)?([^/:?#]+)(?::(\d+))?([^?#]*)(?:\?([^#]*))?/i); if (!m) throw new Err('curl: (3) URL rejected');
  const port = +(m[3] || (m[1] === 'https' ? 443 : 80)), h = G.reach(m[2]); if (!h) throw new Err(`curl: (7) Failed to connect to ${m[2]} port ${port}: No route to host`);
  if (!h.ports.some(p => p[0] === port && p[1] === 'http') || !h.web) throw new Err(`curl: (7) Failed to connect to ${m[2]} port ${port}: Connection refused`);
  const dec = s => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } }, form = q => Object.fromEntries((q || '').split('&').filter(Boolean).map(p => { const i = p.indexOf('='); return i < 0 ? [dec(p), ''] : [dec(p.slice(0, i)), dec(p.slice(i + 1))]; }));
  const evs = [], req = { method: o.method || 'GET', path: normPath(dec(m[4] || '/').replace(/%00/g, '')) + (/.\/$/.test(m[4]) ? '/' : ''), port, query: form(m[5]), cookies: Object.fromEntries((o.cookie || '').split(/;\s*/).filter(Boolean).map(c => c.split(/=(.*)/).slice(0, 2))), form: form(o.data), headers: o.headers || {}, emit: (e, d) => evs.push([e, { ...d, host: h.ip }]) };
  const r = h.web(req) || nope(); G.known.add(h.ip); G.tell('web', `"${req.method} ${req.path}${m[5] ? '?' + m[5] : ''}" ${r.status}`); return { r, req, h, evs };
}
const REASON = { 200: 'OK', 301: 'Moved Permanently', 302: 'Found', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 500: 'Internal Server Error' };

const PKGS = { nmap: 'network scanner', gobuster: 'finds hidden web pages', john: 'password hash cracker', hashid: 'names a hash type', whatweb: 'identifies web software', 'redis-tools': 'client for Redis data stores' };
const CMD = {
  // ----- game -----
  help: { g: 'job', d: 'this list', f() { const g = { job: 'Work', files: 'Files and text', sys: 'System', net: 'Network', attack: 'Testing tools' }; return Object.entries(g).map(([k, t]) => t + '\n' + Object.entries(CMD).filter(([, c]) => c.g === k && c.d).map(([n, c]) => `  ${pad(n, 11)}${c.d}`).join('\n')).join('\n\n') + '\n\nman COMMAND explains any of these. Tab completes, up arrow repeats, Ctrl+C stops.\nTesting tools have to be installed first: sudo apt install nmap\n'; } },
  jobs: { g: 'job', d: 'open your mail', f() { G.ui('open', 'mail'); } },
  scope: { g: 'job', d: 'what you are allowed to touch', f() { const c = G.cur; if (!c) return 'No active contract. Check your mail.\n'; G.later.push(['scope', {}]); return `RULES OF ENGAGEMENT: ${c.client}\n\nIn scope\n${c.scope.in.map(x => '  ' + x).join('\n')}\n${c.scope.out.length ? `\nOUT OF SCOPE\n${c.scope.out.map(x => '  ' + x).join('\n')}\n` : ''}\n${c.scope.note}\n`; } },
  hint: { g: 'job', d: 'ask Mags for a hint', f() { G.ui('hint'); } },
  submit: { g: 'job', d: 'hand in an answer: submit ANSWER', f(a) { if (!G.cur) return 'No active contract.\n'; const v = a.join(' ').trim(); if (!v) return 'usage: submit ANSWER\n'; const i = G.cur.obj.findIndex((o, i) => o.answer && !G.objs[i] && [o.answer(G), o.alt?.()].some(q => q?.toLowerCase() === v.toLowerCase())); if (i < 0) throw new Err(`"${v}" is not the answer to any open question on this job.`); G.complete(i); return 'Correct. Noted.\n'; } },
report: { g: 'job', d: 'write up what you found', f() { if (!G.cur) return 'No active contract. Check your mail.\n'; G.ui('open', 'report'); } },
  manual: { g: 'job', d: 'open the field manual', f() { G.ui('open', 'browser'); } },
  man: { g: 'job', d: 'how a command works: man nmap', f(a) { const n = a[0]; if (!n) return 'What manual page do you want? For example: man grep\n'; if (!CMD[n]) throw new Err('No manual entry for ' + n); return `${n.toUpperCase()}\n\n  ${MAN[n] ? MAN[n].join('\n  ') : `${n}: ${CMD[n].d || 'part of the shell'}`}\n`; } },
  clear: { g: 'job', d: 'clear the screen', f() { G.ui('clear'); } },
  // ----- files -----
  ls: { g: 'files', d: 'list a folder (-a hidden, -l details)', f(a, x) {
    const o = opts(a), t = o._.length ? o._ : ['.'], h = x.s.host, res = [];
    for (const q of t) { const p = FS.abs(x.s, q); if (!FS.isDir(h, p)) { if (!h.files[p]) { x.err(`ls: cannot access '${q}': No such file or directory`); continue; } }
      let n; try { n = FS.isDir(h, p) ? FS.list(x.s, p, q) : [q]; } catch (e) { x.err('ls: ' + e.message); continue; } const one = !FS.isDir(h, p); if (o['-a']) n = ['.', '..', ...n]; else if (!one) n = n.filter(v => v[0] !== '.');
      if (t.length > 1) res.push(q + ':');
      if (o['-l']) { for (const v of n) { const fp = one ? p : normPath(p + '/' + v), f = h.files[fp], d = FS.isDir(h, fp); let own = f?.o; if (!own) { let k = fp; while (!h.files[k] && k !== '/') k = dir(k); own = h.files[k]?.o || 'root'; } res.push(`${FS.mode(f, d)} ${lpad(own, 8)} ${lpad(f?.c?.length ?? 4096, 7)} Dec 20 03:00 ${v}${d && v[0] !== '.' ? '/' : ''}`); } }
      else { const l = n.map(v => v + (!one && v !== '.' && v !== '..' && FS.isDir(h, normPath(p + '/' + v)) ? '/' : '')); res.push(...(x.tty ? (l.length ? [l.join('  ')] : []) : l)); } }
    return joinl(res); } },
  cd: { g: 'files', d: 'change folder', f(a, x) { const p = FS.abs(x.s, a[0] || '~'); if (!FS.isDir(x.s.host, p)) throw new Err(`bash: cd: ${a[0]}: ${x.s.host.files[p] ? 'Not a directory' : 'No such file or directory'}`); if (!FS.walk(x.s.host, x.s.user, p + '/x')) throw new Err(`bash: cd: ${a[0]}: Permission denied`); x.s.cwd = p; } },
  pwd: { g: 'files', d: 'show the current folder', f: (a, x) => x.s.cwd + '\n' },
  cat: { g: 'files', d: 'print a file', f(a, x) { const o = opts(a); let r = input(x, o._, 'cat'); if (o['-n']) r = joinl(lines(r).map((l, i) => lpad(i + 1, 6) + '  ' + l)); return r; } },
  less: { g: 'files', d: 'page through a file', async f(a, x) { const r = input(x, opts(a)._, 'less'); if (!x.tty) return r; G.out(r.replace(/\n$/, '')); if (!x.sudo) return; for (;;) { const q = await G.ask(':'); if (/^q/.test(q) || q === '') return; if (/^!\s*(\/bin\/|\/usr\/bin\/)?(ba|da)?sh$/.test(q)) return rootShell(x); G.out('less: q quits. !COMMAND runs a command.'); } } },
  head: { g: 'files', d: 'first lines of a file', f(a, x) { const m = a[0]?.match(/^-(\d+)$/); if (m) a = ['-n', m[1], ...a.slice(1)]; const o = opts(a, '-n'); return joinl(lines(input(x, o._, 'head')).slice(0, +(o['-n']?.[0] ?? 10))); } },
  tail: { g: 'files', d: 'last lines of a file', f(a, x) { const m = a[0]?.match(/^-(\d+)$/); if (m) a = ['-n', m[1], ...a.slice(1)]; const o = opts(a, '-n'), n = +(o['-n']?.[0] ?? 10); return n ? joinl(lines(input(x, o._, 'tail')).slice(-n)) : ''; } },
  grep: { g: 'files', d: 'keep lines that match (-c count, -i, -v, -oE)', f(a, x) {
    const o = opts(a, '-e'), p = o['-e']?.[0] ?? o._.shift(); if (p === undefined) throw new Err('usage: grep PATTERN FILE'); const re = toRe(p, o['-i'], o['-E'] || o['-P']); let fs = o._; const rec = o['-r'] || o['-R'];
    if (rec) { const root = FS.abs(x.s, fs[0] || '.'); fs = Object.keys(x.s.host.files).filter(k => (k === root || k.startsWith(root === '/' ? '/' : root + '/')) && !x.s.host.files[k].d && FS.walk(x.s.host, x.s.user, k) && FS.can(x.s.host, x.s.user, k, 4)); if (!fs.length) return ''; }
    const many = fs.length > 1 || rec, res = [];
    for (const f of fs.length ? fs : [null]) { let t; try { t = input(x, f ? [f] : [], 'grep'); } catch (e) { if (!many) throw e; x.err(e.message); continue; } let n = 0; const pre = many ? f + ':' : '';
      lines(t).forEach((l, i) => { if (re.test(l) === !!o['-v']) return; n++; if (o['-c'] || o['-l']) return; const no = o['-n'] ? i + 1 + ':' : ''; if (o['-o']) for (const m of l.matchAll(new RegExp(re.source, re.flags + 'g'))) { if (m[0]) res.push(pre + no + m[0]); } else res.push(pre + no + l); });
      if (o['-c']) res.push(pre + n); if (o['-l'] && n) res.push(f || '(standard input)'); }
    return joinl(res); } },
  sort: { g: 'files', d: 'sort lines (-n number, -r reverse, -u unique)', f(a, x) { const o = opts(a, '-k -t'), k = o['-k'] ? parseInt(o['-k'][0]) - 1 : -1, key = l => k < 0 ? l : l.trim().split(o['-t']?.[0] || /\s+/)[k] || ''; let l = lines(input(x, o._, 'sort')); l.sort((p, q) => o['-n'] ? (parseFloat(key(p)) || 0) - (parseFloat(key(q)) || 0) || (p < q ? -1 : 1) : key(p) < key(q) ? -1 : key(p) > key(q) ? 1 : 0); if (o['-r']) l.reverse(); if (o['-u']) l = [...new Set(l)]; return joinl(l); } },
  uniq: { g: 'files', d: 'merge repeated lines (-c counts them)', f(a, x) { const o = opts(a), r = []; for (const l of lines(input(x, o._, 'uniq'))) { const e = r[r.length - 1]; if (e && e[1] === l) e[0]++; else r.push([1, l]); } return joinl(r.filter(e => !o['-d'] || e[0] > 1).map(e => o['-c'] ? lpad(e[0], 7) + ' ' + e[1] : e[1])); } },
  wc: { g: 'files', d: 'count lines, words, characters (-l)', f(a, x) { const o = opts(a), t = input(x, o._, 'wc'), v = [['-l', (t.match(/\n/g) || []).length], ['-w', t.split(/\s+/).filter(Boolean).length], ['-c', t.length]], p = v.filter(e => o[e[0]]); return (p.length ? p : v).map(e => e[1]).join(' ') + (o._[0] ? ' ' + o._[0] : '') + '\n'; } },
  cut: { g: 'files', d: "pick columns: cut -d: -f1", f(a, x) { const o = opts(a, '-d -f'), f = o['-f']?.[0]; if (!f) throw new Err('cut: you must specify a list of fields, for example -f1'); const d = o['-d']?.[0] || '\t', pick = n => f.split(',').some(r => { const m = r.split('-'); return m.length > 1 ? n >= (+m[0] || 1) && n <= (+m[1] || 1e9) : n === +r; }); return joinl(lines(input(x, o._, 'cut')).map(l => l.includes(d) ? l.split(d).filter((_, i) => pick(i + 1)).join(d) : l)); } },
  awk: { g: 'files', d: "print columns: awk '{print $1}'", f(a, x) { const o = opts(a, '-F'), p = o._.shift() || ''; if (/^BEGIN\s*\{\s*system\(/.test(p) && SHELL.test(p)) return x.sudo ? rootShell(x) : ''; const m = p.match(/^(?:\/(.*)\/\s*)?\{\s*print\s*(.*?)\s*\}$/); if (!m) throw new Err("awk: this simulation knows only awk '{print $1, $2}' and awk '/word/ {print $1}'"); const re = m[1] && new RegExp(m[1]); return joinl(lines(input(x, o._, 'awk')).filter(l => !re || re.test(l)).map(l => { const w = l.trim().split(o['-F']?.[0] || /\s+/), v = t => t === '$0' ? l : t === '$NF' ? w[w.length - 1] : /^\$\d+$/.test(t) ? w[t.slice(1) - 1] ?? '' : t.replace(/^"|"$/g, ''); return m[2] ? m[2].split(/\s*,\s*/).map(v).join(' ') : l; })); } },
  find: { g: 'files', d: 'search for files (-name, -perm, -type)', f(a, x) {
    const h = x.s.host; let i = 0; const roots = []; while (a[i] && a[i][0] !== '-') roots.push(a[i++]); const root = roots[0] || '.', p = FS.abs(x.s, root), T = []; let ex = null;
    for (; i < a.length; i++) { const f = a[i]; if (f === '-name' || f === '-iname') { const re = new RegExp('^' + (a[++i] || '').replace(/[.+]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', f === '-iname' ? 'i' : ''); T.push(k => re.test(base(k))); } else if (f === '-type') { const t = a[++i]; T.push(k => t === 'd' ? FS.isDir(h, k) : !FS.isDir(h, k)); } else if (f === '-user') { const u = a[++i]; T.push(k => (h.files[k]?.o || 'root') === u); } else if (f === '-writable') T.push(k => h.files[k] && FS.can(h, x.s.user, k, 2));
      else if (f === '-perm') { const v = a[++i] || ''; T.push(k => { const m = h.files[k]?.m; if (!m) return false; if (/u[+=]s/.test(v) || /4000/.test(v)) return m.length === 4 && m[0] === '4'; if (/o\+?=?w/.test(v) || /^-?0*2$/.test(v)) return !!(+m.slice(-1) & 2); return m === v.replace(/^[-/]/, ''); }); } else if (f === '-exec') { ex = []; while (++i < a.length && a[i] !== ';' && a[i] !== '+') ex.push(a[i]); if (a[i] === undefined) throw new Err('find: missing argument to `-exec\'\nEnd it with \\; (a backslash, then a semicolon).'); } else if (!['-print', '-quit', '-ls', '-maxdepth'].includes(f)) throw new Err(`find: unknown predicate \`${f}'`); else if (f === '-maxdepth') i++; }
    if (ex && /^(\/usr)?(\/bin\/)?(ba|da)?sh$/.test(ex[0])) { if (x.sudo) return rootShell(x); throw new Err(`find started a shell, but only as ${x.s.user}. Nothing gained.`); }
    if (!FS.isDir(h, p) && !h.files[p]) throw new Err(`find: '${root}': No such file or directory`);
    const all = new Set([p]); for (const k in h.files) if (p === '/' || k.startsWith(p + '/')) { let q = k; while (q !== p && q !== '/') { all.add(q); q = dir(q); } }
    const res = []; for (const k of [...all].sort()) { if (!FS.walk(h, x.s.user, k)) continue; if (FS.isDir(h, k) && !FS.can(h, x.s.user, k, 4)) x.err(`find: '${k}': Permission denied`); if (T.every(t => t(k))) res.push(root === '.' ? '.' + k.slice(p.length) : root.startsWith('/') ? k : root + k.slice(p.length)); }
    if (a.includes('-perm') && /4000|u[+=]s/.test(a.join(' ')) && res.length > 3) G.later.push(['suidlist', { host: h.ip }]); if (/^cat$/.test(ex?.[0])) return res.filter(k => !FS.isDir(h, FS.abs(x.s, k))).map(k => FS.read(x.s, FS.abs(x.s, k))).join(''); return joinl(res); } },
  echo: { g: 'files', d: 'print text, or write it with >', f(a) { const n = a[0] === '-n', e = a[0] === '-e'; if (n || e) a = a.slice(1); let s = a.join(' '); if (e) s = s.replace(/\\n/g, '\n'); return s + (n ? '' : '\n'); } },
  tee: { g: 'files', f(a, x) { const o = opts(a), t = x.in || ''; for (const f of o._) { const p = FS.abs(x.s, f); FS.write(x.s, p, (o['-a'] && x.s.host.files[p]?.c || '') + t); } return t; } },
  mkdir: { g: 'files', d: 'make a folder', f(a, x) { for (const q of opts(a)._) { const p = FS.abs(x.s, q); if (FS.isDir(x.s.host, p)) continue; FS.write(x.s, p, ''); x.s.host.files[p] = D(x.s.user); } } },
  touch: { g: 'files', f(a, x) { for (const q of a) { const p = FS.abs(x.s, q); if (!x.s.host.files[p]) FS.write(x.s, p, ''); } } },
  rm: { g: 'files', d: 'delete a file', f(a, x) { const o = opts(a), h = x.s.host; for (const q of o._) { const p = FS.abs(x.s, q); if (FS.isDir(h, p) && !o['-r']) throw new Err(`rm: cannot remove '${q}': Is a directory`); if (!h.player && !h.repairable) throw new Err(`rm: you do not delete things on a client's machine. Read only.`); if (['/', '/home', '/home/' + G.user, '/usr', '/etc'].includes(p)) throw new Err('rm: no. Mags would never let you forget it.'); let n = 0; for (const k of Object.keys(h.files)) if (k === p || k.startsWith(p + '/')) { if (!FS.can(h, x.s.user, k, 2)) throw new Err(`rm: cannot remove '${q}': Permission denied`); delete h.files[k]; n++; } if (!n) throw new Err(`rm: cannot remove '${q}': No such file or directory`); G.ui('save'); } } },
  cp: { g: 'files', d: 'copy a file', f(a, x) { const o = opts(a), [q, w] = o._; if (!w) throw new Err('usage: cp FROM TO'); let t = FS.abs(x.s, w); if (FS.isDir(x.s.host, t)) t = normPath(t + '/' + base(q)); FS.write(x.s, t, FS.read(x.s, FS.abs(x.s, q), 'cp: ' + q)); } },
  mv: { g: 'files', d: 'move or rename a file', f(a, x) { CMD.cp.f(a, x); CMD.rm.f([opts(a)._[0]], x); } },
  chmod: { g: 'files', d: 'change permissions: chmod 600 key', f(a, x) { const [m, ...fs] = a; if (!fs.length) throw new Err('usage: chmod 600 FILE'); for (const q of fs) { const f = x.s.host.files[FS.abs(x.s, q)]; if (!f) throw new Err(`chmod: cannot access '${q}': No such file or directory`); if (x.s.user !== 'root' && f.o !== x.s.user) throw new Err(`chmod: changing permissions of '${q}': Operation not permitted`); if (/^[0-7]{3,4}$/.test(m)) f.m = m.replace(/^0(?=...)/, ''); else if (/^(u|a)?\+s$/.test(m)) f.m = '4' + f.m.slice(-3); else if (/^u?-s$/.test(m)) f.m = f.m.slice(-3); else if (/^u?\+x$/.test(m)) f.m = String(+f.m | 100); else if (/^go-rwx$/.test(m)) f.m = f.m.slice(-3)[0] + '00'; else throw new Err(`chmod: use numbers here, for example 600 (you read and write, nobody else)`); } G.ui('save'); } },
  file: { g: 'files', d: 'guess what a file is', f(a, x) { return a.map(q => { const c = FS.read(x.s, FS.abs(x.s, q), q); return `${q}: ${/^\x7fELF/.test(c) ? 'ELF 64-bit executable' : /^-----BEGIN/.test(c) ? 'OpenSSH private key' : /^#!/.test(c) ? 'shell script' : /^%PDF/.test(c) ? 'PDF document' : 'ASCII text'}`; }).join('\n') + '\n'; } },
  base64: { g: 'files', d: 'encode, or decode with -d', f(a, x) { const o = opts(a), t = input(x, o._, 'base64'); if (!o['-d'] && !o['--decode'] && !o['-D']) return b64e(t) + '\n'; try { return b64d(t); } catch { throw new Err('base64: invalid input'); } } },
  md5sum: { g: 'files', d: 'MD5 of a file or of piped text', f: (a, x) => a.length ? joinl(a.map(q => md5(FS.read(x.s, FS.abs(x.s, q), 'md5sum: ' + q)) + '  ' + q)) : md5(input(x, [], 'md5sum')) + '  -\n' },
  sha256sum: { g: 'files', d: 'SHA-256 of a file or of piped text', f: (a, x) => a.length ? joinl(a.map(q => sha256(FS.read(x.s, FS.abs(x.s, q), 'sha256sum: ' + q)) + '  ' + q)) : sha256(input(x, [], 'sha256sum')) + '  -\n' },
  vim: { g: 'files', f(a, x) { if (x.sudo && a.includes('-c') && SHELL.test(a[a.indexOf('-c') + 1] || '')) return rootShell(x); throw new Err("There is no full-screen editor here, but vim -c 'COMMAND' works. To write a file: echo \"text\" > file"); } },
  python3: { g: 'files', f(a, x) { const c = a[0] === '-c' && a[1]; if (!c) throw new Err("This python3 only runs one line: python3 -c 'CODE'"); if (/os\.(system|exec\w*)\(|pty\.spawn\(/.test(c) && SHELL.test(c)) { if (x.sudo) return rootShell(x); return ''; } const m = c.match(/^print\((['"])(.*)\1\)$/); if (m) return m[2] + '\n'; throw new Err('python3: this simulation only knows print() and os.system().'); } },
  nano: { g: 'files', f() { throw new Err('There is no editor here. Write a file with: echo "text" > file   and add a line with >>'); } },
  // ----- system -----
  whoami: { g: 'sys', d: 'which user you are', f: (a, x) => x.s.user + '\n' },
  id: { g: 'sys', d: 'your user and groups', f: (a, x) => x.s.user === 'root' ? 'uid=0(root) gid=0(root) groups=0(root)\n' : `uid=1000(${x.s.user}) gid=1000(${x.s.user}) groups=1000(${x.s.user})\n` },
  hostname: { g: 'sys', d: 'which machine you are on', f: (a, x) => a[0] === '-I' ? [x.s.host.ip, x.s.host.alt].filter(Boolean).join(' ') + '\n' : x.s.host.name + '\n' },
  uname: { g: 'sys', f: (a, x) => a.length ? `Linux ${x.s.host.name} 6.8.0-49-generic x86_64 GNU/Linux\n` : 'Linux\n' },
  date: { g: 'sys', f: () => new Date().toString().replace(/ \(.*/, '') + '\n' },
  env: { g: 'sys', f: (a, x) => a.length ? (x.sudo && SHELL.test(a.join(' ')) ? rootShell(x) : '') : `USER=${x.s.user}\nPWD=${x.s.cwd}\nSHELL=/bin/bash\n` },
  history: { g: 'sys', d: 'what you typed before', f: () => joinl(G.history.map((l, i) => lpad(i + 1, 5) + '  ' + l)) },
  ps: { g: 'sys', d: 'running programs', f: (a, x) => `  PID USER     COMMAND\n    1 root     /sbin/init\n${x.s.host.ports.map((p, i) => `${lpad(700 + i * 13, 5)} ${pad(p[1] === 'http' ? 'www-data' : 'root', 8)} ${p[2].split(' ')[0].toLowerCase()}`).join('\n')}\n 2201 ${pad(x.s.user, 8)} -bash\n` },
  ss: { g: 'sys', d: 'open ports on this machine', f: (a, x) => 'State   Local Address:Port\n' + joinl(x.s.host.ports.map(p => 'LISTEN  0.0.0.0:' + p[0])) },
  crontab: { g: 'sys', f: (a, x) => `no crontab for ${x.s.user}\nThe system-wide schedule is in /etc/crontab and /etc/cron.d.\n` },
  apt: { g: 'sys', d: 'install software: sudo apt install nmap', async f(a, x) {
    if (!x.s.host.player) throw new Err('You do not install software on a client\'s machine.'); if (a[0] === 'search' || a[0] === 'list') return Object.entries(PKGS).map(([k, d]) => `${pad(k, 13)}${G.inst[k] ? '[installed] ' : ''}${d}`).join('\n') + '\n'; if (!['install', 'update', 'upgrade'].includes(a[0])) return 'usage: sudo apt install NAME\n       apt search .\n';
    if (x.s.user !== 'root') throw new Err('E: Could not open lock file /var/lib/dpkg/lock-frontend: Permission denied\nE: Are you root? Put sudo in front.'); if (a[0] !== 'install') { await wait(500); return 'All packages are up to date.\n'; }
    for (const p of a.slice(1).filter(q => q[0] !== '-')) { if (!PKGS[p]) throw new Err(`E: Unable to locate package ${p}\nTry: apt search .`); if (G.inst[p]) { x.emit(`${p} is already the newest version.`); continue; } x.emit(`Reading package lists... Done\nThe following NEW packages will be installed:\n  ${p}`); await wait(500); x.emit(`Get:1 http://archive.ubuntu.example noble/universe ${p}`, 'dim'); await wait(700); x.emit(`Unpacking ${p} ...`); await wait(300); x.emit(`Setting up ${p} ...`); G.inst[p] = 1; } G.ui('save'); } },
  neofetch: { g: 'sys', d: 'show off your machine', f(a, x) { const t = ['   /\\_/\\   ', '  ( o.o )  ', '   > ^ <   ', '  /     \\  ', ' (_______) '], i = [`${x.s.user}@${x.s.host.name}`, x.s.host.player ? 'OS: Lantern OS 7 (Ubuntu 24.04 base)' : 'OS: Ubuntu 24.04 LTS', 'Kernel: 6.8.0-49-generic', `CPU: ${G.has('cpu') ? '16 cores, new' : '4 cores, tired'}`, `GPU: ${G.has('gpu') ? 'a very loud one' : 'integrated'}`]; return joinl(t.map((l, k) => l + '  ' + i[k])); } },
  sudo: { g: 'sys', d: 'run as root, or list your rights with -l', async f(a, x) {
    if (!x.s.host.player && a.length) G.tell('priv', `sudo: ${x.s.user} : COMMAND=${a.join(' ')}`);
    const h = x.s.host, u = x.s.user, r = h.sudoAll === u ? ['ALL'] : h.sudo?.[u]; if (!a.length) return 'usage: sudo -l | sudo COMMAND\n'; if (u === 'root') return exec(a, x);
    if (a[0] === '-l') { if (!r) throw new Err(`Sorry, user ${u} may not run sudo on ${h.name}.`); G.later.push(['sudol', { host: h.ip, user: u }]); return `User ${u} may run the following commands on ${h.name}:\n${r.map(c => '    (root) NOPASSWD: ' + c).join('\n')}\n`; }
    const n = base(a[0]), ok = r && (r[0] === 'ALL' || r.some(c => { const w = c.split(' '); return base(w[0]) === n && (w.length === 1 || w.slice(1).join(' ') === a.slice(1).join(' ')); })); if (!ok) { throw new Err(`Sorry, user ${u} is not allowed to execute '${a.join(' ')}' as root on ${h.name}.\nThis incident has been reported.`); }
    if (r[0] === 'ALL' && ['su', 'bash', 'sh'].includes(n) || a[0] === '-i') return rootShell({ ...x, via: 'sudo' }); if (n === 'cd') throw new Err('sudo: cd: command not found'); return exec(a, { ...x, sudo: true, via: 'sudo', s: { ...x.s, user: 'root' }, err: x.err, emit: x.emit }); } },
  su: { g: 'sys', async f(a, x) { const u = a.filter(q => q !== '-')[0] || 'root', h = x.s.host; if (x.s.user !== 'root') { const p = await G.ask('Password: ', true); await wait(500); if (!h.users[u]?.pw || h.users[u].pw !== p) { G.noise(5); throw new Err('su: Authentication failure'); } } if (u === 'root') return rootShell({ ...x, via: 'su' }); G.stack.push({ host: h, user: u, cwd: '/home/' + u, via: 'su' }); G.ui('session'); } },
  bash: { g: 'sys', f(a, x) { const b = x.s.host.files['/bin/bash']; if (x.sudo || x.s.user !== 'root' && a.includes('-p') && b?.m.length === 4) return rootShell(x); return ''; } },
  sleep: { g: 'sys', async f(a) { await wait(Math.min(20, +a[0] || 1) * 1000); } },
  rotate: { g: 'net', async f() { if (!G.tap) return 'Only useful in a duel. On contracts, the client knows your address.\n'; G.out('Switching to a new exit address...', 'dim'); await wait(12000); G.exit = G.newExit(); G.cut = false; G.ui('session'); return `You now come from ${G.exit}. Remote logins were dropped.\n`; } },
  exit: { g: 'sys', d: 'leave this machine', f() { if (G.stack.length === 1) return 'You are at home already.\n'; const s = G.stack.pop(); G.ui('session'); return s.via === 'ssh' ? `Connection to ${s.host.ip} closed.\n` : ''; } },
  // ----- network -----
  ping: { g: 'net', d: 'is a machine there?', async f(a, x) { const t = opts(a, '-c')._[0]; if (!t) throw new Err('usage: ping ADDRESS'); const h = G.reach(t); x.emit(`PING ${t} 56(84) bytes of data.`); for (let i = 1; i < 4; i++) { await wait(350); if (h) x.emit(`64 bytes from ${h.ip}: icmp_seq=${i} ttl=63 time=${(18 + i * 2.3).toFixed(1)} ms`); } if (!h) throw new Err('3 packets transmitted, 0 received, 100% packet loss'); G.known.add(h.ip); G.noise(1); return '3 packets transmitted, 3 received, 0% packet loss\n'; } },
  ip: { g: 'net', d: 'your addresses (ip a) and neighbours (ip neigh)', f(a, x) { const h = x.s.host; if (/^n/.test(a[0] || '')) { const n = G.hosts.filter(k => k !== h && k.nets.some(z => z !== 'vpn' && h.nets.includes(z))); n.forEach(k => G.known.add(k.ip)); G.ui('session'); return joinl(n.map(k => `${k.ip} dev eth1 lladdr 02:42:ac:10:09:19 REACHABLE`)); } return `1: lo: inet 127.0.0.1/8\n2: ${h.player ? 'tun0' : 'eth0'}: inet ${h.ip}/24\n${h.alt ? `3: eth1: inet ${h.alt}/24\n` : ''}`; } },
  arp: { g: 'net', f: (a, x) => CMD.ip.f(['neigh'], x) },
  dig: { g: 'net', d: 'look up a name', f(a) { const n = a.find(q => /[a-z]\./i.test(q) && q[0] !== '+'); if (!n) throw new Err('usage: dig NAME'); const h = G.hosts.find(q => q.dns === n); return h ? `;; ANSWER SECTION:\n${n}.  300  IN  A  ${h.ip}\n` : ';; status: NXDOMAIN\n'; } },
  curl: { g: 'net', d: 'fetch a web page (-i headers, -d post, -b cookie)', async f(a, x) {
    const o = opts(a, '-X -d --data -H -b --cookie -o --output -u -A -m --data-urlencode --data-raw --max-time'), g = k => o[k]?.[0], data = [...(o['-d'] || []), ...(o['--data'] || []), ...(o['--data-raw'] || []), ...(o['--data-urlencode'] || []).map(d => d.replace(/=(.*)/s, (_, v) => '=' + encodeURIComponent(v)))]; let url = o._[0]; if (!url) throw new Err('usage: curl URL\nTry: man curl');
    if (o['-G']) { url += (url.includes('?') ? '&' : '?') + data.join('&'); data.length = 0; }
    const gl = url.match(/^(.*)\[(\d+)-(\d+)\](.*)$/); if (gl) { let out = ''; const lo = +gl[2], hi = Math.min(+gl[3], lo + 60); for (let i = lo; i <= hi; i++) out += await CMD.curl.f(a.map(v => v === url ? gl[1] + i + gl[4] : v), x) ?? ''; return out; }
    let r, n = 0, q = { data: data.join('&'), method: g('-X') || (data.length ? 'POST' : 'GET'), cookie: g('-b') || g('--cookie') || (o['-H'] || []).find(h => /^cookie:/i.test(h))?.replace(/^cookie:\s*/i, '') }, head = '';
    for (;;) { await wait(220); r = http(url, q); for (const e of r.evs) G.later.push(e); G.later.push(['http', { ip: r.h.ip, port: r.req.port, path: r.req.path, status: r.r.status }]); head += `HTTP/1.1 ${r.r.status} ${REASON[r.r.status] || ''}\n${Object.entries({ Server: 'nginx/1.24.0', ...r.r.headers }).map(([k, v]) => k + ': ' + v).join('\n')}\n\n`; if (o['-L'] && r.r.headers.Location && n++ < 4) { url = url.replace(/^((?:https?:\/\/)?[^/]+).*/, '$1') + r.r.headers.Location; q = { cookie: q.cookie }; } else break; }
    G.noise(r.r.status >= 500 ? 3 : .6); G.ui('session'); const body = o['-I'] ? '' : r.r.body, f = g('-o') || g('--output') || (o['-O'] && base(r.req.path));
    if (f) { FS.write(x.s, FS.abs(x.s, f), body); return `Saved ${body.length} bytes to ${f}\n`; } return (o['-i'] || o['-I'] || o['-v'] ? head : '') + body; } },
  wget: { g: 'net', d: 'download a file', f(a, x) { return CMD.curl.f(['-O', '-L', ...a], x); } },
  nc: { g: 'net', d: 'test or talk to a port: nc -zv ADDRESS PORT', async f(a, x) { const o = opts(a, '-w'), [t, p] = o._; if (!p) throw new Err('usage: nc -zv ADDRESS PORT'); await wait(300); const h = G.reach(t), q = h?.ports.find(v => v[0] === +p); G.noise(1); if (!q) throw new Err(`nc: connect to ${t} port ${p} (tcp) failed: ${h ? 'Connection refused' : 'No route to host'}`); G.known.add(h.ip); G.ui('session'); return `Connection to ${t} ${p} port [tcp/${q[1]}] succeeded!\n${o['-z'] ? '' : q[1] === 'http' ? '' : q[2] + '\n'}`; } },
  ssh: { g: 'net', d: 'log in to a machine: ssh user@address', async f(a, x) {
    const o = opts(a, '-i -p -o -l'), m = (o._[0] || '').match(/^(?:([\w.-]+)@)?([\w.-]+)$/); if (!m) throw new Err('usage: ssh USER@ADDRESS   or   ssh -i KEYFILE USER@ADDRESS'); const u = m[1] || o['-l']?.[0] || x.s.user, h = G.reach(m[2]); await wait(500);
    if (!h) throw new Err(`ssh: connect to host ${m[2]} port 22: No route to host`); if (!h.ports.some(p => p[1] === 'ssh')) throw new Err(`ssh: connect to host ${m[2]} port 22: Connection refused`);
    const k = o['-i']?.[0]; if (k) { const p = FS.abs(x.s, k), c = FS.read(x.s, p, `Warning: Identity file ${k} not accessible`); if (+x.s.host.files[p].m.slice(-2)) throw new Err(`@@@  WARNING: UNPROTECTED PRIVATE KEY FILE!  @@@\nPermissions 0${x.s.host.files[p].m} for '${k}' are too open.\nThis private key will be ignored. Other people on this machine could read it.\nMake it private with: chmod 600 ${k}\n${u}@${m[2]}: Permission denied (publickey).`); if (h.keys?.[u] && h.keys[u].trim() === c.trim()) { G.noise(3); login(h, u); return; } }
    if (!k) { const c = x.s.host.files[(x.s.user === 'root' ? '/root' : '/home/' + x.s.user) + '/.ssh/id_ed25519']?.c; if (c && h.keys?.[u]?.trim() === c.trim()) { G.noise(3); login(h, u); return; } }
    if (h.noPw || h.users[u] && h.users[u].pw === null) throw new Err(`${u}@${m[2]}: Permission denied (publickey).`);
    for (let i = 0; i < 3; i++) { const p = await G.ask(`${u}@${m[2]}'s password: `, true); await wait(600); if (h.users[u]?.pw === p) { G.noise(3); login(h, u); return; } G.noise(7); G.tell('ssh', `sshd: Failed password for ${u}`); G.out('Permission denied, please try again.', 'err'); } throw new Err(`${u}@${m[2]}: Permission denied (publickey,password).`); } },
  scp: { g: 'net', d: 'copy a file from a machine', async f(a, x) { const o = opts(a, '-i -P'), m = (o._[0] || '').match(/^([\w.-]+)@([\w.-]+):(.+)$/); if (!m) throw new Err('usage: scp USER@ADDRESS:/path/file .'); const h = G.reach(m[2]), u = m[1]; if (!h) throw new Err('ssh: No route to host'); const k = o['-i']?.[0]; if (!(k && h.keys?.[u]?.trim() === FS.read(x.s, FS.abs(x.s, k)).trim())) { const p = await G.ask(`${u}@${m[2]}'s password: `, true); if (!h.users[u]?.pw || h.users[u].pw !== p) { G.noise(7); throw new Err('Permission denied.'); } } const fake = { host: h, user: u, cwd: '/home/' + u }, c = FS.read(fake, FS.abs(fake, m[3]), 'scp: ' + m[3]); let t = FS.abs(x.s, o._[1] || '.'); if (FS.isDir(x.s.host, t)) t = normPath(t + '/' + base(m[3])); FS.write(x.s, t, c); return `${base(m[3])}   100%  ${c.length}B\n`; } },
  ftp: { g: 'net', d: 'connect to a file server', async f(a, x) {
    const t = a[0]; if (!t) throw new Err('usage: ftp ADDRESS'); const h = G.reach(t); await wait(300); if (!h?.ftp) throw new Err(`ftp: connect to ${t}: Connection refused`); G.out(`Connected to ${t}.\n220 (vsFTPd 3.0.5)`);
    const u = await G.ask(`Name (${t}:${x.s.user}): `), p = await G.ask('331 Please specify the password: ', true); await wait(400); if (!/^(anonymous|ftp)$/i.test(u) || h.noAnon) { G.noise(6); throw new Err('530 Login incorrect.\nftp: Login failed.'); } G.tell('ftp', 'vsftpd: OK LOGIN: anonymous'); G.out('230 Login successful.\nType ls, get FILE, or bye.'); G.known.add(h.ip); G.noise(2); G.emit('login', { svc: 'ftp', host: h.ip, user: 'anonymous' });
    for (;;) { const [c, f] = (await G.ask('ftp> ')).trim().split(/\s+/); if (['bye', 'quit', 'exit'].includes(c)) { G.out('221 Goodbye.'); return; } if (c === 'ls' || c === 'dir') G.out(Object.entries(h.ftp).map(([n, v]) => `-rw-r--r--  1 ftp ftp ${lpad(n === 'patrons_export.csv' ? 311904 : v.length, 8)}  ${n}`).join('\n')); else if (c === 'get') { if (!h.ftp[f]) { G.out('550 Failed to open file.', 'err'); continue; } await wait(500); G.tell('ftp', `vsftpd: OK DOWNLOAD: /${f}`); FS.write(x.s, normPath(x.s.cwd + '/' + f), h.ftp[f]); G.out(`226 Transfer complete. Saved as ${f} on ${x.s.host.name}.`); } else if (c) G.out('?Invalid command. Type ls, get FILE, or bye.'); } } },
  // ----- testing tools: only on your own machine -----
  nmap: { g: 'attack', kit: 1, pkg: 'nmap', d: 'scan for open ports (-sV versions, -p- all)', async f(a, x) {
    const o = opts(a, '-p -oN -T --script'), t = o._[0]; if (!t) throw new Err('usage: nmap -sV ADDRESS\nTry: man nmap'); const T = +(o['-T']?.[0] ?? 3), sv = !!(a.includes('-sV') || a.includes('-A') || a.includes('-sC')), sc = a.includes('-sC') || a.includes('-A'), all = o['-p']?.[0] === '-', list = o['-p'] && !all ? o['-p'][0].split(',').flatMap(p => { const [q, w] = p.split('-').map(Number); return w ? Array.from({ length: Math.min(65535, w) - q + 1 }, (_, i) => q + i) : [q]; }) : null;
    if (t.includes('/')) { const net = t.replace(/\.\d+\/.*/, '.'), oo = G.hosts.find(h => h.oos && h.ip.startsWith(net) && h.nets.includes('vpn')); if (oo) G.reach(oo.ip); x.emit('Starting Nmap 7.95'); await wait(2500); G.noise(12); const f = G.hosts.filter(h => h.ip.startsWith(net) && h.nets.some(n => x.s.host.nets.includes(n))); f.forEach(h => { G.known.add(h.ip); x.emit(`Nmap scan report for ${h.dns || h.name} (${h.ip})\nHost is up.`); }); G.ui('session'); return `Nmap done: 256 IP addresses (${f.length} hosts up)\n`; }
    x.emit('Starting Nmap 7.95'); const h = G.reach(t); if (h && G.tap) for (const p of [22, 80, 443, 21, 3306, 8080]) G.tell('scan', `kernel: [UFW AUDIT] TCP SYN DPT=${p}`); if (!h) { await wait(1800); return `Note: Host seems down.\nNmap done: 1 IP address (0 hosts up)\n`; }
    const speed = [6, 4, 2, 1, .7, .5][T] ?? 1, n = all ? 5 : 2; for (let i = 1; i <= n; i++) { await wait((all ? 1100 : 800) * speed); G.noise((all ? 11 : 6) * [.15, .25, .5, 1, 1.4, 1.9][T] / (n / 2) + (sc && i === n ? 5 : 0)); if (i < n) x.emit(`Stats: about ${Math.round(i / n * 100)}% done`, 'dim'); }
    const ps = h.ports.filter(p => list ? list.includes(p[0]) : all || !p[4]), out = [`Nmap scan report for ${h.dns || h.name} (${h.ip})`, 'Host is up (0.021s latency).', `Not shown: ${(list ? list.length : all ? 65535 : 1000) - ps.length} closed tcp ports`, '', `${pad('PORT', 11)}${pad('STATE', 7)}${pad('SERVICE', 9)}${sv ? 'VERSION' : ''}`];
    for (const p of ps) { out.push(`${pad(p[0] + '/tcp', 11)}${pad('open', 7)}${pad(p[1], 9)}${sv ? p[2] : ''}`); if (sc && p[3]) out.push('|_' + p[3]); } out.push('', 'Nmap done: 1 IP address (1 host up)'); G.known.add(h.ip); h.seen = Math.max(h.seen || 0, ps.length); G.ui('session'); G.later.push(['scan', { ip: h.ip, sv, found: ps.map(p => p[0]) }]);
    if (!list && !all && h.ports.some(p => p[4])) out.push('Tip: this covered the 1,000 most common ports. -p- covers them all.'); const r = joinl(out); if (o['-oN']) FS.write(x.s, FS.abs(x.s, o['-oN'][0]), r); return r; } },
  gobuster: { g: 'attack', kit: 1, pkg: 'gobuster', d: 'find hidden web pages with a wordlist', async f(a, x) {
    const o = opts(a[0] === 'dir' ? a.slice(1) : a, '-u --url -w --wordlist -t -x'), u = (o['-u'] || o['--url'])?.[0]?.replace(/\/$/, ''), w = (o['-w'] || o['--wordlist'])?.[0]; if (!u || !w) throw new Err('usage: gobuster dir -u http://ADDRESS -w /usr/share/wordlists/web-common.txt');
    const words = lines(FS.read(x.s, FS.abs(x.s, w), 'gobuster: ' + w)).filter(Boolean), ext = o['-x']?.[0]?.split(',') || []; http(u); const th = +(o['-t']?.[0] || 10); x.emit(`Gobuster v3.6\nUrl:      ${u}\nWordlist: ${w} (${words.length} words)\nThreads:  ${th}\n`); let n = 0, r;
    for (const q of words) { for (const v of [q, ...ext.map(e => q + '.' + e)]) { r = http(u + '/' + v); if (r.r.status !== 404) { x.emit(`/${pad(v, 20)} (Status: ${r.r.status}) [Size: ${r.r.body.length}]${r.r.headers.Location ? ' [--> ' + r.r.headers.Location + ']' : ''}`); } } if (++n % 8 === 0) { await wait(260 * 10 / Math.min(th, 40)); G.noise(1.5 + th / 20); } }
    G.later.push(['bust', { ip: r.h.ip, port: r.req.port }]); return `\nFinished: ${n} of ${words.length}\n`; } },
  'redis-cli': { g: 'attack', kit: 1, pkg: 'redis-tools', d: 'talk to a Redis data store (-h ADDRESS)', async f(a, x) { const o = opts(a, '-h -p'), t = o['-h']?.[0], [op, key] = o._; if (!t) throw new Err("usage: redis-cli -h ADDRESS KEYS '*'"); const h = G.reach(t); await wait(300); if (!h?.redis) throw new Err(`Could not connect to Redis at ${t}:6379: Connection refused`); G.known.add(h.ip); G.noise(1); const K = Object.keys(h.redis), c = (op || '').toLowerCase(); G.tell('redis', `redis: ${(op || 'connect').toUpperCase()} ${key || ''}`); if (h.redisPw) throw new Err('NOAUTH Authentication required.'); if (!c || c === 'ping') return "PONG\nConnected without a password. Try: KEYS '*'\n"; if (c === 'info') return 'redis_version:7.2.4\nrole:master\n'; if (c === 'keys') { G.later.push(['redis', { op: 'keys' }]); return joinl(K.map((k, i) => `${i + 1}) "${k}"`)); } if (c === 'get') { G.later.push(['redis', { op: 'get', key }]); return key in h.redis ? `"${h.redis[key]}"\n` : '(nil)\n'; } throw new Err(`(error) This simulation knows KEYS, GET, INFO and PING. Changing a client's data is out of scope.`); } },
  whatweb: { g: 'attack', kit: 1, pkg: 'whatweb', d: 'identify web software', async f(a) { const u = a[0]; if (!u) throw new Err('usage: whatweb http://ADDRESS'); await wait(500); const r = http(u); G.noise(1); return `${u} [${r.r.status}] HTTPServer[${r.r.headers.Server || 'nginx/1.24.0'}], Title[${(r.r.body.match(/<title>(.*?)</) || [])[1] || ''}]\n`; } },
  hashid: { g: 'attack', kit: 1, pkg: 'hashid', d: 'identify a hash type', f(a) { const h = (a[0] || '').replace(/^\w+:/, ''); if (!h) throw new Err('usage: hashid HASH'); const t = /^[0-9a-f]{32}$/i.test(h) ? ['md5', 'MD5', 'Fast. Bad for passwords.'] : /^[0-9a-f]{40}$/i.test(h) ? ['sha1', 'SHA-1', 'Fast. Bad for passwords.'] : /^[0-9a-f]{64}$/i.test(h) ? ['sha256', 'SHA-256', 'Fast. Bad for passwords.'] : /^\$?2[aby]\$/.test(h) || /^b\$12/.test(h) ? ['bcrypt', 'bcrypt', 'Slow and salted. Good.'] : null; if (!t) return `Analyzing '${h}'\n[+] Unknown hash${/^\$|^$/.test(h) ? '' : '. If it had $ signs in it, wrap it in single quotes.'}\n`; G.later.push(['hashid', { type: t[0] }]); return `Analyzing '${h}'\n[+] ${t[1]}\n    ${t[2]}\n`; } },
  john: { g: 'attack', kit: 1, pkg: 'john', d: 'crack password hashes', async f(a, x) {
    const o = opts(a), g = k => a.find(q => q.startsWith(k + '='))?.slice(k.length + 1), f = o._[0]; if (!f) throw new Err('usage: john --wordlist=/usr/share/wordlists/passwords.txt FILE');
    const es = lines(FS.read(x.s, FS.abs(x.s, f), 'john: ' + f)).filter(l => l.trim()).map(l => { const i = l.lastIndexOf(':'); return i < 0 ? ['?', l.trim()] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }), typ = h => /^[0-9a-f]{32}$/i.test(h) ? md5 : /^[0-9a-f]{64}$/i.test(h) ? sha256 : /^\$2/.test(h) ? 'bcrypt' : null; const val = es.filter(e => typ(e[1])); if (!val.length) throw new Err('No password hashes loaded. Each line should look like user:hash');
    if (a.includes('--show')) { const d = val.filter(e => G.pot[e[1].toLowerCase()]); return joinl(d.map(e => `${e[0]}:${G.pot[e[1].toLowerCase()]}`)) + `\n${d.length} password hashes cracked, ${val.length - d.length} left\n`; }
    const wf = g('--wordlist'); if (!wf) throw new Err('john: give it a wordlist: --wordlist=/usr/share/wordlists/passwords.txt'); const ws = lines(FS.read(x.s, FS.abs(x.s, wf), 'john: ' + wf)).filter(Boolean), rules = o['--rules'] || a.some(q => q.startsWith('--rules'));
    let c = ws; if (rules) { c = []; const suf = ['', '1', '12', '123', '!', '01', ...[2023, 2024, 2025, 2026].flatMap(y => [String(y), y + '!', y + '#'])]; for (const w of ws) for (const b of [w, w[0].toUpperCase() + w.slice(1), w.toUpperCase()]) for (const s of suf) c.push(b + s); }
    const left = val.filter(e => !G.pot[e[1].toLowerCase()] && typ(e[1]) !== 'bcrypt'), slow = val.filter(e => typ(e[1]) === 'bcrypt'); val.filter(e => G.pot[e[1].toLowerCase()]).forEach(e => { G.cracked.set(e[0], 1); G.later.push(['crack', { user: e[0], pw: G.pot[e[1].toLowerCase()] }]); });
    x.emit(`Loaded ${val.length} password hashes\nCandidates: ${c.length.toLocaleString('en-US')}${rules ? ' (words with rules applied)' : ''}\nPress Ctrl-C to abort`); let n = 0, got = 0; const fns = new Set(left.map(e => typ(e[1])));
    for (const w of c) { if (!left.length) break; for (const fn of fns) { const h = fn(w); for (const e of left) if (typ(e[1]) === fn && e[1].toLowerCase() === h && !e.done) { e.done = 1; got++; G.pot[h] = w; G.cracked.set(e[0], 1); x.emit(`${pad(w, 18)} (${e[0]})`, 'ok'); G.later.push(['crack', { user: e[0], pw: w }]); } } if (++n % Math.ceil(c.length / 12) === 0) await wait(220, 1); }
    if (slow.length) { await wait(900, 1); x.emit(`\nbcrypt [$2b$, cost 12]: ${slow.map(e => e[0]).join(', ')}\n  Speed: 4 guesses a second. MD5 on the same machine: 2,100,000,000.\n  Gave up. At this speed a decent password outlives the contract.`, 'dim'); } G.ui('save'); return `\n${got} cracked this session. See them again with: john --show ${f}\n`; } },
  sqlmap: { g: 'attack', kit: 1, f() { throw new Err('sqlmap is real, and it would do this for you. Mags uninstalled it. Learn it by hand first.'); } },
  hydra: { g: 'attack', kit: 1, f() { throw new Err('Password guessing against live logins is loud and locks people out. No contract here needs it.'); } },
  msfconsole: { g: 'attack', kit: 1, f() { throw new Err('Not on this machine. Every contract here can be done with the basics.'); } }
};
for (const [k, v] of [['more', 'less'], ['sh', 'bash'], ['netstat', 'ss'], ['ifconfig', 'ip'], ['nslookup', 'dig'], ['netcat', 'nc'], ['logout', 'exit'], ['egrep', 'grep'], ['vi', 'nano'], ['python', 'python3'], ['dir', 'ls'], ['apt-get', 'apt'], ['notes', 'manual']]) CMD[k] = { ...CMD[v], d: undefined, ...(k === 'egrep' ? { f: (a, x) => CMD.grep.f(['-E', ...a], x) } : {}) };

const MAN = {
  ls: ['ls            list this folder', 'ls -a         include hidden files (names that start with a dot)', 'ls -l         show permissions, owner and size', '', 'Permissions read in threes: owner, group, everyone.', '-rw-r--r-- means the owner can write and everyone can read.'],
  grep: ['grep WORD FILE       print the lines that contain WORD', 'grep -i  ignore case      grep -v  lines that do NOT match', 'grep -c  count lines      grep -n  show line numbers', 'grep -r WORD DIR     search a whole folder', 'grep -oE PATTERN     print only the matching part', '', 'Pull out every IP address:', 'grep -oE "[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+" FILE'],
  nmap: ['nmap ADDRESS         scan the 1,000 most common ports', 'nmap -sV ADDRESS     also ask each service its version', 'nmap -sC ADDRESS     also run the default safe scripts', 'nmap -p- ADDRESS     scan all 65,535 ports', 'nmap -p 80,443 ADDR  scan only these', 'nmap -T2 ADDRESS     slower and quieter (0 to 5, normal is 3)', 'nmap -oN FILE ADDR   save the result', '', 'States: open (something answers), closed, filtered (a firewall ate it).'],
  curl: ['curl URL                   fetch a page', 'curl -i URL                show the response headers too', 'curl -d "a=1&b=2" URL      send a form with POST', 'curl -b "name=value" URL   send a cookie', 'curl -o FILE URL           save to a file', 'curl -L URL                follow redirects', 'curl "URL/[1-9]"            fetch a numbered range', '', 'Put quotes around a URL that has ? & or \' in it. Write + for a space.'],
  gobuster: ['gobuster dir -u URL -w WORDLIST', 'gobuster dir -u URL -w WORDLIST -x bak,txt   try endings too', 'gobuster dir -u URL -w WORDLIST -t 3         fewer threads, quieter', '', '200 found   301 a folder   403 exists but refused   404 not there', 'Wordlists: /usr/share/wordlists'],
  john: ['john --wordlist=LIST FILE           hash every word, compare', 'john --wordlist=LIST --rules FILE   also try Word, word1, Word2026! ...', 'john --show FILE                    what you have cracked', '', 'FILE holds one user:hash on each line.'],
  ssh: ['ssh USER@ADDRESS            log in with a password', 'ssh -i KEYFILE USER@ADDR    log in with a private key', 'exit                        come back', '', 'ssh refuses a key that others can read. Fix with chmod 600 KEYFILE.', 'The password does not show while you type.'],
  ftp: ['ftp ADDRESS     connect', 'Inside: ls, get FILE, bye', '', 'Some servers accept the name "anonymous" with any password.'],
  sudo: ['sudo COMMAND    run one command as root', 'sudo -l         list what you are allowed to run', '', 'If an allowed program can start another program, it can start a shell.'],
  find: ['find DIR -name "*.txt"          by name', 'find / -perm -4000 2>/dev/null  SUID programs, which run as their owner', 'find / -type f -perm -o+w       files anyone can change', 'find . -exec COMMAND \\;         run COMMAND on each result', '', '2>/dev/null throws away the "Permission denied" noise.'],
  chmod: ['chmod 600 FILE   only you can read and write', 'chmod 644 FILE   everyone can read', 'chmod 755 FILE   everyone can run', '', 'Each digit is a sum: read 4, write 2, run 1. Order: owner, group, everyone.'],
  uniq: ['uniq -c   count repeats', '', 'uniq only merges neighbours, so sort first:', '... | sort | uniq -c | sort -rn'],
  cut: ["cut -d: -f1 FILE     split on : and keep column 1", "cut -d' ' -f1,3      columns 1 and 3"],
  base64: ['base64 FILE        encode', 'base64 -d FILE     decode', 'echo TEXT | base64 -d', '', 'Encoding is not encryption. Anyone can reverse it.'],
  nc: ['nc -zv ADDRESS PORT   is this port open?', 'nc ADDRESS PORT       connect and read the banner'],
  'redis-cli': ["redis-cli -h ADDRESS KEYS '*'   list every key", 'redis-cli -h ADDRESS GET NAME   print one value', '', 'Redis listens on port 6379 and has no password by default.'],
  ip: ['ip a       your own addresses', 'ip neigh   machines this one has talked to recently'],
  hashid: ['hashid HASH', '', 'Wrap hashes that contain $ in single quotes, or the shell will eat them.']
};
