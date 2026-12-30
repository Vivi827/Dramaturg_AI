/**
 * Act & Connect — sheet bridge for the web deployment (bound to the "사용자 실험 기록" spreadsheet).
 * The researcher console sends the same four calls it used through the Claude Google Sheets connector.
 * Only callers that know SECRET (Script properties) are served, and only this spreadsheet is touched.
 *
 * Setup: Extensions > Apps Script, paste this file, run setup() once (it creates SECRET and logs it),
 * then Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 * @OnlyCurrentDoc
 */
function setup() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SECRET')) p.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid().slice(0, 8));
  Logger.log('SECRET = ' + p.getProperty('SECRET'));
}

function doGet() { return out({ ok: true, payload: { service: 'act-connect-sheet', version: 1 } }); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return out({ ok: false, error: 'bad_request' }); }
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret || req.secret !== secret) return out({ ok: false, error: 'forbidden' });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var input = req.input || {};
    if (input.spreadsheetId && input.spreadsheetId !== ss.getId()) return out({ ok: false, error: '이 스크립트가 붙어 있는 시트가 아닙니다' });
    var fn = TOOLS[req.tool];
    if (!fn) return out({ ok: false, error: 'unknown tool ' + req.tool });
    return out({ ok: true, payload: fn(ss, input) });
  } catch (x) {
    return out({ ok: false, error: String(x && x.message || x) });
  } finally {
    lock.releaseLock();
  }
}

var TOOLS = {
  get_spreadsheet: function (ss) {
    return { spreadsheetId: ss.getId(), sheets: ss.getSheets().map(function (s) { return { properties: { title: s.getName(), sheetId: s.getSheetId() } }; }) };
  },
  update_spreadsheet: function (ss, input) {
    var replies = (input.requests || []).map(function (r) {
      if (!r.addSheet) throw new Error('지원하지 않는 요청');
      var pr = r.addSheet.properties || {};
      var sh = ss.getSheetByName(pr.title) || ss.insertSheet(pr.title);
      var fr = pr.gridProperties && pr.gridProperties.frozenRowCount;
      if (fr) sh.setFrozenRows(fr);
      return { addSheet: { properties: { title: sh.getName(), sheetId: sh.getSheetId() } } };
    });
    return { replies: replies };
  },
  update_values: function (ss, input) {
    var rng = ss.getRange(input.range);
    var v = grid(input.values, rng.getNumColumns());
    ss.getRange(input.range).offset(0, 0, v.length, v[0].length).setValues(v);
    return { updatedRows: v.length };
  },
  append_values: function (ss, input) {
    var m = String(input.range).match(/^'((?:[^']|'')*)'!|^([^!]+)!/);
    var name = m ? (m[1] != null ? m[1].replace(/''/g, "'") : m[2]) : null;
    var sh = name ? ss.getSheetByName(name) : ss.getSheets()[0];
    if (!sh) throw new Error('탭이 없습니다: ' + name);
    var v = grid(input.values, 0);
    // next row after the last value in column A (the survey sits in H:K and must not push events down)
    var max = sh.getMaxRows(), last;
    if (sh.getRange(max, 1).getValue() !== '') last = max;
    else { last = sh.getRange(max, 1).getNextDataCell(SpreadsheetApp.Direction.UP).getRow(); if (last === 1 && sh.getRange(1, 1).getValue() === '') last = 0; }
    if (last + v.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), last + v.length - sh.getMaxRows());
    sh.getRange(last + 1, 1, v.length, v[0].length).setValues(v);
    return { updates: { updatedRows: v.length, startRow: last + 1 } };
  }
};

// rectangular grid; every string kept as typed text (no formulas, dates or numbers guessed from it)
function grid(values, minCols) {
  var rows = values || [];
  var w = Math.max(minCols || 0, rows.reduce(function (a, r) { return Math.max(a, (r || []).length); }, 0), 1);
  return (rows.length ? rows : [[]]).map(function (r) {
    var o = [];
    for (var i = 0; i < w; i++) {
      var x = r && r[i];
      o.push(x == null ? '' : typeof x === 'string' ? (x === '' ? '' : "'" + x) : x);
    }
    return o;
  });
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
