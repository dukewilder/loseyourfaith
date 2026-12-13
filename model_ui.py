"""Browser test of the page with the trained questioner, mocked: its own questions, the return after them, and the
questions where the page answers from its own list instead."""
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(["python3", "-m", "http.server", "8773", "--directory", (sys.argv[1] if len(sys.argv) > 1 else "site")], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []; fails = []; queue = []; seen = []
def ok(c, m):
    if not c: fails.append(m)
def route(r):
    u = r.request.url
    h = {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}
    if r.request.method == "OPTIONS": return r.fulfill(status=204, headers={**h, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET,POST"})
    if u.endswith("/health"): return r.fulfill(status=200, headers=h, body=json.dumps({"ok": True, "model": "lyf", "prompt": "turn", "api": 4, "always": True}))
    if u.endswith("/turn"):
        seen.append(json.loads(r.request.post_data or "{}"))
        return r.fulfill(status=200, headers=h, body=json.dumps(queue.pop(0) if queue else {"fail": "empty"}))
    return r.continue_()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.route("**/*", route)
        pg.goto("http://localhost:8773/index.html"); pg.wait_for_timeout(400)
        pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1800)
        def say(t, wait=1600):
            pg.fill("#say", t); pg.press("#say", "Enter"); pg.wait_for_timeout(wait)
        def q(): return pg.locator("#q").inner_text() if pg.locator("#q").count() else ''
        def log(): return pg.locator("#log").inner_text()
        say("yes"); say("Christian"); say("Baptist"); say("90")
        ok("reason" in q().lower(), "at the reasons question: " + q())
        # 1. an own question at the reasons hub, then back: the next reason is asked, not the same question
        queue[:] = [{"ask": "What in the cosmos would sound different if no one had made it?", "quote": "the cosmos sings of a maker"}, {"go": "back"}]
        k0 = len(seen); say("the cosmos sings of a maker in ways i find moving")
        ok("sound different" in q(), "model's own question shown: " + q())
        ok(len(seen) == k0 + 1 and "answers" in seen[-1], "tree message sent")
        say("nothing would sound different")
        ok(len(seen) == k0 + 2 and "own" in seen[-1], "own message sent for the reply to its question")
        ok("biggest reason" not in q().lower() and "reason" in q().lower(), "after the talk, the next reason is asked: " + q())
        ok("Nothing would sound different" in log() or "nothing would sound different" in log().lower(), "last exchange kept")
        # 2. the same claim again is answered from the list, not a second talk
        n0 = len(seen); queue[:] = [{"ask": "What in the cosmos would sound different if no one had made it?", "quote": "x"}]
        say("the cosmos sings of a maker in ways i find moving")
        ok("sound different" not in q(), "a claim already talked through is not talked through again: " + q())
        pg.locator("#b-undo").click(); pg.wait_for_timeout(600)
        # 3. how sure, at the start: a model question is not used; the page asks from its own list
        pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1500)
        say("yes"); say("Christian"); say("Baptist")
        ok("sure" in q().lower(), "at how sure: " + q())
        queue[:] = [{"ask": "If the Bible says so, how sure does that make you?", "quote": "the bible"}]
        say("the bible tells me so and i trust it")
        ok("how sure does that make you" not in q(), "no talk of the model's own at an opening question: " + q())
        pg.screenshot(path="shots/model_ui.png")
        b.close()
finally:
    srv.terminate()
print("FAILS:", fails); print("ERRORS:", errs)
