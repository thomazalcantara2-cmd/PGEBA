/**
 * Ponte entre a página (Vercel) e esta planilha.
 * GET  -> devolve o estado (textos e checkboxes) do cronograma e das disciplinas.
 * POST -> grava alterações: {"ops":[{k:"cron",d:1,f:"c1",v:true}, {k:"top",s:"Civil",i:0,f:"t",v:true}]}
 * Só grava nas colunas de texto e de checkbox; as fórmulas da planilha não são tocadas.
 */
const CRON = 'Cronograma de Estudos';
const CRON_FIRST = 10, CRON_LAST = 99;            // linhas dos dias 1 a 90
const CRON_COLS = { b1: 6, c1: 7, b2: 8, c2: 9 };  // F, G, H, I
const DISC = ['Constitucional', 'Administrativo', 'Civil', 'Processo Civil', 'Empresarial',
  'Tributário', 'Financeiro e Econômico', 'Trabalho e Proc. Trabalho', 'Previdenciário',
  'Ambiental Urb. e Agrário', 'Digital e Inovação', 'Antidiscriminatório', 'Advocacia Pública e BA'];
const DISC_FIRST = 5;                              // primeira linha de blocos
const DISC_COLS = { x: 3, t: 4, l: 5, j: 6, q: 7, r: 8 }; // C, D, E, F, G, H
const QS_COL = 10, QS_HEAD_ROW = 4;                // J..M: questões feitas, certas, erradas e média
const QS_HEAD = ['Q. Feitas', 'Q. Certas', 'Q. Erradas', '% Acerto'];
const OBS_COL = 14, OBS_HEAD = 'Anotações';        // coluna N: anotações de cada bloco

function doGet() {
  try { return out(readAll()); }
  catch (err) { return out({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActive();
    (body.ops || []).slice(0, 200).forEach(op => apply(ss, op));
    SpreadsheetApp.flush();
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function readAll() {
  const ss = SpreadsheetApp.getActive();
  const cs = sheet(ss, CRON);
  const rows = cs.getRange(CRON_FIRST, 2, CRON_LAST - CRON_FIRST + 1, 8).getValues(); // B..I
  const cron = rows.filter(r => r[0] !== '')
    .map(r => [Number(r[0]), String(r[4]), r[5] === true, String(r[6]), r[7] === true]);
  const discs = {};
  DISC.forEach(name => {
    const s = ss.getSheetByName(name);
    if (!s || s.getLastRow() < DISC_FIRST) { discs[name] = []; return; }
    const v = s.getRange(DISC_FIRST, 2, s.getLastRow() - DISC_FIRST + 1, 7).getValues(); // B..H
    const q = s.getRange(DISC_FIRST, QS_COL, v.length, 3).getValues(); // J..L
    const ours = s.getRange(QS_HEAD_ROW, QS_COL).getValue() === QS_HEAD[0];
    const hasObs = s.getRange(QS_HEAD_ROW, OBS_COL).getValue() === OBS_HEAD;
    const o = s.getRange(DISC_FIRST, OBS_COL, v.length, 1).getValues();  // N
    discs[name] = v.map((r, i) => [r, ours ? q[i] : ['', '', ''], hasObs ? String(o[i][0]) : '']).filter(p => p[0][0] !== '')
      .map(([r, n, t]) => [String(r[1]), r[2] === true, r[3] === true, r[4] === true, r[5] === true, r[6] === true, n[0], n[1], n[2], t]);
  });
  return { ok: true, v: 3, cron, discs };
}

function apply(ss, op) {
  if (op.k === 'cron') {
    const col = CRON_COLS[op.f];
    if (!col) throw new Error('campo inválido');
    const s = sheet(ss, CRON);
    const days = s.getRange(CRON_FIRST, 2, CRON_LAST - CRON_FIRST + 1, 1).getValues();
    const idx = days.findIndex(r => Number(r[0]) === Number(op.d));
    if (idx < 0) throw new Error('dia não encontrado: ' + op.d);
    s.getRange(CRON_FIRST + idx, col).setValue(clean(op.f, op.v));
  } else if (op.k === 'top') {
    if (DISC.indexOf(op.s) < 0) throw new Error('aba inválida');
    const col = DISC_COLS[op.f];
    const i = Number(op.i);
    if (!col || !Number.isInteger(i) || i < 0 || i > 500) throw new Error('campo inválido');
    const s = sheet(ss, op.s);
    const row = DISC_FIRST + i;
    if (s.getRange(row, 2).getValue() === '') throw new Error('bloco não encontrado');
    s.getRange(row, col).setValue(clean(op.f, op.v));
  } else if (op.k === 'qs') {
    applyQs(ss, op);
  } else if (op.k === 'obs') {
    applyObs(ss, op);
  } else {
    throw new Error('operação inválida');
  }
}

// Grava questões feitas, certas e erradas nas colunas J..L e a média (fórmula) na coluna M.
function applyQs(ss, op) {
  if (DISC.indexOf(op.s) < 0) throw new Error('aba inválida');
  const i = Number(op.i);
  if (!Number.isInteger(i) || i < 0 || i > 500) throw new Error('campo inválido');
  const s = sheet(ss, op.s);
  const row = DISC_FIRST + i;
  if (s.getRange(row, 2).getValue() === '') throw new Error('bloco não encontrado');
  const head = s.getRange(QS_HEAD_ROW, QS_COL, 1, 4);
  const h = head.getValues()[0];
  if (h[0] !== QS_HEAD[0]) {
    if (h.some(x => x !== '')) throw new Error('as colunas J a M já estão em uso na aba ' + op.s);
    head.setValues([QS_HEAD]).setFontWeight('bold');
  }
  const num = x => (typeof x === 'number' && x >= 0 && x <= 9999) ? Math.round(x) : '';
  s.getRange(row, QS_COL, 1, 3).setValues([[num(op.n), num(op.c), num(op.e)]]);
  s.getRange(row, QS_COL + 3)
    // sem separadores de argumento, para valer em qualquer idioma da planilha; sem certas ou feitas, fica em branco
    .setFormula('=IFERROR(K' + row + '/J' + row + '/(K' + row + '<>""))')
    .setNumberFormat('0%');
}

// Grava a anotação de um bloco na coluna N.
function applyObs(ss, op) {
  if (DISC.indexOf(op.s) < 0) throw new Error('aba inválida');
  const i = Number(op.i);
  if (!Number.isInteger(i) || i < 0 || i > 500) throw new Error('campo inválido');
  const s = sheet(ss, op.s);
  const row = DISC_FIRST + i;
  if (s.getRange(row, 2).getValue() === '') throw new Error('bloco não encontrado');
  const head = s.getRange(QS_HEAD_ROW, OBS_COL);
  if (head.getValue() !== OBS_HEAD) {
    if (head.getValue() !== '') throw new Error('a coluna N já está em uso na aba ' + op.s);
    head.setValue(OBS_HEAD).setFontWeight('bold');
  }
  let t = String(op.v == null ? '' : op.v).slice(0, 2000);
  if (/^[=+\-@]/.test(t)) t = "'" + t; // impede que o texto vire fórmula
  s.getRange(row, OBS_COL).setValue(t);
}

function clean(f, v) {
  if (f === 'x' || f === 'b1' || f === 'b2') {
    let t = String(v == null ? '' : v).slice(0, 600);
    if (/^[=+\-@]/.test(t)) t = "'" + t; // impede que o texto vire fórmula
    return t;
  }
  return v === true;
}

function sheet(ss, name) {
  const s = ss.getSheetByName(name);
  if (!s) throw new Error('aba não encontrada: ' + name);
  return s;
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
