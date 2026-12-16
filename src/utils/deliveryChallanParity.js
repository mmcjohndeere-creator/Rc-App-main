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
  cultivatorConfirmed: 'cultivator_confirmed',
};
const rotavatorModels = ['RT1004', 'RT1014', 'RT1005', 'RT1015', 'RT1025'];

const textValue = value => value == null ? '' : String(value);

function readParityFields(record = {}) {
  const values = Object.fromEntries(
    Object.entries(fields).map(([key, apiKey]) => [key, textValue(record[apiKey] ?? record[key])]),
  );
  if (values.implementType === 'Rotavator') values.implementType = 'GreenSystem Rotavator';
  const provider = record.hypothecation;
  values.hypothecationChoice = provider ? (['Nil','No'].includes(provider) ? 'No' : 'Yes') : '';
  return values;
}

function activeParityFields(form) {
  const branch = form.deliveryMode === 'Branch';
  const implement = form.withImplement === 'Yes';
  const rotavator = implement && ['GreenSystem Rotavator', 'Both'].includes(form.implementType);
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
    cultivatorConfirmed: implement && ['Cultivator','Both'].includes(form.implementType) ? form.cultivatorConfirmed : '',
  };
}

function appendParityFields(payload, form) {
  const active = activeParityFields(form);
  for (const [key, apiKey] of Object.entries(fields)) {
    payload.append(apiKey, textValue(active[key]).trim());
  }
}

function validateParityFields(form, allowLegacy = true) {
  const active = activeParityFields(form);
  if (!allowLegacy) {
    const required = ['challanCreatedBy','hypothecationChoice','hypothecation','deliveryDate','driverName','driverMobile','withTrolley','withImplement',...(form.deliveryMode==='Branch'?['branchDistrict','branchPin','branchState']:['deliveryDistrict','deliveryPin','deliveryState'])];
    for (const key of required) if (!textValue(active[key]).trim()) return 'Please fill in '+key.replace(/([A-Z])/g,' $1').toLowerCase()+'.';
  }
  // Existing records may predate these fields. Validate values when present,
  // while preserving the legacy form and its mandatory-field checks.
  if (active.hypothecationChoice === 'Yes' && (!form.hypothecation || form.hypothecation === 'Nil')) return 'Select a finance provider.';
  if (form.hypothecation === 'Other' && !textValue(form.hypothecationOther).trim()) return 'Enter the finance provider name.';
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
    if (!['GreenSystem Rotavator', 'Cultivator', 'Both'].includes(active.implementType)) {
      return 'Select the implement type.';
    }
    if (['GreenSystem Rotavator', 'Both'].includes(active.implementType) && !active.rotavatorModel?.trim()) {
      return 'Select or enter a rotavator model.';
    }
  }
  if (!allowLegacy && active.withImplement === 'Yes' && ['Cultivator','Both'].includes(active.implementType) && active.cultivatorConfirmed !== 'Yes') return 'Confirm cultivator issued.';
  return '';
}

const financeLabels = {'John Deere Financial India Private Limited':'JDF','The Jammu and Kashmir Bank Limited':'JKB'};
const financeValues = {'JDF':'John Deere Financial India Private Limited','JKB':'The Jammu and Kashmir Bank Limited','Other':'Other'};
const financeLabel = value => financeLabels[value] || value;

module.exports = {financeLabel, financeValues,readParityFields, appendParityFields, validateParityFields, rotavatorModels};
