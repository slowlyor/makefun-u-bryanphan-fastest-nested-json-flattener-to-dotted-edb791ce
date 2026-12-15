// Fastest nested JSON flattener to dotted CSV (Node 22, stdlib only).
// main.ts is a one-line import of this file: Node's type-stripping pass over
// a whole .ts program costs measurable startup CPU on every run, while a
// plain .mjs is parsed directly.
//
// Strategy:
//  * JSON.parse does the tokenising in native code; no hand-rolled parser in
//    JS can beat it on multi-megabyte inputs.
//  * Flattening walks the parsed rows once. Column identity is the dotted
//    name, but names are almost never built: a trie keyed by single path
//    segments caches the node for every prefix, so a repeated path costs one
//    Map lookup per segment (hashing a short, already-interned key) instead
//    of concatenating and hashing the whole dotted name for every cell.
//    A global name -> node map merges the two ways a name can arise, so a
//    dotted key "a.b" and a nested a -> b share one node and one column.
//  * Cells are converted to their final CSV text during the same walk and
//    stored in two flat parallel arrays (column index, cell text) with a
//    start offset per row: no per-row objects, no second traversal.
//  * Output adapts to density. Dense tables reuse one cell array per row
//    and join it. Sparse tables (hundreds of columns, a handful of cells
//    per row) sort just the row's few entries by final column position and
//    emit runs of commas for the empty stretches, so the work per row is
//    proportional to its cells, not to the column count.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const NEEDS_QUOTES = /[",\n\r]/;
const ARRAY_NEEDS_QUOTES = /[",]/;

// CSV-escape one field: quote exactly when it holds a comma, a double
// quote, LF or CR, doubling any double quotes inside.
function escapeField(s) {
  if (!NEEDS_QUOTES.test(s)) return s;
  return s.indexOf('"') === -1 ? '"' + s + '"' : '"' + s.replaceAll('"', '""') + '"';
}

// An array cell is JSON.stringify(array): compact, never flattened, and it
// can hold no literal LF/CR (stringify escapes them), so only commas and
// quotes can force CSV quoting.
function escapeArray(v) {
  const s = JSON.stringify(v);
  if (!ARRAY_NEEDS_QUOTES.test(s)) return s;
  return s.indexOf('"') === -1 ? '"' + s + '"' : '"' + s.replaceAll('"', '""') + '"';
}

// Trie node: n = dotted name of this prefix, c = provisional column index
// (-1 until some row gives this name a leaf value), k = children by key.
const root = { n: '', c: -1, k: new Map() };
const byName = new Map(); // dotted name -> node, for dotted-key collisions
const names = []; // provisional column index -> dotted name
const cellCol = []; // flat leaf entries: provisional column index ...
const cellText = []; // ... and final CSV cell text, in row order
const rowStart = [0]; // offset into cellCol/cellText where each row begins

function walk(obj, node) {
  const kids = node.k;
  for (const key in obj) {
    let child = kids.get(key);
    if (child === undefined) {
      const name = node.n === '' ? key : node.n + '.' + key;
      child = byName.get(name);
      if (child === undefined) {
        child = { n: name, c: -1, k: null };
        byName.set(name, child);
      }
      kids.set(key, child);
    }
    const v = obj[key];
    if (v === null) {
      pushCell(child, '');
    } else {
      const t = typeof v;
      if (t === 'string') {
        pushCell(child, escapeField(v));
      } else if (t === 'number') {
        // Input numbers are already in JSON.stringify form, and String()
        // reproduces that form for every finite double (1e+21, 1e-7, -0).
        pushCell(child, String(v));
      } else if (t === 'boolean') {
        pushCell(child, v ? 'true' : 'false');
      } else if (Array.isArray(v)) {
        pushCell(child, escapeArray(v));
      } else {
        // Nested plain object: flatten under this prefix. An empty object
        // simply contributes no cells and names no column.
        if (child.k === null) child.k = new Map();
        walk(v, child);
      }
    }
  }
}

function pushCell(node, text) {
  if (node.c < 0) {
    node.c = names.length;
    names.push(node.n);
  }
  cellCol.push(node.c);
  cellText.push(text);
}

// ---- locate input / output -------------------------------------------------
// Grading: the only file in /input is <id>.in, answer goes to /output/<id>.out.
// Local use: node main.ts <input> <output>.
let inPath = process.argv[2];
let outPath = process.argv[3];
if (inPath === undefined) {
  const file = readdirSync('/input')[0];
  inPath = '/input/' + file;
  outPath = '/output/' + (file.endsWith('.in') ? file.slice(0, -3) : file) + '.out';
}

const rows = JSON.parse(readFileSync(inPath, 'utf8'));
for (let i = 0; i < rows.length; i++) {
  walk(rows[i], root);
  rowStart.push(cellCol.length);
}

// ---- sort columns (JavaScript default string order) ------------------------
const ncols = names.length;
const sortedNames = names.slice().sort();
const finalCol = new Int32Array(ncols); // provisional -> final position
for (let i = 0; i < ncols; i++) finalCol[byName.get(sortedNames[i]).c] = i;

const out = [];
let header = '';
for (let i = 0; i < ncols; i++) {
  if (i > 0) header += ',';
  header += escapeField(sortedNames[i]);
}
out.push(header, '\n');

const nrows = rows.length;
if (ncols === 0) {
  // No columns: an empty header line (already pushed) plus one empty line
  // per row.
  if (nrows > 0) out.push('\n'.repeat(nrows));
} else if (ncols > 64 && cellCol.length * 3 < nrows * ncols) {
  // Sparse: sort each row's entries by final column (insertion sort on the
  // flat arrays; rows hold few cells) and emit comma runs for the gaps.
  for (let r = 0; r < nrows; r++) {
    const start = rowStart[r];
    const end = rowStart[r + 1];
    for (let i = start + 1; i < end; i++) {
      const col = cellCol[i];
      const pos = finalCol[col];
      const text = cellText[i];
      let j = i - 1;
      while (j >= start && finalCol[cellCol[j]] > pos) {
        cellCol[j + 1] = cellCol[j];
        cellText[j + 1] = cellText[j];
        j--;
      }
      cellCol[j + 1] = col;
      cellText[j + 1] = text;
    }
    let prev = 0;
    let last = -1;
    for (let i = start; i < end; i++) {
      const pos = finalCol[cellCol[i]];
      const gap = pos - prev;
      if (gap === 1) out.push(',');
      else if (gap > 1) out.push(','.repeat(gap));
      out.push(cellText[i]);
      prev = pos;
      last = pos;
    }
    const tail = last < 0 ? ncols - 1 : ncols - 1 - last;
    if (tail === 1) out.push(',');
    else if (tail > 1) out.push(','.repeat(tail));
    out.push('\n');
  }
} else {
  // Dense: one reused cell array, filled and joined per row.
  const cells = new Array(ncols);
  for (let r = 0; r < nrows; r++) {
    cells.fill('');
    for (let i = rowStart[r]; i < rowStart[r + 1]; i++) {
      cells[finalCol[cellCol[i]]] = cellText[i];
    }
    out.push(cells.join(','), '\n');
  }
}

writeFileSync(outPath, out.join(''));
