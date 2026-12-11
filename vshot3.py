"""End screen, a clarify with tappable replies, and a hub with a recap, from saved states."""
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
from PIL import Image
tag = sys.argv[1] if len(sys.argv) > 1 else 'e'; which = sys.argv[2] if len(sys.argv) > 2 else 'site'
D = '/home/claude/ask/shots/v'; KEY = 'lyf-' + json.load(open('/home/claude/ask/out/meta.json'))['stats']['version']
END = open('/tmp/state_end.json').read()
srv = subprocess.Popen(["python3", "-m", "http.server", "8783", "--directory", "/home/claude/ask/" + which], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []; shots = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for name, vp, mob in [("phone", {"width": 390, "height": 844}, True), ("desk", {"width": 1440, "height": 900}, False)]:
            ctx = b.new_context(viewport=vp, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.goto("http://localhost:8783/index.html"); pg.wait_for_timeout(300)
            pg.evaluate("([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }", [KEY, END]); pg.reload(); pg.wait_for_timeout(1500)
            f = f"{D}/{tag}_{name}_end.png"; pg.screenshot(path=f); shots.append(f)
            pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1500)
            pg.fill("#say", "No God"); pg.press("#say", "Enter"); pg.wait_for_timeout(2600)
            f = f"{D}/{tag}_{name}_clar.png"; pg.screenshot(path=f); shots.append(f)
            ctx.close()
        b.close()
finally:
    srv.terminate()
ims = [Image.open(s) for s in shots]
ph = [im.resize((im.width // 3, im.height // 3)) for im in ims[:2]]
dk = [im.resize((im.width // 2, im.height // 2)) for im in ims[2:]]
W = sum(i.width for i in ph) + 10 + dk[0].width
out = Image.new('RGB', (W + 10, max(ph[0].height, dk[0].height * 2 + 10)), (60, 60, 60)); x = 0
for i in ph: out.paste(i, (x, 0)); x += i.width + 10
out.paste(dk[0], (x, 0)); out.paste(dk[1], (x, dk[0].height + 10))
out.save(f"{D}/{tag}_tile3.png"); print('errors:', errs[:5])
