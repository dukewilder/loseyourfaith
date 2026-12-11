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
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, has_touch=True, is_mobile=True)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.goto("http://localhost:8767/index.html"); pg.wait_for_timeout(700)
        for i,cur in enumerate(["WQ1","P6GB1","P6PC3","M5ZH1"]):
            goto(pg, cur, LINES[:8]); print(cur, here(pg)); pg.screenshot(path=f"shots/s6_{i}_{cur}.png")
        tap(pg, "Yes."); print("after", here(pg))
finally:
    srv.terminate(); print("ERRORS:", errs)
