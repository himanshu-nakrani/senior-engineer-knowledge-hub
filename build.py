"""Join the lessons in content/ into one page: _site/index.html.

    python3 build.py

Needs Python 3.9 or newer and nothing else. The build stops if a link leads
nowhere, two IDs clash, a lesson file is left out, or a Python sample has a
syntax error, so a broken page is never deployed.
"""

import ast
import hashlib
import html
import re
import shutil
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).parent
CONTENT, SITE, OUT = ROOT / "content", ROOT / "site", ROOT / "_site"
URL = "https://himanshu-nakrani.github.io/senior-engineer-knowledge-hub/"

# What a lesson's level means: (colour class, the routes that include it).
# Routes: s = SDE 2, n = Senior Software Engineer, a = Senior AI Engineer.
LEVELS = {
    "Core": ("core", "sna"),
    "Core to senior": ("core", "sna"),
    "Senior": ("senior", "na"),
    "AI": ("aie", "a"),
    "Plan": ("", "sna"),
    "Reference": (None, "sna"),  # not counted as a lesson
}
ROUTES = {"s": "SDE 2", "n": "Senior Software Engineer", "a": "Senior AI Engineer"}
AI_PARTS = range(12, 16)  # on the map, the AI line leaves the others here
LESSON = re.compile(r"<!-- lesson: ([a-z0-9-]+) -->")
LAB = re.compile(
    r'<h2 id="(try-[a-z-]+)">Try it: (.*?)</h2>\n<p>.*?</p>\n<div class="demo" data-lab="([a-z-]+)" data-card="(.*?)">'
)
SHORT_FORM = re.compile(r'<abbr title="([^"]+)">(.*?)</abbr>(s?)')
ROW_NAME = re.compile(r"(<tr[^>]*>)<td([^>]*)>(.+?)</td>")
GROUP = re.compile(r'<h2 class="gh">(.*?)</h2>')


def read(path):
    """Split a content file into its settings and its HTML."""
    head, _, body = path.read_text(encoding="utf-8").partition("\n---\n")
    settings = dict(line.split(": ", 1) for line in head.splitlines() if line.strip())
    return settings, body


class Text(HTMLParser):
    """Collects a lesson's words and its lines of code."""

    def __init__(self):
        super().__init__()
        self.words, self.code, self.in_pre = [], [], False

    def handle_starttag(self, tag, attrs):
        if tag == "pre":
            self.in_pre = True
            self.code.append("")

    def handle_endtag(self, tag):
        if tag == "pre":
            self.in_pre = False

    def handle_data(self, data):
        if self.in_pre:
            self.code[-1] += data
        else:
            self.words += data.split()


def minutes(body):
    """Reading time: 130 words a minute, and 14 lines of code."""
    text = Text()
    text.feed(body)
    lines = sum(block.count("\n") + 1 for block in text.code)
    return max(3, round(len(text.words) / 130 + lines / 14))


def accessible(body):
    """Small changes that help people who use a keyboard or a screen reader."""
    # a short form such as TTL becomes a button that shows what it stands for
    body = SHORT_FORM.sub(
        r'<button type="button" class="ab" aria-expanded="false">\2</button>\3<span class="ex" hidden> (\1)</span>',
        body,
    )
    # the first cell names its row, so a screen reader can say it with every other cell
    return ROW_NAME.sub(r'\1<th scope="row"\2>\3</th>', body)


