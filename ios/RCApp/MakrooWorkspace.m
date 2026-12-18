#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <Vision/Vision.h>
#import <AVFoundation/AVFoundation.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTUtils.h>
#include <string.h>

static NSString *const WorkspaceHost = @"app.makroomotors.com";
static NSString *const WorkspaceHome = @"https://app.makroomotors.com/";
static NSUInteger const MaxPDFBytes = 24 * 1024 * 1024;

static BOOL TrustedURL(NSURL *url) {
  return url && [url.scheme.lowercaseString isEqualToString:@"https"] &&
    [url.host.lowercaseString isEqualToString:WorkspaceHost] &&
    (!url.port || url.port.integerValue == 443) && !url.user && !url.password;
}
static BOOL AllowedWorkbook(NSURL *url) {
  return TrustedURL(url) && [@[@"/api/export", @"/api/stock/on-date/export", @"/api/stock/bulk-upload/template"] containsObject:url.path];
}
static NSDictionary<NSString *, NSString *> *ModuleTitles(void) {
  return @{@"entry":@"RC and Number Plate Delivery", @"challan":@"Delivery Challan",
    @"pdi":@"PDI Inspection", @"status":@"Form Status", @"stock":@"Stock Management",
    @"account":@"Employee sign in", @"home":@"Employee workspace"};
}
static NSString *JSON(id value) {
  NSData *data = [NSJSONSerialization dataWithJSONObject:value options:NSJSONWritingFragmentsAllowed error:nil];
  return data ? [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] : @"null";
}
static BOOL Matches(NSString *value, NSString *pattern) {
  return [value isKindOfClass:NSString.class] && [value rangeOfString:pattern options:NSRegularExpressionSearch].location != NSNotFound;
}

@interface MakrooPortal : UIViewController <WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler, UIImagePickerControllerDelegate, UINavigationControllerDelegate>
@property(nonatomic,copy) NSString *module;
@property(nonatomic,strong) WKWebView *web;
@property(nonatomic,copy) RCTPromiseResolveBlock accountResult;
@property(nonatomic,copy) NSString *scanRequest;
@property(nonatomic) BOOL closing;
@property(nonatomic) BOOL exporting;
@property(nonatomic,strong) NSURL *downloadFile;
@property(nonatomic) BOOL accountVerified;
@property(nonatomic,strong) UIActivityIndicatorView *spinner;
@end

