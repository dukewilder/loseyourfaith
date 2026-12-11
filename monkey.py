import subprocess, time, random, sys
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(["python3", "-m", "http.server", "8768", "--directory", "pub"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []; random.seed(int(sys.argv[1]) if len(sys.argv) > 1 else 7)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8768/index.html"); pg.wait_for_timeout(600)
        ends = 0; stats = {"steps": 0, "obj": 0, "back": 0, "ret": 0, "typed": 0, "chips": 0, "keys": 0, "need": 0}
        for walk in range(4):
            pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(300)
            for step in range(700):
                stats["steps"] += 1
                if pg.locator("#screen .stack").count():   # the end
                    ends += 1; break
                r = random.random()
                if r < 0.04:
                    pg.locator("#b-object").click(); rows = pg.locator("#sheet .row"); n = rows.count()
                    rows.nth(random.randrange(n)).click(); stats["obj"] += 1; continue
                if r < 0.07 and pg.locator("#b-back").is_enabled():
                    pg.locator("#b-back").click(); stats["back"] += 1; continue
                if r < 0.10 and pg.locator("#screen .ret").count():
                    pg.locator("#screen .ret").click(); stats["ret"] += 1; continue
                ch = pg.locator("#screen .chip")
                if ch.count() and random.random() < 0.8:
                    for i in random.sample(range(ch.count()), k=min(3, ch.count())): ch.nth(i).click()
                    stats["chips"] += 1
                ta = pg.locator("#screen textarea")
                if ta.count() and random.random() < 0.6: ta.fill('a test "answer" it\'s mine'); stats["typed"] += 1
                opts = pg.locator("#screen .opt"); n = opts.count()
                if not n: errs.append("no options at step %d: %s" % (step, pg.locator("#screen").inner_text()[:80])); break
                i = random.randrange(n); before = pg.locator("#q").inner_text()
                if i < 9 and random.random() < 0.3: pg.keyboard.press(str(i + 1)); stats["keys"] += 1
                else: opts.nth(i).click()
                if ta.count() and pg.locator("#needmsg").count() and pg.locator("#needmsg").is_visible():
                    stats["need"] += 1; ta.fill("typed after the nudge"); pg.locator("#screen .opt").nth(i).click()
            else:
                errs.append("walk %d did not reach the end" % walk)
            txt = pg.locator("#screen").inner_text()
            if "{" in txt or "[[" in txt or "undefined" in txt: errs.append("bad text at end: " + txt[:200])
        # the tally opens the list, and the copy button answers
        if pg.locator("#tally").is_visible():
            pg.locator("#tally").click(); n = pg.locator("#sheet .said li").count(); pg.keyboard.press("Escape")
            print("lines in the list:", n, "| tally strokes:", pg.locator("#tally line").count())
        print("ends reached:", ends, stats)
        b.close()
finally:
    srv.terminate()
print("ERRORS:", errs[:8])