def render_lesson(path, group):
    settings, body = read(path)
    level = settings["level"]
    colour, routes = LEVELS[level]
    lesson = {"id": path.stem, "level": level, "routes": routes, "body": body}
    lesson["counts"] = level != "Reference"
    title = html.escape(settings["title"], quote=False)
    about = html.escape(settings["about"], quote=False)
    attributes, meta = "", ""
    if "asked" in settings:
        attributes += f' data-asked="{html.escape(settings["asked"])}"'
    attributes += f' data-g="{group}"'
    if lesson["counts"]:
        time = minutes(body)
        attributes += f' data-min="{time}"'
        meta = f'<span class="{f"lv {colour}".strip()}">{level}</span><span>{time} min</span>'
        if "short" not in settings:
            sys.exit(f"{path.relative_to(ROOT)} needs a line that starts with 'short: '")
        summary = html.escape(settings["short"], quote=False)
        body = f'<p class="short"><b>In short</b> {summary}</p>\n{body}'
    lesson["html"] = (
        f'<article class="t{"" if lesson["counts"] else " ref"}"{attributes}'
        f' data-on="{routes}" id="{path.stem}">'
        f'<div class="row"><a class="tt" href="#{path.stem}">{title}</a>'
        f'<span class="ds">{about}</span><span class="mi">{meta}</span></div>'
        f'<div class="body">\n{accessible(body)}</div></article>'
    )
    return lesson


def render_part(folder):
    """A part is a folder. _part.html holds its introduction and the order of its lessons."""
    settings, frame = read(folder / "_part.html")
    number = int(folder.name[:2])
    lessons, group = [], ""
    for line in frame.splitlines():
        if heading := GROUP.fullmatch(line):
            group = heading[1]
        elif found := LESSON.fullmatch(line):
            lessons.append(render_lesson(folder / f"{found[1]}.html", group))
    left_out = {p.stem for p in folder.glob("*.html")} - {x["id"] for x in lessons} - {"_part"}
    if left_out:
        sys.exit(f"{folder.name}/_part.html doesn't list: {', '.join(sorted(left_out))}")
    by_id = {x["id"]: x["html"] for x in lessons}
    body = LESSON.sub(lambda m: by_id[m[1]], accessible(frame))
    count = {r: sum(x["counts"] and r in x["routes"] for x in lessons) for r in ROUTES}
    kind = "part ai" if number in AI_PARTS else "part"
    page = f'<section class="{kind}" id="p{number}">\n{body}</section>'
    return {"n": number, "menu": settings["menu"], "lessons": lessons, "count": count, "html": page}


def label(part):
    """What a screen reader says for a part."""
    if part["n"] in (1, 18):
        return f'Part {part["n"]}, {part["menu"]}'
    count = part["count"]
    return (
        f'Part {part["n"]}, {part["menu"]}: lessons for SDE 2, {count["s"]};'
        f' Senior, {count["n"]}; Senior AI, {count["a"]}'
    )


