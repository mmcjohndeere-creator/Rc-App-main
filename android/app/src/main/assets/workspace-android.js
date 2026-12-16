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

  // Normal PDF creation remains the web app's existing function. Android
  // WebView cannot use a browser blob download directly, so transfer the
  // already-generated PDF to an explicit native Save As picker.
  document.addEventListener('click', function (event) {
    const link = event.target.closest && event.target.closest('a[download]');
    if (!link || !link.href.startsWith('blob:https://app.makroomotors.com/') ||
        !/\.pdf$/i.test(link.download || '') || !window.MakrooWorkspaceFiles) return;
    event.preventDefault();
    fetch(link.href).then(function (response) { return response.blob(); }).then(function (blob) {
      if (blob.size > 24 * 1024 * 1024 || blob.type !== 'application/pdf') throw new Error('Unsupported PDF');
      return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result).split(',')[1]); };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }).then(function (encoded) {
      window.MakrooWorkspaceFiles.savePdf(link.download, encoded);
    }).catch(function () { window.alert('Unable to prepare PDF. Please try again.'); });
  }, true);
})(__MAKROO_MODULE__);
