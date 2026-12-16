const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = join(__dirname, '..');
const read = file => readFileSync(join(root, file), 'utf8');
const script = read('android/app/src/main/assets/workspace-android.js');

function fixture(module, {loggedIn = false, origin = 'https://app.makroomotors.com', draft = false} = {}) {
  const shell = {hidden: !loggedIn};
  let observer, clicks = [], capture, style = null;
  const window = {};
  const document = {
    getElementById(id) {
      if (id === 'workspace-shell') return shell;
      if (id === 'entry-form') return {hidden: !draft, getClientRects: () => draft ? [{}] : []};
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
  vm.runInNewContext(script.replace('__MAKROO_MODULE__', JSON.stringify(module)), {
    location:{origin},window,document,MutationObserver,
  });
  return {window,shell,clicks,getStyle:()=>style,observer:()=>observer?.(),capture};
}

test.each(['entry','challan','pdi','status'])('direct route %s waits for authenticated web shell', module => {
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
test('no navigation, CSS changes or bridge setup on external origin or stock management', () => {
  for(const f of [fixture('entry',{origin:'https://other.example',loggedIn:true}),
    fixture('stock',{loggedIn:true})]) {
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
  for(const route of ['Rcpage','Rcformscreen','Rcinternalpage','DeliveryChallan','Dcformscreen',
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
