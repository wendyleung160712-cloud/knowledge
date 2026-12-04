#!/usr/bin/env python3
"""Turn cn-math-taxonomy JSON into per-subject files for the static app.

Reads a local checkout (default /tmp/tax) of
https://github.com/xiaoyang111222/cn-math-taxonomy
and writes compact JSON under study-hub/public/data/.

The output is still CC BY-NC 4.0 data. Figures, verify expressions and
standards text are omitted so Pages can lazy-load one subject at a time.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "data"
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/tax")
COMMIT = "94db63c936a540c15bda906c5502ed3bcc14649b"
RETRIEVED = "2026-12-04"

SUBJECTS = [
    ("math", "数学"),
    ("chinese", "语文"),
    ("english", "英语"),
    ("physics", "物理"),
    ("chemistry", "化学"),
    ("biology", "生物"),
    ("history", "历史"),
    ("geography", "地理"),
    ("morality", "道德与法治"),
    ("science", "科学"),
    ("politics", "思想政治"),
]

HUJIAO = {
    "math": ["hujiao-math.json", "hujiao-math-junior.json"],
    "english": ["hujiao-english.json", "hujiao-english-junior.json"],
    "chemistry": ["hujiao-chemistry-junior.json"],
}

DIFF = {"basic": "b", "standard": "s", "advanced": "a", "challenge": "c"}
QTYPE = {"choice": "C", "numeric": "N", "short": "S", "self": "F"}


def load(path: Path):
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def dump(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def provisional(entry: dict) -> bool:
    return str(entry.get("note") or "").startswith("provisional")


def hujiao_for(subject: str) -> dict:
    merged: dict[str, dict] = {}
    for name in HUJIAO.get(subject, []):
        path = SRC / "data" / "mappings" / name
        if not path.exists():
            continue
        doc = load(path)
        entries = doc.get("entries") or {}
        if not isinstance(entries, dict):
            continue
        for tid, entry in entries.items():
            if not isinstance(entry, dict):
                continue
            prev = merged.get(tid)
            if prev is None:
                merged[tid] = entry
                continue
            if provisional(prev) and not provisional(entry):
                merged[tid] = entry
    out = {}
    for tid, entry in merged.items():
        unit = str(entry.get("unit") or "")
        chapter = str(entry.get("chapter") or "")
        try:
            grade = int(entry.get("grade") or 0)
            term = int(entry.get("term") or 0)
        except (TypeError, ValueError):
            continue
        if not unit and not chapter:
            continue
        out[tid] = [grade, term, unit, chapter]
    return out


def main() -> None:
    topics = load(SRC / "data" / "topics.json")
    deps = load(SRC / "data" / "dependencies.json")
    by_subject: dict[str, list] = {sid: [] for sid, _ in SUBJECTS}
    id_subject: dict[str, str] = {}
    for topic in topics:
        sid = topic.get("subject") or "math"
        if sid not in by_subject:
            raise SystemExit(f"unknown subject {sid} on {topic.get('id')}")
        if topic.get("external"):
            continue
        tid = topic["id"]
        id_subject[tid] = sid
        by_subject[sid].append(topic)

    pre: dict[str, list] = {sid: [] for sid, _ in SUBJECTS}
    raw_deps = []
    for dep in deps:
        tid = dep["topicId"]
        pid = dep["prerequisiteId"]
        if tid not in id_subject or pid not in id_subject:
            continue
        strength = dep.get("strength")
        if strength not in ("hard", "soft"):
            raise SystemExit(f"bad strength on {tid}")
        raw_deps.append((tid, pid, "h" if strength == "hard" else "s"))
        pre.setdefault(tid, []).append(pid)

    # 思想政治有 10 条先修指向道德与法治。诊断只加载一个文件，
    # 所以把这些先修点及其更早的先修一并放进思想政治包。
    closure: dict[str, set] = {}
    for sid, _name in SUBJECTS:
        own = {topic["id"] for topic in by_subject[sid]}
        seen = set(own)
        stack = list(own)
        while stack:
            cur = stack.pop()
            for pid in pre.get(cur, []):
                if pid not in seen:
                    seen.add(pid)
                    stack.append(pid)
        closure[sid] = seen

    edges: dict[str, list] = {sid: [] for sid, _ in SUBJECTS}
    for tid, pid, strength in raw_deps:
        for sid, _name in SUBJECTS:
            if tid in closure[sid] and pid in closure[sid]:
                # 只挂在「终点属于本学科」或「为了走回外学科先修」的包上。
                # 外学科自己的边上会同时出现在它自己的包里，这是对的。
                own = {topic["id"] for topic in by_subject[sid]}
                if tid in own or tid not in own:
                    edges[sid].append([tid, pid, strength])

    questions_raw = {sid: load(SRC / "data" / "questions" / f"{sid}.json") for sid, _ in SUBJECTS}
    questions: dict[str, list] = {sid: [] for sid, _ in SUBJECTS}
    q_count = 0
    for sid, _name in SUBJECTS:
        wanted = closure[sid]
        raw = []
        for other, arr in questions_raw.items():
            for q in arr:
                if q.get("topicId") in wanted and id_subject.get(q.get("topicId")) == other:
                    raw.append(q)
        for q in raw:
            tid = q.get("topicId")
            diff = DIFF.get(q.get("difficulty"))
            qtype = QTYPE.get(q.get("type"))
            if not diff or not qtype:
                raise SystemExit(f"bad question {q.get('id')}")
            prompt = (q.get("prompt") or "").strip()
            answer = str(q.get("answer") or "").strip()
            if not prompt or not answer:
                continue
            choices = None
            if qtype == "C":
                choices = [[c.get("key"), c.get("text") or ""] for c in (q.get("choices") or [])]
                choices = [c for c in choices if c[0]]
            accept = q.get("accept") or None
            if accept:
                accept = [str(a) for a in accept if str(a).strip()]
                if not accept:
                    accept = None
            flags = ""
            if q.get("unordered"):
                flags += "u"
            if q.get("percent"):
                flags += "p"
            questions[sid].append(
                [
                    q["id"],
                    tid,
                    diff,
                    qtype,
                    prompt,
                    answer,
                    (q.get("explanation") or "").strip(),
                    choices,
                    accept,
                    flags,
                ]
            )

    q_count = sum(len(arr) for arr in questions_raw.values())

    notice = {
        "source": "https://github.com/xiaoyang111222/cn-math-taxonomy",
        "license": "CC BY-NC 4.0",
        "commit": COMMIT,
        "retrieved": RETRIEVED,
        "note": "衍生压缩文件，去掉配图、verify 和课标正文。许可与署名义务不变，非商业使用。",
    }

    catalog = []
    topic_total = 0
    edge_total = len(raw_deps)
    for sid, name in SUBJECTS:
        edition = hujiao_for(sid)
        # drop edition rows whose topic is not in this subject
        edition = {k: v for k, v in edition.items() if id_subject.get(k) == sid}
        topic_rows = []
        for topic in by_subject[sid]:
            topic_rows.append(
                [
                    topic["id"],
                    topic.get("name") or "",
                    int(topic.get("grade") or 0),
                    topic.get("semester") or "",
                    topic.get("chapter") or "",
                    topic.get("domain") or "",
                    topic.get("description") or "",
                    "；".join(topic.get("mastery_criteria") or []),
                ]
            )
        topic_rows.sort(key=lambda row: (row[2], row[3], row[4], row[0]))
        own_ids = {row[0] for row in topic_rows}
        borrowed_rows = []
        for tid in sorted(closure[sid] - own_ids):
            topic = next(t for t in topics if t["id"] == tid)
            borrowed_rows.append(
                [
                    topic["id"],
                    topic.get("name") or "",
                    int(topic.get("grade") or 0),
                    topic.get("semester") or "",
                    topic.get("chapter") or "",
                    topic.get("domain") or "",
                    topic.get("description") or "",
                    "；".join(topic.get("mastery_criteria") or []),
                    id_subject[tid],
                ]
            )
        dump(
            OUT / f"{sid}.topics.json",
            {
                **notice,
                "id": sid,
                "name": name,
                "hujiao": "draft" if edition else "",
                "topics": topic_rows,
                "borrowed": borrowed_rows,
                "edges": edges[sid],
                "edition": edition,
            },
        )
        dump(OUT / f"{sid}.questions.json", {**notice, "id": sid, "questions": questions[sid]})
        catalog.append(
            {
                "id": sid,
                "name": name,
                "topics": len(topic_rows),
                "edges": sum(1 for e in edges[sid] if e[0] in own_ids and id_subject.get(e[1]) == sid),
                "questions": sum(1 for q in questions[sid] if id_subject.get(q[1]) == sid),
                "borrowedTopics": len(borrowed_rows),
                "hujiao": bool(edition),
            }
        )
        topic_total += len(topic_rows)
        t_size = (OUT / f"{sid}.topics.json").stat().st_size
        q_size = (OUT / f"{sid}.questions.json").stat().st_size
        print(
            f"{sid:10} topics {len(topic_rows):4} borrowed {len(borrowed_rows):3} "
            f"edges {len(edges[sid]):4} q {len(questions[sid]):5}  {t_size/1024:.0f}KB + {q_size/1024:.0f}KB"
        )

    dump(
        OUT / "index.json",
        {
            **notice,
            "counts": {"topics": topic_total, "edges": edge_total, "questions": q_count},
            "subjects": catalog,
        },
    )
    license_src = SRC / "LICENSE"
    if license_src.exists():
        text = license_src.read_text(encoding="utf-8")
        (OUT / "LICENSE").write_text(text, encoding="utf-8")
    print("TOTAL", topic_total, edge_total, q_count)
    if topic_total != 4234 or edge_total != 6671 or q_count != 17104:
        print("WARNING counts differ from the 2026-12-03 dataset summary", file=sys.stderr)


if __name__ == "__main__":
    main()
