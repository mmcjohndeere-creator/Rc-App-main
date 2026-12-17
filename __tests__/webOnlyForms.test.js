const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const source=name=>readFileSync(join(__dirname,'../src/Screens',name+'.js'),'utf8');
const serialized=name=>source(name).split('  const prepareFormData = () => {')[1].split('\n  };')[0];
test('RC forms no longer render or send non-web agriculture, affidavit, payment or non-issued reason fields',()=>{
  for(const n of ['Rcpage','Rcinternalpage']){
    const s=source(n);
    for(const label of ['Agriculture Certificate:', 'Customer Affidavit:', 'Payment Status:', 'RC Not Issued Reason','Plate Not Issued Reason','Enter RC not issued Why','Enter plate not issued Why']) assert.ok(!s.includes(label),n+': '+label);
    for(const field of ['agriculture_certificate','customer_affidavit','payment_status','rc_issue_no','plate_issue_no']) assert.ok(!serialized(n).includes("'"+field+"'"));
    assert.match(s,/RcWebOptions/);
  }
});
test('Delivery Challan forms omit old payment, exchange, make and additional option sections',()=>{
  for(const n of ['DeliveryChallan','Dcinternalpage']){
    const s=source(n);
    for(const label of ['Payment Details Heading','Exchange Tractor Section','Tires Make with Other option','Additional Fields Section']) assert.ok(!s.includes('{/* '+label));
    for(const field of ['deal_price','amount_paid','balance_amount','payment_status','is_exchange_tractor','tyres_make','battery_make','fip_make','tractor_name']) assert.ok(!serialized(n).includes("'"+field+"'"),n+': '+field);
    assert.match(s,/section="implements"/);
  }
});
test('PDI uses one web checklist and no hidden legacy pass values are submitted',()=>{
  for(const n of ['PDIPage','Pdiinternalpage']){
    const s=source(n);
    assert.equal((s.match(/section="checks"/g)||[]).length,1);
    assert.ok(!s.includes('>Lights OK:'));
    for(const field of ['lights_ok','nuts_ok','all_nuts_sealed','engine_oil_level','dealer_name','tractor_starter_serial_no','battery_make','fip_no','tractor_alternator_no']) assert.ok(!serialized(n).includes("'"+field+"'"),n+': '+field);
    assert.match(s,/section="photos"/);assert.match(s,/section="delivery"/);
  }
});
test('Stock Management uses the shared portal and other modules stay available',()=>{
  const navigation=readFileSync(join(__dirname,'../src/Navigation/RootNavigation.js'),'utf8');
  const dashboard=source('Dashboard');
  assert.ok(!navigation.includes('../Screens/StockManagement/'));
  assert.ok(dashboard.includes('Stock Management'));
  assert.match(navigation,/name="StockManagement"\s+component=\{SharedWorkspaceScreen\}/);
  for(const route of ['StockManagement','Paymentmanagement','Oldtractormanagement','Formstatus1','Rcpage','DeliveryChallan','PDIPage']) {
    assert.ok(navigation.includes('name="'+route+'"'));
    assert.ok(dashboard.includes("navigation:'"+route+"'"));
  }
});
test('OTP and signatures remain part of the three create forms',()=>{
  for(const n of ['Rcpage','DeliveryChallan','PDIPage']){
    const s=source(n);
    assert.match(s,/const sendCustomerOtp = async/);
    assert.match(s,/const sendManagerOtp = async/);
    assert.match(s,/customerOtpVerified/);
    assert.match(s,/managerOtpVerified/);
    assert.match(s,/renderOtpModal\(/);
  }
});
