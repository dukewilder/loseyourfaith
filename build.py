#!/usr/bin/env python3
"""Lose Your Faith: content -> tree.json + index.html, with route and style checks.
Usage: python3 build.py   (run from anywhere)
"""
import json, re, sys, hashlib, glob, os, collections
_pw = os.path.join(os.path.dirname(os.path.abspath(__file__)), "private", "banned.txt")
PRIVATE_WORDS = [l.rstrip("\n") for l in open(_pw, encoding="utf-8") if l.strip()] if os.path.exists(_pw) else []

ROOT = os.path.dirname(os.path.abspath(__file__))
CONTENT = os.path.join(ROOT, "content")
OUT = os.path.join(ROOT, "out")
FC = os.path.join(ROOT, "factcheck")
os.makedirs(OUT, exist_ok=True)

PSEUDO = {"HUB": "H0", "BACK": "H0", "CLEAR": "T0", "AGAIN": "H0", "SKIP": "H0"}  # BACK modeled as hub for graph checks
GATE = None  # set from the node flagged gate
START = "T0"
END = "END"
POST_GATE_SECTIONS = {"after"}

errors, warnings = [], []


def parse_meta(path):
    meta = {"mirrors": {}, "furn": [], "objections": []}
    cur, cat = None, ""
    for raw in open(path, encoding="utf-8"):
        line = raw.rstrip("\n")
        if not line.strip():
            continue
        m = re.match(r"^\[(\w+)(?: (\w+))?\]$", line)
        if m:
            cur = (m.group(1), m.group(2))
            if cur[0] == "mirror":
                meta["mirrors"][cur[1]] = []
            continue
        if cur is None:
            continue
        if cur[0] == "mirror":
            fam, t = [x.strip() for x in line.split("|", 1)]
            meta["mirrors"][cur[1]].append({"fam": fam, "t": t})
        elif cur[0] == "furn":
            k, t = [x.strip() for x in line.split("|", 1)]
            meta["furn"].append({"k": k, "t": t})
        elif cur[0] == "objections":
            if line.startswith("# "):
                cat = line[2:].strip()
                continue
            t, rest = [x.strip() for x in line.rsplit("=>", 1)]
            to, *ex = [x.strip() for x in rest.split(";;")]
            ob = {"t": t, "to": to, "cat": cat}
            for e in ex:
                if e.startswith("also="): ob["also"] = e[5:].strip()
            meta["objections"].append(ob)
    return meta


def parse_opt(line, where):
    is_else = line.startswith(">?")
    body = line[2:].strip() if is_else else line[1:].strip()
    segs = [s.strip() for s in body.split(";;")]
    head = segs[0]
    if "=>" not in head:
        errors.append(f"{where}: option without target: {line}")
        return None
    label, to = [x.strip() for x in head.rsplit("=>", 1)]
    opt = {"t": label, "to": to}
    if is_else:
        opt["e"] = 1
    for s in segs[1:]:
        if s.startswith("set "):
            k, v = s[4:].split("=", 1)
            opt.setdefault("set", {})[k.strip()] = v.strip()
        elif s.startswith("say="):
            opt["say"] = s[4:].strip()
        elif s.startswith("wall="):
            opt["wall"] = s[5:].strip()
        elif s.startswith("show="):
            opt["show"] = s[5:].strip()
        elif s.startswith("hide="):
            opt["hide"] = s[5:].strip()
        elif s.startswith("empty="):
            opt["empty"] = s[6:].strip()
        elif s.startswith("ret="):
            opt["ret"] = s[4:].strip()
        elif s.startswith("also="):
            opt["also"] = s[5:].strip()
        elif s.startswith("only="):
            opt["only"] = s[5:].strip()
        elif s == "again":
            opt["again"] = 1
        else:
            errors.append(f"{where}: unknown option meta '{s}'")
    return opt


