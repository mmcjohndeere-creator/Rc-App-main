const {approvedChallans, rcFromChallan, readRcOptions, validateRcOptions, appendRcOptions} = require('../src/utils/rcWebOptions');
const {checks, photos, resultOptions, readPdiOptions, changeMode, validatePdiOptions, appendPdiOptions} = require('../src/utils/pdiWebOptions');
const {readParityFields, validateParityFields, financeLabel} = require('../src/utils/deliveryChallanParity');
const assert = require('node:assert/strict');

test('RC accepts only approved records and fills linked tractor and customer information', () => {
  const record={id:1,status:'approved',form_no:'TEST-1',customer_name:'Test',parentage:'Test',mobile_no:'1234567890',address:'Test',chassis_no:'TEST',engine_no:'TEST',tractor_model:'TEST',year_of_manufacture:'03/2025',delivery_date:'2025-03-01',hypothecation:'JDF'};
  assert.deepEqual(approvedChallans([record,{...record,status:'pending'}]),[record]);
  const form=rcFromChallan(record);
  assert.equal(form.manufactureMonth,'2025-03');
  assert.equal(form.deliveredChallan,'TEST-1');
  assert.equal(validateRcOptions(form),'');
  assert.throws(()=>rcFromChallan({...record,status:'pending'}));
  assert.throws(()=>rcFromChallan({...record,engine_no:''}));
  assert.match(validateRcOptions({...form,deliveryDate:'2025-02-30'}),/valid Delivery Date/);
  assert.match(validateRcOptions(readRcOptions()),/approved/);
  const payload={};appendRcOptions({append:(k,v)=>payload[k]=v},form);
  assert.equal(payload.delivered_challan,'TEST-1');
});
test('PDI includes 25 unique checks and 11 unique photo slots', () => {
  assert.equal(checks.length,25);assert.equal(new Set(checks.map(([k])=>k)).size,25);
  assert.equal(photos.length,11);assert.equal(new Set(photos.map(([k])=>k)).size,11);
  assert.deepEqual(resultOptions('hydraulicOil'),['Pass','Half','Other']);
  assert.deepEqual(resultOptions('engineStart'),['Pass','Needs Attention','N/A','Other']);
});
test('PDI all-pass is explicit, selection requires separate check results', () => {
  const all=changeMode(readPdiOptions(),'All Pass');
  assert.ok(Object.values(all.inspection_checks).every(x=>x.result==='Pass'));
  assert.equal(validatePdiOptions({...all,delivery_status:'Branch Delivery',branch_person:'Test',branch_mobile:'1234567890'}),'');
  assert.match(validatePdiOptions({...all,delivery_status:'Customer Delivery'}),/customer/i);
  const selection=changeMode(all,'Selection Mode');
  assert.ok(Object.values(selection.inspection_checks).every(x=>!x.result));
  assert.match(validatePdiOptions(selection),/Select result/);
});
test('PDI roundtrips checklist and sends only newly selected photo assets', () => {
  const form=changeMode(readPdiOptions({chassis_photo:'existing.jpg'}),'All Pass');
  form.inspection_photos.engine_photo={uri:'file:///sample.jpg',type:'image/jpeg'};
  const payload={};appendPdiOptions({append:(k,v)=>payload[k]=v},form);
  assert.equal(payload.chassis_photo,undefined);
  assert.equal(payload.engine_photo.uri,'file:///sample.jpg');
  assert.equal(readPdiOptions(payload).inspection_checks.engineStart.result,'Pass');
});
test('Delivery finance options preserve the Android provider values', () => {
  assert.equal(readParityFields({hypothecation:'Nil'}).hypothecationChoice,'No');
  assert.equal(readParityFields({hypothecation:'John Deere Financial India Private Limited'}).hypothecationChoice,'Yes');
  assert.equal(financeLabel('John Deere Financial India Private Limited'),'JDF');
  assert.match(validateParityFields({...readParityFields(),hypothecationChoice:'Yes'}),/finance provider/i);
});
