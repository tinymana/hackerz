# Plays the career and repair features in a browser. Usage: python3 test/career.py [screenshot folder]
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent; shots = len(sys.argv) > 1 and pathlib.Path(sys.argv[1]); shots and shots.mkdir(parents=True, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(root))); threading.Thread(target=srv.serve_forever, daemon=True).start(); bad = 0
def check(ok, what):
    global bad; bad += not ok; print('ok  ' if ok else 'FAIL', what)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 860}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    snap = lambda n: shots and (pg.wait_for_timeout(350), pg.evaluate("$('toasts').replaceChildren()"), pg.screenshot(path=str(shots / f'{n}.png')))
    def cmd(c, *answers):
        pg.evaluate("(w=>w?OS.focus(w):OS.open('term'))(OS.wins.find(w=>w.id==='term'))"); i = pg.locator('.w.term .tline input').first
        for t in (c, *answers): i.fill(t, force=True); i.press('Enter'); pg.wait_for_timeout(60)
        pg.wait_for_function("(()=>{const t=OS.wins.find(w=>w.id==='term').T;return !t.busy||t.waiting})()", timeout=20000); return pg.inner_text('.w.term .tlog')
    pg.goto(f'http://127.0.0.1:{srv.server_port}/play/'); pg.evaluate("start({user:'ian',gd:2,xp:300,money:4000,done:{c0:'A'},inst:{nmap:1},read:{}});G.speed=.02;S.anim='off'"); pg.wait_for_timeout(300)
    # a job with four kinds of hole, then its repair
    J = 'g.4242.7.ftp-sqli-lfi-suid'; pg.evaluate(f"take('{J}');G.objs=G.objs.map(()=>true);OS.open('report')")
    for i in range(pg.locator('.w.report fieldset').count()): pg.check(f'.w.report input[name=q{i}][value="0"]')
    pg.click('.w.report button.go'); check('Take the repair job' in pg.inner_text('.w.report'), 'the client asks for repairs'); snap('offer')
    check(pg.evaluate("S.mail.some(m=>m.s==='Your trial period is over')&&S.mail.some(m=>/fix it too/.test(m.s))"), 'Mags writes about repairs and the career')
    pg.click(f'.w.report [data-take="f.{J}"]'); check(pg.evaluate('G.cur.repair&&G.cur.list.length') == 5, 'the repair job starts'); pg.evaluate("for(const w of [...OS.wins])OS.close(w)")
    ip = pg.evaluate('G.cur.ctx.ip'); t = cmd('retest'); check(t.count('STILL OPEN') == 5, 'every hole is open at the start'); cmd('clear'); t = cmd(f'ssh repair@{ip}'); check('Welcome' in t, 'the key logs in'); t = cmd('cat NOTES.txt'); check('/etc/vsftpd.conf' in t, 'the notes say where to look')
    it, rt = pg.evaluate('[G.cur.ctx.rx.sqli.it,G.cur.ctx.rx.lfi.rt]'); t = cmd(f'nano /srv/app/{it}.php'); check('reading only' in t, 'nano without sudo warns'); pg.click('.w.edit [data-w=close]')
    cmd(f'sudo nano /srv/app/{it}.php'); ta = pg.locator('.w.edit textarea'); src = ta.input_value(); check('WHERE id = " . $id' in src, 'the page code opens in the editor'); q = src.split('$db->query(')[1].split('" . $id')[0]
    ta.fill(src.replace(f'$rows = $db->query({q}" . $id);', f'$st = $db->prepare({q}?")\n$st->execute([$id]);\n$rows = $st->fetchAll();')); ta.press('Control+s'); check('semicolon' in pg.inner_text('.w.edit .emsg'), 'the editor points out a missing semicolon')
    ta.fill(ta.input_value().replace('?")\n', '?");\n')); ta.press('Control+s'); check('Saved to' in pg.inner_text('.w.edit .emsg') and 'But' not in pg.inner_text('.w.edit .emsg'), 'the fixed page saves'); snap('nano'); pg.click('.w.edit [data-w=close]')
    cmd("sudo sed -i 's/anonymous_enable=YES/anonymous_enable=NO/' /etc/vsftpd.conf"); cmd('clear'); cmd('exit'); t = cmd('retest'); check('has not read it' in t and t.count('SHUT') == 1, 'the retest notices an unread config'); snap('retest')
    pg.evaluate("start(stored());G.speed=.02"); pg.wait_for_timeout(200); check(pg.evaluate("G.cur.repair&&!G.cur.probe('sqli')[0].open&&G.cur.probe('lfi').some(x=>x.open)"), 'repairs survive a reload'); pg.evaluate("for(const w of [...OS.wins])OS.close(w)")
    cmd(f'ssh repair@{ip}'); cmd('sudo systemctl restart vsftpd'); cmd(f"sudo sed -i \"s/= \\$_GET\\['\\(.*\\)'\\];/= basename(\\$_GET['\\1']);/\" /srv/app{rt}.php"); pg.evaluate("{const h=G.hosts[0],f=h.files['/srv/app'+G.cur.ctx.rx.lfi.rt+'.php'];if(!/basename/.test(f.c))f.c=f.c.replace(/(\\$_GET\\[.*?\\])/,'basename($1)')}"); u = pg.evaluate('G.cur.ctx.user')
    t = cmd(f'sudo passwd {u}', 'Summer2026'); check('BAD PASSWORD' in t, 'a weak new password is refused'); cmd(f'sudo passwd {u}', 'orbit walnut kettle 9', 'orbit walnut kettle 9'); cmd(f"sudo chmod u-s /usr/bin/{pg.evaluate('G.cur.ctx.rx.suid.b')}"); cmd('exit'); cmd('clear'); t = cmd('retest'); check('5 of 5 shut' in t and pg.evaluate('G.objs.every(Boolean)'), 'everything is shut and the site works'); snap('shut')
    pg.evaluate("OS.open('report')"); [pg.check(f'.w.report input[name=q{i}][value="0"]') for i in range(pg.locator('.w.report fieldset').count())]; pg.click('.w.report button.go'); check('Every hole is shut' in pg.inner_text('.w.report') and pg.evaluate('S.car.fixed===1&&!S.fixes.length'), 'the repair is paid'); snap('repaid')
    # career
    pg.evaluate("for(const w of [...OS.wins])OS.close(w);S.gd=6;OS.open('career')"); snap('career'); pg.click('.w.career [data-mode=solo]'); pg.click('.w.career [data-spec=web]'); check(pg.evaluate("S.car.mode+S.car.spec+S.offers.length+Object.keys(S.rival).length") == 'soloweb52', 'freelance brings five offers and two rival bids'); snap('career2'); pg.click('.w.career [data-t=clients]'); check('last grade' in pg.inner_text('.w.career'), 'clients are remembered'); pg.click('.w.career [data-t=log]'); check('freelance' in pg.inner_text('.w.career'), 'history is kept')
    r = pg.evaluate("Object.keys(S.rival)[0]"); pg.evaluate(f"OS.open('mail','{r}')"); check(pg.locator('.w.mail [data-bid]').count() == 3, 'you can name a price'); snap('bid'); pg.click('.w.mail [data-bid=low]'); check(pg.evaluate(f"!S.rival['{r}']&&(S.car.won+S.car.lost)") == 1, 'the bid is settled')
    a = pg.evaluate("[...Array(300).keys()].map(i=>{S.gn=i;S.rival={'g.1.3.ftp':1};S.offers=['g.1.3.ftp'];return bid('g.1.3.ftp','fair')}).filter(Boolean).length/300-odds('fair')"); check(abs(a) < .09, 'the odds shown are the odds used')
    for i, d in enumerate(pg.evaluate('Object.keys(DILEMMAS)')):
        pg.evaluate(f"addMail('x','{d}','b',{{dil:'{d}'}});OS.open('mail','m'+S.mail[0].n)"); i == 0 and snap('dilemma'); m0 = pg.evaluate('S.money'); pg.click('.w.mail [data-dil] >> nth=0'); check('A better answer' in pg.inner_text('.w.mail') and 'Why' in pg.inner_text('.w.mail'), f'dilemma {d} explains itself')
        if i == 0: snap('dilemma2'); check(pg.evaluate('S.money') == m0 + 3000, 'the crooked job pays'); 
    s0 = pg.evaluate("S.car.std=70"); pg.evaluate("S.gd+=3;careerTick();newOffers()"); check(pg.evaluate("S.car.std<45&&S.car.dig===2&&!S.car.due.length&&Object.keys(S.rival).length===0"), 'crooked work comes back to bite')
    pg.evaluate("S.car.dig=0;Object.values(S.car.cl)[0].t=2;Object.values(S.car.cl)[0].fix=0"); k = pg.evaluate("(()=>{for(let i=0;i<30;i++){newOffers();const j=getJob(S.offers[0]);if(j.back)return [j.client,Object.values(S.car.cl)[0].name,clientNote(j),S.offers[0]]}})()"); check(k and k[0] == k[1] and 'worked for them' in k[2], 'a happy client comes back'); pg.evaluate(f"OS.open('mail','{k[3]}')"); snap('return')
    check(pg.evaluate("S.offers.every(i=>{const c=getJob(i);return c&&c.obj.length&&fee(c)>0})"), 'every offer is a real job'); pg.set_viewport_size({'width': 390, 'height': 800}); pg.evaluate("OS.open('career');OS.wins.at(-1).tab='you';OS.poke('career')"); snap('phone-career'); check(pg.evaluate("(()=>{const b=document.querySelector('.w.career .body')||document.querySelector('.w.career');return b.scrollWidth<=b.clientWidth+1})()"), 'fits a phone')
    pg.evaluate("localStorage.setItem(KEY,JSON.stringify({user:'old',done:{c0:'A',c1:'B'},gd:9,xp:900,money:500,offers:['g.5.3.ftp'],mail:[],read:{},skills:{}}));start(stored())"); check(pg.evaluate("S.car.seen.includes('mode')&&S.offers.length>0&&car().std") == 60, 'an older save picks up the career'); check(not errs, 'no script errors ' + '; '.join(errs[:3])); b.close()
print('FAILED' if bad else 'ALL PASSED'); sys.exit(bad > 0)
