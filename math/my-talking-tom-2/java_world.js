// Java side of My Talking Tom 2 (Outfit7 Starlite engine on SDL2, package com.outfit7.mytalkingtom2),
// reimplemented for the browser: the UnityPlayer start-up sequence (initJni -> surface ->
// resume -> focus -> nativeRender every frame), MotionEvent input, and the Android objects
// Unity's native code queries through JNI (context, paths, display, build info).
cfg.java = cfg.java || {methods: {}, fields: {}, ctors: {}, objects: {}, seen: {}};
(() => {
  const J = cfg.java, m = J.methods, F = J.fields;
  const PKG = 'com.outfit7.mytalkingtom2';
  const APK = '/data/app/' + PKG + '-1/base.apk';
  const DATA = '/data/data/' + PKG;
  const EXT = '/sdcard/Android/data/' + PKG;
  cfg.game = {pkg: PKG, dirs: ['files', 'cache', 'shared_prefs', 'no_backup'], chdir: '/', glWorker: true};
  const M = () => cfg;
  const S = h => (h ? M().jget(h) : null);
  const out = (t, k) => (typeof window.out === 'function' ? window.out(t, k) : console.log(t));
  const jobj = c => M().ccall('jni_java_object', 'number', ['string'], [c]);
  // an object whose instance fields / getters come from a JS object
  const newObj = (cls, fields) => {
    const h = jobj(cls);
    J.objects[h] = Object.assign(J.objects[h] || {}, fields || {});
    return h;
  };
  const field = (self, k) => (J.objects[self] || {})[k];
  // ?jtrace=1: log every Java method / field lookup (first 400)
  if (/[?&]jtrace=1/.test(location.search)) {
    let n = 0;
    const trap = (what) => ({get(t, k) { if (typeof k === 'string' && !k.startsWith("*") && n < 4000) { n++; console.log(`[jtrace] ${what} ${k}`); } return t[k]; }});
    J.methods = new Proxy(J.methods, trap('call'));
    J.fields = new Proxy(J.fields, trap('field'));
  }
  const once = (key, make) => (J._once = J._once || {})[key] || (J._once[key] = make());

  // ---------------------------------------------------------------- display (portrait canvas)
  const DENSITY = 2;
  const W = () => cfg.canvas.width, H = () => cfg.canvas.height;
  const metrics = () => ({widthPixels: W(), heightPixels: H(), density: DENSITY, densityDpi: 160 * DENSITY,
                          scaledDensity: DENSITY, xdpi: 160 * DENSITY, ydpi: 160 * DENSITY});
  const fillMetrics = (self, [dm]) => { if (dm) J.objects[dm] = Object.assign(J.objects[dm] || {}, metrics()); };

  // ---------------------------------------------------------------- classes
  const loadClass = (self, [n]) => M().ccall('jni_find_class', 'number', ['string'], [(S(n) || '').replace(/\./g, '/')]);
  m['java/lang/ClassLoader.loadClass'] = loadClass;
  m['java/lang/Class.forName'] = loadClass;
  m['*.getClassLoader'] = () => jobj('java/lang/ClassLoader');

  // ---------------------------------------------------------------- activity / context
  const activity = () => once('activity', () => newObj('com/unity3d/player/UnityPlayerActivity'));
  F['com/unity3d/player/UnityPlayer.currentActivity'] = () => activity();
  m['*.getApplicationContext'] = () => activity();
  m['*.getApplication'] = () => activity();
  m['*.getBaseContext'] = () => activity();
  m['*.getPackageName'] = () => PKG;
  m['*.getPackageCodePath'] = () => APK;
  m['*.getPackageResourcePath'] = () => APK;
  const appInfo = () => once('appinfo', () => newObj('android/content/pm/ApplicationInfo', {
    packageName: PKG, sourceDir: APK, publicSourceDir: APK, dataDir: DATA,
    nativeLibraryDir: '/data/app/' + PKG + '-1/lib/arm64', processName: PKG,
    flags: 0, targetSdkVersion: 29, minSdkVersion: 19, uid: 10123, enabled: 1, metaData: 0,
  }));
  m['*.getApplicationInfo'] = () => appInfo();
  m['*.getPackageManager'] = () => jobj('android/content/pm/PackageManager');
  m['android/content/pm/PackageManager.getApplicationInfo'] = () => appInfo();
  m['android/content/pm/PackageManager.getPackageInfo'] = () => once('pkginfo', () => newObj('android/content/pm/PackageInfo',
    {packageName: PKG, versionName: '5.7.2.1026', versionCode: 1026, firstInstallTime: 0n, lastUpdateTime: 0n, applicationInfo: appInfo()}));
  m['android/content/pm/PackageManager.hasSystemFeature'] = (self, [n]) => /touchscreen|opengles/.test(S(n) || '') ? 1 : 0;
  m['android/content/pm/PackageManager.checkPermission'] = () => 0;          // PERMISSION_GRANTED
  m['*.checkCallingOrSelfPermission'] = () => 0;
  m['*.checkSelfPermission'] = () => 0;
  m['*.isFinishing'] = () => 0;
  m['*.getRequestedOrientation'] = () => 1;                                    // portrait
  m['*.getIntent'] = () => jobj('android/content/Intent');
  m['android/content/Intent.getData'] = () => 0;
  m['android/content/Intent.getAction'] = () => 'android.intent.action.MAIN';
  // Unity reads its command line from the launch intent's "unity" extra. -systemallocator:
  // plain malloc-backed allocators instead of the Dynamic Heap, which reserves 256 MB virtual
  // regions (each one would be real memory in wasm: six of them filled the 4 GB maximum)
  const UNITY_ARGS = '-systemallocator';
  m['android/content/Intent.getStringExtra'] = (self, [k]) => { out(`[java] Intent.getStringExtra(${S(k)})`); return S(k) === 'unity' ? UNITY_ARGS : null; };
  m['android/content/Intent.hasExtra'] = (self, [k]) => (S(k) === 'unity' ? 1 : 0);
  m['android/content/Intent.getExtras'] = () => newObj('android/os/Bundle', {extras: {unity: UNITY_ARGS}});
  const bget = (self, k) => { const e = field(self, 'extras') || {}; return e[S(k)]; };
  m['android/os/Bundle.getString'] = (self, [k, d]) => { const v = bget(self, k); return v !== undefined ? v : (d ? S(d) : null); };
  m['android/os/Bundle.get'] = (self, [k]) => { const v = bget(self, k); return v !== undefined ? v : null; };
  m['android/os/Bundle.containsKey'] = (self, [k]) => (bget(self, k) !== undefined ? 1 : 0);
  m['android/os/Bundle.getBoolean'] = (self, [k, d]) => (d ? 1 : 0);
  m['android/os/Bundle.getInt'] = (self, [k, d]) => d || 0;
  m['android/os/Bundle.isEmpty'] = self => (Object.keys(field(self, 'extras') || {}).length ? 0 : 1);
  m['android/os/Bundle.keySet'] = self => newObj('java/util/Set', {items: Object.keys(field(self, 'extras') || {}).map(k => M().jstr(k))});

  // ---------------------------------------------------------------- files
  const file = p => newObj('java/io/File', {path: p});
  m['*.getFilesDir'] = () => file(DATA + '/files');
  m['*.getCacheDir'] = () => file(DATA + '/cache');
  m['*.getNoBackupFilesDir'] = () => file(DATA + '/no_backup');
  m['*.getDataDir'] = () => file(DATA);
  m['*.getExternalFilesDir'] = () => file(EXT + '/files');
  m['*.getExternalCacheDir'] = () => file(EXT + '/cache');
  m['*.getObbDir'] = () => file('/sdcard/Android/obb/' + PKG);
  m['*.getExternalFilesDirs'] = () => {
    const a = M().ccall('jni_new_object_array', 'number', ['number', 'string'], [1, 'java/io/File']);
    M()._jni_object_array_set(a, 0, file(EXT + '/files'));
    return a;
  };
  m['android/os/Environment.getExternalStorageDirectory'] = () => file('/sdcard');
  m['android/os/Environment.getExternalStorageState'] = () => 'mounted';
  m['android/os/Environment.getDataDirectory'] = () => file('/data');
  for (const g of ['getPath', 'getAbsolutePath', 'getCanonicalPath', 'toString'])
    m['java/io/File.' + g] = self => field(self, 'path') || '/';
  m['java/io/File.getAbsoluteFile'] = self => self;
  m['java/io/File.exists'] = () => 1;
  m['java/io/File.isDirectory'] = () => 1;
  m['java/io/File.mkdirs'] = self => { try { M().FS.mkdirTree(field(self, 'path')); } catch (e) {} return 1; };

  // ---------------------------------------------------------------- resources / display / window
  m['*.getResources'] = () => jobj('android/content/res/Resources');
  m['android/content/res/Resources.getConfiguration'] = () => once('config', () => newObj('android/content/res/Configuration',
    {orientation: 1, screenLayout: 0x12, densityDpi: 160 * DENSITY, keyboard: 1, keyboardHidden: 2, hardKeyboardHidden: 2,
     navigation: 1, touchscreen: 3, uiMode: 0x11, screenWidthDp: 360, screenHeightDp: 640, smallestScreenWidthDp: 360,
     fontScale: 1, mcc: 0, mnc: 0}));
  m['android/content/res/Resources.getDisplayMetrics'] = () => newObj('android/util/DisplayMetrics', metrics());
  m['android/content/res/Resources.getIdentifier'] = () => 0;
  m['*.getWindowManager'] = () => jobj('android/view/WindowManager');
  m['*.getWindow'] = () => jobj('android/view/Window');
  m['*.getDefaultDisplay'] = () => jobj('android/view/Display');
  m['*.getDisplay'] = () => jobj('android/view/Display');
  m['android/view/Display.getMetrics'] = fillMetrics;
  m['android/view/Display.getRealMetrics'] = fillMetrics;
  m['android/view/Display.getRotation'] = () => 0;
  m['android/view/Display.getOrientation'] = () => 0;
  m['android/view/Display.getRefreshRate'] = () => 60;
  m['android/view/Display.getDisplayId'] = () => 0;
  m['android/view/Display.getWidth'] = () => W();
  m['android/view/Display.getHeight'] = () => H();
  m['android/view/Display.getName'] = () => 'Built-in Screen';
  m['android/view/Display.getCutout'] = () => 0;
  m['android/view/WindowInsets.getDisplayCutout'] = () => 0;

  // ---------------------------------------------------------------- system info
  Object.assign(F, {
    'android/os/Build.MODEL': 'Web Browser', 'android/os/Build.MANUFACTURER': 'Web', 'android/os/Build.BRAND': 'web',
    'android/os/Build.DEVICE': 'web', 'android/os/Build.PRODUCT': 'web', 'android/os/Build.HARDWARE': 'web',
    'android/os/Build.BOARD': 'web', 'android/os/Build.ID': 'QQ3A', 'android/os/Build.TAGS': 'release-keys',
    'android/os/Build.TYPE': 'user', 'android/os/Build.FINGERPRINT': 'web/web/web:10/QQ3A/1:user/release-keys',
    'android/os/Build.CPU_ABI': 'arm64-v8a', 'android/os/Build.CPU_ABI2': '',
    'android/os/Build$VERSION.SDK_INT': 29, 'android/os/Build$VERSION.RELEASE': '10',
    'android/os/Build$VERSION.INCREMENTAL': '1', 'android/os/Build$VERSION.CODENAME': 'REL',
    'android/os/Build$VERSION.PREVIEW_SDK_INT': 0, 'android/os/Build$VERSION.SECURITY_PATCH': '2020-06-05',
  });
  m['android/os/Build.getSerial'] = () => 'unknown';
  m['android/os/Process.myPid'] = () => 4242;
  m['android/os/Process.myUid'] = () => 10123;
  m['android/os/Process.myTid'] = () => 4242;
  const androidId = () => {
    let id = null;
    try { id = localStorage.getItem('mt2.androidid'); } catch (e) {}
    if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem('mt2.androidid', id); } catch (e) {} }
    return id;
  };
  m['android/provider/Settings$Secure.getString'] = (self, [cr, n]) => S(n) === 'android_id' ? androidId() : null;
  m['android/provider/Settings$System.getInt'] = (self, [cr, n, def]) => (def !== undefined ? def : 0);
  m['android/provider/Settings$System.getString'] = () => null;
  m['*.getContentResolver'] = () => jobj('android/content/ContentResolver');
  m['java/util/Locale.getDefault'] = () => jobj('java/util/Locale');
  m['java/util/Locale.getLanguage'] = () => (navigator.language || 'en').split('-')[0];
  m['java/util/Locale.getCountry'] = () => ((navigator.language || 'en-US').split('-')[1] || 'US');
  m['java/util/Locale.toString'] = () => (navigator.language || 'en-US').replace('-', '_');
  m['java/util/TimeZone.getDefault'] = () => jobj('java/util/TimeZone');
  m['java/util/TimeZone.getID'] = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  m['java/util/TimeZone.getRawOffset'] = () => -new Date().getTimezoneOffset() * 60000;
  m['java/lang/System.getProperty'] = (self, [k]) => ({'java.vm.version': '2.1.0', 'os.arch': 'aarch64', 'http.agent': 'Dalvik/2.1.0',
    'line.separator': '\n', 'file.separator': '/'})[S(k)] || null;
  m['java/lang/System.currentTimeMillis'] = () => BigInt(Date.now());
  m['java/lang/System.nanoTime'] = () => BigInt(Math.round(performance.now() * 1e6));
  m['java/lang/Runtime.getRuntime'] = () => jobj('java/lang/Runtime');
  m['java/lang/Runtime.availableProcessors'] = () => 4;
  m['java/lang/Runtime.maxMemory'] = () => 512n << 20n;
  m['java/lang/Runtime.totalMemory'] = () => 256n << 20n;
  m['java/lang/Runtime.freeMemory'] = () => 128n << 20n;
  m['java/lang/Thread.currentThread'] = () => jobj('java/lang/Thread');
  m['java/lang/Thread.getName'] = () => 'UnityMain';
  m['java/lang/Thread.getId'] = () => 1n;

  // ---------------------------------------------------------------- system services
  const SERVICES = {activity: 'android/app/ActivityManager', audio: 'android/media/AudioManager', window: 'android/view/WindowManager',
    connectivity: 'android/net/ConnectivityManager', phone: 'android/telephony/TelephonyManager', power: 'android/os/PowerManager',
    vibrator: 'android/os/Vibrator', input: 'android/hardware/input/InputManager', display: 'android/hardware/display/DisplayManager',
    clipboard: 'android/content/ClipboardManager', wifi: 'android/net/wifi/WifiManager', input_method: 'android/view/inputmethod/InputMethodManager'};
  m['*.getSystemService'] = (self, [n]) => jobj(SERVICES[S(n)] || 'java/lang/Object');
  m['android/media/AudioManager.getProperty'] = (self, [k]) => ({'android.media.property.OUTPUT_SAMPLE_RATE': '48000',
    'android.media.property.OUTPUT_FRAMES_PER_BUFFER': '960'})[S(k)] || null;
  m['android/media/AudioManager.getStreamVolume'] = () => 10;
  m['android/media/AudioManager.getStreamMaxVolume'] = () => 15;
  m['android/media/AudioManager.getRingerMode'] = () => 2;
  m['android/media/AudioManager.requestAudioFocus'] = () => 1;
  m['android/media/AudioManager.isMusicActive'] = () => 0;
  m['android/media/AudioManager.isBluetoothA2dpOn'] = () => 0;
  m['android/media/AudioManager.isWiredHeadsetOn'] = () => 0;
  m['android/net/ConnectivityManager.getActiveNetworkInfo'] = () => jobj('android/net/NetworkInfo');
  m['android/net/NetworkInfo.isConnected'] = () => 1;
  m['android/net/NetworkInfo.getType'] = () => 1;                              // TYPE_WIFI
  m['android/os/PowerManager.isPowerSaveMode'] = () => 0;
  m['android/os/PowerManager.isInteractive'] = () => 1;
  m['android/os/PowerManager.isScreenOn'] = () => 1;
  m['android/telephony/TelephonyManager.getNetworkOperatorName'] = () => '';
  m['android/telephony/TelephonyManager.getSimCountryIso'] = () => '';
  m['android/os/Vibrator.hasVibrator'] = () => 0;
  m['android/app/ActivityManager.getMemoryClass'] = () => 512;
  m['android/app/ActivityManager.getLargeMemoryClass'] = () => 512;
  m['android/app/ActivityManager.isLowRamDevice'] = () => 0;
  m['android/app/ActivityManager.getMemoryInfo'] = (self, [mi]) => {
    if (mi) J.objects[mi] = Object.assign(J.objects[mi] || {}, {availMem: 1024n << 20n, totalMem: 4096n << 20n, threshold: 128n << 20n, lowMemory: 0});
  };
  m['android/hardware/input/InputManager.getInputDeviceIds'] = () => M().ccall('jni_new_prim_array', 'number', ['number', 'number', 'string'], [1, 0, '[I']);

  // ---------------------------------------------------------------- shared preferences (localStorage)
  const PREFS = 'mt2.prefs';
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(PREFS) || '{}'); } catch (e) {}
  const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) {} };
  const SP = 'android/content/SharedPreferences', ED = SP + '$Editor';
  m['*.getSharedPreferences'] = (self, [n]) => newObj(SP, {file: S(n) || 'default'});
  m['*.getPreferences'] = () => newObj(SP, {file: 'activity'});
  m['android/preference/PreferenceManager.getDefaultSharedPreferences'] = () => newObj(SP, {file: PKG + '_preferences'});
  const pget = (self, k, def) => { const f = prefs[field(self, 'file')] || {}; const v = f[S(k)]; return v === undefined ? def : v; };
  m[SP + '.getString'] = (self, [k, d]) => pget(self, k, d ? S(d) : null);
  m[SP + '.getInt'] = (self, [k, d]) => pget(self, k, d);
  m[SP + '.getLong'] = (self, [k, d]) => BigInt(pget(self, k, Number(d || 0)));
  m[SP + '.getFloat'] = (self, [k, d]) => pget(self, k, d);
  m[SP + '.getBoolean'] = (self, [k, d]) => pget(self, k, d) ? 1 : 0;
  m[SP + '.contains'] = (self, [k]) => (prefs[field(self, 'file')] || {})[S(k)] !== undefined ? 1 : 0;
  m[SP + '.edit'] = self => newObj(ED, {file: field(self, 'file')});
  // value types are kept beside the values (prefs.__types) so getAll can box them correctly
  const ptype = (f, k, t) => { const T = (prefs.__types = prefs.__types || {}); (T[f] = T[f] || {})[k] = t; };
  const pput = (conv, t) => (self, [k, v]) => { const f = field(self, 'file'), key = S(k); (prefs[f] = prefs[f] || {})[key] = conv(v); ptype(f, key, t); return self; };
  m[ED + '.putString'] = pput(v => S(v), 's');
  m[ED + '.putInt'] = pput(v => v, 'i');
  m[ED + '.putLong'] = pput(v => Number(v), 'l');
  m[ED + '.putFloat'] = pput(v => v, 'f');
  m[ED + '.putBoolean'] = pput(v => !!v, 'b');
  // getAll -> Map of boxed values (Unity 2020 loads PlayerPrefs this way)
  m[SP + '.getAll'] = self => {
    const f = field(self, 'file'), vals = prefs[f] || {}, T = (prefs.__types || {})[f] || {};
    const entries = Object.keys(vals).map(k => {
      const v = vals[k], t = T[k] || (typeof v === 'string' ? 's' : typeof v === 'boolean' ? 'b' : Number.isInteger(v) ? 'i' : 'f');
      const bv = t === 's' ? M().jstr(v) : t === 'b' ? box('java/lang/Boolean', v ? 1 : 0) : t === 'l' ? box('java/lang/Long', BigInt(v))
               : t === 'f' ? box('java/lang/Float', Number(v)) : box('java/lang/Integer', Number(v));
      return newObj('java/util/Map$Entry', {key: k, val: bv});
    });
    return newObj('java/util/HashMap', {entries});
  };
  m[ED + '.remove'] = (self, [k]) => { delete (prefs[field(self, 'file')] || {})[S(k)]; return self; };
  m[ED + '.clear'] = self => { prefs[field(self, 'file')] = {}; return self; };
  m[ED + '.commit'] = () => { savePrefs(); return 1; };
  m[ED + '.apply'] = () => { savePrefs(); };

  // ---------------------------------------------------------------- MotionEvent (built by the page)
  const ME = 'android/view/MotionEvent';
  const ev = self => J.objects[self] || {};
  const ptr = (self, i) => (ev(self).p || [])[i | 0] || {x: 0, y: 0, id: 0};
  m[ME + '.getAction'] = self => ev(self).action;
  m[ME + '.getActionMasked'] = self => ev(self).action & 0xff;
  m[ME + '.getActionIndex'] = self => (ev(self).action >> 8) & 0xff;
  m[ME + '.getPointerCount'] = self => (ev(self).p || []).length;
  m[ME + '.getPointerId'] = (self, [i]) => ptr(self, i).id;
  m[ME + '.findPointerIndex'] = (self, [id]) => (ev(self).p || []).findIndex(q => q.id === id);
  m[ME + '.getX'] = (self, a) => ptr(self, a[0] || 0).x;
  m[ME + '.getY'] = (self, a) => ptr(self, a[0] || 0).y;
  m[ME + '.getRawX'] = (self, a) => ptr(self, a[0] || 0).x;
  m[ME + '.getRawY'] = (self, a) => ptr(self, a[0] || 0).y;
  m[ME + '.getPressure'] = () => 1;
  m[ME + '.getSize'] = () => 0.1;
  m[ME + '.getTouchMajor'] = () => 10;
  m[ME + '.getTouchMinor'] = () => 10;
  m[ME + '.getOrientation'] = () => 0;
  m[ME + '.getAxisValue'] = (self, [axis, i]) => axis === 0 ? ptr(self, i).x : axis === 1 ? ptr(self, i).y : 0;
  m[ME + '.getToolType'] = () => 1;                                                  // TOOL_TYPE_FINGER
  m[ME + '.getEventTime'] = self => BigInt(Math.round(ev(self).t));
  m[ME + '.getEventTimeNano'] = self => BigInt(Math.round(ev(self).t * 1e6));
  m[ME + '.getDownTime'] = self => BigInt(Math.round(ev(self).down));
  m[ME + '.getSource'] = () => 0x1002;                                               // SOURCE_TOUCHSCREEN
  m[ME + '.getDeviceId'] = () => 1;
  m[ME + '.getMetaState'] = () => 0;
  m[ME + '.getButtonState'] = () => 0;
  m[ME + '.getEdgeFlags'] = () => 0;
  m[ME + '.getFlags'] = () => 0;
  m[ME + '.getHistorySize'] = () => 0;
  // ---------------------------------------------------------------- FMOD output device
  // org.fmod.FMODAudioDevice pulls PCM from the native fmodProcess on a Java thread; the
  // runtime's mixer thread does that pulling instead (sl_fmod_java_attach).
  const FMD = 'org/fmod/FMODAudioDevice';
  J.ctors[FMD] = () => {};
  m[FMD + '.start'] = self => {
    const Mo = M();
    const proc = Mo.java_native(FMD, 'fmodProcess'), info = Mo.java_native(FMD, 'fmodGetInfo');
    if (/[?&]nofmod=1/.test(location.search)) return;
    if (proc && info && Mo._sl_fmod_java_attach) Mo._sl_fmod_java_attach(proc, info, self);
    else out('[audio] FMOD natives not found', 'w');
  };
  m[FMD + '.stop'] = () => {};
  m[FMD + '.close'] = () => {};
  m[FMD + '.isRunning'] = () => 1;
  m[ME + '.isFromSource'] = (self, [s]) => (s & 0x1002) === s ? 1 : 0;
  // Unity keeps a copy of each injected event (MotionEvent.obtain) and recycles it later
  m[ME + '.obtain'] = (self, [src]) => newObj(ME, Object.assign({}, J.objects[src] || {}));
  m[ME + '.recycle'] = self => { delete J.objects[self]; };
  m['android/view/InputEvent.getSource'] = self => (J.objects[self] && J.objects[self].key) ? 0x101 : 0x1002;
  m['android/view/InputEvent.getDeviceId'] = () => 1;
  m['android/view/InputEvent.getEventTime'] = self => BigInt(Math.round(ev(self).t || 0));
  m['android/view/InputDevice.getDevice'] = () => jobj('android/view/InputDevice');
  m['android/view/InputDevice.getSources'] = () => 0x1002;
  m['android/view/InputDevice.getName'] = () => 'touchscreen';
  m['android/view/InputDevice.isVirtual'] = () => 0;

  // ---------------------------------------------------------------- APK assets for Java readers
  // The APK copy (assets.data) is mounted as one file at APK; its entries are stored
  // (uncompressed), so a file is just a byte range. Central directory parsed once.
  let zipDir = null;
  const zipEntries = () => {
    if (zipDir) return zipDir;
    zipDir = new Map();
    const FS = M().FS, fd = FS.open(APK, 'r');
    try {
      const size = FS.stat(APK).size, tail = new Uint8Array(Math.min(size, 65557));
      FS.read(fd, tail, 0, tail.length, size - tail.length);
      const dv = new DataView(tail.buffer);
      let e = tail.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
      const n = dv.getUint16(e + 10, true), cdSize = dv.getUint32(e + 12, true), cdOff = dv.getUint32(e + 16, true);
      const cd = new Uint8Array(cdSize); FS.read(fd, cd, 0, cdSize, cdOff);
      const cv = new DataView(cd.buffer), td = new TextDecoder();
      for (let i = 0, p = 0; i < n; i++) {
        const method = cv.getUint16(p + 10, true), csize = cv.getUint32(p + 20, true), usize = cv.getUint32(p + 24, true);
        const nl = cv.getUint16(p + 28, true), xl = cv.getUint16(p + 30, true), cl = cv.getUint16(p + 32, true), lho = cv.getUint32(p + 42, true);
        zipDir.set(td.decode(cd.subarray(p + 46, p + 46 + nl)), {method, csize, usize, lho});
        p += 46 + nl + xl + cl;
      }
    } finally { FS.close(fd); }
    return zipDir;
  };
  const assetBytes = name => {
    const ent = zipEntries().get('assets/' + name.replace(/^\/+/, ''));
    if (!ent || ent.method !== 0) return null;
    const FS = M().FS, fd = FS.open(APK, 'r');
    try {
      const lh = new Uint8Array(30); FS.read(fd, lh, 0, 30, ent.lho);
      const dv = new DataView(lh.buffer), off = ent.lho + 30 + dv.getUint16(26, true) + dv.getUint16(28, true);
      const data = new Uint8Array(ent.usize); FS.read(fd, data, 0, ent.usize, off);
      return data;
    } finally { FS.close(fd); }
  };
  J.assetBytes = assetBytes;
  m['*.getAssets'] = () => jobj('android/content/res/AssetManager');
  m['android/content/res/AssetManager.open'] = (self, [n]) => {
    const name = S(n), data = assetBytes(name || '');
    out(`[java] AssetManager.open(${name}) -> ${data ? data.length + ' bytes' : 'missing'}`, data ? '' : 'w');
    if (!data) throw new Error('FileNotFoundException ' + name);
    return newObj('java/io/InputStream', {data, pos: 0});
  };
  // AssetManager.openFd: stored entries are a byte range of the APK copy; the native reads them
  // through a file descriptor of the APK (SDL_RWFromFile / Starlite's asset files)
  const AFD = 'android/content/res/AssetFileDescriptor';
  m['android/content/res/AssetManager.openFd'] = (self, [n]) => {
    const name = (S(n) || '').replace(/^\/+/, ''), ent = zipEntries().get('assets/' + name);
    if (!ent || ent.method !== 0) { out('[java] AssetManager.openFd(' + name + ') -> ' + (ent ? 'compressed' : 'missing'), 'w'); throw new Error('FileNotFoundException ' + name); }
    const FS = M().FS, st = FS.open(APK, 'r');
    try {
      const lh = new Uint8Array(30); FS.read(st, lh, 0, 30, ent.lho);
      const dv = new DataView(lh.buffer), off = ent.lho + 30 + dv.getUint16(26, true) + dv.getUint16(28, true);
      out('[java] AssetManager.openFd(' + name + ') -> fd ' + st.fd + ' @' + off + ' +' + ent.usize);
      return newObj(AFD, {off, len: ent.usize, fd: st.fd, stream: st});
    } catch (e) { FS.close(st); throw e; }
  };
  m[AFD + '.getStartOffset'] = self => BigInt(field(self, 'off') || 0);
  m[AFD + '.getDeclaredLength'] = self => BigInt(field(self, 'len') || 0);
  m[AFD + '.getLength'] = self => BigInt(field(self, 'len') || 0);
  m[AFD + '.getFileDescriptor'] = self => newObj('java/io/FileDescriptor', {descriptor: field(self, 'fd')});
  m[AFD + '.getParcelFileDescriptor'] = self => newObj('android/os/ParcelFileDescriptor', {fd: field(self, 'fd')});
  m['android/os/ParcelFileDescriptor.getFd'] = self => field(self, 'fd');
  m[AFD + '.close'] = () => {};      // the native may still read through a dup of the fd
  m['android/content/res/AssetManager.list'] = (self, [n]) => {
    const dir = 'assets/' + (S(n) || '').replace(/^\/+|\/+$/g, '');
    const names = new Set();
    for (const k of zipEntries().keys()) if (k.startsWith(dir + '/')) names.add(k.slice(dir.length + 1).split('/')[0]);
    const arr = M().ccall('jni_new_object_array', 'number', ['number', 'string'], [names.size, 'java/lang/String']);
    [...names].forEach((s, i) => M()._jni_object_array_set(arr, i, M().jstr(s)));
    return arr;
  };
  m['java/io/InputStream.available'] = self => { const o = J.objects[self] || {}; return o.data ? o.data.length - o.pos : 0; };
  m['java/io/InputStream.close'] = () => {};
  m['java/io/InputStream.read'] = (self, args) => {
    const o = J.objects[self] || {};
    if (!o.data || o.pos >= o.data.length) return -1;
    if (!args.length) return o.data[o.pos++];
    const [arr, off = 0, len] = args, n = Math.min(len === undefined ? M()._jni_array_length(arr) : len, o.data.length - o.pos);
    M().heap().set(o.data.subarray(o.pos, o.pos + n), M()._jni_array_data(arr) + off);
    o.pos += n;
    return n;
  };
  // java.util.Scanner(InputStream, charset).useDelimiter("\\A").next(): the whole stream as text
  J.ctors['java/util/Scanner'] = (h, [is], o) => { const s = J.objects[is] || {}; o.text = s.data ? new TextDecoder().decode(s.data.subarray(s.pos)) : ''; };
  m['java/util/Scanner.useDelimiter'] = self => self;
  m['java/util/Scanner.hasNext'] = self => (field(self, 'text') ? 1 : 0);
  m['java/util/Scanner.next'] = self => { const t = field(self, 'text') || ''; J.objects[self].text = ''; return t; };
  m['java/util/Scanner.close'] = () => {};

  // ---------------------------------------------------------------- java.lang.String (Unity sizes buffers with length())
  const STR = 'java/lang/String';
  m[STR + '.length'] = self => (S(self) || '').length;
  m[STR + '.isEmpty'] = self => ((S(self) || '').length ? 0 : 1);
  m[STR + '.toString'] = self => self;
  m[STR + '.intern'] = self => self;
  m[STR + '.equals'] = (self, [o]) => (o && S(self) === S(o) ? 1 : 0);
  m[STR + '.equalsIgnoreCase'] = (self, [o]) => (o && (S(self) || '').toLowerCase() === (S(o) || '').toLowerCase() ? 1 : 0);
  m[STR + '.hashCode'] = self => { let h = 0; for (const ch of S(self) || '') h = (Math.imul(31, h) + ch.charCodeAt(0)) | 0; return h; };
  m[STR + '.charAt'] = (self, [i]) => (S(self) || '').charCodeAt(i) || 0;
  m[STR + '.toLowerCase'] = self => (S(self) || '').toLowerCase();
  m[STR + '.toUpperCase'] = self => (S(self) || '').toUpperCase();
  m[STR + '.trim'] = self => (S(self) || '').trim();
  m[STR + '.contains'] = (self, [o]) => ((S(self) || '').includes(S(o) || '') ? 1 : 0);
  m[STR + '.startsWith'] = (self, [o]) => ((S(self) || '').startsWith(S(o) || '') ? 1 : 0);
  m[STR + '.endsWith'] = (self, [o]) => ((S(self) || '').endsWith(S(o) || '') ? 1 : 0);
  m[STR + '.indexOf'] = (self, [o]) => (typeof o === 'number' && o < 0x10000 ? (S(self) || '').indexOf(String.fromCharCode(o)) : (S(self) || '').indexOf(S(o) || ''));
  m[STR + '.substring'] = (self, [a, b]) => (S(self) || '').substring(a, b === undefined ? undefined : b);
  m[STR + '.replace'] = (self, [a, b], info) => (info && info.sig && info.sig.startsWith('(CC)') ? (S(self) || '').split(String.fromCharCode(a)).join(String.fromCharCode(b)) : (S(self) || '').split(S(a) || '').join(S(b) || ''));
  // new String(byte[] [, offset, length] [, charset]) -> a real jstring (Unity 2020 builds PlayerPrefs keys this way)
  const strFromBytes = (arr, off, len) => {
    if (!arr) return M().jstr('');
    const n = M()._jni_array_length(arr), p = M()._jni_array_data(arr) >>> 0;
    const o = off || 0, l = len === undefined ? n - o : len;
    return M().jstr(new TextDecoder().decode(M().heap().slice(p + o, p + o + l)));
  };
  J.ctors[STR + '([BLjava/lang/String;)V'] = (h, [a]) => strFromBytes(a);
  J.ctors[STR + '([BLjava/nio/charset/Charset;)V'] = (h, [a]) => strFromBytes(a);
  J.ctors[STR + '([B)V'] = (h, [a]) => strFromBytes(a);
  J.ctors[STR + '([BII)V'] = (h, [a, o, l]) => strFromBytes(a, o, l);
  J.ctors[STR + '([BIILjava/lang/String;)V'] = (h, [a, o, l]) => strFromBytes(a, o, l);
  m[STR + '.getBytes'] = self => { const u8 = new TextEncoder().encode(S(self) || ''); const h = M().ccall('jni_new_prim_array', 'number', ['number', 'number', 'string'], [1, u8.length, '[B']); M().heap().set(u8, M()._jni_array_data(h)); return h; };
  m[STR + '.valueOf'] = (self, [v], info) => (info && info.sig && info.sig.startsWith('(Ljava/lang/Object;)') ? v : String(v));

  // ---------------------------------------------------------------- java.lang / java.util basics
  J.ctors['java/lang/StringBuilder'] = (h, args, o) => { o.s = args.length && typeof args[0] !== 'number' ? '' : ''; };
  m['java/lang/StringBuilder.append'] = (self, [v], info) => {
    const o = J.objects[self] = J.objects[self] || {s: ''};
    const t = info && info.sig || '';
    o.s += t.startsWith('(Ljava/lang/String;)') || t.startsWith('(Ljava/lang/CharSequence;)') ? (S(v) || 'null') : String(v);
    return self;
  };
  m['java/lang/StringBuilder.toString'] = self => (J.objects[self] || {}).s || '';
  m['java/lang/StringBuilder.length'] = self => ((J.objects[self] || {}).s || '').length;
  const list = items => newObj('java/util/ArrayList', {items});
  J.list = list;
  m['*.size'] = self => { const o = J.objects[self]; return o && o.items ? o.items.length : 0; };
  m['*.isEmpty'] = self => { const o = J.objects[self]; return o && o.items ? (o.items.length ? 0 : 1) : 1; };
  m['*.get'] = (self, [i]) => { const o = J.objects[self]; return o && o.items ? o.items[i] || 0 : 0; };
  m['android/content/pm/PackageManager.queryIntentActivities'] = () => list([]);
  m['android/content/pm/PackageManager.queryIntentServices'] = () => list([]);
  m['android/content/Intent.addCategory'] = self => self;
  m['android/content/Intent.addFlags'] = self => self;
  m['android/content/Intent.setFlags'] = self => self;
  m['android/content/Intent.setPackage'] = self => self;
  m['android/content/Intent.setAction'] = self => self;
  F['android/content/Intent.ACTION_MAIN'] = 'android.intent.action.MAIN';
  F['android/content/pm/PackageManager.GET_INTENT_FILTERS'] = 32;
  F['android/content/pm/PackageManager.GET_META_DATA'] = 128;

  // ---------------------------------------------------------------- native-backed interface proxies (bitter.jnibridge)
  const objArr = h => { const n = h ? M()._jni_array_length(h) : 0, r = []; for (let i = 0; i < n; i++) r.push(M()._jni_object_array_get(h, i)); return r; };
  const className = h => M().ccall('jni_class_of', 'string', ['number'], [h]) || '?';
  m['bitter/jnibridge/JNIBridge.newInterfaceProxy'] = (self, [ptr, ifaces]) => {
    let names = [];
    try { names = objArr(ifaces).map(className); } catch (e) { names = ['(' + e + ')']; }
    console.log('[proxy] newInterfaceProxy ' + names.join(', '));
    out('[proxy] newInterfaceProxy ' + names.join(', '));
    return newObj(names[0] && names[0] !== '?' ? names[0] : 'java/lang/Object', {__proxy: ptr, __ifaces: names});
  };

  // ---------------------------------------------------------------- Outfit7 activity hooks
  const ACT = 'com/unity3d/player/UnityPlayerActivity';
  m[ACT + '.dispatchException'] = (self, [msg, arr]) => {
    let lines = [];
    try { lines = objArr(arr).map(h => S(h)); } catch (e) {}
    const text = '[C# exception] ' + (S(msg) || '') + (lines.length ? '\n  ' + lines.join('\n  ') : '');
    out(text, 'e'); console.error(text);
  };

  // Outfit7 engine binding (com.outfit7.sabretooth.LegacyBindingActivity) answered offline
  const lang = (navigator.language || 'en-US').split('-')[0], country = ((navigator.language || 'en-US').split('-')[1] || 'US').toUpperCase();
  const uid = () => { let u = null; try { u = localStorage.getItem('mt2.uid'); } catch (e) {} if (!u) { u = crypto.randomUUID(); try { localStorage.setItem('mt2.uid', u); } catch (e) {} } return u; };
  const O7 = {
    getStoreGroup: () => 'googleplay', getPlatform: () => 'android', getAppId: () => PKG,
    getAppVersion: () => '3.7.0.3791', getAppBuild: () => '3.7.0.3791', getLibraryVersion: () => '1.0', getPromoLibraryVersion: () => '1.0',
    getUserAgentName: () => 'HeroDash', getCompactAppName: () => 'HeroDash', getUid: uid, getAppToken: () => '',
    getCountryCode: () => country, getLanguageCode: () => lang + '-' + country, getAppLanguage: () => lang, getAppLocale: () => lang + '_' + country,
    getCommonQueryParams: () => '{}', getCommonQueryParamsString: () => '', getBatteryInfo: () => '{"level":100,"charging":true}',
    getServerBaseUrl: () => 'https://localhost/', getInternalStoragePath: () => DATA + '/files', getDisplayObstructionsInfo: () => '{}',
    getOverriddenLanguage: () => null, getTestMode: () => null, getTestData: () => null, getUserCountryCodeOverride: () => null,
    loadGridData: () => null, getAndroidApiVersion: () => 29, getInternetConnectionType: () => 0,
    getNativeHeapSize: () => 512n << 20n, getNativeHeapAllocatedSize: () => 128n << 20n, getNativeHeapFreeSize: () => 384n << 20n,
    getGplay: () => 0, isRooted: () => 0, isAppInstalled: () => 0, isInitializing: () => 0, arePushNotificationsAvailable: () => 0,
    canSendEmail: () => 0, checkPermission: () => 1, checkCameraHardware: () => 0, mustShowCountryCodeOverride: () => 0, openApp: () => 0,
  };
  for (const [k, f] of Object.entries(O7)) m[ACT + '.' + k] = f;
  for (const k of ['readyToReceiveMessages', 'afterFirstRoomSceneLoad', 'hideSplash', 'setSplashProgress', 'setSplashTip', 'setSplashTipAndColor',
                   'setSplashScreenProgressTextColorAndOutlineColor', 'reportVGButtonImpression', 'requestPermission', 'pauseToHome',
                   'startSubscribingToPushNotifications', 'startUnsubscribingFromPushNotifications', 'clearAllReminders', 'setReminder',
                   'addBqEvent', 'sendBqEventsToBackend', 'logAppsFlyerEvent', 'showNativeHtml', 'startShowingExternalAppOffers',
                   'nativeLogging', 'reportBreadcrumb', 'reportBreadcrumbWithMetadata', 'reportNonFatalError', 'addErrorReportingMetadata',
                   'saveAndSendStackTrace', 'resetOrientation', 'launchInAppReview', 'startSoomla', 'clearBackStack', 'resumeEngine', 'pauseEngine'])
    m[ACT + '.' + k] = () => {};
  m[ACT + '.openUrl'] = (self, [u]) => { const url = S(u); if (url && /^https?:/.test(url)) window.open(url, '_blank', 'noopener'); };

  // ---------------------------------------------------------------- android.net.Uri (Unity's PlayerPrefs URL-encode keys/values)
  const uriEncode = (s, allow) => Array.from(new TextEncoder().encode(s), b => {
    const ch = String.fromCharCode(b);
    return /[A-Za-z0-9_\-!.~'()*]/.test(ch) || (allow && allow.includes(ch)) ? ch : '%' + b.toString(16).toUpperCase().padStart(2, '0');
  }).join('');
  const uriDecode = s => { try { return decodeURIComponent(s.replace(/%(?![0-9a-fA-F]{2})/g, '%25')); } catch (e) { return s; } };
  m['android/net/Uri.encode'] = (self, [s, allow]) => (s ? uriEncode(S(s) || '', allow ? S(allow) : '') : null);
  m['android/net/Uri.decode'] = (self, [s]) => (s ? uriDecode(S(s) || '') : null);

  // ---------------------------------------------------------------- java.util Map / Set / Iterator
  for (const c of ['java/util/Map', 'java/util/HashMap']) {
    m[c + '.entrySet'] = self => newObj('java/util/Set', {items: field(self, 'entries') || []});
    m[c + '.size'] = self => (field(self, 'entries') || []).length;
  }
  for (const c of ['java/util/Set', 'java/util/Collection', 'java/util/ArrayList', 'java/util/List']) {
    m[c + '.iterator'] = self => newObj('java/util/Iterator', {items: field(self, 'items') || [], i: 0});
  }
  m['java/util/Set.size'] = self => (field(self, 'items') || []).length;
  m['java/util/Iterator.hasNext'] = self => { const o = J.objects[self] || {}; return (o.i || 0) < (o.items || []).length ? 1 : 0; };
  m['java/util/Iterator.next'] = self => { const o = J.objects[self] || {}; const v = (o.items || [])[o.i || 0]; o.i = (o.i || 0) + 1; return v === undefined ? null : v; };
  m['java/util/Map$Entry.getKey'] = self => field(self, 'key');
  m['java/util/Map$Entry.getValue'] = self => field(self, 'val');

  // ---------------------------------------------------------------- boxed primitives
  const box = (cls, value) => newObj(cls, {value});
  J.box = box;
  for (const [cls, conv] of [['java/lang/Integer', Number], ['java/lang/Long', BigInt], ['java/lang/Boolean', v => (v ? 1 : 0)],
                             ['java/lang/Float', Number], ['java/lang/Double', Number], ['java/lang/Short', Number], ['java/lang/Byte', Number]]) {
    J.ctors[cls] = (h, [v], o) => { o.value = conv(v || 0); };
    m[cls + '.valueOf'] = (self, [v], info) => (info && info.sig && info.sig.startsWith('(Ljava/lang/String;)') ? box(cls, conv(Number(S(v)) || 0)) : box(cls, conv(v || 0)));
    for (const g of ['intValue', 'longValue', 'booleanValue', 'floatValue', 'doubleValue', 'shortValue', 'byteValue']) {
      m[cls + '.' + g] = self => { const v = field(self, 'value'); return g === 'longValue' ? BigInt(v || 0) : Number(v || 0); };
    }
    m[cls + '.toString'] = self => String(field(self, 'value'));
  }
  m[ACT + '.getOrientationFromManifest'] = () => box('java/lang/Integer', 1);          // SCREEN_ORIENTATION_PORTRAIT

  // ---------------------------------------------------------------- window / choreographer
  m['android/view/Window.getDecorView'] = () => jobj('android/view/View');
  m['android/view/View.getSystemUiVisibility'] = () => 0;
  m['android/view/View.setSystemUiVisibility'] = () => {};
  m['android/view/Choreographer.getInstance'] = () => once('choreo', () => jobj('android/view/Choreographer'));
  J.frameCallbacks = [];
  m['android/view/Choreographer.postFrameCallback'] = (self, [cb]) => { J.frameCallbacks.push(cb); };
  m['android/view/Choreographer.postFrameCallbackDelayed'] = (self, [cb]) => { J.frameCallbacks.push(cb); };
  m['android/view/Choreographer.removeFrameCallback'] = (self, [cb]) => { J.frameCallbacks = J.frameCallbacks.filter(x => x !== cb); };

  // ---------------------------------------------------------------- "Java threads": queued jobs
  // Handler messages, Runnables, runOnUiThread and Thread.start become jobs; they run every
  // frame and whenever the main thread blocks in a runtime wait (hle_signal.c sig_wait_slice),
  // which is when native code waits for a Java callback to happen.
  J.jobs = [];
  const enqueue = (what, fn) => { J.jobs.push({what, fn}); };
  let pumping = false;
  J.pump = async () => {
    if (pumping) return;
    pumping = true;
    try {
      for (let guard = 0; J.jobs.length && guard < 64; guard++) {
        const j = J.jobs.shift();
        try { await j.fn(); } catch (e) { console.error('[java] job ' + j.what, e); out('[java] job ' + j.what + ' threw: ' + e, 'e'); }
      }
    } finally { pumping = false; }
  };
  // call a method on a native-backed proxy: JNIBridge.invoke(ptr, interfaceClass, Method, Object[])
  let invokeFn = 0;
  const proxyInvoke = (proxy, name, sig, args) => {
    const o = J.objects[proxy];
    if (!o || o.__proxy === undefined) return 0;
    const Mod = M();
    if (!invokeFn) invokeFn = Mod.java_native('bitter/jnibridge/JNIBridge', 'invoke');
    if (!invokeFn) { out('[proxy] JNIBridge.invoke not registered', 'e'); return 0; }
    const iface = o.__ifaces.find(n => n !== '?') || 'java/lang/Object';
    const ifc = M().ccall('jni_find_class', 'number', ['string'], [iface]);
    const meth = M().ccall('jni_member', 'number', ['number', 'number', 'string', 'string', 'number'], [0, ifc, name, sig, 0]);
    const arr = M().ccall('jni_new_object_array', 'number', ['number', 'string'], [args.length, 'java/lang/Object']);
    args.forEach((a, i) => M()._jni_object_array_set(arr, i, a));
    const bridge = M().ccall('jni_find_class', 'number', ['string'], ['bitter/jnibridge/JNIBridge']);
    const ptr = typeof o.__proxy === 'bigint' ? o.__proxy : BigInt(o.__proxy);
    const invoke = window.threadless ? threadless.promising(Mod._rt_call8) : Mod._rt_call8;
    return invoke(invokeFn, BigInt(Mod.envAddr), BigInt(bridge), ptr, BigInt(ifc), BigInt(meth), BigInt(arr), 0n, 0n);
  };
  J.proxyInvoke = proxyInvoke;
  m['*.getName'] = self => { const n = M().ccall('jni_member_name', 'string', ['number'], [self]); return n || null; };
  const runRunnable = r => {
    const o = J.objects[r] || {};
    if (o.__proxy !== undefined) return proxyInvoke(r, 'run', '()V', []);
    if (typeof o.run === 'function') return o.run();
    out('[java] Runnable without body (class ' + M().ccall('jni_class_of', 'string', ['number'], [r]) + ')', 'w');
  };
  // Looper / HandlerThread
  const looper = () => once('looper', () => jobj('android/os/Looper'));
  m['android/os/Looper.getMainLooper'] = () => looper();
  m['android/os/Looper.myLooper'] = () => looper();
  m['android/os/Looper.prepare'] = () => {};
  m['android/os/Looper.loop'] = () => {};
  m['android/os/Looper.quit'] = () => {};
  m['android/os/Looper.quitSafely'] = () => {};
  m['android/os/Looper.getThread'] = () => jobj('java/lang/Thread');
  m['android/os/HandlerThread.start'] = () => {};
  m['android/os/HandlerThread.getLooper'] = () => looper();
  m['android/os/HandlerThread.quit'] = () => 1;
  m['android/os/HandlerThread.quitSafely'] = () => 1;
  // Handler(Looper[, Callback])
  J.ctors['android/os/Handler'] = (h, args, o, info) => { for (const a of args) if (a && (J.objects[a] || {}).__proxy !== undefined) o.callback = a; };
  const HD = 'android/os/Handler', MSG = 'android/os/Message';
  const dispatch = msg => {
    const mo = J.objects[msg] || {}, ho = J.objects[mo.target] || {};
    if (mo.callback) return runRunnable(mo.callback);
    if (ho.callback) return proxyInvoke(ho.callback, 'handleMessage', '(Landroid/os/Message;)Z', [msg]);
    out(`[java] message ${mo.what} for a handler without callback`, 'w');
  };
  m[HD + '.post'] = (self, [r]) => { enqueue('Handler.post', () => runRunnable(r)); return 1; };
  m[HD + '.postDelayed'] = (self, [r, ms]) => { setTimeout(() => enqueue('Handler.postDelayed', () => runRunnable(r)), Math.min(Number(ms || 0), 10000)); return 1; };
  m[HD + '.postAtFrontOfQueue'] = (self, [r]) => { J.jobs.unshift({what: 'Handler.postAtFrontOfQueue', fn: () => runRunnable(r)}); return 1; };
  m[HD + '.removeCallbacks'] = () => {};
  m[HD + '.removeCallbacksAndMessages'] = () => {};
  m[HD + '.removeMessages'] = () => {};
  m[HD + '.hasMessages'] = () => 0;
  m[HD + '.getLooper'] = () => looper();
  m[HD + '.obtainMessage'] = (self, a, info) => {
    const sig = (info && info.sig) || '';
    const f = {target: self, what: a[0] | 0, arg1: 0, arg2: 0, obj: 0};
    if (sig.startsWith('(ILjava/lang/Object;)')) f.obj = a[1];
    else if (sig.startsWith('(III)')) { f.arg1 = a[1]; f.arg2 = a[2]; }
    else if (sig.startsWith('(IIILjava/lang/Object;)')) { f.arg1 = a[1]; f.arg2 = a[2]; f.obj = a[3]; }
    return newObj(MSG, f);
  };
  m[MSG + '.obtain'] = (self, a) => newObj(MSG, {target: a[0] || 0, what: a[1] | 0, arg1: 0, arg2: 0, obj: 0});
  m[MSG + '.sendToTarget'] = self => { enqueue('Message.sendToTarget', () => dispatch(self)); };
  m[MSG + '.recycle'] = () => {};
  m[HD + '.sendMessage'] = (self, [msg]) => { (J.objects[msg] = J.objects[msg] || {}).target = self; enqueue('Handler.sendMessage', () => dispatch(msg)); return 1; };
  m[HD + '.sendMessageDelayed'] = m[HD + '.sendMessage'];
  m[HD + '.sendEmptyMessage'] = (self, [what]) => { const msg = newObj(MSG, {target: self, what, arg1: 0, arg2: 0, obj: 0}); enqueue('Handler.sendEmptyMessage', () => dispatch(msg)); return 1; };
  m[HD + '.sendEmptyMessageDelayed'] = m[HD + '.sendEmptyMessage'];
  m['*.runOnUiThread'] = (self, [r]) => { enqueue('runOnUiThread', () => runRunnable(r)); };
  // java.lang.Thread(Runnable[, name]).start(): runs the Runnable as a job
  J.ctors['java/lang/Thread'] = (h, args, o) => { for (const a of args) if (a && typeof a === 'number' && (J.objects[a] || {}).__proxy !== undefined) o.runnable = a; };
  m['java/lang/Thread.start'] = self => { const r = (J.objects[self] || {}).runnable; if (r) enqueue('Thread.start', () => runRunnable(r)); };
  m['java/lang/Thread.setName'] = () => {};
  m['java/lang/Thread.setPriority'] = () => {};
  m['java/lang/Thread.setDaemon'] = () => {};
  m['java/lang/Thread.interrupt'] = () => {};
  m['java/lang/Thread.join'] = () => {};

  // ---------------------------------------------------------------- Unity ReflectionHelper: members are JNI IDs
  // getMethodID/getFieldID return method/field IDs from the runtime, so FromReflectedMethod/Field
  // (JNI #7/#8) can hand them straight back to native code.
  const RH = 'com/unity3d/player/ReflectionHelper';
  const member = (isField, cls, name, sig, isStatic) => M().ccall('jni_member', 'number', ['number', 'number', 'string', 'string', 'number'], [isField, cls, name, sig, isStatic ? 1 : 0]);
  m[RH + '.getMethodID'] = (self, [cls, name, sig, isStatic]) => member(0, cls, S(name) || '', S(sig) || '', isStatic);
  m[RH + '.getConstructorID'] = (self, [cls, sig]) => member(0, cls, '<init>', S(sig) || '()V', 0);
  m[RH + '.getFieldID'] = (self, [cls, name, sig, isStatic]) => member(1, cls, S(name) || '', S(sig) || '', isStatic);
  m[RH + '.getFieldSignature'] = (self, [f]) => M().ccall('jni_member_sig', 'string', ['number'], [f]);

  // ---------------------------------------------------------------- SDL activity (org.libsdl.app)
  const SDLA = 'org/libsdl/app/SDLActivity';
  const surfaceObj = () => J._surface || (J._surface = jobj('android/view/Surface'));
  m[SDLA + '.getContext'] = () => activity();
  m[SDLA + '.getNativeSurface'] = () => surfaceObj();
  m['org/libsdl/app/SDL.getContext'] = () => activity();
  m[SDLA + '.getDisplayDPI'] = () => newObj('android/util/DisplayMetrics', {xdpi: 320, ydpi: 320, densityDpi: 320, density: 2});
  m[SDLA + '.getDiagonal'] = () => 6.0;
  for (const k of ['isScreenKeyboardShown', 'isAndroidTV', 'isTablet', 'isChromebook', 'isDeXMode', 'supportsRelativeMouse',
                   'setRelativeMouseEnabled', 'shouldMinimizeOnFocusLoss', 'clipboardHasText', 'setCustomCursor', 'setSystemCursor',
                   'createCustomCursor', 'showToast'])
    m[SDLA + '.' + k] = () => 0;
  for (const k of ['getManifestEnvironmentVariables', 'setActivityTitle', 'sendMessage', 'showTextInput'])
    m[SDLA + '.' + k] = () => 1;
  for (const k of ['setWindowStyle', 'setOrientation', 'minimizeWindow', 'clipboardSetText', 'initTouch', 'requestPermission'])
    m[SDLA + '.' + k] = () => {};
  m[SDLA + '.clipboardGetText'] = () => '';
  m[SDLA + '.openURL'] = (self, [u]) => { const url = S(u); if (url && /^https?:/.test(url)) window.open(url, '_blank', 'noopener'); return 0; };
  m[SDLA + '.getDeviceName'] = () => 'Pixel 4';
  m[SDLA + '.getDeviceModel'] = () => 'Pixel 4';
  m[SDLA + '.getOperatingSystem'] = () => 'Android';
  m[SDLA + '.getReleaseVersion'] = () => '11';
  m[SDLA + '.getDeviceUniqueId'] = () => {
    let u = null;
    try { u = localStorage.getItem('mt2.devid'); } catch (e) {}
    if (!u) { u = crypto.randomUUID(); try { localStorage.setItem('mt2.devid', u); } catch (e) {} }
    return u;
  };
  // Starlite engine helpers on SDLActivity (StarliteEngineUtils)
  m[SDLA + '.getAudioBufferFrameCount'] = () => 256;
  m[SDLA + '.getAudioSampleRate'] = () => 44100;
  m[SDLA + '.getDeviceVolume'] = () => 1.0;
  m[SDLA + '.getSDKVersion'] = () => 30;
  m[SDLA + '.getDateTimeFormat'] = () => 'dd/MM/yyyy HH:mm';
  m[SDLA + '.getDateFormat'] = () => 'dd/MM/yyyy';
  m[SDLA + '.getTimeFormat'] = () => 'HH:mm';
  m[SDLA + '.getCurrentLocale'] = () => newObj('java/util/Locale', {lang, country});
  m['java/util/Locale.getLanguage'] = self => field(self, 'lang') || lang;
  m['java/util/Locale.getCountry'] = self => field(self, 'country') || country;
  m['java/util/Locale.toString'] = self => (field(self, 'lang') || lang) + '_' + (field(self, 'country') || country);
  m[SDLA + '.getDecimalSeparator'] = () => '.';
  m[SDLA + '.getGroupingSeparator'] = () => ',';
  m[SDLA + '.getGroupingSize'] = () => 3;
  m[SDLA + '.getSecondaryGroupingSize'] = () => 3;
  m[SDLA + '.getLowerCase'] = (self, [str]) => (S(str) || '').toLowerCase();
  m[SDLA + '.getUpperCase'] = (self, [str]) => (S(str) || '').toUpperCase();
  m[SDLA + '.vibrate'] = () => { try { navigator.vibrate && navigator.vibrate(50); } catch (e) {} };
  m[SDLA + '.requestRecordAudioPermission'] = () => 1;
  m[SDLA + '.onRequestPermissionsResult'] = () => {};
  m[SDLA + '.forceExit'] = () => {};
  m[SDLA + '.ForceExit'] = () => {};
  m[SDLA + '.setDefaultKeyboard'] = () => {};
  m[SDLA + '.setAsciiKeyboard'] = () => {};
  m[SDLA + '.getMethodSignature'] = () => '';
  // the game's saves: named preference sets, kept with the other SharedPreferences (localStorage);
  // loading one pushes every stored key back into the engine, as StarliteEngineUtils does
  m[SDLA + '.loadPreferences'] = (self, [n]) => {
    const name = S(n) || 'default', set = prefs[name] || {};
    const Mo = M(), f = Mo.java_native(SEI, 'nativeSendPreferencesKeyValue');
    if (!f) { out('[starlite] nativeSendPreferencesKeyValue not registered', 'e'); return; }
    const seiCls = BigInt(Mo.ccall('jni_find_class', 'number', ['string'], [SEI]));
    let k = 0;
    for (const [key, v] of Object.entries(set)) {
      Mo._rt_call8(f, BigInt(Mo.envAddr), seiCls, BigInt(Mo.jstr(name)), BigInt(Mo.jstr(key)), BigInt(Mo.jstr(String(v))), 0n, 0n, 0n);
      k++;
    }
    out('[starlite] loadPreferences(' + name + '): ' + k + ' keys');
  };
  // every change is written through (debounced): a crash or a closed tab must not lose the save
  let prefsTimer = 0;
  const prefsDirty = () => { if (!prefsTimer) prefsTimer = setTimeout(() => { prefsTimer = 0; savePrefs(); }, 400); };
  addEventListener('pagehide', () => savePrefs());
  m[SDLA + '.setPreferencesKeyValue'] = (self, [n, k, v]) => { const name = S(n) || 'default'; (prefs[name] = prefs[name] || {})[S(k)] = S(v); prefsDirty(); };
  m[SDLA + '.removePreferencesKey'] = (self, [n, k]) => { const set = prefs[S(n) || 'default']; if (set) delete set[S(k)]; prefsDirty(); };
  m[SDLA + '.clearPreferences'] = (self, [n]) => { prefs[S(n) || 'default'] = {}; prefsDirty(); };
  m[SDLA + '.savePreferences'] = () => { savePrefs(); };
  m[SDLA + '.flushPreferences'] = () => { savePrefs(); return 1; };

  // Starlite maps big assets straight out of the APK: hand the native the APK path + entry offset
  const SEI = 'com/outfit7/starliteengine/StarliteEngineInterface';
  const assetDataOffset = ent => {
    const FS = M().FS, fd = FS.open(APK, 'r');
    try {
      const lh = new Uint8Array(30); FS.read(fd, lh, 0, 30, ent.lho);
      const dv = new DataView(lh.buffer);
      return ent.lho + 30 + dv.getUint16(26, true) + dv.getUint16(28, true);
    } finally { FS.close(fd); }
  };
  const mapAsset = (name) => {
    const e = zipEntries().get('assets/' + name.replace(/^\/+/, ''));
    if (!e) { out('[starlite] addMappedFile: no asset ' + name, 'w'); return 0; }
    if (e.method !== 0) { out('[starlite] addMappedFile: ' + name + ' is compressed in the APK', 'w'); return 0; }
    const Mo = M(), f = Mo.java_native(SEI, 'nativeMapFile');
    if (!f) { out('[starlite] nativeMapFile not registered', 'e'); return 0; }
    const off = assetDataOffset(e);
    out('[starlite] map ' + name + ' -> ' + APK + ' @' + off + ' +' + e.usize);
    const seiCls = BigInt(Mo.ccall('jni_find_class', 'number', ['string'], [SEI]));
    Mo._rt_call8(f, BigInt(Mo.envAddr), seiCls, BigInt(Mo.jstr(name)), BigInt(Mo.jstr(APK)), BigInt(off), BigInt(e.usize), 0n, 0n);
    return 1;
  };
  m[SDLA + '.addMappedFile'] = (self, [n]) => mapAsset(S(n));
  m[SDLA + '.addMappedDirectory'] = (self, [d]) => {
    const dir = (S(d) || '').replace(/\/$/, ''), pre = dir ? dir + '/' : '';
    let ok = 0;
    for (const k of zipEntries().keys()) {
      const rel = k.startsWith('assets/') ? k.slice(7) : null;
      if (rel !== null && rel.startsWith(pre) && rel.length > pre.length && !rel.slice(pre.length).includes('/')) ok |= mapAsset(rel);
    }
    return ok;
  };

  // the activity object's class (from the shared Android layer) and the game's real activity class
  // answer everything SDLActivity does
  for (const k of Object.keys(m)) if (k.startsWith(SDLA + '.')) {
    const name = k.slice(SDLA.length);
    for (const c of [ACT, 'com/outfit7/player/mytalkingtom2Activity'])
      if (!(c + name in m)) m[c + name] = m[k];
  }

  // ---------------------------------------------------------------- start-up (SDL) + page loop
  window.startApp = async (Mod) => {
    const env = BigInt(Mod.envAddr);
    const call8 = window.threadless ? threadless.promising(Mod._rt_call8) : Mod._rt_call8;
    const callNative = window.threadless ? threadless.promising(Mod._rt_call_native) : Mod._rt_call_native;
    const fn = (c, n) => { const a = Mod.java_native(c, n); if (!a) throw new Error('native not found: ' + c + '.' + n); return a; };
    const call = (f, ...args) => { while (args.length < 7) args.push(0n); return call8(f, env, ...args.map(BigInt)); };
    // natives with float arguments (ints in x-registers after env/class, floats in s-registers)
    const ibuf = Mod._malloc(64), fbuf = Mod._malloc(32);
    const callF = (f, ints, floats) => {
      const dv = new DataView(Mod.heap().buffer);
      const all = [env, J.sdlCls || 0n, ...ints.map(BigInt)];
      all.forEach((v, i) => dv.setBigUint64(ibuf + 8 * i, BigInt.asUintN(64, v), true));
      floats.forEach((v, i) => dv.setFloat32(fbuf + 4 * i, v, true));
      return callNative(f, ibuf, all.length, fbuf, floats.length);
    };
    Mod.onGuestTrap = (pc, what) => {
      Error.stackTraceLimit = 80;
      const fns = (new Error().stack || '').split('\n').map(l => (/(f_[0-9a-f]+)/.exec(l) || [])[1]).filter(Boolean);
      out('[app] trap ' + what + ' stack: ' + fns.join(' < '), 'e');
    };
    const canvas = cfg.canvas, W = canvas.width, H = canvas.height;


    // ---- microphone: SDL's AudioRecord capture (runtime hle_sdl.c) reads a ring in wasm memory
    //      that this AudioWorklet fills from getUserMedia. No microphone = the ring stays inactive
    //      and the game hears silence.
    const MIC_SRC = `
      class MicIn extends AudioWorkletProcessor {
        constructor(o) { super(); const p = o.processorOptions;
          this.hdr = new Int32Array(p.mem, p.ring, 4); this.buf = new Float32Array(p.mem, p.ring + 16, p.size); this.size = p.size; }
        process(inputs, outputs) {
          const inp = inputs[0];
          if (inp && inp.length) {
            const a = inp[0], b = inp[1] || inp[0], n = a.length;
            let w = Atomics.load(this.hdr, 0);
            for (let i = 0; i < n; i++) { this.buf[(w >>> 0) % this.size] = (a[i] + b[i]) * 0.5; w = (w + 1) | 0; }
            Atomics.store(this.hdr, 0, w);
          }
          if (outputs[0]) for (const ch of outputs[0]) ch.fill(0);
          return true;
        }
      }
      registerProcessor('mic-in', MicIn);`;
    let mic = null;
    Mod.startMic = async (ring, size) => {
      const hdr = new Int32Array(Mod.wasmMemory.buffer, ring, 4);
      if (mic) return;
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('getUserMedia unavailable');
        const stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: true}});
        const ctx = (J.audio && J.audio.ctx) || new AudioContext({latencyHint: 'interactive'});
        const src = ctx.createMediaStreamSource(stream);
        let node;
        if (!crossOriginIsolated) {
          node = ctx.createScriptProcessor(2048, 2, 1);
          node.onaudioprocess = event => {
            const header = new Int32Array(Mod.wasmMemory.buffer, ring, 4);
            const samples = new Float32Array(Mod.wasmMemory.buffer, ring + 16, size);
            const a = event.inputBuffer.getChannelData(0);
            const b = event.inputBuffer.numberOfChannels > 1 ? event.inputBuffer.getChannelData(1) : a;
            let written = Atomics.load(header, 0);
            for (let i=0;i<a.length;i++) { samples[(written >>> 0) % size] = (a[i]+b[i])*0.5; written=written+1|0; }
            Atomics.store(header, 0, written);
            event.outputBuffer.getChannelData(0).fill(0);
          };
        } else {
          await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([MIC_SRC], {type: 'text/javascript'})));
          node = new AudioWorkletNode(ctx, 'mic-in', {numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
            processorOptions: {mem: Mod.wasmMemory.buffer, ring, size}});
        }
        src.connect(node); node.connect(ctx.destination);
        const state = () => { Atomics.store(hdr, 1, ctx.sampleRate | 0); Atomics.store(hdr, 2, ctx.state === 'running' ? 1 : 0); };
        ctx.addEventListener('statechange', state); state();
        if (ctx.state !== 'running') { const go = () => ctx.resume().then(state); addEventListener('pointerdown', go, {once: true}); addEventListener('keydown', go, {once: true}); }
        mic = {stream, ctx, src, node};
        out('[mic] microphone on (' + ctx.sampleRate + ' Hz)', 'o');
      } catch (e) {
        Atomics.store(hdr, 2, 0);
        out('[mic] no microphone (' + (e && e.message || e) + '): the game hears silence', 'w');
      }
    };
    Mod.stopMic = () => {
      if (!mic) return;
      try { mic.src.disconnect(); mic.node.disconnect(); mic.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
      try { Atomics.store(new Int32Array(Mod.wasmMemory.buffer, Mod._sdl_mic_ring(), 4), 2, 0); } catch (e) {}
      mic = null;
      out('[mic] microphone off');
    };

    // Starlite's fiber entry yields from here once its job function has returned (never resumed)
    if (Mod._rt_fiber_final_lr) Mod._rt_fiber_final_lr(0x5130a18);
    out('[app] SDL setup');
    for (const c of [SDLA, 'org/libsdl/app/SDLAudioManager', 'org/libsdl/app/SDLControllerManager']) {
      const f = Mod.java_native(c, 'nativeSetupJNI');
      const cls = M().ccall('jni_find_class', 'number', ['string'], [c]);
      if (f) await call(f, BigInt(cls)); else out('[app] no nativeSetupJNI for ' + c, 'w');
    }
    const sdlCls = BigInt(M().ccall('jni_find_class', 'number', ['string'], [SDLA]));
    // SDLActivity.onCreate maps the engine's data files straight out of the APK
    for (const f of ['root.project', 'root.bundle', 'root.assets', 'symbols_arm.assets', 'symbols_arm64.assets', 'symbols_x86.assets']) {
      if (zipEntries().get('assets/' + f)) mapAsset(f);
    }
    m[SDLA + '.addMappedDirectory'](0, [Mod.jstr('Bundles')]);
    J.sdlCls = sdlCls;
    try { await call(fn(SDLA, 'nativeAddTouch'), sdlCls, 1n, BigInt(Mod.jstr('touchscreen'))); } catch (e) { out('[app] ' + e, 'w'); }
    await callF(fn(SDLA, 'nativeSetScreenResolution'), [W, H, W, H, 1], [60]);
    await call(fn(SDLA, 'onNativeResize'), sdlCls);
    await call(fn(SDLA, 'onNativeSurfaceCreated'), sdlCls);
    await call(fn(SDLA, 'onNativeSurfaceChanged'), sdlCls);
    // SDL's main thread (SDLMain.run -> nativeRunMain(library, "SDL_main", args))
    const arr = M().ccall('jni_new_object_array', 'number', ['number', 'string'], [0, 'java/lang/String']);
    const lib = '/data/app/' + PKG + '-1/lib/arm64/libapp.so';
    const r = Mod._rt_spawn_native(fn(SDLA, 'nativeRunMain'), Mod.envAddr, Number(sdlCls), Mod.jstr(lib), Mod.jstr('SDL_main'), arr, 5);
    out('[app] SDL main thread ' + (r ? 'FAILED ' + r : 'started'), r ? 'e' : 'o');
    setTimeout(() => { try { call(fn(SDLA, 'nativeFocusChanged'), sdlCls, 1n); } catch (e) { out('[app] focus ' + e, 'w'); } }, 500);

    // ---- touch -> SDL (normalized coordinates; ACTION_DOWN 0, UP 1, MOVE 2, POINTER_DOWN 5, POINTER_UP 6)
    const touch = fn(SDLA, 'onNativeTouch');
    const pos = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; };
    const fingers = new Map();
    const clamp = v => Math.min(1, Math.max(0, v));
    const send = (id, action, x, y) => { try { callF(touch, [1, id, action], [clamp(x), clamp(y), 1]); } catch (e) { console.error(e); } };
    let audioStarting = false;
    const startAudio = () => {
      if (audioStarting || !window.AudioOut) return;
      audioStarting = true;
      AudioOut.start(Mod).then(a => { J.audio = a; if (J.onAudio) J.onAudio(a); out('[audio] started at ' + a.ctx.sampleRate + ' Hz', 'o'); })
        .catch(e => { out('[audio] could not start: ' + e, 'e'); audioStarting = false; });
    };
    J.startAudio = startAudio;
    addEventListener('keydown', startAudio);
    canvas.addEventListener('pointerdown', e => {
      startAudio();
      try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
      let id = 0; const used = new Set(fingers.values()); while (used.has(id)) id++;
      fingers.set(e.pointerId, id);
      const [x, y] = pos(e);
      send(id, fingers.size === 1 ? 0 : 5, x, y);
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', e => {
      const id = fingers.get(e.pointerId); if (id === undefined) return;
      const [x, y] = pos(e); send(id, 2, x, y); e.preventDefault();
    });
    const up = e => {
      const id = fingers.get(e.pointerId); if (id === undefined) return;
      const [x, y] = pos(e); send(id, fingers.size === 1 ? 1 : 6, x, y); fingers.delete(e.pointerId); e.preventDefault();
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    // closing / reloading the page = the app going to the background: Starlite saves on pause
    addEventListener('pagehide', () => {
      try { const f = Mod.java_native(SEI, 'nativePauseApplication'); if (f) call(f, 0n); } catch (e) {}
      try { call(fn(SDLA, 'nativePause'), sdlCls); } catch (e) {}
      if (J.syncFs) J.syncFs();
    });

    // ---- page loop: Java jobs + audio heartbeat (the game renders from its own thread)
    let frames = 0;
    const tick = async () => {
      try { await J.pump(); } catch (e) { console.error(e); }
      if (J.audio) J.audio.pump();
      frames++; window.ttFrames = frames;
      const sp = document.getElementById('splash');
      if (sp && !sp.classList.contains('gone') && Mod._rt_gl_swaps && Mod._rt_gl_swaps() >= 3) { sp.classList.add('gone'); setTimeout(() => sp.remove(), 500); }
      if (J.onFrame) J.onFrame(frames, performance.now());
      setTimeout(tick, 16);
    };
    tick();
    out('[app] page loop started', 'o');
  };
})();
