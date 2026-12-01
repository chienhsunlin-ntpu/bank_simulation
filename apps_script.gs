// Google Apps Script receiver for the bank simulation (payload version 2).
// Paste into Extensions > Apps Script, then Deploy > Manage deployments > Edit > New version.

const RESULT_COLS = ['received','student','name','bank','class','attempt','started','finished','lang','version',
  'seed','days','insurance','cb','stigma','news',
  'outcome','fail_day','days_run','profit','owners_gain','owners_stake','raised','roe','score','fines','forced_loss',
  'min_conf','max_out','breach_days','equity_end'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);                       // many students submit at once
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const d = JSON.parse(e.postData.contents);
    const s = d.summary || {}, p = d.params || {};

    // one row per student game
    const res = ss.getSheetByName('results') || ss.insertSheet('results');
    const row = {
      received: new Date(), student: d.student, name: d.name, bank: d.bank, 'class': d.cls, attempt: d.attempt,
      started: d.started, finished: d.finished, lang: d.lang, version: d.version,
      seed: p.seed, days: p.days, insurance: p.insurance, cb: p.cb, stigma: p.stigma, news: p.news,
      outcome: s.outcome, fail_day: s.failDay, days_run: s.daysRun, profit: s.profit, owners_gain: s.gain,
      owners_stake: s.own, raised: s.raised, roe: s.roe, score: s.score, fines: s.fines, forced_loss: s.forcedLoss,
      min_conf: s.minConf, max_out: s.maxOut, breach_days: s.breachDays, equity_end: s.equityEnd
    };
    appendByHeader(res, RESULT_COLS, [row]);

    // one row per student-day (long format, ready for Stata)
    const days = d.days || [];
    if (days.length) {
      const daily = ss.getSheetByName('daily') || ss.insertSheet('daily');
      const keys = ['student','class','attempt'];
      days.forEach(r => Object.keys(r).forEach(k => { if (keys.indexOf(k) < 0) keys.push(k); }));
      appendByHeader(daily, keys, days.map(r => Object.assign({ student: d.student, 'class': d.cls, attempt: d.attempt }, r)));
    }
    return ContentService.createTextOutput('ok');
  } catch (err) {
    console.error(err);
    return ContentService.createTextOutput('error: ' + err);
  } finally {
    lock.releaseLock();
  }
}

// Writes objects under matching header names; adds any new columns to the right,
// so a change in the page's fields never shifts data into the wrong column.
function appendByHeader(sheet, wanted, objs) {
  let header = sheet.getLastRow() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] : [];
  const missing = wanted.filter(k => header.indexOf(k) < 0);
  if (missing.length) {
    sheet.getRange(1, header.length + 1, 1, missing.length).setValues([missing]);
    header = header.concat(missing);
  }
  const rows = objs.map(o => header.map(k => (o[k] === undefined || o[k] === null) ? '' : o[k]));
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, header.length).setValues(rows);
}
