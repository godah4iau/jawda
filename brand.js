// هوية المنصة: الاسم والوصف والجهة تُقرأ من الإعدادات (تُعدَّل من لوحة الإدارة)
(async function () {
  try {
    var C = window.APP_CONFIG;
    var r = await fetch(C.SUPABASE_URL + '/rest/v1/rpc/public_brand', {
      method: 'POST', headers: { apikey: C.SUPABASE_KEY, 'Content-Type': 'application/json' }, body: '{}'
    });
    if (!r.ok) return;
    var b = await r.json() || {};
    var set = function (id, v) { var el = document.getElementById(id); if (el && v != null) el.textContent = v; };
    set('title', b.platform_title);
    if (!document.body.dataset.fixedTag) set('tag', b.platform_tagline);
    set('org', b.platform_org);
    var name = b.platform_title || 'نسق';
    document.title = (document.body.dataset.prefix || '') + name + (b.platform_tagline ? ' — ' + b.platform_tagline : '');
  } catch (e) { /* يبقى النص الافتراضي */ }
})();
