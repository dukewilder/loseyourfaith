import subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(["python3", "-m", "http.server", "8769", "--directory", "site"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errs = []; reqs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type in ("error", "warning") else None)
        pg.on("request", lambda r: reqs.append(r.url))
        pg.goto("http://localhost:8769/index.html"); pg.wait_for_timeout(700)
        pg.locator("#screen .opt", has_text="Yes.").first.click(); pg.wait_for_timeout(100)
        pg.locator("#screen .opt", has_text="Christian.").first.click(); pg.wait_for_timeout(100); pg.locator("#screen .opt", has_text="Catholic.").first.click(); pg.wait_for_timeout(100)
        print("site page:", pg.locator("#q").inner_text(), "| font:", pg.evaluate("document.fonts.check(\"20px EBG\")"), "| stored:", pg.evaluate("Object.keys(localStorage).join(',')"))
        pg.goto("http://localhost:8769/nope.html"); pg.wait_for_timeout(200)
        pg.goto("http://localhost:8769/404.html"); pg.wait_for_timeout(300); pg.screenshot(path="shots/404.png")
        print("404:", pg.locator("h1").inner_text())
        b.close()
finally:
    srv.terminate()
print("requests:", sorted(set(u.replace("http://localhost:8769", "") for u in reqs)))
print("ERRORS:", errs)
