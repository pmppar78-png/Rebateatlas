// Publish responsive tables: remove fixed table widths and label every cell
// with the column header from its own table. Cell content is left unchanged.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const excluded = new Set(['templates', 'components', 'docs', 'scripts', 'netlify', 'node_modules', 'assets', 'data']);

const names = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',middot:'·',ndash:'–',mdash:'—',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',hellip:'…',copy:'©',times:'×',deg:'°'};
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (all, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return String.fromCodePoint(n);
    }
    if (Object.prototype.hasOwnProperty.call(names, e)) return names[e];
    throw new Error('Unsupported HTML entity in table header: ' + all);
  });
}
const text = s => decode(s.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
const escapeAttr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function attr(tag, name) {
  const m = tag.match(new RegExp('\\s' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i'));
  return m ? decode(m[1] ?? m[2]) : null;
}
function setAttr(tag, name, value) {
  const replacement = ' ' + name + '="' + escapeAttr(value) + '"';
  const re = new RegExp('\\s' + name + '\\s*=\\s*(?:"[^"]*"|\'[^\']*\')', 'i');
  if (re.test(tag)) return tag.replace(re, () => replacement);
  return tag.replace(/^(<\w+)/, '$1' + replacement.replace(/\$/g, '$$$$'));
}
function role(tag, value) {
  return /\srole\s*=/i.test(tag) ? tag : setAttr(tag, 'role', value);
}

const stats = {pages:0, tables:0, cells:0, removedWidths:0, categoryPages:0};

function transformTable(table, rel) {
  if ((table.match(/<table\b/gi) || []).length !== 1) throw new Error('Nested table in ' + rel);
  stats.tables++;
  let opened = false;
  const head = table.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/i);
  let headers = [];
  if (head) {
    const rows = [...head[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
    if (rows.length !== 1) throw new Error('Expected one header row in ' + rel);
    for (const c of rows[0][1].matchAll(/<(th|td)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
      const span = Number(attr('<' + c[1] + c[2] + '>', 'colspan') || 1);
      for (let i = 0; i < span; i++) headers.push(text(c[3]));
    }
  }

  let out = table.replace(/^<table\b[^>]*>/i, tag => {
    let next = tag;
    const style = attr(next, 'style');
    if (style && /(?:^|;)\s*min-width\s*:/i.test(style)) {
      const cleaned = style.replace(/(^|;)\s*min-width\s*:[^;]*/gi, '$1').replace(/;{2,}/g, ';');
      next = setAttr(next, 'style', cleaned);
      stats.removedWidths++;
      opened = true;
    }
    if (headers.length >= 3 && !/\butility-main-table\b/.test(attr(next, 'class') || '')) {
      next = role(next, 'table');
    }
    return next;
  });
  if (!headers.length) return {html:out, opened};

  const cards = headers.length >= 3 && !/\butility-main-table\b/.test(attr(out.match(/^<table\b[^>]*>/i)[0], 'class') || '');
  let body = false;
  const occupied = [];
  out = out.replace(/<\/?(thead|tbody|tfoot|tr|td|th)\b[^>]*>/gi, tag => {
    const closing = /^<\//.test(tag);
    const name = tag.match(/^<\/?(\w+)/)[1].toLowerCase();
    if (name === 'tbody' || name === 'tfoot') {
      body = !closing;
      return cards && !closing ? role(tag, 'rowgroup') : tag;
    }
    if (name === 'thead') return cards && !closing ? role(tag, 'rowgroup') : tag;
    if (closing) return tag;
    let next = tag;
    if (name === 'tr') {
      occupied.length = 0;
      return cards ? role(next, 'row') : next;
    }
    const col = occupied.findIndex(x => !x);
    let index = col === -1 ? occupied.length : col;
    const colspan = Number(attr(tag, 'colspan') || 1);
    const rowspan = Number(attr(tag, 'rowspan') || 1);
    if (rowspan !== 1) throw new Error('Unsupported rowspan in ' + rel);
    for (let i = 0; i < colspan; i++) occupied[index + i] = true;
    if (body) {
      if (index >= headers.length) throw new Error('Cell without a matching column header in ' + rel);
      if (name === 'td') {
        next = setAttr(next, 'data-label', headers[index]);
        stats.cells++;
        if (cards) next = role(next, 'cell');
      } else if (cards) {
        next = role(next, 'rowheader');
      }
    } else if (cards) {
      next = role(next, name === 'th' ? 'columnheader' : 'cell');
    }
    return next;
  });
  return {html:out, opened};
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!(dir === root && excluded.has(entry.name))) walk(full);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      const html = fs.readFileSync(full, 'utf8');
      const rel = path.relative(root, full).split(path.sep).join('/');
      let removed = false;
      // Leave comments, scripts and styles untouched.
      const next = html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<table\b[^>]*>[\s\S]*?<\/table>/gi, part => {
        if (!/^<table\b/i.test(part)) return part;
        const result = transformTable(part, rel);
        if (result.opened) removed = true;
        return result.html;
      });
      if (removed && /^(heat-pump|insulation|solar|water-heater)-rebates\//.test(rel)) stats.categoryPages++;
      if (next !== html) {
        fs.writeFileSync(full, next);
        stats.pages++;
      }
    }
  }
}
walk(root);
console.log('Responsive tables: ' + JSON.stringify(stats));
