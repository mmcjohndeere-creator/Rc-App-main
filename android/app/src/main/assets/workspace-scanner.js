/* Android-only scan controls. The web workspace remains the sole source
 * of eligible tractors, approved challans and validation. */
(function () {
  'use strict';
  const shell = document.getElementById('workspace-shell');
  if (location.origin !== 'https://app.makroomotors.com' || !shell ||
      window.__makrooAndroidScanner || typeof window.MakrooWorkspaceFiles?.scanSerial !== 'function') return;
  window.__makrooAndroidScanner = true;

  const formField = (id, name) => document.getElementById(id)?.elements?.namedItem(name) || null;
  const rcSelect = () => formField('entry-form', 'deliveredChallan');
  const dcSelect = () => formField('challan-form', 'chassis');
  const pdiFormSelect = () => formField('pdi-form', 'chassis');
  const pdiStockSelect = () => document.getElementById('pdi-chassis');
  function preferVisible(field, fallback) {
    return field && (fieldVisible(field) || !fieldVisible(fallback)) ? field : fallback || field;
  }
  const rcField = key => preferVisible(formField('entry-form', key), rcSelect());
  const dcEngine = () => preferVisible(formField('challan-form', 'engine'), dcSelect());
  const targets = [
    {id:'rc-chassis', label:'Chassis No.', kind:'chassis', source:'rc', anchor:()=>rcField('chassis'), select:rcSelect},
    {id:'rc-engine', label:'Engine No.', kind:'engine', source:'rc', anchor:()=>rcField('engine'), select:rcSelect},
    {id:'challan-chassis', label:'Chassis No.', kind:'chassis', source:'stock', anchor:dcSelect, select:dcSelect},
    {id:'challan-engine', label:'Engine No.', kind:'engine', source:'stock', anchor:dcEngine, select:dcSelect},
    {id:'pdi-stock-chassis', label:'Chassis No.', kind:'chassis', source:'stock', anchor:pdiStockSelect, select:pdiStockSelect},
    {id:'pdi-stock-engine', label:'Engine No.', kind:'engine', source:'stock', anchor:pdiStockSelect, select:pdiStockSelect},
    {id:'pdi-form-chassis', label:'Chassis No.', kind:'chassis', source:'stock', anchor:pdiFormSelect, select:pdiFormSelect},
    {id:'pdi-form-engine', label:'Engine No.', kind:'engine', source:'stock', anchor:pdiFormSelect, select:pdiFormSelect},
    ...[
      ['tyreFrontLeft','Front Left Tyre No.'], ['tyreFrontRight','Front Right Tyre No.'],
      ['tyreRearLeft','Rear Left Tyre No.'], ['tyreRearRight','Rear Right Tyre No.'],
    ].map(([name,label]) => ({id:'pdi-'+name,label,kind:'tyre',source:'text',anchor:()=>formField('pdi-form',name)})),
    {id:'pdi-batterySerial',label:'Battery Serial No.',kind:'battery',source:'text',anchor:()=>formField('pdi-form','batterySerial')}
  ];

  const installed = new Map();
  let pending = null;
  let sequence = 0;
  const style = document.createElement('style');
  style.textContent =
    '.makroo-scan-box{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:5px 0 9px;min-width:0}' +
    '.makroo-scan-box button{border:1px solid #1e644e;border-radius:7px;background:#e9f6ee;color:#134b37;padding:7px 10px;font:inherit;font-size:12px;font-weight:600;min-height:34px;white-space:normal}' +
    '.makroo-scan-box button:disabled{opacity:.5}' +
    '.makroo-scan-status{flex-basis:100%;color:#275c48;font-size:12px;line-height:1.4;overflow-wrap:anywhere}' +
    '.makroo-scan-choice{flex-basis:100%;display:flex;flex-direction:column;gap:5px;min-width:0}' +
    '.makroo-scan-choice button{text-align:left;overflow-wrap:anywhere;white-space:normal}' +
    '.makroo-scan-error{color:#9a2e28}';
  document.head.append(style);

  function fieldVisible(field) {
    return !!field && field.isConnected && !shell.hidden &&
      !field.disabled && field.getClientRects().length > 0;
  }
  function selectOptions(select) {
    return Array.from(select?.options || []).filter(option => option.value && !option.disabled);
  }
  function normalizeSerial(value) {
    return String(value ?? '').normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g,'');
  }
  function tidy(value) {
    return String(value ?? '').normalize('NFKC').trim().replace(/^[\s:;,#=]+|[\s:;,#=]+$/g,'');
  }
  function keyMatches(key, kind) {
    const normalized = normalizeSerial(key);
    if (kind === 'chassis') return ['CHASSIS','CHASSISNO','CHASSISNUMBER','VIN','VINNO'].includes(normalized);
    if (kind === 'engine') return ['ENGINE','ENGINENO','ENGINENUMBER','ENGINESERIAL','ENGINESERIALNO'].includes(normalized);
    if (kind === 'battery') return ['BATTERY','BATTERYNO','BATTERYNUMBER','BATTERYSERIAL','BATTERYSERIALNO','BATTERYSERIALNUMBER','SERIAL','SERIALNO','SERIALNUMBER'].includes(normalized);
    return ['TYRE','TIRE','TYRENO','TIRENO','TYRENUMBER','TIRENUMBER','SERIAL','SERIALNO','SERIALNUMBER','DOT'].includes(normalized) ||
      /^(?:TYRE|TIRE)(?:FRONT|REAR)(?:LEFT|RIGHT)$/.test(normalized);
  }

  // Extract explicitly labelled QR/OCR values first. Never guess a near
  // match (e.g. O/0) or treat a QR URL as a command to navigate.
  function candidates(values, kind) {
    const labelled = [], generic = [];
    const pattern = kind === 'chassis' ? /\b(?:CHASSIS(?:\s*(?:NO\.?|NUMBER))?|VIN(?:\s*NO\.?)?)[\s:=#-]+(.+)/i
      : kind === 'engine' ? /\bENGINE(?:\s*(?:SERIAL\s*)?(?:NO\.?|NUMBER))?[\s:=#-]+(.+)/i
      : kind === 'battery' ? /\b(?:BATTERY\s*(?:SERIAL\s*)?(?:NO\.?|NUMBER)?|SERIAL(?:\s*(?:NO\.?|NUMBER))?)[\s:=#-]+(.+)/i
      : /\b(?:(?:TYRE|TIRE)\s*(?:SERIAL\s*)?(?:NO\.?|NUMBER)?|SERIAL(?:\s*(?:NO\.?|NUMBER))?|DOT)[\s:=#-]+(.+)/i;
    function add(list, value) {
      const result = tidy(value);
      if (/^(?:NO|NUMBER|SERIAL|CHASSIS|ENGINE|VIN|TYRE|TIRE|DOT|BATTERY)(?:NO|NUMBER)?$/.test(normalizeSerial(result))) return;
      if (result.length > 1 && result.length <= 100 &&
          /^[A-Za-z0-9][A-Za-z0-9 ./_-]*$/.test(result) &&
          !/^https?:/i.test(result)) list.push(result);
    }
    function parts(list, value) {
      add(list,value);
      for (const part of String(value).split(/\s+/)) add(list,part);
    }
    for (const raw of values.slice(0,32)) {
      if (typeof raw !== 'string') continue;
      const value = raw.slice(0,4096).trim();
      if (!value) continue;
      try {
        const object = JSON.parse(value);
        if (object && typeof object === 'object' && !Array.isArray(object)) {
          for (const [key, entry] of Object.entries(object)) {
            if (keyMatches(key,kind) && ['string','number'].includes(typeof entry)) parts(labelled,entry);
          }
          continue;
        }
      } catch (_) {}
      if (/^https?:\/\//i.test(value)) {
        try {
          const parsed = new URL(value);
          for (const [key, entry] of parsed.searchParams) if (keyMatches(key,kind)) parts(labelled,entry);
        } catch (_) {}
        continue;
      }
      // Insert boundaries if labels appear side-by-side on a single tag.
      const lines = value.replace(/\s+(?=(?:CHASSIS|ENGINE|VIN|SERIAL|TYRE|TIRE|BATTERY)\s*(?:NO\.?|NUMBER|SERIAL)?\s*[:=#])/gi,'\n')
        .split(/[\r\n;,|]+/);
      for (const line of lines) {
        const match = line.match(pattern);
        if (match) parts(labelled,match[1]);
        else parts(generic,line);
      }
    }
    const source = labelled.length ? labelled : generic;
    const unique = new Map();
    for (const value of source) {
      const normalized = normalizeSerial(value);
      if (!normalized || unique.has(normalized)) continue;
      // Free-form tyre fields are serials, not arbitrary printed words.
      if ((kind === 'tyre' || kind === 'battery') && (!/\d/.test(normalized) || normalized.length < 3 || normalized.length > 48)) continue;
      unique.set(normalized,value.toUpperCase());
    }
    return Array.from(unique.values()).slice(0,40);
  }

  function eligibleRows(target) {
    const select = target.select?.();
    const options = selectOptions(select);
    const byValue = new Map(options.map(option => [option.value, option.textContent]));
    if (target.source === 'rc') {
      // The actual web UI already populates this select from approved records.
      if (typeof entries === 'undefined' || !Array.isArray(entries)) return [];
      return entries.filter(entry => entry.kind === 'challan' && entry.status === 'approved' &&
        entry.details && byValue.has(entry.details.formNo))
        .map(entry => ({value:entry.details.formNo, serial:entry.details[target.kind],
          label:byValue.get(entry.details.formNo)}));
    }
    // Stock map and current select options must both permit the record.
    if (typeof stock === 'undefined' || !(stock instanceof Map)) return [];
    return [...stock].filter(([key]) => byValue.has(key)).map(([key,item]) =>
      ({value:key,serial:item?.[target.kind],label:byValue.get(key)}));
  }

  function message(binding, text, error = false) {
    binding.status.textContent = text;
    binding.status.classList.toggle('makroo-scan-error',error);
  }
  function resetChoices(binding) { binding.choices.replaceChildren(); }
  function applyValue(binding, value, display, kind) {
    const target = binding.target;
    const field = target.source === 'text' ? target.anchor() : target.select?.();
    if (!fieldVisible(binding.anchor) || !field || field.disabled || !field.isConnected ||
        target.source === 'text' && field.readOnly) return;
    if (target.source !== 'text' && !eligibleRows(target).some(row => row.value === value)) {
      message(binding,'This record is no longer available. Refresh and scan again.',true);
      return;
    }
    resetChoices(binding);
    if (field.value !== value) {
      field.value = value;
      if (field.value !== value) {
        message(binding,'Could not select the detected number. Select it manually.',true);
        return;
      }
      // Use the original web change listeners for dependent fields, stock
      // linkage, model, customer and existing verification reset behaviour.
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.dispatchEvent(new Event('change',{bubbles:true}));
    }
    message(binding,(kind === 'text' ? 'Text read: ' : 'Code read: ') + display + '. Check before submitting.');
  }

  function offer(binding, choices, mode) {
    resetChoices(binding);
    if (choices.length === 1) {
      applyValue(binding,choices[0].value,choices[0].label,mode);
      return;
    }
    message(binding,'Multiple numbers detected. Choose the correct one.');
    for (const choice of choices.slice(0,20)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = choice.label;
      button.addEventListener('click',event => {
        event.preventDefault();
        event.stopPropagation();
        applyValue(binding,choice.value,choice.label,mode);
      });
      binding.choices.append(button);
    }
  }

  function start(binding, event) {
    event.preventDefault();
    event.stopPropagation();
    if (pending || !fieldVisible(binding.anchor)) return;
    const target = binding.target;
    if (target.source === 'text' && binding.anchor.readOnly) {
      message(binding,'This field is read-only.',true);
      return;
    }
    const request = 'scan-' + Date.now() + '-' + (++sequence);
    const form = binding.anchor.form;
    pending = {request,binding,form,draft:form?.dataset?.otpDraft};
    resetChoices(binding);
    message(binding,'Opening camera…');
    binding.button.disabled = true;
    try { window.MakrooWorkspaceFiles.scanSerial(target.id,request); }
    catch (_) {
      pending = null;
      binding.button.disabled = false;
      message(binding,'Could not open scanner. Try again.',true);
    }
  }

  window.makrooAndroidScanResult = function (request, values, mode) {
    if (!pending || pending.request !== request) return false;
    const {binding,form,draft} = pending;
    pending = null;
    binding.button.disabled = false;
    if (!fieldVisible(binding.anchor) || (form && form.dataset.otpDraft !== draft)) return false;
    if (!Array.isArray(values) || !values.length) {
      message(binding,'Scan cancelled or no number read. Try again.');
      return false;
    }
    const target = binding.target;
    const read = candidates(values,target.kind);
    if (target.source === 'text') {
      if (!read.length) message(binding,'No '+(target.kind === 'battery' ? 'battery' : 'tyre')+' serial detected. Scan closer or enter it manually.',true);
      else offer(binding,read.map(value => ({value,label:value})),mode);
      return true;
    }
    const normalized = new Set(read.map(normalizeSerial));
    const matching = eligibleRows(target).filter(row => row.serial && normalized.has(normalizeSerial(row.serial)));
    if (!matching.length) {
      message(binding,target.source === 'rc'
        ? 'No matching approved Delivery Challan. Select an approved record or check the number.'
        : 'No matching available tractor in stock. Check the number or choose from the list.',true);
      return true;
    }
    offer(binding,matching,mode);
    return true;
  };

  function install() {
    for (const target of targets) {
      const anchor = target.anchor();
      const existing = installed.get(target.id);
      if (existing?.anchor === anchor && existing.box.isConnected) continue;
      if (existing) { existing.box.remove(); installed.delete(target.id); }
      if (!anchor || !anchor.parentNode) continue;
      const box = document.createElement('div');
      box.className = 'makroo-scan-box';
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Scan ' + target.label;
      button.setAttribute('aria-label','Scan '+target.label+' by QR, barcode or printed text');
      const status = document.createElement('span');
      status.className = 'makroo-scan-status';
      status.setAttribute('role','status');
      const choices = document.createElement('div');
      choices.className = 'makroo-scan-choice';
      box.append(button,status,choices);
      anchor.insertAdjacentElement('afterend',box);
      const binding = {target,anchor,box,button,status,choices};
      installed.set(target.id,binding);
      button.addEventListener('click',event=>start(binding,event));
    }
  }
  new MutationObserver(install).observe(shell,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','disabled']});
  install();
})();
