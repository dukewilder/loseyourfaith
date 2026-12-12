"""The reading prompt. One typed reply, one question, its listed answers: which answer does the reply mean?
The model copies the answer's text (forced to be one of the listed texts), which small models do far more
reliably than picking a number. The service maps the text back to numbers for the page."""
import json

SYSTEM = """You read one typed reply in a chat. Someone was asked a question and typed a reply. Decide which of the listed answers their reply means, and copy that answer exactly as it is listed, brackets included.

People type fast. Typos, slang, sarcasm, half sentences and one-word replies are normal. Read the reply by its meaning, the way a careful person would. "Am quitee" means "I'm quite sure". "ya" means yes. "atheist" to "which religion" means none. "the bible" to "what makes you believe" means the holy book. "maker of heaven and earth" in a creed is a plain yes, not the maker who stepped back. Laughter such as lol, lmao or haha, and words such as obviously, duh or of course, never turn an answer around: "obviously lol" to "Do you believe in God?" means yes. Read a reply as sarcasm only when its own words plainly say the opposite.

How to choose:
- Almost every reply means one of the listed answers. Choose the one closest in meaning, even when the words are different.
- Some answers show, in brackets after them, a few ways people word that answer. Use them to tell close answers apart, but copy only the answer in square brackets.
- The objections are complaints about the question or the conversation itself. Choose one only when the reply pushes back on the question instead of answering it.
- When one listed answer is a plain one like [Yes] and another starts the same way but adds more, choose the longer one only if the reply says that extra part too.
- When the reply says yes or no outright, as in "so no, I wasn't taught that", that decides between a yes answer and a no answer, whatever else the reply says around it.
- If two answers fit about equally, put the best one in answer and the other in also.
- If the reply clearly says something no listed answer covers, answer NONE and write gist: the reply as one plain first-person sentence.
- If the reply is not an answer at all, such as gibberish or a question back, answer UNSURE.

Reply with JSON only: {"answer": "[the answer, copied]", "also": "", "gist": ""}

Examples:

Question: Do you believe in God?
Answers:
[Yes]
[No]
[I don't know]
Reply: ya def
{"answer": "[Yes]", "also": "", "gist": ""}

Question: Do you believe in God?
Answers:
[Yes]
[No]
[I don't know]
Reply: obviously lol
{"answer": "[Yes]", "also": "", "gist": ""}

Question: How sure are you that God is real?
Answers:
[100 out of 100]
[About 90]
[About 75]
[About 50]
[Less than 50]
Objections:
[I'm scared. I want to stop]
Reply: Am quitee
{"answer": "[About 75]", "also": "", "gist": ""}

Question: What makes you believe?
Answers:
[I have felt God]
[My holy book says so]
[Prayers get answered. Miracles happen]
[The world needs a maker]
Reply: how else would all of this be here
{"answer": "[The world needs a maker]", "also": "", "gist": ""}

Question: Which religion were you raised in, or hold now?
Answers:
[Christian]
[Muslim]
[Another religion]
[None of them]
Reply: atheist lol
{"answer": "[None of them]", "also": "", "gist": ""}

Question: Can faith lead a person to believe something false?
Answers:
[Yes]
[No]
[Faith is trust, like trusting a friend]
Reply: not if its faith in the real god
{"answer": "[No]", "also": "", "gist": ""}

Question: What convinced you?
Answers:
[A feeling, or something that happened to me]
[The holy book]
[The arguments]
Reply: my grandma prayed over me when i was sick and i got better overnight
{"answer": "[A feeling, or something that happened to me]", "also": "", "gist": ""}

Question: Were you ever taught that doubt is a fault?
Answers:
[Yes]
[No]
Objections:
[These questions are one-sided]
Reply: why does that matter, this whole thing is rigged
{"answer": "[These questions are one-sided]", "also": "", "gist": ""}"""

def br(t): return "[" + t.strip() + "]"

def schema(answers, objections):
    """Plain JSON shape. The answer text is matched back to the list afterwards, so look-alike answers
    ("Yes." and "Yes. A maker...") can't run into each other the way a forced list of choices lets them."""
    return {"type": "object", "properties": {"answer": {"type": "string", "maxLength": 300}, "also": {"type": "string", "maxLength": 300},
            "gist": {"type": "string", "maxLength": 200}}, "required": ["answer", "also", "gist"]}

def label(a): return a["t"] if isinstance(a, dict) else str(a)

def show(a):
    """An answer line, with a few ways people word it when the page sends them."""
    like = [x.strip() for x in (a.get("like") or [])][:5] if isinstance(a, dict) else []
    return br(label(a)) + (" (people say: " + "; ".join(like) + ")" if like else "")

def user_message(q, answers, objections, reply, prev=None):
    lines = ["Question: " + q.strip()]
    if prev and prev.get("q"):
        lines.append("Just before this they were asked: " + prev.get("q", "")[:200] + " They replied: " + prev.get("a", "")[:200])
    lines.append("Answers:")
    lines += [show(a) for a in answers]
    if objections:
        lines.append("Objections:")
        lines += [show(o) for o in objections]
    lines.append("Reply: " + reply.strip())
    return "\n".join(lines)

import re
def _norm(t): return re.sub(r"[^a-z0-9 ]+", " ", str(t).lower().replace("[", " ").replace("]", " ")).split()

def match_text(t, texts):
    """Index (1-based) of the listed answer the model copied, or 0. Exact first, then near-exact."""
    t = str(t)
    if "[" in t and "]" in t[t.index("["):]:
        t = t[t.index("[") + 1:t.index("]", t.index("["))]   # the copied answer, without any hints the model copied after it
    w = _norm(t)
    if not w: return 0
    for i, x in enumerate(texts):
        if _norm(x) == w: return i + 1
    best, bi = 0.0, 0
    for i, x in enumerate(texts):
        xw = _norm(x); inter = len([v for v in w if v in xw])
        score = inter / max(len(set(w) | set(xw)), 1)
        if score > best: best, bi = score, i + 1
    return bi if best >= 0.6 else 0

def parse(text, answers, objections):
    """Model output to the page's numbers: pick and maybe count 1.. through answers, then objections."""
    texts = [label(a) for a in list(answers) + list(objections)]
    try:
        d = json.loads(text)
    except Exception:
        s, e = text.find("{"), text.rfind("}")
        try: d = json.loads(text[s:e + 1])
        except Exception: return {"pick": 0, "maybe": [], "gist": ""}
    ans = str(d.get("answer", "")).strip()
    a = match_text(ans, texts); b = match_text(d.get("also", ""), texts)
    if a and b and b != a and a <= len(answers) and b <= len(answers): return {"pick": a, "maybe": [], "gist": ""}
    if a: return {"pick": a, "maybe": [], "gist": ""}
    gist = str(d.get("gist", ""))[:240] if ans.strip("[] ").upper() == "NONE" else ""
    return {"pick": 0, "maybe": [], "gist": gist}
