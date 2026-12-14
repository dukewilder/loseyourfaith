"""Lose Your Faith reader: a tiny web service in front of a local model (Ollama).
POST /read  {"q": str, "answers": [str], "objections": [str], "reply": str, "prev": {"q","a"}?}
         -> {"pick": int, "maybe": [int], "gist": str, "ms": int}
GET  /health -> {"ok": true, "model": str}
Nothing that is posted is written to disk or to the log."""
import json, os, time, threading, urllib.request
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
import prompt as P
import prompt4
API = int(os.environ.get("API", "3"))          # 5: the trained questioner, its own talks able to land on a main answer; 4: lyf v1/v2; 3: the plain reading prompt
ALWAYS = os.environ.get("ALWAYS", "1") == "1"  # with API 4, the page sends every reply that says something

OLLAMA = os.environ.get("OLLAMA_URL", "http://ollama:11434")
MODEL = os.environ.get("MODEL", "qwen2.5:7b-instruct")
TRIAL = os.environ.get("TRIAL_MODEL", "").strip()   # a candidate model, used only for requests that carry X-LYF-Trial: 1
ORIGINS = [o.strip() for o in os.environ.get("ALLOW_ORIGINS", "https://loseyourfaith.com,https://www.loseyourfaith.com").split(",") if o.strip()]
PER_MIN = int(os.environ.get("PER_IP_PER_MIN", "40"))
ALL_MIN = int(os.environ.get("ALL_PER_MIN", "400"))
MAX_WAIT = int(os.environ.get("MAX_QUEUE", "6"))
hits, lock, busy = {}, threading.Lock(), [0]

REMOTE = os.environ.get("REMOTE_PROMPT", "https://raw.githubusercontent.com/dukewilder/loseyourfaith/main/reader/prompt.json")
live = {"system": P.SYSTEM, "version": "built-in"}

def refresh():
    """Pick up prompt wording changes from the repo, so the prompt can improve without a rebuild. Text only: no code is fetched."""
    while True:
        try:
            with urllib.request.urlopen(REMOTE, timeout=20) as r:
                d = json.loads(r.read())
            if isinstance(d.get("system"), str) and 200 < len(d["system"]) < 30000:
                live["system"], live["version"] = d["system"], str(d.get("version", "remote"))
        except Exception:
            pass
        time.sleep(600)

def ask_turn(msg, model=None):
    model = model or MODEL
    body = {"model": model, "stream": False, "format": prompt4.SCHEMA, "keep_alive": "24h" if model == MODEL else "5m",
            "options": {"temperature": 0, "num_predict": 90, "num_ctx": 2048},
            "messages": [{"role": "system", "content": prompt4.SYSTEM}, {"role": "user", "content": msg}]}
    if "qwen3" in model or "lyf" in model: body["think"] = False
    req = urllib.request.Request(OLLAMA + "/api/chat", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=90 if model != MODEL else 40) as r:
        return json.loads(r.read())["message"]["content"]

def ask_model(msg, answers=(), objections=()):
    body = {"model": MODEL, "stream": False, "format": P.schema(answers, objections), "keep_alive": "24h",
            "options": {"temperature": 0, "num_predict": 160, "num_ctx": 4096},
            "messages": [{"role": "system", "content": live["system"]}, {"role": "user", "content": msg}]}
    if "qwen3" in MODEL or "deepseek-r1" in MODEL: body["think"] = False   # answer at once, no reasoning pass
    req = urllib.request.Request(OLLAMA + "/api/chat", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read())["message"]["content"]