def parse_nodes(path, nodes, order, ext):
    node = None
    extid = None
    para = []
    target = None

    def flush():
        nonlocal para
        if node is not None and para:
            node[target].append(" ".join(para))
        para = []

    for ln, raw in enumerate(open(path, encoding="utf-8"), 1):
        line = raw.rstrip("\n")
        if line.startswith("== "):
            flush()
            extid = None
            parts = [p.strip() for p in line[3:].split("|")]
            if len(parts) < 2:
                errors.append(f"{path}:{ln} bad header")
                continue
            nid = parts[0]
            if nid in nodes:
                errors.append(f"duplicate node id {nid}")
            node = {"id": nid, "sec": parts[1], "title": parts[2] if len(parts) > 2 else nid,
                    "text": [], "alt": [], "opts": [], "flags": [], "notes": [], "src": []}
            nodes[nid] = node
            order.append(nid)
            target = "text"
            continue
        if line.startswith("++ "):
            flush()
            node = None
            extid = line[3:].strip()
            ext.setdefault(extid, [])
            continue
        if extid is not None:
            if line.startswith(">"):
                o = parse_opt(line, f"ext {extid}")
                if o:
                    ext[extid].append(o)
            elif line.strip():
                errors.append(f"{path}:{ln} unexpected line in ++ block: {line[:40]}")
            continue
        if node is None:
            continue
        if not line.strip():
            flush()
            continue
        if line.startswith(">"):
            flush()
            o = parse_opt(line, node["id"])
            if o:
                node["opts"].append(o)
            continue
        if line.startswith("% "):
            flush(); node["notes"].append(line[2:].strip()); continue
        if line.startswith("$ "):
            flush()
            t, _, s = line[2:].rpartition("|")
            node["src"].append({"t": t.strip(), "s": s.strip()})
            continue
        if line.startswith("# "):
            flush(); node["flags"] += [f.strip() for f in line[2:].split(",")]; continue
        if line.startswith("@"):
            flush()
            kind, _, rest = line[1:].partition(" ")
            parts = [p.strip() for p in rest.split("|")]
            if kind == "input":
                node["input"] = {"key": parts[0], "ph": parts[1] if len(parts) > 1 else ""}
            elif kind == "chips":
                node["chips"] = {"key": parts[0], "items": parts[1:]}
            elif kind == "pick":
                node["pick"] = parts[0]
            elif kind == "seen":
                node["seen"] = parts[0]
            elif kind == "auto":
                node.setdefault("auto", []).append({"if": parts[0], "t": parts[1] if len(parts) > 1 else ""})
            elif kind == "demo":
                node["demo"] = parts[0]
            elif kind == "link":
                node["link"] = {"t": parts[0], "url": parts[1]}
            else:
                errors.append(f"{node['id']}: unknown directive @{kind}")
            continue
        if line.startswith("~ "):
            flush(); target = "alt"; para.append(line[2:].strip()); flush(); target = "text"; continue
        para.append(line.strip())
    flush()


def apply_ext(nodes, ext):
    for nid, opts in ext.items():
        if nid not in nodes:
            errors.append(f"++ block for missing node {nid}")
            continue
        n = nodes[nid]
        TAIL = ("Go on.", "I see it.")
        base = [o for o in n["opts"] if not o.get("e") and o["t"] not in TAIL]
        tail = [o for o in n["opts"] if o.get("e") or o["t"] in TAIL]
        tail.sort(key=lambda o: 1 if o.get("e") else 0)
        have = {o["t"] for o in n["opts"]}
        new = [o for o in opts if o["t"] not in have]
        n["opts"] = base + new + tail
        if not any(o.get("e") for o in n["opts"]):
            for o in n["opts"]:
                if o["t"] == "Go on.":
                    o["e"] = 1


def tgt(to):
    return PSEUDO.get(to, to)