@implementation MakrooPortal
- (void)viewDidLoad {
  [super viewDidLoad];
  self.title = ModuleTitles()[self.module];
  self.view.backgroundColor = [UIColor colorWithRed:.94 green:.97 blue:.95 alpha:1];
  self.navigationItem.leftBarButtonItem = [[UIBarButtonItem alloc] initWithTitle:@"Back" style:UIBarButtonItemStylePlain target:self action:@selector(closeRequested)];
  self.navigationItem.rightBarButtonItem = [[UIBarButtonItem alloc] initWithBarButtonSystemItem:UIBarButtonSystemItemRefresh target:self action:@selector(refreshRequested)];
  WKWebViewConfiguration *config = [WKWebViewConfiguration new];
  config.websiteDataStore = WKWebsiteDataStore.defaultDataStore;
  [config.userContentController addScriptMessageHandler:self name:@"makrooWorkspace"];
  // This adapter is injected only in the top-level trusted HTTPS document.
  NSString *adapter = @"(function(){if(location.origin!=='https://app.makroomotors.com')return;const send=(action,args)=>window.webkit.messageHandlers.makrooWorkspace.postMessage({action,args});window.MakrooWorkspaceFiles={accountReady:()=>send('accountReady',[]),scanSerial:(target,request)=>send('scanSerial',[target,request]),savePdf:(name,data)=>send('savePdf',[name,data]),pdfError:()=>send('pdfError',[])};})();";
  [config.userContentController addUserScript:[[WKUserScript alloc] initWithSource:adapter injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
  self.web = [[WKWebView alloc] initWithFrame:CGRectZero configuration:config];
  self.web.navigationDelegate = self;
  self.web.UIDelegate = self;
  self.web.translatesAutoresizingMaskIntoConstraints = NO;
  [self.view addSubview:self.web];
  [NSLayoutConstraint activateConstraints:@[
    [self.web.topAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.topAnchor],
    [self.web.bottomAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.bottomAnchor],
    [self.web.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor],
    [self.web.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor]]];
  self.spinner = [[UIActivityIndicatorView alloc] initWithActivityIndicatorStyle:UIActivityIndicatorViewStyleMedium];
  self.spinner.translatesAutoresizingMaskIntoConstraints = NO;
  [self.view addSubview:self.spinner];
  [NSLayoutConstraint activateConstraints:@[[self.spinner.centerXAnchor constraintEqualToAnchor:self.view.centerXAnchor], [self.spinner.centerYAnchor constraintEqualToAnchor:self.view.centerYAnchor]]];
  [self.web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:WorkspaceHome]]];
}
- (void)alert:(NSString *)message {
  if (self.closing || !self.view.window || self.presentedViewController) return;
  UIAlertController *alert = [UIAlertController alertControllerWithTitle:@"Makroo Motors" message:message preferredStyle:UIAlertControllerStyleAlert];
  [alert addAction:[UIAlertAction actionWithTitle:@"OK" style:UIAlertActionStyleDefault handler:nil]];
  [self presentViewController:alert animated:YES completion:nil];
}
- (void)finish:(BOOL)verified {
  if (self.closing) return;
  self.closing = YES;
  [self.web stopLoading];
  [self.web.configuration.userContentController removeScriptMessageHandlerForName:@"makrooWorkspace"];
  RCTPromiseResolveBlock promise = self.accountResult;
  self.accountResult = nil;
  [self dismissViewControllerAnimated:YES completion:^{ if (promise) promise(@(verified)); }];
}
- (void)confirmDraft:(NSString *)action continuation:(void (^)(void))continuation {
  if (!TrustedURL(self.web.URL)) { continuation(); return; }
  [self.web evaluateJavaScript:@"(function(){var s=document.getElementById('workspace-shell');return !s||s.hidden||!window.makrooAndroidHasDraft||window.makrooAndroidHasDraft();})()" completionHandler:^(id result, NSError *error) {
    if (self.closing) return;
    if (!error && [result isKindOfClass:NSNumber.class] && ![result boolValue]) { continuation(); return; }
    UIAlertController *alert = [UIAlertController alertControllerWithTitle:@"Leave this page?" message:@"Unsaved changes may be lost." preferredStyle:UIAlertControllerStyleAlert];
    [alert addAction:[UIAlertAction actionWithTitle:@"Cancel" style:UIAlertActionStyleCancel handler:nil]];
    [alert addAction:[UIAlertAction actionWithTitle:action style:UIAlertActionStyleDestructive handler:^(__unused UIAlertAction *a){ continuation(); }]];
    [self presentViewController:alert animated:YES completion:nil];
  }];
}
- (void)closeRequested {
  if ([self.module isEqualToString:@"account"]) { [self confirmDraft:@"Leave" continuation:^{ [self finish:NO]; }]; return; }
  [self confirmDraft:@"Leave" continuation:^{ [self finish:NO]; }];
}
- (void)refreshRequested {
  [self confirmDraft:@"Refresh" continuation:^{ [self.web reload]; }];
}
- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
  NSURL *url = action.request.URL;
  if (AllowedWorkbook(url) && !self.exporting && !self.scanRequest) { decisionHandler(WKNavigationActionPolicyDownload); return; }
  if (TrustedURL(url) && action.targetFrame && action.targetFrame.mainFrame) { decisionHandler(WKNavigationActionPolicyAllow); return; }
  // Only same-origin main-frame content may use the native workspace bridge.
  if (TrustedURL(url) && !action.targetFrame) [webView loadRequest:action.request];
  decisionHandler(WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)webView decidePolicyForNavigationResponse:(WKNavigationResponse *)response decisionHandler:(void (^)(WKNavigationResponsePolicy))decisionHandler {
  if (AllowedWorkbook(response.response.URL) && !self.exporting && !self.scanRequest) { decisionHandler(WKNavigationResponsePolicyDownload); return; }
  decisionHandler(TrustedURL(response.response.URL) && response.forMainFrame ? WKNavigationResponsePolicyAllow : WKNavigationResponsePolicyCancel);
}
- (void)webView:(WKWebView *)webView navigationAction:(WKNavigationAction *)action didBecomeDownload:(WKDownload *)download { download.delegate = self; }
- (void)webView:(WKWebView *)webView navigationResponse:(WKNavigationResponse *)response didBecomeDownload:(WKDownload *)download { download.delegate = self; }
- (void)download:(WKDownload *)download decideDestinationUsingResponse:(NSURLResponse *)response suggestedFilename:(NSString *)suggestedFilename completionHandler:(void (^)(NSURL *))completionHandler {
  if (!AllowedWorkbook(response.URL) || self.exporting || self.closing || response.expectedContentLength > 64*1024*1024) { completionHandler(nil); return; }
  self.exporting = YES;
  NSURL *folder = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:NSUUID.UUID.UUIDString] isDirectory:YES];
  if (![NSFileManager.defaultManager createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:nil]) {
    self.exporting = NO; completionHandler(nil); return;
  }
  NSString *name = suggestedFilename.lastPathComponent;
  name = [name stringByReplacingOccurrencesOfString:@"[^A-Za-z0-9_. -]" withString:@"_" options:NSRegularExpressionSearch range:NSMakeRange(0,name.length)];
  if (![name.lowercaseString hasSuffix:@".xlsx"] || [name hasPrefix:@"."] || name.length > 120) name = @"Makroo-Stock.xlsx";
  self.downloadFile = [folder URLByAppendingPathComponent:name];
  completionHandler(self.downloadFile);
}
- (void)downloadDidFinish:(WKDownload *)download {
  NSURL *file = self.downloadFile; self.downloadFile = nil;
  if (!file) { self.exporting = NO; return; }
  NSNumber *size = nil; [file getResourceValue:&size forKey:NSURLFileSizeKey error:nil];
  NSFileHandle *handle = [NSFileHandle fileHandleForReadingFromURL:file error:nil];
  NSData *prefix = [handle readDataOfLength:4]; [handle closeFile];
  if (size.unsignedLongLongValue > 64*1024*1024 || prefix.length != 4 || memcmp(prefix.bytes,"PK\003\004",4) != 0 || self.closing || self.presentedViewController) {
    self.exporting = NO; [NSFileManager.defaultManager removeItemAtURL:file.URLByDeletingLastPathComponent error:nil]; [self alert:@"Invalid or oversized workbook."]; return;
  }
  UIActivityViewController *sheet = [[UIActivityViewController alloc] initWithActivityItems:@[file] applicationActivities:nil];
  sheet.popoverPresentationController.sourceView = self.view;
  sheet.popoverPresentationController.sourceRect = CGRectMake(CGRectGetMidX(self.view.bounds),CGRectGetMidY(self.view.bounds),1,1);
  sheet.completionWithItemsHandler = ^(UIActivityType type,BOOL done,NSArray *items,NSError *error){ self.exporting = NO; [NSFileManager.defaultManager removeItemAtURL:file.URLByDeletingLastPathComponent error:nil]; };
  [self presentViewController:sheet animated:YES completion:nil];
}
- (void)download:(WKDownload *)download didFailWithError:(NSError *)error resumeData:(NSData *)resumeData {
  if (self.downloadFile) [NSFileManager.defaultManager removeItemAtURL:self.downloadFile.URLByDeletingLastPathComponent error:nil];
  self.downloadFile = nil; self.exporting = NO; [self alert:@"Workbook download failed. Please try again."];
}
- (void)download:(WKDownload *)download willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request decisionHandler:(void (^)(WKDownloadRedirectPolicy))decisionHandler {
  decisionHandler(AllowedWorkbook(request.URL) ? WKDownloadRedirectPolicyAllow : WKDownloadRedirectPolicyCancel);
}
- (void)webView:(WKWebView *)webView didStartProvisionalNavigation:(WKNavigation *)navigation { [self.spinner startAnimating]; }
- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
  [self.spinner stopAnimating]; if (error.code != NSURLErrorCancelled) [self alert:@"Could not load the workspace. Check your connection and refresh."];
}
- (void)webView:(WKWebView *)webView didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error {
  [self.spinner stopAnimating]; if (error.code != NSURLErrorCancelled) [self alert:@"Unable to load the workspace. Please refresh."];
}
- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
  [self.spinner stopAnimating];
  if (!TrustedURL(webView.URL) || self.closing) return;
  NSError *error = nil;
  NSString *presentation = [NSString stringWithContentsOfURL:[NSBundle.mainBundle URLForResource:@"workspace-android" withExtension:@"js"] encoding:NSUTF8StringEncoding error:&error];
  NSString *scanner = [NSString stringWithContentsOfURL:[NSBundle.mainBundle URLForResource:@"workspace-scanner" withExtension:@"js"] encoding:NSUTF8StringEncoding error:&error];
  if (!presentation || !scanner) { [self alert:@"Workspace integration resources are missing."]; return; }
  NSString *script = [presentation stringByReplacingOccurrencesOfString:@"__MAKROO_MODULE__" withString:JSON(self.module)];
  [webView evaluateJavaScript:script completionHandler:^(id result, NSError *e) {
    if (!e && TrustedURL(webView.URL) && !self.closing) [webView evaluateJavaScript:scanner completionHandler:nil];
    else if (e) [self alert:@"Workspace integration could not initialize. Please refresh."];
  }];
}
- (void)webView:(WKWebView *)webView runJavaScriptAlertPanelWithMessage:(NSString *)message initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(void))completionHandler {
  if (!frame.mainFrame || !TrustedURL(frame.request.URL) || self.closing || self.presentedViewController) { completionHandler(); return; }
  UIAlertController *alert = [UIAlertController alertControllerWithTitle:@"Makroo Motors" message:message preferredStyle:UIAlertControllerStyleAlert];
  [alert addAction:[UIAlertAction actionWithTitle:@"OK" style:UIAlertActionStyleDefault handler:^(__unused UIAlertAction *a){ completionHandler(); }]];
  [self presentViewController:alert animated:YES completion:nil];
}
- (void)webView:(WKWebView *)webView runJavaScriptConfirmPanelWithMessage:(NSString *)message initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(BOOL))completionHandler {
  if (!frame.mainFrame || !TrustedURL(frame.request.URL) || self.closing || self.presentedViewController) { completionHandler(NO); return; }
  UIAlertController *alert = [UIAlertController alertControllerWithTitle:@"Makroo Motors" message:message preferredStyle:UIAlertControllerStyleAlert];
  [alert addAction:[UIAlertAction actionWithTitle:@"Cancel" style:UIAlertActionStyleCancel handler:^(__unused UIAlertAction *a){ completionHandler(NO); }]];
  [alert addAction:[UIAlertAction actionWithTitle:@"Continue" style:UIAlertActionStyleDefault handler:^(__unused UIAlertAction *a){ completionHandler(YES); }]];
  [self presentViewController:alert animated:YES completion:nil];
}
- (void)webView:(WKWebView *)webView runJavaScriptTextInputPanelWithPrompt:(NSString *)prompt defaultText:(NSString *)defaultText initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(NSString *))completionHandler {
  if (!frame.mainFrame || !TrustedURL(frame.request.URL) || self.closing || self.presentedViewController) { completionHandler(nil); return; }
  UIAlertController *alert = [UIAlertController alertControllerWithTitle:@"Makroo Motors" message:prompt preferredStyle:UIAlertControllerStyleAlert];
  [alert addTextFieldWithConfigurationHandler:^(UITextField *field){ field.text = defaultText; }];
  [alert addAction:[UIAlertAction actionWithTitle:@"Cancel" style:UIAlertActionStyleCancel handler:^(__unused UIAlertAction *a){ completionHandler(nil); }]];
  [alert addAction:[UIAlertAction actionWithTitle:@"Continue" style:UIAlertActionStyleDefault handler:^(__unused UIAlertAction *a){ completionHandler(alert.textFields.firstObject.text); }]];
  [self presentViewController:alert animated:YES completion:nil];
}
- (BOOL)trustedMessage:(WKScriptMessage *)message {
  WKSecurityOrigin *origin = message.frameInfo.securityOrigin;
  return !self.closing && message.frameInfo.mainFrame && message.webView == self.web &&
    [origin.protocol isEqualToString:@"https"] && [origin.host isEqualToString:WorkspaceHost] &&
    (origin.port == 0 || origin.port == 443) && TrustedURL(self.web.URL);
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
  if (![self trustedMessage:message] || ![message.body isKindOfClass:NSDictionary.class]) return;
  NSDictionary *body = message.body;
  NSString *action = body[@"action"];
  NSArray *args = body[@"args"];
  if (![action isKindOfClass:NSString.class] || ![args isKindOfClass:NSArray.class]) return;
  if ([action isEqualToString:@"accountReady"] && [self.module isEqualToString:@"account"] && !self.accountVerified) {
    [self.web evaluateJavaScript:@"(function(){var s=document.getElementById('workspace-shell');return !!s&&!s.hidden;})()" completionHandler:^(id result, NSError *error) {
      if (!error && [result isKindOfClass:NSNumber.class] && [result boolValue] && TrustedURL(self.web.URL) && !self.closing) {
        self.accountVerified = YES; [self finish:YES];
      }
    }];
  } else if ([action isEqualToString:@"scanSerial"] && args.count == 2) {
    [self scanTarget:args[0] request:args[1]];
  } else if ([action isEqualToString:@"savePdf"] && args.count == 2) {
    [self savePDF:args[0] encoded:args[1]];
  } else if ([action isEqualToString:@"pdfError"]) [self alert:@"Unable to prepare PDF. Please try again."];
}
- (void)sendScan:(NSString *)request values:(NSArray *)values mode:(NSString *)mode {
  if (!TrustedURL(self.web.URL) || self.closing) return;
  [self.web evaluateJavaScript:[NSString stringWithFormat:@"window.makrooAndroidScanResult&&window.makrooAndroidScanResult(%@,%@,%@)",JSON(request),JSON(values),JSON(mode)] completionHandler:nil];
}
- (void)completeScan:(NSArray *)values mode:(NSString *)mode {
  NSString *request = self.scanRequest;
  self.scanRequest = nil;
  if (request) [self sendScan:request values:values mode:mode];
}
- (void)scanTarget:(NSString *)target request:(NSString *)request {
  NSSet *allowed = [NSSet setWithArray:@[@"rc-chassis",@"rc-engine",@"challan-chassis",@"challan-engine",@"pdi-stock-chassis",@"pdi-stock-engine",@"pdi-form-chassis",@"pdi-form-engine",@"pdi-tyreFrontLeft",@"pdi-tyreFrontRight",@"pdi-tyreRearLeft",@"pdi-tyreRearRight",@"pdi-batterySerial"]];
  if (![target isKindOfClass:NSString.class] || ![allowed containsObject:target] || !Matches(request,@"^[A-Za-z0-9_-]{1,80}$")) return;
  if (self.scanRequest || self.exporting || self.presentedViewController) { [self sendScan:request values:@[] mode:@"qr"]; return; }
  self.scanRequest = request;
  if (![UIImagePickerController isSourceTypeAvailable:UIImagePickerControllerSourceTypeCamera]) {
    [self completeScan:@[] mode:@"qr"]; [self alert:@"Camera is unavailable on this device."]; return;
  }
  AVAuthorizationStatus status = [AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeVideo];
  if (status == AVAuthorizationStatusDenied || status == AVAuthorizationStatusRestricted) {
    [self completeScan:@[] mode:@"qr"]; [self alert:@"Allow camera access in Settings to scan serial numbers."]; return;
  }
  if (status == AVAuthorizationStatusNotDetermined) {
    [AVCaptureDevice requestAccessForMediaType:AVMediaTypeVideo completionHandler:^(BOOL granted){
      dispatch_async(dispatch_get_main_queue(), ^{ if (self.closing) return; if (granted) [self showCamera]; else { [self completeScan:@[] mode:@"qr"]; [self alert:@"Camera permission was not granted."]; } });
    }]; return;
  }
  [self showCamera];
}
- (void)showCamera {
  if (self.closing || !self.scanRequest) return;
  UIImagePickerController *picker = [UIImagePickerController new];
  picker.sourceType = UIImagePickerControllerSourceTypeCamera;
  picker.cameraCaptureMode = UIImagePickerControllerCameraCaptureModePhoto;
  picker.delegate = self;
  picker.modalPresentationStyle = UIModalPresentationFullScreen;
  [self presentViewController:picker animated:YES completion:nil];
}
- (void)imagePickerControllerDidCancel:(UIImagePickerController *)picker {
  [picker dismissViewControllerAnimated:YES completion:^{ [self completeScan:@[] mode:@"qr"]; }];
}
- (void)imagePickerController:(UIImagePickerController *)picker didFinishPickingMediaWithInfo:(NSDictionary<UIImagePickerControllerInfoKey,id> *)info {
  UIImage *image = info[UIImagePickerControllerOriginalImage];
  [picker dismissViewControllerAnimated:YES completion:^{
    if (!image) { [self completeScan:@[] mode:@"qr"]; return; }
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0), ^{
      // Draw upright and downsize only very large images before local analysis.
      CGFloat scale = MIN(1.0, 3200.0/MAX(image.size.width,image.size.height));
      CGSize size = CGSizeMake(MAX(1,image.size.width*scale),MAX(1,image.size.height*scale));
      UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat defaultFormat]; format.scale = 1;
      UIImage *upright = [[[UIGraphicsImageRenderer alloc] initWithSize:size format:format] imageWithActions:^(UIGraphicsImageRendererContext *ctx){ [image drawInRect:(CGRect){CGPointZero,size}]; }];
      NSMutableArray *codes = [NSMutableArray array], *lines = [NSMutableArray array];
      if (upright.CGImage) {
        VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCGImage:upright.CGImage options:@{}];
        VNDetectBarcodesRequest *barcode = [VNDetectBarcodesRequest new];
        if ([handler performRequests:@[barcode] error:nil]) for (VNBarcodeObservation *observation in barcode.results) {
          if (observation.payloadStringValue.length && codes.count < 32) [codes addObject:[observation.payloadStringValue substringToIndex:MIN(4096,observation.payloadStringValue.length)]];
        }
        VNRecognizeTextRequest *ocr = [VNRecognizeTextRequest new];
        ocr.recognitionLevel = VNRequestTextRecognitionLevelAccurate; ocr.usesLanguageCorrection = NO;
        if ([handler performRequests:@[ocr] error:nil]) for (VNRecognizedTextObservation *observation in ocr.results) {
          NSString *line = [observation topCandidates:1].firstObject.string;
          if (line.length && lines.count < 24) [lines addObject:[line substringToIndex:MIN(4096,line.length)]];
        }
      }
      NSMutableArray *combined = [codes mutableCopy]; [combined addObjectsFromArray:lines];
      dispatch_async(dispatch_get_main_queue(), ^{ [self completeScan:combined mode:codes.count ? @"qr" : @"text"]; });
    });
  }];
}
- (void)savePDF:(NSString *)filename encoded:(NSString *)encoded {
  if (self.exporting || self.scanRequest || self.presentedViewController) { [self alert:@"Finish the current action first."]; return; }
  if (![filename isKindOfClass:NSString.class] || ![encoded isKindOfClass:NSString.class] ||
      ![filename.lowercaseString hasSuffix:@".pdf"] || !encoded.length || encoded.length > MaxPDFBytes*4/3+16) { [self alert:@"Invalid or oversized PDF."]; return; }
  self.exporting = YES;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY,0), ^{
    NSData *data = [[NSData alloc] initWithBase64EncodedString:encoded options:0];
    if (data.length < 5 || data.length > MaxPDFBytes || memcmp(data.bytes,"%PDF-",5) != 0) {
      dispatch_async(dispatch_get_main_queue(), ^{ self.exporting = NO; [self alert:@"Invalid PDF."]; }); return;
    }
    NSString *safe = [filename.lastPathComponent stringByReplacingOccurrencesOfString:@"[^A-Za-z0-9_. -]" withString:@"_" options:NSRegularExpressionSearch range:NSMakeRange(0,filename.lastPathComponent.length)];
    if (safe.length > 120) safe = [[safe substringToIndex:115] stringByAppendingString:@".pdf"];
    if (safe.length < 5 || [safe hasPrefix:@"."]) safe = @"Makroo-Document.pdf";
    NSURL *folder = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:NSUUID.UUID.UUIDString] isDirectory:YES];
    NSURL *file = [folder URLByAppendingPathComponent:safe];
    NSError *error = nil;
    BOOL ok = [NSFileManager.defaultManager createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:&error] &&
      [data writeToURL:file options:NSDataWritingAtomic error:&error];
    dispatch_async(dispatch_get_main_queue(), ^{
      if (!ok || self.closing || !TrustedURL(self.web.URL) || self.presentedViewController) {
        self.exporting = NO; [NSFileManager.defaultManager removeItemAtURL:folder error:nil];
        if (!self.closing) [self alert:@"Could not prepare PDF."]; return;
      }
      UIActivityViewController *sheet = [[UIActivityViewController alloc] initWithActivityItems:@[file] applicationActivities:nil];
      sheet.popoverPresentationController.sourceView = self.view;
      sheet.popoverPresentationController.sourceRect = CGRectMake(CGRectGetMidX(self.view.bounds),CGRectGetMidY(self.view.bounds),1,1);
      sheet.completionWithItemsHandler = ^(UIActivityType type,BOOL done,NSArray *items,NSError *shareError){
        self.exporting = NO; [NSFileManager.defaultManager removeItemAtURL:folder error:nil];
      };
      [self presentViewController:sheet animated:YES completion:nil];
    });
  });
}
@end

