# Touch drags via CDP in practice mode (iPad portrait + landscape)
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8766'], cwd='/home/claude/ag', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
def tdrag(cdp, a, b, steps=8):
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': a[0], 'y': a[1]}]})
    for i in range(1, steps + 1):
        x = a[0] + (b[0] - a[0]) * i / steps; y = a[1] + (b[1] - a[1]) * i / steps
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y}]})
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
errs = []
with sync_playwright() as p:
    br = p.chromium.launch()
    for vw, vh, tag in [(1180, 820, 'land'), (820, 1180, 'port')]:
        ctx = br.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=1)
        ctx.route('**/vendor/peerjs.min.js', lambda r: r.fulfill(body='', content_type='text/javascript'))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        cdp = ctx.new_cdp_session(pg)
        pg.goto('http://localhost:8766/?test')
        # cabling
        pg.click('[data-practice="0"]'); time.sleep(3.5)
        r = pg.evaluate("""async () => { const m = await import('./js/puzzles.js'); const lvl = m.genCabling(window.__ag.current.seed);
          const svg = document.querySelector('.cab-field'), ctm = svg.getScreenCTM();
          const scr = id => { const p = lvl.ports.find(p => p.id === id); const pt = svg.createSVGPoint(); pt.x = p.x; pt.y = p.y; const q = pt.matrixTransform(ctm); return [q.x, q.y]; };
          const t = lvl.tasks[0]; return [scr(t.from[0]), scr(t.to[0])]; }""")
        tdrag(cdp, r[0], r[1]); time.sleep(0.3)
        print(tag, 'cabling progress after touch drag:', pg.text_content('#g-progress'))
        pg.screenshot(path=f'/tmp/shots/touch-cab-{tag}.png')
        pg.click('#g-quit')
        # cleanup
        pg.click('[data-practice="2"]'); time.sleep(3.5)
        it = pg.locator('.cl-item').first; room = it.get_attribute('data-room'); b = it.bounding_box()
        d = pg.locator(f'.cl-door[data-room="{room}"]').bounding_box()
        tdrag(cdp, (b['x'] + b['width']/2, b['y'] + b['height']/2), (d['x'] + d['width']/2, d['y'] + d['height']/2)); time.sleep(0.4)
        print(tag, 'cleanup progress:', pg.text_content('#g-progress'))
        pg.screenshot(path=f'/tmp/shots/touch-clean-{tag}.png')
        pg.click('#g-quit')
        # boards
        pg.click('[data-practice="1"]'); time.sleep(3.5)
        s = pg.locator('.bd-stock[data-t="B"]').bounding_box(); row = pg.locator('.bd-row').nth(0).bounding_box()
        tdrag(cdp, (s['x'] + 40, s['y'] + 40), (row['x'] + 200, row['y'] + row['height']/2)); time.sleep(0.3)
        print(tag, 'boards pieces in row 1:', pg.locator('.bd-row').nth(0).locator('.piece').count())
        pg.screenshot(path=f'/tmp/shots/touch-boards-{tag}.png')
        ctx.close()
    br.close()
srv.terminate(); print('errors', errs or 'none')
