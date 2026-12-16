# End-to-end: host + 2 iPads, fake network, all three games.
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765'], cwd='/home/claude/ag', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
BASE = 'http://localhost:8765/'
FAKE = open('/home/claude/ag/tests/fake-peer.js').read()
errors = []

def drag(page, a, b, steps=8):
    page.mouse.move(*a); page.mouse.down()
    page.mouse.move(*b, steps=steps); page.mouse.up()

SOLVE_CABLES = """async (wrongFirst) => {
  const m = await import('./js/puzzles.js');
  const g = window.__ag.current; const lvl = m.genCabling(g.seed);
  const svg = document.querySelector('.cab-field'); const ctm = svg.getScreenCTM();
  const scr = id => { const p = lvl.ports.find(p => p.id === id); const pt = svg.createSVGPoint(); pt.x = p.x; pt.y = p.y; const q = pt.matrixTransform(ctm); return [q.x, q.y]; };
  const used = new Set(); const pairs = [];
  for (const t of lvl.tasks) { const a = t.from.find(x => !used.has(x)), b = t.to.find(x => !used.has(x)); used.add(a); used.add(b); pairs.push([scr(a), scr(b)]); }
  let wrong = null;
  if (wrongFirst) { const mic = lvl.ports.find(p => p.role === 'micOut'), hd = lvl.ports.find(p => p.role === 'laptopHdmi'); wrong = [scr(mic.id), scr(hd.id)]; }
  return { pairs, wrong };
}"""

def solve_cabling(page, wrong=False):
    r = page.evaluate(SOLVE_CABLES, wrong)
    if r['wrong']: drag(page, r['wrong'][0], r['wrong'][1])
    for a, b in r['pairs']: drag(page, a, b)

