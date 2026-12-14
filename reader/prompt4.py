"""Prompt and checks for the trained questioner (API 4). The user message must match the training format in train/gen.js exactly."""
import json, os, re
_here = os.path.dirname(__file__)
# API 5 (lyf v3) was trained with the system prompt that tells of the main question's answers in its own talks
SYSTEM = open(os.path.join(_here, "system5.txt" if int(os.environ.get("API", "3")) >= 5 and os.path.exists(os.path.join(_here, "system5.txt")) else "system4.txt")).read().strip()
SCHEMA = {"type": "object", "properties": {"go": {"type": "string"}, "ask": {"type": "string"}, "quote": {"type": "string"}}}
AGAIN = "Could you say that another way?"
GODNEG = re.compile(r"god (does not|doesn.t|isn.t) (exist|real)|there is no god|god is not real|god is fake", re.I)
BAN = re.compile(r"\b(windowless|the room|the window|render\w*|apparatus|dylan|allman|god (does not|doesn.t|isn.t) (exist|real)|there is no god|god is not real|god is fake|you are wrong|you're wrong|delusion\w*)\b", re.I)

def tree_message(q, answers, objections, reply):
    lines = ["QUESTION: " + q.strip(), "ANSWERS:"]
    lines += [f"{i + 1}. {a.strip()}" for i, a in enumerate(answers)]
    if objections:
        lines.append("OBJECTIONS:"); lines += [f"o{i + 1}. {o.strip()}" for i, o in enumerate(objections)]
    lines.append("READER: " + reply.strip())
    return "\n".join(lines)

def own_message(own_q, main_q, earlier, reply, main_answers=None):
    lines = ["QUESTION: " + own_q.strip(), "ANSWERS: none. This was your own question.", "MAIN QUESTION: " + main_q.strip()]
    if main_answers:  # API 5: the main question's answers, so a talk that comes to one of them goes on from there
        lines.append("MAIN ANSWERS:"); lines += [f"{i + 1}. {a.strip()}" for i, a in enumerate(main_answers)]
    lines += ["EARLIER: " + " | ".join(earlier[-4:]), "READER: " + reply.strip()]
    return "\n".join(lines)

def quote_of(r):
    c = re.split(r"[.?!;]| but | because ", r, flags=re.I)[0].strip()
    c = re.sub(r"^(well|honestly|i mean|so)\s+", "", c, flags=re.I)
    return " ".join(c.split()[:14]).rstrip(", ")

def check(text, reply, n_answers, n_objs, own, n_main=0):
    """Model output to a safe result, or {"fail": reason}. The page falls back to its own questions on a fail."""
    try: d = json.loads(text)
    except Exception:
        s, e = text.find("{"), text.rfind("}")
        try: d = json.loads(text[s:e + 1])
        except Exception: return {"fail": "json"}
    go = str(d.get("go", "")).strip()
    if go:
        if go == "back": return {"go": "back"}
        if own:
            m = re.fullmatch(r"(\d+)", go)
            if m and 1 <= int(go) <= n_main: return {"go": go}
            return {"fail": "go in own"}
        m = re.fullmatch(r"(o?)(\d+)", go)
        if not m: return {"fail": "go"}
        k = int(m.group(2))
        if m.group(1) and 1 <= k <= n_objs: return {"go": "o%d" % k}
        if not m.group(1) and 1 <= k <= n_answers: return {"go": str(k)}
        return {"fail": "range"}
    ask = re.sub(r"\s+", " ", str(d.get("ask", ""))).strip().replace("—", ", ")
    if not ask: return {"fail": "empty"}
    if ask == AGAIN: return {"ask": AGAIN}
    if not ask.endswith("?") or len(ask.split()) > 30 or len(ask) < 8: return {"fail": "shape"}
    if ask.count("?") > 1: return {"fail": "two questions"}
    # the reader's own words may be quoted back ("there is no God" from Psalm 14:1); the questioner never says them as its own,
    # and never names the author or the book, whoever brings them up
    for m in BAN.finditer(ask):
        w = m.group(0).lower()
        if not (GODNEG.fullmatch(w) and w in reply.lower()): return {"fail": "ban"}
    q = str(d.get("quote", "")).strip().strip('"').rstrip(".,!?")
    if not q or q.lower() not in reply.lower(): q = quote_of(reply)
    return {"ask": ask, "quote": q}
