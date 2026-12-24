# Field reports

**A technician fills in the visit report on the phone, with or without network, and the office receives it by itself.**

[Version française](README.fr.md). A demonstration by [Fastifo](https://fastifo.com): the company Orvane, its customers and the visits are invented.

**[Try it now in your browser](https://fastifo-team.github.io/field-reports/demo.html?lang=en):** the phone and the office, side by side. Nothing to install, and nothing you type leaves your browser.

[![On the left, the phone without network, with one report waiting. On the right, the office and the reports it has received](docs/en.png)](https://fastifo-team.github.io/field-reports/demo.html?lang=en)

## What it changes

- **A basement without network no longer matters.** The application opens, works and keeps everything on the phone. The reports leave by themselves when the network is back.
- **Nothing is typed twice.** The work done, the parts used, the time spent, the photos and the customer's signature reach the office together.
- **Nothing is lost.** What is typed is kept at once: a call, a page closed by mistake or an empty battery does not mean starting again.
- **No application store.** It opens from a link, and can be added to the home screen of the phone.

## What to try

1. Open a visit on the phone. Tick, sign, finish: the report reaches the office.
2. Cut the network and finish another one: it stays on the phone.
3. Bring the network back: it leaves by itself.

## When things go wrong

| What happens | What the application does |
|---|---|
| No network for the whole day | The reports wait on the phone, and the first finished leaves first |
| The network drops in the middle of a photo | Half a photo is not kept: it leaves again |
| The answer of the office gets lost | The report is sent again, and kept once |
| The office refuses a report | It waits for a person, and lets the next ones pass |
| Two phones report the same visit | Both reports are kept |
| The photos are heavy | They are reduced to 1,600 pixels before they leave, enough to see a damaged hinge. The place where they were taken is erased |

## With its server

The online demonstration has no server: phone and office share one browser. The real path, with a server that checks and keeps the reports, runs on your machine. You need Python 3.10 or later, and nothing else. On Windows, write `python` instead of `python3`.

```bash
git clone https://github.com/fastifo-team/field-reports.git
cd field-reports
python3 server.py
```

Then open http://127.0.0.1:8000/demo.html.

## In your company

We would take the visits from your schedule, put the fields of your own form, and send the customer a copy.

Left out here: signing in, and one list of visits per technician. iPhones do not let a web application send while it is closed: there, the reports leave as soon as it is opened again. The whole journey, with the photo, the signature, the network that goes and the one that comes back, has been played in Chrome, Edge, Firefox and the engine of Safari. A trial on the phones your team really carries would be the first step of a project.

## Inside

Plain JavaScript in the phone, Python with its standard library only on the server.

| File | What it holds |
|---|---|
| [app/sw.js](app/sw.js) | What makes the application open without network |
| [app/static/queue.js](app/static/queue.js) | The reports that wait, and the order in which they leave |
| [app/static/app.js](app/static/app.js) | The visit: ticks, parts, photos, signature |
| [app/static/office.js](app/static/office.js) | The page of the office |
| [server.py](server.py) | Receives, checks and keeps the reports, in SQLite |
| [web.py](web.py) | The small base shared by our demonstrations |

`python3 -m unittest` runs the 21 tests of the server and of the files, `node --test tests/queue.test.js` the 11 tests of the queue.

## Contact

Do your teams still come back with paper? [Write to us](https://fastifo.com/contact).

© 2026 Fastifo. You may read and run this code to judge our work. For any other use, [ask us](LICENSE).
