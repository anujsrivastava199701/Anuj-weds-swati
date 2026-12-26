/**
 * RSVP receiver for the wedding card.
 * Paste this into Extensions > Apps Script of your private Google Sheet,
 * run setup() once, then deploy as a web app (see README.md).
 *
 * The web app can only ADD or UPDATE a reply. It never sends sheet data back,
 * so guests (or anyone with the link) cannot read other people's replies.
 */

const SHEET = 'RSVP';
const HEAD = ['Submitted', 'Updated', 'Reply ID', 'Name', 'Phone', 'Invited by', 'Coming',
  'Adults', 'Children', 'Total guests', 'Functions', 'Needs stay', 'Arriving', 'Leaving',
  'City', 'Note', 'Language', 'Invite link', 'Travelling from'];
const FUNCTIONS = ['Tilak', 'Haldi', 'Sangeet', 'Wedding']; // must match DAYS[].en[0] in index.html
const INVITES = { f: 'Full', w: 'Wedding only', fn: 'Full (NCR)', wn: 'Wedding only (NCR)' };
const MAX_ROWS = 3000;      // hard stop against spam filling the sheet
const MAX_PER_MINUTE = 40;  // replies accepted per minute across everyone

function doPost(e) {
  try {
    const body = e && e.postData && e.postData.contents;
    if (!body || body.length > 6000) return reply(false);
    const d = JSON.parse(body);
    if (d.website) return reply(true); // honeypot filled: a bot, pretend it worked
    const r = clean(d);
    if (!r) return reply(false);

    const cache = CacheService.getScriptCache();
    const n = Number(cache.get('rate') || 0);
    if (n >= MAX_PER_MINUTE) return reply(false);
    cache.put('rate', String(n + 1), 60);

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try { return reply(save(r)); } finally { lock.releaseLock(); }
  } catch (err) {
    return reply(false);
  }
}

// Visiting the link in a browser shows nothing useful.
function doGet() { return ContentService.createTextOutput('OK'); }

function reply(ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok }))
    .setMimeType(ContentService.MimeType.JSON);
}

function clean(d) {
  // Trim, cap length, strip control characters, and stop spreadsheet formula injection.
  const text = (v, max) => {
    v = String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max);
    return /^[=+\-@]/.test(v) ? "'" + v : v;
  };
  const one = (v, list) => (list.indexOf(v) >= 0 ? v : '');
  const int = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v)) || 0));
  const date = v => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

  const id = String(d.id || '');
  if (!/^[a-z0-9]{8,24}$/.test(id)) return null;
  const name = text(d.name, 80);
  const coming = one(d.coming, ['Yes', 'No', 'Not sure yet']);
  if (!name || !coming) return null;

  const no = coming === 'No';
  const area = no ? '' : one(d.area, ['Delhi NCR', 'Outside NCR']);
  const stay = no || area === 'Delhi NCR' ? '' : one(d.stay, ['Yes', 'No']);
  const adults = no ? 0 : int(d.adults, 1, 50);
  const children = no ? 0 : int(d.children, 0, 50);
  const fx = no || !Array.isArray(d.functions) ? [] : FUNCTIONS.filter(f => d.functions.indexOf(f) >= 0);
  return {
    id, name, coming, adults, children, stay,
    phone: text(d.phone, 20),
    side: one(d.side, ["Swati's family", "Anuj's family"]),
    functions: fx.join(', '),
    arriving: stay === 'Yes' ? date(d.arriving) : '',
    leaving: stay === 'Yes' ? date(d.leaving) : '',
    city: no || area === 'Delhi NCR' ? '' : text(d.city, 80),
    area: area,
    invite: INVITES[d.invite] || '',
    note: text(d.note, 500),
    lang: one(d.lang, ['en', 'hi'])
  };
}

