"""Checks the website's front page: the mini terminal, the music and the layout. Needs: pip install playwright"""
import pathlib, sys, http.server, threading, functools
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent; shots = sys.argv[1] if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(root))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def ok(v, t): print('ok  ' if v else 'FAIL', t); v or bad.append(t)
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={'width': 1440, 'height': 860}); e = []; g.on('pageerror', lambda x: e.append(str(x))); g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.evaluate('G.speed=.05')
    seen = []
    for _ in range(12):
        if g.locator('#next a').count(): break
        c = g.locator('#next button').first; seen.append(c.inner_text()); c.click(); g.wait_for_timeout(450)
    print(seen); ok(g.locator('#next a').count() == 1 and 'You did it' in g.inner_text('#log'), 'the suggested commands finish the job')
    g.fill('#cmd', 'nmap 10.20.1.9'); g.press('#cmd', 'Enter'); g.wait_for_timeout(200); ok('out of scope' in g.inner_text('#log'), 'typing works, and scope is enforced')
    g.click('#trk button >> nth=1'); g.wait_for_timeout(900); ok(g.get_attribute('#trk button >> nth=1', 'aria-label') == 'Pause Graveyard Shift', 'music plays')
    for n, w, h in (('wide', 1440, 860), ('pane', 760, 860), ('phone', 390, 800)):
        g.set_viewport_size({'width': w, 'height': h}); g.wait_for_timeout(200); g.evaluate("document.querySelectorAll('img').forEach(i=>i.loading='eager')"); g.wait_for_timeout(500); ok(g.evaluate('document.documentElement.scrollWidth<=innerWidth'), n + ' does not overflow'); shots and g.screenshot(path=f'{shots}/www-{n}.png', full_page=True)
    ok(all(g.evaluate("[...document.images].map(i=>i.naturalWidth>0)")), 'all pictures load'); g.click('#end .btn'); ok(g.url.endswith('/play/') and g.locator('#handle').count() == 1, 'Play opens the game'); ok(not e, 'no script errors ' + str(e[:3])); b.close()
sys.exit(bool(bad))
