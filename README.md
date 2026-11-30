# Bank Manager — classroom simulation

A single-page game (`index.html`). Students name their bank and manage it for N days. Each day they adjust the balance sheet, preview the result, and submit. Every lever, regulation and event has a **?** button that opens a short explainer on the underlying concept (bank management and bank regulation, following Mishkin). Events arrive every few days, and depositor confidence can turn into a run. There is no server and no build step.

## 1. Put it on GitHub Pages

1. Create a new public repository, e.g. `bank-game`.
2. Upload `index.html` (and this README) to the repository root.
3. Go to **Settings → Pages → Build and deployment**, set *Source* to "Deploy from a branch", choose `main` / `(root)`, and click Save.
4. After a minute the game is live at `https://<your-username>.github.io/bank-game/`.

## 2. URL parameters (treatments)

Add these to the link you give students, e.g.
`https://<you>.github.io/bank-game/?class=MB2026A&insurance=none&news=fast`

| Parameter | Values | Default | What it changes |
|---|---|---|---|
| `class` | any text | empty | Silently tags each submission (e.g. section or treatment); students don't see it |
| `days` | 15–120 | 60 | Length of the game; event timing scales with it |
| `seed` | integer or `random` | 20261105 | Same seed = same events and same random draws for everyone |
| `insurance` | `standard`, `full`, `none` | `standard` | Share of deposits that are insured (500/300, 800/0, 0/800) |
| `cb` | `on`, `off` | `on` | Central bank lending (lender of last resort) available |
| `stigma` | `on`, `off` | `on` | Whether borrowing from the central bank hurts confidence |
| `news` | `slow`, `normal`, `fast` | `normal` | How strongly rumors and others' withdrawals spread |
| `submit` | Apps Script URL | none | Turns on the **Submit results** button (see below) |
| `lang` | `en`, `zh` | `en` | Starting language (English or Traditional Chinese, Taiwan usage). Students can switch at any time with the EN / 中文 toggle, and their choice is remembered. Submitted data always records event choices in English, plus a `lang` field |

Calibration check (scripted players, default settings unless noted):
- **Careful play wins.** A player that previews each day's plan and keeps every rule with a margin survives with about +$8M (annualized ROE about 7%), no fines and no run. This held on two seeds, and also with no insurance, fast news and no central bank (+$7.6M): good liquidity management prevents a run even in the harshest economy.
- **Careless play is punished, and harder in the harsh economy.** A player that does nothing, or one that funds loans by selling bonds and lets liquidity slide, loses money from fines and fire sales, and the do-nothing player is closed for depending on the central bank (day 37). An aggressive player (maximum loans, maximum wholesale funding, deposit rate below market) is closed for low capital around day 25. With no insurance, fast news and no central bank, every one of these careless players fails by about day 32.
- **Rate hikes hurt bond holders.** The two scheduled rate hikes cut equity by several million through bond prices, so a bank holding many bonds earns noticeably less.

### How a bank fails

The game ends early in one of four ways. The code in brackets is the `outcome` value in the submitted data; a bank that lasts all N days is `survived`.

- **Illiquid** (`illiquid`): withdrawals exceed cash even after emergency bond sales, central bank lending and loan fire sales.
- **Insolvent** (`insolvent`): losses push equity to zero or below.
- **Closed for low capital** (`closed`): the capital ratio is below the minimum 5 days in a row, or below 5% on any day (prompt corrective action).
- **Closed for depending on the central bank** (`lolr`): when cash runs out, the central bank lends automatically, but if the bank needs these emergency loans 5 days in a row, the regulator closes it. The lender of last resort is meant to carry a bank through a temporary run, not to keep it alive indefinitely. A red countdown appears in the Regulation panel once the streak starts. Borrowing the student chooses with the central bank lever does not count toward the 5 days. This rule only applies when `cb=on`.

## 3. Optional: collect results in a Google Sheet

1. Create a Google Sheet. Open **Extensions → Apps Script**, delete the sample code, and paste:

```javascript
function doPost(e) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const d = JSON.parse(e.postData.contents);

  // one row per student game
  let res = ss.getSheetByName('results') || ss.insertSheet('results');
  if (res.getLastRow() === 0) res.appendRow(['received','student','name','bank','class','attempt','seed','days','insurance','cb','stigma','news',
    'outcome','fail_day','profit','owners_gain','owners_stake','raised','roe','score','fines','forced_loss','min_conf','breach_days','q1','q2','q3']);
  const s = d.summary, p = d.params;
  res.appendRow([new Date(), d.student, d.name, d.bank, d.cls, d.attempt, p.seed, p.days, p.insurance, p.cb, p.stigma, p.news,
    s.outcome, s.failDay, s.profit, s.gain, s.own, s.raised, s.roe, s.score, s.fines, s.forcedLoss, s.minConf, s.breachDays,
    d.reflection.q1, d.reflection.q2, d.reflection.q3]);

  // one row per student-day (long format, ready for Stata)
  let daily = ss.getSheetByName('daily') || ss.insertSheet('daily');
  if (d.days.length) {
    const keys = Object.keys(d.days[0]);
    if (daily.getLastRow() === 0) daily.appendRow(['student','class','attempt'].concat(keys));
    const rows = d.days.map(r => [d.student, d.cls, d.attempt].concat(keys.map(k => r[k])));
    daily.getRange(daily.getLastRow()+1, 1, rows.length, rows[0].length).setValues(rows);
  }
  return ContentService.createTextOutput('ok');
}
```

2. Click **Deploy → New deployment**, choose type **Web app**, set *Execute as* to **Me** and *Who has access* to **Anyone**, then Deploy and authorize.
3. Copy the web-app URL (`https://script.google.com/macros/s/.../exec`) and add it to the student link:
   `...?class=MB2026A&submit=https://script.google.com/macros/s/XXXX/exec`

Notes:
- Because GitHub Pages is a different site, the browser cannot confirm receipt. Students also get a **Download my data** button (JSON) as a backup.
- The `daily` sheet has columns prefixed `a_` (the student's decisions), `r_` (what happened that day) and `s_` (end-of-day state: cash, loans, deposits, confidence, ratios). Export it as CSV and `import delimited` in Stata.
- Games are auto-saved in the student's browser, so closing the tab and coming back resumes the game.

## 4. Tuning

All economic parameters are in the `CFG` object (including the loan-sale signal `saleVisible`/`salePerPt`/`saleMaxHit` and share pricing `costEquity`/`roeWindow`/`pbMin`/`pbMax`/`eqDelay`) near the top of the script (initial balance sheet, regulatory minimums, fines, closure rules `closeCap`/`maxCapBreachDays`/`maxEmergDays`, fire-sale discounts, panic sensitivity). The scheduled events are in `EVENT_PLAN` (day out of 60, event type), and the text and choices for each event are in `EVENTS`. The concept explainers are in `CONCEPTS`; edit them to match your slides.
