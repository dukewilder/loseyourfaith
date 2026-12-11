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
html,body{margin:0;width:1200px;height:630px;background:#000;color:#fff;font-family:'EBG',Georgia,serif;overflow:hidden}
#w{position:absolute;left:0;top:0;display:flex;align-items:center;gap:46px;transform-origin:0 0}
.t{margin:0;font-size:200px;line-height:.84;letter-spacing:.01em;text-transform:uppercase;white-space:nowrap}
.t span{display:block}
.r{width:max-content;display:flex;flex-direction:column;align-items:flex-start}
.q{margin:0 0 26px;font-size:52px;line-height:1.08;white-space:nowrap;color:rgba(255,255,255,.55)}
.a{align-self:flex-end;background:rgba(255,255,255,.13);border-radius:34px 34px 10px 34px;padding:18px 30px 20px;font-size:38px;line-height:1.1;margin:4px 0 8px;white-space:nowrap}
.q2{margin:22px 0 22px;font-size:40px;line-height:1.12;max-width:560px}
.in{align-self:stretch;position:relative;border:2px solid rgba(255,255,255,.9);border-radius:40px;padding:20px 30px 22px;font-size:34px;font-style:italic;line-height:1.1;color:rgba(255,255,255,.55);white-space:nowrap;min-width:560px}
</style></head><body>
<div id="w"><p class="t"><span>Lose</span><span>Your</span><span>Faith</span></p>
<div class="r"><p class="q">Do you believe in God?</p><p class="a">With all my heart.</p><p class="q2">Which religion were you raised in, or hold now?</p><p class="in">Type your answer</p></div></div>
<script>
const w=document.getElementById("w"),L=44,R=44,T=34,B=92;
const r=w.getBoundingClientRect(),k=Math.min((1200-L-R)/r.width,(630-T-B)/r.height);
w.style.transform='translate('+(L+((1200-L-R)-r.width*k)/2)+'px,'+(T+((630-T-B)-r.height*k)/2)+'px) scale('+k+')';
</script>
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
