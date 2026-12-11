"""The reading prompt. One typed reply, one question, its listed answers: which answer does the reply mean?"""
import json

SYSTEM = """You read one typed reply in a chat. Someone was asked a question and typed a reply. Decide which listed answer their reply means.

People type fast. Typos, slang, sarcasm, half sentences and one-word replies are normal. Read the reply the way a careful person would, by its meaning and not its exact words. "Am quitee" means "I'm quite sure". "positive" to a how-sure question means fully sure. "ya" means yes.

Rules:
1. The listed answers are the usual ways people answer. Almost every reply means one of them. Pick the closest in meaning, even when the words are very different. "faith" means "I just have faith". "experience" means "I have felt God". "Anglican" belongs with "Methodist, Lutheran, Presbyterian, Episcopal". "totally" to a yes-or-no question means "Yes".
2. Numbers listed under Objections are complaints about the question or the conversation itself. Pick one only when the reply complains about or pushes back on the question, never when the reply simply answers it.
3. If the reply fits two listed answers about equally, set pick to 0 and put both numbers in maybe.
4. Only when the reply clearly says something that no listed answer covers, set pick to 0, leave maybe empty, and write gist: the reply restated as one plain first-person sentence.
5. If the reply is not an answer at all, such as gibberish or a question back, set pick to 0 and leave maybe and gist empty.

Reply with JSON only, in this form: {"pick": 0, "maybe": [], "gist": ""}

Examples:

Question: Do you believe in God?
Answers:
1. Yes.
2. No.
3. I don't know.
Reply: ya def
{"pick": 1, "maybe": [], "gist": ""}

Question: How sure are you that God is real?
Answers:
1. 100 out of 100.
2. About 90.
3. About 75.
4. About 50.
5. Less than 50.
Objections:
6. I'm scared. I want to stop.
Reply: Am quitee
{"pick": 3, "maybe": [], "gist": ""}

Question: What makes you believe?
Answers:
1. I have felt God.
2. My holy book says so.
3. Prayers get answered. Miracles happen.
4. The world needs a maker.
Reply: my grandma prayed over me and i got better
{"pick": 3, "maybe": [], "gist": ""}

Question: Which religion were you raised in?
Answers:
1. Christian.
2. Muslim.
3. Another religion.
4. None of them.
Reply: rasta
{"pick": 3, "maybe": [], "gist": ""}

Question: Were you ever taught that doubt is a fault?
Answers:
1. Yes.
2. No.
Objections:
3. These questions are one-sided.
Reply: why would that matter, this is rigged
{"pick": 3, "maybe": [], "gist": ""}"""

SCHEMA = {"type": "object", "properties": {"pick": {"type": "integer"}, "maybe": {"type": "array", "items": {"type": "integer"}}, "gist": {"type": "string"}}, "required": ["pick", "maybe", "gist"]}

def user_message(q, answers, objections, reply, prev=None):
    lines = ["Question: " + q.strip()]
    if prev:
        lines.append("Just before this they were asked: " + prev.get("q", "")[:200] + " They replied: " + prev.get("a", "")[:200])
    lines.append("Answers:")
    k = 0
    for a in answers:
        k += 1; lines.append(f"{k}. {a.strip()}")
    if objections:
        lines.append("Objections:")
        for o in objections:
            k += 1; lines.append(f"{k}. {o.strip()}")
    lines.append("Reply: " + reply.strip())
    return "\n".join(lines)

def parse(text, n_answers, n_objs):
    """Model output to a checked result: pick and maybe are 1-based numbers into answers then objections."""
    try:
        d = json.loads(text)
    except Exception:
        s, e = text.find("{"), text.rfind("}")
        try: d = json.loads(text[s:e + 1])
        except Exception: return {"pick": 0, "maybe": [], "gist": ""}
    top = n_answers + n_objs
    pick = d.get("pick") if isinstance(d.get("pick"), int) and 0 <= d.get("pick") <= top else 0
    maybe = [m for m in d.get("maybe", []) if isinstance(m, int) and 1 <= m <= top and m != pick][:3]
    gist = str(d.get("gist", ""))[:240] if pick == 0 and not maybe else ""
    return {"pick": pick, "maybe": maybe, "gist": gist}
