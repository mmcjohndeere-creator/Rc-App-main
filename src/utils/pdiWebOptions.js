// Web portal inspection options. The legacy Android fields remain intact.
const groups = [
  ['Identification and bodywork', [
    ['identification', 'Chassis and engine number match'], ['body', 'Bodywork, paint and decals'],
    ['operator', 'Operator platform, steps and handholds'], ['guards', 'Guards and safety labels'],
  ]],
  ['Engine and fluids', [
    ['engineStart', 'Engine start and idle'], ['engineOil', 'Engine oil level'], ['coolant', 'Coolant level'],
    ['hydraulicOil', 'Transmission and hydraulic oil level'], ['leaks', 'Fluid leaks and loose hoses'],
  ]],
  ['Electrical and instruments', [
    ['battery', 'Battery and terminals'], ['lights', 'Lights and indicators'], ['horn', 'Horn'],
    ['instruments', 'Instrument panel and warning lamps'],
  ]],
  ['Tyres, steering and brakes', [
    ['tyres', 'Tyre condition and pressure'], ['fasteners', 'Wheel fasteners'], ['steering', 'Steering response'],
    ['serviceBrake', 'Service brakes'], ['parkingBrake', 'Parking brake'],
  ]],
  ['Drivetrain and hydraulics', [
    ['clutch', 'Clutch and gear selection'], ['drive', 'Drive engagement (4WD where fitted)'],
    ['lift', 'Three-point linkage and hydraulic lift'], ['pto', 'PTO controls and guard'],
  ]],
  ['Handover items', [
    ['toolkit', 'Toolkit and standard accessories'], ['documents', 'Manual and warranty documents'], ['keys', 'Keys and spare key'],
  ]],
];
const checks = groups.flatMap(([, items]) => items);
const resultOptions = key => key === 'hydraulicOil' ? ['Pass', 'Half', 'Other'] : ['Pass', 'Needs Attention', 'N/A', 'Other'];
const photos = [
  ['tyre_front_left_photo', 'Front left tyre photo'], ['tyre_front_right_photo', 'Front right tyre photo'],
  ['tyre_rear_left_photo', 'Rear left tyre photo'], ['tyre_rear_right_photo', 'Rear right tyre photo'],
  ['battery_photo', 'Battery photo'], ['chassis_photo', 'Chassis photo'], ['engine_photo', 'Engine photo'],
  ['tractor_front_photo', 'Tractor front photo'], ['tractor_back_photo', 'Tractor back photo'],
  ['tractor_left_photo', 'Tractor left photo'], ['tractor_right_photo', 'Tractor right photo'],
];
const fields = ['inspection_mode', 'engine_hours', 'findings', 'corrective_action', 'delivery_status', 'branch_person', 'branch_mobile'];
function readPdiOptions(record = {}) {
  const options = Object.fromEntries(fields.map(key => [key, String(record[key] ?? '')]));
  let previous = record.inspection_checks || {};
  if (typeof previous === 'string') {
    try { previous = JSON.parse(previous); } catch { previous = {}; }
  }
  options.inspection_checks = Object.fromEntries(checks.map(([key]) => [key, {
    result: previous?.[key]?.result || record['check_' + key] || '',
    note: previous?.[key]?.note || record['note_' + key] || '',
  }]));
  options.inspection_photos = Object.fromEntries(photos.map(([key]) => [key, typeof record[key] === 'string' && record[key] ? {uri: record[key], existing: true} : null]));
  return options;
}
function changeMode(form, mode) {
  return {...form, inspection_mode: mode, inspection_checks: mode === 'All Pass'
    ? Object.fromEntries(checks.map(([key]) => [key, {result:'Pass', note:''}]))
    : mode === form.inspection_mode ? form.inspection_checks
    : Object.fromEntries(checks.map(([key]) => [key, {result:'', note:''}]))};
}
function validatePdiOptions(form, allowLegacy = false) {
  if (!form.inspection_mode && allowLegacy) return '';
  if (!['All Pass','Selection Mode'].includes(form.inspection_mode)) return 'Select Vehicle PDI Status.';
  for (const [key,label] of checks) {
    const check = form.inspection_checks?.[key];
    if (!resultOptions(key).includes(check?.result)) return 'Select result: ' + label;
    if (check.result === 'Other' && !String(check.note || '').trim()) return 'Enter remarks: ' + label;
  }
  if (form.engine_hours !== '' && (!Number.isFinite(Number(form.engine_hours)) || Number(form.engine_hours) < 0)) return 'Enter valid engine hours.';
  if (!['Branch Delivery', 'Customer Delivery'].includes(form.delivery_status)) return 'Select Delivery Status.';
  if (form.delivery_status === 'Branch Delivery' && (!String(form.branch_person || '').trim() || !/^\d{10}$/.test(form.branch_mobile || ''))) return 'Enter branch person name and 10-digit mobile number.';
  if (form.delivery_status === 'Customer Delivery' && (!String(form.delivery_customer_name || '').trim() || !/^\d{10}$/.test(form.delivery_customer_contact || ''))) return 'Enter delivery customer name and 10-digit mobile number.';
  return '';
}
function appendPdiOptions(payload, form) {
  if (!form.inspection_mode) return; // do not replace an old record's unknown web values
  for (const key of fields) {
    const branchOnly = ['branch_person','branch_mobile'].includes(key);
    payload.append(key, branchOnly && form.delivery_status !== 'Branch Delivery' ? '' : String(form[key] ?? ''));
  }
  payload.append('inspection_checks', JSON.stringify(form.inspection_checks || {}));
  for (const [key] of photos) {
    const photo = form.inspection_photos?.[key];
    if (photo?.uri && !photo.existing) payload.append(key, {uri: photo.uri, type: photo.type || 'image/jpeg', name: photo.fileName || key + '.jpg'});
  }
}
module.exports = {groups, checks, resultOptions, photos, readPdiOptions, changeMode, validatePdiOptions, appendPdiOptions};
