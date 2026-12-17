const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {Blob} = require('node:buffer');

const root = join(__dirname, '..');
const read = file => readFileSync(join(root, file), 'utf8');
const script = read('android/app/src/main/assets/workspace-android.js');

function fixture(module, {loggedIn = false, origin = 'https://app.makroomotors.com', draft = false, pdf = false} = {}) {
  const shell = {hidden: !loggedIn};
  let observer, clicks = [], capture, style = null;
  const saved = [], legacyDownloads = [], errors = [], fetched = [];
  let accountReadyCalls=0;
  const pdfText = '%PDF-1.4\nMock approved form\n%%EOF\n';
  const window = pdf ? {
    downloadWorkspacePdf(...args) { legacyDownloads.push(args); },
    MakrooWorkspaceFiles: {
      savePdf(filename, encoded) { saved.push({filename, encoded}); },
      pdfError() { errors.push('PDF error'); },
    },
  } : {};
  if (module === 'account') window.MakrooWorkspaceFiles = {accountReady(){accountReadyCalls++;}};
  const document = {
    getElementById(id) {
      if (id === 'workspace-shell') return shell;
      if (id === (module === 'stock' ? 'stock-form' : 'entry-form')) return {hidden: !draft, getClientRects: () => draft ? [{}] : []};
      return null;
    },
    createElement() { return {}; },
    head: {appendChild(node) { style = node; }},
    querySelector(selector) {
      if (selector === 'dialog[open]') return null;
      const view = selector.match(/data-view="([^"]+)"/)?.[1];
      if (view) return {hidden:false, disabled:false, click:()=>clicks.push(view)};
      return null;
    },
    addEventListener(event, handler, isCapture) {
      if (event === 'click' && isCapture) capture = handler;
    },
  };
  class MutationObserver { constructor(cb){this.cb=cb;} observe(){observer=this.cb;} }
  class FileReader {
    readAsDataURL(blob) {
      blob.arrayBuffer().then(buffer => {
        this.result = 'data:' + blob.type + ';base64,' + Buffer.from(buffer).toString('base64');
        this.onload();
      }).catch(() => this.onerror());
    }
  }
  const context = Object.assign(window, {
    location:{origin},window,document,MutationObserver,Blob,FileReader,
    fetch: async url => {
      fetched.push(url);
      return {ok:true,blob:async () => new Blob([pdfText], {type:'application/pdf'})};
    },
  });
  // In the browser, window is the global object and a function declaration
  // such as downloadWorkspacePdf is resolved through that same object.
  vm.runInNewContext(script.replace('__MAKROO_MODULE__', JSON.stringify(module)), context);
  return {window,shell,clicks,getStyle:()=>style,observer:()=>observer?.(),capture,
    saved,legacyDownloads,errors,fetched,pdfText,accountReadyCalls:()=>accountReadyCalls};
}

