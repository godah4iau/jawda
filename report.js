// تقرير المقرر: عرضه للقراءة، وصفحة الطباعة. يستعمله صفحة الأستاذ ولوحة الإدارة معًا
(function () {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const STATUS = {
    none: ['لم يُكتب بعد', 'b-opt'], draft: ['مسودة لم تُرسل', 'b-part'], submitted: ['أُرسل، وينتظر المراجعة', 'b-info'],
    approved: ['معتمد ✓', 'b-gold'], changes: ['يحتاج تعديلًا', 'b-miss']
  };
  function badge(st) { const s = STATUS[st || 'none'] || STATUS.none; return '<span class="badge ' + s[1] + '">' + s[0] + '</span>'; }

  // بيانات الرأس التي تُملأ تلقائيًّا
  const HEAD = [['course', 'اسم المقرر'], ['code', 'رمز المقرر'], ['department', 'القسم العلمي'], ['program', 'البرنامج الأكاديمي'],
    ['college', 'الكلية'], ['institution', 'المؤسسة'], ['term', 'الفصل الدراسي'], ['teacher', 'أستاذ المقرر'], ['coordinator', 'منسق المقرر'], ['sections', 'الشعب']];
  function headHtml(a) {
    return '<table class="rp-head">' + HEAD.filter(h => a[h[0]]).map(h =>
      '<tr><th>' + h[1] + '</th><td>' + esc(a[h[0]]) + '</td></tr>').join('') + '</table>';
  }
  function rowsOf(v) { return Array.isArray(v) ? v.filter(r => Array.isArray(r) && r.some(x => String(x || '').trim())) : []; }
  function sectionView(s, v) {
    let body;
    if (s.type === 'table') {
      const rows = rowsOf(v);
      body = rows.length ? '<table class="rp-table"><thead><tr>' + s.columns.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
        rows.map(r => '<tr>' + s.columns.map((c, i) => '<td>' + esc(r[i] || '') + '</td>').join('') + '</tr>').join('') + '</tbody></table>'
        : '<p class="muted">لا يوجد.</p>';
    } else if (s.type === 'grades') {
      const g = v || {}, ks = Object.keys(g).filter(k => String(g[k]).trim() !== '');
      body = ks.length ? '<table class="rp-table"><tr>' + ks.map(k => '<th>' + esc(k) + '</th>').join('') + '</tr><tr>' + ks.map(k => '<td>' + esc(g[k]) + '</td>').join('') + '</tr></table>' : '<p class="muted">لم يُكتب.</p>';
    } else if (s.type === 'clo') {
      const L = (v || []).filter(c => c && (c.code || c.text));
      body = L.length ? '<table class="rp-table"><thead><tr><th>الرمز</th><th>الناتج</th><th>المستهدف</th><th>الفعلي</th></tr></thead><tbody>' +
        L.map(c => '<tr><td>' + esc(c.code || '') + '</td><td>' + esc(c.text || '') + '</td><td>' + esc(c.target || '') + '</td><td>' + esc(c.actual || '') + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">لم يُكتب.</p>';
    } else {
      body = String(v || '').trim() ? '<div class="rp-text">' + esc(v) + '</div>' : '<p class="muted">لم يُكتب.</p>';
    }
    return '<section class="rp-sec"><h3>' + (s.no ? '<span class="rp-no">' + esc(s.no) + '</span> ' : '') + esc(s.title) + '</h3>' + body + '</section>';
  }
  // عرض التقرير كاملًا للقراءة
  function view(p) {
    const data = (p.report && p.report.data) || {};
    return headHtml(p.auto || {}) + (p.sections || []).map(s => sectionView(s, data[s.key])).join('');
  }
  // صفحة مستقلة للطباعة أو الحفظ PDF
  function print(p) {
    const a = p.auto || {};
    const html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>تقرير المقرر — ' + esc(a.course) + ' — ' + esc(a.teacher) + '</title>' +
      '<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&display=swap" rel="stylesheet">' +
      '<style>@page{size:A4;margin:14mm}body{font-family:"IBM Plex Sans Arabic",Tahoma,sans-serif;color:#1d2b26;font-size:12.5px;line-height:1.8;margin:0}' +
      'h1{font-size:20px;color:#3f6b5a;margin:0 0 10px}h3{font-size:14px;color:#3f6b5a;margin:16px 0 6px;border-right:4px solid #b9cfc2;padding-right:8px}' +
      'table{width:100%;border-collapse:collapse;margin:4px 0}th,td{border:1px solid #cfd8d2;padding:5px 7px;text-align:right;vertical-align:top}' +
      '.rp-head th{width:28%;background:#eef3ef}.rp-table th{background:#3f6b5a;color:#fff;font-weight:600}.rp-text{white-space:pre-line}.muted{color:#7a837d}' +
      '.rp-no{color:#8a6a28}.tools{text-align:center;margin:10px}@media print{.tools{display:none}}</style></head><body>' +
      '<div class="tools"><button onclick="print()">طباعة أو حفظ PDF</button></div>' +
      '<h1>تقرير المقرر</h1>' + view(p) +
      (p.report && p.report.status === 'approved' ? '<p class="muted">اعتمده: ' + esc(p.report.reviewed_by || '') + '</p>' : '') +
      '</body></html>';
    const w = window.open('', '_blank');
    if (!w) { alert('اسمح للمتصفح بفتح النوافذ المنبثقة، ثم أعد المحاولة.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }
  window.Report = { STATUS: STATUS, badge: badge, headHtml: headHtml, view: view, print: print, rowsOf: rowsOf, esc: esc };
})();