def reach(nodes, starts, removed=()):
    seen, stack = set(), [s for s in starts if s not in removed]
    while stack:
        n = stack.pop()
        if n in seen or n in removed or n not in nodes:
            continue
        seen.add(n)
        for o in nodes[n]["opts"]:
            stack.append(tgt(o["to"]))
            if o.get("ret"):
                stack.append(tgt(o["ret"]))
        if nodes[n].get("pick"):
            stack.append(nodes[n]["pick"])
        if nodes[n].get("seen"):
            stack.append(tgt(nodes[n]["seen"]))
    return seen


def shortest(nodes, start, goal, extra=()):
    q = collections.deque([(start, 1)])
    seen = {start}
    while q:
        n, d = q.popleft()
        if n == goal:
            return d
        for t in [tgt(o["to"]) for o in nodes[n]["opts"]] + list(extra):
            if t in nodes and t not in seen:
                seen.add(t); q.append((t, d + 1))
    return None


def validate(nodes, meta):
    ids = set(nodes)
    roots = [START] + [o["to"] for o in meta["objections"]] + [x for x in ("LDONE", "ZC0") if x in nodes]
    seen_obj = set()
    for o in meta["objections"]:
        if o["to"] not in ids:
            errors.append(f"objection target missing: {o['to']} ({o['t']})")
        if o["t"] in seen_obj:
            errors.append(f"duplicate objection label: {o['t']}")
        seen_obj.add(o["t"])
    for n in nodes.values():
        if "terminal" not in n["flags"] and not n["opts"]:
            errors.append(f"{n['id']}: no options and not terminal")
        for au in n.get("auto", []):
            if not any(o["t"] == au["t"] for o in n["opts"]):
                errors.append(f"{n['id']}: @auto names no answer: {au['t']}")
        labels = set()
        for o in n["opts"]:
            if o["to"] not in ids and o["to"] not in PSEUDO:
                errors.append(f"{n['id']}: target missing: {o['to']}")
            # the same answer may appear twice when exactly one copy can show at a time (show=X on one, hide=X on the other)
            key = o["t"] + ("|show=" + o["show"] if o.get("show") else "") + ("|hide=" + o["hide"] if o.get("hide") else "")
            twins = [x for x in n["opts"] if x is not o and x["t"] == o["t"]]
            paired = len(twins) == 1 and ((o.get("show") and twins[0].get("hide") == o.get("show")) or (o.get("hide") and twins[0].get("show") == o.get("hide")))
            if o["t"] in labels and not paired:
                errors.append(f"{n['id']}: duplicate option label '{o['t']}'")
            labels.add(o["t"])
        if n.get("input"):
            for o in n["opts"]:
                if o["t"].rstrip(".").lower() in ("done", "i wrote something", "i wrote it"):
                    o["need"] = n["input"]["key"]
            if not any(not o.get("need") for o in n["opts"]):
                errors.append(f"{n['id']}: typed screen has no answer for a reader who types nothing")
        for o in n["opts"]:
            if o.get("empty") and o["empty"] not in ids:
                errors.append(f"{n['id']}: empty target missing: {o['empty']}")
        if len(n["opts"]) >= 3 and "closed" not in n["flags"] and not any(o.get("e") for o in n["opts"]):
            errors.append(f"{n['id']}: {len(n['opts'])} answers and no catch-all")
        if not n["text"]:
            errors.append(f"{n['id']}: empty text")
        term = "terminal" in n["flags"]
        single_ok = bool(n.get("input") or n.get("chips") or n.get("pick"))
        if not term and len(n["opts"]) < 2 and not single_ok:
            errors.append(f"{n['id']}: only one answer (no screen may be a lecture with one button)")
        for o in n["opts"]:
            if re.match(r"^(go on|continue|next|ok|okay|got it|i see)\.?$", o["t"].strip().lower()):
                errors.append(f"{n['id']}: filler answer '{o['t']}'")
        plain = [p for p in n["text"] if not p.startswith("[[")]
        if not term and "tell" not in n["flags"] and plain and not plain[-1].rstrip().rstrip('"').endswith("?"):
            errors.append(f"{n['id']}: screen does not end in a question")
    r = reach(nodes, roots)
    for nid in ids - r:
        errors.append(f"unreachable node: {nid}")
    rev = collections.defaultdict(set)
    for n in nodes.values():
        for o in n["opts"]:
            rev[tgt(o["to"])].add(n["id"])
            if o.get("ret"):
                rev[tgt(o["ret"])].add(n["id"])
                if tgt(o["ret"]) not in ids:
                    errors.append(f"{n['id']}: ret target missing: {o['ret']}")
        if n.get("pick"):
            rev[n["pick"]].add(n["id"])
            if n["pick"] not in ids:
                errors.append(f"{n['id']}: pick target missing: {n['pick']}")
    can, stack = set(), [END]
    while stack:
        x = stack.pop()
        if x in can:
            continue
        can.add(x)
        stack.extend(rev[x])
    for nid in ids - can:
        errors.append(f"cannot reach END from: {nid}")
    r2 = reach(nodes, roots, removed={GATE})
    leaked = [nid for nid in r2 if nodes[nid]["sec"] in POST_GATE_SECTIONS]
    if leaked:
        errors.append("gate bypass: post-gate screens reachable without the gate: " + ", ".join(sorted(leaked)))
    if END in r2:
        errors.append("gate bypass: END reachable without the gate")
    obj = [o["to"] for o in meta["objections"]]
    # clean exits: a way from a reason's first screen back to the hub (or on to the word question) with no admission recorded
    clean = []
    hub = nodes.get("H0")
    starts = []
    if hub:
        starts += [tgt(ho["to"]) for ho in hub["opts"] if ho.get("wall")]
    for n2 in nodes.values():
        if "hub2" in n2["flags"]:
            starts += [tgt(o["to"]) for o in n2["opts"]]
    if hub:
        for start in starts:
            seen, stack = set(), [start]
            sec0 = nodes[start]["sec"] if start in nodes else None
            while stack:
                x = stack.pop()
                if x in seen or x not in nodes:
                    continue
                seen.add(x)
                for o in nodes[x]["opts"]:
                    if o.get("say"):
                        continue
                    t2 = tgt(o["to"])
                    if o["to"] == "CLEAR":
                        continue
                    if o["to"] in ("HUB",) or t2 == "H0" or (t2 in nodes and nodes[t2]["sec"] in ("word", "after")):
                        clean.append(f"{x} --[{o['t'][:40]}]--> {o['to']}")
                    elif o["to"] not in ("BACK", "CLEAR"):
                        stack.append(t2)
    flat = [n["id"] for n in nodes.values() if len(n["opts"]) >= 2 and len({o["to"] for o in n["opts"]}) == 1
            and not any(o.get("say") or o.get("set") for o in n["opts"])]
    return {"shortest": shortest(nodes, START, END), "shortdrawer": shortest(nodes, START, END, obj), "clean": clean, "flat": flat}


