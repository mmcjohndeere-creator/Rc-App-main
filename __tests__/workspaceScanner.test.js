const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = join(__dirname,'..');
const read = path => readFileSync(join(root,path),'utf8');
const script = read('android/app/src/main/assets/workspace-scanner.js');

function fixture({origin='https://app.makroomotors.com',loggedIn=true,ambiguous=false}={}) {
  const shell={hidden:!loggedIn};
  const calls=[];
  class Node {
    constructor(){
      this.children=[];this.adjacent=[];this.parentNode={};this.isConnected=true;
      this.classList={toggle(){}};
      this.textContent='';this.disabled=false;this.value='';this.events=[];
    }
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    setAttribute(){}
    getClientRects(){return this.hidden?[]:[{}];}
    insertAdjacentElement(_,node){this.adjacent.push(node);}
    remove(){this.isConnected=false;}
    addEventListener(name,callback){this[name+'Handler']=callback;}
    dispatchEvent(event){this.events.push(event.type);}
    click(){this.clickHandler({preventDefault(){},stopPropagation(){}});}
  }
  function form(names) {
    const instance={dataset:{otpDraft:'draft-1'}};
    const fields=Object.fromEntries(names.map(name=>[name,Object.assign(new Node(),{form:instance})]));
    instance.elements={namedItem:name=>fields[name]||null};
    return {instance,fields};
  }
  const rc=form(['chassis','engine','deliveredChallan']);
  const dc=form(['chassis','engine']);
  const pdi=form(['chassis','tyreFrontLeft','tyreFrontRight','tyreRearLeft','tyreRearRight','batterySerial']);
  const pdiStock=new Node();
  const stock=new Map([
    ['CH-1000',{chassis:'CH-1000',engine:'ENG-1000'}],
    ['CH-2000',{chassis:'CH-2000',engine:ambiguous?'ENG-1000':'ENG-2000'}],
    ['NOT-IN-SELECT',{chassis:'NOT-IN-SELECT',engine:'ENG-9999'}],
  ]);
  const entries=[
    {kind:'challan',status:'approved',details:{formNo:'DC-1',chassis:'OLD-1000',engine:'OLD-ENGINE-1'}},
    {kind:'challan',status:'pending',details:{formNo:'DC-2',chassis:'PENDING-2000',engine:'PENDING-ENGINE'}},
    {kind:'challan',status:'approved',details:{formNo:'DC-3',chassis:'HIDDEN-3000',engine:'HIDDEN-ENGINE'}},
  ];
  const options=values=>values.map(value=>({value,textContent:value,disabled:false}));
  rc.fields.deliveredChallan.options=options(['','DC-1','DC-2']);
  for(const selector of [dc.fields.chassis,pdi.fields.chassis,pdiStock]) selector.options=options(['','CH-1000','CH-2000']);
  const document={
    head:{append(){}},
    getElementById(id){return {'workspace-shell':shell,'entry-form':rc.instance,'challan-form':dc.instance,
      'pdi-form':pdi.instance,'pdi-chassis':pdiStock}[id]||null;},
    createElement(){return new Node();},
  };
  const context={location:{origin},document,stock,entries,Map,URL,Event:class {constructor(type){this.type=type;}},
    MutationObserver:class {constructor(cb){this.cb=cb;}observe(){}},
    MakrooWorkspaceFiles:{scanSerial(target,request){calls.push({target,request});}}};
  context.window=context;
  vm.runInNewContext(script,context);
  function scan(anchor,label,values,mode='qr') {
    const box=anchor.adjacent.find(node=>node.children[0].textContent==='Scan '+label);
    assert.ok(box,'Missing scan button: '+label);
    box.children[0].click();
    const request=calls.at(-1);
    assert.ok(request);
    context.makrooAndroidScanResult(request.request,values,mode);
    return box;
  }
  return {context,shell,calls,scan,rc,dc,pdi,pdiStock};
}

test('RC chassis QR uses approved challan selection and existing input/change listeners',()=>{
  const f=fixture();
  f.scan(f.rc.fields.chassis,'Chassis No.',['{"chassis":"OLD-1000","engine":"OLD-ENGINE-1"}']);
  assert.equal(f.rc.fields.deliveredChallan.value,'DC-1');
  assert.deepEqual(f.rc.fields.deliveredChallan.events,['input','change']);
  assert.equal(f.rc.fields.chassis.value,''); // never overwrites linked fields itself
});

test('RC engine OCR rejects pending and unavailable approved records',()=>{
  const f=fixture();
  const box=f.scan(f.rc.fields.engine,'Engine No.',['PENDING-ENGINE'],'text');
  assert.equal(f.rc.fields.deliveredChallan.value,'');
  assert.match(box.children[1].textContent,/No matching approved/);
  f.scan(f.rc.fields.engine,'Engine No.',['HIDDEN-ENGINE']);
  assert.equal(f.rc.fields.deliveredChallan.value,'');
  f.scan(f.rc.fields.engine,'Engine No.',['ENGINE NO: OLD-ENGINE-1'],'text');
  assert.equal(f.rc.fields.deliveredChallan.value,'DC-1');
});

test('challan chassis QR and engine text select existing stock only',()=>{
  const f=fixture();
  f.scan(f.dc.fields.chassis,'Chassis No.',['CH-1000']);
  assert.equal(f.dc.fields.chassis.value,'CH-1000');
  f.scan(f.dc.fields.engine,'Engine No.',['ENGINE NO.\nENG-2000','ENGINE NO.','ENG-2000'],'text');
  assert.equal(f.dc.fields.chassis.value,'CH-2000');
  f.scan(f.dc.fields.engine,'Engine No.',['ENG-9999']);
  assert.equal(f.dc.fields.chassis.value,'CH-2000');
  f.scan(f.dc.fields.engine,'Engine No.',['ENG-2OOO'],'text'); // never guess O vs 0
  assert.equal(f.dc.fields.chassis.value,'CH-2000');
});

