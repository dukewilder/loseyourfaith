"""Visual pass screenshots: first screen and a mid conversation on phone and desktop, tiled into one image.
usage: python3 vshot.py TAG [site|pub]"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
from PIL import Image
tag = sys.argv[1] if len(sys.argv) > 1 else 'now'; which = sys.argv[2] if len(sys.argv) > 2 else 'site'
D = '/home/claude/ask/shots/v'; os.makedirs(D, exist_ok=True)
srv = subprocess.Popen(["python3", "-m", "http.server", "8781", "--directory", "/home/claude/ask/" + which], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
ANS = ["yes", "Southern Baptist", "about 90", "no", "I felt the Holy Spirit", "I speak in tongues", "no, the spirit knows", "by how it feels"]
shots = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for name, vp, mob in [("phone", {"width": 390, "height": 844}, True), ("desk", {"width": 1440, "height": 900}, False)]:
            ctx = b.new_context(viewport=vp, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.goto("http://localhost:8781/index.html"); pg.wait_for_timeout(300); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1600)
            f = f"{D}/{tag}_{name}_1.png"; pg.screenshot(path=f); shots.append(f)
            for t in ANS[:3]:
                pg.fill("#say", t); pg.press("#say", "Enter"); pg.wait_for_timeout(1400)
            f = f"{D}/{tag}_{name}_2.png"; pg.screenshot(path=f); shots.append(f)
            for t in ANS[3:]:
                pg.fill("#say", t); pg.press("#say", "Enter"); pg.wait_for_timeout(1400)
            pg.fill("#say", "I think so but I'm not sure"); pg.wait_for_timeout(200)
            f = f"{D}/{tag}_{name}_3.png"; pg.screenshot(path=f); shots.append(f)
            ctx.close()
        b.close()
finally:
    srv.terminate()
# tile: phones at 1/3 scale, desktops at 1/3 scale
ims = [Image.open(s) for s in shots]
ph = [im.resize((im.width // 3, im.height // 3)) for im in ims[:3]]
dk = [im.resize((im.width * 2 // 5, im.height * 2 // 5)) for im in ims[3:]]
W = max(sum(i.width for i in ph) + 20, sum(i.width for i in dk) + 20); H = ph[0].height + dk[0].height + 20
out = Image.new('RGB', (W, H), (60, 60, 60)); x = 0
for i in ph: out.paste(i, (x, 0)); x += i.width + 10
x = 0
for i in dk: out.paste(i, (x, ph[0].height + 20)); x += i.width + 10
out.save(f"{D}/{tag}_tile.png")
print('errors:', errs[:5])