BANNED = [
    "arithmetic", "delve", "tapestry", "realm", "pivotal", "crucial", "robust", "leverage", "utilize",
    "landscape", "testament to", "underscore", "showcas", "foster", "seamless", "journey", "navigate",
    "myriad", "plethora", "nuanced", "profound", "fundamentally", "essentially", "ultimately",
    "importantly", "notably", "moreover", "furthermore", "additionally", "indeed", "at its core",
    "in essence", "the truth is", "the reality is", "here's", " here is ", "let's", "worth noting",
    "is worth", "in short", "in summary", "simply put", "the point is", "the irony", "the lesson",
    "notice ", "consider ", "think about", "not just", "not only", "isn't about",
    "it's not ", "this is not ", "this isn't ", " entire", "in full", "honestly",
    "genuinely", "straightforward", "the math", "quietly", "deeply", "vibrant", "holistic",
    "unlock", "unleash", "embark", "beacon", "cornerstone", "meticulous", "garner", "harness",
    "that being said", "at the end of the day", "needless to say", "when it comes to", "serves as",
    "stands as", "business model", "operating system", "the machinery", "the architecture of",
    "the grammar of", "the economics of", "the calculus", "immune system", "maybe", "perhaps",
    "probably", "arguably", "somewhat", "sort of", "kind of like", "in a sense", "to some extent",
    "it seems", "seems to be", "i think", "more or less",
]


