const {
  readParityFields,
  appendParityFields,
  validateParityFields,
  rotavatorModels,
} = require('../src/utils/deliveryChallanParity');

const serialize = form => {
  const result = {};
  appendParityFields({append: (key, value) => {result[key] = value;}}, form);
  return result;
};

test('reads extended fields from a saved delivery challan', () => {
  const record = readParityFields({driver_name: 'Driver', driver_mobile: '1234567890', with_implement: 'Yes', implement_type: 'Both', rotavator_model: 'RT1014'});
  expect(record.driverName).toBe('Driver');
  expect(record.rotavatorModel).toBe('RT1014');
  expect(record.deliveryDate).toBe('');
});

test('conditional payload excludes stale branch or customer address fields', () => {
  const form = {...readParityFields(), deliveryDistrict:'Customer district', branchDistrict:'Branch district'};
  expect(serialize({...form, deliveryMode:'Branch'}).delivery_district).toBe('');
  expect(serialize({...form, deliveryMode:'Self Pickup'}).branch_district).toBe('');
});

test('conditional payload clears hidden implement fields', () => {
  const form = {...readParityFields(), withImplement: 'No', implementType: 'Both', rotavatorModel: 'RT1004'};
  expect(serialize(form).implement_type).toBe('');
  expect(serialize(form).rotavator_model).toBe('');
  expect(serialize({...form, withImplement:'Yes', implementType:'Cultivator'}).rotavator_model).toBe('');
});

test('validates date, mobile, PIN and implement selection without touching signatures', () => {
  const form = readParityFields();
  expect(validateParityFields({...form, deliveryDate:'2026-02-30'})).toMatch(/date/i);
  expect(validateParityFields({...form, driverMobile:'12'})).toMatch(/mobile/i);
  expect(validateParityFields({...form, deliveryPin:'12'})).toMatch(/PIN/i);
  expect(validateParityFields({...form, withImplement:'Yes', implementType:'Both'})).toMatch(/rotavator/i);
  expect(validateParityFields({...form, withImplement:'Yes', implementType:'Both', rotavatorModel:'RT1025'})).toBe('');
  expect(rotavatorModels).toContain('RT1025');
});