@interface MakrooWorkspace : NSObject <RCTBridgeModule>
@end
@implementation MakrooWorkspace
RCT_EXPORT_MODULE(MakrooWorkspace)
+ (BOOL)requiresMainQueueSetup { return YES; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }
- (void)presentModule:(NSString *)module resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  UIViewController *presenter = RCTPresentedViewController();
  if (!presenter || !presenter.view.window || [presenter isKindOfClass:MakrooPortal.class] || presenter.presentedViewController) {
    reject(@"WORKSPACE_BUSY",@"Please return to the dashboard and try again.",nil); return;
  }
  MakrooPortal *portal = [MakrooPortal new]; portal.module = module;
  BOOL login = [module isEqualToString:@"account"];
  if (login) portal.accountResult = resolve;
  UINavigationController *nav = [[UINavigationController alloc] initWithRootViewController:portal];
  nav.modalPresentationStyle = UIModalPresentationFullScreen;
  UINavigationBarAppearance *appearance = [UINavigationBarAppearance new]; [appearance configureWithOpaqueBackground];
  appearance.backgroundColor = [UIColor colorWithRed:.07 green:.23 blue:.18 alpha:1];
  appearance.titleTextAttributes = @{NSForegroundColorAttributeName:UIColor.whiteColor};
  nav.navigationBar.standardAppearance = appearance; nav.navigationBar.scrollEdgeAppearance = appearance;
  nav.navigationBar.tintColor = UIColor.whiteColor;
  [presenter presentViewController:nav animated:YES completion:^{ if (!login) resolve(nil); }];
}
RCT_EXPORT_METHOD(openAccount:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
  [self presentModule:@"account" resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(open:(NSString *)module resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
  if (![module isKindOfClass:NSString.class] || !ModuleTitles()[module] || [module isEqualToString:@"account"]) { reject(@"INVALID_MODULE",@"Unknown workspace module.",nil); return; }
  [self presentModule:module resolve:resolve reject:reject];
}
RCT_EXPORT_METHOD(clearSession:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject) {
  WKWebsiteDataStore *store = WKWebsiteDataStore.defaultDataStore;
  [store removeDataOfTypes:WKWebsiteDataStore.allWebsiteDataTypes modifiedSince:NSDate.distantPast completionHandler:^{ resolve(nil); }];
}
@end