def lint(nodes, meta):
    out = []
    def chk(where, s):
        if "—" in s or "–" in s:
            out.append(f"DASH   {where}: {s[:90]}")
        if "…" in s:
            out.append(f"ELLIP  {where}: {s[:90]}")
        for m in re.finditer(r":", s):
            i = m.start()
            before = s[i - 1] if i > 0 else ""
            after = s[i + 1] if i + 1 < len(s) else ""
            if before.isdigit() and after.isdigit():
                continue
            if s.startswith("[[") and s.endswith("]]"):
                continue
            out.append(f"COLON  {where}: ...{s[max(0, i-40):i+30]}")
        low = " " + s.lower() + " "
        for b in BANNED:
            if b in low:
                out.append(f"WORD   {where}: '{b.strip()}' in: {s[:80]}")
        if re.search(r"\bnot (a|an|the|about|just|only|because)\b[^.]*\. (It|He|She|They|This|That) (is|was|are|were)\b", s):
            out.append(f"NEGFR  {where}: {s[:100]}")
        if re.search(r"\b(no|not|never) [^,.]{1,25}, (no|not|never) [^,.]{1,25}, (and |or )?(no|not|never) ", low):
            out.append(f"NEGSTK {where}: {s[:100]}")
    for n in nodes.values():
        body = n["text"] + n["alt"]
        for i, p in enumerate(body):
            chk(f"{n['id']} p{i+1}", p)
        for o in n["opts"]:
            chk(f"{n['id']} opt", o["t"])
            if o.get("say"):
                chk(f"{n['id']} say", o["say"])
                if len(o["say"].split()) > 34:
                    out.append(f"LONGSAY {n['id']}: {len(o['say'].split())} words: {o['say'][:70]}")
        wc = sum(len(p.split()) for p in n["text"] if not p.startswith("[["))
        if wc > 50:
            out.append(f"LONG   {n['id']}: {wc} words")
        for p in body + [o["t"] for o in n["opts"]]:
            low2 = p.lower()
            for w in PRIVATE_WORDS:
                if w in low2:
                    out.append(f"WORDLIST {n['id']}: '{w.strip()}' in: {p[:70]}")
            for s in re.split(r"(?<=[.?!])\s+", p):
                if len(s.split()) > 26:
                    out.append(f"SENT   {n['id']}: {len(s.split())} words: {s[:70]}")
            for w in re.findall(r"[A-Za-z]{14,}", p):
                out.append(f"BIGWORD {n['id']}: {w}")
    for name, rows in meta["mirrors"].items():
        for r in rows:
            chk(f"mirror {name}", r["t"])
    for r in meta["furn"]:
        chk("furn", r["t"])
    for r in meta["objections"]:
        chk("objection", r["t"])
    return out


def load_factcheck():
    fc, resolved = {}, {}
    rp = os.path.join(FC, "resolved.txt")
    if os.path.exists(rp):
        for l in open(rp):
            p = l.split()
            if p:
                resolved[p[0]] = p[1] if len(p) > 1 else "FIXED"
    for f in sorted(glob.glob(os.path.join(FC, "result*.json"))):
        try:
            rows = json.load(open(f, encoding="utf-8"))
        except Exception as e:
            warnings.append(f"bad factcheck file {f}: {e}")
            continue
        for r in rows:
            links = [l for l in r.get("links", []) if l.get("url")]
            for i in r.get("issues", []):
                if i.get("url"):
                    links.append({"claim": (i.get("claim") or "")[:80], "source": i.get("source", ""), "url": i["url"]})
            v = r.get("verdict", "")
            if v in ("FIX", "UNSURE"):
                v = resolved.get(r["id"], v)
            if v == "OK" and not links:
                v = "NOLINK"
            fc[r["id"]] = {"v": v, "links": links[:6]}
    return fc


