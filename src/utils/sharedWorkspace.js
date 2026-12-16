// Contract verified against app.makroomotors.com WorkspaceController::index
// and Workspace::validateLink. Transport must be a verified web session.
// Do not accept legacy user_id as authentication or fall back to legacy records.
const modules = new Set(['rc', 'challan', 'pdi']);
const statuses = new Set(['verifying', 'pending', 'approved', 'returned', 'deleted']);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;

function validateWorkspace(data) {
  if (!data || !data.user || !data.permissions ||
      !Array.isArray(data.stock) || !Array.isArray(data.entries) ||
      !Array.isArray(data.catalog)) {
    throw new Error('The authenticated workspace response is incomplete.');
  }
  if (data.stock.some(row => !row || !nonempty(row.chassis))) {
    throw new Error('The workspace stock response is invalid.');
  }
  if (data.entries.some(row => !row || !Number.isSafeInteger(row.id) ||
      !modules.has(row.kind) || !statuses.has(row.status) ||
      !row.details || !nonempty(row.details.formNo))) {
    throw new Error('The workspace forms response is invalid.');
  }
  return data;
}

function availableTractors(snapshot) {
  const {stock} = validateWorkspace(snapshot);
  // The server already filters stock by delivery_challan_id IS NULL.
  // Never synthesize a stock unit from a model summary or a manually typed chassis.
  return stock.map(({chassis, model, engine, manufactureMonth, pdiPending}) => ({
    chassis, model, engine, manufactureMonth, pdiPending: pdiPending === true,
  }));
}

function selectStockTractor(snapshot, chassis) {
  const tractor = availableTractors(snapshot).find(row => row.chassis === chassis);
  if (!tractor) throw new Error('Select a chassis that is available in current stock.');
  if (![tractor.model, tractor.engine, tractor.manufactureMonth].every(nonempty)) {
    throw new Error('The selected stock unit is missing tractor details.');
  }
  return tractor;
}

function formsForModule(snapshot, kind) {
  if (!modules.has(kind)) throw new Error('Unknown form module.');
  return validateWorkspace(snapshot).entries.filter(row => row.kind === kind);
}

function approvedDeliveredCustomers(snapshot) {
  // Workspace::forms applies the signed-in user's server-side visibility rules.
  return formsForModule(snapshot, 'challan').filter(row => row.status === 'approved');
}

function selectDeliveredCustomer(snapshot, formNo) {
  const row = approvedDeliveredCustomers(snapshot).find(item => item.details.formNo === formNo);
  if (!row) throw new Error('Select an approved Delivery Challan.');
  const d = row.details;
  if (![d.customer, d.chassis, d.mobile, d.model].every(nonempty)) {
    throw new Error('The approved challan is missing required customer or tractor details.');
  }
  // Web field names here intentionally match the current Web App, not the old
  // Android multipart payload. Keep the authoritative form number and chassis.
  return {
    deliveredChallan: d.formNo, customer: d.customer, parentage: d.parentage || '',
    mobile: d.mobile, address: d.address || '', chassis: d.chassis, engine: d.engine || '',
    model: d.model, manufactureMonth: d.manufactureMonth || '', registration: d.registration || '',
    deliveryDate: d.deliveryDate || '', hypothecation: d.hypothecation === 'Yes' ? d.finance || '' : 'Nil',
    financeOther: d.financeOther || '',
  };
}

async function loadSharedWorkspace(request) {
  if (typeof request !== 'function') {
    throw new Error('A verified Web App session is required.');
  }
  // Authenticated transport must target the verified origin /api/workspace.
  // OTP creation, challenge verification and save are deliberately not implemented here.
  return validateWorkspace(await request('workspace', {method: 'GET'}));
}

module.exports = {
  validateWorkspace, availableTractors, selectStockTractor, formsForModule,
  approvedDeliveredCustomers, selectDeliveredCustomer, loadSharedWorkspace,
};
