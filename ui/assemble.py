"""Joins the page parts into template.html. The data placeholders stay for build.py to fill."""
import os
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
def rd(n): return open(os.path.join(HERE, n), encoding='utf-8').read()
def main():
    s = rd('shell.html')
    s = s.replace('/*__CSS__*/', rd('page.css').strip())
    s = s.replace('/*__CORE__*/', rd('core.js').strip())
    s = s.replace('/*__MATCH__*/', rd('match.js').strip() + '\n' + rd('chat.js').strip())
    s = s.replace('/*__APP__*/', rd('app.js').strip())
    open(os.path.join(ROOT, 'template.html'), 'w', encoding='utf-8').write(s)
if __name__ == '__main__':
    main()
