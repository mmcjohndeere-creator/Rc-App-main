// The legacy Android endpoints and their existing payload keys remain unchanged.
// These additional fields need to be supported by the delivery-challan backend
// before the draft can be released. Keep all mappings in one place.
const fields = {
  deliveryDate: 'delivery_date',
  registration: 'registration_no',
  driverName: 'driver_name',
  driverMobile: 'driver_mobile',
  deliveryDistrict: 'delivery_district',
  deliveryPin: 'delivery_pin',
  deliveryState: 'delivery_state',
  branchDistrict: 'branch_district',
  branchPin: 'branch_pin',
  branchState: 'branch_state',
  withTrolley: 'with_trolley',
  withImplement: 'with_implement',
  implementType: 'implement_type',
  rotavatorModel: 'rotavator_model',
};
const rotavatorModels = ['RT1004', 'RT1014', 'RT1005', 'RT1015', 'RT1025'];

const textValue = value => value == null ? '' : String(value);

function readParityFields(record = {}) {
  return Object.fromEntries(
    Object.entries(fields).map(([key, apiKey]) => [key, textValue(record[apiKey] ?? record[key])]),
  );
}

function activeParityFields(form) {
  const branch = form.deliveryMode === 'Branch';
  const implement = form.withImplement === 'Yes';
  const rotavator = implement && ['Rotavator', 'Both'].includes(form.implementType);
  return {
    ...form,
    deliveryDistrict: branch ? '' : form.deliveryDistrict,
    deliveryPin: branch ? '' : form.deliveryPin,
    deliveryState: branch ? '' : form.deliveryState,
    branchDistrict: branch ? form.branchDistrict : '',
    branchPin: branch ? form.branchPin : '',
    branchState: branch ? form.branchState : '',
    implementType: implement ? form.implementType : '',
    rotavatorModel: rotavator ? form.rotavatorModel : '',
  };
}

function appendParityFields(payload, form) {
  const active = activeParityFields(form);
  for (const [key, apiKey] of Object.entries(fields)) {
    payload.append(apiKey, textValue(active[key]).trim());
  }
}

function validateParityFields(form) {
  const active = activeParityFields(form);
  // Existing records may predate these fields. Validate values when present,
  // while preserving the legacy form and its mandatory-field checks.
  if (active.deliveryDate) {
    const date = new Date(active.deliveryDate + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(active.deliveryDate) ||
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== active.deliveryDate) {
      return 'Enter a valid delivery date in YYYY-MM-DD format.';
    }
  }
  for (const value of [active.deliveryPin, active.branchPin]) {
    if (value && !/^\d{6}$/.test(value)) return 'PIN code must contain six digits.';
  }
  if (active.driverMobile && !/^\d{10}$/.test(active.driverMobile)) {
    return 'Driver mobile number must contain ten digits.';
  }
  if (active.withImplement === 'Yes') {
    if (!['Rotavator', 'Cultivator', 'Both'].includes(active.implementType)) {
      return 'Select the implement type.';
    }
    if (['Rotavator', 'Both'].includes(active.implementType) && !active.rotavatorModel?.trim()) {
      return 'Select or enter a rotavator model.';
    }
  }
  return '';
}

module.exports = {readParityFields, appendParityFields, validateParityFields, rotavatorModels};