test.each(['entry','challan','pdi','status','stock'])('direct route %s waits for authenticated web shell', module => {
  const f = fixture(module);
  assert.deepEqual(f.clicks, []);
  f.shell.hidden = false;
  f.observer();
  assert.deepEqual(f.clicks,[module]);
  f.observer();
  assert.deepEqual(f.clicks,[module]);
  f.shell.hidden = true;
  f.observer();
  f.shell.hidden = false;
  f.observer();
  assert.deepEqual(f.clicks,[module,module]);
});
test('an already authenticated session immediately opens requested module', () => {
  assert.deepEqual(fixture('challan',{loggedIn:true}).clicks,['challan']);
});
test('no navigation, CSS changes or bridge setup on external origin or an unrecognized module', () => {
  for(const f of [fixture('entry',{origin:'https://other.example',loggedIn:true}),
    fixture('unrecognized',{loggedIn:true})]) {
    assert.deepEqual(f.clicks,[]);
    assert.equal(f.getStyle(),null);
    assert.equal(f.window.__makrooAndroidWorkspace,undefined);
  }
});
test('refresh protection recognizes an active form and hides the unrelated web menu', () => {
  const f=fixture('entry',{loggedIn:true,draft:true});
  assert.equal(f.window.makrooAndroidHasDraft(),true);
  assert.match(f.getStyle().textContent,/#sidebar,#menu\{display:none!important\}/);
  assert.equal(fixture('entry',{loggedIn:true}).window.makrooAndroidHasDraft(),false);
});
test('all legacy paths to the three modules and Form Status use the authenticated portal instead', () => {
  const nav=read('src/Navigation/RootNavigation.js');
  for(const route of ['StockManagement','Rcpage','Rcformscreen','Rcinternalpage','DeliveryChallan','Dcformscreen',
    'Dcinternalpage','PDIPage','Pdiformscreen','Pdiinternalpage','Formstatus','Formstatus1','Forminternalpage']) {
    assert.match(nav,new RegExp('name="'+route+'"\\s+component=\\{SharedWorkspaceScreen\\}'));
  }
  for(const route of ['Paymentmanagement','Oldtractormanagement','Profile','LoginScreen']){
    assert.match(nav,new RegExp('component=\\{'+route+'\\}'));
  }
});
test('the web portal uses exact HTTPS origin and original OTP UI, not legacy API or fake verification', () => {
  const kotlin=read('android/app/src/main/java/com/rcapp/WorkspacePortalActivity.kt');
  assert.match(kotlin,/https:\/\/app\.makroomotors\.com\//);
  assert.match(kotlin,/MIXED_CONTENT_NEVER_ALLOW/);
  assert.match(kotlin,/handler.cancel\(\)/);
  assert.match(kotlin,/uri\.userInfo == null/);
  assert.match(kotlin,/instanceFollowRedirects = false/);
  assert.doesNotMatch(kotlin,/makroo-panel|otp\/send|otp\/verify|otpVerification/);
  assert.doesNotMatch(script,/otp\/send|otp\/verify|otpVerification/);
  const manifest=read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest,/android:name="\.WorkspacePortalActivity"\s+android:exported="false"/);
  assert.match(read('src/Screens/Dashboard.js'),/MakrooWorkspace.clearSession\(\)/);
});

test.each(['entry','challan','pdi','status'])(
  'PDF in %s transfers the original generated bytes directly to Android', async module => {
    const f = fixture(module,{loggedIn:true,pdf:true});
    const filename = module + '-approved.pdf';
    const generated = f.pdfText + 'Photo data: 0123456789ABCDEF\n';
    await f.window.downloadWorkspacePdf(generated,filename);
    assert.equal(f.legacyDownloads.length,0);
    assert.equal(f.fetched.length,0); // no temporary or revoked object URL
    assert.equal(f.errors.length,0);
    assert.equal(f.saved.length,1);
    assert.equal(f.saved[0].filename,filename);
    assert.equal(Buffer.from(f.saved[0].encoded,'base64').toString(),generated);
  }
);

test('PDF wrapper leaves signed-out and non-PDF downloads on original web path', async () => {
  const f = fixture('status',{pdf:true});
  f.window.downloadWorkspacePdf(f.pdfText,'approved.pdf');
  f.shell.hidden = false;
  f.window.downloadWorkspacePdf('not a PDF','backup.zip');
  assert.equal(f.legacyDownloads.length,2);
  assert.equal(f.saved.length,0);
});

test('PDF download errors are visible instead of silently disappearing', async () => {
  const f = fixture('entry',{loggedIn:true,pdf:true});
  await f.window.downloadWorkspacePdf('', 'empty.pdf');
  assert.equal(f.errors.length,1);
  assert.equal(f.saved.length,0);
});

test('same-origin PDF anchors are captured before web revokes blob URL', async () => {
  const f = fixture('status',{loggedIn:true,pdf:true});
  let prevented = false;
  const link = {href:'blob:https://app.makroomotors.com/synthetic-pdf',download:'DC-10.pdf'};
  f.capture({target:{closest:()=>link},preventDefault:()=>{prevented=true;}});
  assert.equal(prevented,true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.saved.length,1);
  assert.equal(f.saved[0].filename,'DC-10.pdf');
  assert.equal(Buffer.from(f.saved[0].encoded,'base64').toString(),f.pdfText);
});

test('native download fallback accepts local PDF data but not foreign URLs or non-PDF files', async () => {
  const f = fixture('pdi',{loggedIn:true,pdf:true});
  assert.equal(f.window.makrooAndroidDownloadPdf('blob:https://unrelated.example/id','test.pdf'),false);
  assert.equal(f.window.makrooAndroidDownloadPdf('https://app.makroomotors.com/private.pdf','test.pdf'),false);
  assert.equal(f.window.makrooAndroidDownloadPdf('blob:https://app.makroomotors.com/id','test.zip'),false);
  assert.equal(f.window.makrooAndroidDownloadPdf('data:application/pdf;base64,JVBERg==','pdi.pdf'),true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.fetched.length,1);
  assert.equal(f.saved.length,1);
  f.shell.hidden = true;
  assert.equal(f.window.makrooAndroidDownloadPdf('blob:https://app.makroomotors.com/id','test.pdf'),false);
});

test('native PDF download uses scoped Downloads with explicit fallback, validation and failure feedback', () => {
  const kotlin=read('android/app/src/main/java/com/rcapp/WorkspacePortalActivity.kt');
  assert.match(kotlin,/MediaStore.Downloads.getContentUri/);
  assert.match(kotlin,/Environment.DIRECTORY_DOWNLOADS \+ "\/Makroo Motors"/);
  assert.match(kotlin,/IS_PENDING, 1/);
  assert.match(kotlin,/IS_PENDING, 0/);
  assert.match(kotlin,/chooseExport\(created, name, "application\/pdf"\)/);
  assert.match(kotlin,/String\(bytes, 0, 5, Charsets.US_ASCII\) == "%PDF-"/);
  assert.match(kotlin,/setTitle\("PDF downloaded"\)/);
  assert.match(kotlin,/fun pdfError\(\)/);
});

test('stock route is shared, protects editors and allows only approved stock download paths', () => {
  const f = fixture('stock',{loggedIn:true,draft:true});
  assert.deepEqual(f.clicks,['stock']);
  assert.equal(f.window.makrooAndroidHasDraft(),true);
  assert.match(read('src/Screens/SharedWorkspaceScreen.js'),/StockManagement: \['stock', 'Stock Management'\]/);
  const kotlin = read('android/app/src/main/java/com/rcapp/WorkspacePortalActivity.kt');
  assert.match(kotlin,/"stock" to "Stock Management"/);
  assert.match(kotlin,/\/api\/stock\/bulk-upload\/template/);
  assert.match(kotlin,/\/api\/stock\/on-date\/export/);
  assert.match(kotlin,/openWorkbookChooser\(\)/);
});
test('all redesigned surfaces display the requested attribution', () => {
  for (const file of ['src/Screens/Dashboard.js','src/Screens/LoginScreen.js','src/Screens/Splash.js',
    'android/app/src/main/java/com/rcapp/WorkspacePortalActivity.kt']) {
    assert.match(read(file),/App Developed And Managed By Umar Farooq Chesti/);
  }
});
test('PDI adds one optional hydraulic photo to the original named file inputs and photo map', () => {
  const shell = {hidden:false};
  const fields = {};
  const labels = {batteryPhoto:'Battery photo'};
  const form = {elements:{namedItem:key=>fields[key] || null}};
  const block = {insertAdjacentElement(position, node) {
    assert.equal(position,'afterend');
    const input = node.children[1];
    fields[input.name] = input;
  }};
  fields.batteryPhoto = {files:[],parentNode:block,closest:()=>block};
  const document = {
    getElementById:id=>id==='workspace-shell' ? shell : id==='pdi-form' ? form : null,
    querySelector:()=>null,
    createElement:()=>({dataset:{},children:[],append(...children){this.children.push(...children);}}),
    head:{appendChild(){}},addEventListener(){},
  };
  const context = {location:{origin:'https://app.makroomotors.com'},document,pdiPhotoLabels:labels,
    MutationObserver:class {observe(){}}};
  context.window = context;
  vm.runInNewContext(script.replace('__MAKROO_MODULE__', JSON.stringify('pdi')), context);
  assert.equal(labels.hydraulicOilPhoto,'Hydraulic oil level photo');
  assert.equal(fields.hydraulicOilPhoto.type,'file');
  assert.equal(fields.hydraulicOilPhoto.accept,'image/*');
  assert.equal(fields.hydraulicOilPhoto.required,undefined);
  // Retain the existing form's mapping; no duplicate input on repeated injection.
  const input = fields.hydraulicOilPhoto;
  vm.runInNewContext(script.replace('__MAKROO_MODULE__', JSON.stringify('pdi')), context);
  assert.equal(fields.hydraulicOilPhoto,input);
});

test('Employee account route completes only after the authenticated workspace becomes visible',()=>{
  const f=fixture('account');
  assert.equal(f.accountReadyCalls(),0);
  assert.deepEqual(f.clicks,[]);
  f.shell.hidden=false; f.observer();
  assert.equal(f.accountReadyCalls(),1);
  f.observer(); assert.equal(f.accountReadyCalls(),1);
  assert.deepEqual(f.clicks,[]);
});
test('employee mode never sends web account IDs to the legacy API',()=>{
  const login=read('src/Screens/LoginScreen.js');
  const dashboard=read('src/Screens/Dashboard.js');
  const bridge=read('android/app/src/main/java/com/rcapp/WorkspacePortalPackage.kt');
  assert.match(login,/MakrooWorkspace.openAccount\(\)/);
  assert.match(login,/multiRemove\(\['userId','userData'\]\)/);
  assert.match(login,/workspaceAccount:true/);
  assert.match(dashboard,/!workspaceAccount \|\| !\['pay','old'\].includes/);
  assert.match(bridge,/startActivityForResult/);
  assert.match(bridge,/resultCode == Activity.RESULT_OK/);
  assert.deepEqual(fixture('home',{loggedIn:true}).clicks,[]);
  assert.doesNotMatch(fixture('home',{loggedIn:true}).getStyle().textContent,/#sidebar,#menu\{display:none/);
});
