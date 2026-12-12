"""Browser test of the chat: reading, follow-up questions, tappable readings, objections, undo, reload, menu, light mode."""
import subprocess, time, sys
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(["python3", "-m", "http.server", "8772", "--directory", (sys.argv[1] if len(sys.argv) > 1 else "pub")], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []; fails = []
def ok(c, m):
    if not c: fails.append(m)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8772/index.html"); pg.wait_for_timeout(400)
        pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1500)
        def say(t, wait=1400):
            pg.fill("#say", t); pg.press("#say", "Enter"); pg.wait_for_timeout(wait)
        def q(): return pg.locator("#q").inner_text() if pg.locator("#q").count() else ''
        ok(pg.locator("#hero").is_visible(), "hero on first screen")
        ok("believe in God" in q(), "first question: " + q())
        pg.screenshot(path="shots/ui_first.png")
        say("yes, I do"); ok("religion" in q().lower(), "after yes: " + q())
        ok(not pg.locator("#hero").is_visible(), "hero hides after first answer")
        say("I'm Catholic"); ok("sure" in q().lower(), "catholic chains to certainty: " + q())
        say("95 percent"); ok("reason" in q().lower(), "number read moves on: " + q()); ok(pg.locator(".m.a .read").count() == 0 and pg.locator("text=Not what I meant").count() == 0, "no read-as labels or fix links")
        say("this is a leading question"); ok("pushed you" in q(), "objection lane opened: " + q())
        ok(pg.locator("text=Back to the question I left").count() == 1, "back link in objection lane")
        pg.locator("text=Back to the question I left").click(timeout=4000); pg.wait_for_timeout(700)
        ok("biggest reason" in q().lower(), "back at the reasons question in its first wording: " + q())
        say("maybe"); ok(q().startswith("Do you mean"), "maybe asks back: " + q())
        say("the first one"); ok(not q().startswith("Do you mean"), "ordinal resolves: " + q())
        pg.locator("#b-undo").click(); pg.wait_for_timeout(600); ok(q().startswith("Do you mean"), "undo goes back to the question: " + q())
        ok(pg.locator(".reply").count() >= 2, "tappable readings shown: %d" % pg.locator(".reply").count())
        pg.locator("#log .m:has(.reply)").last.locator(".reply").nth(1).click(timeout=5000); pg.wait_for_timeout(1400); ok(not q().startswith("Do you mean"), "tapped the second: " + q())
        n_before = pg.locator(".m").count()
        pg.locator("#b-undo").click(); pg.wait_for_timeout(500)
        ok(pg.locator(".m").count() < n_before, "undo removes messages")
        pg.reload(); pg.wait_for_timeout(1200)
        ok(pg.locator(".m").count() > 5, "conversation survives reload: %d" % pg.locator(".m").count())
        pg.screenshot(path="shots/ui_mid.png")
        pg.locator("#b-menu").click(); pg.wait_for_timeout(250); ok(pg.locator("#menu").is_visible(), "menu opens")
        pg.locator("#theme").click(); pg.wait_for_timeout(300); ok(pg.evaluate("document.documentElement.getAttribute('data-theme')") == "light", "light mode on"); pg.screenshot(path="shots/ui_light.png"); pg.locator("#theme").click()
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200); ok(not pg.locator("#menu").is_visible(), "menu closes on Escape")
        if pg.locator("#tally").is_visible():
            pg.locator("#tally").click(); pg.wait_for_timeout(300); ok(pg.locator("#sheet").is_visible(), "tally opens sheet"); pg.keyboard.press("Escape")
        pg.locator("#b-menu").click(); pg.wait_for_timeout(250); pg.locator("#b-how").click(); pg.wait_for_timeout(300); ok("reads what you type" in pg.locator("#sheet").inner_text(), "how sheet"); ok("Not what I meant" not in pg.locator("#sheet").inner_text(), "how sheet no longer mentions the fix link"); pg.keyboard.press("Escape")
        pg.wait_for_timeout(200); ok(not pg.locator("#sheet").is_visible(), "sheet closes")
        pg.set_viewport_size({"width": 1440, "height": 900}); pg.wait_for_timeout(300); pg.screenshot(path="shots/ui_desk.png")
        pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1200); pg.screenshot(path="shots/ui_desk_first.png")
        b.close()
finally:
    srv.terminate()
print("FAILS:", fails); print("ERRORS:", errs)