def allowed(ip, limit):
    now = time.time()
    with lock:
        q = [t for t in hits.get(ip, []) if now - t < 60]
        if len(q) >= limit: hits[ip] = q; return False
        q.append(now); hits[ip] = q
        if len(hits) > 5000: hits.clear()
        return True

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass  # no request log: answers stay private
    def cors(self):
        o = self.headers.get("Origin", "")
        if o in ORIGINS: self.send_header("Access-Control-Allow-Origin", o); self.send_header("Vary", "Origin")
    def out(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code); self.cors()
        self.send_header("Content-Type", "application/json"); self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_OPTIONS(self):
        self.send_response(204); self.cors()
        self.send_header("Access-Control-Allow-Methods", "POST, GET"); self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "86400"); self.end_headers()
    def do_GET(self):
        if self.path.startswith("/health"): return self.out(200, {"ok": True, "model": MODEL, "trial": TRIAL or None, "prompt": "turn" if API >= 4 else live["version"], "api": API, "always": API >= 4 and ALWAYS})
        self.out(404, {"error": "not found"})
    def do_POST(self):
        if API >= 4:
            if self.path.startswith("/turn"): return self.turn()
            return self.out(404, {"error": "not found"})
        if not self.path.startswith("/read"): return self.out(404, {"error": "not found"})
        # Behind Tailscale Funnel every visitor arrives from the same address, so the visitor's own address
        # comes from the forwarding header when there is one; the shared bucket only guards against floods.
        fwd = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
        ip = self.headers.get("CF-Connecting-IP") or fwd
        if (ip and not allowed(ip, PER_MIN)) or not allowed("*all*", ALL_MIN): return self.out(429, {"error": "slow down"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if n > 12000: return self.out(413, {"error": "too big"})
            d = json.loads(self.rfile.read(n))
            def item(a, n):
                if isinstance(a, dict): return {"t": str(a.get("t", ""))[:n], "like": [str(x)[:60] for x in (a.get("like") or [])][:5]}
                return str(a)[:n]
            q, reply = str(d["q"])[:600], str(d["reply"])[:400]
            answers, objs = [item(a, 240) for a in d["answers"]][:24], [item(o, 200) for o in d.get("objections", [])][:6]
            prev = d.get("prev") if isinstance(d.get("prev"), dict) else None
            if not answers or not reply.strip(): return self.out(400, {"error": "bad request"})
        except Exception:
            return self.out(400, {"error": "bad request"})
        with lock:
            if busy[0] >= MAX_WAIT: return self.out(503, {"error": "busy"})
            busy[0] += 1
        t = time.time()
        try:
            res = P.parse(ask_model(P.user_message(q, answers, objs, reply, prev), answers, objs), answers, objs)
        except Exception:
            return self.out(502, {"error": "model unavailable"})
        finally:
            with lock: busy[0] -= 1
        res["ms"] = int((time.time() - t) * 1000)
        self.out(200, res)

    def turn(self):
        """API 4: {q, answers, objections, reply} or {own: {q, main, earlier}, reply} -> {go} | {ask, quote} | {fail}"""
        fwd = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
        ip = self.headers.get("CF-Connecting-IP") or fwd
        if (ip and not allowed(ip, PER_MIN)) or not allowed("*all*", ALL_MIN): return self.out(429, {"error": "slow down"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if n > 12000: return self.out(413, {"error": "too big"})
            d = json.loads(self.rfile.read(n)); reply = str(d["reply"])[:400]
            txt = lambda a, k: str(a.get("t", "") if isinstance(a, dict) else a)[:k]
            own = d.get("own") if isinstance(d.get("own"), dict) else None
            if own:
                mains = [txt(a, 240) for a in own.get("answers", [])][:24] if API >= 5 and isinstance(own.get("answers"), list) else []
                msg = prompt4.own_message(str(own["q"])[:300], str(own["main"])[:600], [str(x)[:200] for x in own.get("earlier", [])][:8], reply, mains); na = no = 0; nm = len(mains)
            else:
                answers, objs = [txt(a, 240) for a in d["answers"]][:24], [txt(o, 200) for o in d.get("objections", [])][:6]
                if not answers: return self.out(400, {"error": "bad request"})
                msg = prompt4.tree_message(str(d["q"])[:600], answers, objs, reply); na, no = len(answers), len(objs); nm = 0
            if not reply.strip(): return self.out(400, {"error": "bad request"})
        except Exception:
            return self.out(400, {"error": "bad request"})
        with lock:
            if busy[0] >= MAX_WAIT: return self.out(503, {"error": "busy"})
            busy[0] += 1
        t = time.time()
        trial = TRIAL if (TRIAL and self.headers.get("X-LYF-Trial") == "1") else None
        try: res = prompt4.check(ask_turn(msg, trial), reply, na, no, bool(own), nm)
        except Exception: return self.out(502, {"error": "model unavailable"})
        finally:
            with lock: busy[0] -= 1
        res["ms"] = int((time.time() - t) * 1000)
        self.out(200, res)

def warm():
    """Load the model and cache the fixed part of the prompt, so the first visitor does not wait for it."""
    for _ in range(60):
        try:
            if API >= 4: ask_turn(prompt4.tree_message("Do you believe in God?", ["Yes.", "No."], [], "ya")); return
            ask_model(P.user_message("Do you believe in God?", ["Yes.", "No."], [], "ya"), ["Yes.", "No."], []); return
        except Exception:
            time.sleep(10)

if __name__ == "__main__":
    threading.Thread(target=refresh, daemon=True).start()
    threading.Thread(target=warm, daemon=True).start()
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8080"))), H).serve_forever()
