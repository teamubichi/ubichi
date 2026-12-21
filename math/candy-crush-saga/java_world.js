// Java-side behaviour of the Android app, reimplemented for the browser.
// Mirrors com.king.core.* from the decompiled APK (v1.40).
cfg.java = cfg.java || {methods: {}, fields: {}, ctors: {}, objects: {}, seen: {}};
(() => {
  const J = cfg.java, m = J.methods;
  const PKG = 'com.king.candycrushsaga';
  const HOME = '/data/data/' + PKG + '/app_storage/';
  const CACHE = '/data/data/' + PKG + '/cache/';
  const SHARED = '/sdcard/Android/data/' + PKG + '/cache/';
  const M = () => cfg;
  const S = h => M().jget(h);
  const str = s => M().jstr(s);

  // ---------------------------------------------------------------- FileSystem
  m['com/king/core/FileSystem.getCacheDirectory'] = () => CACHE;
  m['com/king/core/FileSystem.getHomeDirectory'] = () => HOME;
  m['com/king/core/FileSystem.getSharedDirectory'] = () => SHARED;

  // ---------------------------------------------------------------- FileLib (assets first, then files)
  const files = new Map();
  let nextId = 1;
  const fsOf = () => M().FS;
  function openPath(path, mode) {
    const FS = fsOf();
    const tries = path.startsWith('/') ? [path] : ['/assets/' + path, path];
    for (const p of tries) {
      try {
        const st = FS.stat(p);
        if (FS.isDir(st.mode)) continue;
        if (mode === 0) return {stream: FS.open(p, 'r'), path: p};
      } catch (e) { /* not there */ }
    }
    if (mode === 0) return null;
    const p = path.startsWith('/') ? path : HOME + path;
    try { FS.mkdirTree(p.substring(0, p.lastIndexOf('/'))); } catch (e) {}
    return {stream: FS.open(p, mode === 2 ? 'w' : 'a'), path: p};
  }
  m['com/king/core/FileLib.getAppAPKPath'] = () => '/data/app/' + PKG + '/base.apk';
  m['com/king/core/FileLib.fileOpen'] = (self, [p, mode]) => {
    const path = S(p);
    const f = openPath(path, mode);
    if (!f) { if (J.traceFiles) console.log('[FileLib] miss', path); return 0n; }
    const id = nextId++;
    files.set(id, f);
    if (J.traceFiles) console.log('[FileLib] open', path, '->', id);
    return BigInt(id);
  };
  m['com/king/core/FileLib.fileClose'] = (self, [id]) => { const f = files.get(Number(id)); if (f) { fsOf().close(f.stream); files.delete(Number(id)); } };
  m['com/king/core/FileLib.fileGetSize'] = (self, [id]) => { const f = files.get(Number(id)); return f ? fsOf().stat(f.path).size : 0; };
  m['com/king/core/FileLib.fileRead'] = (self, [id, arr]) => {
    const f = files.get(Number(id));
    if (!f) return -1;
    const ptr = M()._jni_array_data(arr), len = M()._jni_array_length(arr);
    return fsOf().read(f.stream, M().heap(), ptr, len);
  };
  m['com/king/core/FileLib.fileWrite'] = (self, [id, arr]) => {
    const f = files.get(Number(id));
    if (!f) return -1;
    const ptr = M()._jni_array_data(arr), len = M()._jni_array_length(arr);
    return fsOf().write(f.stream, M().heap(), ptr, len);
  };
  m['com/king/core/FileLib.fileSeek'] = (self, [id, pos]) => { const f = files.get(Number(id)); if (!f) return false; fsOf().llseek(f.stream, pos, 0); return true; };
  m['com/king/core/FileLib.flush'] = () => {};
  m['com/king/core/FileLib.flushAll'] = () => { if (J.syncFs) J.syncFs(); };
  m['com/king/core/FileLib.fileRemove'] = (self, [p]) => { try { fsOf().unlink(S(p)); return true; } catch (e) { return false; } };
  m['com/king/core/FileLib.directoryCreate'] = (self, [p]) => { try { fsOf().mkdirTree(S(p)); return true; } catch (e) { return false; } };
  m['com/king/core/FileLib.directoryRemove'] = (self, [p]) => { try { fsOf().rmdir(S(p)); return true; } catch (e) { return false; } };

  // ---------------------------------------------------------------- Device / locale / time
  m['com/king/core/Device.getDeviceId'] = () => 'web-' + (localStorage.getItem('devid') || (localStorage.setItem('devid', Math.random().toString(36).slice(2)), localStorage.getItem('devid')));
  m['com/king/core/Device.getInstallerPackageName'] = () => 'com.android.vending';
  m['com/king/core/Device.isTablet'] = () => false;
  m['com/king/core/Device.getCpuInfo'] = () => 'web';
  m['com/king/core/Device.getNetworkOperator'] = () => '';
  m['com/king/core/Device.getNetworkCountryIso'] = () => 'us';
  m['com/king/core/Device.getSimCountryIso'] = () => 'us';
  m['com/king/core/Device.getDeviceName'] = () => 'Web Browser';
  m['com/king/core/Device.getAppName'] = () => 'Candy Crush Saga';
  m['com/king/core/DeviceLocale.getLanguageCode'] = () => (navigator.language || 'en').split('-')[0];
  m['com/king/core/DeviceLocale.getCountryCode'] = () => ((navigator.language || 'en-US').split('-')[1] || 'US');
  m['com/king/core/Time.getTimeZone'] = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  m['com/king/core/Time.getTimeZoneOffset'] = () => BigInt(-new Date().getTimezoneOffset() * 60000);
  m['com/king/core/Time.getElapsedRealTime'] = () => BigInt(Math.floor(performance.now()));

  // ---------------------------------------------------------------- GameLib (UI glue)
  m['com/king/core/GameLib.setupPlatform'] = (self, a) => { J.platform = a; console.log('[GameLib] setupPlatform', a); };
  m['com/king/core/GameLib.initAllowedScreenOrientations'] = () => {};
  m['com/king/core/GameLib.updateAllowedScreenOrientations'] = () => {};
  m['com/king/core/GameLib.setScreenOrientation'] = () => {};
  m['com/king/core/GameLib.showToast'] = (self, [a, b]) => console.log('[toast]', S(a), S(b));
  m['com/king/core/GameLib.initAccelerometer'] = () => {};
  m['com/king/core/GameLib.releaseAccelerometer'] = () => {};
  m['com/king/core/GameLib.isKeyboardShowing'] = () => false;
  m['com/king/core/GameLib.shouldAutoHideKeyboardOnSubmit'] = () => true;
  m['com/king/core/GameLib.getCursorPosition'] = () => 0;
  m['com/king/core/GameLib.logWarning'] = (self, [a, b]) => console.warn('[' + S(a) + ']', S(b));
  m['com/king/core/GameLib.logInfo'] = (self, [a, b]) => console.log('[' + S(a) + ']', S(b));
  m['com/king/core/BatteryStatus.getBatteryLevel'] = () => 1.0;
  m['com/king/core/Network.isConnected'] = () => false;
  m['com/king/core/UuidGenerator.generateUuid'] = () => crypto.randomUUID();

  // primitive arrays: J.arr('I', [1,2,3]) etc.
  J.arr = (t, vals) => {
    const esz = {Z: 1, B: 1, C: 2, S: 2, I: 4, J: 8, F: 4, D: 8}[t];
    const h = M().ccall('jni_new_prim_array', 'number', ['number', 'number', 'string'], [esz, vals.length, '[' + t]);
    const p = M()._jni_array_data(h);
    const dv = new DataView(M().heap().buffer);
    vals.forEach((v, i) => {
      const a = p + i * esz;
      if (t === 'I') dv.setInt32(a, v, true); else if (t === 'F') dv.setFloat32(a, v, true);
      else if (t === 'J') dv.setBigInt64(a, BigInt(v), true); else if (t === 'D') dv.setFloat64(a, v, true);
      else if (esz === 2) dv.setInt16(a, v, true); else dv.setInt8(a, v);
    });
    return h;
  };
  m['com/king/core/Device.getMacAddress'] = () => J.arr('I', [2, 0, 0, 0, 0, 0]);
  m['com/king/core/Device.getDpi'] = () => J.arr('F', [420, 420]);
  m['com/king/core/Device.getCpuStat'] = () => J.arr('J', [0, 0]);

  // ---------------------------------------------------------------- platform odds and ends
  const obj = cls => M().ccall('jni_java_object', 'number', ['string'], [cls]);
  J.fields['android/os/Build$VERSION.SDK_INT'] = 30;
  J.fields['android/os/Build$VERSION.RELEASE'] = () => str('11');
  J.fields['android/os/Build.MODEL'] = () => str('Pixel 4');
  J.fields['android/os/Build.MANUFACTURER'] = () => str('Google');
  J.fields['android/os/Build.BRAND'] = () => str('google');
  J.fields['android/os/Build.DEVICE'] = () => str('flame');
  J.fields['android/os/Build.PRODUCT'] = () => str('flame');
  // the engine loads most classes through Thread.getContextClassLoader().loadClass("a.b.C")
  const loadClass = (self, [n]) => M().ccall('jni_find_class', 'number', ['string'], [S(n) || '']);
  m['java/lang/ClassLoader.loadClass'] = loadClass;
  m['java/lang/Class.forName'] = loadClass;
  m['java/lang/Class.getName'] = (self) => (M().UTF8ToString(M()._jni_class_of(self)) || '').replace(/\//g, '.');
  let threadObj = 0, helperObj = 0;
  m['java/lang/Thread.currentThread'] = () => threadObj || (threadObj = obj('java/lang/Thread'));
  m['java/lang/Thread.getName'] = () => 'main';
  m['java/lang/Thread.getId'] = () => 1n;
  m['com/king/core/UncaughtExceptionWriter.getPackageVersionName'] = () => '1.40.4';
  m['com/king/core/UncaughtExceptionWriter.enable'] = () => {};
  m['com/king/core/UncaughtExceptionWriter.setBuildId'] = (self, [s]) => console.log('[app] build id', S(s));
  m['com/king/core/activityhelper/ActivityHelper.getInstance'] = () => helperObj || (helperObj = obj('com/king/core/activityhelper/ActivityHelper'));
  m['com/king/core/activityhelper/ActivityHelper.getActivity'] = () => J.activity;
  m['com/king/core/HapticManager.isHapticFeedbackSupported'] = () => !!navigator.vibrate;
  m['com/king/core/HapticManager.vibrate'] = (self, a) => { try { navigator.vibrate && navigator.vibrate(30); } catch (e) {} };

  // ---------------------------------------------------------------- MusicManager (background music)
  const music = {names: new Map(), handles: new Map(), next: 1, el: null, enabled: true, playing: false, handle: 0, loops: 0, volume: 1, suspended: false};
  m['com/king/core/MusicManager.LoadResource'] = (self, [name, arr]) => {
    const ptr = M()._jni_array_data(arr), len = M()._jni_array_length(arr);
    const bytes = M().heap().slice(ptr, ptr + len);
    const n = S(name) || '';
    const type = n.endsWith('.mp3') ? 'audio/mpeg' : n.endsWith('.m4a') || n.endsWith('.aac') ? 'audio/mp4' : 'audio/ogg';
    const id = music.next++;
    music.handles.set(id, URL.createObjectURL(new Blob([bytes], {type})));
    music.names.set(id, n);
    return id;
  };
  m['com/king/core/MusicManager.ReleaseResource'] = (self, [id]) => { const u = music.handles.get(id); if (u) URL.revokeObjectURL(u); music.handles.delete(id); };
  m['com/king/core/MusicManager.Play'] = (self, [id, loops, start]) => {
    const url = music.handles.get(id);
    if (music.el) { music.el.pause(); music.el = null; }
    if (!url) { music.playing = false; return; }
    const el = new Audio(url);
    if (J.audio) J.audio.route(el);
    // MusicManager semantics: 1 = play once, n > 1 = play n times, 0 (or less) = loop forever
    music.left = loops;
    el.loop = loops <= 0;
    el.volume = music.enabled ? music.volume : 0;
    el.currentTime = Math.max(0, start || 0);
    el.onended = () => {
      if (music.left > 1) { music.left--; el.currentTime = 0; el.play().catch(() => {}); return; }
      music.playing = false;
    };
    music.el = el; music.handle = id; music.loops = loops; music.playing = true;
    J.musicTrack = music.names.get(id) || '';
    if (!music.suspended) el.play().catch(() => { J.musicBlocked = true; });
  };
  m['com/king/core/MusicManager.Stop'] = () => { if (music.el) music.el.pause(); music.el = null; music.playing = false; J.musicTrack = ''; };
  m['com/king/core/MusicManager.Suspend'] = () => { music.suspended = true; if (music.el) music.el.pause(); };
  m['com/king/core/MusicManager.Resume'] = () => { music.suspended = false; if (music.el && music.playing) music.el.play().catch(() => {}); };
  m['com/king/core/MusicManager.Update'] = () => {};
  m['com/king/core/MusicManager.IsEnabled'] = () => music.enabled;
  m['com/king/core/MusicManager.SetEnabled'] = (self, [z]) => { music.enabled = !!z; if (music.el) music.el.volume = music.enabled ? music.volume : 0; };
  m['com/king/core/MusicManager.IsPlaying'] = () => music.playing;
  m['com/king/core/MusicManager.GetTimeLength'] = () => (music.el && isFinite(music.el.duration)) ? music.el.duration : 0;
  m['com/king/core/MusicManager.GetTimePosition'] = () => music.el ? music.el.currentTime : 0;
  m['com/king/core/MusicManager.GetLoopCount'] = () => music.loops;
  m['com/king/core/MusicManager.SetVolume'] = (self, [v]) => { music.volume = Math.max(0, Math.min(1, v)); if (music.el) music.el.volume = music.enabled ? music.volume : 0; };
  m['com/king/core/MusicManager.RequestAudioFocus'] = () => {};
  m['com/king/core/MusicManager.IsExternalMusicPlaying'] = () => false;
  m['com/king/core/MusicManager.GetHardwareOutputVolume'] = () => 1.0;
  m['com/king/core/MusicManager.IsUsingDeviceSpeaker'] = () => true;
  J.resumeMusic = () => {
    if (music.el && J.audio) J.audio.route(music.el);
    if (music.el && music.playing && !music.suspended) music.el.play().catch(() => {});
  };

  // ---------------------------------------------------------------- calls back into native code
  // Java posts these to the game thread; we run them at the start of the next frame.
  J.later = [];
  const native = (cls, name) => M().java_native(cls, name);
  const callNative = (cls, name, self, ...args) => {
    const f = native(cls, name);
    if (!f) { console.warn('[java] no native ' + cls + '.' + name); return; }
    J.later.push(() => {
      const a = [BigInt(M().envAddr), BigInt(self), ...args.map(BigInt)];
      while (a.length < 8) a.push(0n);
      M()._rt_call8(f, ...a);
    });
  };
  const nstr = s => str(s);

  // ---------------------------------------------------------------- dialogs (com.king.core.Dialog, servicelayer.AlertBox)
  const stage = document.getElementById('stage');
  function showDialog(title, message, buttons) {
    const ov = document.createElement('div');
    ov.className = 'ovl';
    const box = document.createElement('div');
    box.className = 'dlg';
    if (title) { const h = document.createElement('h3'); h.textContent = title; box.appendChild(h); }
    if (message) { const p = document.createElement('p'); p.textContent = message; box.appendChild(p); }
    const row = document.createElement('div');
    row.className = 'btns';
    for (const [label, cb] of buttons) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => { ov.remove(); cb(); };
      row.appendChild(b);
    }
    box.appendChild(row);
    ov.appendChild(box);
    stage.appendChild(ov);
    return ov;
  }
  J.ctors['com/king/core/Dialog'] = (h, [nat, title, msg], o) => {
    o.mNativeObject = nat; o.title = S(title); o.msg = S(msg); o.buttons = [];
  };
  m['com/king/core/Dialog.setPositiveButton'] = (self, [s]) => J.objects[self].buttons.push([S(s), 0]);
  m['com/king/core/Dialog.setNeutralButton'] = (self, [s]) => J.objects[self].buttons.push([S(s), 1]);
  m['com/king/core/Dialog.setNegativeButton'] = (self, [s]) => J.objects[self].buttons.push([S(s), 2]);
  m['com/king/core/Dialog.show'] = (self) => {
    const o = J.objects[self];
    // Android lays buttons out negative, neutral, positive
    const order = [...o.buttons].sort((a, b) => b[1] - a[1]);
    o.el = showDialog(o.title, o.msg, order.map(([label, code]) =>
      [label, () => callNative('com/king/core/Dialog', 'onButtonClicked', self, code)]));
  };
  m['com/king/core/Dialog.dismiss'] = (self) => { const o = J.objects[self]; if (o && o.el) o.el.remove(); };
  m['com/king/core/Dialog.update'] = () => {};
  J.ctors['com/king/servicelayer/AlertBox'] = (h, [act, title, msg, btn, user], o) => {
    o.mUserData = user; o.title = S(title); o.msg = S(msg); o.btn = S(btn) || 'OK';
  };
  m['com/king/servicelayer/AlertBox.show'] = (self) => {
    const o = J.objects[self];
    o.el = showDialog(o.title, o.msg, [[o.btn, () => callNative('com/king/servicelayer/AlertBox', 'onDismissed', self, o.mUserData)]]);
  };
  m['com/king/servicelayer/AlertBox.dismiss'] = (self) => { const o = J.objects[self]; if (o && o.el) o.el.remove(); };

  // ---------------------------------------------------------------- soft keyboard -> HTML input
  const kbd = document.getElementById('kbd');
  let kbdShowing = false;
  const NA = 'com/king/core/NativeApplication';
  kbd.addEventListener('input', () => callNative(NA, 'onKeyboardInputChange', J.nativeApp, nstr(kbd.value)));
  kbd.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); callNative(NA, 'onKeyboardSubmit', J.nativeApp); }
    e.stopPropagation();
  });
  const showKbd = (text) => {
    kbd.value = text || '';
    kbd.style.display = 'block';
    kbd.focus();
    kbdShowing = true;
  };
  const hideKbd = () => { kbd.style.display = 'none'; kbd.blur(); kbdShowing = false; };
  m['com/king/core/GameLib.showKeyboard'] = (self, [s]) => showKbd(S(s));
  m['com/king/core/GameLib.justShowKeyboard'] = () => showKbd(kbd.value);
  m['com/king/core/GameLib.hideKeyboard'] = hideKbd;
  m['com/king/core/GameLib.isKeyboardShowing'] = () => kbdShowing;
  m['com/king/core/GameLib.setCursorPosition'] = (self, [i]) => { try { kbd.setSelectionRange(i, i); } catch (e) {} };
  m['com/king/core/GameLib.getCursorPosition'] = () => kbd.selectionStart || 0;
  m['com/king/core/GameLib.hideApplication'] = () => {};

  // ---------------------------------------------------------------- cloud storage (SharedPreferences "CloudStorage")
  const CS = 'ccfs.cloud.';
  m['com/king/cloud/storage/CloudStorage.Load'] = (self, [k]) => localStorage.getItem(CS + S(k)) || '';
  m['com/king/cloud/storage/CloudStorage.Save'] = (self, [k, v]) => localStorage.setItem(CS + S(k), S(v) || '');
  m['com/king/cloud/storage/CloudStorage.ClearKey'] = (self, [k]) => localStorage.removeItem(CS + S(k));
  m['com/king/cloud/storage/CloudStorage.ClearData'] = () => {
    for (const k of Object.keys(localStorage)) if (k.startsWith(CS)) localStorage.removeItem(k);
  };
  m['com/king/cloud/storage/CloudStorage.LoadAll'] = () => {
    const kv = [];
    for (const k of Object.keys(localStorage)) if (k.startsWith(CS)) kv.push(k.slice(CS.length), localStorage.getItem(k));
    const arr = M().ccall('jni_new_object_array', 'number', ['number', 'string'], [kv.length, 'java/lang/String']);
    kv.forEach((s, i) => M()._jni_object_array_set(arr, i, str(s)));
    return arr;
  };

  // ---------------------------------------------------------------- services the game polls: always "finished"
  m['com/king/gameplatform/referrerprovider/ReferrerProvider.pollData'] = () => {};
  m['com/king/gameplatform/referrerprovider/ReferrerProvider.isDone'] = () => true;
  m['com/king/gameplatform/referrerprovider/ReferrerProvider.hasFailed'] = () => true;
  m['com/king/gameplatform/referrerprovider/ReferrerProvider.getReferrer'] = () => '';
  m['com/king/gameplatform/referrerprovider/ReferrerProvider.getReferrerTime'] = () => 0n;
  m['com/king/gameplatform/referrerprovider/ReferrerProvider.getInstallBeginTimestampSeconds'] = () => 0n;
  m['com/king/core/ReferrerReceiver.getReferrer'] = () => '';
  m['com/king/gameplatform/advertisingid/AdvertisingId.requestAdvertisingInfo'] = () => {};
  m['com/king/gameplatform/advertisingid/AdvertisingId.isAdvertisingInfoReceived'] = () => true;
  m['*.isLimitAdTrackingEnabled'] = () => true;
  m['*.isValid'] = () => false;
  m['com/king/gameplatform/advertisingid/AdvertisingId$AdvertisingInfo.getId'] = () => '';
  m['com/king/gameplatform/adtruth/HiddenWebView.launch'] = () => 1;
  m['com/king/gameplatform/adtruth/HiddenWebView.pollStatus'] = () => 3;          // LOAD_ERROR
  m['com/king/gameplatform/adtruth/HiddenWebView.isDone'] = () => true;
  m['com/king/gameplatform/adtruth/DistributionId.getDistributionId'] = () => '';
  const installed = BigInt(Number(localStorage.getItem('ccfs.installed') || (localStorage.setItem('ccfs.installed', Date.now()), Date.now())));
  m['com/king/gameplatform/adtruth/AppInstallTimeProvider.getInstallTimeMsts'] = () => installed;
  m['com/king/gameplatform/adtruth/AppInstallTimeProvider.getUpdateTimeMsts'] = () => installed;

  // ---------------------------------------------------------------- offline: network, ads, social, store, push
  m['com/king/network/Network.isInternetReachable'] = () => false;
  m['com/king/network/Network.getNetworkType'] = () => 0;
  m['com/king/core/urllauncher/UrlLauncher.launchUrl'] = (self, [u]) => { const url = S(u); if (url && /^https?:/.test(url)) window.open(url, '_blank', 'noopener'); return true; };
  m['com/king/popupwebview/internal/PopupFactory.isSupportedByOs'] = () => false;
  m['com/king/notification/PushSystem.isSupported'] = () => false;
  m['com/king/notification/PushSystem.getPushNotificationStatus'] = () => 0;
  m['com/king/facebook/FacebookSdkWrapper.getSdkVersion'] = () => '0';
  m['com/king/facebook/FacebookSdkWrapper.getAccessToken'] = () => '';
  m['com/king/facebook/FacebookSdkWrapper.pollEvents'] = () => 0;
  m['com/king/facebook/Permissions.hasPermission'] = () => false;
  m['com/king/fan/FanHelper.isInitialized'] = () => false;
  m['com/king/fan/FanHelper.getBidderToken'] = () => '';
  m['com/king/gma/interstitial/GMAInterstitialImpl.isLoaded'] = () => false;
  m['com/king/apa/AdsPlatformAbstraction.isLoaded'] = () => false;
  m['com/king/apa/AdsPlatformAbstraction.getBrowserUserAgent'] = () => navigator.userAgent;
  m['com/king/apa/AdsPlatformAbstraction.getBundleId'] = () => PKG;
  m['com/king/apa/AdsPlatformAbstraction.getDeviceMake'] = () => 'Google';
  m['com/king/apa/AdsPlatformAbstraction.getDeviceModel'] = () => 'Pixel 4';
  m['com/king/apa/AdsPlatformAbstraction.getOsVersionAsString'] = () => '11';
  m['com/king/apa/AdsPlatformAbstraction.getOsVersion'] = () => 30;
  m['com/king/apa/AdsPlatformAbstraction.getWidth'] = () => cfg.canvas.width;
  m['com/king/apa/AdsPlatformAbstraction.getHeight'] = () => cfg.canvas.height;
  m['com/king/apa/AdsPlatformAbstraction.isAdvertisingTrackingEnabled'] = () => false;
  m['com/king/apa/AdsPlatformAbstraction.getAdvertisingIdentifier'] = () => '';
  m['com/king/apa/AdsPlatformAbstraction.getLanguageCode'] = () => (navigator.language || 'en').split('-')[0];
  m['com/king/apa/AdsPlatformAbstraction.getCountryCode'] = () => ((navigator.language || 'en-US').split('-')[1] || 'US');
  m['com/king/apa/AdsPlatformAbstraction.getNetworkOperator'] = () => '';
  m['com/king/apa/AdsPlatformAbstraction.isTablet'] = () => false;
  m['com/king/apa/AdsPlatformAbstraction.getVolume'] = () => 1.0;
  m['com/king/video/Manager.getPermissions'] = () => 0;
  m['com/king/video/Manager.getCameraPermissions'] = () => false;
  m['com/king/video/Manager.getMicPermissions'] = () => false;
  m['com/king/kvast/Sdk.getInternalStoragePath'] = () => CACHE;
  m['com/king/kvast/Sdk.getScreenDimensions'] = () => J.arr('I', [cfg.canvas.width, cfg.canvas.height]);

  // ---------------------------------------------------------------- misc core
  m['com/king/core/BatteryStatus.getBatteryLevel'] = () => 1.0;
  m['com/king/core/BatteryStatus.isCharging'] = () => true;
  m['com/king/core/BatteryStatus.getFlagUpdated'] = () => false;
  m['com/king/core/UuidGenerator.getUuid'] = () => crypto.randomUUID();
  m['com/king/customersupport/FunnelIDGenerator.Generate'] = () => crypto.randomUUID();
  m['com/king/core/HapticManager.hasVibrator'] = () => !!navigator.vibrate;
  m['com/king/core/UncaughtExceptionWriter.throwException'] = (self, [s]) => console.error('[app] exception:', S(s));
  m['com/king/candycrushsaga/PlatformProxy.showSplashScreen'] = () => {};
  m['com/king/candycrushsaga/PlatformProxy.removeSplashScreen'] = () => { const s = document.getElementById('splash'); if (s) s.remove(); };
  m['com/king/candycrushsaga/CandyCrushSagaActivity.showSplashScreen'] = () => {};
  m['com/king/candycrushsaga/CandyCrushSagaActivity.removeSplashScreen'] = m['com/king/candycrushsaga/PlatformProxy.removeSplashScreen'];

  // ---------------------------------------------------------------- app lifecycle
  window.startApp = async (Mod) => {
    const env = BigInt(Mod.envAddr);
    const call8 = window.threadless ? threadless.promising(Mod._rt_call8) : Mod._rt_call8;
    const step = window.threadless ? threadless.promising(Mod._rt_call_f) : Mod._rt_call_f;
    const obj = cls => BigInt(Mod.ccall('jni_java_object', 'number', ['string'], [cls]));
    const activity = obj('com/king/candycrushsaga/CandyCrushSagaActivity');
    const appContext = obj('android/app/Application');
    const assets = obj('android/content/res/AssetManager');
    const nativeApp = obj('com/king/core/NativeApplication');
    J.activity = Number(activity);
    J.nativeApp = Number(nativeApp);
    Mod.envAddr = Mod._jni_env_addr();
    const proxyCls = obj('java/lang/Class');
    const fn = (cls, name) => {
      const a = Mod.java_native(cls, name);
      if (!a) throw new Error('native not found: ' + cls + '.' + name);
      return a;
    };
    const call = (f, ...args) => {
      while (args.length < 7) args.push(0n);   // env + 7 = rt_call8's 8 guest args
      return call8(f, env, ...args.map(BigInt));
    };
    const NA = 'com/king/core/NativeApplication';

    out('[app] getCrashReportIfAvailable');
    await call(fn(NA, 'getCrashReportIfAvailable'), nativeApp);
    out('[app] PlatformProxy.createNativeInstance');
    const j = await call(fn('com/king/candycrushsaga/PlatformProxy', 'createNativeInstance'), proxyCls, activity);
    out('[app]   -> 0x' + BigInt.asUintN(64, j).toString(16));
    out('[app] NativeApplication.create');
    await call(fn(NA, 'create'), nativeApp, j, activity, appContext, assets);
    const canvas = cfg.canvas;
    out(`[app] NativeApplication.init(${canvas.width}, ${canvas.height}, 1)`);
    await call(fn(NA, 'init'), nativeApp, canvas.width, canvas.height, 1);
    await call(fn(NA, 'onSystemEvent'), nativeApp, 1);   // SYSTEM_EVENT_DID_BECOME_ACTIVE

    const stepFn = fn(NA, 'step');
    const touchFn = fn(NA, 'onTouchEvent');
    const touch = (e, action) => {
      const r = canvas.getBoundingClientRect();
      const x = Math.round((e.clientX - r.left) * canvas.width / r.width);
      const y = Math.round((e.clientY - r.top) * canvas.height / r.height);
      J.pending.push([e.pointerId || 0, action, x, y]);
      e.preventDefault();
    };
    J.pending = [];
    // audio: browsers only start an AudioContext after a user gesture
    let audioStarting = false;
    const startAudio = () => {
      if (audioStarting) return;
      audioStarting = true;
      AudioOut.start(Mod).then(a => {
        J.audio = a;
        if (J.onAudio) J.onAudio(a);
        if (J.resumeMusic) J.resumeMusic();
        out('[audio] started at ' + a.ctx.sampleRate + ' Hz (worklet)', 'o');
      }).catch(e => { out('[audio] could not start: ' + e, 'e'); audioStarting = false; });
    };
    J.startAudio = startAudio;
    canvas.addEventListener('pointerdown', e => { startAudio(); canvas.setPointerCapture(e.pointerId); touch(e, 0); });
    canvas.addEventListener('pointerup', e => touch(e, 1));
    canvas.addEventListener('pointermove', e => { if (e.buttons) touch(e, 2); });
    canvas.addEventListener('pointercancel', e => touch(e, 3));

    // Escape = Android back button
    addEventListener('keydown', e => { if (e.key === 'Escape' && !e.repeat) callNative(NA, 'onBackKeyDown', nativeApp); });
    addEventListener('keyup', e => { if (e.key === 'Escape') callNative(NA, 'onBackKeyUp', nativeApp); });
    canvas.addEventListener('wheel', e => {
      const r = canvas.getBoundingClientRect();
      callNative(NA, 'onMouseWheelEvent', nativeApp, Math.sign(e.deltaY) * -120,
        Math.round((e.clientX - r.left) * canvas.width / r.width), Math.round((e.clientY - r.top) * canvas.height / r.height));
      e.preventDefault();
    }, {passive: false});
    // activity lifecycle: 0 resign active, 1 become active, 3 background, 4 foreground
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { callNative(NA, 'onSystemEvent', nativeApp, 0); callNative(NA, 'onSystemEvent', nativeApp, 3); }
      else { callNative(NA, 'onSystemEvent', nativeApp, 4); callNative(NA, 'onSystemEvent', nativeApp, 1); }
    });

    let last = performance.now(), frames = 0, first = true;
    const frame = async (now) => {
      try {
        for (const f of J.later.splice(0)) f();
        for (const t of J.pending.splice(0)) await call(touchFn, nativeApp, ...t);
        if (first) first = false;   // GameRenderer skips its first onDrawFrame
        else {
          if (frames === 1 && /[?&]hletrace=1/.test(location.search)) Mod._rt_set_trace(1);
          await step(stepFn, env, nativeApp, (now - last) / 1000);
          if (frames === 1) Mod._rt_set_trace(0);
        }
        // audio after the step, so sounds it started are mixed right away
        if (J.audio) J.audio.pump(); else Mod._sl_pump();
        if (J.afterStep) J.afterStep(now);
      } catch (e) {
        out('[app] step threw: ' + e, 'e');
        console.error(e);
        return;
      }
      last = now;
      frames++;
      if (J.onFrame) J.onFrame(frames, now);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    out('[app] frame loop started', 'o');
  };
})();
