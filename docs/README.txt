Lose Your Faith. Website folder.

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
