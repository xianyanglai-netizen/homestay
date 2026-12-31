// 读 .xlsx 和 .csv，写简单的 .xlsx。不用外部套件：xlsx 其实是一个 zip，里面是 XML。
// 读出来是 [{ name, rows, merges }]；格子是文字或数字，日期格子变成 'YYYY-MM-DD'。
import { addDays } from './logic.js';

export const MAX_FILE = 15e6, MAX_ROWS = 20000;
const MAX_PART = 120e6, fail = (code) => { throw new Error(code); };

// ── zip ──
async function inflate(bytes) {
  let s; try { s = new DecompressionStream('deflate-raw'); } catch { fail('oldDevice'); }
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
}
function unzip(buf) {
  const d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), files = {}, u8 = new TextDecoder();
  let e = buf.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) fail('notExcel');
  let p = d.getUint32(e + 16, true);
  for (let n = d.getUint16(e + 10, true); n > 0; n--) {
    if (d.getUint32(p, true) !== 0x02014b50) fail('notExcel');
    const method = d.getUint16(p + 10, true), size = d.getUint32(p + 20, true), full = d.getUint32(p + 24, true), nl = d.getUint16(p + 28, true), at = d.getUint32(p + 42, true);
    files[u8.decode(buf.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/')] = async () => {
      if (full > MAX_PART) fail('tooBig');
      const from = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true), raw = buf.subarray(from, from + size);
      return u8.decode(method ? await inflate(raw) : raw);
    };
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return files;
}

// ── XML：只需要一个一个标签读过去 ──
const unesc = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(lt|gt|amp|quot|apos));/gi, (_, h, n, w) => (w ? { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[w.toLowerCase()] : String.fromCodePoint(h ? parseInt(h, 16) : +n)))
  .replace(/_x000D_/g, '');
