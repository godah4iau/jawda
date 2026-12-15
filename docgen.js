// إنشاء ملف تقرير المقرر (Word) على النموذج TP-154 من بيانات المنصة
(function () {
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const GRADES = ['أ+', 'أ', 'ب+', 'ب', 'ج+', 'ج', 'د+', 'د', 'هـ'];
  const PASS = ['أ+', 'أ', 'ب+', 'ب', 'ج+', 'ج', 'د+', 'د'];
  const DOMAINS = [['1', 'المعرفة والفهم'], ['2', 'المهارات'], ['3', 'القيم والاستقلالية والمسؤولية']];

  // حساب الأعداد والنسب من عدد الطلاب في كل تقدير
  function calc(g) {
    g = g || {};
    const n = k => Math.max(0, parseInt(g[k], 10) || 0);
    const passed = PASS.reduce((s, k) => s + n(k), 0);
    const failed = n('هـ');
    const finished = passed + failed;
    const started = finished + n('محروم') + n('منسحب') + n('مستمر') + n('غير مكتمل');
    const counts = {};
    GRADES.concat(['محروم', 'مستمر', 'غير مكتمل']).forEach(k => counts[k] = n(k));
    counts['ناجح'] = passed; counts['راسب'] = failed; counts['منسحب'] = n('منسحب');
    const pct = {};
    Object.keys(counts).forEach(k => pct[k] = started ? Math.round(counts[k] * 100 / started) : 0);
    return { counts, pct, passed, failed, finished, started };
  }
  function fmtPct(v) { return Math.round(v) + '%'; }

  // ---------- أدوات XML ----------
  function kids(el, name) { return Array.from(el.childNodes).filter(n => n.nodeType === 1 && n.localName === name); }
  function all(el, name) { return Array.from(el.getElementsByTagNameNS(W, name)); }
  function text(el) { return all(el, 't').map(t => t.textContent).join(''); }
  function rows(tbl) { return kids(tbl, 'tr'); }
  function cells(tr) { return kids(tr, 'tc'); }
  // كتابة نص في خلية مع الإبقاء على تنسيق أول سطر فيها
  function setCell(tc, value) {
    const doc = tc.ownerDocument;
    const ps = kids(tc, 'p');
    const p = ps[0];
    ps.slice(1).forEach(x => tc.removeChild(x));
    const runs = kids(p, 'r');
    const rPr = runs.length && kids(runs[0], 'rPr')[0] ? kids(runs[0], 'rPr')[0].cloneNode(true) : null;
    Array.from(p.childNodes).forEach(ch => { if (ch.localName !== 'pPr') p.removeChild(ch); });
    String(value == null ? '' : value).split('\n').forEach((line, i) => {
      const r = doc.createElementNS(W, 'w:r');
      if (rPr) r.appendChild(rPr.cloneNode(true));
      if (i) r.appendChild(doc.createElementNS(W, 'w:br'));
      const t = doc.createElementNS(W, 'w:t');
      t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
      t.textContent = line;
      r.appendChild(t); p.appendChild(r);
    });
  }
  // استبدال عبارة داخل خلية ولو توزعت على أكثر من جزء
  function replaceIn(el, find, value) {
    const ts = all(el, 't');
    const full = ts.map(t => t.textContent).join('');
    const at = full.indexOf(find);
    if (at < 0) return false;
    let pos = 0, done = false;
    ts.forEach(t => {
      const s = t.textContent, a = pos, b = pos + s.length; pos = b;
      const from = Math.max(at, a), to = Math.min(at + find.length, b);
      if (from >= to) return;
      const before = s.slice(0, from - a), after = s.slice(to - a);
      t.textContent = before + (done ? '' : value) + after; done = true;
      t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
    });
    return true;
  }
  const norm = s => String(s || '').replace(/[\s\/()]/g, '');
  // ملء جدول ذي أعمدة: الصف الأول عناوين، وتُنسخ أسطر البيانات على مثال السطر الثاني
  function fillGrid(tbl, columns, data) {
    const rs = rows(tbl), head = cells(rs[0]).map(c => norm(text(c)));
    // صفوف العنوان قد تمتد سطرين (دمج عمودي)، فأول سطر بيانات هو أول سطر بلا دمج
    let start = 1;
    while (start < rs.length && cells(rs[start]).some(c => all(c, 'vMerge').length)) start++;
    const proto = rs[start];
    const list = (data || []).filter(r => Array.isArray(r) && r.some(x => String(x || '').trim()));
    rs.slice(start).forEach(r => tbl.removeChild(r));
    (list.length ? list : [columns.map(() => '')]).forEach(row => {
      const tr = proto.cloneNode(true);
      cells(tr).forEach((tc, i) => {
        const ci = columns.findIndex(c => norm(c) === head[i] || head[i].indexOf(norm(c).slice(0, 6)) === 0);
        setCell(tc, ci >= 0 ? (row[ci] || '') : '');
      });
      tbl.appendChild(tr);
    });
  }

  // ---------- الملء ----------
  async function build(p, data) {
    const zip = await JSZip.loadAsync(await (await fetch('tp154.docx?v=1')).arrayBuffer());
    const xml = await zip.file('word/document.xml').async('string');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const body = all(doc, 'body')[0];
    const tbls = kids(body, 'tbl');
    const a = p.auto || {}, meta = data.meta || {}, r = calc(data.grades);
    const tm = String(a.term || '');
    const year = (tm.match(/\d{4}\s*-\s*\d{4}\s*هـ?/) || [''])[0].replace(/\s/g, '');
    const term = tm.replace(year, '').replace(/^الفصل\s*/, '').replace(/[-—]\s*$/, '').trim();
    const today = (() => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); } catch (e) { return new Date().toLocaleDateString('ar'); } })();

    // 1) الرأس
    const head = tbls[0], H = rows(head);
    const put = (ri, label, value) => {
      const tc = cells(H[ri]).find(c => text(c).indexOf(label) !== -1);
      if (tc && !replaceIn(tc, 'اكتب هنا', value || '')) setCell(tc, label + ': ' + (value || ''));
    };
    put(0, 'اسم المقرر', a.course); put(0, 'رمز المقرر', a.code);
    put(1, 'القسم العلمي', a.department); put(1, 'البرنامج', a.program);
    put(2, 'الكلية', a.college); put(3, 'المؤسسة', a.institution);
    put(4, 'العام الدراسي', year); put(4, 'الفصل الدراسي', term || tm);
    put(5, 'أستاذ المقرر', meta.teacher || a.teacher); put(5, 'منسق المقرر', a.coordinator || '');
    put(6, 'عدد الشعب', meta.sections_count || '');
    const loc = cells(H[6]).find(c => text(c).indexOf('مكان تقديم') !== -1);
    if (loc) replaceIn(loc, '☐', '☒');
    put(7, 'بدأوا', String(r.started)); put(8, 'أنهوا', String(r.finished));
    put(9, 'تاريخ إعداد التقرير', today);

    // 2) توزيع التقديرات
    const gt = tbls[1], GR = rows(gt), labels = cells(GR[1]).map(c => text(c).trim());
    [2, 3].forEach(ri => cells(GR[ri]).forEach((tc, i) => {
      if (i === 0) return;
      const k = labels[i];
      if (!(k in r.counts)) return;
      setCell(tc, ri === 2 ? String(r.counts[k]) : fmtPct(r.pct[k]));
    }));

    // 3) النصوص
    setCell(cells(rows(tbls[2])[0])[0], data.results_comment || '');
    setCell(cells(rows(tbls[4])[0])[0], data.clo_recommendations || '');
    setCell(cells(rows(tbls[7])[0])[0], data.student_eval || '');

    // 4) نواتج التعلم: لكل مجال أسطره
    const ct = tbls[3], CR = rows(ct);
    const proto = CR[3];
    const clos = (data.clos || []).filter(c => c && (c.text || c.code));
    let anchor = null;
    CR.slice(2).forEach(tr => {
      const first = text(cells(tr)[0]).trim();
      const isDomain = /^[123]$/.test(first);
      if (isDomain) { anchor = first; return; }
      ct.removeChild(tr);
    });
    DOMAINS.forEach(([d]) => {
      const domRow = rows(ct).find(tr => text(cells(tr)[0]).trim() === d);
      const list = clos.filter(c => String(c.code || '').split('.')[0] === d);
      let after = domRow;
      (list.length ? list : [{ code: d + '.1' }]).forEach(c => {
        const tr = proto.cloneNode(true), cs = cells(tr);
        const vals = [c.code, c.text, c.plo, c.methods, c.target != null && c.target !== '' ? c.target + '%' : '', c.actual != null && c.actual !== '' ? c.actual + '%' : '', c.comment];
        cs.forEach((tc, i) => setCell(tc, vals[i] || ''));
        ct.insertBefore(tr, after.nextSibling); after = tr;
      });
    });

    // 5) الجداول
    const sec = k => (p.sections || []).find(s => s.key === k) || {};
    fillGrid(tbls[5], sec('uncovered').columns || [], data.uncovered);
    fillGrid(tbls[6], sec('prev_improvements').columns || [], data.prev_improvements);
    fillGrid(tbls[8], sec('dev_plan').columns || [], data.dev_plan);

    zip.file('word/document.xml', new XMLSerializer().serializeToString(doc));
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function fileName(p) {
    const a = p.auto || {};
    return ('تقرير المقرر - ' + (a.teacher || '') + ' - ' + (a.code || a.course || '')).replace(/[\\/:*?"<>|#&']/g, ' ').replace(/\s+/g, ' ').trim() + '.docx';
  }
  window.DocGen = { build, calc, fmtPct, fileName, GRADES, DOMAINS };
})();
