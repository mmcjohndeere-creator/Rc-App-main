const {
  validateWorkspace, availableTractors, selectStockTractor, formsForModule,
  approvedDeliveredCustomers, selectDeliveredCustomer, loadSharedWorkspace,
} = require('../src/utils/sharedWorkspace');

const tractor = {chassis:'TEST-STOCK-1',model:'Test 01',engine:'TEST-ENGINE-1',
  manufactureMonth:'2026-01',pdiPending:true};
const details = {formNo:'DC-TEST-1', customer:'Test Customer', mobile:'9999999999',
  chassis:'TEST-DELIVERED-1',engine:'TEST-ENGINE-2',model:'Test 02',
  manufactureMonth:'2026-02',deliveryDate:'2026-03-01',hypothecation:'No'};
const row = (id,kind,status,formNo) => ({id,kind,status,details:{...details,formNo},photos:{},remarks:''});
const workspace = () => ({
  user:{name:'Test User',role:'entry'}, permissions:{add:true,edit:true,delete:false},
  stock:[tractor], catalog:[],
  entries:[row(1,'challan','approved',details.formNo), row(2,'challan','pending','DC-TEST-2'),
    row(3,'pdi','approved','PDI-TEST-1'), row(4,'rc','returned','RC-TEST-1')],
});

test('stock is sourced only from the authenticated workspace', () => {
  expect(availableTractors(workspace())).toEqual([tractor]);
  expect(selectStockTractor(workspace(),'TEST-STOCK-1')).toEqual(tractor);
  expect(() => selectStockTractor(workspace(),'TEST-DELIVERED-1')).toThrow(/available/);
});
test('selecting an approved DC autofills the RC linkage using web field names', () => {
  expect(approvedDeliveredCustomers(workspace()).map(row => row.id)).toEqual([1]);
  expect(selectDeliveredCustomer(workspace(),details.formNo)).toMatchObject({
    deliveredChallan:details.formNo,customer:details.customer,chassis:details.chassis,
    mobile:details.mobile,model:details.model,hypothecation:'Nil',
  });
  expect(() => selectDeliveredCustomer(workspace(),'DC-TEST-2')).toThrow(/approved/);
});
test('all three lists use module-specific shared data and retain server status', () => {
  expect(formsForModule(workspace(),'rc').map(row => row.status)).toEqual(['returned']);
  expect(formsForModule(workspace(),'pdi').map(row => row.id)).toEqual([3]);
  expect(formsForModule(workspace(),'challan').map(row => row.id)).toEqual([1,2]);
});
test('legacy and malformed payloads fail closed instead of populating a fake picker', () => {
  expect(() => validateWorkspace({status:true,delivery_challans:[]})).toThrow(/incomplete/);
  expect(() => selectStockTractor({...workspace(),stock:[{chassis:'MISSING'}]},'MISSING')).toThrow(/missing/);
});
test('refresh reads the latest snapshot after web-side stock approval, not stale data', async () => {
  const before=workspace();
  const after={...before,stock:[],entries:[...before.entries,row(5,'challan','approved','DC-TEST-3')]};
  const request=jest.fn().mockResolvedValueOnce(before).mockResolvedValueOnce(after);
  expect(availableTractors(await loadSharedWorkspace(request))).toHaveLength(1);
  const latest=await loadSharedWorkspace(request);
  expect(availableTractors(latest)).toHaveLength(0);
  expect(approvedDeliveredCustomers(latest)).toHaveLength(2);
  expect(request).toHaveBeenCalledWith('workspace',{method:'GET'});
});
test('an unauthenticated network response is propagated, never a successful sync', async () => {
  await expect(loadSharedWorkspace(async()=>{throw new Error('401 Unauthorized');})).rejects.toThrow('401');
  await expect(loadSharedWorkspace()).rejects.toThrow(/session/);
});
