/* Local presentation/navigation only; all authentication, permissions,
 * stock, form validation, OTP, and persistence remain with the web app. */
(function (module) {
  'use strict';
  if (location.origin !== 'https://app.makroomotors.com' ||
      !['entry', 'challan', 'pdi', 'status'].includes(module) ||
      window.__makrooAndroidWorkspace) return;

  const shell = document.getElementById('workspace-shell');
  if (!shell) return; // e.g. maintenance page; do not bypass it.
  window.__makrooAndroidWorkspace = true;
  let selected = false;

  const style = document.createElement('style');
  style.id = 'makroo-android-presentation';
  style.textContent = '#sidebar,#menu{display:none!important}' +
    '#workspace-shell{grid-template-columns:minmax(0,1fr)!important}' +
    'main{min-width:0;max-width:100%}';
  document.head.appendChild(style);

  // Login, including its current OTP and temporary-password flow, is owned by
  // the server UI. Navigate only after its authenticated shell becomes visible.
  function openModuleWhenReady() {
    if (shell.hidden) { selected = false; return; }
    if (selected) return;
    const target = document.querySelector('#navigation button[data-view="' + module + '"]');
    if (!target || target.hidden || target.disabled) return;
    selected = true;
    target.click();
  }
  new MutationObserver(openModuleWhenReady).observe(shell, {attributes:true,attributeFilter:['hidden']});
  openModuleWhenReady();

  // Ask the native shell not to refresh while an editor or dialog is open.
  window.makrooAndroidHasDraft = function () {
    if (shell.hidden) return false;
    return ['entry-form','challan-form','pdi-form'].some(function(id) {
      const form = document.getElementById(id);
      return form && !form.hidden && form.getClientRects().length > 0;
    }) || !!document.querySelector('dialog[open]');
  };

  // Keep the existing web PDF generator and approval checks. The shared
  // downloadWorkspacePdf function receives the finished PDF before the web
  // app creates (and soon revokes) a temporary browser-only blob URL.
  const maxPdfBytes = 24 * 1024 * 1024;
  function bridgeReady() {
    return !shell.hidden && typeof window.MakrooWorkspaceFiles?.savePdf === 'function';
  }

  function reportPdfError() {
    const bridge = window.MakrooWorkspaceFiles;
    if (typeof bridge?.pdfError === 'function') bridge.pdfError();
    else window.alert('Unable to download PDF. Please try again.');
  }

  function transferPdf(blob, filename) {
    const mime = (blob.type || '').split(';')[0].toLowerCase();
    if (!blob.size || blob.size > maxPdfBytes ||
        (mime && mime !== 'application/pdf' && mime !== 'application/octet-stream')) {
      return Promise.reject(new Error('Invalid or oversized PDF'));
    }
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        const result = String(reader.result);
        const comma = result.indexOf(',');
        if (comma < 0 || !result.substring(0, comma).endsWith(';base64')) {
          reject(new Error('Unable to encode PDF'));
        } else {
          resolve(result.substring(comma + 1));
        }
      };
      reader.onerror = reject;
      reader.onabort = reject;
      reader.readAsDataURL(blob);
    }).then(function (encoded) {
      if (!bridgeReady()) throw new Error('Workspace is no longer active');
      window.MakrooWorkspaceFiles.savePdf(filename, encoded);
    });
  }

  const originalDownload = window.downloadWorkspacePdf;
  if (typeof originalDownload === 'function') {
    window.downloadWorkspacePdf = function (pdf, filename) {
      if (!bridgeReady() || typeof filename !== 'string' || !/\.pdf$/i.test(filename)) {
        return originalDownload.apply(this, arguments);
      }
      // The same Blob constructor used by the web app preserves its exact
      // generated document bytes, including photos and verification details.
      try {
        return transferPdf(new Blob([pdf], {type:'application/pdf'}), filename)
          .catch(reportPdfError);
      } catch (_) {
        reportPdfError();
      }
    };
  }

  // Fallback for other PDF-producing controls and future web UI updates.
  // Only local same-origin blobs or explicit PDF data URLs are accepted.
  function isLocalPdfUrl(url) {
    return typeof url === 'string' &&
      (url.startsWith('blob:https://app.makroomotors.com/') ||
       /^data:application\/pdf(?:;[^,]*)?,/i.test(url));
  }

  window.makrooAndroidDownloadPdf = function (url, filename) {
    if (!bridgeReady() || !isLocalPdfUrl(url) ||
        typeof filename !== 'string' || !/\.pdf$/i.test(filename)) return false;
    fetch(url).then(function (response) {
      if (!response.ok) throw new Error('Unable to read PDF');
      return response.blob();
    }).then(function (blob) {
      return transferPdf(blob, filename);
    }).catch(reportPdfError);
    return true;
  };

  document.addEventListener('click', function (event) {
    const link = event.target.closest && event.target.closest('a[download]');
    if (!link || !window.makrooAndroidDownloadPdf(link.href, link.download || '')) return;
    event.preventDefault();
  }, true);
})(__MAKROO_MODULE__);
