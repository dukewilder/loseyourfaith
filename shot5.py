import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(["python3", "-m", "http.server", "8767", "--directory", "pub"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []
def tap(pg, label):
    pg.locator("#screen .opt", has_text=label).first.click(); pg.wait_for_timeout(80)
def here(pg): return pg.locator("#screen").inner_text().replace("\n", " | ")[:200]
def goto(pg, cur, said):
    pg.evaluate("""([cur, said]) => { const c = makeCore(TREE, META), S = c.fresh(); S.cur = cur; S.said = said; S.hist = []; S.gate = true; S.vars.xn = '1'; S.vars.fam='christian'; localStorage.setItem('lyf-' + META.stats.version, JSON.stringify(S)); }""", [cur, said])
    pg.reload(); pg.wait_for_timeout(400)
LINES = ["I can't tell my feeling of God from a false one.", "My feeling is not a good reason to believe.", "A book saying it is from God does not make it so.", "I have checked none of the other prophecies myself.",
         "Being born into Islam doesn't make it true for them.", "Nothing that could happen would mean nobody is hearing my prayers.", "I can't name one thing God would do differently if He did not love me.",
         "I can't tell the world I live in from a world with no God.", "My own answers would not convince me if a believer in another religion gave them.", "My faith could be wrong, and I check it with my faith.",
         "When my holy book and my own reason disagree, my reason wins.", "I don't know what I mean when I say God."]
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for name, vp, dsf in [("phone", {"width": 390, "height": 844}, 2), ("desk", {"width": 1366, "height": 820}, 1)]:
            ctx = b.new_context(viewport=vp, device_scale_factor=dsf, has_touch=(name == "phone"), is_mobile=(name == "phone"))
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errs.append(name + " pageerror: " + str(e)))
            pg.on("console", lambda m: errs.append(name + " console: " + m.text) if m.type == "error" else None)
            pg.goto("http://localhost:8767/index.html"); pg.wait_for_timeout(700)
            pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(500)
            pg.screenshot(path=f"shots/{name}_1_first.png")
            tap(pg, "Yes."); pg.screenshot(path=f"shots/{name}_2_rel.png", full_page=True)
            tap(pg, "Christian."); tap(pg, "Catholic."); tap(pg, "100 out of 100.")
            print(name, "TW1:", here(pg)); pg.screenshot(path=f"shots/{name}_3_q.png")
            goto(pg, "H0", LINES[:3]); pg.screenshot(path=f"shots/{name}_4_hub.png", full_page=True)
            goto(pg, "AEND", LINES[:7]); pg.screenshot(path=f"shots/{name}_5_said.png", full_page=True)
            goto(pg, "W0", LINES[:9]); pg.locator(".chip", has_text="Love").click(); pg.screenshot(path=f"shots/{name}_6_chips.png", full_page=True)
            goto(pg, "Z1", LINES[:9]); tap(pg, "I wrote something."); pg.screenshot(path=f"shots/{name}_7_input.png")
            pg.locator("#b-object").click(); pg.wait_for_timeout(150); pg.screenshot(path=f"shots/{name}_8_object.png")
            pg.keyboard.press("Escape"); pg.locator("#tally").click(); pg.wait_for_timeout(150); pg.screenshot(path=f"shots/{name}_9_yousaid.png")
            pg.keyboard.press("Escape")
            goto(pg, "END", LINES); pg.screenshot(path=f"shots/{name}_10_end.png", full_page=True)
            goto(pg, "BE1", LINES[:4]); pg.screenshot(path=f"shots/{name}_11_long.png")
            pg.locator("#b-sources").click(); pg.wait_for_timeout(150); pg.screenshot(path=f"shots/{name}_12_sources.png"); pg.keyboard.press("Escape")
            pg.locator("#b-clear").click(); pg.wait_for_timeout(150); pg.screenshot(path=f"shots/{name}_13_clear.png")
            pg.locator("#sheet .door.hot").click(); pg.wait_for_timeout(200); print(name, "after clear:", here(pg)[:60], "| stored said:", pg.evaluate("JSON.parse(localStorage.getItem('lyf-' + META.stats.version)).said.length"))
            ctx.close()
        b.close()
finally:
    srv.terminate()
print("ERRORS:", errs)