def main():
    meta = parse_meta(os.path.join(CONTENT, "00_meta.txt"))
    nodes, order, ext = {}, [], {}
    for path in sorted(glob.glob(os.path.join(CONTENT, "[0-9][0-9]_*.txt"))):
        if path.endswith("00_meta.txt"):
            continue
        parse_nodes(path, nodes, order, ext)
    apply_ext(nodes, ext)
    global GATE
    gates = [n["id"] for n in nodes.values() if "gate" in n["flags"]]
    if len(gates) != 1:
        errors.append(f"need exactly one gate node, found {gates}")
    else:
        GATE = gates[0]
    for req in (START, END, "H0"):
        if req not in nodes:
            errors.append(f"required node missing: {req}")
    info = validate(nodes, meta) if not errors else {"shortest": None, "shortdrawer": None, "clean": [], "flat": []}
    lint_out = lint(nodes, meta)

    fc = load_factcheck()
    for nid, rec in fc.items():
        if nid in nodes:
            nodes[nid]["fc"] = rec
            if rec["v"] in ("OK", "FIXED"):
                for s in nodes[nid]["src"]:
                    if s["s"] == "memory":
                        s["s"] = "checked"
    meta["mirrorfc"] = {k: v for k, v in fc.items() if k.startswith("MIRROR_")}

    def syl(w):
        w = re.sub(r"[^a-z]", "", w.lower())
        if not w:
            return 0
        c = len(re.findall(r"[aeiouy]+", w))
        if w.endswith("e") and not w.endswith(("le", "ee")) and c > 1:
            c -= 1
        return max(1, c)
    alltext = " ".join(p for n in nodes.values() for p in n["text"] if not p.startswith("[["))
    sents = [s for s in re.split(r"(?<=[.?!])\s+", alltext) if s.strip()]
    wl = re.findall(r"[A-Za-z']+", alltext)
    grade = round(0.39 * (len(wl) / max(1, len(sents))) + 11.8 * (sum(syl(w) for w in wl) / max(1, len(wl))) - 15.59, 1)
    avgwords = round(sum(len(p.split()) for n in nodes.values() for p in n["text"] if not p.startswith("[[")) / max(1, len(nodes)))
    words = sum(len(p.split()) for n in nodes.values() for p in n["text"] + n["alt"])
    words += sum(len(o["t"].split()) for n in nodes.values() for o in n["opts"])
    nopts = sum(len(n["opts"]) for n in nodes.values())
    src = collections.Counter(s["s"] for n in nodes.values() for s in n["src"])
    secs = collections.Counter(n["sec"] for n in nodes.values())
    fcc = collections.Counter(n["fc"]["v"] for n in nodes.values() if "fc" in n)
    nlinks = sum(len(n["fc"]["links"]) for n in nodes.values() if "fc" in n)
    stats = {"nodes": len(nodes), "options": nopts, "words": words, "objections": len(meta["objections"]),
             "shortest": info["shortest"], "shortdrawer": info["shortdrawer"], "sources": dict(src),
             "sections": dict(secs), "fc": dict(fcc), "links": nlinks, "grade": grade, "avgwords": avgwords,
             "flat": len(info["flat"]), "tell": sum(1 for n in nodes.values() if "tell" in n["flags"]), "clean": len(info["clean"])}

    tree = [nodes[i] for i in order]
    body = "[\n" + ",\n".join(json.dumps(n, ensure_ascii=False, separators=(",", ":")) for n in tree) + "\n]\n"
    digest = hashlib.sha256(body.encode("utf-8")).hexdigest()[:10]
    stats["version"] = digest
    with open(os.path.join(OUT, "tree.json"), "w", encoding="utf-8") as f:
        f.write(body)

    notes_path = os.path.join(CONTENT, "notes.txt")
    meta["notes"] = open(notes_path, encoding="utf-8").read() if os.path.exists(notes_path) else ""
    sim_path = os.path.join(OUT, "sim.json")
    if os.path.exists(sim_path):
        try:
            stats["sim"] = json.load(open(sim_path))
        except Exception:
            pass
    meta["stats"] = stats
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False)

    ui_dir = os.path.join(ROOT, "ui")
    if os.path.exists(os.path.join(ui_dir, "assemble.py")):
        sys.path.insert(0, ui_dir)
        import assemble
        assemble.main()
    tpl_path = os.path.join(ROOT, "template.html")
    if os.path.exists(tpl_path):
        html = open(tpl_path, encoding="utf-8").read()
        fonts_path = os.path.join(ROOT, "site_src", "fonts.css")
        fonts = open(fonts_path, encoding="utf-8").read().strip() if os.path.exists(fonts_path) else ""
        html = html.replace("/*__FONTS__*/", fonts)
        page_meta = {k: v for k, v in meta.items() if k not in ("notes", "furn", "mirrorfc")}
        page_tree = "[\n" + ",\n".join(json.dumps({k: v for k, v in n.items() if k not in ("notes", "fc")}, ensure_ascii=False, separators=(",", ":")) for n in tree) + "\n]"
        html = html.replace("/*__META__*/null", json.dumps(page_meta, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))
        import site_pack
        pub = os.path.join(ROOT, "pub")
        os.makedirs(pub, exist_ok=True)
        with open(os.path.join(pub, "tree.json"), "w", encoding="utf-8") as f:
            f.write(page_tree + "\n")
        art = html.replace("<!--__HEAD__-->", site_pack.head_artifact() + '<meta name="lyf-emb" content="txt">')
        for d in (OUT, pub):
            with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
                f.write(art)
        site_pack.write_site(ROOT, html.replace("/*__TREE__*/null", page_tree.replace("</", "<\\/")), fonts)
        import shutil
        import base64
        for d in (os.path.join(ROOT, "site", "m"), os.path.join(pub, "m"), os.path.join(OUT, "m")):
            if os.path.isdir(d): shutil.rmtree(d)
            os.makedirs(d, exist_ok=True)
            for fn in ("vocab.txt", "NOTICE.txt"):
                shutil.copyfile(os.path.join(ROOT, "model", fn), os.path.join(d, fn))
            if d.startswith(pub):
                open(os.path.join(d, "emb.txt"), "w").write(base64.b64encode(open(os.path.join(ROOT, "model", "emb.bin"), "rb").read()).decode())
            else:
                shutil.copyfile(os.path.join(ROOT, "model", "emb.bin"), os.path.join(d, "emb.bin"))

    with open(os.path.join(OUT, "audit.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(errors + [""] + lint_out) + "\n")

    print(f"nodes={stats['nodes']} options={nopts} words={words} objections={stats['objections']} "
          f"shortest={stats['shortest']}/{stats['shortdrawer']} version={digest}")
    print("sections:", dict(secs))
    print("sources:", dict(src), "factcheck:", dict(fcc), "links:", nlinks)
    print(f"grade={grade} avg words per screen={avgwords} flat={len(info['flat'])} clean exits={len(info['clean'])}")
    for c in info["clean"][:40]:
        print("CLEAN", c)
    if info["flat"]:
        print("FLAT", " ".join(info["flat"]))
    print(f"ERRORS={len(errors)} LINT={len(lint_out)} WARN={len(warnings)}")
    for e in errors[:80]:
        print("ERR ", e)
    for w in warnings[:10]:
        print("WARN", w)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
