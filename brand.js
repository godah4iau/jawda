// هوية المنصة والعدّاد: الاسم والوصف والجهة والموعد النهائي تُقرأ من الإعدادات (تُعدَّل من لوحة الإدارة)
(function () {
  var C = window.APP_CONFIG;

  // التاريخ بالهجري (أم القرى) والميلادي
  function fmtDeadline(end) {
    var opt = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' };
    var h = '', g = '';
    try { h = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', opt).format(end).replace(/\s*هـ$/, '') + 'هـ'; } catch (e) {}
    try { g = new Intl.DateTimeFormat('ar-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(end) + 'م'; } catch (e) {}
    return h + (h && g ? ' — الموافق ' : '') + g;
  }

  var timer = null;
  function drawCountdown(b) {
    var box = document.getElementById('deadlineBar');
    if (!box) return;
    if (b.deadline_show === false || !b.deadline) { box.innerHTML = ''; return; }
    var end = new Date(String(b.deadline) + 'T23:59:59+03:00');
    if (isNaN(end)) { box.innerHTML = ''; return; }
    var label = b.deadline_label || 'آخر موعد للتسليم';
    function tick() {
      var ms = end - new Date();
      var html;
      if (ms <= 0) {
        var cls = 'deadline over';
        html = '<div class="dl-text"><b>' + esc(label) + '</b><span>' + fmtDeadline(end) + '</span></div>' +
               '<div class="dl-over">انتهى الموعد</div>';
      } else {
        var d = Math.floor(ms / 864e5), hr = Math.floor(ms % 864e5 / 36e5), mi = Math.floor(ms % 36e5 / 6e4);
        var cls = 'deadline' + (d < 7 ? ' near' : '');
        html = '<div class="dl-text"><b>' + esc(label) + '</b><span>' + fmtDeadline(end) + '</span></div>' +
               '<div class="dl-count">' + unit(d, 'يوم') + unit(hr, 'ساعة') + unit(mi, 'دقيقة') + '</div>';
      }
      box.innerHTML = '<div class="' + cls + '">' + html + '</div>';
    }
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 30000);
  }
  function unit(n, w) { return '<div class="dl-unit"><b>' + n + '</b><small>' + w + '</small></div>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  (async function () {
    try {
      var r = await fetch(C.SUPABASE_URL + '/rest/v1/rpc/public_brand', {
        method: 'POST', headers: { apikey: C.SUPABASE_KEY, 'Content-Type': 'application/json' }, body: '{}'
      });
      if (!r.ok) return;
      var b = await r.json() || {};
      window.BRAND = b;
      var set = function (id, v) { var el = document.getElementById(id); if (el && v != null) el.textContent = v; };
      set('title', b.platform_title);
      if (!document.body.dataset.fixedTag) set('tag', b.platform_tagline);
      set('org', b.platform_org);
      var name = b.platform_title || 'نسق';
      document.title = (document.body.dataset.prefix || '') + name + (b.platform_tagline ? ' — ' + b.platform_tagline : '');
      drawCountdown(b);
    } catch (e) { /* يبقى النص الافتراضي */ }
  })();

  window.Brand = { drawCountdown: drawCountdown, fmtDeadline: fmtDeadline };
})();
