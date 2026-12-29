# Senior Engineer Knowledge Hub

What senior software and AI engineers are expected to know, in one place.

**Read it here: https://himanshu-nakrani.github.io/senior-engineer-knowledge-hub/**

[![The home page: pick a route, then follow it on a transit map of 18 parts](site/preview.png)](https://himanshu-nakrani.github.io/senior-engineer-knowledge-hub/)

- **169 lessons in 18 parts**, from algorithms, databases and system design to machine learning, LLMs, agents and security
- **338 interview questions** with model answers, **160 practice problems** grouped by pattern, and **11 timed mock interviews**
- **Three routes:** SDE 2, Senior Software Engineer and Senior AI Engineer. Pick one and the hub shows only what you need
- Search, dark theme and progress tracking. Your progress stays in your own browser

The content was reviewed in December 2026. Prices, model limits and product names change quickly, so check those before you rely on them.

## Change a lesson

Each lesson is one file in [`content/`](content). Edit it and push to `main`. The site rebuilds and goes live by itself.

A lesson starts with a few settings, then a line with three dashes, then the text as HTML:

```html
title: Git and code review
about: Recover from mistakes, review well, and practise a review round
level: Core
---
<p>The lesson.</p>
```

`level` decides which routes show it:

| Level | SDE 2 | Senior | Senior AI |
| --- | :-: | :-: | :-: |
| `Core`, `Core to senior`, `Plan` | ✓ | ✓ | ✓ |
| `Senior` | | ✓ | ✓ |
| `AI` | | | ✓ |

## Add a lesson

1. Put a new file in the folder of its part, such as `content/07-databases/time-series-databases.html`. The file name becomes its address.
2. Add `<!-- lesson: time-series-databases -->` to that folder's `_part.html`, where the lesson should appear.

The counts, the map, the menus and the reading time update by themselves.

## Build it on your computer

```sh
python3 build.py                        # writes _site/
python3 -m http.server -d _site 8000    # then open http://localhost:8000
```

You need Python 3.9 or newer and nothing else. The build stops if a link leads nowhere, two IDs clash, a lesson isn't listed in its part, or a Python sample has a syntax error.

| Path | What it holds |
| --- | --- |
| `content/` | One folder per part, one file per lesson |
| `site/` | The page frame, styles, script, icon and preview picture |
| `build.py` | Joins everything into one page |
| `.github/workflows/pages.yml` | Builds and deploys on every push to `main` |
