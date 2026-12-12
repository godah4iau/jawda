// منصة ملفات المقررات — عارض الملفات داخل المتصفح (للحاسوب والجوال)
// يعرض PDF صفحةً صفحة، والصور كما هي، مع زر «تنزيل» للملف الأصلي.
(function () {
  'use strict';
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var loading = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = PDFJS;
      s.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER; resolve(); };
      s.onerror = function () { loading = null; reject(new Error('تعذّر تحميل أداة العرض. تأكد من الاتصال ثم أعد المحاولة.')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function saveFile(b64, name, mime) {
    var blob = new Blob([b64ToBytes(b64)], { type: mime || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name || 'file';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function close() {
    var v = document.getElementById('fileViewer');
    if (v) v.remove();
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
  }
  function onKey(e) { if (e.key === 'Escape') close(); }

  // opts: { name, getView: () => Promise<رد السكربت>, download: () => Promise }
  async function open(opts) {
    close();
    var root = document.createElement('div');
    root.id = 'fileViewer';
    root.className = 'viewer';
    root.innerHTML =
      '<div class="viewer-bar">' +
        '<span class="viewer-name">' + esc(opts.name) + '</span>' +
        '<button class="btn-sm" id="fvDl">تنزيل</button>' +
        '<button class="btn-sm" id="fvClose">إغلاق ✕</button>' +
      '</div>' +
      '<div class="viewer-body" id="fvBody"><div class="viewer-msg"><span class="spinner"></span> جارٍ تجهيز العرض...</div></div>';
    document.body.appendChild(root);
    document.body.style.overflow = 'hidden';
    document.getElementById('fvClose').onclick = close;
    document.addEventListener('keydown', onKey);
    var dl = document.getElementById('fvDl');
    dl.onclick = async function () {
      dl.disabled = true;
      try { await opts.download(); } finally { dl.disabled = false; }
    };

    var body = document.getElementById('fvBody');
    try {
      var r = await opts.getView();
      if (!document.getElementById('fileViewer')) return;
      if (!r || !r.ok) throw new Error((r && r.error) || 'تعذّر عرض الملف.');
      if (r.viewable === false) {
        body.innerHTML = '<div class="viewer-msg">لا يمكن عرض هذا النوع من الملفات في المتصفح، فاضغط «تنزيل».</div>';
        return;
      }
      var bytes = b64ToBytes(r.data);
      if (/^image\//.test(r.mime_type || '')) {
        var url = URL.createObjectURL(new Blob([bytes], { type: r.mime_type }));
        body.innerHTML = '<img class="viewer-page" src="' + url + '" alt="">';
        return;
      }
      var note = r.converted ? '<div class="viewer-note">هذه معاينة للملف بعد تحويله إلى PDF، وقد يختلف شكلها قليلًا عن الأصل.</div>' : '';

      // إن كان في المتصفح قارئ PDF فهو أدق في عرض الخط العربي
      if (navigator.pdfViewerEnabled) {
        var purl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        body.classList.add('viewer-native');
        body.innerHTML = note + '<iframe class="viewer-frame" src="' + purl + '" title="عرض الملف"></iframe>';
        return;
      }

      // وإلا (بعض جوالات أندرويد) نرسم الصفحات بأنفسنا
      await loadPdfJs();
      var pdf = await window.pdfjsLib.getDocument({
        data: bytes,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/', cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/standard_fonts/'
      }).promise;
      body.innerHTML = note;
      var width = Math.min(body.clientWidth - 24, 1000);
      var ratio = window.devicePixelRatio || 1;
      for (var i = 1; i <= pdf.numPages; i++) {
        if (!document.getElementById('fileViewer')) return;
        var page = await pdf.getPage(i);
        var base = page.getViewport({ scale: 1 });
        var vp = page.getViewport({ scale: (width / base.width) * ratio });
        var canvas = document.createElement('canvas');
        canvas.className = 'viewer-page';
        canvas.width = vp.width; canvas.height = vp.height;
        canvas.style.width = Math.round(vp.width / ratio) + 'px';
        body.appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
      }
    } catch (e) {
      if (document.getElementById('fileViewer')) {
        body.innerHTML = '<div class="viewer-msg err">' + esc(e.message || 'تعذّر عرض الملف.') + '<br>يمكنك تنزيله بزر «تنزيل».</div>';
      }
    }
  }

  window.FileViewer = { open: open, close: close, saveFile: saveFile };
})();
