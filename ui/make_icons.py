"""Draws the icons and the share picture into site/. Needs Chrome through playwright, and Pillow."""
import os, io
from playwright.sync_api import sync_playwright
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); SITE = os.path.join(ROOT, 'site')
FONTS = open(os.path.join(ROOT, 'site_src', 'fonts.css'), encoding='utf-8').read()
MARK = '<path d="M17 13v38M27 13v38M37 13v38M47 13v38M7 45L57 19" stroke="#fff" stroke-width="4" fill="none"/>'
def icon_html(size, scale):
    off = 32 * (1 - scale)
    return ('<html><body style="margin:0;background:#000"><svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 64 64">'
            '<rect width="64" height="64" fill="#000"/><g transform="translate(%s %s) scale(%s)">%s</g></svg></body></html>') % (size, size, off, off, scale, MARK)
OG = """<html><head><style>%s
*{box-sizing:border-box}
body{margin:0;width:1200px;height:630px;background:#000;color:#fff;font-family:'EBG',Georgia,serif;position:relative;overflow:hidden}
.t{position:absolute;left:70px;top:62px;margin:0;font-size:181px;line-height:.84;letter-spacing:.01em;text-transform:uppercase}
.t span{display:block}
.d{position:absolute;left:76px;top:548px;margin:0;font-style:italic;font-size:33px;line-height:1}
.r{position:absolute;left:728px;top:100px;width:402px}
.q{margin:0 0 30px;font-size:42px;line-height:1.08}
.o{border:2px solid rgba(255,255,255,.92);padding:17px 22px 15px;font-size:29px;line-height:1.1;margin:0 0 15px}
.o.on{background:#fff;color:#000}
</style></head><body>
<p class="t"><span>Lose</span><span>Your</span><span>Faith</span></p>
<p class="d">Can you answer honestly and keep your faith intact?</p>
<div class="r"><p class="q">Do you believe in God?</p><p class="o on">Yes.</p><p class="o">I believe in something.</p><p class="o">I don’t know.</p><p class="o">No.</p></div>
</body></html>""" % FONTS
def main():
    os.makedirs(SITE, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for name, size, scale in [("favicon-32.png", 32, 1), ("favicon-48.png", 48, 1), ("favicon-16.png", 16, 1), ("apple-touch-icon.png", 180, .86), ("icon-192.png", 192, .9), ("icon-512.png", 512, .9), ("icon-maskable-512.png", 512, .6)]:
            pg = b.new_page(viewport={"width": size, "height": size}); pg.set_content(icon_html(size, scale)); pg.wait_for_timeout(60)
            pg.screenshot(path=os.path.join(SITE, name)); pg.close()
        pg = b.new_page(viewport={"width": 1200, "height": 630}); pg.set_content(OG); pg.wait_for_timeout(400)
        pg.screenshot(path=os.path.join(SITE, "og.png")); pg.close(); b.close()
    ims = [Image.open(os.path.join(SITE, n)).convert("RGBA") for n in ("favicon-16.png", "favicon-32.png", "favicon-48.png")]
    ims[2].save(os.path.join(SITE, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)], append_images=ims[:2])
    for n in ("favicon-16.png", "favicon-48.png"): os.remove(os.path.join(SITE, n))
    og = Image.open(os.path.join(SITE, "og.png")).convert("RGB"); og.save(os.path.join(SITE, "og.png"), optimize=True)
    print(sorted(os.listdir(SITE)))
if __name__ == '__main__':
    main()
