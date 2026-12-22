/** The wedding invitation's guest book, in your own Google Sheet.
 *  Paste this into Extensions > Apps Script, run "setup" once, then deploy it. Steps: docs/RSVP-SETUP.md
 *
 *  RSVP    one row for each reply; untick "Show" to take its note off the page
 *  Totals  how many people are coming */
var EMAIL_ME = true;   // an email to you for each reply

function setup() {
  var book = SpreadsheetApp.getActive();
  tab_(book, 'RSVP', ['When', 'Name', 'Coming', 'Guests with them', 'Note', 'Show', 'Hearts']);
  var t = tab_(book, 'Totals', ['', 'Number']);
  t.getRange(2, 1, 3, 2).setValues([
    ['People coming', '=COUNTIF(RSVP!C2:C,"yes")+SUMIF(RSVP!C2:C,"yes",RSVP!D2:D)'],
    ['Replies: yes', '=COUNTIF(RSVP!C2:C,"yes")'],
    ['Replies: no', '=COUNTIF(RSVP!C2:C,"no")']]);
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('KEY')) props.setProperty('KEY', Utilities.getUuid().replace(/-/g, ''));
  Logger.log('Your SHEET_KEY is: ' + props.getProperty('KEY'));
}

function tab_(book, name, head) {
  var s = book.getSheetByName(name) || book.insertSheet(name);
  s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  s.setFrozenRows(1);
  return s;
}

function doPost(e) {
  var out;
  try {
    var q = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || q.key !== key) out = { ok: false, error: 'wrong key' };
    else if (q.action === 'notes') out = { ok: true, notes: notes_() };
    else if (q.action === 'rsvp') { add_(q.row); out = { ok: true, hearts: 0 }; }
    else if (q.action === 'heart') out = { ok: true, hearts: heart_(q.id, q.by) };
    else out = { ok: false, error: 'unknown action' };
  } catch (err) {
    out = { ok: false, error: String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function add_(r) {
  var lock = LockService.getScriptLock();
  lock.waitLock(12000);                       // two guests at the same moment do not write over each other
  try {
    var s = SpreadsheetApp.getActive().getSheetByName('RSVP');
    var row = s.getLastRow() + 1;
    var when = new Date(r.created_at);
    // plain text, so that nothing a guest types can act as a formula
    var text = function (col, v) { s.getRange(row, col).setNumberFormat('@').setValue(/^[=+\-@]/.test(v) ? "'" + v : v); };
    s.getRange(row, 1).setValue(when).setNumberFormat('d mmm yyyy, h:mm am/pm');
    text(2, r.name);
    s.getRange(row, 3).setValue(r.attending ? 'yes' : 'no');
    s.getRange(row, 4).setValue(r.attending ? r.guests : 0);
    text(5, r.message);
    if (r.message) s.getRange(row, 6).insertCheckboxes().setValue(true);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  if (!EMAIL_ME) return;
  try {
    var subject = 'RSVP: ' + r.name + (r.attending ? ' is coming' : ' cannot come');
    var body = r.attending ? 'Guests with them: ' + r.guests + '\n\n' + r.message : r.message;
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), subject, body || '(no note)');
  } catch (err) {
    console.error(err);                       // the day's email allowance is used up: the row is saved all the same
  }
}

/** a heart given to a note (by 1) or taken back (by -1); the note is found by the moment it was sent */
function heart_(id, by) {
  var lock = LockService.getScriptLock();
  lock.waitLock(12000);
  try {
    var s = SpreadsheetApp.getActive().getSheetByName('RSVP');
    var n = s.getLastRow() - 1, at = new Date(id).getTime();
    var whens = n > 0 ? s.getRange(2, 1, n, 1).getValues() : [];
    for (var i = 0; i < n; i++) {
      if (Math.abs(new Date(whens[i][0]).getTime() - at) > 5) continue;
      var cell = s.getRange(i + 2, 7);
      var hearts = Math.max(0, (Number(cell.getValues()[0][0]) || 0) + (by < 0 ? -1 : 1));
      cell.setValue(hearts);
      SpreadsheetApp.flush();
      return hearts;
    }
    throw new Error('no such note');
  } finally {
    lock.releaseLock();
  }
}

function notes_() {
  var s = SpreadsheetApp.getActive().getSheetByName('RSVP');
  if (s.getLastRow() < 2) return [];
  return s.getRange(2, 1, s.getLastRow() - 1, 7).getValues()
    .filter(function (r) { return r[5] === true && r[1] !== '' && r[4] !== ''; })
    .reverse().slice(0, 200)
    .map(function (r) { return { created_at: new Date(r[0]).toISOString(), name: String(r[1]), message: String(r[4]), hearts: Number(r[6]) || 0 }; });
}