def route_map(parts, total):
    """The transit map on the home page."""
    main, branch = 176, 256  # the height of the two lines
    x = {n: 48 + 56 * (n - 2) for n in range(2, 12)}
    x.update({12: 692, 13: 784, 14: 876, 15: 968, 16: 1092, 17: 1148, 18: 1204})
    below = {
        12: ("Maths and", "machine", "learning"),
        13: ("Deep", "learning"),
        14: ("Building", "with LLMs"),
        15: ("Fine-tuning", "and serving"),
    }
    out = [
        '<svg viewBox="0 0 1300 330" role="group" aria-label="Route map">',
        f'<path class="r-s" d="M-20 {main - 9} H1204"/><path class="r-n" d="M-20 {main} H1204"/>'
        f'<path class="r-a" d="M-20 {main + 9} H574 Q584 {main + 9} 591 {main + 16}'
        f" L639 {branch - 7} Q646 {branch} 656 {branch} H1004 Q1014 {branch} 1021 {branch - 7}"
        f' L1069 {main + 16} Q1076 {main + 9} 1086 {main + 9} H1204"/>',
    ]
    # drawn around 0, 0. The script puts it on the line of the chosen route.
    out.append(
        '<g class="train" aria-hidden="true"><g><rect x="-27" y="-13" width="54" height="26" rx="9"/>'
        '<path d="M-20 -5h6v10h-6zM14 -5h6v10h-6z"/></g></g>'
    )
    for part in parts[1:]:
        n, name = part["n"], part["menu"]
        # part 8 has no lessons for SDE 2, so its stop is smaller and sits on two lines only
        y, radius = (branch, 16) if n in AI_PARTS else (main + 4.5, 14) if n == 8 else (main, 16)
        stop = (
            f'<a href="#p{n}" data-p="p{n}" aria-label="{label(part)}">'
            f'<circle cx="{x[n]}" cy="{y}" r="{radius}"/>'
            f'<text class="n" x="{x[n]}" y="{y + 5}">{n}</text>'
        )
        if n in AI_PARTS:
            lines = "".join(
                f'<tspan x="{x[n]}" dy="{18 if k else 0}">{words}</tspan>' for k, words in enumerate(below[n])
            )
            stop += f'<text x="{x[n]}" y="{branch + 40}" text-anchor="middle">{lines}</text>'
            stop += f'<text class="ct" x="{x[n]}" y="{branch - 26}"></text></a>'
        else:
            tilt = f'transform="translate({x[n] + 10} {main - 26}) rotate(-40)"'
            stop += (
                f'<rect x="-22" y="-20" width="{len(name) * 7.7 + 34:.0f}" height="30"'
                f' fill="transparent" {tilt}/><text {tilt}>{name}</text>'
            )
            if n != 18:
                stop += f'<text class="ct" x="{x[n]}" y="{main + 42}"></text>'
            stop += "</a>"
        out.append(stop)
    key = "".join(
        f'<path class="r-{r}" d="M0 {k * 25} H36"/>'
        f'<text x="50" y="{k * 25 + 5}">{name}, {total[r]} lessons</text>'
        for k, (r, name) in enumerate(ROUTES.items())
    )
    out.append(f'<g class="key" transform="translate(724 26)">{key}</g></svg>')
    return "\n".join(out)


def parts_table(parts):
    """The same map as a list, for phones."""
    rows = []
    for part in parts[1:]:
        n = part["n"]
        stops = "".join(
            f'<span class="l">{f"<u>{c}</u>" if c else end}</span>'
            for c in part["count"].values()
            for end in ['<u class="trm"></u>' if n == 18 else ""]
        )
        rows.append(
            f'<a href="#p{n}" data-p="p{n}" aria-label="{label(part)}">{stops}'
            f'<span class="pn">{n}</span><span class="nm">{part["menu"]}</span>'
            f'<span class="dn"></span></a>'
        )
    return "\n".join(rows)


def gallery(lessons):
    """A card on the home page for every demo. Its picture is drawn by ui.js."""
    return "\n".join(
        f'<li><a href="#{anchor}"><span class="thumb" data-thumb="{name}"></span>'
        f"<b>{title[0].upper() + title[1:]}</b><small>{card}</small></a></li>"
        for lesson in lessons
        for anchor, title, name, card in LAB.findall(lesson["body"])
    )


def contents(parts):
    return "\n".join(
        f'<li><a class="p" href="#p{p["n"]}" data-p="p{p["n"]}"><span>{p["n"]}</span>'
        f'<span>{p["menu"]}</span><span class="dn"></span></a></li>'
        for p in parts
    )


# Reading settings: the name saved in the browser, its label, and (value, words) for each choice.
# The first choice is the standard one and "auto" is never written to the page. The styles are in style.css.
SETTINGS = [
    ("theme", "Colours", [("auto", "Same as device"), ("light", "Light"), ("dark", "Dark")]),
    ("contrast", "Contrast", [("auto", "Standard"), ("high", "High")]),
    (
        "size",
        "Text size",
        [("auto", "Standard"), ("large", "Large"), ("larger", "Larger"), ("largest", "Largest")],
    ),
    ("space", "Spacing between lines", [("auto", "Standard"), ("wide", "Wide")]),
    ("font", "Letters", [("auto", "Standard"), ("clear", "Easier to tell apart")]),
]


