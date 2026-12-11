"""Head tags for the two builds, and the text files of the website folder."""
import json, os

NAME = "Lose Your Faith"
DARE = "Believers who answer these questions honestly come out the other side with their faith weakened. Can you finish with yours intact?"
DESC = "Believers who answer these questions honestly come out the other side with their faith weakened. Can you finish with yours intact?"
MARK = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#000"/>'
        '<path d="M17 13v38M27 13v38M37 13v38M47 13v38M7 45L57 19" stroke="#fff" stroke-width="4" fill="none"/></svg>')
CSP = ("default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; "
       "img-src 'self' data:; manifest-src 'self'; base-uri 'none'; form-action 'none'")


def head_artifact():
    uri = "data:image/svg+xml," + MARK.replace("#", "%23").replace('"', "'").replace("<", "%3C").replace(">", "%3E")
    return '<link rel="icon" href="' + uri + '">'


def head_site(url):
    img = (url + "/og.png") if url else "og.png"
    h = [
        '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">',
        '<meta name="referrer" content="no-referrer">',
        '<link rel="icon" href="favicon.ico" sizes="32x32">',
        '<link rel="icon" href="favicon.svg" type="image/svg+xml">',
        '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
        '<link rel="manifest" href="site.webmanifest">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="' + NAME + '">',
        '<meta property="og:title" content="' + NAME + '">',
        '<meta property="og:description" content="' + DARE + '">',
        '<meta property="og:image" content="' + img + '">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta property="og:image:alt" content="' + NAME + '. ' + DARE + '">',
        '<meta name="twitter:card" content="summary_large_image">',
    ]
    if url:
        h += ['<link rel="canonical" href="' + url + '/">', '<meta property="og:url" content="' + url + '/">']
    return "\n".join(h)


def page_404(fonts):
    return """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Not here. Lose Your Faith</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#000000">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
""" + fonts + """
*{box-sizing:border-box}
html,body{margin:0;background:#000;color:#fff}
body{font-family:'EBG',Georgia,serif;min-height:100vh;display:grid;align-content:center;padding:2rem 1.25rem}
main{max-width:35rem;margin:0 auto;width:100%}
.mark{margin:0 0 2.4rem;font-size:.76rem;letter-spacing:.26em;text-transform:uppercase}
h1{margin:0 0 1.8rem;font-weight:400;font-size:clamp(2.4rem,11vw,4.2rem);line-height:.95}
a{display:block;border:1.5px solid rgba(255,255,255,.92);color:#fff;text-decoration:none;text-align:center;padding:.84rem .4rem .76rem calc(.4rem + .24em);font-size:.78rem;letter-spacing:.24em;text-transform:uppercase}
a:hover,a:focus-visible{background:#fff;color:#000}
a:focus-visible{outline:2px solid #fff;outline-offset:3px}
</style>
</head>
<body>
<main>
<p class="mark">Lose Your Faith</p>
<h1>That page is not here.</h1>
<a href="/">Go to the first question</a>
</main>
</body>
</html>
"""


README = """Lose Your Faith. Website folder.

Everything the site needs is in this folder. The whole tool is the one file
index.html. It loads nothing from anywhere else and sends nothing anywhere.
Answers stay in the reader's own browser.

Files
  index.html              the tool
  404.html                shown for a wrong address
  favicon.ico / .svg      the tab icon
  apple-touch-icon.png    the icon when saved to a phone's home screen
  icon-192.png, icon-512.png, icon-maskable-512.png, site.webmanifest
  og.png                  the picture shown when the link is shared
  robots.txt              lets search engines in

Put it online with GitHub Pages (the same way as the book site)
  1. On github.com, press the + at the top right, then "New repository".
     Name it lose-your-faith. Keep it Public. Press "Create repository".
  2. On the next page press "uploading an existing file". Drag every file
     from this folder into the box. Press "Commit changes".
  3. Open Settings, then Pages. Under "Branch" pick main and / (root).
     Press Save. After a minute the site is live at the address shown there.

Use your own domain
  4. Buy the domain at GoDaddy.
  5. In GitHub, open Settings, then Pages. Type the domain into "Custom
     domain" and press Save.
  6. In GoDaddy, open the domain, then DNS. Add four A records, each with
     Name @ and one of these values:
       185.199.108.153
       185.199.109.153
       185.199.110.153
       185.199.111.153
     Add one CNAME record with Name www and Value YOUR-GITHUB-NAME.github.io
  7. Wait for the check in GitHub to pass. It can take up to a day. Then
     tick "Enforce HTTPS".
  8. Tell Claude the domain. The share picture and the page's own address
     get set to it, and you upload the new index.html over the old one.
"""


def write_site(root, html, fonts):
    cfg_path = os.path.join(root, "site.json")
    cfg = json.load(open(cfg_path)) if os.path.exists(cfg_path) else {}
    url = (cfg.get("url") or "").rstrip("/")
    site = os.path.join(root, "site")
    os.makedirs(site, exist_ok=True)

    def w(name, text):
        with open(os.path.join(site, name), "w", encoding="utf-8") as f:
            f.write(text)
    w("index.html", html.replace("<!--__HEAD__-->", head_site(url)))
    w("404.html", page_404(fonts))
    w("favicon.svg", MARK + "\n")
    w("robots.txt", "User-agent: *\nAllow: /\n" + (("\nSitemap: " + url + "/sitemap.xml\n") if url else ""))
    w("site.webmanifest", json.dumps({
        "name": NAME, "short_name": NAME, "description": DESC, "start_url": ".", "display": "standalone",
        "background_color": "#000000", "theme_color": "#000000",
        "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
                  {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
                  {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, indent=2) + "\n")
    w("README.txt", README)
    for stale in ("CNAME", "sitemap.xml"):
        p = os.path.join(site, stale)
        if os.path.exists(p):
            os.remove(p)
    if url:
        host = url.split("//", 1)[-1]
        w("CNAME", host + "\n")
        w("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>' + url + '/</loc></url>\n</urlset>\n')
