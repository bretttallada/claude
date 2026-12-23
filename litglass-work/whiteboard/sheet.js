
/* ================= Sheet: small tables and subgrids =================
   LG.sheet(host, { table | tableId, source, readOnly, onChange })
   LG.tables is the in-app store that lets one table show in several places. */
(function () {
  var LG = window.LitquidGlass, D = LG.diagram;
  var MAXR = 500, MAXC = 40, TYPES = [['text', 'Text'], ['number', 'Number'], ['date', 'Date'], ['check', 'Checkbox'], ['choice', 'Choice']];
  var TOTALS = [['', 'No total'], ['sum', 'Sum'], ['avg', 'Average'], ['count', 'Count']];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function str(v, n) { return v == null ? '' : String(v).slice(0, n || 2000); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  var seq = 0;
  function newId(p) { return p + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5); }

  /* Data from a file or a service is data only: names and types are checked, values become text. */
  /* how a cell looks, kept beside the data as fmt['rowId|columnKey'] */
  var COLOUR = /^#[0-9a-f]{6}$/i, NUMS = [['', 'General'], ['fixed', '0.00'], ['comma', '1,000'], ['money', '$ Money'], ['percent', '% Percent']];
  function cleanFmt(f) {
    if (!f) return null;
    var o = {};
    ['b', 'i', 'u', 'wrap'].forEach(function (k) { if (f[k]) o[k] = 1; });
    ['fill', 'ink'].forEach(function (k) { if (COLOUR.test(f[k])) o[k] = f[k]; });
    if (/^(left|center|right)$/.test(f.align)) o.align = f.align;
    if (/^(fixed|comma|money|percent)$/.test(f.num)) o.num = f.num;
    if (/^(all|bottom)$/.test(f.border)) o.border = f.border;
    return Object.keys(o).length ? o : null;
  }
  function pretty(v, num) {
    var n = Number(v);
    if (!num || v === '' || !isFinite(n)) return v;
    if (num === 'fixed') return n.toFixed(2);
    if (num === 'percent') return Math.round(n * 10000) / 100 + '%';
    var t = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: num === 'money' ? 2 : 0, maximumFractionDigits: 2 });
    return (n < 0 ? '-' : '') + (num === 'money' ? '$' : '') + t;
  }
  function clean(t) {
    t = t || {};
    var keys = new Set();
    var cols = (Array.isArray(t.columns) ? t.columns : []).slice(0, MAXC).map(function (c, i) {
      c = c || {};
      var key = str(c.key, 100) || 'c' + i; while (keys.has(key) || key === 'id' || key === '__proto__') key += '_'; keys.add(key);
      var o = { key: key, name: str(c.name, 100) || 'Column ' + (i + 1), type: TYPES.some(function (x) { return x[0] === c.type; }) ? c.type : 'text' };
      if (o.type === 'choice') o.choices = (Array.isArray(c.choices) ? c.choices : []).slice(0, 50).map(function (v) { return str(v, 100); });
      if (TOTALS.some(function (x) { return x[0] && x[0] === c.total; })) o.total = c.total;
      if (c.readOnly) o.readOnly = true;
      if (Number(c.w) > 0) o.w = Math.max(40, Math.min(600, Math.round(Number(c.w))));
      return o;
    });
    var ids = new Set();
    var rows = (Array.isArray(t.rows) ? t.rows : []).slice(0, MAXR).map(function (r, i) {
      r = r || {};
      var id = str(r.id, 100) || 'r' + i; while (ids.has(id)) id += '_'; ids.add(id);
      var o = { id: id };
      cols.forEach(function (c) { o[c.key] = Object.prototype.hasOwnProperty.call(r, c.key) ? str(r[c.key]) : ''; });
      return o;
    });
    var out = { id: str(t.id, 100) || newId('t'), name: str(t.name, 100) || 'Table', columns: cols, rows: rows };
    var fmt = {}, n = 0;
    for (var at in (t.fmt || {})) { var f = cleanFmt(t.fmt[at]); if (f && at !== '__proto__' && n++ < 5000) fmt[at] = f; }
    if (n) out.fmt = fmt;
    if (t.source && t.source.kind) out.source = { kind: str(t.source.kind, 40), name: str(t.source.name, 200) };
    return out;
  }

  /* ----- the in-app store ----- */
  var store = new Map(), watchers = new Map();
  LG.tables = {
    put: function (t) { t = clean(t); store.set(t.id, t); (watchers.get(t.id) || []).slice().forEach(function (f) { f(copy(t)); }); return t.id; },
    get: function (id) { return store.has(id) ? copy(store.get(id)) : null; },
    list: function () { return Array.from(store.values()).map(function (t) { return { id: t.id, name: t.name }; }); },
    watch: function (id, fn) { var l = watchers.get(id) || []; l.push(fn); watchers.set(id, l); return function () { var i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); }; },
    clean: clean
  };

  /* ----- formulas: + - * / ( ) A1 references and SUM AVG MIN MAX COUNT. Parsed here, never run as script. ----- */
  function colName(i) { var s = ''; do { s = String.fromCharCode(65 + i % 26) + s; i = Math.floor(i / 26) - 1; } while (i >= 0); return s; }
  function colIndex(s) { var n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n - 1; }
  function value(t, r, c, seen) {
    var row = t.rows[r], col = t.columns[c];
    if (!row || !col) return '';
    var v = row[col.key];
    if (v.charAt(0) !== '=') return v;
    var at = r + ':' + c;
    if (seen.has(at)) return '#LOOP';
    seen.add(at);
    var out;
    try { out = formula(v.slice(1), t, seen); out = isFinite(out) ? String(Math.round(out * 1e9) / 1e9) : '#ERROR'; }
    catch (e) { out = e.message === '#LOOP' ? '#LOOP' : '#ERROR'; }
    seen.delete(at);
    return out;
  }
  function formula(src, t, seen) {
    var tok = src.toUpperCase().match(/\s+|[0-9]*\.?[0-9]+|[A-Z]+[0-9]*|./g) || [], i = 0, depth = 0;
    tok = tok.filter(function (x) { return x.trim(); });
    if (tok.length > 200) throw new Error('#ERROR');
    function num(r, c) { var v = value(t, r, c, seen); if (v === '#LOOP') throw new Error('#LOOP'); var n = Number(v); return v.trim() !== '' && isFinite(n) ? n : null; }
    function ref(s) { var m = /^([A-Z]{1,2})([0-9]+)$/.exec(s || ''); return m ? [Number(m[2]) - 1, colIndex(m[1])] : null; }
    function need(x) { if (tok[i++] !== x) throw new Error('#ERROR'); }
    function primary() {
      if (++depth > 40) throw new Error('#ERROR');
      var x = tok[i++], out;
      if (x === '-') out = -primary();
      else if (x === '(') { out = sum(); need(')'); }
      else if (/^(SUM|AVG|MIN|MAX|COUNT)$/.test(x)) {
        var all = [];
        need('(');
        do {
          var a = ref(tok[i]);
          if (a && tok[i + 1] === ':') {
            var b = ref(tok[i + 2]); if (!b) throw new Error('#ERROR'); i += 3;
            for (var r = Math.min(a[0], b[0]); r <= Math.min(MAXR - 1, Math.max(a[0], b[0])); r++) for (var c = Math.min(a[1], b[1]); c <= Math.min(MAXC - 1, Math.max(a[1], b[1])); c++) { var n = num(r, c); if (n != null) all.push(n); }
          } else all.push(sum());
        } while (tok[i] === ',' && ++i);
        need(')');
        var total = all.reduce(function (p, q) { return p + q; }, 0);
        out = x === 'SUM' ? total : x === 'COUNT' ? all.length : x === 'AVG' ? total / all.length : x === 'MIN' ? Math.min.apply(null, all) : Math.max.apply(null, all);
      } else if (ref(x)) { var p = ref(x); out = num(p[0], p[1]) || 0; }
      else if (/^[0-9.]+$/.test(x)) out = Number(x);
      else throw new Error('#ERROR');
      depth--;
      return out;
    }
    function product() { var v = primary(); while (tok[i] === '*' || tok[i] === '/') v = tok[i++] === '*' ? v * primary() : v / primary(); return v; }
    function sum() { var v = product(); while (tok[i] === '+' || tok[i] === '-') v = tok[i++] === '+' ? v + product() : v - product(); return v; }
    var result = sum();
    if (i < tok.length) throw new Error('#ERROR');
    return result;
  }
  /* What each cell shows, with formulas worked out. */
  function shown(t) { return t.rows.map(function (row, r) { return t.columns.map(function (col, c) { var v = value(t, r, c, new Set()); return col.type === 'check' ? (/^(true|yes|1)$/i.test(v) ? '\u2713' : '') : v; }); }); }
  function totals(t, cells) {
    return t.columns.map(function (col, c) {
      if (!col.total) return '';
      var vals = cells.map(function (r) { return r[c]; }).filter(function (v) { return v !== ''; });
      if (col.total === 'count') return 'Count ' + vals.length;
      var n = vals.map(Number).filter(isFinite), s = n.reduce(function (a, b) { return a + b; }, 0);
      return (col.total === 'sum' ? 'Sum ' : 'Avg ') + Math.round((col.total === 'sum' ? s : n.length ? s / n.length : 0) * 100) / 100;
    });
  }
  LG.tables.shown = shown; LG.tables.totals = totals;

  /* ----- files ----- */
  function fromRows(rows, name) {
    var head = rows[0] || [], body = rows.slice(1, MAXR + 1);
    var cols = head.slice(0, MAXC).map(function (h, i) {
      var vals = body.map(function (r) { return r[i] || ''; }).filter(Boolean);
      var type = vals.length && vals.every(function (v) { return isFinite(Number(v)); }) ? 'number' : vals.length && vals.every(function (v) { return /^\d{4}-\d\d-\d\d$/.test(v); }) ? 'date' : 'text';
      return { key: 'c' + i, name: h || colName(i), type: type };
    });
    return clean({ name: name, columns: cols, rows: body.map(function (r, n) { var o = { id: 'r' + n }; cols.forEach(function (c, i) { o[c.key] = r[i] || ''; }); return o; }) });
  }
  function fromCSV(text, name) {
    text = text.replace(/^\uFEFF/, '');
    /* a first header starting with { or [ would be read as JSON, so it is quoted */
    if (/^\s*[\[{]/.test(text)) { text = text.trim(); var cut = text.search(/[,\r\n]|$/); text = '"' + text.slice(0, cut).replace(/"/g, '""') + '"' + text.slice(cut); }
    var p = D.read(text), head = p.columns;
    return fromRows([head].concat(p.rows.map(function (r) { return head.map(function (h) { return r[h]; }); })), name);
  }
  /* The first worksheet of an .xlsx file: values only, no styles beyond telling dates apart. */
  function fromXLSX(buf, name) {
    var v = new DataView(buf), u = new Uint8Array(buf), files = {}, dec = new TextDecoder(), end = -1;
    for (var i = u.length - 22; i >= Math.max(0, u.length - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) return Promise.reject(new Error('This is not an .xlsx file.'));
    var at = v.getUint32(end + 16, true);
    for (var n = v.getUint16(end + 10, true); n > 0 && v.getUint32(at, true) === 0x02014b50; n--) {
      var method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), len = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true);
      var path = dec.decode(u.subarray(at + 46, at + 46 + len)), start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      files[path] = { method: method, data: u.subarray(start, start + size), full: v.getUint32(at + 24, true) };
      at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    function xml(path) {
      var f = files[path];
      if (!f) return Promise.resolve(null);
      if (f.full > 20e6) return Promise.reject(new Error('The sheet is too large.'));
      var body = f.method === 0 ? Promise.resolve(new TextDecoder().decode(f.data)) : new Response(new Blob([f.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      return body.then(function (s) { return new DOMParser().parseFromString(s, 'application/xml'); });
    }
    var first = Object.keys(files).filter(function (p) { return /^xl\/worksheets\/[^/]+\.xml$/.test(p); }).sort(function (a, b) { return a.length - b.length || (a < b ? -1 : 1); })[0];
    if (!first) return Promise.reject(new Error('No worksheet was found.'));
    return Promise.all([xml(first), xml('xl/sharedStrings.xml'), xml('xl/styles.xml')]).then(function (x) {
      function all(node, tag) { return node ? Array.from(node.getElementsByTagName(tag)) : []; }
      var strings = all(x[1], 'si').map(function (s) { return all(s, 't').map(function (t) { return t.textContent; }).join(''); });
      var custom = {}; all(x[2], 'numFmt').forEach(function (f) { custom[f.getAttribute('numFmtId')] = f.getAttribute('formatCode'); });
      var xfs = x[2] && x[2].getElementsByTagName('cellXfs')[0];
      var dates = all(xfs, 'xf').map(function (f) { var id = Number(f.getAttribute('numFmtId')); return (id >= 14 && id <= 17) || id === 22 || /[dy]/i.test(String(custom[id] || '').replace(/"[^"]*"|\[[^\]]*\]/g, '')); });
      var rows = [];
      all(x[0], 'row').slice(0, MAXR + 1).forEach(function (row) {
        var out = [];
        all(row, 'c').forEach(function (c, i) {
          var m = /^[A-Z]+/.exec(c.getAttribute('r') || ''), col = m ? colIndex(m[0]) : i, t = c.getAttribute('t'), vn = c.getElementsByTagName('v')[0], s = vn ? vn.textContent : '';
          if (col >= MAXC) return;
          if (t === 's') s = strings[Number(s)] || '';
          else if (t === 'inlineStr') s = all(c, 't').map(function (n) { return n.textContent; }).join('');
          else if (t === 'b') s = s === '1' ? 'true' : 'false';
          else if (s && dates[Number(c.getAttribute('s'))]) s = new Date(Math.round((Number(s) - 25569) * 864e5)).toISOString().slice(0, 10);
          out[col] = s;
        });
        rows.push(Array.from(out, function (v) { return v || ''; }));
      });
      var width = Math.max.apply(null, rows.map(function (r) { return r.length; }).concat(0));
      if (rows[0]) while (rows[0].length < width) rows[0].push('');
      return fromRows(rows, name);
    });
  }
  LG.tables.fromCSV = fromCSV; LG.tables.fromXLSX = fromXLSX;

  /* ----- sources -----
     A source is { kind, name, load() -> Promise<table>, save?(changes, table) -> Promise }.
     The three below only build requests. The app passes request(method, url, body, headers) -> Promise<json>, which signs and sends them. */
  function typed(columns, rows) { return { columns: columns, rows: rows }; }
  function changed(row, columns) { var o = {}; columns.forEach(function (c) { if (!c.readOnly) o[c.key] = row[c.key] === '' ? null : c.type === 'number' ? Number(row[c.key]) : c.type === 'check' ? /^(true|yes|1)$/i.test(row[c.key]) : row[c.key]; }); return o; }
  function inTurn(list, fn) { return list.reduce(function (p, x) { return p.then(function () { return fn(x); }); }, Promise.resolve()); }
  function sharePointRequest(site) {
    var digest = null, until = 0;
    function json(r) { return r.text().then(function (t) { var d = null; try { d = t ? JSON.parse(t) : {}; } catch (e) {} if (!r.ok) { var err = d && (d['odata.error'] || d.error); throw new Error((err && err.message && (err.message.value || err.message)) || 'SharePoint answered ' + r.status); } if (!d) throw new Error('SharePoint did not answer with data. Is the page signed in to the site?'); return d; }); }
    function token() {
      if (digest && Date.now() < until) return Promise.resolve(digest);
      return fetch(site + '/_api/contextinfo', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json;odata=nometadata' } }).then(json).then(function (d) { digest = d.FormDigestValue; until = Date.now() + (Number(d.FormDigestTimeoutSeconds) || 600) * 900; return digest; });
    }
    return function (method, url, body, headers) {
      var go = function (h) { return fetch(url, { method: method, credentials: 'same-origin', headers: h, body: body ? JSON.stringify(body) : undefined }).then(json); };
      if (method === 'GET') return go(headers);
      return token().then(function (t) { var h = { 'X-RequestDigest': t }; for (var k in headers) h[k] = headers[k]; return go(h); });
    };
  }
  /* A date in SharePoint is a moment. It is shown and written as the day in this browser's time zone. */
  function day(v) { var d = new Date(v); return isNaN(d) ? '' : d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function moment(v) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); return m ? new Date(Number(m[1]), m[2] - 1, Number(m[3])).toISOString() : v; }
  LG.tableSources = {
    /* A list on a SharePoint site. Without o.request, the page's own sign-in is used, which works only on a page served by that site. */
    sharepoint: function (o) {
      var site = o.site.replace(/\/$/, ''), base = site + "/_api/web/lists/getbytitle('" + encodeURIComponent(o.list.replace(/'/g, "''")) + "')";
      var send = o.request || sharePointRequest(site), cols, prop = {}, loaded = new Map();
      var T = { Number: 'number', Currency: 'number', DateTime: 'date', Boolean: 'check', Choice: 'choice' };
      var JSONH = 'application/json;odata=nometadata';
      function call(method, url, body, extra) { var h = { Accept: JSONH }; if (body) h['Content-Type'] = JSONH; for (var k in extra) h[k] = extra[k]; return send(method, url, body, h); }
      /* Only the cells that differ from what the list holds are sent, so nothing else on the item is touched. */
      function body(row, before) {
        var out = {};
        cols.forEach(function (c) {
          var v = row[c.key];
          if (before ? v === before[c.key] : v === '') return;
          var sent = changed(row, [c])[c.key];
          if (c.type === 'number' && sent !== null && !isFinite(sent)) throw new Error('"' + v + '" is not a number (' + c.name + ')');
          out[prop[c.key]] = c.type === 'date' && sent !== null ? moment(sent) : sent;
        });
        return out;
      }
      var src = { kind: 'sharepoint', name: o.list,
        load: function () {
          return call('GET', base + '/fields?$filter=Hidden eq false and ReadOnlyField eq false').then(function (f) {
            cols = f.value.filter(function (x) { return /^(Text|Note|Number|Currency|DateTime|Boolean|Choice)$/.test(x.TypeAsString); }).map(function (x) { return { key: x.InternalName, name: x.Title, type: T[x.TypeAsString] || 'text', choices: x.Choices }; });
            /* REST renames a property whose internal name starts with an underscore */
            cols.forEach(function (c) { prop[c.key] = c.key.charAt(0) === '_' ? 'OData_' + c.key : c.key; });
            return call('GET', base + '/items?$top=' + MAXR);
          }).then(function (d) {
            loaded = new Map();
            var rows = d.value.map(function (r) { var row = { id: String(r.Id) }; cols.forEach(function (c) { var v = r[prop[c.key]]; row[c.key] = v == null ? '' : c.type === 'date' ? day(v) : String(v); }); loaded.set(row.id, row); return row; });
            src.more = !!d['odata.nextLink'];
            return typed(cols, rows);
          });
        },
        save: function (ch) {
          return inTurn(ch.upserts, function (row) {
            var before = loaded.get(row.id);
            if (before) {
              var diff = body(row, before);
              if (!Object.keys(diff).length) return null;
              return call('POST', base + '/items(' + Number(row.id) + ')', diff, { 'X-HTTP-Method': 'MERGE', 'If-Match': '*' }).then(function () { loaded.set(row.id, copy(row)); });
            }
            var made = body(row);
            if (!Object.keys(made).length) return null; /* a blank row waits until something is typed in it */
            return call('POST', base + '/items', made).then(function (item) { var id = String(item.Id); ch.ids[row.id] = id; var kept = copy(row); kept.id = id; loaded.set(id, kept); });
          }).then(function () {
            /* to the recycle bin, so a deletion can be taken back in SharePoint */
            return inTurn(ch.deletes.filter(function (id) { return loaded.has(id); }), function (id) { return call('POST', base + '/items(' + Number(id) + ')/recycle()').then(function () { loaded.delete(id); }); });
          });
        } };
      return src;
    },
    /* The same list through Microsoft Graph, for an app that is not served by SharePoint.
       o.token() resolves with an access token that has Sites.ReadWrite.All; or pass o.request instead. */
    sharepointGraph: function (o) {
      var u = new URL(o.site), path = u.pathname.replace(/^\/|\/$/g, ''), G = 'https://graph.microsoft.com/v1.0/sites/', list, cols, loaded = new Map();
      var send = o.request || function (method, url, body, headers) {
        return Promise.resolve().then(o.token).then(function (t) {
          var h = { Authorization: 'Bearer ' + t }; for (var k in headers) h[k] = headers[k];
          return fetch(url, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined });
        }).then(function (r) { return r.text().then(function (text) { var d = {}; try { if (text) d = JSON.parse(text); } catch (e) {} if (!r.ok) throw new Error((d.error && d.error.message) || 'Microsoft Graph answered ' + r.status); return d; }); });
      };
      function call(method, url, body) { return send(method, url, body, body ? { 'Content-Type': 'application/json' } : {}); }
      function fields(row, before) {
        var out = {};
        cols.forEach(function (c) {
          var v = row[c.key];
          if (before ? v === before[c.key] : v === '') return;
          var sent = changed(row, [c])[c.key];
          if (c.type === 'number' && sent !== null && !isFinite(sent)) throw new Error('"' + v + '" is not a number (' + c.name + ')');
          out[c.key] = c.type === 'date' && sent !== null ? moment(sent) : sent;
        });
        return out;
      }
      var src = { kind: 'sharepoint', name: o.list,
        load: function () {
          return call('GET', G + u.hostname + (path ? ':/' + path.split('/').map(function (p) { return encodeURIComponent(decodeURIComponent(p)); }).join('/') : '')).then(function (site) {
            list = G + site.id + '/lists/' + encodeURIComponent(o.list);
            return call('GET', list + '/columns');
          }).then(function (f) {
            cols = f.value.filter(function (c) { return !c.hidden && !c.readOnly && (c.text || c.number || c.currency || c.dateTime || c.boolean || (c.choice && c.choice.displayAs !== 'checkBoxes')); })
              .map(function (c) { return { key: c.name, name: c.displayName, type: c.number || c.currency ? 'number' : c.dateTime ? 'date' : c.boolean ? 'check' : c.choice ? 'choice' : 'text', choices: c.choice && c.choice.choices }; });
            return call('GET', list + '/items?$expand=fields&$top=' + MAXR);
          }).then(function (d) {
            loaded = new Map();
            var rows = d.value.map(function (item) { var row = { id: String(item.id) }, f = item.fields || {}; cols.forEach(function (c) { var v = f[c.key]; row[c.key] = v == null ? '' : c.type === 'date' ? day(v) : String(v); }); loaded.set(row.id, row); return row; });
            src.more = !!d['@odata.nextLink'];
            return typed(cols, rows);
          });
        },
        save: function (ch) {
          function item(id) { return list + '/items/' + encodeURIComponent(id); }
          return inTurn(ch.upserts, function (row) {
            var before = loaded.get(row.id);
            if (before) {
              var diff = fields(row, before);
              if (!Object.keys(diff).length) return null;
              return call('PATCH', item(row.id) + '/fields', diff).then(function () { loaded.set(row.id, copy(row)); });
            }
            var made = fields(row);
            if (!Object.keys(made).length) return null;
            return call('POST', list + '/items', { fields: made }).then(function (it) { var id = String(it.id); ch.ids[row.id] = id; var kept = copy(row); kept.id = id; loaded.set(id, kept); });
          }).then(function () {
            return inTurn(ch.deletes.filter(function (id) { return loaded.has(id); }), function (id) { return call('DELETE', item(id)).then(function () { loaded.delete(id); }); });
          });
        } };
      return src;
    },
    /* columns are passed in: [{ key: logical name, name, type }]. idField is the table's primary key, set its entity set name. */
    dataverse: function (o) {
      var base = o.url.replace(/\/$/, '') + '/api/data/v9.2/' + o.set, cols = o.columns, known = new Set();
      function one(id) { if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Not a row id: ' + id); return base + '(' + id + ')'; }
      return { kind: 'dataverse', name: o.set,
        load: function () {
          return o.request('GET', base + '?$select=' + cols.map(function (c) { return c.key; }).join(',') + '&$top=' + MAXR).then(function (d) {
            known = new Set(d.value.map(function (r) { return r[o.idField]; }));
            return typed(cols, d.value.map(function (r) { var row = { id: r[o.idField] }; cols.forEach(function (c) { var v = r[c.key]; row[c.key] = v == null ? '' : c.type === 'date' ? String(v).slice(0, 10) : String(v); }); return row; }));
          });
        },
        save: function (ch) {
          return inTurn(ch.upserts, function (row) {
            if (known.has(row.id)) return o.request('PATCH', one(row.id), changed(row, cols), { 'If-Match': '*' });
            return o.request('POST', base, changed(row, cols), { Prefer: 'return=representation' }).then(function (made) { ch.ids[row.id] = made[o.idField]; known.add(made[o.idField]); });
          }).then(function () { return inTurn(ch.deletes.filter(function (id) { return known.has(id); }), function (id) { return o.request('DELETE', one(id)).then(function () { known.delete(id); }); }); });
        } };
    },
    /* request here posts { query, variables } to the monday GraphQL API and resolves with its JSON. */
    monday: function (o) {
      var board = String(o.board), cols, known = new Set(), T = { numbers: 'number', date: 'date', checkbox: 'check' };
      function gql(query, variables) { return o.request('POST', 'https://api.monday.com/v2', { query: query, variables: variables }).then(function (d) { if (d.errors) throw new Error(d.errors[0].message); return d.data; }); }
      function values(row) { var v = {}; cols.forEach(function (c) { if (c.key === 'name' || c.readOnly) return; var x = row[c.key]; v[c.key] = c.type === 'date' ? (x ? { date: x } : null) : c.type === 'check' ? (/^(true|yes|1|v)$/i.test(x) ? { checked: 'true' } : null) : x; }); return JSON.stringify(v); }
      return { kind: 'monday', name: 'Board ' + board,
        load: function () {
          return gql('query($b:[ID!]){boards(ids:$b){name columns{id title type} items_page(limit:' + MAXR + '){items{id name column_values{id text}}}}}', { b: [board] }).then(function (d) {
            var b = d.boards[0];
            cols = b.columns.map(function (c) { return { key: c.id, name: c.title, type: T[c.type] || 'text', readOnly: !/^(name|text|long_text|numbers|date|checkbox)$/.test(c.type) }; });
            known = new Set(b.items_page.items.map(function (i) { return String(i.id); }));
            return typed(cols, b.items_page.items.map(function (i) { var row = { id: String(i.id), name: i.name }; i.column_values.forEach(function (v) { row[v.id] = v.text || ''; }); return row; }));
          });
        },
        save: function (ch) {
          return inTurn(ch.upserts, function (row) {
            if (known.has(row.id)) { var all = JSON.parse(values(row)); all.name = row.name || 'New item'; return gql('mutation($b:ID!,$i:ID!,$v:JSON!){change_multiple_column_values(board_id:$b,item_id:$i,column_values:$v){id}}', { b: board, i: row.id, v: JSON.stringify(all) }); }
            return gql('mutation($b:ID!,$n:String!,$v:JSON){create_item(board_id:$b,item_name:$n,column_values:$v){id}}', { b: board, n: row.name || 'New item', v: values(row) }).then(function (d) { ch.ids[row.id] = String(d.create_item.id); known.add(String(d.create_item.id)); });
          }).then(function () { return inTurn(ch.deletes.filter(function (id) { return known.has(id); }), function (id) { return gql('mutation($i:ID!){delete_item(item_id:$i){id}}', { i: id }).then(function () { known.delete(id); }); }); });
        } };
    }
  };

  /* ----- the editor ----- */
  /* A slim command bar: icon buttons in groups, the rest in dropdown menus. */
  var ICONS = { undo: 'M9 14L4 9l5-5 M4 9h10a6 6 0 016 6v2', redo: 'M15 14l5-5-5-5 M20 9H10a6 6 0 00-6 6v2', left: 'M4 6h16 M4 10h10 M4 14h16 M4 18h10', center: 'M4 6h16 M7 10h10 M4 14h16 M7 18h10', right: 'M4 6h16 M10 10h10 M4 14h16 M10 18h10',
    border: 'M4 4h16v16H4z M12 4v16 M4 12h16', sort: 'M7 4v16 M3 16l4 4 4-4 M13 6h8 M13 11h6 M13 16h4', data: 'M5 6c0-1.7 3-3 7-3s7 1.3 7 3-3 3-7 3-7-1.3-7-3z M5 6v12c0 1.7 3 3 7 3s7-1.3 7-3V6 M5 12c0 1.7 3 3 7 3s7-1.3 7-3', more: 'M5 12h.01 M12 12h.01 M19 12h.01',
    row: 'M4 5h16v6H4z M12 14v7 M8.5 17.5h7', col: 'M5 4h6v16H5z M17 8.5v7 M13.5 12h7', open: 'M3 6h6l2 2h10v11H3z', merge: 'M6 3h9l4 4v14H6z M12.5 10v7 M9 13.5h7', download: 'M12 4v11 M7 11l5 5 5-5 M5 20h14', select: 'M6 3l12 9-6 1-3 6z', text: 'M5 6V4h14v2 M12 4v16 M9 20h6',
    pen: 'M4 20l1-4L16 5l3 3L8 19z', highlight: 'M9 15l8-11 4 3-8 11z M9 15l-3 3v2h5l2-2 M3 22h18', shapes: 'M3 3h10v10H3z M15.5 9a5.5 5.5 0 11-.01 0z', sign: 'M3 17c3-1 6-12 8-10s-3 9 0 9 4-4 5-4-1 4 1 4 3-2 4-2 M3 21h18', rotate: 'M20 11a8 8 0 10-2 6 M20 5v6h-6', trash: 'M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13', pages: 'M8 3h11v14H8z M5 7v14h11', minus: 'M5 12h14', plus: 'M12 5v14 M5 12h14', fit: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5' };
  LG.icon = function (name) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name]); s.append(p); return s; };
  LG.commandBar = function (label) {
    var bar = el('div', 'lg-cmd'), openMenu = null;
    bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', label);
    function shut() { if (!openMenu) return; openMenu.pop.hidden = true; openMenu.button.setAttribute('aria-expanded', 'false'); openMenu = null; }
    function outside(e) { if (openMenu && !openMenu.wrap.contains(e.target)) shut(); }
    document.addEventListener('pointerdown', outside, true);
    bar.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openMenu) { e.stopPropagation(); var b = openMenu.button; shut(); b.focus(); } });
    function button(name, icon, fn, text) { var b = el('button', 'lg-cmd-b'); b.type = 'button'; b.setAttribute('aria-label', name); b.title = name; if (icon) b.append(LG.icon(icon)); if (text) b.append(el('span', null, text)); if (fn) b.addEventListener('click', fn); return b; }
    function group(items) { var g = el('div', 'lg-cmd-g'); items.forEach(function (x) { g.append(x); }); bar.append(g); return g; }
    function menu(name, icon, items, text) {
      var wrap = el('div', 'lg-cmd-m'), pop = el('div', 'lg-cmd-pop'), b = button(name, icon, function () { var was = openMenu && openMenu.pop === pop; shut(); if (was) return; pop.hidden = false; pop.style.left = '0px'; var over = pop.getBoundingClientRect().right - (document.documentElement.clientWidth - 8); if (over > 0) pop.style.left = -over + 'px'; b.setAttribute('aria-expanded', 'true'); openMenu = { wrap: wrap, pop: pop, button: b }; }, text);
      b.classList.add('has-menu'); b.setAttribute('aria-haspopup', 'true'); b.setAttribute('aria-expanded', 'false'); pop.hidden = true;
      items.forEach(function (x) { pop.append(x); if (x.tagName === 'BUTTON') { x.classList.add('is-row'); x.addEventListener('click', shut); } });
      wrap.append(b, pop); return wrap;
    }
    return { el: bar, button: button, group: group, menu: menu, close: shut };
  };
  LG.sheet = function (host, opts) {
    if (host.__lgSheet) return host.__lgSheet;
    opts = opts || {};
    var source = opts.source || null, readOnly = !!opts.readOnly, table, undo = [], cur = [0, 0], editing = null, queue = Promise.resolve(), stop = null, mine = false;
    var rootEl = el('div', 'lg-sheet'), bar = el('div', 'lg-mm-row'), name = el('input', 'lg-wb-name'), tools = el('div', 'lg-mm-tools'), scroll = el('div', 'lg-sheet-scroll'), side = el('div', 'lg-sheet-col'), status = el('span', 'lg-mm-status');
    var file = el('input'); file.type = 'file'; file.hidden = true; file.accept = '.csv,.xlsx,text/csv';
    name.setAttribute('aria-label', 'Table name'); name.maxLength = 100; status.setAttribute('role', 'status'); side.hidden = true;
    function button(label, text, fn) { var b = el('button', 'lg-mm-btn', text); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label; b.addEventListener('click', fn); return b; }
    var cmd = LG.commandBar('Table tools');
    var bRow = cmd.button('Add a row', 'row', function () { addRows(1); focusCell(table.rows.length - 1, 0); });
    var bCol = cmd.button('Add a column', 'col', function () { if (table.columns.length >= MAXC) return; change(function () { var k = newId('c'); table.columns.push({ key: k, name: colName(table.columns.length), type: 'text' }); table.rows.forEach(function (r) { r[k] = ''; }); }); });
    var bDel = cmd.button('Delete the selected row', 'trash', function () { if (!table.rows[cur[0]]) return; change(function () { table.rows.splice(cur[0], 1); }); focusCell(Math.min(cur[0], table.rows.length - 1), cur[1]); }, 'Delete row');
    var bUndo = cmd.button('Undo', 'undo', back), bImport = cmd.button('Import CSV or Excel', 'open', function () { file.value = ''; file.click(); }, 'Import CSV or Excel');
    var bExport = cmd.button('Export CSV', 'download', exportCSV, 'Export CSV'), bLoad = cmd.button('Reload from the source', 'rotate', load, 'Reload from source');
    var anchor = null, order = null, query = '', known = null;
    var ribbonEl = cmd.el;
    /* the selected block, as row ids and column keys in the order shown */
    function range() {
      var ids = view(), a = anchor || cur, i = ids.indexOf(a[0]), j = ids.indexOf(cur[0]); if (i < 0) i = j;
      var rows = ids.slice(Math.min(i, j), Math.max(i, j) + 1), cs = [];
      for (var c = Math.min(a[1], cur[1]); c <= Math.max(a[1], cur[1]); c++) cs.push(c);
      return { rows: rows, cols: cs };
    }
    function format(k, v) {
      var sel = range();
      var first = fmtAt(cur[0], cur[1]), off = (v === 1 && first[k]) || v === '';
      change(function () {
        var all = table.fmt || (table.fmt = {});
        sel.rows.forEach(function (r) { sel.cols.forEach(function (c) { if (!table.rows[r] || !table.columns[c]) return; var at = table.rows[r].id + '|' + table.columns[c].key, f = all[at] || {}; if (k === null) delete all[at]; else { if (off) delete f[k]; else f[k] = v; all[at] = f; } }); });
      });
    }
    function fmtAt(r, c) { var row = table.rows[r], col = table.columns[c]; return (row && col && table.fmt && table.fmt[row.id + '|' + col.key]) || {}; }
    function fb(label, face, k, v, cls) { var b = cmd.button(label, /^(left|center|right)$/.test(face) ? face : null, function () { format(k, v); }, /^(left|center|right)$/.test(face) ? null : face); if (cls) b.classList.add(cls); b.dataset.k = k || ''; b.dataset.v = v; return b; }
    function colourInput(label, k, start, face) { var l = el('label', 'lg-cmd-b lg-cmd-ink'), i = el('input'), s = el('span', null, face); i.type = 'color'; i.value = start; i.setAttribute('aria-label', label); l.title = label; s.style.borderBottomColor = start; i.addEventListener('change', function () { s.style.borderBottomColor = i.value; format(k, i.value); }); l.append(s, i); return l; }
    var numSel = el('select', 'lg-cmd-s'); numSel.setAttribute('aria-label', 'Number format'); NUMS.forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; numSel.append(o); }); numSel.addEventListener('change', function () { format('num', numSel.value); });
    var find = el('input', 'lg-wb-name'); find.type = 'search'; find.placeholder = 'Search'; find.setAttribute('aria-label', 'Search the table'); find.addEventListener('input', function () { query = find.value.trim().toLowerCase(); render(); });
    function sortBy(dir) {
      if (!dir) { order = null; known = null; render(); return; }
      var cells = shown(table), c = cur[1];
      var idx = table.rows.map(function (r, i) { return i; }).sort(function (a, b) { var x = cells[a][c], y = cells[b][c]; return (x === '') - (y === '') || dir * x.localeCompare(y, undefined, { numeric: true }); });
      order = idx.map(function (i) { return table.rows[i].id; }); known = new Set(order); render();
    }
    /* row numbers in the order shown: sorting and search change the view, never the saved rows */
    function view() {
      var at = new Map(table.rows.map(function (r, i) { return [r.id, i]; })), out;
      if (order) out = order.filter(function (id) { return at.has(id); }).concat(table.rows.filter(function (r) { return !known.has(r.id); }).map(function (r) { return r.id; })).map(function (id) { return at.get(id); });
      else out = table.rows.map(function (r, i) { return i; });
      if (query) { var cells = shown(table); out = out.filter(function (i) { return cells[i].join(' ').toLowerCase().indexOf(query) >= 0; }); }
      return out;
    }
    var editing1 = cmd.group([bUndo]);
    var font = cmd.group([fb('Bold', 'B', 'b', 1, 'is-b'), fb('Italic', 'I', 'i', 1, 'is-i'), fb('Underline', 'U', 'u', 1, 'is-u'), colourInput('Fill colour', 'fill', '#fff2a8', '\u25A7'), colourInput('Text colour', 'ink', '#1d4ed8', 'A')]);
    var align = cmd.group([fb('Align left', 'left', 'align', 'left'), fb('Align centre', 'center', 'align', 'center'), fb('Align right', 'right', 'align', 'right'), numSel]);
    var layout = cmd.group([cmd.menu('Borders and layout', 'border', [fb('All borders', 'All borders', 'border', 'all'), fb('Bottom border', 'Bottom border', 'border', 'bottom'), fb('No border', 'No border', 'border', ''), fb('Wrap text', 'Wrap text', 'wrap', 1), fb('No fill', 'No fill', 'fill', ''), cmd.button('Clear formatting', null, function () { format(null); }, 'Clear formatting')])]);
    var cells1 = cmd.group([bRow, bCol, cmd.menu('More row actions', 'more', [bDel])]);
    cmd.group([cmd.menu('Sort', 'sort', [cmd.button('Sort smallest first', null, function () { sortBy(1); }, 'Sort A to Z'), cmd.button('Sort largest first', null, function () { sortBy(-1); }, 'Sort Z to A'), cmd.button('Original order', null, function () { sortBy(0); }, 'Original order')]), find]).classList.add('is-end');
    cmd.group([cmd.menu('Data', 'data', [bImport, bExport, bLoad])]);
    var editOnly = [editing1, font, align, layout, cells1];
    bar.append(name);

    rootEl.append(bar, ribbonEl, scroll, side, status, file); host.textContent = ''; host.append(rootEl);

    function say(t) { status.textContent = t || ''; }
    function publish() { mine = true; LG.tables.put(table); mine = false; if (opts.onChange) opts.onChange(copy(table)); }
    /* Sends what differs to the source. Saves run one after another so new row ids are known before the next one. */
    function push(before) {
      if (!source || !source.save) return;
      var old = new Map(before.rows.map(function (r) { return [r.id, JSON.stringify(r)]; })), now = new Set(table.rows.map(function (r) { return r.id; }));
      var after = copy(table), ch = { upserts: after.rows.filter(function (r) { return old.get(r.id) !== JSON.stringify(r); }), deletes: before.rows.filter(function (r) { return !now.has(r.id); }).map(function (r) { return r.id; }), ids: {} };
      if (!ch.upserts.length && !ch.deletes.length) return;
      /* formulas are sent as their results */
      var cells = shown(after);
      ch.upserts = ch.upserts.map(function (r) { var i = after.rows.indexOf(r), o = copy(r); after.columns.forEach(function (c, j) { if (o[c.key].charAt(0) === '=') o[c.key] = cells[i][j]; }); return o; });
      say('Saving\u2026');
      queue = queue.then(function () { return source.save(ch, after); }).then(function () {
        Object.keys(ch.ids).forEach(function (a) { table.rows.forEach(function (r) { if (r.id === a) r.id = ch.ids[a]; }); });
        publish(); say('Saved to ' + source.name);
      }, function (e) { say('Could not save: ' + e.message + '. Press Refresh to see what the source holds.'); });
    }
    function change(fn) {
      if (readOnly) return;
      var before = copy(table); fn(); table = clean(table);
      if (JSON.stringify(before) === JSON.stringify(table)) return;
      undo.push(before); if (undo.length > 50) undo.shift();
      publish(); render(); push(before);
    }
    function back() { if (!undo.length || readOnly) return; var before = copy(table); table = undo.pop(); publish(); render(); push(before); }
    function addRows(n) {
      change(function () { for (var i = 0; i < n && table.rows.length < MAXR; i++) { var r = { id: newId('r') }; table.columns.forEach(function (c) { r[c.key] = ''; }); table.rows.push(r); } });
    }
    function render() {
      var cells = shown(table), tot = totals(table, cells), t = el('table', 'lg-sheet-t'), head = el('tr'), body = el('tbody');
      t.setAttribute('role', 'grid'); t.setAttribute('aria-label', table.name);
      head.append(el('th', 'lg-sheet-n'));
      table.columns.forEach(function (c, i) {
        var th = el('th'); th.scope = 'col';
        var b = button('Column ' + colName(i) + ': ' + c.name, null, function () { columnPanel(i); }); b.className = 'lg-sheet-head';
        var kind = el('i', 'lg-sheet-kind', { number: '#', date: '\u25A6', check: '\u2611', choice: '\u25BE' }[c.type] || 'Aa'); kind.setAttribute('aria-hidden', 'true');
        b.append(kind, el('span', null, c.name), el('small', null, colName(i))); b.disabled = readOnly; th.append(b); head.append(th);
        if (!readOnly) b.addEventListener('pointerdown', function (e) { dragMove(e, 'col', i); });
      });
      var h = el('thead'); h.append(head);
      table.columns.forEach(function (c, i) {
        var th = head.children[i + 1], grip = el('span', 'lg-sheet-grip');
        if (c.w) th.style.width = th.style.minWidth = th.style.maxWidth = c.w + 'px';
        if (readOnly) return;
        grip.tabIndex = 0; grip.setAttribute('role', 'separator'); grip.setAttribute('aria-orientation', 'vertical'); grip.setAttribute('aria-label', 'Width of ' + c.name); grip.title = 'Drag to resize. Double-click to reset.';
        function keep(w) { change(function () { if (w) table.columns[i].w = w; else delete table.columns[i].w; }); }
        grip.addEventListener('pointerdown', function (e) {
          e.preventDefault(); e.stopPropagation();
          var x = e.clientX, from = th.getBoundingClientRect().width, w = from;
          function mv(ev) { w = Math.max(40, Math.min(600, Math.round(from + ev.clientX - x))); Array.from(t.rows).forEach(function (tr) { var cellEl = tr.children[i + 1]; if (cellEl) cellEl.style.width = cellEl.style.minWidth = cellEl.style.maxWidth = w + 'px'; }); }
          function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (w !== from) keep(w); }
          window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
        });
        grip.addEventListener('dblclick', function () { keep(0); });
        grip.addEventListener('keydown', function (e) { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); keep(Math.round(th.getBoundingClientRect().width) + (e.key === 'ArrowRight' ? 16 : -16)); var again = scroll.querySelector('[aria-label="' + CSS.escape('Width of ' + c.name) + '"]'); if (again) again.focus(); });
        th.append(grip);
      });
      cur[0] = Math.max(0, Math.min(table.rows.length - 1, cur[0])); cur[1] = Math.max(0, Math.min(table.columns.length - 1, cur[1]));
      var plus = !readOnly && !source && table.columns.length < MAXC;
      if (plus) { var thp = el('th', 'lg-sheet-plus'), bp = button('New column', '+', function () { bCol.click(); }); bp.className = 'lg-sheet-add'; thp.append(bp); head.append(thp); }
      view().forEach(function (r) {
        var row = cells[r], tr = el('tr'), gut = el('th', 'lg-sheet-n'); tr.append(gut); gut.append(el('span', null, r + 1));
        if (!readOnly && !order && !query) {
          var h2 = el('button', 'lg-sheet-handle', '\u22EE\u22EE'); h2.type = 'button'; h2.setAttribute('aria-label', 'Move row ' + (r + 1)); h2.title = 'Drag to move. Alt and arrow keys also move it.';
          h2.addEventListener('pointerdown', function (e) { dragMove(e, 'row', r); });
          h2.addEventListener('keydown', function (e) { if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return; e.preventDefault(); var to = r + (e.key === 'ArrowUp' ? -1 : 1); if (to < 0 || to >= table.rows.length) return; reorder('row', r, to); var again = scroll.querySelector('[aria-label="Move row ' + (to + 1) + '"]'); if (again) again.focus(); });
          gut.append(h2);
        }
        row.forEach(function (v, c) {
          var td = el('td', 'is-' + table.columns[c].type, v); td.dataset.r = r; td.dataset.c = c; td.tabIndex = r === cur[0] && c === cur[1] ? 0 : -1;
          if (table.columns[c].type === 'check') td.setAttribute('aria-label', v ? 'Checked' : 'Not checked');
          if (table.rows[r][table.columns[c].key].charAt(0) === '=') td.classList.add('is-formula');
          var f = fmtAt(r, c), st = td.style, w = table.columns[c].w;
          if (w) st.width = st.minWidth = st.maxWidth = w + 'px';
          if (f.num) td.textContent = pretty(v, f.num);
          if (f.b) st.fontWeight = 700; if (f.i) st.fontStyle = 'italic'; if (f.u) st.textDecoration = 'underline'; if (f.align) st.textAlign = f.align; if (f.wrap) st.whiteSpace = 'normal';
          if (f.fill) { st.background = f.fill; var n = parseInt(f.fill.slice(1), 16); st.color = ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#111114' : '#ffffff'; }
          if (f.ink) st.color = f.ink;
          if (f.border) td.classList.add('has-' + f.border);
          tr.append(td);
        });
        if (plus) tr.append(el('td', 'lg-sheet-plus'));
        body.append(tr);
      });
      t.append(h, body);
      if (tot.some(Boolean)) { var f = el('tfoot'), fr = el('tr'); fr.append(el('th', 'lg-sheet-n', '\u03A3')); tot.forEach(function (v) { fr.append(el('td', null, v)); }); f.append(fr); t.append(f); }
      var had = scroll.contains(document.activeElement);
      scroll.textContent = ''; scroll.append(t);
      if (!readOnly && table.columns.length && table.rows.length < MAXR) { var nr = button('New row', '+ New row', function () { bRow.click(); }); nr.className = 'lg-sheet-newrow'; scroll.append(nr); }
      if (!table.columns.length) scroll.append(el('p', null, 'Add a column, or import a CSV or Excel file.'));
      if (had) focusCell(cur[0], cur[1]);
      if (document.activeElement !== name) name.value = table.name;
      name.readOnly = readOnly; bUndo.disabled = !undo.length;
      editOnly.forEach(function (x) { x.hidden = readOnly; });
      mark();
      bRow.hidden = bDel.hidden = bUndo.hidden = readOnly;
      bCol.hidden = bImport.hidden = readOnly || !!source;
      bLoad.hidden = !source;
    }
    /* moving a row or column keeps formulas pointing at the same cells */
    function reorder(kind, from, to) {
      if (from === to) return;
      change(function () {
        var list = kind === 'row' ? table.rows : table.columns, idx = list.map(function (x, i) { return i; }); idx.splice(to, 0, idx.splice(from, 1)[0]);
        var now = []; idx.forEach(function (was, is) { now[was] = is; });
        var at = function (i) { return now[i] === undefined ? i : now[i]; }, colOf = function (t) { return t.toUpperCase().split('').reduce(function (n, ch) { return n * 26 + ch.charCodeAt(0) - 64; }, 0) - 1; };
        var moveRef = function (c, r) { return [kind === 'col' ? at(c) : c, kind === 'row' ? at(r) : r]; }, write = function (p) { return colName(p[0]) + (p[1] + 1); };
        table.rows.forEach(function (row) {
          table.columns.forEach(function (col) {
            var v = row[col.key]; if (String(v).charAt(0) !== '=') return;
            row[col.key] = v.replace(/"[^"]*"|\b([A-Za-z]{1,2})(\d+)(?::([A-Za-z]{1,2})(\d+))?(?![\w(])/g, function (m, c1, r1, c2, r2) {
              if (!c1) return m;
              var a = [colOf(c1), r1 - 1]; if (!c2) return write(moveRef(a[0], a[1]));
              /* a block keeps everything that was in it */
              var b = [colOf(c2), r2 - 1], cs = [], rs = [], i;
              for (i = Math.min(a[0], b[0]); i <= Math.max(a[0], b[0]); i++) cs.push(kind === 'col' ? at(i) : i);
              for (i = Math.min(a[1], b[1]); i <= Math.max(a[1], b[1]) && i < 10000; i++) rs.push(kind === 'row' ? at(i) : i);
              return write([Math.min.apply(null, cs), Math.min.apply(null, rs)]) + ':' + write([Math.max.apply(null, cs), Math.max.apply(null, rs)]);
            });
          });
        });
        list.splice(to, 0, list.splice(from, 1)[0]);
      });
    }
    function dragMove(e, kind, from) {
      if (e.button) return;
      var x = e.clientX, y = e.clientY, to = from, moved = false, marked = null;
      function mv(ev) {
        if (!moved && Math.hypot(ev.clientX - x, ev.clientY - y) < 6) return;
        moved = true;
        var els = Array.from(scroll.querySelectorAll(kind === 'row' ? 'tbody tr' : 'thead th:not(.lg-sheet-n):not(.lg-sheet-plus)')), hit = null;
        els.forEach(function (n, i) { var r = n.getBoundingClientRect(); if (kind === 'row' ? ev.clientY >= r.top && ev.clientY < r.bottom : ev.clientX >= r.left && ev.clientX < r.right) { hit = n; to = i; } });
        if (marked) marked.classList.remove('is-drop'); marked = hit; if (hit) hit.classList.add('is-drop');
      }
      function up() {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        if (marked) marked.classList.remove('is-drop');
        if (!moved) return;
        /* the drag is not also a click on the column */
        var stop = function (c) { c.stopPropagation(); c.preventDefault(); }; window.addEventListener('click', stop, true); setTimeout(function () { window.removeEventListener('click', stop, true); }, 0);
        reorder(kind, from, to);
      }
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }
    /* shows the selected block and which formats it has */
    function mark() {
      var sel = range(), one = sel.rows.length === 1 && sel.cols.length === 1, f = fmtAt(cur[0], cur[1]);
      scroll.querySelectorAll('td.is-sel').forEach(function (td) { td.classList.remove('is-sel'); });
      if (!one) sel.rows.forEach(function (r) { sel.cols.forEach(function (c) { var td = cell(r, c); if (td) td.classList.add('is-sel'); }); });
      ribbonEl.querySelectorAll('button[data-k]').forEach(function (b) { if (b.dataset.k && b.dataset.v) b.setAttribute('aria-pressed', String(String(f[b.dataset.k] || '') === b.dataset.v)); });
      numSel.value = f.num || '';
    }
    function cell(r, c) { return scroll.querySelector('td[data-r="' + r + '"][data-c="' + c + '"]'); }
    function focusCell(r, c) {
      var td = cell(r, c); if (!td) return;
      var old = scroll.querySelector('td[tabindex="0"]'); if (old) old.tabIndex = -1;
      cur = [r, c]; td.tabIndex = 0; td.focus({ preventScroll: false });
    }
    function set(r, c, v) { var col = table.columns[c]; if (!col || col.readOnly || !table.rows[r]) return; change(function () { table.rows[r][col.key] = v; }); }
    function edit(r, c, typedText) {
      var col = table.columns[c], td = cell(r, c);
      if (!td || readOnly || editing || col.readOnly) return;
      if (col.type === 'check') { set(r, c, /^(true|yes|1)$/i.test(table.rows[r][col.key]) ? 'false' : 'true'); focusCell(r, c); return; }
      var raw = table.rows[r][col.key], input;
      if (col.type === 'choice' && col.choices.length) {
        input = el('select'); [''].concat(col.choices).forEach(function (v) { var o = el('option', null, v); o.value = v; input.append(o); }); input.value = raw;
      } else {
        input = el('input'); input.type = col.type === 'date' && raw.charAt(0) !== '=' && typedText == null ? 'date' : 'text';
        if (col.type === 'number') input.inputMode = 'decimal';
        input.value = typedText != null ? typedText : raw;
      }
      input.setAttribute('aria-label', col.name + ', row ' + (r + 1));
      editing = input; td.textContent = ''; td.append(input); input.focus(); if (typedText == null && input.select) input.select();
      var done = false;
      function end(keep, dr, dc) {
        if (done) return; done = true; editing = null;
        var v = input.value;
        if (keep && v !== raw) set(r, c, v); else render();
        if (dr != null) focusCell(Math.max(0, Math.min(table.rows.length - 1, r + dr)), Math.max(0, Math.min(table.columns.length - 1, c + dc)));
      }
      input.addEventListener('keydown', function (e) {
        e.stopPropagation(); if (e.isComposing) return;
        if (e.key === 'Enter') { e.preventDefault(); end(true, 1, 0); }
        else if (e.key === 'Escape') { e.preventDefault(); end(false, 0, 0); }
        else if (e.key === 'Tab') { e.preventDefault(); end(true, 0, e.shiftKey ? -1 : 1); }
      });
      input.addEventListener('blur', function () { end(true); });
    }
    var was = null; /* the cell that already had focus when the press began: pressing it again edits */
    scroll.addEventListener('mousedown', function () { was = document.activeElement; });
    scroll.addEventListener('click', function (e) {
      var td = e.target.closest('td[data-r]'); if (!td || editing) return;
      var r = Number(td.dataset.r), c = Number(td.dataset.c), again = was === td;
      if (e.shiftKey) { if (!anchor) anchor = cur.slice(); focusCell(r, c); mark(); return; }
      anchor = null; focusCell(r, c); mark(); if (again || table.columns[c].type === 'check') edit(r, c);
    });
    scroll.addEventListener('focusin', function (e) { var td = e.target.closest('td[data-r]'); if (td) cur = [Number(td.dataset.r), Number(td.dataset.c)]; });
    scroll.addEventListener('dblclick', function (e) { var td = e.target.closest('td[data-r]'); if (td) edit(Number(td.dataset.r), Number(td.dataset.c)); });
    scroll.addEventListener('keydown', function (e) {
      var td = e.target.closest('td[data-r]'); if (!td || editing) return;
      var r = Number(td.dataset.r), c = Number(td.dataset.c), k = e.key, used = true, mod = e.ctrlKey || e.metaKey;
      if (mod && k.toLowerCase() === 'z') back();
      else if (mod) return;
      else if (/^Arrow/.test(k)) {
        var ids = view(), i = ids.indexOf(r);
        if (!e.shiftKey) anchor = null; else if (!anchor) anchor = [r, c];
        if (k === 'ArrowUp' && i > 0) focusCell(ids[i - 1], c); else if (k === 'ArrowDown' && i < ids.length - 1) focusCell(ids[i + 1], c); else if (k === 'ArrowLeft') focusCell(r, c - 1); else if (k === 'ArrowRight') focusCell(r, c + 1);
        mark();
      }
      else if (k === 'Enter' || k === 'F2') edit(r, c);
      else if (k === 'Delete' || k === 'Backspace') { var sel = range(); change(function () { sel.rows.forEach(function (ri) { sel.cols.forEach(function (ci) { var col = table.columns[ci]; if (col && !col.readOnly && table.rows[ri]) table.rows[ri][col.key] = ''; }); }); }); }
      else if (k === ' ' && table.columns[c].type === 'check') edit(r, c);
      else if (k.length === 1) edit(r, c, k);
      else used = false;
      if (used) e.preventDefault();
    });
    /* a block copied from a spreadsheet fills from the selected cell */
    scroll.addEventListener('paste', function (e) {
      var td = e.target.closest('td[data-r]'), text = e.clipboardData && e.clipboardData.getData('text/plain');
      if (!td || editing || readOnly || !text) return;
      e.preventDefault();
      var block = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map(function (l) { return l.split('\t'); }), r0 = Number(td.dataset.r), c0 = Number(td.dataset.c);
      change(function () {
        block.forEach(function (line, i) {
          if (r0 + i >= MAXR) return;
          if (!table.rows[r0 + i]) { var row = { id: newId('r') }; table.columns.forEach(function (c) { row[c.key] = ''; }); table.rows.push(row); }
          line.forEach(function (v, j) { var col = table.columns[c0 + j]; if (col && !col.readOnly) table.rows[r0 + i][col.key] = v; });
        });
      });
    });
    function columnPanel(i) {
      var c = table.columns[i]; if (!c) return;
      side.textContent = ''; side.hidden = false; side.setAttribute('role', 'group'); side.setAttribute('aria-label', 'Column ' + colName(i));
      function pick(label, list, val, fn) { var s = el('select', 'lg-mm-btn'); s.setAttribute('aria-label', label); list.forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; s.append(o); }); s.value = val; s.addEventListener('change', function () { fn(s.value); columnPanel(i); }); return s; }
      var n = el('input', 'lg-wb-name'); n.value = c.name; n.maxLength = 100; n.setAttribute('aria-label', 'Column name'); n.disabled = !!source;
      n.addEventListener('change', function () { change(function () { table.columns[i].name = n.value; }); });
      var type = pick('Column type', TYPES, c.type, function (v) { change(function () { table.columns[i].type = v; if (v === 'choice') table.columns[i].choices = Array.from(new Set(table.rows.map(function (r) { return r[c.key]; }).filter(Boolean))); }); });
      type.disabled = !!source;
      side.append(n, type, pick('Column total', TOTALS, c.total || '', function (v) { change(function () { if (v) table.columns[i].total = v; else delete table.columns[i].total; }); }));
      if (c.type === 'choice' && !source) {
        var ch = el('input', 'lg-wb-name'); ch.value = c.choices.join(', '); ch.setAttribute('aria-label', 'Choices, separated by commas');
        ch.addEventListener('change', function () { change(function () { table.columns[i].choices = ch.value.split(',').map(function (v) { return v.trim(); }).filter(Boolean); }); });
        side.append(ch);
      }
      if (!source) side.append(button('Delete column ' + c.name, 'Delete column', function () { side.hidden = true; change(function () { table.columns.splice(i, 1); }); }));
      side.append(button('Close', '\u2715', function () { side.hidden = true; focusCell(cur[0], i); }));
    }
    name.addEventListener('change', function () { change(function () { table.name = name.value; }); });
    function replace(next) { change(function () { next.id = table.id; table = next; }); }
    function importFile(f) {
      if (!f || readOnly || source) return;
      if (f.size > 5e6) { say('The file is over 5 MB.'); return; }
      var title = f.name.replace(/\.\w+$/, '');
      var job = /\.xlsx$/i.test(f.name) ? f.arrayBuffer().then(function (b) { return fromXLSX(b, title); }) : f.text().then(function (s) { return fromCSV(s, title); });
      job.then(function (t) { replace(t); say(t.rows.length + ' rows imported. Undo restores the old table.'); }, function (e) { say('This could not be read: ' + e.message); });
    }
    file.addEventListener('change', function () { importFile(file.files[0]); });
    function csvText() {
      var cells = shown(table), keys = table.columns.map(function (c) { return c.name; });
      var rows = cells.map(function (r) { var o = {}; keys.forEach(function (k, i) { o['c' + i] = r[i] === '\u2713' ? 'true' : r[i]; }); return o; });
      var head = D.csv(keys.map(function (k, i) { return 'h' + i; }), [keys.reduce(function (o, k, i) { o['h' + i] = k; return o; }, {})]).split('\r\n')[1];
      var body = D.csv(keys.map(function (k, i) { return 'c' + i; }), rows);
      return head + body.slice(body.indexOf('\r\n'));
    }
    function exportCSV() { var u = URL.createObjectURL(new Blob([csvText()], { type: 'text/csv' })), a = el('a'); a.href = u; a.download = table.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); }
    function watch() { if (stop) stop(); stop = LG.tables.watch(table.id, function (t) { if (mine) return; if (!rootEl.isConnected) { stop(); return; } table = t; if (!editing) render(); }); }
    function setTable(t) { table = clean(t); undo.length = 0; side.hidden = true; watch(); publish(); render(); }
    function load() {
      say('Loading\u2026');
      return source.load().then(function (d) {
        d.columns.forEach(function (c) { var old = table.columns.filter(function (x) { return x.key === c.key; })[0]; if (old) { if (old.w) c.w = old.w; if (old.total) c.total = old.total; } });
        setTable({ id: table.id, name: table.name, fmt: table.fmt, columns: d.columns, rows: d.rows, source: { kind: source.kind, name: source.name } });
        say(source.more ? 'Showing the first ' + d.rows.length + ' rows of ' + source.name + '. The rest are not loaded.' : 'Loaded from ' + source.name);
      }, function (e) { say('Could not load: ' + e.message); });
    }
    var start = opts.table || (opts.tableId && LG.tables.get(opts.tableId)) || { id: opts.tableId, name: source ? source.name : 'Table', columns: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], rows: [{}, {}, {}] };
    setTable(start);
    var ready = source ? load() : Promise.resolve();

    /* by row id and column key, for views such as the list widget */
    function setValue(id, key, v) { change(function () { table.rows.forEach(function (r) { if (r.id === id && key !== 'id' && Object.prototype.hasOwnProperty.call(r, key)) r[key] = v; }); }); }
    function addValues(values) { change(function () { if (table.rows.length >= MAXR) return; var row = { id: newId('r') }; table.columns.forEach(function (c) { row[c.key] = values[c.key] == null ? '' : String(values[c.key]); }); table.rows.push(row); }); }
    return (host.__lgSheet = { set: setValue, add: addValues, apply: function (fn) { change(function () { fn(table); }); }, el: rootEl, ready: ready, table: function () { return copy(table); }, setTable: setTable, importFile: importFile, csv: csvText, saved: function () { return queue; }, focus: function () { focusCell(cur[0], cur[1]); } });
  };
})();