function save(r) {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET);
  if (!sh) return false;
  const now = new Date();
  const row = [now, now, r.id, r.name, r.phone, r.side, r.coming, r.adults, r.children,
    r.adults + r.children, r.functions, r.stay, r.arriving, r.leaving, r.city, r.note, r.lang, r.invite, r.area];

  const last = sh.getLastRow();
  if (last > 1) {
    // Same guest pressing "Change my reply" updates their row instead of adding a new one.
    const ids = sh.getRange(2, 3, last - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (ids[i][0] === r.id) {
        row[0] = sh.getRange(i + 2, 1).getValue();
        sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
        return true;
      }
    }
  }
  if (last > MAX_ROWS) return false;
  const at = last + 1;
  sh.getRange(at, 3, 1, 5).setNumberFormat('@');   // ID .. Coming stay as plain text
  sh.getRange(at, 11, 1, 9).setNumberFormat('@');  // Functions .. Travelling from stay as plain text
  sh.getRange(at, 1, 1, 2).setNumberFormat('dd mmm yyyy, hh:mm');
  sh.getRange(at, 1, 1, row.length).setValues([row]);
  return true;
}

/**
 * Run from the Apps Script editor to check everything works.
 * It sends a fake reply through the same code guests use, then deletes it.
 * Look at the log at the bottom of the screen: it says PASSED or what is wrong.
 */
function test() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(SHEET);
  if (!sh) { Logger.log('FAILED: no "RSVP" tab. Run setup first.'); return; }
  const before = sh.getLastRow();
  const fake = { id: 'selftest' + Date.now().toString(36), name: 'Test guest', coming: 'Yes', adults: 2, children: 1,
    functions: ['Wedding'], stay: 'No', lang: 'en' };
  const out = JSON.parse(doPost({ postData: { contents: JSON.stringify(fake) } }).getContent());
  const added = sh.getLastRow() === before + 1 && sh.getRange(before + 1, 3).getValue() === fake.id;
  if (added) sh.deleteRow(before + 1);
  Logger.log(out.ok && added
    ? 'PASSED: replies are being saved. Now deploy as a web app (see README).'
    : 'FAILED: the reply was not saved. Run setup again, then test again.');
}

/** Run once from the Apps Script editor: creates the RSVP tab and a Summary tab with live totals. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
  sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
  sh.setFrozenRows(1);

  const sum = ss.getSheetByName('Summary') || ss.insertSheet('Summary', 0);
  sum.clear();
  const R = 'RSVP!';
  const rows = [
    ['Headcount (confirmed "Yes")', ''],
    ['Replies received', `=COUNTA(${R}C2:C)`],
    ['Families coming', `=COUNTIF(${R}G2:G,"Yes")`],
    ['Adults coming', `=SUMIFS(${R}H2:H,${R}G2:G,"Yes")`],
    ['Children coming', `=SUMIFS(${R}I2:I,${R}G2:G,"Yes")`],
    ['Total guests coming', `=SUMIFS(${R}J2:J,${R}G2:G,"Yes")`],
    ['Guests not sure yet', `=SUMIFS(${R}J2:J,${R}G2:G,"Not sure yet")`],
    ['Families not coming', `=COUNTIF(${R}G2:G,"No")`],
    ['Families needing a stay', `=COUNTIFS(${R}G2:G,"Yes",${R}L2:L,"Yes")`],
    ['Guests needing a stay', `=SUMIFS(${R}J2:J,${R}G2:G,"Yes",${R}L2:L,"Yes")`],
    ['', ''],
    ['Guests per function', '']
  ].concat(FUNCTIONS.map(f =>
    [f, `=SUMPRODUCT((${R}G2:G="Yes")*ISNUMBER(SEARCH("${f}",${R}K2:K))*${R}J2:J)`]));
  sum.getRange(1, 1, rows.length, 2).setValues(rows);
  sum.getRange('A1').setFontWeight('bold');
  sum.getRange('A12').setFontWeight('bold');
  sum.autoResizeColumn(1);
}
