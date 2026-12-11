"""More states: clarify with tappable replies, menu, a sheet, light mode, an objection lane, on phone and desktop."""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
from PIL import Image
tag = sys.argv[1] if len(sys.argv) > 1 else 'x'; which = sys.argv[2] if len(sys.argv) > 2 else 'site'
D = '/home/claude/ask/shots/v'
srv = subprocess.Popen(["python3", "-m", "http.server", "8782", "--directory", "/home/claude/ask/" + which], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []; shots = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for name, vp, mob in [("phone", {"width": 390, "height": 844}, True), ("desk", {"width": 1440, "height": 900}, False)]:
            ctx = b.new_context(viewport=vp, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.goto("http://localhost:8782/index.html"); pg.wait_for_timeout(300); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1500)
            def say(t, w=1500): pg.fill("#say", t); pg.press("#say", "Enter"); pg.wait_for_timeout(w)
            say("yes"); say("Catholic"); say("maybe")
            f = f"{D}/{tag}_{name}_clar.png"; pg.screenshot(path=f); shots.append(f)
            if pg.locator(".reply").count(): pg.locator(".reply").first.click(); pg.wait_for_timeout(1500)
            say("this is a leading question")
            f = f"{D}/{tag}_{name}_lane.png"; pg.screenshot(path=f); shots.append(f)
            pg.locator("#b-menu").click(); pg.wait_for_timeout(400)
            f = f"{D}/{tag}_{name}_menu.png"; pg.screenshot(path=f); shots.append(f)
            pg.locator("#b-object").click(); pg.wait_for_timeout(500)
            f = f"{D}/{tag}_{name}_sheet.png"; pg.screenshot(path=f); shots.append(f)
            pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
            pg.locator("#b-menu").click(); pg.wait_for_timeout(200); pg.locator("#theme").click(); pg.wait_for_timeout(200); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
            f = f"{D}/{tag}_{name}_light.png"; pg.screenshot(path=f); shots.append(f)
            ctx.close()
        b.close()
finally:
    srv.terminate()
ims = [Image.open(s) for s in shots]
ph = [im.resize((im.width // 4, im.height // 4)) for im in ims[:5]]
dk = [im.resize((im.width // 3, im.height // 3)) for im in ims[5:]]
W = max(sum(i.width for i in ph) + 40, sum(i.width for i in dk[:3]) + 20)
out = Image.new('RGB', (W, ph[0].height + dk[0].height * 2 + 30), (60, 60, 60)); x = 0
for i in ph: out.paste(i, (x, 0)); x += i.width + 10
x = 0; y = ph[0].height + 10
for k, i in enumerate(dk):
    if k == 3: x = 0; y += dk[0].height + 10
    out.paste(i, (x, y)); x += i.width + 10
out.save(f"{D}/{tag}_tile2.png"); print('errors:', errs[:5])
