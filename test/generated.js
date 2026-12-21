// Solves many generated contracts by typing the third hint of each objective. Run: node test/generated.js [count]
const fs = require('fs'), path = require('path'), dirn = path.join(__dirname, '..', 'js');
const ctx = new Function(['util', 'world', 'shell', 'gen'].map(f => fs.readFileSync(path.join(dirn, f + '.js'), 'utf8')).join(';\n') + ';return {G,run,CMD,MODS,buildJob,chooseMods,rng,getJob,Err,shopQuery}')();
const { G, run, MODS, buildJob, chooseMods, rng, getJob, Err } = ctx; const N = +process.argv[2] || 400;
let ask = [], log = []; G.out = t => log.push(t); G.ui = () => {};  G.speed = 0; G.user = 'op';
G.ask = async (l) => { if (!ask.length) throw new Err('unexpected prompt: ' + l); return ask.shift(); };
async function step(h) {
  // Hints read as: cmd then cmd with password X then type !sh at the : prompt
  h = h.replace(/^on kestrel: /, 'exit then ').replace(/\. Back on the server: su/, ' then BACK then su').replace(/then wait, then/, 'then WAIT then').replace(/, then/g, ' then');
  const parts = h.split(' then ').map(s => s.trim()); const cmds = [];
  for (let p of parts) { const m = p.match(/^(.*?) with password (.+)$/); if (m) cmds.push({ c: m[1], a: [m[2]] }); else if (/^type (\S+) at the/.test(p)) cmds[cmds.length - 1].a.push(p.match(/^type (\S+)/)[1]); else if (/^(anonymous|press Enter|get |bye)/.test(p)) { let k = cmds.length - 1; while (k >= 0 && !/^ftp/.test(cmds[k].c)) k--; cmds[k].a.push(p === 'press Enter' ? '' : p); } else if (p === 'echo STRING | base64 -d') continue; else if (/^grep that hash/.test(p)) continue; else cmds.push({ c: p, a: [] }); }
  for (const { c, a } of cmds) { if (c === 'WAIT') { await new Promise(r => setTimeout(r, 270)); continue; } if (c === 'BACK') { await run(step.back); continue; } ask = [...a]; if (/^ssh /.test(c)) { step.back = c; step.pw = a; } await run(c); }
}
(async () => {
  const t0 = Date.now(), seen = {}; let bad = 0, r = rng(5), titles = new Set();
  for (let i = 0; i < N && bad < 6; i++) {
    const lvl = 1 + i % 12, mods = i < 200 && i % 3 === 0 ? [['ftp', 'webbak', 'git', 'redis', 'key', 'sqli', 'lfi', 'idor', 'cookie'][i % 9], ['sudo', 'suid', 'cron', 'hist'][i % 4], ...(i % 5 ? [] : ['pivot'])] : chooseMods(lvl, r), id = `g.${i * 37 + 11}.${lvl}.${mods.join('-')}`, c = getJob(id); mods.forEach(m => seen[m] = (seen[m] || 0) + 1);
    log = []; G.boot(); G.pot = {}; G.inst = Object.fromEntries(['nmap', 'gobuster', 'john', 'hashid', 'redis-tools', 'whatweb'].map(k => [k, 1])); G.load(c); titles.add(c.title + c.client); let k = 0;
    try {
      if (c.quiz.length < 2 || c.quiz.some(q => q.a.length < 4 || new Set(q.a).size !== q.a.length)) throw Error('quiz');
      const L = c.brief.match(/ssh (analyst@\S+)\nPassword: (\S+)/); if (L) { ask = [L[2]]; await run('ssh ' + L[1]); }
      for (k = 0; k < c.obj.length; k++) { if (G.objs[k]) continue; G.heat = 0; G.peak = 0; while (!c.obj[k].goal && G.s.user === 'root') G.stack.pop(); const h = c.obj[k].h; if (h.length !== 3) throw Error('hints');
        if (c.mods.includes('ftp') && /^get /.test(h[2])) { await step(c.obj[k - 1].h[2] + ' then ' + h[2]); } else if (c.mods.includes('shadow') && /^on kestrel/.test(h[2])) { const [, y] = h[2].split('. Back on the server: '); const chain = c.obj.filter(o => /ssh /.test(o.h[2]) && !o.answer).map(o => o.h[2]); while (G.stack.length > 1) G.stack.pop(); await step(h[2].split('. Back')[0].replace('on kestrel: ', '')); for (const z of chain) await step(z.replace(/^(cat .*? then |curl .*? then chmod .*? then |echo .*? then john .*? then )/, '')); await step(y); } else await step(h[2]);
        if (!G.objs[k]) throw Error('objective not met'); }
      if (G.peak >= 100) throw Error('blocked');
    } catch (e) { bad++; console.log('\nFAIL', id, 'objective', k, c.obj[k]?.t, '|', c.obj[k]?.h[2], '|', e.message, '\n' + log.slice(-9).join('\n')); }
  }
  console.log(`${N - bad}/${N} solved, ${titles.size} different title and client pairs, ${((Date.now() - t0) / 1000).toFixed(1)}s`, JSON.stringify(seen)); process.exit(bad ? 1 : 0);
})();