function scan(xml, fn) {
  const re = /<(\/?)(?:[\w.-]+:)?([\w.-]+)((?:\s[^>]*?)?)(\/?)>([^<]*)/g;
  for (let m; (m = re.exec(xml));) fn(m[2], !!m[1], m[3], !!m[4], m[5]);
}
const attr = (s, name) => { const m = s.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`)); return m ? unesc(m[1] ?? m[2]) : null; };

// ── xlsx ──
export const serialToYmd = (n, date1904 = false) => addDays(date1904 ? '1904-01-01' : '1899-12-30', Math.floor(n));
const colOf = (ref) => { let n = 0; for (const c of ref.match(/^[A-Z]+/)?.[0] || '') n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
const isDateFormat = (id, custom) => (custom[id] != null ? /[yd]/i.test(custom[id].replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) && !/^(general|standard)$/i.test(custom[id]) : (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 31) || id === 36 || (id >= 50 && id <= 58));

async function readXlsx(buf) {
  const z = unzip(buf), part = async (n) => (z[n] ? z[n]() : '');
  if (!z['xl/workbook.xml']) fail('notExcel');
  const [book, rel, str, sty] = await Promise.all(['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/sharedStrings.xml', 'xl/styles.xml'].map(part));
  const rels = {}, sheets = [], shared = [], custom = {}, dateStyle = [];
  let d1904 = false, text = '', ph = false, inXfs = false;
  scan(rel, (n, end, a) => { if (n === 'Relationship' && !end) rels[attr(a, 'Id')] = attr(a, 'Target'); });
  scan(book, (n, end, a) => {
    if (n === 'workbookPr' && !end) d1904 = /^(1|true)$/.test(attr(a, 'date1904') || '');
    if (n === 'sheet' && !end) sheets.push({ name: attr(a, 'name'), hidden: /hidden/i.test(attr(a, 'state') || ''), file: rels[attr(a, '[\\w.-]+:id')] });
  });
  scan(str, (n, end, a, self, tx) => {
    if (n === 'si') { if (!end) text = ''; if (end || self) shared.push(text); } else if (n === 'rPh') ph = !end; else if (n === 't' && !end && !ph) text += unesc(tx);
  });
  scan(sty, (n, end, a) => {
    if (n === 'numFmt' && !end) custom[attr(a, 'numFmtId')] = attr(a, 'formatCode') || '';
    else if (n === 'cellXfs') inXfs = !end;
    else if (n === 'xf' && !end && inXfs) dateStyle.push(isDateFormat(+attr(a, 'numFmtId'), custom));
  });
  const out = [], shown = sheets.filter((s) => !s.hidden && /worksheets\//.test(s.file || ''));
  for (const s of shown) {
    const rows = [], merges = [];
    let r = -1, c = -1, type = '', style = 0, val = '';
    scan(await part(s.file[0] === '/' ? s.file.slice(1) : `xl/${s.file}`), (n, end, a, self, tx) => {
      if (n === 'row' && !end) { r = attr(a, 'r') ? +attr(a, 'r') - 1 : r + 1; c = -1; } else if (n === 'c') {
        if (!end) { const ref = attr(a, 'r'); c = ref ? colOf(ref) : c + 1; type = attr(a, 't') || 'n'; style = +attr(a, 's') || 0; val = ''; }
        if ((end || self) && val !== '' && type !== 'e' && r < MAX_ROWS && c < 200) {
          const num = Number(val), v = type === 's' ? shared[+val] ?? '' : type === 'n' && Number.isFinite(num) ? (dateStyle[style] && num >= 1 ? serialToYmd(num, d1904) : num) : type === 'd' ? val.slice(0, 10) : val;
          if (v !== '') (rows[r] ||= [])[c] = v;
        }
      } else if (n === 'v' && !end) val = unesc(tx); else if (n === 't' && !end && type === 'inlineStr') val += unesc(tx);
      else if (n === 'mergeCell' && !end) { const [x, y] = (attr(a, 'ref') || '').split(':'); if (y && colOf(x) === colOf(y)) merges.push({ c: colOf(x), from: +x.replace(/\D/g, '') - 1, to: +y.replace(/\D/g, '') - 1 }); }
    });
    if (r >= MAX_ROWS) fail('tooBig');
    out.push({ name: s.name, merges, rows: Array.from(rows, (x) => Array.from(x || [], (v) => v ?? '')) });
  }
  return out;
}

// ── csv ──
/** 中文版 Excel 另存的 CSV 常常不是 UTF-8，读不通就改用 GB18030 */
export function decodeText(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  if (buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder('utf-16be').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('gb18030').decode(buf); }
}
export function parseCsv(text) {
  const s = text.replace(/^\ufeff/, ''), head = s.slice(0, 5000).replace(/"[^"]*"/g, ''), n = (c) => head.split(c).length;
  const sep = [',', ';', '\t'].reduce((a, b) => (n(b) > n(a) ? b : a)), rows = [];
  let row = [], v = '', q = false;
  const cell = () => { row.push(v.trim().replace(/^'(?=[=+\-@])/, '')); v = ''; }, line = () => { cell(); rows.push(row); row = []; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c !== '"') v += c; else if (s[i + 1] === '"') { v += c; i++; } else q = false; } else if (c === '"' && !v.trim()) { q = true; v = ''; } else if (c === sep) cell(); else if (c === '\n') line(); else if (c !== '\r') v += c;
  }
  if (v || row.length) line();
  if (rows.length > MAX_ROWS) fail('tooBig');
  return rows;
}

/** buf: Uint8Array。读不了就丢出 notExcel / oldXls / tooBig / oldDevice / emptyFile */
export async function readTable(buf, name = '') {
  if (buf.length > MAX_FILE) fail('tooBig');
  if (!buf.length) fail('emptyFile');
  if (buf[0] === 0xd0 && buf[1] === 0xcf) fail('oldXls'); // 旧版 .xls，或有密码的 xlsx
  let sheets;
  if (buf[0] === 0x50 && buf[1] === 0x4b) {
    try { sheets = await readXlsx(buf); } catch (e) { fail(['tooBig', 'oldDevice'].includes(e.message) ? e.message : 'notExcel'); }
  } else {
    const text = decodeText(buf);
    if (/^\ufeff?\s*[<{%]/.test(text) || text.includes('\0')) fail('notExcel');
    sheets = [{ name, merges: [], rows: parseCsv(text) }];
  }
  sheets = sheets.filter((s) => s.rows.some((r) => r.some((c) => c !== '')));
  return sheets.length ? sheets : fail('emptyFile');
}

// ── 写 xlsx（范本用）──
const crc = (b) => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (c ^ -1) >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  const head = (sig, size, set) => { const b = new Uint8Array(size), d = new DataView(b.buffer); d.setUint32(0, sig, true); set((o, v) => d.setUint16(o, v, true), (o, v) => d.setUint32(o, v, true)); return b; };
  for (const [name, text] of Object.entries(files)) {
    const n = enc.encode(name), b = enc.encode(text), sum = crc(b);
    const same = (s2, s4, o) => { s2(o, 20); s2(o + 2, 0x800); s2(o + 8, 0x21); s4(o + 10, sum); s4(o + 14, b.length); s4(o + 18, b.length); s2(o + 22, n.length); };
    parts.push(head(0x04034b50, 30, (s2, s4) => same(s2, s4, 4)), n, b);
    const pos = at; dir.push(head(0x02014b50, 46, (s2, s4) => { s2(4, 20); same(s2, s4, 6); s4(42, pos); }), n);
    at += 30 + n.length + b.length;
  }
  const size = dir.reduce((s, b) => s + b.length, 0), count = dir.length / 2;
  const all = [...parts, ...dir, head(0x06054b50, 22, (s2, s4) => { s2(8, count); s2(10, count); s4(12, size); s4(16, at); })], out = new Uint8Array(at + size + 22);
  let p = 0; for (const b of all) { out.set(b, p); p += b.length; }
  return out;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COL = 'ABCDEFGHIJ';
/** 只有标题的空白表。cols: [{ title, width, type: 'date'|'money', list: [下拉选项] }] */
export function makeTemplate(sheetName, cols) {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006';
  // Excel 的下拉选项用逗号分开，全部加起来不能超过 255 个字，超过就不放，不然文件会打不开
  const choices = (c) => (c.list || []).map((x) => x.replace(/[,"]/g, ' ').trim()).join(',');
  const lists = cols.map((c, i) => choices(c) && choices(c).length <= 255 && `<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="${COL[i]}2:${COL[i]}2000"><formula1>"${esc(choices(c))}"</formula1></dataValidation>`).filter(Boolean);
  return zip({
    '[Content_Types].xml': `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${X}<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${X}<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="2"><font><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${X}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" style="${c.type === 'date' ? 1 : c.type === 'money' ? 2 : 0}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${cols.map((c, i) => `<c r="${COL[i]}1" s="3" t="inlineStr"><is><t>${esc(c.title)}</t></is></c>`).join('')}</row></sheetData>${lists.length ? `<dataValidations count="${lists.length}">${lists.join('')}</dataValidations>` : ''}</worksheet>`,
  });
}