def settings_form():
    return "\n".join(
        f'<fieldset class="chs"><legend>{label}</legend><div>'
        + "".join(
            f'<label><input type="radio" name="{name}" value="{value}"{" checked" if k == 0 else ""}>{words}</label>'
            for k, (value, words) in enumerate(choices)
        )
        + "</div></fieldset>"
        for name, label, choices in SETTINGS
    )


def check(page, lessons):
    """Return the mistakes that would show on the page."""
    problems = []
    ids = re.findall(r'\sid="([^"]+)"', page)
    problems += [f"the ID {i} is used twice" for i in sorted({i for i in ids if ids.count(i) > 1})]
    # links in the script are built while the page runs, so only the HTML is checked
    links = set(re.findall(r'href="#([^"]+)"', page[: page.rindex("<script>")]))
    problems += [f"a link leads to #{i}, which isn't there" for i in sorted(links - set(ids) - {"home"})]
    python = r'<pre data-lang="python"[^>]*><code>(.*?)</code></pre>'
    for lesson in lessons:
        for k, code in enumerate(re.findall(python, lesson["body"], flags=re.S), 1):
            try:
                ast.parse(html.unescape(code))
            except SyntaxError as error:
                problems.append(f'{lesson["id"]}: Python sample {k}, line {error.lineno}: {error.msg}')
        # the lesson's title is the first heading, so the text may only use the second level
        if levels := set(re.findall(r"<h([13-6])[ >]", lesson["body"])):
            problems.append(f'{lesson["id"]}: use <h2> for headings, not <h{min(levels)}>')
        for drawing in re.findall(r"<svg[^>]*>", lesson["body"]):
            if "aria-label" not in drawing and "aria-hidden" not in drawing:
                problems.append(f'{lesson["id"]}: a drawing has no aria-label that describes it')
    if page.count("data-lab=") != page.count("data-thumb="):
        problems.append("a demo has no card on the home page: check the lines around its heading")
    return problems


def main():
    parts = [render_part(folder) for folder in sorted(CONTENT.iterdir()) if folder.is_dir()]
    lessons = [lesson for part in parts for lesson in part["lessons"]]
    by_id = {lesson["id"]: lesson for lesson in lessons}
    total = {r: sum(part["count"][r] for part in parts) for r in ROUTES}
    counted = [lesson for lesson in lessons if lesson["counts"]]
    values = {
        "url": URL,
        "css": "".join((SITE / name).read_text(encoding="utf-8") for name in ("style.css", "ui.css")),
        "js": (SITE / "app.js").read_text(encoding="utf-8"),
        "map": route_map(parts, total),
        "parts_table": parts_table(parts),
        "contents": contents(parts),
        "lessons": "\n".join(part["html"] for part in parts),
        "gallery": gallery(lessons),
        "settings": settings_form(),
        "lab_count": sum(lesson["body"].count("data-lab=") for lesson in lessons),
        "ui_version": hashlib.sha256((SITE / "ui.js").read_bytes()).hexdigest()[:10],
        "sde2_count": total["s"],
        "senior_count": total["n"],
        "lesson_count": total["a"],
        "question_count": sum(x["body"].count("<details><summary>") for x in counted),
        "problem_count": by_id["practice-problems-by-pattern"]["body"].count("<li data-"),
        "mock_count": by_id["timed-mock-interviews"]["body"].count('class="mock"'),
        "company_count": by_id["company-interview-index"]["body"].count("<dt>"),
    }
    page = (SITE / "page.html").read_text(encoding="utf-8")
    page = re.sub(r"\{\{(\w+)\}\}", lambda m: str(values[m[1]]), page)
    if problems := check(page, lessons):
        sys.exit("The page wasn't built:\n- " + "\n- ".join(problems))
    shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir()
    (OUT / "index.html").write_text(page, encoding="utf-8")
    for name in ("favicon.svg", "preview.png", "ui.js", "licenses.txt"):
        shutil.copy(SITE / name, OUT)
    size = len(page.encode()) // 1024
    print(f"_site/index.html: {total['a']} lessons, {values['question_count']} questions, {size} KB")


if __name__ == "__main__":
    main()