test('ambiguous engine scan presents choices before selecting stock',()=>{
  const f=fixture({ambiguous:true});
  const box=f.scan(f.dc.fields.engine,'Engine No.',['ENG-1000']);
  assert.equal(f.dc.fields.chassis.value,'');
  assert.equal(box.children[2].children.length,2);
  box.children[2].children[1].click();
  assert.equal(f.dc.fields.chassis.value,'CH-2000');
});

test('PDI stock selector and inspection form receive valid chassis/engine matches',()=>{
  const f=fixture();
  f.scan(f.pdiStock,'Engine No.',['ENGINE NO: ENG-2000'],'text');
  assert.equal(f.pdiStock.value,'CH-2000');
  f.scan(f.pdi.fields.chassis,'Chassis No.',['CH-1000']);
  assert.equal(f.pdi.fields.chassis.value,'CH-1000');
});

test.each([
  ['tyreFrontLeft','Front Left Tyre No.'],['tyreFrontRight','Front Right Tyre No.'],
  ['tyreRearLeft','Rear Left Tyre No.'],['tyreRearRight','Rear Right Tyre No.']
])('fills the specific tyre serial box %s without changing any other tyre field',(name,label)=>{
  const f=fixture();
  f.scan(f.pdi.fields[name],label,['SERIAL NO: TYR123456'],'text');
  assert.equal(f.pdi.fields[name].value,'TYR123456');
  assert.deepEqual(f.pdi.fields[name].events,['input','change']);
  for(const [key,field] of Object.entries(f.pdi.fields)) if(key!==name) assert.equal(field.value,'');
});

test('multiple tyre candidates require a choice, and cancelled scans preserve value',()=>{
  const f=fixture(), field=f.pdi.fields.tyreRearLeft;
  const box=f.scan(field,'Rear Left Tyre No.',['TYRE12345','TYRE98765'],'text');
  assert.equal(field.value,'');
  box.children[2].children[0].click();
  assert.equal(field.value,'TYRE12345');
  f.scan(field,'Rear Left Tyre No.',[]);
  assert.equal(field.value,'TYRE12345');
});

test('signed-out, stale and foreign-origin scans cannot fill form fields',()=>{
  const loggedOut=fixture({loggedIn:false});
  loggedOut.rc.fields.chassis.adjacent[0].children[0].click();
  assert.equal(loggedOut.calls.length,0);
  const external=fixture({origin:'https://third-party.example'});
  assert.equal(external.context.makrooAndroidScanResult,undefined);
  const f=fixture();
  f.rc.fields.chassis.adjacent[0].children[0].click();
  const request=f.calls.at(-1).request;
  assert.equal(f.context.makrooAndroidScanResult('stale-request',['OLD-1000'],'qr'),false);
  f.rc.instance.dataset.otpDraft='new-draft';
  assert.equal(f.context.makrooAndroidScanResult(request,['OLD-1000'],'qr'),false);
  assert.equal(f.rc.fields.deliveredChallan.value,'');
});

test('native scanner bundles both on-device models and stays private to the app',()=>{
  const gradle=read('android/app/build.gradle');
  assert.match(gradle,/com.google.mlkit:barcode-scanning:17\.3\.0/);
  assert.match(gradle,/com.google.mlkit:text-recognition:16\.0\.1/);
  const native=read('android/app/src/main/java/com/rcapp/WorkspaceScannerActivity.kt');
  assert.match(native,/BarcodeScanning.getClient\(\)/);
  assert.match(native,/TextRecognition.getClient\(TextRecognizerOptions.DEFAULT_OPTIONS\)/);
  assert.match(native,/bindToLifecycle/);
  assert.match(native,/STRATEGY_KEEP_ONLY_LATEST/);
  assert.match(native,/frame.close\(\)/);
  assert.doesNotMatch(native,/https?:\/\/|openConnection|FileOutputStream/);
  const manifest=read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest,/android:name="\.WorkspaceScannerActivity"\s+android:exported="false"/);
  const portal=read('android/app/src/main/java/com/rcapp/WorkspacePortalActivity.kt');
  assert.match(portal,/SCAN_LABELS\[target\]/);
  assert.match(portal,/assets.open\("workspace-scanner.js"\)/);
  assert.match(portal,/pausedAt = 0L\s+val request = scanRequest/);
});

test('Battery serial QR and printed text update only the battery number',()=>{
  const f=fixture();
  f.scan(f.pdi.fields.batterySerial,'Battery Serial No.',['{"batterySerial":"BAT123456","engine":"ENG998877"}']);
  assert.equal(f.pdi.fields.batterySerial.value,'BAT123456');
  assert.equal(f.pdi.fields.tyreFrontLeft.value,'');
  f.scan(f.pdi.fields.batterySerial,'Battery Serial No.',['BATTERY SERIAL NO: BATT987654'],'text');
  assert.equal(f.pdi.fields.batterySerial.value,'BATT987654');
  assert.deepEqual(f.pdi.fields.batterySerial.events,['input','change','input','change']);
  f.scan(f.pdi.fields.batterySerial,'Battery Serial No.',[]);
  assert.equal(f.pdi.fields.batterySerial.value,'BATT987654');
});
