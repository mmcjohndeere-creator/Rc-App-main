const fields = {deliveredChallan:'delivered_challan', manufactureMonth:'year_of_manufacture', deliveryDate:'delivery_date'};
function readRcOptions(record = {}) {
  const values = Object.fromEntries(Object.entries(fields).map(([key,api])=>[key,String(record[api] ?? record[key] ?? '')]));
  values.manufactureMonth = normalizeMonth(values.manufactureMonth);
  values.deliveryDate = values.deliveryDate.slice(0,10);
  return values;
}
function normalizeMonth(value) {
  const match=String(value||'').match(/^(\d{1,2})\/(\d{4})$/);
  return match ? match[2]+'-'+match[1].padStart(2,'0') : String(value||'');
}
function approvedChallans(records) {
  return Array.isArray(records) ? records.filter(record=>String(record.status||'').toLowerCase()==='approved' && record.id!=null && record.form_no) : [];
}
function rcFromChallan(record) {
  if (String(record.status||'').toLowerCase()!=='approved' || !record.form_no) throw new Error('Only approved Delivery Challans can be used.');
  const required=['customer_name','parentage','mobile_no','address','chassis_no','engine_no','tractor_model','year_of_manufacture'];
  if (required.some(key=>!String(record[key]??'').trim())) throw new Error('This challan is missing customer or tractor details.');
  const finance=String(record.hypothecation||'');
  const hypothecation=finance==='JDF'?'John Deere Financial India Private Limited':finance==='JKB'?'The Jammu and Kashmir Bank Limited':finance==='No'?'Nil':finance;
  return {
    deliveredChallan:String(record.form_no), customerName:String(record.customer_name),
    percentage:String(record.parentage), mobileNo:String(record.mobile_no), address:String(record.address),
    chassisNo:String(record.chassis_no), engineNo:String(record.engine_no), tractorModel:String(record.tractor_model),
    registrationNo:String(record.registration_no||''), manufactureMonth:normalizeMonth(record.year_of_manufacture),
    deliveryDate:String(record.delivery_date||'').slice(0,10), hypothecation,
  };
}
function validateRcOptions(form, legacy=false) {
  if (!legacy && !form.deliveredChallan) return 'Select an approved Delivered Customer.';
  if (form.manufactureMonth && !/^\d{4}-(0[1-9]|1[0-2])$/.test(form.manufactureMonth)) return 'Enter manufacturing month in YYYY-MM format.';
  if (form.deliveryDate) {
    const d=new Date(form.deliveryDate+'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.deliveryDate)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==form.deliveryDate) return 'Enter a valid Delivery Date (YYYY-MM-DD).';
  }
  if (!legacy && !form.manufactureMonth) return 'Enter Year of Manufacture (Month / Year).';
  if (!legacy && !form.deliveryDate) return 'Enter Delivery Date.';
  return '';
}
function appendRcOptions(payload, form) {
  for(const [key,api] of Object.entries(fields)) if(form[key]) payload.append(api,String(form[key]).trim());
}
module.exports={readRcOptions,normalizeMonth,approvedChallans,rcFromChallan,validateRcOptions,appendRcOptions};
