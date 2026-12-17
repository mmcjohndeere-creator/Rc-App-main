/* Local presentation/navigation only; all authentication, permissions,
 * stock, form validation, OTP, and persistence remain with the web app. */
(function (module) {
  'use strict';
  if (location.origin !== 'https://app.makroomotors.com' ||
      !['entry', 'challan', 'pdi', 'status', 'stock', 'account', 'home'].includes(module) ||
      window.__makrooAndroidWorkspace) return;

  const shell = document.getElementById('workspace-shell');
  if (!shell) return; // e.g. maintenance page; do not bypass it.
  window.__makrooAndroidWorkspace = true;
  let selected = false;

  const style = document.createElement('style');
  style.id = 'makroo-android-presentation';
  const directModule = module !== 'home';
  style.textContent = (directModule ? '#sidebar,#menu{display:none!important}' +
    '#workspace-shell{grid-template-columns:minmax(0,1fr)!important}' : '') +
    'main{min-width:0;max-width:100%;background:#f2f6f4}' +
    '#workspace-shell main :is(input:not([type=checkbox]):not([type=radio]),select,textarea){border-radius:10px;border-color:#c7d8cf}' +
    '#workspace-shell main :is(button,input[type=submit]){border-radius:9px;min-height:38px}' +
    '#workspace-shell main :is(h1,h2,h3){color:#14392c;letter-spacing:-.02em}' +
    '#workspace-shell main :is(.panel,.card){border-radius:14px;border-color:#dce7df;box-shadow:0 2px 10px #15372a0b}' +
    '#workspace-shell main table{border-spacing:0}' +
    '#workspace-shell main :focus-visible{outline:2px solid #28734e;outline-offset:2px}' +
    '.makroo-hydraulic-photo{display:flex;flex-direction:column;gap:8px;border:1px solid #d0dfd5;border-radius:12px;padding:12px;margin:10px 0;background:#f4faf6}' +
    '.makroo-hydraulic-photo label{font-weight:650;color:#14392c}' +
    '.makroo-hydraulic-photo small{color:#526759}';
  document.head.appendChild(style);

  // Login, including its current OTP and temporary-password flow, is owned by
  // the server UI. Navigate only after its authenticated shell becomes visible.
  function openModuleWhenReady() {
    if (shell.hidden) { selected = false; return; }
    if (selected) return;
    if (module === 'account') {
      if (typeof window.MakrooWorkspaceFiles?.accountReady !== 'function') return;
      selected = true;
      window.MakrooWorkspaceFiles.accountReady();
      return;
    }
    if (module === 'home') { selected = true; return; }
    const target = document.querySelector('#navigation button[data-view="' + module + '"]');
    if (!target || target.hidden || target.disabled) return;
    selected = true;
    target.click();
  }
  new MutationObserver(openModuleWhenReady).observe(shell, {attributes:true,attributeFilter:['hidden']});
  openModuleWhenReady();

  // The server still validates the identifier, password, OTP and account
  // state. Only update the sign-in field's presentation, not its submission.
  const login = document.querySelector('#signin-form input[name="login"]');
  if (login) {
    login.placeholder = 'Username / mobile / email';
    login.maxLength = 254;
    login.setAttribute('autocomplete','username');
    const label = login.closest('label');
    if (label) {
      for (const child of label.childNodes) {
        if (child.nodeType === 3 && /username/i.test(child.textContent)) {
          child.textContent = 'Username / Mobile / Email ';
        }
      }
    }
    login.setAttribute('aria-label','Username, mobile number or email');
  }


  // Ask the native shell not to refresh while an editor or dialog is open.
  window.makrooAndroidHasDraft = function () {
    if (shell.hidden) return false;
    return ['entry-form','challan-form','pdi-form','stock-form','stock-upload-form','stock-edit-form'].some(function(id) {
      const form = document.getElementById(id);
      return form && !form.hidden && form.getClientRects().length > 0;
    }) || !!document.querySelector('dialog[open]');
  };

  // Extend the existing PDI photo map only when its original form and
  // file inputs are available. The web submit/validation/OTP path stays intact.
  function installHydraulicPhoto() {
    const form = document.getElementById('pdi-form');
    if (!form?.elements || typeof pdiPhotoLabels === 'undefined' ||
        !pdiPhotoLabels || !Object.isExtensible(pdiPhotoLabels)) return;
    const key = 'hydraulicOilPhoto';
    if (form.elements.namedItem(key)) {
      pdiPhotoLabels[key] = 'Hydraulic oil level photo';
      return;
    }
    const anchor = form.elements.namedItem('batteryPhoto');
    if (!anchor?.parentNode || !anchor.files) return;
    const container = document.createElement('div');
    container.className = 'makroo-hydraulic-photo';
    const label = document.createElement('label');
    label.htmlFor = 'makroo-hydraulic-oil-photo';
    label.textContent = 'Hydraulic Oil Level Photo';
    const input = document.createElement('input');
    input.id = label.htmlFor;
    input.name = key;
    input.type = 'file';
    input.accept = 'image/*';
    const hint = document.createElement('small');
    hint.textContent = 'Existing photo saved. Select a new photo only to replace it.';
    hint.dataset.pdiExistingPhoto = key;
    hint.hidden = true;
    container.append(label,input,hint);
    // Keep the input inside the PDI form, alongside its existing photos.
    const block = anchor.closest('label') || anchor.parentNode;
    block.insertAdjacentElement('afterend',container);
    if (form.elements.namedItem(key) === input) pdiPhotoLabels[key] = 'Hydraulic oil level photo';
    else container.remove();
  }
  installHydraulicPhoto();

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
