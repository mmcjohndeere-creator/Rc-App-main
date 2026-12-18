const fs = require('fs');
const assert = require('assert');
const native = fs.readFileSync('ios/RCApp/MakrooWorkspace.m','utf8');
const project = fs.readFileSync('ios/RCApp.xcodeproj/project.pbxproj','utf8');
const plist = fs.readFileSync('ios/RCApp/Info.plist','utf8');
const workflow = fs.readFileSync('.github/workflows/ios-private-test.yml','utf8');

test('iOS exports the exact shared React Native workspace interface', () => {
  for (const method of ['openAccount', 'open', 'clearSession']) assert(native.includes('RCT_EXPORT_METHOD('+method+':'));
  for (const module of ['entry','challan','pdi','status','stock','account','home']) assert(native.includes('@"'+module+'"'));
  assert(native.includes('RCT_EXPORT_MODULE(MakrooWorkspace)'));
});
test('native bridge fails closed for foreign frames and origins', () => {
  assert(native.includes('message.frameInfo.mainFrame'));
  assert(native.includes('TrustedURL(self.web.URL)'));
  assert(native.includes('origin.protocol isEqualToString:@"https"'));
  assert(native.includes('origin.host isEqualToString:WorkspaceHost'));
  assert(native.includes('forMainFrameOnly:YES'));
  assert(native.includes('!s.hidden'));
});
test('identical workspace and scanner scripts are packaged for iOS', () => {
  for (const asset of ['workspace-android.js','workspace-scanner.js']) {
    assert(project.includes('../android/app/src/main/assets/'+asset));
    assert(project.includes(asset+' in Resources'));
  }
  assert(project.includes('MakrooWorkspace.m in Sources'));
  assert(native.includes('makrooAndroidScanResult'));
  assert(native.includes('VNDetectBarcodesRequest'));
  assert(native.includes('VNRecognizeTextRequest'));
  assert(native.includes('MaxPDFBytes'));
  assert(native.includes('UIActivityViewController'));
});
test('camera permissions and private non-publishing workflow', () => {
  assert(plist.includes('NSCameraUsageDescription'));
  assert(plist.includes('NSPhotoLibraryUsageDescription'));
  assert(workflow.includes('CODE_SIGNING_ALLOWED=NO'));
  assert(workflow.includes('generic/platform=iOS Simulator'));
  assert(!/altool|notarytool|upload-to-app-store|pilot upload/.test(workflow));
});