def solve_boards(page, wrong=False):
    mat = page.evaluate("async () => { const m = await import('./js/puzzles.js'); return m.genBoards(window.__ag.current.seed); }")
    rowsN = mat['legs'] - mat['walls']
    walls = [mat['walls'] // rowsN + (1 if i < mat['walls'] % rowsN else 0) for i in range(rowsN)]
    def center(sel, i=0):
        b = page.locator(sel).nth(i).bounding_box(); return (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
    if wrong:
        page.click('.bd-check'); time.sleep(0.3)
    for r, w in enumerate(walls):
        seq = ['B'] + ['W', 'B'] * w
        for t in seq:
            row = page.locator('.bd-row').nth(r).bounding_box()
            drag(page, center(f'.bd-stock[data-t="{t}"]'), (row['x'] + row['width'] - 60, row['y'] + row['height'] / 2))
    page.click('.bd-check')

def solve_cleanup(page, wrong=False):
    n = page.locator('.cl-item').count()
    if wrong:
        it = page.locator('.cl-item').first; room = it.get_attribute('data-room')
        other = [d for d in ['musik', 'medien', 'stellwand'] if d != room][0]
        b = it.bounding_box(); d = page.locator(f'.cl-door[data-room="{other}"]').bounding_box()
        drag(page, (b['x'] + b['width']/2, b['y'] + b['height']/2), (d['x'] + d['width']/2, d['y'] + d['height']/2)); time.sleep(0.5)
    for i in range(n):
        it = page.locator('.cl-item').nth(i); room = it.get_attribute('data-room')
        b = it.bounding_box(); d = page.locator(f'.cl-door[data-room="{room}"]').bounding_box()
        drag(page, (b['x'] + b['width']/2, b['y'] + b['height']/2), (d['x'] + d['width']/2, d['y'] + d['height']/2))

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context(viewport={'width': 1180, 'height': 820}, has_touch=False)
    ctx.add_init_script(FAKE)
    ctx.route('**/vendor/peerjs.min.js', lambda r: r.fulfill(body='/* replaced by fake */', content_type='text/javascript'))
    host = ctx.new_page(); kids = [ctx.new_page(), ctx.new_page()]
    for pg, nm in [(host, 'host'), (kids[0], 'k1'), (kids[1], 'k2')]:
        pg.on('pageerror', lambda e, nm=nm: errors.append(f'{nm}: {e}'))
        pg.on('console', lambda m, nm=nm: m.type == 'error' and errors.append(f'{nm} console: {m.text}'))
    host.goto(BASE); host.screenshot(path='/tmp/shots/01-start.png')
    host.click('#btn-host'); host.wait_for_selector('.status.ok')
    code = host.text_content('#h-code'); print('code', code)
    for k, nm in zip(kids, ['Mia', 'Kabelkönig']):
        k.goto(BASE + '?code=' + code)
        k.fill('#j-name', nm); k.click('#j-form .go')
        k.wait_for_selector('#lobby.active')
    # duplicate name from a third device
    k3 = ctx.new_page(); k3.goto(BASE + '?code=' + code); k3.fill('#j-name', 'mia'); k3.click('#j-form .go')
    k3.wait_for_selector('#join.active'); print('dup msg:', k3.text_content('#j-err')); k3.close()
    time.sleep(0.3)
    host.screenshot(path='/tmp/shots/02-host-lobby.png'); kids[0].screenshot(path='/tmp/shots/03-kid-lobby.png')
    solvers = [solve_cabling, solve_boards, solve_cleanup]
    for gi in range(3):
        host.click('#h-start')
        for k in kids: k.wait_for_selector('#game.active')
        kids[0].screenshot(path=f'/tmp/shots/1{gi}-countdown.png')
        time.sleep(3.4)
        kids[0].screenshot(path=f'/tmp/shots/1{gi}-game-start.png')
        solvers[gi](kids[1], wrong=True)
        kids[1].screenshot(path=f'/tmp/shots/1{gi}-game-k2-done.png')
        time.sleep(1.2)
        host.screenshot(path=f'/tmp/shots/2{gi}-host-playing.png')
        if gi == 1:
            # kid 1 reloads mid-game, must get back in
            kids[0].reload(); kids[0].wait_for_selector('#game.active', timeout=8000); time.sleep(0.5)
        solvers[gi](kids[0])
        kids[0].wait_for_selector('#results.active', timeout=8000)
        time.sleep(0.5)
        kids[0].screenshot(path=f'/tmp/shots/3{gi}-kid-results.png'); host.screenshot(path=f'/tmp/shots/3{gi}-host-results.png')
        print('game', gi, kids[0].text_content('#r-big'), '|', kids[1].text_content('#r-big'))
    # ---- game 4: Hausmeister, 7 rounds
    HM = '''async () => { const m = await import('./js/schoolmap.js'); const g = window.__agHm; return null; }'''
    host.click('#h-start')
    for k in kids: k.wait_for_selector('.hm-field', timeout=8000)
    wins = {0: 0, 1: 0}
    for rnd in range(7):
        winner = rnd % 2 if rnd < 6 else 0
        k = kids[winner]
        # wait until this round is mounted on the kid
        k.wait_for_function(f"document.querySelector('#g-title').textContent.includes('Runde {rnd + 1}/')", timeout=15000)
        pt = k.evaluate('''async (rnd) => {
          const m = await import('./js/schoolmap.js');
          const seed = window.__ag.hmSeed();
          const h = m.hausmeisterSpot(seed, rnd);
          const svg = document.querySelector('.hm-field'); const p = svg.createSVGPoint(); p.x = h.x; p.y = h.y;
          const q = p.matrixTransform(svg.getScreenCTM()); return [q.x, q.y]; }''', rnd)
        k.mouse.click(pt[0], pt[1])   # tap during countdown: walking starts with the round
        other = kids[1 - winner]
        other.mouse.click(600, 420)  # the other one walks around on the corridor
        if rnd == 1:
            time.sleep(3.6); other.screenshot(path='/tmp/shots/50-hm-other-walking.png'); host.screenshot(path='/tmp/shots/51-hm-host-live.png')
        k.wait_for_selector('.hm-banner.show >> text=hat ihn gefunden', timeout=20000)
        wins[winner] += 1
        if rnd == 0:
            time.sleep(0.4); k.screenshot(path='/tmp/shots/52-hm-found.png')
    kids[0].wait_for_selector('#results.active', timeout=15000)
    time.sleep(0.5)
    print('hm result kid0:', kids[0].text_content('#r-big'), '| expected wins', wins)
    host.screenshot(path='/tmp/shots/40-host-final.png', full_page=True)
    print('standings', host.evaluate("JSON.parse(localStorage.getItem('agtd-host')).room.players.map(p=>p.name+':'+p.points.join(','))"))
    br.close()
srv.terminate()
print('ERRORS:', errors or 'none')
