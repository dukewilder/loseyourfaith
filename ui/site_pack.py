"""Head tags for the two builds, and the text files of the website folder."""
import json, os, re

NAME = "Lose Your Faith"
TITLE = "Lose Your Faith | A Socratic Challenge for Believers"
DESC = "A Socratic tool guaranteed to weaken a believer's faith. {n} questions and not one argument. Answer every one honestly and keep your faith intact."
IMG_ALT = "Lose Your Faith. Do you believe in God? Yes. I believe in something. I don't know. No."
INDEXNOW_KEY = "b7e4c1a95f2d4e8a9c3b6d0f1a2e5c78"
MARK = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#000"/>'
        '<path d="M17 13v38M27 13v38M37 13v38M47 13v38M7 45L57 19" stroke="#fff" stroke-width="4" fill="none"/></svg>')
CSP = ("default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; "
       "img-src 'self' data:; manifest-src 'self'; base-uri 'none'; form-action 'none'")


def head_artifact():
    uri = "data:image/svg+xml," + MARK.replace("#", "%23").replace('"', "'").replace("<", "%3C").replace(">", "%3E")
    return '<link rel="icon" href="' + uri + '">'


def esc(t):
    return t.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")


def head_site(url, n, ver, today):
    desc = DESC.format(n=n)
    base = url or ""
    img = base + "/og.png?v=" + ver if url else "og.png"
    page = base + "/" if url else ""
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebSite", "@id": page + "#website", "url": page, "name": NAME,
         "alternateName": ["loseyourfaith.com", "LoseYourFaith"], "description": desc, "inLanguage": "en"},
        {"@type": "WebApplication", "@id": page + "#app", "name": NAME, "url": page, "description": desc,
         "applicationCategory": "EducationalApplication", "applicationSubCategory": "Socratic dialogue",
         "operatingSystem": "Any", "browserRequirements": "Requires JavaScript",
         "isAccessibleForFree": True, "inLanguage": "en", "image": img, "dateModified": today,
         "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
         "about": [{"@type": "Thing", "name": "Faith"}, {"@type": "Thing", "name": "Religion"},
                   {"@type": "Thing", "name": "Socratic method"}],
         "isPartOf": {"@id": page + "#website"}}]}
    h = [
        '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">',
        '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">',
        '<meta name="referrer" content="strict-origin-when-cross-origin">',
        '<meta name="application-name" content="' + NAME + '">',
        '<meta name="apple-mobile-web-app-title" content="' + NAME + '">',
        '<meta name="mobile-web-app-capable" content="yes">',
        '<meta name="format-detection" content="telephone=no">',
        '<link rel="icon" href="/favicon.ico" sizes="32x32">',
        '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
        '<link rel="manifest" href="/site.webmanifest">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="' + NAME + '">',
        '<meta property="og:locale" content="en_US">',
        '<meta property="og:title" content="' + esc(TITLE) + '">',
        '<meta property="og:description" content="' + esc(desc) + '">',
        '<meta property="og:image" content="' + img + '">',
        '<meta property="og:image:secure_url" content="' + img + '">',
        '<meta property="og:image:type" content="image/png">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta property="og:image:alt" content="' + esc(IMG_ALT) + '">',
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="twitter:title" content="' + esc(TITLE) + '">',
        '<meta name="twitter:description" content="' + esc(desc) + '">',
        '<meta name="twitter:image" content="' + img + '">',
        '<meta name="twitter:image:alt" content="' + esc(IMG_ALT) + '">',
    ]
    if url:
        h += ['<link rel="canonical" href="' + page + '">', '<meta property="og:url" content="' + page + '">',
              '<link rel="alternate" type="text/plain" href="/llms.txt" title="About this site">']
    h.append('<script type="application/ld+json">' + json.dumps(ld, separators=(",", ":")).replace("</", "<\\/") + '</script>')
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
  robots.txt, sitemap.xml lets search engines in and lists the page
  llms.txt                a plain description for AI search tools
  b7e4...c78.txt          the key that lets the site ping Bing and others when it changes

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
    import hashlib, datetime
    n = "{:,}".format(len(json.load(open(os.path.join(root, "out", "tree.json")))))
    ver = hashlib.sha256(open(os.path.join(site, "og.png"), "rb").read()).hexdigest()[:8]
    today = datetime.date.today().isoformat()
    desc = DESC.format(n=n)
    html = html.replace("<title>Lose Your Faith</title>", "<title>" + esc(TITLE) + "</title>")
    html = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="' + esc(desc) + '">', html, count=1)
    html = html.replace("<!--__INTRO__-->", "<p class=\"lead\">" + esc(NAME) + " is a Socratic challenge for believers. " + n + " questions and not one argument. Turn on JavaScript and load the page again to take it.</p>")
    w("index.html", html.replace("<!--__HEAD__-->", head_site(url, n, ver, today)))
    w("404.html", page_404(fonts))
    w("favicon.svg", MARK + "\n")
    w("robots.txt", "User-agent: *\nAllow: /\n" + (("\nSitemap: " + url + "/sitemap.xml\n") if url else ""))
    w(INDEXNOW_KEY + ".txt", INDEXNOW_KEY)
    w("llms.txt", "# " + NAME + "\n\n> " + desc + "\n\n" + NAME + " is a free Socratic tool for believers of any religion. It asks questions and makes no arguments. The reader answers in their own words, and every path ends where the reader's own answers lead. It runs entirely in the browser and sends nothing anywhere.\n\n- Home: " + (url or "") + "/\n")
    w("site.webmanifest", json.dumps({
        "id": "/", "name": NAME, "short_name": NAME, "description": desc, "lang": "en", "dir": "ltr",
        "start_url": "/", "scope": "/", "display": "standalone", "orientation": "any", "categories": ["education", "books", "lifestyle"],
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
        w("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>' + url + '/</loc><lastmod>' + today + '</lastmod></url>\n</urlset>\n')
