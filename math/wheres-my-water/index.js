var Module = typeof Module != 'undefined' ? Module : {};
var ENVIRONMENT_IS_WEB = !!globalThis.window;
var ENVIRONMENT_IS_WORKER = !!globalThis.WorkerGlobalScope;
var ENVIRONMENT_IS_NODE = globalThis.process?.versions?.node && globalThis.process?.type != 'renderer';
var ENVIRONMENT_IS_SHELL = !ENVIRONMENT_IS_WEB && !ENVIRONMENT_IS_NODE && !ENVIRONMENT_IS_WORKER;
  if (!Module['expectedDataFileDownloads']) Module['expectedDataFileDownloads'] = 0;
  Module['expectedDataFileDownloads']++;
  (() => {
    var isPthread = typeof ENVIRONMENT_IS_PTHREAD != 'undefined' && ENVIRONMENT_IS_PTHREAD;
    var isWasmWorker = typeof ENVIRONMENT_IS_WASM_WORKER != 'undefined' && ENVIRONMENT_IS_WASM_WORKER;
    if (isPthread || isWasmWorker) return;
    var isNode = globalThis.process && globalThis.process.versions && globalThis.process.versions.node && globalThis.process.type != 'renderer';
    async function loadPackage(metadata) {
      var PACKAGE_PATH = '';
      if (typeof window === 'object') {
        PACKAGE_PATH = window['encodeURIComponent'](window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/')) + '/');
      } else if (typeof process === 'undefined' && typeof location !== 'undefined') {
        PACKAGE_PATH = encodeURIComponent(location.pathname.substring(0, location.pathname.lastIndexOf('/')) + '/');
      }
      var PACKAGE_NAME = 'index.data';
      var REMOTE_PACKAGE_BASE = 'index.data';
      var REMOTE_PACKAGE_NAME = Module['locateFile'] ? Module['locateFile'](REMOTE_PACKAGE_BASE, '') : REMOTE_PACKAGE_BASE;
      var REMOTE_PACKAGE_SIZE = metadata['remote_package_size'];
      async function fetchRemotePackage(packageName, packageSize) {
        if (isNode) {
          var contents = require('fs').readFileSync(packageName);
          return new Uint8Array(contents).buffer;
        }
        if (!Module['dataFileDownloads']) Module['dataFileDownloads'] = {};
        try {
          var response = await fetch(packageName);
        } catch (e) {
          throw new Error(`Network Error: ${packageName}`, {e});
        }
        if (!response.ok) {
          throw new Error(`${response.status}: ${response.url}`);
        }
        const chunks = [];
        const headers = response.headers;
        const total = Number(headers.get('Content-Length') || packageSize);
        let loaded = 0;
        Module['setStatus'] && Module['setStatus']('Downloading data...');
        const reader = response.body.getReader();
        while (1) {
          var {done, value} = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.length;
          Module['dataFileDownloads'][packageName] = {loaded, total};
          let totalLoaded = 0;
          let totalSize = 0;
          for (const download of Object.values(Module['dataFileDownloads'])) {
            totalLoaded += download.loaded;
            totalSize += download.total;
          }
          Module['setStatus'] && Module['setStatus'](`Downloading data... (${totalLoaded}/${totalSize})`);
        }
        const packageData = new Uint8Array(chunks.map((c) => c.length).reduce((a, b) => a + b, 0));
        let offset = 0;
        for (const chunk of chunks) {
          packageData.set(chunk, offset);
          offset += chunk.length;
        }
        return packageData.buffer;
      }
      var fetchPromise;
      var fetched = Module['getPreloadedPackage']?.(REMOTE_PACKAGE_NAME, REMOTE_PACKAGE_SIZE);
      if (!fetched) {
        fetchPromise = fetchRemotePackage(REMOTE_PACKAGE_NAME, REMOTE_PACKAGE_SIZE);
      }
    async function runWithFS(Module) {
      function assert(check, msg) {
        if (!check) throw new Error(msg);
      }
Module['FS_createPath']("/", "assets", true, true);
Module['FS_createPath']("/assets", "Animations", true, true);
Module['FS_createPath']("/assets", "Audio", true, true);
Module['FS_createPath']("/assets/Audio", "Algae", true, true);
Module['FS_createPath']("/assets/Audio", "Allie", true, true);
Module['FS_createPath']("/assets/Audio", "Balloons", true, true);
Module['FS_createPath']("/assets/Audio", "Bombs", true, true);
Module['FS_createPath']("/assets/Audio", "Cranky", true, true);
Module['FS_createPath']("/assets/Audio", "Dirt", true, true);
Module['FS_createPath']("/assets/Audio", "Duckies", true, true);
Module['FS_createPath']("/assets/Audio", "GameWin", true, true);
Module['FS_createPath']("/assets/Audio", "Liquids", true, true);
Module['FS_createPath']("/assets/Audio", "Misc", true, true);
Module['FS_createPath']("/assets/Audio", "Music", true, true);
Module['FS_createPath']("/assets/Audio", "Mystery", true, true);
Module['FS_createPath']("/assets/Audio", "Objects", true, true);
Module['FS_createPath']("/assets/Audio", "PuppetShows", true, true);
Module['FS_createPath']("/assets/Audio", "Spouts", true, true);
Module['FS_createPath']("/assets/Audio", "Swampy", true, true);
Module['FS_createPath']("/assets/Audio/Swampy", "Master", true, true);
Module['FS_createPath']("/assets/Audio", "Switches", true, true);
Module['FS_createPath']("/assets/Audio", "Theming", true, true);
Module['FS_createPath']("/assets/Audio", "UI", true, true);
Module['FS_createPath']("/assets", "Curves", true, true);
Module['FS_createPath']("/assets", "Data", true, true);
Module['FS_createPath']("/assets/Data", "Notifications", true, true);
Module['FS_createPath']("/assets/Data", "UpdateScripts", true, true);
Module['FS_createPath']("/assets", "Emitters", true, true);
Module['FS_createPath']("/assets", "Fonts", true, true);
Module['FS_createPath']("/assets", "Levels", true, true);
Module['FS_createPath']("/assets", "Objects", true, true);
Module['FS_createPath']("/assets", "PuppetShows", true, true);
Module['FS_createPath']("/assets", "Script", true, true);
Module['FS_createPath']("/assets", "Skeletons", true, true);
Module['FS_createPath']("/assets", "Sprites", true, true);
Module['FS_createPath']("/assets", "Textures", true, true);
Module['FS_createPath']("/", "data", true, true);
Module['FS_createPath']("/data", "app", true, true);
Module['FS_createPath']("/data/app", "com.disney.WMW", true, true);
    for (var file of metadata['files']) {
      var name = file['filename']
      Module['addRunDependency'](`fp ${name}`);
    }
      async function processPackageData(arrayBuffer) {
        assert(arrayBuffer, 'Loading data file failed.');
        assert(arrayBuffer.constructor.name === ArrayBuffer.name, 'bad input to processPackageData ' + arrayBuffer.constructor.name);
        var byteArray = new Uint8Array(arrayBuffer);
        var curr;
          for (var file of metadata['files']) {
            var name = file['filename'];
            var data = byteArray.subarray(file['start'], file['end']);
        Module['FS_createDataFile'](name, null, data, true, true, true);
        Module['removeRunDependency'](`fp ${name}`);
          }
          Module['removeRunDependency']('datafile_index.data');
      }
      Module['addRunDependency']('datafile_index.data');
      if (!Module['preloadResults']) Module['preloadResults'] = {};
      Module['preloadResults'][PACKAGE_NAME] = {fromCache: false};
      if (!fetched) {
        fetched = await fetchPromise;
      }
      processPackageData(fetched);
    }
    if (Module['calledRun']) {
      runWithFS(Module);
    } else {
      if (!Module['preRun']) Module['preRun'] = [];
      Module['preRun'].push(runWithFS);
    }
    }
    loadPackage({"files": [{"filename": "/assets/Animations/Armature_5.ani", "start": 0, "end": 1291}, {"filename": "/assets/Animations/Cranky.xml", "start": 1291, "end": 2508}, {"filename": "/assets/Animations/CrankyNew.xml", "start": 2508, "end": 33119}, {"filename": "/assets/Animations/Cranky_Level.xml", "start": 33119, "end": 34629}, {"filename": "/assets/Animations/Mystery_Duck.xml", "start": 34629, "end": 37331}, {"filename": "/assets/Animations/Swampy.xml", "start": 37331, "end": 49693}, {"filename": "/assets/Animations/Swampy_Level.xml", "start": 49693, "end": 50612}, {"filename": "/assets/Animations/allie.ani", "start": 50612, "end": 514067}, {"filename": "/assets/Animations/allie.xml", "start": 514067, "end": 552897}, {"filename": "/assets/Animations/allie_level.ani", "start": 552897, "end": 572069}, {"filename": "/assets/Animations/allie_level.xml", "start": 572069, "end": 574809}, {"filename": "/assets/Animations/cranky.ani", "start": 574809, "end": 592004}, {"filename": "/assets/Animations/crankyNew.ani", "start": 592004, "end": 1186398}, {"filename": "/assets/Animations/cranky_level.ani", "start": 1186398, "end": 1256997}, {"filename": "/assets/Animations/mystery_duck.ani", "start": 1256997, "end": 1282946}, {"filename": "/assets/Animations/mystery_duck_hub.ani", "start": 1282946, "end": 1335965}, {"filename": "/assets/Animations/mystery_duck_hub.xml", "start": 1335965, "end": 1363549}, {"filename": "/assets/Animations/swampy.ani", "start": 1363549, "end": 1871095}, {"filename": "/assets/Animations/swampyNew.xml", "start": 1871095, "end": 1904924}, {"filename": "/assets/Animations/swampy_level.ani", "start": 1904924, "end": 1936615}, {"filename": "/assets/Animations/test_skel.ani", "start": 1936615, "end": 1936982}, {"filename": "/assets/Audio/Algae/JAWAGD01.wav", "start": 1936982, "end": 1990290}, {"filename": "/assets/Audio/Algae/JAWAGG01.wav", "start": 1990290, "end": 2024910}, {"filename": "/assets/Audio/Algae/JAWAGH01.wav", "start": 2024910, "end": 2047242}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1986_Scared.wav", "start": 2047242, "end": 2058822}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1987_Angry.wav", "start": 2058822, "end": 2084994}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1988_Tickled.wav", "start": 2084994, "end": 2096318}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1989_Mad_No_Water.wav", "start": 2096318, "end": 2108922}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1991_Happy_Dance.wav", "start": 2108922, "end": 2128694}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1992_Rockin Out_Alt.wav", "start": 2128694, "end": 2146418}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1993_Stayin_Alive.wav", "start": 2146418, "end": 2169262}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1994_Wipeoff_Dirt.wav", "start": 2169262, "end": 2193642}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1995_Impatient_Alt_2.wav", "start": 2193642, "end": 2203942}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1997_Curious.wav", "start": 2203942, "end": 2206306}, {"filename": "/assets/Audio/Allie/Allie_Gesture_1998_Idle.wav", "start": 2206306, "end": 2232222}, {"filename": "/assets/Audio/Allie/Allie_Poison.wav", "start": 2232222, "end": 2260186}, {"filename": "/assets/Audio/Allie/Allie_al_idle_maracas_01.wav", "start": 2260186, "end": 2282518}, {"filename": "/assets/Audio/Allie/Allie_al_idle_window_02.wav", "start": 2282518, "end": 2294866}, {"filename": "/assets/Audio/Allie/Allie_al_tap_air_guitar_02.wav", "start": 2294866, "end": 2312334}, {"filename": "/assets/Audio/Allie/Allie_al_tap_clap_02.wav", "start": 2312334, "end": 2331594}, {"filename": "/assets/Audio/Allie/Allie_al_tap_stretch_02.wav", "start": 2331594, "end": 2349830}, {"filename": "/assets/Audio/Allie/Allie_al_tap_tuneup_02.wav", "start": 2349830, "end": 2362946}, {"filename": "/assets/Audio/Balloons/BalloonPop_H.wav", "start": 2362946, "end": 2364542}, {"filename": "/assets/Audio/Balloons/BalloonPop_L.wav", "start": 2364542, "end": 2365882}, {"filename": "/assets/Audio/Balloons/BalloonPop_M.wav", "start": 2365882, "end": 2367222}, {"filename": "/assets/Audio/Balloons/BalloonRelease04.wav", "start": 2367222, "end": 2371378}, {"filename": "/assets/Audio/Balloons/BalloonRelease05.wav", "start": 2371378, "end": 2375278}, {"filename": "/assets/Audio/Balloons/BalloonRelease06.wav", "start": 2375278, "end": 2379178}, {"filename": "/assets/Audio/Balloons/BalloonWater_H.wav", "start": 2379178, "end": 2386150}, {"filename": "/assets/Audio/Balloons/BalloonWater_L.wav", "start": 2386150, "end": 2389794}, {"filename": "/assets/Audio/Balloons/BalloonWater_M.wav", "start": 2389794, "end": 2399838}, {"filename": "/assets/Audio/Balloons/Steam_H.wav", "start": 2399838, "end": 2420378}, {"filename": "/assets/Audio/Balloons/Steam_L.wav", "start": 2420378, "end": 2429910}, {"filename": "/assets/Audio/Balloons/Steam_M.wav", "start": 2429910, "end": 2439954}, {"filename": "/assets/Audio/Balloons/balloonfill03.wav", "start": 2439954, "end": 2500430}, {"filename": "/assets/Audio/Balloons/balloonfill04.wav", "start": 2500430, "end": 2565514}, {"filename": "/assets/Audio/Bombs/JAWBBS01.wav", "start": 2565514, "end": 2581702}, {"filename": "/assets/Audio/Bombs/JAWBMB01.wav", "start": 2581702, "end": 2587650}, {"filename": "/assets/Audio/Cranky/Belch01.wav", "start": 2587650, "end": 2595390}, {"filename": "/assets/Audio/Cranky/CANI01.wav", "start": 2595390, "end": 2597498}, {"filename": "/assets/Audio/Cranky/CANI02.wav", "start": 2597498, "end": 2608566}, {"filename": "/assets/Audio/Cranky/CANI03.wav", "start": 2608566, "end": 2610674}, {"filename": "/assets/Audio/Cranky/CANI04.wav", "start": 2610674, "end": 2612526}, {"filename": "/assets/Audio/Cranky/CANI05.wav", "start": 2612526, "end": 2614378}, {"filename": "/assets/Audio/Cranky/CANI06.wav", "start": 2614378, "end": 2623654}, {"filename": "/assets/Audio/Cranky/CANI07.wav", "start": 2623654, "end": 2626530}, {"filename": "/assets/Audio/Cranky/CANI08.wav", "start": 2626530, "end": 2641438}, {"filename": "/assets/Audio/Cranky/CANI09.wav", "start": 2641438, "end": 2652762}, {"filename": "/assets/Audio/Cranky/CANI10.wav", "start": 2652762, "end": 2658710}, {"filename": "/assets/Audio/Cranky/CANI11.wav", "start": 2658710, "end": 2662866}, {"filename": "/assets/Audio/Cranky/CANI12.wav", "start": 2662866, "end": 2664718}, {"filename": "/assets/Audio/Cranky/CANI13.wav", "start": 2664718, "end": 2672714}, {"filename": "/assets/Audio/Cranky/CANI14.wav", "start": 2672714, "end": 2677126}, {"filename": "/assets/Audio/Cranky/CANI15.wav", "start": 2677126, "end": 2687682}, {"filename": "/assets/Audio/Cranky/CANI16.wav", "start": 2687682, "end": 2696446}, {"filename": "/assets/Audio/Cranky/CANI17.wav", "start": 2696446, "end": 2700346}, {"filename": "/assets/Audio/Cranky/CANI18.wav", "start": 2700346, "end": 2705270}, {"filename": "/assets/Audio/Cranky/CANI19.wav", "start": 2705270, "end": 2712242}, {"filename": "/assets/Audio/Cranky/CANI20.wav", "start": 2712242, "end": 2714350}, {"filename": "/assets/Audio/Cranky/CANI21.wav", "start": 2714350, "end": 2724650}, {"filename": "/assets/Audio/Cranky/CANI22.wav", "start": 2724650, "end": 2726502}, {"filename": "/assets/Audio/Cranky/CANI23.wav", "start": 2726502, "end": 2737570}, {"filename": "/assets/Audio/Cranky/CANI24.wav", "start": 2737570, "end": 2753758}, {"filename": "/assets/Audio/Cranky/Can01.wav", "start": 2753758, "end": 2756890}, {"filename": "/assets/Audio/Cranky/Chew01.wav", "start": 2756890, "end": 2758742}, {"filename": "/assets/Audio/Cranky/Chew02.wav", "start": 2758742, "end": 2760850}, {"filename": "/assets/Audio/Cranky/Chew03.wav", "start": 2760850, "end": 2762446}, {"filename": "/assets/Audio/Cranky/Chomp01.wav", "start": 2762446, "end": 2764810}, {"filename": "/assets/Audio/Cranky/Cranky_idle_pop_bubble.wav", "start": 2764810, "end": 2767174}, {"filename": "/assets/Audio/Cranky/FallingAsleep01.wav", "start": 2767174, "end": 2773634}, {"filename": "/assets/Audio/Cranky/FallingAsleep02.wav", "start": 2773634, "end": 2777790}, {"filename": "/assets/Audio/Cranky/FoldArmsGrowl01.wav", "start": 2777790, "end": 2783226}, {"filename": "/assets/Audio/Cranky/Growl01.wav", "start": 2783226, "end": 2790198}, {"filename": "/assets/Audio/Cranky/GrowlFail01.wav", "start": 2790198, "end": 2794866}, {"filename": "/assets/Audio/Cranky/Jump01.wav", "start": 2794866, "end": 2796462}, {"filename": "/assets/Audio/Cranky/JumpBackGross01.wav", "start": 2796462, "end": 2798570}, {"filename": "/assets/Audio/Cranky/JumpBackGross02.wav", "start": 2798570, "end": 2804262}, {"filename": "/assets/Audio/Cranky/Kick01.wav", "start": 2804262, "end": 2806626}, {"filename": "/assets/Audio/Cranky/Kick02.wav", "start": 2806626, "end": 2808734}, {"filename": "/assets/Audio/Cranky/Kick03.wav", "start": 2808734, "end": 2811098}, {"filename": "/assets/Audio/Cranky/Laugh01.wav", "start": 2811098, "end": 2817558}, {"filename": "/assets/Audio/Cranky/LicksChops01.wav", "start": 2817558, "end": 2824530}, {"filename": "/assets/Audio/Cranky/SlapFace01.wav", "start": 2824530, "end": 2827662}, {"filename": "/assets/Audio/Cranky/SlapFace02.wav", "start": 2827662, "end": 2831562}, {"filename": "/assets/Audio/Cranky/StomachGrowl01.wav", "start": 2831562, "end": 2840838}, {"filename": "/assets/Audio/Cranky/Swallow01.wav", "start": 2840838, "end": 2843202}, {"filename": "/assets/Audio/Cranky/Swallow02.wav", "start": 2843202, "end": 2849406}, {"filename": "/assets/Audio/Cranky/Swat01.wav", "start": 2849406, "end": 2850746}, {"filename": "/assets/Audio/Cranky/VigChew01.wav", "start": 2850746, "end": 2853878}, {"filename": "/assets/Audio/Cranky/VigChew02.wav", "start": 2853878, "end": 2856498}, {"filename": "/assets/Audio/Cranky/VigChew03.wav", "start": 2856498, "end": 2860142}, {"filename": "/assets/Audio/Cranky/Yawn01.wav", "start": 2860142, "end": 2866602}, {"filename": "/assets/Audio/Cranky/Yell01.wav", "start": 2866602, "end": 2877926}, {"filename": "/assets/Audio/Dirt/JAWCHD01.wav", "start": 2877926, "end": 2888482}, {"filename": "/assets/Audio/Dirt/JAWDIG01.wav", "start": 2888482, "end": 2890334}, {"filename": "/assets/Audio/Dirt/JAWDIG02.wav", "start": 2890334, "end": 2892442}, {"filename": "/assets/Audio/Dirt/JAWDIG03.wav", "start": 2892442, "end": 2895062}, {"filename": "/assets/Audio/Dirt/JAWDIG04.wav", "start": 2895062, "end": 2896914}, {"filename": "/assets/Audio/Dirt/JAWDIG05.wav", "start": 2896914, "end": 2898510}, {"filename": "/assets/Audio/Dirt/JAWDIG06.wav", "start": 2898510, "end": 2900106}, {"filename": "/assets/Audio/Dirt/JAWDIG07.wav", "start": 2900106, "end": 2902470}, {"filename": "/assets/Audio/Dirt/JAWDTH01.wav", "start": 2902470, "end": 2929666}, {"filename": "/assets/Audio/Dirt/JAWOHD01.wav", "start": 2929666, "end": 2931774}, {"filename": "/assets/Audio/Dirt/JAWWHD01.wav", "start": 2931774, "end": 2942330}, {"filename": "/assets/Audio/Duckies/AllieDuckSteam1.wav", "start": 2942330, "end": 2946998}, {"filename": "/assets/Audio/Duckies/AllieDuck_C.wav", "start": 2946998, "end": 2949106}, {"filename": "/assets/Audio/Duckies/AllieDuck_D.wav", "start": 2949106, "end": 2951214}, {"filename": "/assets/Audio/Duckies/AllieDuck_E.wav", "start": 2951214, "end": 2953066}, {"filename": "/assets/Audio/Duckies/AllieDuck_F.wav", "start": 2953066, "end": 2954918}, {"filename": "/assets/Audio/Duckies/AllieDuck_G.wav", "start": 2954918, "end": 2956514}, {"filename": "/assets/Audio/Duckies/BabyDuckIntroP1.wav", "start": 2956514, "end": 2957598}, {"filename": "/assets/Audio/Duckies/BabyDuckIntroP2.wav", "start": 2957598, "end": 2961242}, {"filename": "/assets/Audio/Duckies/DANI001.wav", "start": 2961242, "end": 2963606}, {"filename": "/assets/Audio/Duckies/DANI002.wav", "start": 2963606, "end": 2990034}, {"filename": "/assets/Audio/Duckies/DANI003.wav", "start": 2990034, "end": 3020302}, {"filename": "/assets/Audio/Duckies/DANI004.wav", "start": 3020302, "end": 3024202}, {"filename": "/assets/Audio/Duckies/DANI005.wav", "start": 3024202, "end": 3030406}, {"filename": "/assets/Audio/Duckies/DANI006.wav", "start": 3030406, "end": 3035586}, {"filename": "/assets/Audio/Duckies/DANI007.wav", "start": 3035586, "end": 3041022}, {"filename": "/assets/Audio/Duckies/DANI008.wav", "start": 3041022, "end": 3044154}, {"filename": "/assets/Audio/Duckies/DANI009.wav", "start": 3044154, "end": 3049590}, {"filename": "/assets/Audio/Duckies/DANI010.wav", "start": 3049590, "end": 3058866}, {"filename": "/assets/Audio/Duckies/DANI011.wav", "start": 3058866, "end": 3061486}, {"filename": "/assets/Audio/Duckies/DANI012.wav", "start": 3061486, "end": 3064362}, {"filename": "/assets/Audio/Duckies/DANI013.wav", "start": 3064362, "end": 3074150}, {"filename": "/assets/Audio/Duckies/DANI014.wav", "start": 3074150, "end": 3076258}, {"filename": "/assets/Audio/Duckies/DANI015.wav", "start": 3076258, "end": 3077598}, {"filename": "/assets/Audio/Duckies/DANI016.wav", "start": 3077598, "end": 3078170}, {"filename": "/assets/Audio/Duckies/DANI017.wav", "start": 3078170, "end": 3083350}, {"filename": "/assets/Audio/Duckies/DANI018.wav", "start": 3083350, "end": 3086994}, {"filename": "/assets/Audio/Duckies/DANI019.wav", "start": 3086994, "end": 3103694}, {"filename": "/assets/Audio/Duckies/DeadDuck_FW_1_BG.wav", "start": 3103694, "end": 3117322}, {"filename": "/assets/Audio/Duckies/DeadDuck_FW_2_BG.wav", "start": 3117322, "end": 3132486}, {"filename": "/assets/Audio/Duckies/DeadDuck_FW_3_BG.wav", "start": 3132486, "end": 3145858}, {"filename": "/assets/Audio/Duckies/Duck_C.wav", "start": 3145858, "end": 3148734}, {"filename": "/assets/Audio/Duckies/Duck_D.wav", "start": 3148734, "end": 3151610}, {"filename": "/assets/Audio/Duckies/Duck_E.wav", "start": 3151610, "end": 3153974}, {"filename": "/assets/Audio/Duckies/Duck_F.wav", "start": 3153974, "end": 3156594}, {"filename": "/assets/Audio/Duckies/Duck_G.wav", "start": 3156594, "end": 3159214}, {"filename": "/assets/Audio/Duckies/JAWADKD01.wav", "start": 3159214, "end": 3167466}, {"filename": "/assets/Audio/Duckies/JAWADKD02.wav", "start": 3167466, "end": 3174182}, {"filename": "/assets/Audio/Duckies/JAWADKD03.wav", "start": 3174182, "end": 3184226}, {"filename": "/assets/Audio/Duckies/JAWADKD04.wav", "start": 3184226, "end": 3189150}, {"filename": "/assets/Audio/Duckies/JAWADKD05.wav", "start": 3189150, "end": 3195866}, {"filename": "/assets/Audio/Duckies/JAWADKD06.wav", "start": 3195866, "end": 3204118}, {"filename": "/assets/Audio/Duckies/JAWADKD07.wav", "start": 3204118, "end": 3214930}, {"filename": "/assets/Audio/Duckies/JAWADKY01.wav", "start": 3214930, "end": 3219342}, {"filename": "/assets/Audio/Duckies/JAWADKY02.wav", "start": 3219342, "end": 3222986}, {"filename": "/assets/Audio/Duckies/JAWADKY03.wav", "start": 3222986, "end": 3229702}, {"filename": "/assets/Audio/Duckies/JAWADKY04.wav", "start": 3229702, "end": 3234370}, {"filename": "/assets/Audio/Duckies/JAWADKY05.wav", "start": 3234370, "end": 3236478}, {"filename": "/assets/Audio/Duckies/JAWDKD01.wav", "start": 3236478, "end": 3244730}, {"filename": "/assets/Audio/Duckies/JAWDKD02.wav", "start": 3244730, "end": 3251446}, {"filename": "/assets/Audio/Duckies/JAWDKD03.wav", "start": 3251446, "end": 3261490}, {"filename": "/assets/Audio/Duckies/JAWDKD04.wav", "start": 3261490, "end": 3266414}, {"filename": "/assets/Audio/Duckies/JAWDKD05.wav", "start": 3266414, "end": 3273130}, {"filename": "/assets/Audio/Duckies/JAWDKD06.wav", "start": 3273130, "end": 3281382}, {"filename": "/assets/Audio/Duckies/JAWDKD07.wav", "start": 3281382, "end": 3292194}, {"filename": "/assets/Audio/Duckies/JAWDKY01.wav", "start": 3292194, "end": 3296606}, {"filename": "/assets/Audio/Duckies/JAWDKY02.wav", "start": 3296606, "end": 3300250}, {"filename": "/assets/Audio/Duckies/JAWDKY03.wav", "start": 3300250, "end": 3306966}, {"filename": "/assets/Audio/Duckies/JAWDKY04.wav", "start": 3306966, "end": 3311634}, {"filename": "/assets/Audio/Duckies/JAWDKY05.wav", "start": 3311634, "end": 3313742}, {"filename": "/assets/Audio/Duckies/JAWSPG01.wav", "start": 3313742, "end": 3314826}, {"filename": "/assets/Audio/Duckies/LockSmith.wav", "start": 3314826, "end": 3328198}, {"filename": "/assets/Audio/Duckies/MegaDrink1.wav", "start": 3328198, "end": 3332098}, {"filename": "/assets/Audio/Duckies/MegaDuckIntroP1.wav", "start": 3332098, "end": 3351102}, {"filename": "/assets/Audio/Duckies/MegaDuckIntroP2.wav", "start": 3351102, "end": 3378554}, {"filename": "/assets/Audio/Duckies/TeleportDuckIntroP1.wav", "start": 3378554, "end": 3419318}, {"filename": "/assets/Audio/Duckies/TeleportDuckIntroP2.wav", "start": 3419318, "end": 3441394}, {"filename": "/assets/Audio/Duckies/WMWBDKY01.wav", "start": 3441394, "end": 3443502}, {"filename": "/assets/Audio/Duckies/WMWBDKY02.wav", "start": 3443502, "end": 3445866}, {"filename": "/assets/Audio/Duckies/WMWBDKY03.wav", "start": 3445866, "end": 3447974}, {"filename": "/assets/Audio/Duckies/WMWBDKY04.wav", "start": 3447974, "end": 3450338}, {"filename": "/assets/Audio/Duckies/WMWTDB01.wav", "start": 3450338, "end": 3472926}, {"filename": "/assets/Audio/Duckies/WMWTDD01.wav", "start": 3472926, "end": 3481178}, {"filename": "/assets/Audio/Duckies/WMWTDPF01.wav", "start": 3481178, "end": 3489430}, {"filename": "/assets/Audio/Duckies/WMWTDTP01.wav", "start": 3489430, "end": 3500754}, {"filename": "/assets/Audio/Duckies/WMWTDTP02.wav", "start": 3500754, "end": 3512078}, {"filename": "/assets/Audio/Duckies/WMWTDTP03.wav", "start": 3512078, "end": 3523402}, {"filename": "/assets/Audio/Duckies/WMWTDTP04.wav", "start": 3523402, "end": 3534726}, {"filename": "/assets/Audio/Duckies/WMWTDTW01.wav", "start": 3534726, "end": 3543490}, {"filename": "/assets/Audio/Duckies/WRONG_NOTE.wav", "start": 3543490, "end": 3556606}, {"filename": "/assets/Audio/GameWin/Allie_LoseFare.wav", "start": 3556606, "end": 3584570}, {"filename": "/assets/Audio/GameWin/Allie_Winfare_02.wav", "start": 3584570, "end": 3607926}, {"filename": "/assets/Audio/GameWin/JAWPOS01.wav", "start": 3607926, "end": 3645618}, {"filename": "/assets/Audio/GameWin/JAWPOS02.wav", "start": 3645618, "end": 3690222}, {"filename": "/assets/Audio/GameWin/JAWPOS03.wav", "start": 3690222, "end": 3735082}, {"filename": "/assets/Audio/Liquids/Allie_Scale_Note_1.wav", "start": 3735082, "end": 3745638}, {"filename": "/assets/Audio/Liquids/Allie_Scale_Note_2.wav", "start": 3745638, "end": 3752866}, {"filename": "/assets/Audio/Liquids/Allie_Scale_Note_3.wav", "start": 3752866, "end": 3761374}, {"filename": "/assets/Audio/Liquids/Allie_Scale_Note_4.wav", "start": 3761374, "end": 3770138}, {"filename": "/assets/Audio/Liquids/Allie_Scale_Note_5.wav", "start": 3770138, "end": 3778902}, {"filename": "/assets/Audio/Liquids/Allie_Scale_Note_6.wav", "start": 3778902, "end": 3785874}, {"filename": "/assets/Audio/Liquids/Allie_Scale_Note_7.wav", "start": 3785874, "end": 3792590}, {"filename": "/assets/Audio/Liquids/Allie_Scale_Note_8.wav", "start": 3792590, "end": 3802122}, {"filename": "/assets/Audio/Liquids/JAWCTM01.wav", "start": 3802122, "end": 3815238}, {"filename": "/assets/Audio/Liquids/JAWMUD01.wav", "start": 3815238, "end": 3825026}, {"filename": "/assets/Audio/Liquids/JAWOOZ01.wav", "start": 3825026, "end": 3834814}, {"filename": "/assets/Audio/Liquids/JAWTBF01.wav", "start": 3834814, "end": 3916026}, {"filename": "/assets/Audio/Liquids/JAWWDP01.wav", "start": 3916026, "end": 3917878}, {"filename": "/assets/Audio/Liquids/JAWWVC01.wav", "start": 3917878, "end": 3964530}, {"filename": "/assets/Audio/Liquids/JAWWVO01.wav", "start": 3964530, "end": 3980718}, {"filename": "/assets/Audio/Liquids/MudDryoutBig.wav", "start": 3980718, "end": 3987946}, {"filename": "/assets/Audio/Liquids/MudDryoutSmall.wav", "start": 3987946, "end": 4030050}, {"filename": "/assets/Audio/Liquids/MudMix.wav", "start": 4030050, "end": 4073886}, {"filename": "/assets/Audio/Liquids/Ooze02.wav", "start": 4073886, "end": 4115162}, {"filename": "/assets/Audio/Liquids/PortalSteam1.wav", "start": 4115162, "end": 4158486}, {"filename": "/assets/Audio/Liquids/Water03.wav", "start": 4158486, "end": 4174418}, {"filename": "/assets/Audio/Liquids/WaterVSCoal04.wav", "start": 4174418, "end": 4199310}, {"filename": "/assets/Audio/Misc/CRANKY_LRS.mp3", "start": 4199310, "end": 4221846}, {"filename": "/assets/Audio/Misc/ChestOpen01.wav", "start": 4221846, "end": 4242130}, {"filename": "/assets/Audio/Misc/JAWSHR02.wav", "start": 4242130, "end": 4328718}, {"filename": "/assets/Audio/Misc/JAWSHR03.wav", "start": 4328718, "end": 4415306}, {"filename": "/assets/Audio/Misc/JAWSHR04.wav", "start": 4415306, "end": 4530822}, {"filename": "/assets/Audio/Misc/MysteryDuck_LRS.mp3", "start": 4530822, "end": 4589443}, {"filename": "/assets/Audio/Misc/TV_Static.wav", "start": 4589443, "end": 4840467}, {"filename": "/assets/Audio/Misc/WallClose01.wav", "start": 4840467, "end": 4851791}, {"filename": "/assets/Audio/Misc/WallClose02.wav", "start": 4851791, "end": 4858507}, {"filename": "/assets/Audio/Misc/WallImpact01.wav", "start": 4858507, "end": 4871623}, {"filename": "/assets/Audio/Music/Allie_LevelPack_1.mp3", "start": 4871623, "end": 5193684}, {"filename": "/assets/Audio/Music/Allie_LevelPack_2.mp3", "start": 5193684, "end": 5444431}, {"filename": "/assets/Audio/Music/Allie_Song_BareNeccessities_03.mp3", "start": 5444431, "end": 5536332}, {"filename": "/assets/Audio/Music/Allie_Song_Beethoven_03.mp3", "start": 5536332, "end": 5619926}, {"filename": "/assets/Audio/Music/Allie_Song_Chopsticks_03.mp3", "start": 5619926, "end": 5695214}, {"filename": "/assets/Audio/Music/Allie_Song_Frere_Jacque_03.mp3", "start": 5695214, "end": 5765016}, {"filename": "/assets/Audio/Music/Allie_Song_LondonBridge_03.mp3", "start": 5765016, "end": 5813261}, {"filename": "/assets/Audio/Music/Allie_Song_PiratesLife_03.mp3", "start": 5813261, "end": 5896615}, {"filename": "/assets/Audio/Music/Allie_Song_SmallWorld.mp3", "start": 5896615, "end": 5961004}, {"filename": "/assets/Audio/Music/Allie_Song_The_Entertainer_03.mp3", "start": 5961004, "end": 6031903}, {"filename": "/assets/Audio/Music/Allie_Song_Weasel_03.mp3", "start": 6031903, "end": 6134933}, {"filename": "/assets/Audio/Music/Allie_Song_WheresMyWater_03.mp3", "start": 6134933, "end": 6239687}, {"filename": "/assets/Audio/Music/Cranky_Music_1.mp3", "start": 6239687, "end": 6564496}, {"filename": "/assets/Audio/Music/Cranky_Music_2.mp3", "start": 6564496, "end": 6889305}, {"filename": "/assets/Audio/Music/Cranky_Music_3.mp3", "start": 6889305, "end": 7168008}, {"filename": "/assets/Audio/Music/Cranky_Music_4.mp3", "start": 7168008, "end": 7459271}, {"filename": "/assets/Audio/Music/Cranky_Theme_Song.mp3", "start": 7459271, "end": 7798839}, {"filename": "/assets/Audio/Music/Frankenweenie_LevelPack_1d.mp3", "start": 7798839, "end": 8470418}, {"filename": "/assets/Audio/Music/Frankenweenie_Theme.mp3", "start": 8470418, "end": 9011385}, {"filename": "/assets/Audio/Music/Hub_LOTW_5.mp3", "start": 9011385, "end": 9375007}, {"filename": "/assets/Audio/Music/Hub_UpSale.mp3", "start": 9375007, "end": 9707909}, {"filename": "/assets/Audio/Music/JAW_Bonus_Round_Music_60sec.mp3", "start": 9707909, "end": 10008184}, {"filename": "/assets/Audio/Music/JAW_Bonus_Round_SpeedUp_10sec.mp3", "start": 10008184, "end": 10066434}, {"filename": "/assets/Audio/Music/JAW_LevelPack_Music_1.mp3", "start": 10066434, "end": 10379770}, {"filename": "/assets/Audio/Music/JAW_LevelPack_Music_2.mp3", "start": 10379770, "end": 10745220}, {"filename": "/assets/Audio/Music/JAW_LevelPack_Music_3.mp3", "start": 10745220, "end": 11110801}, {"filename": "/assets/Audio/Music/JAW_LevelPack_Music_4.mp3", "start": 11110801, "end": 11424137}, {"filename": "/assets/Audio/Music/JAW_LevelPack_Music_5.mp3", "start": 11424137, "end": 11790929}, {"filename": "/assets/Audio/Music/JAW_LevelPack_Music_6.mp3", "start": 11790929, "end": 12105521}, {"filename": "/assets/Audio/Music/JAW_SubMenu_Music.mp3", "start": 12105521, "end": 12354726}, {"filename": "/assets/Audio/Music/JAW_Theme_Song.mp3", "start": 12354726, "end": 12624939}, {"filename": "/assets/Audio/Music/MD_BabyDuck.mp3", "start": 12624939, "end": 12894389}, {"filename": "/assets/Audio/Music/MD_MegaDuck.mp3", "start": 12894389, "end": 13156525}, {"filename": "/assets/Audio/Music/MD_MysteryDuck.mp3", "start": 13156525, "end": 13440473}, {"filename": "/assets/Audio/Music/MysteryDuck_LRS.mp3", "start": 13440473, "end": 13499486}, {"filename": "/assets/Audio/Music/WMW_Allies_Menu.mp3", "start": 13499486, "end": 13894768}, {"filename": "/assets/Audio/Music/WMW_Allies_Theme.mp3", "start": 13894768, "end": 14264476}, {"filename": "/assets/Audio/Music/WMW_Birthday_Level.mp3", "start": 14264476, "end": 14442500}, {"filename": "/assets/Audio/Music/sewer_ambiance.mp3", "start": 14442500, "end": 17542712}, {"filename": "/assets/Audio/Mystery/Mani01.wav", "start": 17542712, "end": 17561972}, {"filename": "/assets/Audio/Mystery/Mani02.wav", "start": 17561972, "end": 17564080}, {"filename": "/assets/Audio/Mystery/Mani03.wav", "start": 17564080, "end": 17583852}, {"filename": "/assets/Audio/Mystery/Mani04.wav", "start": 17583852, "end": 17612840}, {"filename": "/assets/Audio/Mystery/Mani05.wav", "start": 17612840, "end": 17622116}, {"filename": "/assets/Audio/Mystery/Mani06.wav", "start": 17622116, "end": 17642912}, {"filename": "/assets/Audio/Mystery/Mani07.wav", "start": 17642912, "end": 17660892}, {"filename": "/assets/Audio/Mystery/Mani08.wav", "start": 17660892, "end": 17666328}, {"filename": "/assets/Audio/Mystery/Mani09.wav", "start": 17666328, "end": 17681236}, {"filename": "/assets/Audio/Mystery/Mani10.wav", "start": 17681236, "end": 17708176}, {"filename": "/assets/Audio/Mystery/Mani11.wav", "start": 17708176, "end": 17725644}, {"filename": "/assets/Audio/Mystery/mystery_jingle_part1.wav", "start": 17725644, "end": 18332986}, {"filename": "/assets/Audio/Mystery/mystery_jingle_part2.wav", "start": 18332986, "end": 18636352}, {"filename": "/assets/Audio/Mystery/mystery_jingle_part3.wav", "start": 18636352, "end": 22458134}, {"filename": "/assets/Audio/Objects/DirtyWall.wav", "start": 22458134, "end": 22465618}, {"filename": "/assets/Audio/Objects/Fan02b.wav", "start": 22465618, "end": 22485134}, {"filename": "/assets/Audio/Objects/JAWGHT01.wav", "start": 22485134, "end": 22488778}, {"filename": "/assets/Audio/Objects/JAWGMV01.wav", "start": 22488778, "end": 22516742}, {"filename": "/assets/Audio/Objects/JAWSHC01.wav", "start": 22516742, "end": 22523202}, {"filename": "/assets/Audio/Objects/PlugRattle.wav", "start": 22523202, "end": 22537342}, {"filename": "/assets/Audio/Objects/Vac01b.wav", "start": 22537342, "end": 22556894}, {"filename": "/assets/Audio/Objects/WatersuckUp.wav", "start": 22556894, "end": 22581274}, {"filename": "/assets/Audio/Objects/YSwitchL.wav", "start": 22581274, "end": 22583126}, {"filename": "/assets/Audio/Objects/YSwitchL_old.wav", "start": 22583126, "end": 22584978}, {"filename": "/assets/Audio/Objects/YSwitchR.wav", "start": 22584978, "end": 22586574}, {"filename": "/assets/Audio/Objects/YSwitchR_old.wav", "start": 22586574, "end": 22588170}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_10.mp3", "start": 22588170, "end": 22671106}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_1_B.mp3", "start": 22671106, "end": 22788372}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_2.mp3", "start": 22788372, "end": 22868675}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_3.mp3", "start": 22868675, "end": 22951460}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_4.mp3", "start": 22951460, "end": 23030326}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_4_End.mp3", "start": 23030326, "end": 23108670}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_5.mp3", "start": 23108670, "end": 23196026}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_6.mp3", "start": 23196026, "end": 23280117}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_7.mp3", "start": 23280117, "end": 23403909}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_8.mp3", "start": 23403909, "end": 23528777}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_9.mp3", "start": 23528777, "end": 23645411}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_A1.mp3", "start": 23645411, "end": 23719283}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_A2.mp3", "start": 23719283, "end": 23792291}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_A3.mp3", "start": 23792291, "end": 23921882}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_A4.mp3", "start": 23921882, "end": 24031724}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_A4_End.mp3", "start": 24031724, "end": 24110062}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_C1.mp3", "start": 24110062, "end": 24197130}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_C2.mp3", "start": 24197130, "end": 24272318}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_C2_End.mp3", "start": 24272318, "end": 24322486}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_C3.mp3", "start": 24322486, "end": 24440818}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_C4.mp3", "start": 24440818, "end": 24519052}, {"filename": "/assets/Audio/PuppetShows/Comic_Panel_M1.mp3", "start": 24519052, "end": 24639213}, {"filename": "/assets/Audio/PuppetShows/FW_ComicPanel01.mp3", "start": 24639213, "end": 24831811}, {"filename": "/assets/Audio/Spouts/JAWCSL01.wav", "start": 24831811, "end": 24849791}, {"filename": "/assets/Audio/Spouts/JAWMSL01.wav", "start": 24849791, "end": 24914875}, {"filename": "/assets/Audio/Spouts/JAWOSL01.wav", "start": 24914875, "end": 24955127}, {"filename": "/assets/Audio/Spouts/JAWSTC01.wav", "start": 24955127, "end": 24959283}, {"filename": "/assets/Audio/Spouts/JAWSTM01.wav", "start": 24959283, "end": 24962159}, {"filename": "/assets/Audio/Spouts/JAWSTO01.wav", "start": 24962159, "end": 24969131}, {"filename": "/assets/Audio/Spouts/JAWSTW01.wav", "start": 24969131, "end": 24974055}, {"filename": "/assets/Audio/Spouts/JAWVLC01.wav", "start": 24974055, "end": 24978211}, {"filename": "/assets/Audio/Spouts/JAWVLO01.wav", "start": 24978211, "end": 24984415}, {"filename": "/assets/Audio/Spouts/JAWWSL01.wav", "start": 24984415, "end": 24991643}, {"filename": "/assets/Audio/Spouts/SteamHit01.wav", "start": 24991643, "end": 25005015}, {"filename": "/assets/Audio/Spouts/SteamLoop03.wav", "start": 25005015, "end": 25022739}, {"filename": "/assets/Audio/Swampy/Master/BigYawn01.wav", "start": 25022739, "end": 25042255}, {"filename": "/assets/Audio/Swampy/Master/BitePipe01.wav", "start": 25042255, "end": 25053579}, {"filename": "/assets/Audio/Swampy/Master/Bomb01.wav", "start": 25053579, "end": 25061319}, {"filename": "/assets/Audio/Swampy/Master/Brush01.wav", "start": 25061319, "end": 25081859}, {"filename": "/assets/Audio/Swampy/Master/Chuckle01.wav", "start": 25081859, "end": 25093951}, {"filename": "/assets/Audio/Swampy/Master/ContaminatedJump01.wav", "start": 25093951, "end": 25105275}, {"filename": "/assets/Audio/Swampy/Master/ContaminatedLand01.wav", "start": 25105275, "end": 25117367}, {"filename": "/assets/Audio/Swampy/Master/CryA01.wav", "start": 25117367, "end": 25161203}, {"filename": "/assets/Audio/Swampy/Master/CryB01.wav", "start": 25161203, "end": 25188911}, {"filename": "/assets/Audio/Swampy/Master/Curtain01.wav", "start": 25188911, "end": 25195883}, {"filename": "/assets/Audio/Swampy/Master/Curtain02.wav", "start": 25195883, "end": 25197735}, {"filename": "/assets/Audio/Swampy/Master/Curtain03.wav", "start": 25197735, "end": 25204451}, {"filename": "/assets/Audio/Swampy/Master/Dance01.wav", "start": 25204451, "end": 25218591}, {"filename": "/assets/Audio/Swampy/Master/Dance02.wav", "start": 25218591, "end": 25245019}, {"filename": "/assets/Audio/Swampy/Master/Dizzy01.wav", "start": 25245019, "end": 25271703}, {"filename": "/assets/Audio/Swampy/Master/Embarassed01.wav", "start": 25271703, "end": 25280979}, {"filename": "/assets/Audio/Swampy/Master/Growl01.wav", "start": 25280979, "end": 25313551}, {"filename": "/assets/Audio/Swampy/Master/Growl02.wav", "start": 25313551, "end": 25325387}, {"filename": "/assets/Audio/Swampy/Master/HeadTurn01.wav", "start": 25325387, "end": 25329799}, {"filename": "/assets/Audio/Swampy/Master/HitPipe01.wav", "start": 25329799, "end": 25333187}, {"filename": "/assets/Audio/Swampy/Master/HitPipe02.wav", "start": 25333187, "end": 25343743}, {"filename": "/assets/Audio/Swampy/Master/HitPipe03.wav", "start": 25343743, "end": 25349947}, {"filename": "/assets/Audio/Swampy/Master/Juggle01.wav", "start": 25349947, "end": 25369207}, {"filename": "/assets/Audio/Swampy/Master/Ooze01.wav", "start": 25369207, "end": 25384115}, {"filename": "/assets/Audio/Swampy/Master/Sad01.wav", "start": 25384115, "end": 25402607}, {"filename": "/assets/Audio/Swampy/Master/Sani01.wav", "start": 25402607, "end": 25405995}, {"filename": "/assets/Audio/Swampy/Master/Sani02.wav", "start": 25405995, "end": 25413991}, {"filename": "/assets/Audio/Swampy/Master/Sani03.wav", "start": 25413991, "end": 25425827}, {"filename": "/assets/Audio/Swampy/Master/Sani04.wav", "start": 25425827, "end": 25439199}, {"filename": "/assets/Audio/Swampy/Master/Sani05.wav", "start": 25439199, "end": 25440795}, {"filename": "/assets/Audio/Swampy/Master/Sani06.wav", "start": 25440795, "end": 25442391}, {"filename": "/assets/Audio/Swampy/Master/Sani07.wav", "start": 25442391, "end": 25446803}, {"filename": "/assets/Audio/Swampy/Master/Sani08.wav", "start": 25446803, "end": 25450703}, {"filename": "/assets/Audio/Swampy/Master/Sani09.wav", "start": 25450703, "end": 25454347}, {"filename": "/assets/Audio/Swampy/Master/Sani10.wav", "start": 25454347, "end": 25465671}, {"filename": "/assets/Audio/Swampy/Master/Sani11.wav", "start": 25465671, "end": 25472131}, {"filename": "/assets/Audio/Swampy/Master/Sani12.wav", "start": 25472131, "end": 25475775}, {"filename": "/assets/Audio/Swampy/Master/Sani13.wav", "start": 25475775, "end": 25492475}, {"filename": "/assets/Audio/Swampy/Master/Sani14.wav", "start": 25492475, "end": 25511991}, {"filename": "/assets/Audio/Swampy/Master/Sani15.wav", "start": 25511991, "end": 25532787}, {"filename": "/assets/Audio/Swampy/Master/Sani16.wav", "start": 25532787, "end": 25537455}, {"filename": "/assets/Audio/Swampy/Master/Sani17.wav", "start": 25537455, "end": 25545963}, {"filename": "/assets/Audio/Swampy/Master/Sani18.wav", "start": 25545963, "end": 25565735}, {"filename": "/assets/Audio/Swampy/Master/Sani19.wav", "start": 25565735, "end": 25568099}, {"filename": "/assets/Audio/Swampy/Master/Scared01.wav", "start": 25568099, "end": 25578399}, {"filename": "/assets/Audio/Swampy/Master/Showering01.wav", "start": 25578399, "end": 25600731}, {"filename": "/assets/Audio/Swampy/Master/SimpleJump01.wav", "start": 25600731, "end": 25622295}, {"filename": "/assets/Audio/Swampy/Master/Sleep01.wav", "start": 25622295, "end": 25663059}, {"filename": "/assets/Audio/Swampy/Master/Splash01.wav", "start": 25663059, "end": 25681807}, {"filename": "/assets/Audio/Swampy/Master/Tap01.wav", "start": 25681807, "end": 25690827}, {"filename": "/assets/Audio/Swampy/Master/Tickle01.wav", "start": 25690827, "end": 25710855}, {"filename": "/assets/Audio/Swampy/Master/TurnNob01.wav", "start": 25710855, "end": 25720131}, {"filename": "/assets/Audio/Swampy/Master/TurnNob02.wav", "start": 25720131, "end": 25726591}, {"filename": "/assets/Audio/Swampy/Master/legSlap01.wav", "start": 25726591, "end": 25727931}, {"filename": "/assets/Audio/Switches/JAWFCL01.wav", "start": 25727931, "end": 25732855}, {"filename": "/assets/Audio/Switches/JAWFCS01.wav", "start": 25732855, "end": 25735219}, {"filename": "/assets/Audio/Switches/JAWGSN01.wav", "start": 25735219, "end": 25742703}, {"filename": "/assets/Audio/Theming/CandyBox.wav", "start": 25742703, "end": 25745323}, {"filename": "/assets/Audio/Theming/Horn01.wav", "start": 25745323, "end": 25766887}, {"filename": "/assets/Audio/Theming/OpenLetter.wav", "start": 25766887, "end": 25770531}, {"filename": "/assets/Audio/Theming/OpenPearl.wav", "start": 25770531, "end": 25773151}, {"filename": "/assets/Audio/Theming/SnowGlobe_Sparkle.mp3", "start": 25773151, "end": 25800707}, {"filename": "/assets/Audio/Theming/WMW_Holiday_Theme.mp3", "start": 25800707, "end": 26034959}, {"filename": "/assets/Audio/Theming/doghousse03.wav", "start": 26034959, "end": 26124191}, {"filename": "/assets/Audio/Theming/doghousse05.wav", "start": 26124191, "end": 26213423}, {"filename": "/assets/Audio/UI/Age_Gate_Click_Mono.wav", "start": 26213423, "end": 26246835}, {"filename": "/assets/Audio/UI/JAWUID01.wav", "start": 26246835, "end": 26247407}, {"filename": "/assets/Audio/UI/JAWUIU01.wav", "start": 26247407, "end": 26247723}, {"filename": "/assets/Audio/sounds.xml", "start": 26247723, "end": 26302991}, {"filename": "/assets/Curves/CrankyCurves.bin", "start": 26302991, "end": 26362447}, {"filename": "/assets/Curves/CrankyInGameCurves.bin", "start": 26362447, "end": 26684571}, {"filename": "/assets/Curves/CrankyLevelCurves.bin", "start": 26684571, "end": 26715575}, {"filename": "/assets/Curves/GameCurves.bin", "start": 26715575, "end": 26717451}, {"filename": "/assets/Curves/SwampyCurves.bin", "start": 26717451, "end": 27040414}, {"filename": "/assets/Curves/allieCurves.bin", "start": 27040414, "end": 27225470}, {"filename": "/assets/Curves/allie_levelCurves.bin", "start": 27225470, "end": 27235302}, {"filename": "/assets/Curves/brick_bounce.xml", "start": 27235302, "end": 27235615}, {"filename": "/assets/Curves/ease_in_out.xml", "start": 27235615, "end": 27235963}, {"filename": "/assets/Curves/ease_out.xml", "start": 27235963, "end": 27236224}, {"filename": "/assets/Curves/jellycar.bin", "start": 27236224, "end": 27239620}, {"filename": "/assets/Curves/mystery_duck_curves.bin", "start": 27239620, "end": 27257084}, {"filename": "/assets/Curves/mystery_duck_hub.bin", "start": 27257084, "end": 27293940}, {"filename": "/assets/Curves/one_to_one_bounce_fade.xml", "start": 27293940, "end": 27294422}, {"filename": "/assets/Curves/swampy.bin", "start": 27294422, "end": 27606738}, {"filename": "/assets/Curves/zero_to_one_with_bounce.xml", "start": 27606738, "end": 27607107}, {"filename": "/assets/Curves/zero_to_one_with_bounce_cam.xml", "start": 27607107, "end": 27607407}, {"filename": "/assets/Data/Notifications/HD_Assets_notification.xml", "start": 27607407, "end": 27608743}, {"filename": "/assets/Data/Notifications/IAP_Allie_Popup_Notification.xml", "start": 27608743, "end": 27609688}, {"filename": "/assets/Data/Notifications/IAP_Cranky_Popup_Notification.xml", "start": 27609688, "end": 27610633}, {"filename": "/assets/Data/Notifications/IAP_Mystery_Popup_Notification.xml", "start": 27610633, "end": 27611558}, {"filename": "/assets/Data/Notifications/Standard_Notification.xml", "start": 27611558, "end": 27611847}, {"filename": "/assets/Data/SN_AchievementTest.xml", "start": 27611847, "end": 27613792}, {"filename": "/assets/Data/SN_Achievements-Lite.xml", "start": 27613792, "end": 27614096}, {"filename": "/assets/Data/SN_Achievements.xml", "start": 27614096, "end": 27619064}, {"filename": "/assets/Data/SN_AgeGate.xml", "start": 27619064, "end": 27625003}, {"filename": "/assets/Data/SN_AnimationTest.xml", "start": 27625003, "end": 27628100}, {"filename": "/assets/Data/SN_Challenges.xml", "start": 27628100, "end": 27634350}, {"filename": "/assets/Data/SN_Collectibles-Lite-TwoRows.xml", "start": 27634350, "end": 27640669}, {"filename": "/assets/Data/SN_Collectibles-Lite.xml", "start": 27640669, "end": 27646354}, {"filename": "/assets/Data/SN_Collectibles-Tab.xml", "start": 27646354, "end": 27646922}, {"filename": "/assets/Data/SN_Collectibles.xml", "start": 27646922, "end": 27665291}, {"filename": "/assets/Data/SN_Credits.xml", "start": 27665291, "end": 27668614}, {"filename": "/assets/Data/SN_Dialogue.xml", "start": 27668614, "end": 27672153}, {"filename": "/assets/Data/SN_Dialogue_Allie.xml", "start": 27672153, "end": 27673179}, {"filename": "/assets/Data/SN_Dialogue_Cranky.xml", "start": 27673179, "end": 27674207}, {"filename": "/assets/Data/SN_Dialogue_Mystery.xml", "start": 27674207, "end": 27676035}, {"filename": "/assets/Data/SN_Editor-Tab.xml", "start": 27676035, "end": 27678385}, {"filename": "/assets/Data/SN_Editor.xml", "start": 27678385, "end": 27683237}, {"filename": "/assets/Data/SN_EditorObjectEditor.xml", "start": 27683237, "end": 27685544}, {"filename": "/assets/Data/SN_EditorObjectSelect.xml", "start": 27685544, "end": 27686056}, {"filename": "/assets/Data/SN_FoodPyramid-Tab.xml", "start": 27686056, "end": 27686265}, {"filename": "/assets/Data/SN_FoodPyramid.xml", "start": 27686265, "end": 27692857}, {"filename": "/assets/Data/SN_FullScreenAlert.xml", "start": 27692857, "end": 27693846}, {"filename": "/assets/Data/SN_Game-Tab.xml", "start": 27693846, "end": 27694157}, {"filename": "/assets/Data/SN_Game.xml", "start": 27694157, "end": 27701153}, {"filename": "/assets/Data/SN_GameTransition.xml", "start": 27701153, "end": 27701547}, {"filename": "/assets/Data/SN_Game_Allie.xml", "start": 27701547, "end": 27701940}, {"filename": "/assets/Data/SN_Game_Cranky.xml", "start": 27701940, "end": 27702335}, {"filename": "/assets/Data/SN_Game_Frankenweenie.xml", "start": 27702335, "end": 27703815}, {"filename": "/assets/Data/SN_Game_Mystery.xml", "start": 27703815, "end": 27704167}, {"filename": "/assets/Data/SN_Hub-Tab.xml", "start": 27704167, "end": 27705300}, {"filename": "/assets/Data/SN_Hub.xml", "start": 27705300, "end": 27711743}, {"filename": "/assets/Data/SN_InAppPurchase.xml", "start": 27711743, "end": 27716799}, {"filename": "/assets/Data/SN_InAppPurchase_Allie.xml", "start": 27716799, "end": 27718660}, {"filename": "/assets/Data/SN_InAppPurchase_Bundle.xml", "start": 27718660, "end": 27720954}, {"filename": "/assets/Data/SN_InAppPurchase_Bundle_Generic.xml", "start": 27720954, "end": 27723545}, {"filename": "/assets/Data/SN_InAppPurchase_Cranky.xml", "start": 27723545, "end": 27725051}, {"filename": "/assets/Data/SN_InAppPurchase_Locksmith.xml", "start": 27725051, "end": 27727243}, {"filename": "/assets/Data/SN_InAppPurchase_Mystery.xml", "start": 27727243, "end": 27729413}, {"filename": "/assets/Data/SN_Languages.xml", "start": 27729413, "end": 27730638}, {"filename": "/assets/Data/SN_LevelSelect-Lite.xml", "start": 27730638, "end": 27731044}, {"filename": "/assets/Data/SN_LevelSelect-Lite_Frankenweenie.xml", "start": 27731044, "end": 27732759}, {"filename": "/assets/Data/SN_LevelSelect.xml", "start": 27732759, "end": 27740270}, {"filename": "/assets/Data/SN_LevelSelect_Allie.xml", "start": 27740270, "end": 27743377}, {"filename": "/assets/Data/SN_LevelSelect_Cranky.xml", "start": 27743377, "end": 27746256}, {"filename": "/assets/Data/SN_LevelSelect_Lost-Tab.xml", "start": 27746256, "end": 27748358}, {"filename": "/assets/Data/SN_LevelSelect_Lost.xml", "start": 27748358, "end": 27754258}, {"filename": "/assets/Data/SN_LevelSelect_Mystery.xml", "start": 27754258, "end": 27758726}, {"filename": "/assets/Data/SN_Loading.xml", "start": 27758726, "end": 27759320}, {"filename": "/assets/Data/SN_MainMenu-Lite-Tab.xml", "start": 27759320, "end": 27760131}, {"filename": "/assets/Data/SN_MainMenu-Lite.xml", "start": 27760131, "end": 27763093}, {"filename": "/assets/Data/SN_MainMenu-Tab.xml", "start": 27763093, "end": 27763939}, {"filename": "/assets/Data/SN_MainMenu.xml", "start": 27763939, "end": 27771374}, {"filename": "/assets/Data/SN_MainMenu_demo.xml", "start": 27771374, "end": 27774109}, {"filename": "/assets/Data/SN_MainMenu_v2-Tab.xml", "start": 27774109, "end": 27776176}, {"filename": "/assets/Data/SN_MainMenu_v2.xml", "start": 27776176, "end": 27796187}, {"filename": "/assets/Data/SN_MenuOverlay-Lite.xml", "start": 27796187, "end": 27799394}, {"filename": "/assets/Data/SN_MenuOverlay.xml", "start": 27799394, "end": 27804425}, {"filename": "/assets/Data/SN_MenuOverlay_Allie.xml", "start": 27804425, "end": 27806327}, {"filename": "/assets/Data/SN_MenuOverlay_Cranky.xml", "start": 27806327, "end": 27808674}, {"filename": "/assets/Data/SN_MenuOverlay_Frankenweenie.xml", "start": 27808674, "end": 27809778}, {"filename": "/assets/Data/SN_MenuOverlay_Mystery.xml", "start": 27809778, "end": 27812028}, {"filename": "/assets/Data/SN_MenuOverlay_demo.xml", "start": 27812028, "end": 27814347}, {"filename": "/assets/Data/SN_MusicCollection.xml", "start": 27814347, "end": 27821205}, {"filename": "/assets/Data/SN_NoteChallenges.xml", "start": 27821205, "end": 27828754}, {"filename": "/assets/Data/SN_PerformanceTest.xml", "start": 27828754, "end": 27829844}, {"filename": "/assets/Data/SN_PerryDemo.xml", "start": 27829844, "end": 27832292}, {"filename": "/assets/Data/SN_Popup-Lite.xml", "start": 27832292, "end": 27833941}, {"filename": "/assets/Data/SN_Popup-Tab.xml", "start": 27833941, "end": 27835540}, {"filename": "/assets/Data/SN_Popup.xml", "start": 27835540, "end": 27846225}, {"filename": "/assets/Data/SN_Popup_Allie.xml", "start": 27846225, "end": 27850107}, {"filename": "/assets/Data/SN_Popup_AllieChallenge.xml", "start": 27850107, "end": 27852224}, {"filename": "/assets/Data/SN_Popup_Cranky-Tab.xml", "start": 27852224, "end": 27853014}, {"filename": "/assets/Data/SN_Popup_Cranky.xml", "start": 27853014, "end": 27858347}, {"filename": "/assets/Data/SN_Popup_CrankyChallenge.xml", "start": 27858347, "end": 27860310}, {"filename": "/assets/Data/SN_Popup_Frankenweenie-Lite.xml", "start": 27860310, "end": 27862537}, {"filename": "/assets/Data/SN_Popup_Mystery-Lite.xml", "start": 27862537, "end": 27863989}, {"filename": "/assets/Data/SN_Popup_Mystery-Tab.xml", "start": 27863989, "end": 27864636}, {"filename": "/assets/Data/SN_Popup_Mystery.xml", "start": 27864636, "end": 27869654}, {"filename": "/assets/Data/SN_Popup_MysteryChallenge.xml", "start": 27869654, "end": 27871782}, {"filename": "/assets/Data/SN_Processing.xml", "start": 27871782, "end": 27873757}, {"filename": "/assets/Data/SN_PuppetShow.xml", "start": 27873757, "end": 27874661}, {"filename": "/assets/Data/SN_Settings-Lite.xml", "start": 27874661, "end": 27875159}, {"filename": "/assets/Data/SN_Settings.xml", "start": 27875159, "end": 27879566}, {"filename": "/assets/Data/SN_SettingsProfile.xml", "start": 27879566, "end": 27881965}, {"filename": "/assets/Data/SN_SettingsReset.xml", "start": 27881965, "end": 27883376}, {"filename": "/assets/Data/SN_Sunset.xml", "start": 27883376, "end": 27884998}, {"filename": "/assets/Data/SN_Upsell-Tab.xml", "start": 27884998, "end": 27885396}, {"filename": "/assets/Data/SN_Upsell.xml", "start": 27885396, "end": 27887287}, {"filename": "/assets/Data/SN_UpsellWater2.xml", "start": 27887287, "end": 27889328}, {"filename": "/assets/Data/SN_WorldSelect-Lite-Tab.xml", "start": 27889328, "end": 27890655}, {"filename": "/assets/Data/SN_WorldSelect-Lite.xml", "start": 27890655, "end": 27892009}, {"filename": "/assets/Data/SN_WorldSelect-Tab.xml", "start": 27892009, "end": 27892884}, {"filename": "/assets/Data/SN_WorldSelect.xml", "start": 27892884, "end": 27899253}, {"filename": "/assets/Data/SN_WorldSelect_Allie-Lite.xml", "start": 27899253, "end": 27903046}, {"filename": "/assets/Data/SN_WorldSelect_Allie.xml", "start": 27903046, "end": 27906322}, {"filename": "/assets/Data/SN_WorldSelect_Cranky-Lite.xml", "start": 27906322, "end": 27909760}, {"filename": "/assets/Data/SN_WorldSelect_Cranky.xml", "start": 27909760, "end": 27913745}, {"filename": "/assets/Data/SN_WorldSelect_Lost-Lite.xml", "start": 27913745, "end": 27915678}, {"filename": "/assets/Data/SN_WorldSelect_Lost.xml", "start": 27915678, "end": 27917668}, {"filename": "/assets/Data/SN_WorldSelect_Mystery-Lite-Tab.xml", "start": 27917668, "end": 27918610}, {"filename": "/assets/Data/SN_WorldSelect_Mystery-Lite.xml", "start": 27918610, "end": 27923946}, {"filename": "/assets/Data/SN_WorldSelect_Mystery-Tab.xml", "start": 27923946, "end": 27924879}, {"filename": "/assets/Data/SN_WorldSelect_Mystery.xml", "start": 27924879, "end": 27930589}, {"filename": "/assets/Data/UpdateScripts/amps_update_20_21.xml", "start": 27930589, "end": 27930896}, {"filename": "/assets/Data/UpdateScripts/amps_update_21_22.xml", "start": 27930896, "end": 27931390}, {"filename": "/assets/Data/UpdateScripts/amps_update_2_3.xml", "start": 27931390, "end": 27931699}, {"filename": "/assets/Data/UpdateScripts/amps_update_2_3_lite.xml", "start": 27931699, "end": 27932571}, {"filename": "/assets/Data/UpdateScripts/amps_update_3_4.xml", "start": 27932571, "end": 27933250}, {"filename": "/assets/Data/UpdateScripts/amps_update_3_4_lite.xml", "start": 27933250, "end": 27937626}, {"filename": "/assets/Data/UpdateScripts/amps_update_4_5.xml", "start": 27937626, "end": 27937819}, {"filename": "/assets/Data/UpdateScripts/amps_update_5_6.xml", "start": 27937819, "end": 27938833}, {"filename": "/assets/Data/UpdateScripts/amps_update_6_7.xml", "start": 27938833, "end": 27939847}, {"filename": "/assets/Data/UpdateScripts/amps_update_8_9.xml", "start": 27939847, "end": 27940335}, {"filename": "/assets/Data/UpdateScripts/amps_update_9_10.xml", "start": 27940335, "end": 27947428}, {"filename": "/assets/Data/UpdateScripts/db_update_10_11.sql", "start": 27947428, "end": 27965825}, {"filename": "/assets/Data/UpdateScripts/db_update_11_12.sql", "start": 27965825, "end": 27988194}, {"filename": "/assets/Data/UpdateScripts/db_update_12_13.sql", "start": 27988194, "end": 27989812}, {"filename": "/assets/Data/UpdateScripts/db_update_13_14.sql", "start": 27989812, "end": 27995915}, {"filename": "/assets/Data/UpdateScripts/db_update_14_15.sql", "start": 27995915, "end": 27998024}, {"filename": "/assets/Data/UpdateScripts/db_update_15_16.sql", "start": 27998024, "end": 27999704}, {"filename": "/assets/Data/UpdateScripts/db_update_16_17.sql", "start": 27999704, "end": 28005961}, {"filename": "/assets/Data/UpdateScripts/db_update_17_18.sql", "start": 28005961, "end": 28007253}, {"filename": "/assets/Data/UpdateScripts/db_update_18_19.sql", "start": 28007253, "end": 28008633}, {"filename": "/assets/Data/UpdateScripts/db_update_19_20.sql", "start": 28008633, "end": 28008890}, {"filename": "/assets/Data/UpdateScripts/db_update_1_2.sql", "start": 28008890, "end": 28013629}, {"filename": "/assets/Data/UpdateScripts/db_update_1_2_lite.sql", "start": 28013629, "end": 28013748}, {"filename": "/assets/Data/UpdateScripts/db_update_20_21.sql", "start": 28013748, "end": 28052196}, {"filename": "/assets/Data/UpdateScripts/db_update_21_22.sql", "start": 28052196, "end": 28068526}, {"filename": "/assets/Data/UpdateScripts/db_update_22_23.sql", "start": 28068526, "end": 28068768}, {"filename": "/assets/Data/UpdateScripts/db_update_2_3.sql", "start": 28068768, "end": 28073692}, {"filename": "/assets/Data/UpdateScripts/db_update_2_3_lite.sql", "start": 28073692, "end": 28078483}, {"filename": "/assets/Data/UpdateScripts/db_update_3_4.sql", "start": 28078483, "end": 28085625}, {"filename": "/assets/Data/UpdateScripts/db_update_3_4_lite.sql", "start": 28085625, "end": 28090298}, {"filename": "/assets/Data/UpdateScripts/db_update_4_5.sql", "start": 28090298, "end": 28090412}, {"filename": "/assets/Data/UpdateScripts/db_update_4_5_lite.sql", "start": 28090412, "end": 28090675}, {"filename": "/assets/Data/UpdateScripts/db_update_5_6.sql", "start": 28090675, "end": 28105562}, {"filename": "/assets/Data/UpdateScripts/db_update_5_6_lite.sql", "start": 28105562, "end": 28110868}, {"filename": "/assets/Data/UpdateScripts/db_update_6_7.sql", "start": 28110868, "end": 28111202}, {"filename": "/assets/Data/UpdateScripts/db_update_6_7_lite.sql", "start": 28111202, "end": 28113805}, {"filename": "/assets/Data/UpdateScripts/db_update_7_8.sql", "start": 28113805, "end": 28114314}, {"filename": "/assets/Data/UpdateScripts/db_update_7_8_lite.sql", "start": 28114314, "end": 28118405}, {"filename": "/assets/Data/UpdateScripts/db_update_8_9.sql", "start": 28118405, "end": 28123848}, {"filename": "/assets/Data/UpdateScripts/db_update_8_9_lite.sql", "start": 28123848, "end": 28225172}, {"filename": "/assets/Data/UpdateScripts/db_update_9_10.sql", "start": 28225172, "end": 28241922}, {"filename": "/assets/Data/textureSettings.xml", "start": 28241922, "end": 28256979}, {"filename": "/assets/Data/tweakables.csv", "start": 28256979, "end": 28257000}, {"filename": "/assets/Data/water-Lite.db", "start": 28257000, "end": 28379880}, {"filename": "/assets/Data/water-demo.db", "start": 28379880, "end": 28429032}, {"filename": "/assets/Data/water.db", "start": 28429032, "end": 28650216}, {"filename": "/assets/Emitters/AllieSteam.emitter", "start": 28650216, "end": 28651195}, {"filename": "/assets/Emitters/AllieWater.emitter", "start": 28651195, "end": 28652087}, {"filename": "/assets/Emitters/CrankyChewing.emitter", "start": 28652087, "end": 28652983}, {"filename": "/assets/Emitters/MysteryDust.emitter", "start": 28652983, "end": 28653774}, {"filename": "/assets/Emitters/MysteryPoof.emitter", "start": 28653774, "end": 28654441}, {"filename": "/assets/Emitters/SleepZs.emitter", "start": 28654441, "end": 28655148}, {"filename": "/assets/Emitters/SwampyTears.emitter", "start": 28655148, "end": 28656042}, {"filename": "/assets/Emitters/WaterDrips.emitter", "start": 28656042, "end": 28656836}, {"filename": "/assets/Emitters/WaterDrops.emitter", "start": 28656836, "end": 28657641}, {"filename": "/assets/Fonts/Bleeker-42-outline.fnt", "start": 28657641, "end": 28749210}, {"filename": "/assets/Fonts/Bleeker-42-outline_0.png", "start": 28749210, "end": 28803598}, {"filename": "/assets/Fonts/Bleeker-42.fnt", "start": 28803598, "end": 28895004}, {"filename": "/assets/Fonts/Bleeker-42_0.png", "start": 28895004, "end": 28923297}, {"filename": "/assets/Fonts/DFHS-GothicW7-21.fnt", "start": 28923297, "end": 29032790}, {"filename": "/assets/Fonts/DFHS-GothicW7-21_0.png", "start": 29032790, "end": 29367659}, {"filename": "/assets/Fonts/DFHS-GothicW7-26-outline.fnt", "start": 29367659, "end": 29479058}, {"filename": "/assets/Fonts/DFHS-GothicW7-26-outline_0.png", "start": 29479058, "end": 30311061}, {"filename": "/assets/Fonts/DFPGirl-26-outline.fnt", "start": 30311061, "end": 30496366}, {"filename": "/assets/Fonts/DFPGirl-26-outline_0.png", "start": 30496366, "end": 31980439}, {"filename": "/assets/Fonts/DFPGirl-26.fnt", "start": 31980439, "end": 32164346}, {"filename": "/assets/Fonts/DFPGirl-26_0.png", "start": 32164346, "end": 32999048}, {"filename": "/assets/Fonts/DFPShaoNv-26-outline.fnt", "start": 32999048, "end": 33180111}, {"filename": "/assets/Fonts/DFPShaoNv-26-outline_0.png", "start": 33180111, "end": 34692768}, {"filename": "/assets/Fonts/DFPShaoNv-26.fnt", "start": 34692768, "end": 34871000}, {"filename": "/assets/Fonts/DFPShaoNv-26_0.png", "start": 34871000, "end": 35702526}, {"filename": "/assets/Fonts/DomCasual-42-outline.fnt", "start": 35702526, "end": 35719915}, {"filename": "/assets/Fonts/DomCasual-42-outline_0.png", "start": 35719915, "end": 35764562}, {"filename": "/assets/Fonts/DomCasual-42.fnt", "start": 35764562, "end": 35781835}, {"filename": "/assets/Fonts/DomCasual-42_0.png", "start": 35781835, "end": 35806129}, {"filename": "/assets/Fonts/Ducks2_frankenweenie_22.png", "start": 35806129, "end": 35806784}, {"filename": "/assets/Fonts/Ducks2_frankenweenie_34.png", "start": 35806784, "end": 35807847}, {"filename": "/assets/Fonts/FBGreen-34-outline.fnt", "start": 35807847, "end": 35910716}, {"filename": "/assets/Fonts/FBGreen-34-outline_0.png", "start": 35910716, "end": 36482787}, {"filename": "/assets/Fonts/FBGreen-34.fnt", "start": 36482787, "end": 36584848}, {"filename": "/assets/Fonts/FBGreen-34_0.png", "start": 36584848, "end": 36842923}, {"filename": "/assets/Fonts/allie_duck-22.png", "start": 36842923, "end": 36844246}, {"filename": "/assets/Fonts/allie_duck-34.png", "start": 36844246, "end": 36846012}, {"filename": "/assets/Fonts/baby_duck-22.png", "start": 36846012, "end": 36849935}, {"filename": "/assets/Fonts/baby_duck-34.png", "start": 36849935, "end": 36854669}, {"filename": "/assets/Fonts/circle-c.png", "start": 36854669, "end": 36855300}, {"filename": "/assets/Fonts/collectible-22.png", "start": 36855300, "end": 36857848}, {"filename": "/assets/Fonts/collectible-34.png", "start": 36857848, "end": 36861617}, {"filename": "/assets/Fonts/cranky_duck-22.webp", "start": 36861617, "end": 36862673}, {"filename": "/assets/Fonts/cranky_duck-34.webp", "start": 36862673, "end": 36864279}, {"filename": "/assets/Fonts/currency_dollar-22.png", "start": 36864279, "end": 36864911}, {"filename": "/assets/Fonts/currency_dollar-34.png", "start": 36864911, "end": 36865356}, {"filename": "/assets/Fonts/currency_euro-22.png", "start": 36865356, "end": 36866044}, {"filename": "/assets/Fonts/currency_euro-34.png", "start": 36866044, "end": 36866534}, {"filename": "/assets/Fonts/currency_pound-22.png", "start": 36866534, "end": 36867194}, {"filename": "/assets/Fonts/currency_pound-34.png", "start": 36867194, "end": 36867604}, {"filename": "/assets/Fonts/currency_yen-22.png", "start": 36867604, "end": 36868237}, {"filename": "/assets/Fonts/currency_yen-34.png", "start": 36868237, "end": 36868704}, {"filename": "/assets/Fonts/currency_yen_new-22.png", "start": 36868704, "end": 36869150}, {"filename": "/assets/Fonts/currency_yen_new-34.png", "start": 36869150, "end": 36870764}, {"filename": "/assets/Fonts/duck-22.png", "start": 36870764, "end": 36872357}, {"filename": "/assets/Fonts/duck-34.png", "start": 36872357, "end": 36875131}, {"filename": "/assets/Fonts/facebook_char-22.png", "start": 36875131, "end": 36878440}, {"filename": "/assets/Fonts/facebook_char.png", "start": 36878440, "end": 36881767}, {"filename": "/assets/Fonts/food-22.png", "start": 36881767, "end": 36884306}, {"filename": "/assets/Fonts/food-34.png", "start": 36884306, "end": 36887864}, {"filename": "/assets/Fonts/gear-34.png", "start": 36887864, "end": 36888728}, {"filename": "/assets/Fonts/globe-34.png", "start": 36888728, "end": 36889553}, {"filename": "/assets/Fonts/mega_duck-22.png", "start": 36889553, "end": 36893444}, {"filename": "/assets/Fonts/mega_duck-34.png", "start": 36893444, "end": 36898159}, {"filename": "/assets/Fonts/more_disney-34.png", "start": 36898159, "end": 36899306}, {"filename": "/assets/Fonts/mystery_duck-22.webp", "start": 36899306, "end": 36900432}, {"filename": "/assets/Fonts/mystery_duck-34.webp", "start": 36900432, "end": 36902684}, {"filename": "/assets/Fonts/twitter_char_white-22.png", "start": 36902684, "end": 36903677}, {"filename": "/assets/Fonts/twitter_char_white.png", "start": 36903677, "end": 36904767}, {"filename": "/assets/Fonts/twitter_char_white_outlined-22.png", "start": 36904767, "end": 36906669}, {"filename": "/assets/Fonts/twitter_char_white_outlined.png", "start": 36906669, "end": 36908225}, {"filename": "/assets/Levels/01_CUT_FIRST.png", "start": 36908225, "end": 36908819}, {"filename": "/assets/Levels/01_CUT_FIRST.xml", "start": 36908819, "end": 36915153}, {"filename": "/assets/Levels/01_SPAGHETTI_SPOUTS.png", "start": 36915153, "end": 36915720}, {"filename": "/assets/Levels/01_SPAGHETTI_SPOUTS.xml", "start": 36915720, "end": 36963752}, {"filename": "/assets/Levels/01_let_it_dry.png", "start": 36963752, "end": 36964298}, {"filename": "/assets/Levels/01_let_it_dry.xml", "start": 36964298, "end": 36975169}, {"filename": "/assets/Levels/01_skeleton_dance.png", "start": 36975169, "end": 36975827}, {"filename": "/assets/Levels/01_skeleton_dance.xml", "start": 36975827, "end": 36987973}, {"filename": "/assets/Levels/02_DONT_BE_GREEDY.png", "start": 36987973, "end": 36988511}, {"filename": "/assets/Levels/02_DONT_BE_GREEDY.xml", "start": 36988511, "end": 36994956}, {"filename": "/assets/Levels/02_TOUCH_FOR_WATER.png", "start": 36994956, "end": 36995559}, {"filename": "/assets/Levels/02_TOUCH_FOR_WATER.xml", "start": 36995559, "end": 37001668}, {"filename": "/assets/Levels/02_dark_and_stormy.png", "start": 37001668, "end": 37002156}, {"filename": "/assets/Levels/02_dark_and_stormy.xml", "start": 37002156, "end": 37032581}, {"filename": "/assets/Levels/02_muddy_floor.png", "start": 37032581, "end": 37033353}, {"filename": "/assets/Levels/02_muddy_floor.xml", "start": 37033353, "end": 37039773}, {"filename": "/assets/Levels/03_CLEAR_A_PATH.png", "start": 37039773, "end": 37040532}, {"filename": "/assets/Levels/03_CLEAR_A_PATH.xml", "start": 37040532, "end": 37047554}, {"filename": "/assets/Levels/03_LAST_IS_FIRST.png", "start": 37047554, "end": 37048135}, {"filename": "/assets/Levels/03_LAST_IS_FIRST.xml", "start": 37048135, "end": 37051418}, {"filename": "/assets/Levels/03_cut_and_dry.png", "start": 37051418, "end": 37052080}, {"filename": "/assets/Levels/03_cut_and_dry.xml", "start": 37052080, "end": 37062570}, {"filename": "/assets/Levels/03_cut_and_dry_FREE.png", "start": 37062570, "end": 37063232}, {"filename": "/assets/Levels/03_cut_and_dry_FREE.xml", "start": 37063232, "end": 37069656}, {"filename": "/assets/Levels/03_ghost_buster.png", "start": 37069656, "end": 37070250}, {"filename": "/assets/Levels/03_ghost_buster.xml", "start": 37070250, "end": 37077953}, {"filename": "/assets/Levels/04_ACID_RAIN.png", "start": 37077953, "end": 37078661}, {"filename": "/assets/Levels/04_ACID_RAIN.xml", "start": 37078661, "end": 37083601}, {"filename": "/assets/Levels/04_SLOOP_SCHOOL.png", "start": 37083601, "end": 37084088}, {"filename": "/assets/Levels/04_SLOOP_SCHOOL.xml", "start": 37084088, "end": 37097523}, {"filename": "/assets/Levels/04_plug_the_hole.png", "start": 37097523, "end": 37098212}, {"filename": "/assets/Levels/04_plug_the_hole.xml", "start": 37098212, "end": 37101081}, {"filename": "/assets/Levels/04_tower_of_terror.png", "start": 37101081, "end": 37101793}, {"filename": "/assets/Levels/04_tower_of_terror.xml", "start": 37101793, "end": 37118190}, {"filename": "/assets/Levels/05_HEROS_JOURNEY.png", "start": 37118190, "end": 37119161}, {"filename": "/assets/Levels/05_HEROS_JOURNEY.xml", "start": 37119161, "end": 37136232}, {"filename": "/assets/Levels/05_TRIGGER_PATH.png", "start": 37136232, "end": 37136800}, {"filename": "/assets/Levels/05_TRIGGER_PATH.xml", "start": 37136800, "end": 37153937}, {"filename": "/assets/Levels/05_bog_it_down.png", "start": 37153937, "end": 37154823}, {"filename": "/assets/Levels/05_bog_it_down.xml", "start": 37154823, "end": 37163673}, {"filename": "/assets/Levels/05_haunted_mansion.png", "start": 37163673, "end": 37164301}, {"filename": "/assets/Levels/05_haunted_mansion.xml", "start": 37164301, "end": 37184908}, {"filename": "/assets/Levels/06_DUAL_TOOLS.png", "start": 37184908, "end": 37185466}, {"filename": "/assets/Levels/06_DUAL_TOOLS.xml", "start": 37185466, "end": 37207874}, {"filename": "/assets/Levels/06_POISON_POWER.png", "start": 37207874, "end": 37208523}, {"filename": "/assets/Levels/06_POISON_POWER.xml", "start": 37208523, "end": 37217402}, {"filename": "/assets/Levels/06_muddy_journey.png", "start": 37217402, "end": 37218592}, {"filename": "/assets/Levels/06_muddy_journey.xml", "start": 37218592, "end": 37222502}, {"filename": "/assets/Levels/06_six_feet_under.png", "start": 37222502, "end": 37223086}, {"filename": "/assets/Levels/06_six_feet_under.xml", "start": 37223086, "end": 37234212}, {"filename": "/assets/Levels/07_BLAST_TUBE.png", "start": 37234212, "end": 37234840}, {"filename": "/assets/Levels/07_BLAST_TUBE.xml", "start": 37234840, "end": 37242886}, {"filename": "/assets/Levels/07_WATER_CATCHER.png", "start": 37242886, "end": 37247010}, {"filename": "/assets/Levels/07_WATER_CATCHER.xml", "start": 37247010, "end": 37252249}, {"filename": "/assets/Levels/07_catacombs.png", "start": 37252249, "end": 37253158}, {"filename": "/assets/Levels/07_catacombs.xml", "start": 37253158, "end": 37255083}, {"filename": "/assets/Levels/07_spots_on_the_wall.png", "start": 37255083, "end": 37255761}, {"filename": "/assets/Levels/07_spots_on_the_wall.xml", "start": 37255761, "end": 37261827}, {"filename": "/assets/Levels/08_CROSSING_PATHS.editordata", "start": 37261827, "end": 37261959}, {"filename": "/assets/Levels/08_CROSSING_PATHS.png", "start": 37261959, "end": 37262612}, {"filename": "/assets/Levels/08_CROSSING_PATHS.xml", "start": 37262612, "end": 37275138}, {"filename": "/assets/Levels/08_CROSSING_PATHS.xml.bak", "start": 37275138, "end": 37288893}, {"filename": "/assets/Levels/08_PUSH_UPS.png", "start": 37288893, "end": 37289571}, {"filename": "/assets/Levels/08_PUSH_UPS.xml", "start": 37289571, "end": 37302083}, {"filename": "/assets/Levels/08_along_came_a_swampy.png", "start": 37302083, "end": 37302930}, {"filename": "/assets/Levels/08_along_came_a_swampy.xml", "start": 37302930, "end": 37307417}, {"filename": "/assets/Levels/08_can_you_dig_it.png", "start": 37307417, "end": 37308021}, {"filename": "/assets/Levels/08_can_you_dig_it.xml", "start": 37308021, "end": 37316925}, {"filename": "/assets/Levels/09_AROUND_THE_ROCK.png", "start": 37316925, "end": 37317724}, {"filename": "/assets/Levels/09_AROUND_THE_ROCK.xml", "start": 37317724, "end": 37324757}, {"filename": "/assets/Levels/09_HOT_AIR_TRIGGER.png", "start": 37324757, "end": 37325572}, {"filename": "/assets/Levels/09_HOT_AIR_TRIGGER.xml", "start": 37325572, "end": 37346897}, {"filename": "/assets/Levels/09_dark_descent.png", "start": 37346897, "end": 37348039}, {"filename": "/assets/Levels/09_dark_descent.xml", "start": 37348039, "end": 37378313}, {"filename": "/assets/Levels/09_double_decker_bridge.png", "start": 37378313, "end": 37378872}, {"filename": "/assets/Levels/09_double_decker_bridge.xml", "start": 37378872, "end": 37389545}, {"filename": "/assets/Levels/10_MAKE_A_MOUNTAIN.png", "start": 37389545, "end": 37389994}, {"filename": "/assets/Levels/10_MAKE_A_MOUNTAIN.xml", "start": 37389994, "end": 37403119}, {"filename": "/assets/Levels/10_ZIG_ZAG.png", "start": 37403119, "end": 37403531}, {"filename": "/assets/Levels/10_ZIG_ZAG.xml", "start": 37403531, "end": 37422042}, {"filename": "/assets/Levels/10_hydrant.png", "start": 37422042, "end": 37422604}, {"filename": "/assets/Levels/10_hydrant.xml", "start": 37422604, "end": 37440492}, {"filename": "/assets/Levels/10_walls_of_mud.png", "start": 37440492, "end": 37441030}, {"filename": "/assets/Levels/10_walls_of_mud.xml", "start": 37441030, "end": 37453506}, {"filename": "/assets/Levels/11_BEFORE_THE_FLOOD.png", "start": 37453506, "end": 37454150}, {"filename": "/assets/Levels/11_BEFORE_THE_FLOOD.xml", "start": 37454150, "end": 37481204}, {"filename": "/assets/Levels/11_WIND_SHIELD.png", "start": 37481204, "end": 37481809}, {"filename": "/assets/Levels/11_WIND_SHIELD.xml", "start": 37481809, "end": 37491478}, {"filename": "/assets/Levels/11_mud_bucket.png", "start": 37491478, "end": 37491867}, {"filename": "/assets/Levels/11_mud_bucket.xml", "start": 37491867, "end": 37503873}, {"filename": "/assets/Levels/12_CLOSING_TIMER.png", "start": 37503873, "end": 37504526}, {"filename": "/assets/Levels/12_CLOSING_TIMER.xml", "start": 37504526, "end": 37518306}, {"filename": "/assets/Levels/12_MASTER_SLOOPER.png", "start": 37518306, "end": 37518779}, {"filename": "/assets/Levels/12_MASTER_SLOOPER.xml", "start": 37518779, "end": 37523140}, {"filename": "/assets/Levels/12_make_a_ramp.png", "start": 37523140, "end": 37523757}, {"filename": "/assets/Levels/12_make_a_ramp.xml", "start": 37523757, "end": 37529346}, {"filename": "/assets/Levels/12_make_a_ramp_FREE.png", "start": 37529346, "end": 37529963}, {"filename": "/assets/Levels/12_make_a_ramp_FREE.xml", "start": 37529963, "end": 37534865}, {"filename": "/assets/Levels/13_CLOSING_TIMER.png", "start": 37534865, "end": 37535518}, {"filename": "/assets/Levels/13_CLOSING_TIMER.xml", "start": 37535518, "end": 37549298}, {"filename": "/assets/Levels/13_MASTER_MOLD.editordata", "start": 37549298, "end": 37549433}, {"filename": "/assets/Levels/13_TEAR_DOWN_THE_WALLS.png", "start": 37549433, "end": 37553722}, {"filename": "/assets/Levels/13_TEAR_DOWN_THE_WALLS.xml", "start": 37553722, "end": 37576502}, {"filename": "/assets/Levels/13_subdivision.png", "start": 37576502, "end": 37577068}, {"filename": "/assets/Levels/13_subdivision.xml", "start": 37577068, "end": 37589320}, {"filename": "/assets/Levels/14_TEAR_DOWN_THE_WALLS.editordata", "start": 37589320, "end": 37589587}, {"filename": "/assets/Levels/14_WIND_BUCKET.png", "start": 37589587, "end": 37590172}, {"filename": "/assets/Levels/14_WIND_BUCKET.xml", "start": 37590172, "end": 37602142}, {"filename": "/assets/Levels/14_misty_mud.png", "start": 37602142, "end": 37602820}, {"filename": "/assets/Levels/14_misty_mud.xml", "start": 37602820, "end": 37608858}, {"filename": "/assets/Levels/15_GAINING_GROUND.png", "start": 37608858, "end": 37609571}, {"filename": "/assets/Levels/15_GAINING_GROUND.xml", "start": 37609571, "end": 37623569}, {"filename": "/assets/Levels/15_redo.png", "start": 37623569, "end": 37624012}, {"filename": "/assets/Levels/15_redo.xml", "start": 37624012, "end": 37634881}, {"filename": "/assets/Levels/16_POISON_GAUNTLET.editordata", "start": 37634881, "end": 37635307}, {"filename": "/assets/Levels/16_POISON_GAUNTLET.png", "start": 37635307, "end": 37636493}, {"filename": "/assets/Levels/16_POISON_GAUNTLET.xml", "start": 37636493, "end": 37651196}, {"filename": "/assets/Levels/16_fill_columns.png", "start": 37651196, "end": 37651848}, {"filename": "/assets/Levels/16_fill_columns.xml", "start": 37651848, "end": 37666038}, {"filename": "/assets/Levels/17_CHEMICAL_REACTIONS.png", "start": 37666038, "end": 37666654}, {"filename": "/assets/Levels/17_CHEMICAL_REACTIONS.xml", "start": 37666654, "end": 37687187}, {"filename": "/assets/Levels/17_MASTER_MOLD.png", "start": 37687187, "end": 37687716}, {"filename": "/assets/Levels/17_MASTER_MOLD.xml", "start": 37687716, "end": 37700945}, {"filename": "/assets/Levels/17_landfill.png", "start": 37700945, "end": 37701610}, {"filename": "/assets/Levels/17_landfill.xml", "start": 37701610, "end": 37721837}, {"filename": "/assets/Levels/18_MASTER_MOLD.png", "start": 37721837, "end": 37722366}, {"filename": "/assets/Levels/18_MASTER_MOLD.xml", "start": 37722366, "end": 37735595}, {"filename": "/assets/Levels/18_WIND_BUCKET.editordata", "start": 37735595, "end": 37735763}, {"filename": "/assets/Levels/18_bucket_builder.png", "start": 37735763, "end": 37736229}, {"filename": "/assets/Levels/18_bucket_builder.xml", "start": 37736229, "end": 37756559}, {"filename": "/assets/Levels/19_WHERES_MY_POISON.editordata", "start": 37756559, "end": 37757044}, {"filename": "/assets/Levels/19_WHERES_MY_POISON.png", "start": 37757044, "end": 37758312}, {"filename": "/assets/Levels/19_WHERES_MY_POISON.xml", "start": 37758312, "end": 37785482}, {"filename": "/assets/Levels/19_WHERES_MY_POISON.xml.bak", "start": 37785482, "end": 37809032}, {"filename": "/assets/Levels/19_spa_treatment.png", "start": 37809032, "end": 37809723}, {"filename": "/assets/Levels/19_spa_treatment.xml", "start": 37809723, "end": 37819349}, {"filename": "/assets/Levels/20_DOOMSDAY_CLOCK.editordata", "start": 37819349, "end": 37819586}, {"filename": "/assets/Levels/20_DOOMSDAY_CLOCK.png", "start": 37819586, "end": 37820322}, {"filename": "/assets/Levels/20_DOOMSDAY_CLOCK.xml", "start": 37820322, "end": 37857318}, {"filename": "/assets/Levels/20_dry_landing.png", "start": 37857318, "end": 37857823}, {"filename": "/assets/Levels/20_dry_landing.xml", "start": 37857823, "end": 37874429}, {"filename": "/assets/Levels/2_pop.png", "start": 37874429, "end": 37875013}, {"filename": "/assets/Levels/2_pop.xml", "start": 37875013, "end": 37880402}, {"filename": "/assets/Levels/Aulani_Lazy_River.png", "start": 37880402, "end": 37884166}, {"filename": "/assets/Levels/Aulani_Lazy_River.xml", "start": 37884166, "end": 37896168}, {"filename": "/assets/Levels/B1_FOOTPRINT.png", "start": 37896168, "end": 37896833}, {"filename": "/assets/Levels/B1_FOOTPRINT.xml", "start": 37896833, "end": 37897948}, {"filename": "/assets/Levels/B1_HIDE_AND_SEEK.png", "start": 37897948, "end": 37898828}, {"filename": "/assets/Levels/B1_HIDE_AND_SEEK.xml", "start": 37898828, "end": 37913146}, {"filename": "/assets/Levels/B1_dead_ends.png", "start": 37913146, "end": 37913638}, {"filename": "/assets/Levels/B1_dead_ends.xml", "start": 37913638, "end": 37938630}, {"filename": "/assets/Levels/B2_HIDE_AND_SEEK.editordata copy", "start": 37938630, "end": 37938719}, {"filename": "/assets/Levels/B2_fragile_walls.png", "start": 37938719, "end": 37939407}, {"filename": "/assets/Levels/B2_fragile_walls.xml", "start": 37939407, "end": 37952357}, {"filename": "/assets/Levels/BHVR_dirt_it_out.png", "start": 37952357, "end": 37953055}, {"filename": "/assets/Levels/BHVR_dirt_it_out.xml", "start": 37953055, "end": 37961629}, {"filename": "/assets/Levels/BHVR_drain_match.png", "start": 37961629, "end": 37962289}, {"filename": "/assets/Levels/BHVR_drain_match.xml", "start": 37962289, "end": 37974906}, {"filename": "/assets/Levels/BHVR_fusion_grind.png", "start": 37974906, "end": 37975449}, {"filename": "/assets/Levels/BHVR_fusion_grind.xml", "start": 37975449, "end": 37989650}, {"filename": "/assets/Levels/BHVR_machine_room.png", "start": 37989650, "end": 37990101}, {"filename": "/assets/Levels/BHVR_machine_room.xml", "start": 37990101, "end": 38008015}, {"filename": "/assets/Levels/BHVR_mossy_path.png", "start": 38008015, "end": 38008675}, {"filename": "/assets/Levels/BHVR_mossy_path.xml", "start": 38008675, "end": 38015693}, {"filename": "/assets/Levels/BHVR_steam_bomb_dodger.png", "start": 38015693, "end": 38016148}, {"filename": "/assets/Levels/BHVR_steam_bomb_dodger.xml", "start": 38016148, "end": 38028815}, {"filename": "/assets/Levels/BHVR_steam_sculptor.png", "start": 38028815, "end": 38029512}, {"filename": "/assets/Levels/BHVR_steam_sculptor.xml", "start": 38029512, "end": 38038948}, {"filename": "/assets/Levels/BHVR_swirlie_bomb.png", "start": 38038948, "end": 38039571}, {"filename": "/assets/Levels/BHVR_swirlie_bomb.xml", "start": 38039571, "end": 38045296}, {"filename": "/assets/Levels/BHVR_the_foundry.png", "start": 38045296, "end": 38045778}, {"filename": "/assets/Levels/BHVR_the_foundry.xml", "start": 38045778, "end": 38066617}, {"filename": "/assets/Levels/BHVR_valve_control.png", "start": 38066617, "end": 38067414}, {"filename": "/assets/Levels/BHVR_valve_control.xml", "start": 38067414, "end": 38078839}, {"filename": "/assets/Levels/BHVR_water_bomb_dodger.png", "start": 38078839, "end": 38079341}, {"filename": "/assets/Levels/BHVR_water_bomb_dodger.xml", "start": 38079341, "end": 38090540}, {"filename": "/assets/Levels/BottomFeeder.png", "start": 38090540, "end": 38091100}, {"filename": "/assets/Levels/BottomFeeder.xml", "start": 38091100, "end": 38105787}, {"filename": "/assets/Levels/CR_aqua_tool.png", "start": 38105787, "end": 38106638}, {"filename": "/assets/Levels/CR_aqua_tool.xml", "start": 38106638, "end": 38130401}, {"filename": "/assets/Levels/CR_levitation.png", "start": 38130401, "end": 38131306}, {"filename": "/assets/Levels/CR_levitation.xml", "start": 38131306, "end": 38140830}, {"filename": "/assets/Levels/CR_make_it_break_it.png", "start": 38140830, "end": 38141727}, {"filename": "/assets/Levels/CR_make_it_break_it.xml", "start": 38141727, "end": 38154074}, {"filename": "/assets/Levels/CR_pipe_cleaner.png", "start": 38154074, "end": 38155290}, {"filename": "/assets/Levels/CR_pipe_cleaner.xml", "start": 38155290, "end": 38165716}, {"filename": "/assets/Levels/CR_pollution.png", "start": 38165716, "end": 38166497}, {"filename": "/assets/Levels/CR_pollution.xml", "start": 38166497, "end": 38183012}, {"filename": "/assets/Levels/CR_recontamination.png", "start": 38183012, "end": 38183775}, {"filename": "/assets/Levels/CR_recontamination.xml", "start": 38183775, "end": 38187518}, {"filename": "/assets/Levels/CR_vicious_cycle.png", "start": 38187518, "end": 38188317}, {"filename": "/assets/Levels/CR_vicious_cycle.xml", "start": 38188317, "end": 38203118}, {"filename": "/assets/Levels/CR_worthless_water.png", "start": 38203118, "end": 38203867}, {"filename": "/assets/Levels/CR_worthless_water.xml", "start": 38203867, "end": 38214582}, {"filename": "/assets/Levels/Featured1.png", "start": 38214582, "end": 38215025}, {"filename": "/assets/Levels/Featured1.xml", "start": 38215025, "end": 38219944}, {"filename": "/assets/Levels/FlippingSwitches.png", "start": 38219944, "end": 38220636}, {"filename": "/assets/Levels/FlippingSwitches.xml", "start": 38220636, "end": 38286327}, {"filename": "/assets/Levels/HASBRO.png", "start": 38286327, "end": 38286999}, {"filename": "/assets/Levels/HASBRO.xml", "start": 38286999, "end": 38293965}, {"filename": "/assets/Levels/Interruptions.png", "start": 38293965, "end": 38294824}, {"filename": "/assets/Levels/Interruptions.xml", "start": 38294824, "end": 38309188}, {"filename": "/assets/Levels/Kblast.png", "start": 38309188, "end": 38310052}, {"filename": "/assets/Levels/Kblast.xml", "start": 38310052, "end": 38330634}, {"filename": "/assets/Levels/LN_ALL_IN_THE_TIMING.png", "start": 38330634, "end": 38331240}, {"filename": "/assets/Levels/LN_ALL_IN_THE_TIMING.xml", "start": 38331240, "end": 38339947}, {"filename": "/assets/Levels/LN_GOOD_MORNING.png", "start": 38339947, "end": 38340460}, {"filename": "/assets/Levels/LN_GOOD_MORNING.xml", "start": 38340460, "end": 38365193}, {"filename": "/assets/Levels/LN_SPLIT_DOWN_THE_MIDDLE.png", "start": 38365193, "end": 38365746}, {"filename": "/assets/Levels/LN_SPLIT_DOWN_THE_MIDDLE.xml", "start": 38365746, "end": 38369320}, {"filename": "/assets/Levels/LOW_Allie.png", "start": 38369320, "end": 38372955}, {"filename": "/assets/Levels/LOW_Allie.xml", "start": 38372955, "end": 38380946}, {"filename": "/assets/Levels/LOW_Cranky.png", "start": 38380946, "end": 38381673}, {"filename": "/assets/Levels/LOW_Cranky.xml", "start": 38381673, "end": 38395282}, {"filename": "/assets/Levels/LOW_Mystery.png", "start": 38395282, "end": 38399694}, {"filename": "/assets/Levels/LOW_Mystery.xml", "start": 38399694, "end": 38416086}, {"filename": "/assets/Levels/LOW_Swampy.png", "start": 38416086, "end": 38420498}, {"filename": "/assets/Levels/LOW_Swampy.xml", "start": 38420498, "end": 38436890}, {"filename": "/assets/Levels/LeakySpoutOneScreen.png", "start": 38436890, "end": 38437543}, {"filename": "/assets/Levels/LeakySpoutOneScreen.xml", "start": 38437543, "end": 38453074}, {"filename": "/assets/Levels/LevelEditor.psd", "start": 38453074, "end": 38966174}, {"filename": "/assets/Levels/Mini_G_Dynamo.png", "start": 38966174, "end": 38966706}, {"filename": "/assets/Levels/Mini_G_Dynamo.xml", "start": 38966706, "end": 38989286}, {"filename": "/assets/Levels/MudProtector.png", "start": 38989286, "end": 38989721}, {"filename": "/assets/Levels/MudProtector.xml", "start": 38989721, "end": 38993834}, {"filename": "/assets/Levels/MudProtector2.png", "start": 38993834, "end": 38994176}, {"filename": "/assets/Levels/MudProtector2.xml", "start": 38994176, "end": 39004826}, {"filename": "/assets/Levels/PFC_Aulani.png", "start": 39004826, "end": 39008920}, {"filename": "/assets/Levels/PFC_Aulani.xml", "start": 39008920, "end": 39017294}, {"filename": "/assets/Levels/PFC_Heart.png", "start": 39017294, "end": 39020767}, {"filename": "/assets/Levels/PFC_Heart.xml", "start": 39020767, "end": 39022157}, {"filename": "/assets/Levels/PFC_Mouse.png", "start": 39022157, "end": 39026149}, {"filename": "/assets/Levels/PFC_Mouse.xml", "start": 39026149, "end": 39037573}, {"filename": "/assets/Levels/PFC_Shield.png", "start": 39037573, "end": 39041207}, {"filename": "/assets/Levels/PFC_Shield.xml", "start": 39041207, "end": 39048737}, {"filename": "/assets/Levels/PFC_Sideways8.png", "start": 39048737, "end": 39052492}, {"filename": "/assets/Levels/PFC_Sideways8.xml", "start": 39052492, "end": 39063734}, {"filename": "/assets/Levels/PFC_Under_the_Sea.png", "start": 39063734, "end": 39067666}, {"filename": "/assets/Levels/PFC_Under_the_Sea.xml", "start": 39067666, "end": 39072787}, {"filename": "/assets/Levels/PFC_cash_money.png", "start": 39072787, "end": 39077108}, {"filename": "/assets/Levels/PFC_cash_money.xml", "start": 39077108, "end": 39099704}, {"filename": "/assets/Levels/PFC_on_the_big_blue.png", "start": 39099704, "end": 39103717}, {"filename": "/assets/Levels/PFC_on_the_big_blue.xml", "start": 39103717, "end": 39111217}, {"filename": "/assets/Levels/PFC_two_ways.png", "start": 39111217, "end": 39115504}, {"filename": "/assets/Levels/PFC_two_ways.xml", "start": 39115504, "end": 39137548}, {"filename": "/assets/Levels/PFS_5.png", "start": 39137548, "end": 39141700}, {"filename": "/assets/Levels/PFS_5.xml", "start": 39141700, "end": 39175370}, {"filename": "/assets/Levels/PFS_Aulani.png", "start": 39175370, "end": 39179443}, {"filename": "/assets/Levels/PFS_Aulani.xml", "start": 39179443, "end": 39188187}, {"filename": "/assets/Levels/PFS_Creature_Feep.png", "start": 39188187, "end": 39191928}, {"filename": "/assets/Levels/PFS_Creature_Feep.xml", "start": 39191928, "end": 39206043}, {"filename": "/assets/Levels/PFS_D.png", "start": 39206043, "end": 39209749}, {"filename": "/assets/Levels/PFS_D.xml", "start": 39209749, "end": 39223768}, {"filename": "/assets/Levels/PFS_House.png", "start": 39223768, "end": 39227710}, {"filename": "/assets/Levels/PFS_House.xml", "start": 39227710, "end": 39250788}, {"filename": "/assets/Levels/PFS_STAR.png", "start": 39250788, "end": 39254833}, {"filename": "/assets/Levels/PFS_STAR.xml", "start": 39254833, "end": 39277273}, {"filename": "/assets/Levels/PFS_Stick_Man.png", "start": 39277273, "end": 39281350}, {"filename": "/assets/Levels/PFS_Stick_Man.xml", "start": 39281350, "end": 39298276}, {"filename": "/assets/Levels/PFS_be_happy.png", "start": 39298276, "end": 39302268}, {"filename": "/assets/Levels/PFS_be_happy.xml", "start": 39302268, "end": 39311433}, {"filename": "/assets/Levels/PFS_confused.png", "start": 39311433, "end": 39315135}, {"filename": "/assets/Levels/PFS_confused.xml", "start": 39315135, "end": 39328956}, {"filename": "/assets/Levels/PFS_peace.png", "start": 39328956, "end": 39333065}, {"filename": "/assets/Levels/PFS_peace.xml", "start": 39333065, "end": 39354022}, {"filename": "/assets/Levels/PFS_youve_got_mail.png", "start": 39354022, "end": 39358151}, {"filename": "/assets/Levels/PFS_youve_got_mail.xml", "start": 39358151, "end": 39376632}, {"filename": "/assets/Levels/Right_On_Track.png", "start": 39376632, "end": 39377136}, {"filename": "/assets/Levels/Right_On_Track.xml", "start": 39377136, "end": 39401785}, {"filename": "/assets/Levels/S3_SARAS_LEVEL.png", "start": 39401785, "end": 39405500}, {"filename": "/assets/Levels/S3_SARAS_LEVEL.xml", "start": 39405500, "end": 39415849}, {"filename": "/assets/Levels/Shoots_and_Spirals.png", "start": 39415849, "end": 39416594}, {"filename": "/assets/Levels/Shoots_and_Spirals.xml", "start": 39416594, "end": 39427494}, {"filename": "/assets/Levels/TEST.png", "start": 39427494, "end": 39428017}, {"filename": "/assets/Levels/TEST.xml", "start": 39428017, "end": 39431393}, {"filename": "/assets/Levels/UPS_AND_DOWNS.png", "start": 39431393, "end": 39435030}, {"filename": "/assets/Levels/UPS_AND_DOWNS.xml", "start": 39435030, "end": 39486189}, {"filename": "/assets/Levels/Vacuum_Bridge.png", "start": 39486189, "end": 39487425}, {"filename": "/assets/Levels/Vacuum_Bridge.xml", "start": 39487425, "end": 39510242}, {"filename": "/assets/Levels/Vacuum_Tutorial.png", "start": 39510242, "end": 39510934}, {"filename": "/assets/Levels/Vacuum_Tutorial.xml", "start": 39510934, "end": 39528919}, {"filename": "/assets/Levels/Volcano2.png", "start": 39528919, "end": 39532821}, {"filename": "/assets/Levels/Volcano2.xml", "start": 39532821, "end": 39563452}, {"filename": "/assets/Levels/W001S_Sweat_the_Small_Stuff.png", "start": 39563452, "end": 39567966}, {"filename": "/assets/Levels/W001S_Sweat_the_Small_Stuff.xml", "start": 39567966, "end": 39583907}, {"filename": "/assets/Levels/W002S_Turkey_Baster.png", "start": 39583907, "end": 39587860}, {"filename": "/assets/Levels/W002S_Turkey_Baster.xml", "start": 39587860, "end": 39595989}, {"filename": "/assets/Levels/W003S_Lose_the_Ooze.png", "start": 39595989, "end": 39599959}, {"filename": "/assets/Levels/W003S_Lose_the_Ooze.xml", "start": 39599959, "end": 39620702}, {"filename": "/assets/Levels/W004S_Lowered_Expectations.png", "start": 39620702, "end": 39624810}, {"filename": "/assets/Levels/W004S_Lowered_Expectations.xml", "start": 39624810, "end": 39652158}, {"filename": "/assets/Levels/W005S_We_All_Scream_for_Iced_Steam.png", "start": 39652158, "end": 39656376}, {"filename": "/assets/Levels/W005S_We_All_Scream_for_Iced_Steam.xml", "start": 39656376, "end": 39669611}, {"filename": "/assets/Levels/W006S_Dirty_Algae.png", "start": 39669611, "end": 39673890}, {"filename": "/assets/Levels/W006S_Dirty_Algae.xml", "start": 39673890, "end": 39688715}, {"filename": "/assets/Levels/W007S_Down_the_Chimney.png", "start": 39688715, "end": 39692869}, {"filename": "/assets/Levels/W007S_Down_the_Chimney.xml", "start": 39692869, "end": 39702780}, {"filename": "/assets/Levels/W008S_MidNight_Stroke.png", "start": 39702780, "end": 39706770}, {"filename": "/assets/Levels/W008S_MidNight_Stroke.xml", "start": 39706770, "end": 39722694}, {"filename": "/assets/Levels/W009S_Intersection.png", "start": 39722694, "end": 39727300}, {"filename": "/assets/Levels/W009S_Intersection.xml", "start": 39727300, "end": 39732216}, {"filename": "/assets/Levels/W010S_Ooze_and_Aahs.png", "start": 39732216, "end": 39736493}, {"filename": "/assets/Levels/W010S_Ooze_and_Aahs.xml", "start": 39736493, "end": 39749374}, {"filename": "/assets/Levels/W011S_Send_It_Through.png", "start": 39749374, "end": 39753969}, {"filename": "/assets/Levels/W011S_Send_It_Through.xml", "start": 39753969, "end": 39772816}, {"filename": "/assets/Levels/W014C_Lucky_New_Year.png", "start": 39772816, "end": 39776918}, {"filename": "/assets/Levels/W014C_Lucky_New_Year.xml", "start": 39776918, "end": 39813315}, {"filename": "/assets/Levels/Y-No-Bonus.png", "start": 39813315, "end": 39813807}, {"filename": "/assets/Levels/Y-No-Bonus.xml", "start": 39813807, "end": 39827051}, {"filename": "/assets/Levels/_level_properties_doc.txt", "start": 39827051, "end": 39834919}, {"filename": "/assets/Levels/_seb_test_3_mystery.png", "start": 39834919, "end": 39838011}, {"filename": "/assets/Levels/_seb_test_3_mystery.xml", "start": 39838011, "end": 39838984}, {"filename": "/assets/Levels/a_cleaner_approach.png", "start": 39838984, "end": 39839581}, {"filename": "/assets/Levels/a_cleaner_approach.xml", "start": 39839581, "end": 39847945}, {"filename": "/assets/Levels/a_race_to_the_finish.png", "start": 39847945, "end": 39848664}, {"filename": "/assets/Levels/a_race_to_the_finish.xml", "start": 39848664, "end": 39859982}, {"filename": "/assets/Levels/across_the_bridge.png", "start": 39859982, "end": 39860449}, {"filename": "/assets/Levels/across_the_bridge.xml", "start": 39860449, "end": 39876763}, {"filename": "/assets/Levels/agent_p.png", "start": 39876763, "end": 39877319}, {"filename": "/assets/Levels/agent_p.xml", "start": 39877319, "end": 39903875}, {"filename": "/assets/Levels/algae_circle.png", "start": 39903875, "end": 39904802}, {"filename": "/assets/Levels/algae_circle.xml", "start": 39904802, "end": 39905916}, {"filename": "/assets/Levels/algae_race.png", "start": 39905916, "end": 39906801}, {"filename": "/assets/Levels/algae_race.xml", "start": 39906801, "end": 39910359}, {"filename": "/assets/Levels/algae_tunnel.png", "start": 39910359, "end": 39910966}, {"filename": "/assets/Levels/algae_tunnel.xml", "start": 39910966, "end": 39912928}, {"filename": "/assets/Levels/alignment_issues.png", "start": 39912928, "end": 39913554}, {"filename": "/assets/Levels/alignment_issues.xml", "start": 39913554, "end": 39921321}, {"filename": "/assets/Levels/all_green_lights.png", "start": 39921321, "end": 39921995}, {"filename": "/assets/Levels/all_green_lights.xml", "start": 39921995, "end": 39937332}, {"filename": "/assets/Levels/all_is_needed.png", "start": 39937332, "end": 39938020}, {"filename": "/assets/Levels/all_is_needed.xml", "start": 39938020, "end": 39950234}, {"filename": "/assets/Levels/alley_oop.png", "start": 39950234, "end": 39951127}, {"filename": "/assets/Levels/alley_oop.xml", "start": 39951127, "end": 39959001}, {"filename": "/assets/Levels/allie1lev01_feeling_steamy.png", "start": 39959001, "end": 39963078}, {"filename": "/assets/Levels/allie1lev01_feeling_steamy.xml", "start": 39963078, "end": 39966804}, {"filename": "/assets/Levels/allie1lev01_up_we_go.png", "start": 39966804, "end": 39970863}, {"filename": "/assets/Levels/allie1lev01_up_we_go.xml", "start": 39970863, "end": 39974589}, {"filename": "/assets/Levels/allie1lev02_crossing_steams.png", "start": 39974589, "end": 39978658}, {"filename": "/assets/Levels/allie1lev02_crossing_steams.xml", "start": 39978658, "end": 39992905}, {"filename": "/assets/Levels/allie1lev03_crossroads.png", "start": 39992905, "end": 39997151}, {"filename": "/assets/Levels/allie1lev03_crossroads.xml", "start": 39997151, "end": 40008951}, {"filename": "/assets/Levels/allie1lev03_pathfinder.png", "start": 40008951, "end": 40013153}, {"filename": "/assets/Levels/allie1lev03_pathfinder.xml", "start": 40013153, "end": 40024953}, {"filename": "/assets/Levels/allie1lev04_boiler_room.png", "start": 40024953, "end": 40029078}, {"filename": "/assets/Levels/allie1lev04_boiler_room.xml", "start": 40029078, "end": 40043272}, {"filename": "/assets/Levels/allie1lev04_fire_the_furnace.png", "start": 40043272, "end": 40047382}, {"filename": "/assets/Levels/allie1lev04_fire_the_furnace.xml", "start": 40047382, "end": 40061581}, {"filename": "/assets/Levels/allie1lev05_burning_hot_coals.png", "start": 40061581, "end": 40065273}, {"filename": "/assets/Levels/allie1lev05_burning_hot_coals.xml", "start": 40065273, "end": 40081515}, {"filename": "/assets/Levels/allie1lev05_down_is_up.png", "start": 40081515, "end": 40085212}, {"filename": "/assets/Levels/allie1lev05_down_is_up.xml", "start": 40085212, "end": 40101454}, {"filename": "/assets/Levels/allie1lev06_ice_to_steam_you.png", "start": 40101454, "end": 40105205}, {"filename": "/assets/Levels/allie1lev06_ice_to_steam_you.xml", "start": 40105205, "end": 40110072}, {"filename": "/assets/Levels/allie1lev06_precipitation.png", "start": 40110072, "end": 40113801}, {"filename": "/assets/Levels/allie1lev06_precipitation.xml", "start": 40113801, "end": 40118667}, {"filename": "/assets/Levels/allie1lev07_chimney.png", "start": 40118667, "end": 40122725}, {"filename": "/assets/Levels/allie1lev07_chimney.xml", "start": 40122725, "end": 40130667}, {"filename": "/assets/Levels/allie1lev07_swimmin_holes.png", "start": 40130667, "end": 40134723}, {"filename": "/assets/Levels/allie1lev07_swimmin_holes.xml", "start": 40134723, "end": 40143675}, {"filename": "/assets/Levels/allie1lev08_icing_down.png", "start": 40143675, "end": 40147835}, {"filename": "/assets/Levels/allie1lev08_icing_down.xml", "start": 40147835, "end": 40163755}, {"filename": "/assets/Levels/allie1lev08_series_of_tubes.png", "start": 40163755, "end": 40167967}, {"filename": "/assets/Levels/allie1lev08_series_of_tubes.xml", "start": 40167967, "end": 40184140}, {"filename": "/assets/Levels/allie1lev09_fan_with_a_plan.png", "start": 40184140, "end": 40187669}, {"filename": "/assets/Levels/allie1lev09_fan_with_a_plan.xml", "start": 40187669, "end": 40194268}, {"filename": "/assets/Levels/allie1lev10_ride_the_winds.png", "start": 40194268, "end": 40198118}, {"filename": "/assets/Levels/allie1lev10_ride_the_winds.xml", "start": 40198118, "end": 40202500}, {"filename": "/assets/Levels/allie1lev10_steam_guidance.png", "start": 40202500, "end": 40206348}, {"filename": "/assets/Levels/allie1lev10_steam_guidance.xml", "start": 40206348, "end": 40210730}, {"filename": "/assets/Levels/allie1lev11_fan_forced.png", "start": 40210730, "end": 40214622}, {"filename": "/assets/Levels/allie1lev11_fan_forced.xml", "start": 40214622, "end": 40217958}, {"filename": "/assets/Levels/allie1lev11_turn_it_up.png", "start": 40217958, "end": 40221869}, {"filename": "/assets/Levels/allie1lev11_turn_it_up.xml", "start": 40221869, "end": 40225378}, {"filename": "/assets/Levels/allie1lev12_waterfall.png", "start": 40225378, "end": 40229506}, {"filename": "/assets/Levels/allie1lev12_waterfall.xml", "start": 40229506, "end": 40234742}, {"filename": "/assets/Levels/allie1lev12_white_water_rapids.png", "start": 40234742, "end": 40238878}, {"filename": "/assets/Levels/allie1lev12_white_water_rapids.xml", "start": 40238878, "end": 40244114}, {"filename": "/assets/Levels/allie1lev13_crystal_cavern.png", "start": 40244114, "end": 40247999}, {"filename": "/assets/Levels/allie1lev13_crystal_cavern.xml", "start": 40247999, "end": 40257146}, {"filename": "/assets/Levels/allie1lev13_ice_cavern.png", "start": 40257146, "end": 40261044}, {"filename": "/assets/Levels/allie1lev13_ice_cavern.xml", "start": 40261044, "end": 40270109}, {"filename": "/assets/Levels/allie1lev14_a_touch_of_steam.png", "start": 40270109, "end": 40273873}, {"filename": "/assets/Levels/allie1lev14_a_touch_of_steam.xml", "start": 40273873, "end": 40288285}, {"filename": "/assets/Levels/allie1lev15_bbq_grill.png", "start": 40288285, "end": 40292124}, {"filename": "/assets/Levels/allie1lev15_bbq_grill.xml", "start": 40292124, "end": 40296341}, {"filename": "/assets/Levels/allie1lev16_ski_slope.png", "start": 40296341, "end": 40299981}, {"filename": "/assets/Levels/allie1lev16_ski_slope.xml", "start": 40299981, "end": 40306457}, {"filename": "/assets/Levels/allie1lev16_total_conversion.png", "start": 40306457, "end": 40310098}, {"filename": "/assets/Levels/allie1lev16_total_conversion.xml", "start": 40310098, "end": 40316495}, {"filename": "/assets/Levels/allie1lev17_chilly_dogs.png", "start": 40316495, "end": 40320464}, {"filename": "/assets/Levels/allie1lev17_chilly_dogs.xml", "start": 40320464, "end": 40334500}, {"filename": "/assets/Levels/allie1lev17_ice_clusters.png", "start": 40334500, "end": 40338479}, {"filename": "/assets/Levels/allie1lev17_ice_clusters.xml", "start": 40338479, "end": 40352214}, {"filename": "/assets/Levels/allie1lev18_all_together_now.png", "start": 40352214, "end": 40356039}, {"filename": "/assets/Levels/allie1lev18_all_together_now.xml", "start": 40356039, "end": 40371980}, {"filename": "/assets/Levels/allie1lev18_switching_sides.png", "start": 40371980, "end": 40375812}, {"filename": "/assets/Levels/allie1lev18_switching_sides.xml", "start": 40375812, "end": 40391753}, {"filename": "/assets/Levels/allie1lev19_fan_tastic.png", "start": 40391753, "end": 40395797}, {"filename": "/assets/Levels/allie1lev19_fan_tastic.xml", "start": 40395797, "end": 40402379}, {"filename": "/assets/Levels/allie1lev19_flood_gate.png", "start": 40402379, "end": 40406411}, {"filename": "/assets/Levels/allie1lev19_flood_gate.xml", "start": 40406411, "end": 40413098}, {"filename": "/assets/Levels/allie1lev20_steam_blast.png", "start": 40413098, "end": 40416808}, {"filename": "/assets/Levels/allie1lev20_steam_blast.xml", "start": 40416808, "end": 40435642}, {"filename": "/assets/Levels/allie1lev20_wait_for_it.png", "start": 40435642, "end": 40439349}, {"filename": "/assets/Levels/allie1lev20_wait_for_it.xml", "start": 40439349, "end": 40458188}, {"filename": "/assets/Levels/allie2lev01_wheres_my_steam.png", "start": 40458188, "end": 40461828}, {"filename": "/assets/Levels/allie2lev01_wheres_my_steam.xml", "start": 40461828, "end": 40468700}, {"filename": "/assets/Levels/allie2lev02_purification.png", "start": 40468700, "end": 40472401}, {"filename": "/assets/Levels/allie2lev02_purification.xml", "start": 40472401, "end": 40479338}, {"filename": "/assets/Levels/allie2lev02_steam_cleaning.png", "start": 40479338, "end": 40482905}, {"filename": "/assets/Levels/allie2lev02_steam_cleaning.xml", "start": 40482905, "end": 40489109}, {"filename": "/assets/Levels/allie2lev03_break_on_through.png", "start": 40489109, "end": 40493013}, {"filename": "/assets/Levels/allie2lev03_break_on_through.xml", "start": 40493013, "end": 40499337}, {"filename": "/assets/Levels/allie2lev03_steam_trooper.png", "start": 40499337, "end": 40503237}, {"filename": "/assets/Levels/allie2lev03_steam_trooper.xml", "start": 40503237, "end": 40509565}, {"filename": "/assets/Levels/allie2lev03_tunnel_of_steam.png", "start": 40509565, "end": 40544874}, {"filename": "/assets/Levels/allie2lev03_tunnel_of_steam.xml", "start": 40544874, "end": 40549647}, {"filename": "/assets/Levels/allie2lev04_steamy_dodger.png", "start": 40549647, "end": 40553784}, {"filename": "/assets/Levels/allie2lev04_steamy_dodger.xml", "start": 40553784, "end": 40562401}, {"filename": "/assets/Levels/allie2lev04_wrapped_in_a_bow.png", "start": 40562401, "end": 40566595}, {"filename": "/assets/Levels/allie2lev04_wrapped_in_a_bow.xml", "start": 40566595, "end": 40575198}, {"filename": "/assets/Levels/allie2lev05_slide_puzzle.png", "start": 40575198, "end": 40579088}, {"filename": "/assets/Levels/allie2lev05_slide_puzzle.xml", "start": 40579088, "end": 40593863}, {"filename": "/assets/Levels/allie2lev05_tour_guides.png", "start": 40593863, "end": 40597751}, {"filename": "/assets/Levels/allie2lev05_tour_guides.xml", "start": 40597751, "end": 40612524}, {"filename": "/assets/Levels/allie2lev06_connect_em_up.png", "start": 40612524, "end": 40616196}, {"filename": "/assets/Levels/allie2lev06_connect_em_up.xml", "start": 40616196, "end": 40626761}, {"filename": "/assets/Levels/allie2lev06_mash_up.png", "start": 40626761, "end": 40630491}, {"filename": "/assets/Levels/allie2lev06_mash_up.xml", "start": 40630491, "end": 40638885}, {"filename": "/assets/Levels/allie2lev06_slam tilt.png", "start": 40638885, "end": 40642582}, {"filename": "/assets/Levels/allie2lev06_slam tilt.xml", "start": 40642582, "end": 40650899}, {"filename": "/assets/Levels/allie2lev06_slam_tilt.png", "start": 40650899, "end": 40654631}, {"filename": "/assets/Levels/allie2lev06_slam_tilt.xml", "start": 40654631, "end": 40662947}, {"filename": "/assets/Levels/allie2lev07_clear_the_way.png", "start": 40662947, "end": 40667150}, {"filename": "/assets/Levels/allie2lev07_clear_the_way.xml", "start": 40667150, "end": 40676559}, {"filename": "/assets/Levels/allie2lev07_clearing_the_way.png", "start": 40676559, "end": 40680713}, {"filename": "/assets/Levels/allie2lev07_clearing_the_way.xml", "start": 40680713, "end": 40689366}, {"filename": "/assets/Levels/allie2lev08_switch_and_move.png", "start": 40689366, "end": 40693005}, {"filename": "/assets/Levels/allie2lev08_switch_and_move.xml", "start": 40693005, "end": 40708863}, {"filename": "/assets/Levels/allie2lev08_switcharoo.png", "start": 40708863, "end": 40712505}, {"filename": "/assets/Levels/allie2lev08_switcharoo.xml", "start": 40712505, "end": 40728259}, {"filename": "/assets/Levels/allie2lev09_louvres.png", "start": 40728259, "end": 40763568}, {"filename": "/assets/Levels/allie2lev09_louvres.xml", "start": 40763568, "end": 40773122}, {"filename": "/assets/Levels/allie2lev09_making_the_rounds.png", "start": 40773122, "end": 40776981}, {"filename": "/assets/Levels/allie2lev09_making_the_rounds.xml", "start": 40776981, "end": 40787919}, {"filename": "/assets/Levels/allie2lev09_water_cycle.png", "start": 40787919, "end": 40791835}, {"filename": "/assets/Levels/allie2lev09_water_cycle.xml", "start": 40791835, "end": 40802692}, {"filename": "/assets/Levels/allie2lev10_keep_it_together.png", "start": 40802692, "end": 40806050}, {"filename": "/assets/Levels/allie2lev10_keep_it_together.xml", "start": 40806050, "end": 40824487}, {"filename": "/assets/Levels/allie2lev10_keep_your_guard_up_and_down.png", "start": 40824487, "end": 40828347}, {"filename": "/assets/Levels/allie2lev10_keep_your_guard_up_and_down.xml", "start": 40828347, "end": 40844144}, {"filename": "/assets/Levels/allie2lev10_not_just_digging_it.png", "start": 40844144, "end": 40847970}, {"filename": "/assets/Levels/allie2lev10_not_just_digging_it.xml", "start": 40847970, "end": 40864023}, {"filename": "/assets/Levels/allie2lev10_steam_tree.png", "start": 40864023, "end": 40867477}, {"filename": "/assets/Levels/allie2lev10_steam_tree.xml", "start": 40867477, "end": 40903861}, {"filename": "/assets/Levels/allie2lev11_inlet.png", "start": 40903861, "end": 40907618}, {"filename": "/assets/Levels/allie2lev11_inlet.xml", "start": 40907618, "end": 40921047}, {"filename": "/assets/Levels/allie2lev11_just_passing_through.png", "start": 40921047, "end": 40924820}, {"filename": "/assets/Levels/allie2lev11_just_passing_through.xml", "start": 40924820, "end": 40939512}, {"filename": "/assets/Levels/allie2lev11_order_up.png", "start": 40939512, "end": 40943171}, {"filename": "/assets/Levels/allie2lev11_order_up.xml", "start": 40943171, "end": 40948648}, {"filename": "/assets/Levels/allie2lev12_on_the_breeze.png", "start": 40948648, "end": 40952448}, {"filename": "/assets/Levels/allie2lev12_on_the_breeze.xml", "start": 40952448, "end": 40958189}, {"filename": "/assets/Levels/allie2lev12_order_up.png", "start": 40958189, "end": 40961993}, {"filename": "/assets/Levels/allie2lev12_order_up.xml", "start": 40961993, "end": 40967735}, {"filename": "/assets/Levels/allie2lev12_spouting_off.png", "start": 40967735, "end": 40971207}, {"filename": "/assets/Levels/allie2lev12_spouting_off.xml", "start": 40971207, "end": 40990343}, {"filename": "/assets/Levels/allie2lev13_hydraulic_lift.png", "start": 40990343, "end": 40993847}, {"filename": "/assets/Levels/allie2lev13_hydraulic_lift.xml", "start": 40993847, "end": 41007372}, {"filename": "/assets/Levels/allie2lev13_round_the_bend.png", "start": 41007372, "end": 41011319}, {"filename": "/assets/Levels/allie2lev13_round_the_bend.xml", "start": 41011319, "end": 41015513}, {"filename": "/assets/Levels/allie2lev13_wet_floor.png", "start": 41015513, "end": 41019453}, {"filename": "/assets/Levels/allie2lev13_wet_floor.xml", "start": 41019453, "end": 41023641}, {"filename": "/assets/Levels/allie2lev14_meltdown.png", "start": 41023641, "end": 41027351}, {"filename": "/assets/Levels/allie2lev14_meltdown.xml", "start": 41027351, "end": 41047906}, {"filename": "/assets/Levels/allie2lev14_spouting_off.png", "start": 41047906, "end": 41051608}, {"filename": "/assets/Levels/allie2lev14_spouting_off.xml", "start": 41051608, "end": 41072412}, {"filename": "/assets/Levels/allie2lev14_wet_floor.png", "start": 41072412, "end": 41107721}, {"filename": "/assets/Levels/allie2lev14_wet_floor.xml", "start": 41107721, "end": 41116048}, {"filename": "/assets/Levels/allie2lev15_hydraulic_lift.png", "start": 41116048, "end": 41119977}, {"filename": "/assets/Levels/allie2lev15_hydraulic_lift.xml", "start": 41119977, "end": 41140246}, {"filename": "/assets/Levels/allie2lev15_water_cycle.png", "start": 41140246, "end": 41144118}, {"filename": "/assets/Levels/allie2lev15_water_cycle.xml", "start": 41144118, "end": 41152441}, {"filename": "/assets/Levels/allie2lev16_connect_em_up.png", "start": 41152441, "end": 41156303}, {"filename": "/assets/Levels/allie2lev16_connect_em_up.xml", "start": 41156303, "end": 41170664}, {"filename": "/assets/Levels/allie2lev16_growing_protection.png", "start": 41170664, "end": 41174556}, {"filename": "/assets/Levels/allie2lev16_growing_protection.xml", "start": 41174556, "end": 41187906}, {"filename": "/assets/Levels/allie2lev16_track_and_field.png", "start": 41187906, "end": 41191904}, {"filename": "/assets/Levels/allie2lev16_track_and_field.xml", "start": 41191904, "end": 41207065}, {"filename": "/assets/Levels/allie2lev17_growing_protection.png", "start": 41207065, "end": 41210952}, {"filename": "/assets/Levels/allie2lev17_growing_protection.xml", "start": 41210952, "end": 41224312}, {"filename": "/assets/Levels/allie2lev17_inlet.png", "start": 41224312, "end": 41227901}, {"filename": "/assets/Levels/allie2lev17_inlet.xml", "start": 41227901, "end": 41238208}, {"filename": "/assets/Levels/allie2lev17_sliding_guardian.png", "start": 41238208, "end": 41241986}, {"filename": "/assets/Levels/allie2lev17_sliding_guardian.xml", "start": 41241986, "end": 41257604}, {"filename": "/assets/Levels/allie2lev18_portcullis.png", "start": 41257604, "end": 41261551}, {"filename": "/assets/Levels/allie2lev18_portcullis.xml", "start": 41261551, "end": 41271278}, {"filename": "/assets/Levels/allie2lev19_growing_guardian.png", "start": 41271278, "end": 41275344}, {"filename": "/assets/Levels/allie2lev19_growing_guardian.xml", "start": 41275344, "end": 41288916}, {"filename": "/assets/Levels/allie2lev19_growing_protection.png", "start": 41288916, "end": 41293043}, {"filename": "/assets/Levels/allie2lev19_growing_protection.xml", "start": 41293043, "end": 41306979}, {"filename": "/assets/Levels/allie2lev19_pendulum.png", "start": 41306979, "end": 41311012}, {"filename": "/assets/Levels/allie2lev19_pendulum.xml", "start": 41311012, "end": 41324481}, {"filename": "/assets/Levels/allie2lev19_sliding_guardian.png", "start": 41324481, "end": 41328134}, {"filename": "/assets/Levels/allie2lev19_sliding_guardian.xml", "start": 41328134, "end": 41343751}, {"filename": "/assets/Levels/allie2lev20_steam_and_crosses.png", "start": 41343751, "end": 41347593}, {"filename": "/assets/Levels/allie2lev20_steam_and_crosses.xml", "start": 41347593, "end": 41353879}, {"filename": "/assets/Levels/allie2lev20_tic_tac_toe.png", "start": 41353879, "end": 41357733}, {"filename": "/assets/Levels/allie2lev20_tic_tac_toe.xml", "start": 41357733, "end": 41364098}, {"filename": "/assets/Levels/allie3lev01_paths_of_mine.png", "start": 41364098, "end": 41367894}, {"filename": "/assets/Levels/allie3lev01_paths_of_mine.xml", "start": 41367894, "end": 41373565}, {"filename": "/assets/Levels/allie3lev02_u_bend.png", "start": 41373565, "end": 41377388}, {"filename": "/assets/Levels/allie3lev02_u_bend.xml", "start": 41377388, "end": 41384124}, {"filename": "/assets/Levels/allie3lev03_blow_your_mine.png", "start": 41384124, "end": 41388202}, {"filename": "/assets/Levels/allie3lev03_blow_your_mine.xml", "start": 41388202, "end": 41393703}, {"filename": "/assets/Levels/allie3lev04_valley_of_evil.png", "start": 41393703, "end": 41397759}, {"filename": "/assets/Levels/allie3lev04_valley_of_evil.xml", "start": 41397759, "end": 41409997}, {"filename": "/assets/Levels/allie3lev05_open_and_shut.png", "start": 41409997, "end": 41414482}, {"filename": "/assets/Levels/allie3lev05_open_and_shut.xml", "start": 41414482, "end": 41423274}, {"filename": "/assets/Levels/allie3lev06_winds_of_change.png", "start": 41423274, "end": 41427114}, {"filename": "/assets/Levels/allie3lev06_winds_of_change.xml", "start": 41427114, "end": 41436636}, {"filename": "/assets/Levels/allie3lev07_up_and_at_them.png", "start": 41436636, "end": 41440959}, {"filename": "/assets/Levels/allie3lev07_up_and_at_them.xml", "start": 41440959, "end": 41455275}, {"filename": "/assets/Levels/allie3lev08_release_the_balloons.png", "start": 41455275, "end": 41459339}, {"filename": "/assets/Levels/allie3lev08_release_the_balloons.xml", "start": 41459339, "end": 41474043}, {"filename": "/assets/Levels/allie3lev09_fan_boy.png", "start": 41474043, "end": 41477579}, {"filename": "/assets/Levels/allie3lev09_fan_boy.xml", "start": 41477579, "end": 41493679}, {"filename": "/assets/Levels/allie3lev10_dont_burst_your_bubble.png", "start": 41493679, "end": 41497414}, {"filename": "/assets/Levels/allie3lev10_dont_burst_your_bubble.xml", "start": 41497414, "end": 41517344}, {"filename": "/assets/Levels/allie3lev11_destructive_interference.png", "start": 41517344, "end": 41519148}, {"filename": "/assets/Levels/allie3lev11_destructive_interference.xml", "start": 41519148, "end": 41535715}, {"filename": "/assets/Levels/allie3lev12_air_trigger.png", "start": 41535715, "end": 41539539}, {"filename": "/assets/Levels/allie3lev12_air_trigger.xml", "start": 41539539, "end": 41558287}, {"filename": "/assets/Levels/allie3lev13_do_not_touch.png", "start": 41558287, "end": 41562163}, {"filename": "/assets/Levels/allie3lev13_do_not_touch.xml", "start": 41562163, "end": 41577150}, {"filename": "/assets/Levels/allie3lev14_collision_course.png", "start": 41577150, "end": 41581063}, {"filename": "/assets/Levels/allie3lev14_collision_course.xml", "start": 41581063, "end": 41591288}, {"filename": "/assets/Levels/allie3lev15_snapback.png", "start": 41591288, "end": 41595254}, {"filename": "/assets/Levels/allie3lev15_snapback.xml", "start": 41595254, "end": 41612473}, {"filename": "/assets/Levels/allie3lev16_air_lock.png", "start": 41612473, "end": 41616360}, {"filename": "/assets/Levels/allie3lev16_air_lock.xml", "start": 41616360, "end": 41626320}, {"filename": "/assets/Levels/allie3lev17_look_both_ways.png", "start": 41626320, "end": 41630392}, {"filename": "/assets/Levels/allie3lev17_look_both_ways.xml", "start": 41630392, "end": 41651529}, {"filename": "/assets/Levels/allie3lev18_up_up_and_away.png", "start": 41651529, "end": 41655983}, {"filename": "/assets/Levels/allie3lev18_up_up_and_away.xml", "start": 41655983, "end": 41678488}, {"filename": "/assets/Levels/allie3lev19_time_bomb.png", "start": 41678488, "end": 41682260}, {"filename": "/assets/Levels/allie3lev19_time_bomb.xml", "start": 41682260, "end": 41712421}, {"filename": "/assets/Levels/allie3lev20_ride_the_rapids.png", "start": 41712421, "end": 41716326}, {"filename": "/assets/Levels/allie3lev20_ride_the_rapids.xml", "start": 41716326, "end": 41740354}, {"filename": "/assets/Levels/allie4lev01_switching_sides.png", "start": 41740354, "end": 41744015}, {"filename": "/assets/Levels/allie4lev01_switching_sides.xml", "start": 41744015, "end": 41762406}, {"filename": "/assets/Levels/allie4lev02_together_as_one.png", "start": 41762406, "end": 41766355}, {"filename": "/assets/Levels/allie4lev02_together_as_one.xml", "start": 41766355, "end": 41790177}, {"filename": "/assets/Levels/allie4lev03_take_the_plunge.png", "start": 41790177, "end": 41794048}, {"filename": "/assets/Levels/allie4lev03_take_the_plunge.xml", "start": 41794048, "end": 41803583}, {"filename": "/assets/Levels/allie4lev04_in_the_nick_of_slime.png", "start": 41803583, "end": 41807518}, {"filename": "/assets/Levels/allie4lev04_in_the_nick_of_slime.xml", "start": 41807518, "end": 41819310}, {"filename": "/assets/Levels/allie4lev05_boom_shake_the_room.png", "start": 41819310, "end": 41823704}, {"filename": "/assets/Levels/allie4lev05_boom_shake_the_room.xml", "start": 41823704, "end": 41841637}, {"filename": "/assets/Levels/allie4lev06_together_at_blast.png", "start": 41841637, "end": 41845569}, {"filename": "/assets/Levels/allie4lev06_together_at_blast.xml", "start": 41845569, "end": 41861555}, {"filename": "/assets/Levels/allie4lev07_on_the_rise.png", "start": 41861555, "end": 41865430}, {"filename": "/assets/Levels/allie4lev07_on_the_rise.xml", "start": 41865430, "end": 41885378}, {"filename": "/assets/Levels/allie4lev08_ready_to_rock.png", "start": 41885378, "end": 41889216}, {"filename": "/assets/Levels/allie4lev08_ready_to_rock.xml", "start": 41889216, "end": 41903007}, {"filename": "/assets/Levels/allie4lev09_blow_the_man_down.png", "start": 41903007, "end": 41906840}, {"filename": "/assets/Levels/allie4lev09_blow_the_man_down.xml", "start": 41906840, "end": 41920006}, {"filename": "/assets/Levels/allie4lev10_race_against_slime.png", "start": 41920006, "end": 41924456}, {"filename": "/assets/Levels/allie4lev10_race_against_slime.xml", "start": 41924456, "end": 41941573}, {"filename": "/assets/Levels/allie4lev11_catching_up.png", "start": 41941573, "end": 41945504}, {"filename": "/assets/Levels/allie4lev11_catching_up.xml", "start": 41945504, "end": 41966364}, {"filename": "/assets/Levels/allie4lev12_one_good_turn_deserves_another.png", "start": 41966364, "end": 41970283}, {"filename": "/assets/Levels/allie4lev12_one_good_turn_deserves_another.xml", "start": 41970283, "end": 41992286}, {"filename": "/assets/Levels/allie4lev13_balloon_over_troubled_borders.png", "start": 41992286, "end": 41995965}, {"filename": "/assets/Levels/allie4lev13_balloon_over_troubled_borders.xml", "start": 41995965, "end": 42005005}, {"filename": "/assets/Levels/allie4lev14_a_coal_out_of_reach.png", "start": 42005005, "end": 42008788}, {"filename": "/assets/Levels/allie4lev14_a_coal_out_of_reach.xml", "start": 42008788, "end": 42024746}, {"filename": "/assets/Levels/allie4lev15_ph_start_the_clock.xml", "start": 42024746, "end": 42052745}, {"filename": "/assets/Levels/allie4lev15_start_the_clock.png", "start": 42052745, "end": 42056550}, {"filename": "/assets/Levels/allie4lev15_start_the_clock.xml", "start": 42056550, "end": 42084549}, {"filename": "/assets/Levels/allie4lev16_spouts_and_ladders.png", "start": 42084549, "end": 42089032}, {"filename": "/assets/Levels/allie4lev16_spouts_and_ladders.xml", "start": 42089032, "end": 42108129}, {"filename": "/assets/Levels/allie4lev17_one_way_or_another.png", "start": 42108129, "end": 42111999}, {"filename": "/assets/Levels/allie4lev17_one_way_or_another.xml", "start": 42111999, "end": 42135913}, {"filename": "/assets/Levels/allie4lev18_commuters_nightmare.png", "start": 42135913, "end": 42139685}, {"filename": "/assets/Levels/allie4lev18_commuters_nightmare.xml", "start": 42139685, "end": 42179496}, {"filename": "/assets/Levels/allie4lev19_rise_to_the_middle.png", "start": 42179496, "end": 42183446}, {"filename": "/assets/Levels/allie4lev19_rise_to_the_middle.xml", "start": 42183446, "end": 42214376}, {"filename": "/assets/Levels/allie4lev20_smells_like_steam_spirit.png", "start": 42214376, "end": 42218451}, {"filename": "/assets/Levels/allie4lev20_smells_like_steam_spirit.xml", "start": 42218451, "end": 42255442}, {"filename": "/assets/Levels/allie_bonus_checkerboard.png", "start": 42255442, "end": 42259102}, {"filename": "/assets/Levels/allie_bonus_checkerboard.xml", "start": 42259102, "end": 42260399}, {"filename": "/assets/Levels/allie_bonus_cold_shoulder.png", "start": 42260399, "end": 42263887}, {"filename": "/assets/Levels/allie_bonus_cold_shoulder.xml", "start": 42263887, "end": 42282265}, {"filename": "/assets/Levels/allie_bonus_drilling_for_steam.png", "start": 42282265, "end": 42285816}, {"filename": "/assets/Levels/allie_bonus_drilling_for_steam.xml", "start": 42285816, "end": 42291607}, {"filename": "/assets/Levels/allie_bonus_left_brain_right_brain.png", "start": 42291607, "end": 42295201}, {"filename": "/assets/Levels/allie_bonus_left_brain_right_brain.xml", "start": 42295201, "end": 42300316}, {"filename": "/assets/Levels/allie_bonus_mystery_burrow.png", "start": 42300316, "end": 42304323}, {"filename": "/assets/Levels/allie_bonus_mystery_burrow.xml", "start": 42304323, "end": 42305621}, {"filename": "/assets/Levels/allie_bonus_paths_we_break.png", "start": 42305621, "end": 42309424}, {"filename": "/assets/Levels/allie_bonus_paths_we_break.xml", "start": 42309424, "end": 42310723}, {"filename": "/assets/Levels/allie_bonus_team_effort.png", "start": 42310723, "end": 42314321}, {"filename": "/assets/Levels/allie_bonus_team_effort.xml", "start": 42314321, "end": 42317698}, {"filename": "/assets/Levels/allie_bonus_trick_track.png", "start": 42317698, "end": 42321311}, {"filename": "/assets/Levels/allie_bonus_trick_track.xml", "start": 42321311, "end": 42327792}, {"filename": "/assets/Levels/allie_secret_egg_in_spoon.png", "start": 42327792, "end": 42331279}, {"filename": "/assets/Levels/allie_secret_egg_in_spoon.xml", "start": 42331279, "end": 42356476}, {"filename": "/assets/Levels/allie_secret_quack_shot.png", "start": 42356476, "end": 42359911}, {"filename": "/assets/Levels/allie_secret_quack_shot.xml", "start": 42359911, "end": 42465358}, {"filename": "/assets/Levels/another_castle.png", "start": 42465358, "end": 42466430}, {"filename": "/assets/Levels/another_castle.xml", "start": 42466430, "end": 42474699}, {"filename": "/assets/Levels/aqua_portals.png", "start": 42474699, "end": 42475266}, {"filename": "/assets/Levels/aqua_portals.xml", "start": 42475266, "end": 42489085}, {"filename": "/assets/Levels/aqua_tool.png", "start": 42489085, "end": 42490029}, {"filename": "/assets/Levels/aqua_tool.xml", "start": 42490029, "end": 42504132}, {"filename": "/assets/Levels/around_the_block.png", "start": 42504132, "end": 42504725}, {"filename": "/assets/Levels/around_the_block.xml", "start": 42504725, "end": 42511969}, {"filename": "/assets/Levels/around_the_bomb.png", "start": 42511969, "end": 42512434}, {"filename": "/assets/Levels/around_the_bomb.xml", "start": 42512434, "end": 42531029}, {"filename": "/assets/Levels/around_the_world.png", "start": 42531029, "end": 42532010}, {"filename": "/assets/Levels/around_the_world.xml", "start": 42532010, "end": 42542578}, {"filename": "/assets/Levels/b1_full_of_mud.png", "start": 42542578, "end": 42543373}, {"filename": "/assets/Levels/b1_full_of_mud.xml", "start": 42543373, "end": 42545794}, {"filename": "/assets/Levels/b2_dirt_divert.png", "start": 42545794, "end": 42546273}, {"filename": "/assets/Levels/b2_dirt_divert.xml", "start": 42546273, "end": 42552855}, {"filename": "/assets/Levels/balloon_bonus_2.png", "start": 42552855, "end": 42553409}, {"filename": "/assets/Levels/balloon_bonus_2.xml", "start": 42553409, "end": 42559094}, {"filename": "/assets/Levels/balloon_bridge.png", "start": 42559094, "end": 42559715}, {"filename": "/assets/Levels/balloon_bridge.xml", "start": 42559715, "end": 42572999}, {"filename": "/assets/Levels/balloon_catapult.png", "start": 42572999, "end": 42573667}, {"filename": "/assets/Levels/balloon_catapult.xml", "start": 42573667, "end": 42584040}, {"filename": "/assets/Levels/balloon_fountain.png", "start": 42584040, "end": 42584693}, {"filename": "/assets/Levels/balloon_fountain.xml", "start": 42584693, "end": 42603831}, {"filename": "/assets/Levels/balloon_intro.png", "start": 42603831, "end": 42604321}, {"filename": "/assets/Levels/balloon_intro.xml", "start": 42604321, "end": 42611367}, {"filename": "/assets/Levels/balloon_pinball.png", "start": 42611367, "end": 42611888}, {"filename": "/assets/Levels/balloon_pinball.xml", "start": 42611888, "end": 42634738}, {"filename": "/assets/Levels/bank_job.png", "start": 42634738, "end": 42635200}, {"filename": "/assets/Levels/bank_job.xml", "start": 42635200, "end": 42654500}, {"filename": "/assets/Levels/beehive.png", "start": 42654500, "end": 42654840}, {"filename": "/assets/Levels/beehive.xml", "start": 42654840, "end": 42664905}, {"filename": "/assets/Levels/below_the_bbq.png", "start": 42664905, "end": 42665542}, {"filename": "/assets/Levels/below_the_bbq.xml", "start": 42665542, "end": 42670058}, {"filename": "/assets/Levels/beware_the_bombs.png", "start": 42670058, "end": 42670641}, {"filename": "/assets/Levels/beware_the_bombs.xml", "start": 42670641, "end": 42675363}, {"filename": "/assets/Levels/big_bang.png", "start": 42675363, "end": 42675886}, {"filename": "/assets/Levels/big_bang.xml", "start": 42675886, "end": 42684337}, {"filename": "/assets/Levels/blow_the_roof_off.png", "start": 42684337, "end": 42684811}, {"filename": "/assets/Levels/blow_the_roof_off.xml", "start": 42684811, "end": 42701645}, {"filename": "/assets/Levels/bomb-aid.png", "start": 42701645, "end": 42702178}, {"filename": "/assets/Levels/bomb-aid.xml", "start": 42702178, "end": 42708464}, {"filename": "/assets/Levels/bomb_bonus.png", "start": 42708464, "end": 42708835}, {"filename": "/assets/Levels/bomb_bonus.xml", "start": 42708835, "end": 42711323}, {"filename": "/assets/Levels/bomb_chain.png", "start": 42711323, "end": 42711707}, {"filename": "/assets/Levels/bomb_chain.xml", "start": 42711707, "end": 42718964}, {"filename": "/assets/Levels/bomb_chain_FREE.png", "start": 42718964, "end": 42719348}, {"filename": "/assets/Levels/bomb_chain_FREE.xml", "start": 42719348, "end": 42726249}, {"filename": "/assets/Levels/bomb_it_up.png", "start": 42726249, "end": 42727150}, {"filename": "/assets/Levels/bomb_it_up.xml", "start": 42727150, "end": 42740273}, {"filename": "/assets/Levels/bombstick.png", "start": 42740273, "end": 42741149}, {"filename": "/assets/Levels/bombstick.xml", "start": 42741149, "end": 42746715}, {"filename": "/assets/Levels/bonus_maze.png", "start": 42746715, "end": 42747105}, {"filename": "/assets/Levels/bonus_maze.xml", "start": 42747105, "end": 42748217}, {"filename": "/assets/Levels/bonus_test.png", "start": 42748217, "end": 42748686}, {"filename": "/assets/Levels/bonus_test.xml", "start": 42748686, "end": 42749800}, {"filename": "/assets/Levels/booby_trap_staircase.png", "start": 42749800, "end": 42750359}, {"filename": "/assets/Levels/booby_trap_staircase.xml", "start": 42750359, "end": 42767521}, {"filename": "/assets/Levels/boom_boom.png", "start": 42767521, "end": 42768003}, {"filename": "/assets/Levels/boom_boom.xml", "start": 42768003, "end": 42772490}, {"filename": "/assets/Levels/boomstick.png", "start": 42772490, "end": 42772915}, {"filename": "/assets/Levels/boomstick.xml", "start": 42772915, "end": 42786537}, {"filename": "/assets/Levels/boxes.png", "start": 42786537, "end": 42787466}, {"filename": "/assets/Levels/boxes.xml", "start": 42787466, "end": 42792535}, {"filename": "/assets/Levels/bridge_breaker.png", "start": 42792535, "end": 42792990}, {"filename": "/assets/Levels/bridge_breaker.xml", "start": 42792990, "end": 42801760}, {"filename": "/assets/Levels/bridge_builder.png", "start": 42801760, "end": 42802225}, {"filename": "/assets/Levels/bridge_builder.xml", "start": 42802225, "end": 42808239}, {"filename": "/assets/Levels/build_and_tilt.png", "start": 42808239, "end": 42808473}, {"filename": "/assets/Levels/build_and_tilt.xml", "start": 42808473, "end": 42817092}, {"filename": "/assets/Levels/bunker.png", "start": 42817092, "end": 42817730}, {"filename": "/assets/Levels/bunker.xml", "start": 42817730, "end": 42825000}, {"filename": "/assets/Levels/can_you_take_me_higher.png", "start": 42825000, "end": 42825834}, {"filename": "/assets/Levels/can_you_take_me_higher.xml", "start": 42825834, "end": 42845933}, {"filename": "/assets/Levels/can_you_take_me_higher_FREE.png", "start": 42845933, "end": 42846767}, {"filename": "/assets/Levels/can_you_take_me_higher_FREE.xml", "start": 42846767, "end": 42866821}, {"filename": "/assets/Levels/catch_and_release.png", "start": 42866821, "end": 42867310}, {"filename": "/assets/Levels/catch_and_release.xml", "start": 42867310, "end": 42875935}, {"filename": "/assets/Levels/catch_me_if_you_can.png", "start": 42875935, "end": 42876443}, {"filename": "/assets/Levels/catch_me_if_you_can.xml", "start": 42876443, "end": 42882781}, {"filename": "/assets/Levels/catch_them_all.png", "start": 42882781, "end": 42883255}, {"filename": "/assets/Levels/catch_them_all.xml", "start": 42883255, "end": 42892578}, {"filename": "/assets/Levels/ceiling_catcher.png", "start": 42892578, "end": 42893212}, {"filename": "/assets/Levels/ceiling_catcher.xml", "start": 42893212, "end": 42901362}, {"filename": "/assets/Levels/change_directions.png", "start": 42901362, "end": 42901909}, {"filename": "/assets/Levels/change_directions.xml", "start": 42901909, "end": 42910038}, {"filename": "/assets/Levels/chimney.png", "start": 42910038, "end": 42910809}, {"filename": "/assets/Levels/chimney.xml", "start": 42910809, "end": 42917411}, {"filename": "/assets/Levels/chinese_water_catcher.png", "start": 42917411, "end": 42917809}, {"filename": "/assets/Levels/chinese_water_catcher.xml", "start": 42917809, "end": 42927609}, {"filename": "/assets/Levels/circus_ooze_BHVR.png", "start": 42927609, "end": 42928347}, {"filename": "/assets/Levels/circus_ooze_BHVR.xml", "start": 42928347, "end": 42949431}, {"filename": "/assets/Levels/clear_and_shoot.png", "start": 42949431, "end": 42949997}, {"filename": "/assets/Levels/clear_and_shoot.xml", "start": 42949997, "end": 42957832}, {"filename": "/assets/Levels/clearing_the_way.png", "start": 42957832, "end": 42958481}, {"filename": "/assets/Levels/clearing_the_way.xml", "start": 42958481, "end": 42968858}, {"filename": "/assets/Levels/closing_dry.png", "start": 42968858, "end": 42969278}, {"filename": "/assets/Levels/closing_dry.xml", "start": 42969278, "end": 42973612}, {"filename": "/assets/Levels/combinator.png", "start": 42973612, "end": 42974231}, {"filename": "/assets/Levels/combinator.xml", "start": 42974231, "end": 42980286}, {"filename": "/assets/Levels/contact.png", "start": 42980286, "end": 42980810}, {"filename": "/assets/Levels/contact.xml", "start": 42980810, "end": 42991042}, {"filename": "/assets/Levels/contained.png", "start": 42991042, "end": 42991749}, {"filename": "/assets/Levels/contained.xml", "start": 42991749, "end": 42995513}, {"filename": "/assets/Levels/controlled_thought-JOSE.png", "start": 42995513, "end": 42996116}, {"filename": "/assets/Levels/controlled_thought-JOSE.xml", "start": 42996116, "end": 43015289}, {"filename": "/assets/Levels/convergence_points.png", "start": 43015289, "end": 43016004}, {"filename": "/assets/Levels/convergence_points.xml", "start": 43016004, "end": 43035685}, {"filename": "/assets/Levels/conversion.png", "start": 43035685, "end": 43036291}, {"filename": "/assets/Levels/conversion.xml", "start": 43036291, "end": 43043011}, {"filename": "/assets/Levels/convert_em.png", "start": 43043011, "end": 43043475}, {"filename": "/assets/Levels/convert_em.xml", "start": 43043475, "end": 43047710}, {"filename": "/assets/Levels/converter_gate.png", "start": 43047710, "end": 43048368}, {"filename": "/assets/Levels/converter_gate.xml", "start": 43048368, "end": 43065571}, {"filename": "/assets/Levels/converter_intro.png", "start": 43065571, "end": 43066220}, {"filename": "/assets/Levels/converter_intro.xml", "start": 43066220, "end": 43078453}, {"filename": "/assets/Levels/converter_journey.png", "start": 43078453, "end": 43079379}, {"filename": "/assets/Levels/converter_journey.xml", "start": 43079379, "end": 43101429}, {"filename": "/assets/Levels/converter_journey_lite.png", "start": 43101429, "end": 43102354}, {"filename": "/assets/Levels/converter_journey_lite.xml", "start": 43102354, "end": 43120745}, {"filename": "/assets/Levels/cranky_secret_one_with_everything.png", "start": 43120745, "end": 43125146}, {"filename": "/assets/Levels/cranky_secret_one_with_everything.xml", "start": 43125146, "end": 43152645}, {"filename": "/assets/Levels/cross_the_streams.png", "start": 43152645, "end": 43153103}, {"filename": "/assets/Levels/cross_the_streams.xml", "start": 43153103, "end": 43161569}, {"filename": "/assets/Levels/crossing_the_river.png", "start": 43161569, "end": 43162550}, {"filename": "/assets/Levels/crossing_the_river.xml", "start": 43162550, "end": 43171655}, {"filename": "/assets/Levels/current_pool.png", "start": 43171655, "end": 43172333}, {"filename": "/assets/Levels/current_pool.xml", "start": 43172333, "end": 43178430}, {"filename": "/assets/Levels/curse_of_the_algae_beard.png", "start": 43178430, "end": 43178946}, {"filename": "/assets/Levels/curse_of_the_algae_beard.xml", "start": 43178946, "end": 43188457}, {"filename": "/assets/Levels/curse_of_the_algae_beard_FREE.png", "start": 43188457, "end": 43188973}, {"filename": "/assets/Levels/curse_of_the_algae_beard_FREE.xml", "start": 43188973, "end": 43198123}, {"filename": "/assets/Levels/cut_cut_cut.png", "start": 43198123, "end": 43198857}, {"filename": "/assets/Levels/cut_cut_cut.xml", "start": 43198857, "end": 43216292}, {"filename": "/assets/Levels/daddy_waterbucks.png", "start": 43216292, "end": 43216766}, {"filename": "/assets/Levels/daddy_waterbucks.xml", "start": 43216766, "end": 43232211}, {"filename": "/assets/Levels/dangerous_slope.png", "start": 43232211, "end": 43232767}, {"filename": "/assets/Levels/dangerous_slope.xml", "start": 43232767, "end": 43246592}, {"filename": "/assets/Levels/dantes_widows_peak.png", "start": 43246592, "end": 43247026}, {"filename": "/assets/Levels/dantes_widows_peak.xml", "start": 43247026, "end": 43264892}, {"filename": "/assets/Levels/death_blossom.png", "start": 43264892, "end": 43265497}, {"filename": "/assets/Levels/death_blossom.xml", "start": 43265497, "end": 43280430}, {"filename": "/assets/Levels/deep_dig.png", "start": 43280430, "end": 43281411}, {"filename": "/assets/Levels/deep_dig.xml", "start": 43281411, "end": 43286634}, {"filename": "/assets/Levels/deep_dig_FREE.png", "start": 43286634, "end": 43287615}, {"filename": "/assets/Levels/deep_dig_FREE.xml", "start": 43287615, "end": 43292883}, {"filename": "/assets/Levels/descent_into_mudness.png", "start": 43292883, "end": 43293827}, {"filename": "/assets/Levels/descent_into_mudness.xml", "start": 43293827, "end": 43299677}, {"filename": "/assets/Levels/dirty_fan.png", "start": 43299677, "end": 43300308}, {"filename": "/assets/Levels/dirty_fan.xml", "start": 43300308, "end": 43312915}, {"filename": "/assets/Levels/dirty_fan_FREE.png", "start": 43312915, "end": 43313546}, {"filename": "/assets/Levels/dirty_fan_FREE.xml", "start": 43313546, "end": 43322475}, {"filename": "/assets/Levels/dirty_water_and_algae.png", "start": 43322475, "end": 43323056}, {"filename": "/assets/Levels/dirty_water_and_algae.xml", "start": 43323056, "end": 43326392}, {"filename": "/assets/Levels/divert.png", "start": 43326392, "end": 43327730}, {"filename": "/assets/Levels/divert.xml", "start": 43327730, "end": 43333707}, {"filename": "/assets/Levels/divert_FREE.png", "start": 43333707, "end": 43335045}, {"filename": "/assets/Levels/divert_FREE.xml", "start": 43335045, "end": 43341067}, {"filename": "/assets/Levels/do_over.png", "start": 43341067, "end": 43341532}, {"filename": "/assets/Levels/do_over.xml", "start": 43341532, "end": 43351941}, {"filename": "/assets/Levels/donuts.png", "start": 43351941, "end": 43352622}, {"filename": "/assets/Levels/donuts.xml", "start": 43352622, "end": 43353741}, {"filename": "/assets/Levels/double_dipping.png", "start": 43353741, "end": 43354366}, {"filename": "/assets/Levels/double_dipping.xml", "start": 43354366, "end": 43370143}, {"filename": "/assets/Levels/double_door.png", "start": 43370143, "end": 43370650}, {"filename": "/assets/Levels/double_door.xml", "start": 43370650, "end": 43383250}, {"filename": "/assets/Levels/double_launch_redux.png", "start": 43383250, "end": 43383909}, {"filename": "/assets/Levels/double_launch_redux.xml", "start": 43383909, "end": 43396440}, {"filename": "/assets/Levels/downpour.png", "start": 43396440, "end": 43397128}, {"filename": "/assets/Levels/downpour.xml", "start": 43397128, "end": 43434556}, {"filename": "/assets/Levels/drain_and_drop.png", "start": 43434556, "end": 43435454}, {"filename": "/assets/Levels/drain_and_drop.xml", "start": 43435454, "end": 43454056}, {"filename": "/assets/Levels/drain_it_first.png", "start": 43454056, "end": 43454766}, {"filename": "/assets/Levels/drain_it_first.xml", "start": 43454766, "end": 43458710}, {"filename": "/assets/Levels/drip_drop_bam.png", "start": 43458710, "end": 43459370}, {"filename": "/assets/Levels/drip_drop_bam.xml", "start": 43459370, "end": 43474128}, {"filename": "/assets/Levels/drop_by_drop.png", "start": 43474128, "end": 43474792}, {"filename": "/assets/Levels/drop_by_drop.xml", "start": 43474792, "end": 43482216}, {"filename": "/assets/Levels/drop_it.png", "start": 43482216, "end": 43482732}, {"filename": "/assets/Levels/drop_it.xml", "start": 43482732, "end": 43483867}, {"filename": "/assets/Levels/dry_me_separate.png", "start": 43483867, "end": 43484312}, {"filename": "/assets/Levels/dry_me_separate.xml", "start": 43484312, "end": 43484931}, {"filename": "/assets/Levels/duck_invaders.png", "start": 43484931, "end": 43485259}, {"filename": "/assets/Levels/duck_invaders.xml", "start": 43485259, "end": 43515746}, {"filename": "/assets/Levels/dungeon_detective.png", "start": 43515746, "end": 43516305}, {"filename": "/assets/Levels/dungeon_detective.xml", "start": 43516305, "end": 43524902}, {"filename": "/assets/Levels/erosion.png", "start": 43524902, "end": 43525974}, {"filename": "/assets/Levels/erosion.xml", "start": 43525974, "end": 43544598}, {"filename": "/assets/Levels/evil_fan.png", "start": 43544598, "end": 43545168}, {"filename": "/assets/Levels/evil_fan.xml", "start": 43545168, "end": 43552883}, {"filename": "/assets/Levels/fan_divert.png", "start": 43552883, "end": 43553540}, {"filename": "/assets/Levels/fan_divert.xml", "start": 43553540, "end": 43556550}, {"filename": "/assets/Levels/fan_intro.png", "start": 43556550, "end": 43557101}, {"filename": "/assets/Levels/fan_intro.xml", "start": 43557101, "end": 43561962}, {"filename": "/assets/Levels/fanfare.png", "start": 43561962, "end": 43562553}, {"filename": "/assets/Levels/fanfare.xml", "start": 43562553, "end": 43581981}, {"filename": "/assets/Levels/feeling_steamy.png", "start": 43581981, "end": 43582338}, {"filename": "/assets/Levels/feeling_steamy.xml", "start": 43582338, "end": 43585372}, {"filename": "/assets/Levels/figure_8.png", "start": 43585372, "end": 43586143}, {"filename": "/assets/Levels/figure_8.xml", "start": 43586143, "end": 43599893}, {"filename": "/assets/Levels/finding_the_time.png", "start": 43599893, "end": 43600353}, {"filename": "/assets/Levels/finding_the_time.xml", "start": 43600353, "end": 43607697}, {"filename": "/assets/Levels/fire_extinguisher.png", "start": 43607697, "end": 43608336}, {"filename": "/assets/Levels/fire_extinguisher.xml", "start": 43608336, "end": 43630427}, {"filename": "/assets/Levels/fire_the_furnace.png", "start": 43630427, "end": 43630908}, {"filename": "/assets/Levels/fire_the_furnace.xml", "start": 43630908, "end": 43642846}, {"filename": "/assets/Levels/firin_mah_lazer.png", "start": 43642846, "end": 43643387}, {"filename": "/assets/Levels/firin_mah_lazer.xml", "start": 43643387, "end": 43668496}, {"filename": "/assets/Levels/first_dig.png", "start": 43668496, "end": 43668939}, {"filename": "/assets/Levels/first_dig.xml", "start": 43668939, "end": 43673858}, {"filename": "/assets/Levels/first_fan.png", "start": 43673858, "end": 43674292}, {"filename": "/assets/Levels/first_fan.xml", "start": 43674292, "end": 43684152}, {"filename": "/assets/Levels/first_momentary.png", "start": 43684152, "end": 43684776}, {"filename": "/assets/Levels/first_momentary.xml", "start": 43684776, "end": 43694267}, {"filename": "/assets/Levels/first_mud.png", "start": 43694267, "end": 43694730}, {"filename": "/assets/Levels/first_mud.xml", "start": 43694730, "end": 43699093}, {"filename": "/assets/Levels/first_mud_3.png", "start": 43699093, "end": 43699624}, {"filename": "/assets/Levels/first_mud_3.xml", "start": 43699624, "end": 43703985}, {"filename": "/assets/Levels/first_switch.png", "start": 43703985, "end": 43704520}, {"filename": "/assets/Levels/first_switch.xml", "start": 43704520, "end": 43712393}, {"filename": "/assets/Levels/fist_full_of_nothing.png", "start": 43712393, "end": 43712498}, {"filename": "/assets/Levels/fist_full_of_nothing.xml", "start": 43712498, "end": 43729923}, {"filename": "/assets/Levels/fling_shot.png", "start": 43729923, "end": 43730462}, {"filename": "/assets/Levels/fling_shot.xml", "start": 43730462, "end": 43743680}, {"filename": "/assets/Levels/flinging_horseshoes.png", "start": 43743680, "end": 43744356}, {"filename": "/assets/Levels/flinging_horseshoes.xml", "start": 43744356, "end": 43752457}, {"filename": "/assets/Levels/flinging_horseshoes_FREE.png", "start": 43752457, "end": 43753133}, {"filename": "/assets/Levels/flinging_horseshoes_FREE.xml", "start": 43753133, "end": 43760881}, {"filename": "/assets/Levels/flip_flop.png", "start": 43760881, "end": 43761655}, {"filename": "/assets/Levels/flip_flop.xml", "start": 43761655, "end": 43775468}, {"filename": "/assets/Levels/flooded_shooting.png", "start": 43775468, "end": 43776143}, {"filename": "/assets/Levels/flooded_shooting.xml", "start": 43776143, "end": 43788009}, {"filename": "/assets/Levels/force_field.png", "start": 43788009, "end": 43788507}, {"filename": "/assets/Levels/force_field.xml", "start": 43788507, "end": 43804416}, {"filename": "/assets/Levels/four_corners.png", "start": 43804416, "end": 43804865}, {"filename": "/assets/Levels/four_corners.xml", "start": 43804865, "end": 43805977}, {"filename": "/assets/Levels/freefallin.png", "start": 43805977, "end": 43806500}, {"filename": "/assets/Levels/freefallin.xml", "start": 43806500, "end": 43816445}, {"filename": "/assets/Levels/from_on_high.png", "start": 43816445, "end": 43817003}, {"filename": "/assets/Levels/from_on_high.xml", "start": 43817003, "end": 43828549}, {"filename": "/assets/Levels/garage_door.png", "start": 43828549, "end": 43829058}, {"filename": "/assets/Levels/garage_door.xml", "start": 43829058, "end": 43840485}, {"filename": "/assets/Levels/geiser.png", "start": 43840485, "end": 43840900}, {"filename": "/assets/Levels/geiser.xml", "start": 43840900, "end": 43863630}, {"filename": "/assets/Levels/get_on_the_train.png", "start": 43863630, "end": 43864138}, {"filename": "/assets/Levels/get_on_the_train.xml", "start": 43864138, "end": 43889029}, {"filename": "/assets/Levels/giant_wheel_JOSE.png", "start": 43889029, "end": 43889613}, {"filename": "/assets/Levels/giant_wheel_JOSE.xml", "start": 43889613, "end": 43964802}, {"filename": "/assets/Levels/going_down.png", "start": 43964802, "end": 43965376}, {"filename": "/assets/Levels/going_down.xml", "start": 43965376, "end": 43982192}, {"filename": "/assets/Levels/golden_ratio.png", "start": 43982192, "end": 43982640}, {"filename": "/assets/Levels/golden_ratio.xml", "start": 43982640, "end": 43989722}, {"filename": "/assets/Levels/got_heart.png", "start": 43989722, "end": 43990410}, {"filename": "/assets/Levels/got_heart.xml", "start": 43990410, "end": 44002886}, {"filename": "/assets/Levels/gravity_dynamo.png", "start": 44002886, "end": 44004242}, {"filename": "/assets/Levels/gravity_dynamo.xml", "start": 44004242, "end": 44023707}, {"filename": "/assets/Levels/gravity_work_for_me_TOM.png", "start": 44023707, "end": 44024355}, {"filename": "/assets/Levels/gravity_work_for_me_TOM.xml", "start": 44024355, "end": 44044389}, {"filename": "/assets/Levels/gusher.png", "start": 44044389, "end": 44045091}, {"filename": "/assets/Levels/gusher.xml", "start": 44045091, "end": 44056846}, {"filename": "/assets/Levels/half_and_half.png", "start": 44056846, "end": 44057422}, {"filename": "/assets/Levels/half_and_half.xml", "start": 44057422, "end": 44070331}, {"filename": "/assets/Levels/hard_rock.png", "start": 44070331, "end": 44070891}, {"filename": "/assets/Levels/hard_rock.xml", "start": 44070891, "end": 44073726}, {"filename": "/assets/Levels/hold_it_right_there.png", "start": 44073726, "end": 44074325}, {"filename": "/assets/Levels/hold_it_right_there.xml", "start": 44074325, "end": 44083376}, {"filename": "/assets/Levels/hookshot_heaven.png", "start": 44083376, "end": 44084132}, {"filename": "/assets/Levels/hookshot_heaven.xml", "start": 44084132, "end": 44105804}, {"filename": "/assets/Levels/hot_air_balloon.png", "start": 44105804, "end": 44106381}, {"filename": "/assets/Levels/hot_air_balloon.xml", "start": 44106381, "end": 44116749}, {"filename": "/assets/Levels/hourglass.png", "start": 44116749, "end": 44117238}, {"filename": "/assets/Levels/hourglass.xml", "start": 44117238, "end": 44118412}, {"filename": "/assets/Levels/hurry.png", "start": 44118412, "end": 44119054}, {"filename": "/assets/Levels/hurry.xml", "start": 44119054, "end": 44123390}, {"filename": "/assets/Levels/hydration_chambers.png", "start": 44123390, "end": 44123772}, {"filename": "/assets/Levels/hydration_chambers.xml", "start": 44123772, "end": 44128357}, {"filename": "/assets/Levels/hydrospheres.png", "start": 44128357, "end": 44129063}, {"filename": "/assets/Levels/hydrospheres.xml", "start": 44129063, "end": 44137335}, {"filename": "/assets/Levels/i_heart_you.png", "start": 44137335, "end": 44138056}, {"filename": "/assets/Levels/i_heart_you.xml", "start": 44138056, "end": 44146307}, {"filename": "/assets/Levels/ice_cavern.png", "start": 44146307, "end": 44146936}, {"filename": "/assets/Levels/ice_cavern.xml", "start": 44146936, "end": 44155230}, {"filename": "/assets/Levels/ice_pit.png", "start": 44155230, "end": 44156173}, {"filename": "/assets/Levels/ice_pit.xml", "start": 44156173, "end": 44170453}, {"filename": "/assets/Levels/if_you_build_it_they_will_come.png", "start": 44170453, "end": 44171002}, {"filename": "/assets/Levels/if_you_build_it_they_will_come.xml", "start": 44171002, "end": 44186399}, {"filename": "/assets/Levels/inlet.png", "start": 44186399, "end": 44186971}, {"filename": "/assets/Levels/inlet.xml", "start": 44186971, "end": 44196100}, {"filename": "/assets/Levels/into_the_cave.png", "start": 44196100, "end": 44196782}, {"filename": "/assets/Levels/into_the_cave.xml", "start": 44196782, "end": 44202176}, {"filename": "/assets/Levels/into_the_cave_FREE.png", "start": 44202176, "end": 44202858}, {"filename": "/assets/Levels/into_the_cave_FREE.xml", "start": 44202858, "end": 44208113}, {"filename": "/assets/Levels/itll_grow_on_you.png", "start": 44208113, "end": 44208787}, {"filename": "/assets/Levels/itll_grow_on_you.xml", "start": 44208787, "end": 44212254}, {"filename": "/assets/Levels/itll_grow_on_you_FREE.png", "start": 44212254, "end": 44212928}, {"filename": "/assets/Levels/itll_grow_on_you_FREE.xml", "start": 44212928, "end": 44216440}, {"filename": "/assets/Levels/jagged_edge.png", "start": 44216440, "end": 44216990}, {"filename": "/assets/Levels/jagged_edge.xml", "start": 44216990, "end": 44225586}, {"filename": "/assets/Levels/jc3.png", "start": 44225586, "end": 44226233}, {"filename": "/assets/Levels/jc3.xml", "start": 44226233, "end": 44228984}, {"filename": "/assets/Levels/juggling.png", "start": 44228984, "end": 44229386}, {"filename": "/assets/Levels/juggling.xml", "start": 44229386, "end": 44249591}, {"filename": "/assets/Levels/jump_on_it.png", "start": 44249591, "end": 44250118}, {"filename": "/assets/Levels/jump_on_it.xml", "start": 44250118, "end": 44254051}, {"filename": "/assets/Levels/jumping_gigawatts.png", "start": 44254051, "end": 44254771}, {"filename": "/assets/Levels/jumping_gigawatts.xml", "start": 44254771, "end": 44260435}, {"filename": "/assets/Levels/keep_it_hydrated.png", "start": 44260435, "end": 44261217}, {"filename": "/assets/Levels/keep_it_hydrated.xml", "start": 44261217, "end": 44267413}, {"filename": "/assets/Levels/keep_it_up.png", "start": 44267413, "end": 44268081}, {"filename": "/assets/Levels/keep_it_up.xml", "start": 44268081, "end": 44289099}, {"filename": "/assets/Levels/kitchen_timer.png", "start": 44289099, "end": 44289899}, {"filename": "/assets/Levels/kitchen_timer.xml", "start": 44289899, "end": 44298893}, {"filename": "/assets/Levels/lava_river.png", "start": 44298893, "end": 44299554}, {"filename": "/assets/Levels/lava_river.xml", "start": 44299554, "end": 44307532}, {"filename": "/assets/Levels/lava_timing.png", "start": 44307532, "end": 44308178}, {"filename": "/assets/Levels/lava_timing.xml", "start": 44308178, "end": 44317930}, {"filename": "/assets/Levels/lawn_sprinkler.png", "start": 44317930, "end": 44318593}, {"filename": "/assets/Levels/lawn_sprinkler.xml", "start": 44318593, "end": 44327411}, {"filename": "/assets/Levels/layer_cake.png", "start": 44327411, "end": 44328028}, {"filename": "/assets/Levels/layer_cake.xml", "start": 44328028, "end": 44339284}, {"filename": "/assets/Levels/leaky_elevator.png", "start": 44339284, "end": 44339956}, {"filename": "/assets/Levels/leaky_elevator.xml", "start": 44339956, "end": 44349993}, {"filename": "/assets/Levels/lets_play_catch.png", "start": 44349993, "end": 44350487}, {"filename": "/assets/Levels/lets_play_catch.xml", "start": 44350487, "end": 44362272}, {"filename": "/assets/Levels/level_it_out.png", "start": 44362272, "end": 44362822}, {"filename": "/assets/Levels/level_it_out.xml", "start": 44362822, "end": 44367561}, {"filename": "/assets/Levels/loading_screen.png", "start": 44367561, "end": 44368235}, {"filename": "/assets/Levels/loading_screen.xml", "start": 44368235, "end": 44372904}, {"filename": "/assets/Levels/logic_gates.png", "start": 44372904, "end": 44373356}, {"filename": "/assets/Levels/logic_gates.xml", "start": 44373356, "end": 44384172}, {"filename": "/assets/Levels/long_bomb.png", "start": 44384172, "end": 44384724}, {"filename": "/assets/Levels/long_bomb.xml", "start": 44384724, "end": 44393594}, {"filename": "/assets/Levels/long_journey.png", "start": 44393594, "end": 44394827}, {"filename": "/assets/Levels/long_journey.xml", "start": 44394827, "end": 44412634}, {"filename": "/assets/Levels/loop_around.png", "start": 44412634, "end": 44413202}, {"filename": "/assets/Levels/loop_around.xml", "start": 44413202, "end": 44419184}, {"filename": "/assets/Levels/loop_redux.png", "start": 44419184, "end": 44421193}, {"filename": "/assets/Levels/loop_redux.xml", "start": 44421193, "end": 44430239}, {"filename": "/assets/Levels/lotw_swampy_a_good_egg.png", "start": 44430239, "end": 44434560}, {"filename": "/assets/Levels/lotw_swampy_a_good_egg.xml", "start": 44434560, "end": 44443365}, {"filename": "/assets/Levels/lotw_swampy_game_of_catch.png", "start": 44443365, "end": 44447039}, {"filename": "/assets/Levels/lotw_swampy_game_of_catch.xml", "start": 44447039, "end": 44474543}, {"filename": "/assets/Levels/make_a_wave.png", "start": 44474543, "end": 44475143}, {"filename": "/assets/Levels/make_a_wave.xml", "start": 44475143, "end": 44486694}, {"filename": "/assets/Levels/make_a_wish.png", "start": 44486694, "end": 44487275}, {"filename": "/assets/Levels/make_a_wish.xml", "start": 44487275, "end": 44496979}, {"filename": "/assets/Levels/make_a_wish_2.png", "start": 44496979, "end": 44502217}, {"filename": "/assets/Levels/make_a_wish_2.xml", "start": 44502217, "end": 44536417}, {"filename": "/assets/Levels/make_more_dirty_water.png", "start": 44536417, "end": 44536965}, {"filename": "/assets/Levels/make_more_dirty_water.xml", "start": 44536965, "end": 44539624}, {"filename": "/assets/Levels/maze_down.png", "start": 44539624, "end": 44541090}, {"filename": "/assets/Levels/maze_down.xml", "start": 44541090, "end": 44575859}, {"filename": "/assets/Levels/meet_me_in_the_middle.png", "start": 44575859, "end": 44576583}, {"filename": "/assets/Levels/meet_me_in_the_middle.xml", "start": 44576583, "end": 44578781}, {"filename": "/assets/Levels/mi_amore.png", "start": 44578781, "end": 44579193}, {"filename": "/assets/Levels/mi_amore.xml", "start": 44579193, "end": 44594878}, {"filename": "/assets/Levels/mi_amore_2.png", "start": 44594878, "end": 44595228}, {"filename": "/assets/Levels/mi_amore_2.xml", "start": 44595228, "end": 44599714}, {"filename": "/assets/Levels/mid_air_collision.png", "start": 44599714, "end": 44600258}, {"filename": "/assets/Levels/mid_air_collision.xml", "start": 44600258, "end": 44617671}, {"filename": "/assets/Levels/mid_air_mix.png", "start": 44617671, "end": 44618285}, {"filename": "/assets/Levels/mid_air_mix.xml", "start": 44618285, "end": 44630317}, {"filename": "/assets/Levels/mind_the_gap.png", "start": 44630317, "end": 44630951}, {"filename": "/assets/Levels/mind_the_gap.xml", "start": 44630951, "end": 44641871}, {"filename": "/assets/Levels/mind_the_gap_lite.png", "start": 44641871, "end": 44642505}, {"filename": "/assets/Levels/mind_the_gap_lite.xml", "start": 44642505, "end": 44652735}, {"filename": "/assets/Levels/mine_field.png", "start": 44652735, "end": 44653132}, {"filename": "/assets/Levels/mine_field.xml", "start": 44653132, "end": 44666825}, {"filename": "/assets/Levels/mine_field_FREE.png", "start": 44666825, "end": 44667222}, {"filename": "/assets/Levels/mine_field_FREE.xml", "start": 44667222, "end": 44678850}, {"filename": "/assets/Levels/miner.png", "start": 44678850, "end": 44679323}, {"filename": "/assets/Levels/miner.xml", "start": 44679323, "end": 44687481}, {"filename": "/assets/Levels/mining_lazer.png", "start": 44687481, "end": 44688679}, {"filename": "/assets/Levels/mining_lazer.xml", "start": 44688679, "end": 44713923}, {"filename": "/assets/Levels/mirror_image.png", "start": 44713923, "end": 44714647}, {"filename": "/assets/Levels/mirror_image.xml", "start": 44714647, "end": 44729371}, {"filename": "/assets/Levels/momentum_101.png", "start": 44729371, "end": 44729971}, {"filename": "/assets/Levels/momentum_101.xml", "start": 44729971, "end": 44739771}, {"filename": "/assets/Levels/momentum_101_FREE.png", "start": 44739771, "end": 44740371}, {"filename": "/assets/Levels/momentum_101_FREE.xml", "start": 44740371, "end": 44750126}, {"filename": "/assets/Levels/motor_test.png", "start": 44750126, "end": 44750782}, {"filename": "/assets/Levels/motor_test.xml", "start": 44750782, "end": 44769497}, {"filename": "/assets/Levels/mud_fan.png", "start": 44769497, "end": 44769969}, {"filename": "/assets/Levels/mud_fan.xml", "start": 44769969, "end": 44773086}, {"filename": "/assets/Levels/mud_fountain.png", "start": 44773086, "end": 44773485}, {"filename": "/assets/Levels/mud_fountain.xml", "start": 44773485, "end": 44776997}, {"filename": "/assets/Levels/muddy_pipes.png", "start": 44776997, "end": 44777418}, {"filename": "/assets/Levels/muddy_pipes.xml", "start": 44777418, "end": 44787286}, {"filename": "/assets/Levels/muddy_watered.png", "start": 44787286, "end": 44787783}, {"filename": "/assets/Levels/muddy_watered.xml", "start": 44787783, "end": 44790117}, {"filename": "/assets/Levels/multi_convert.png", "start": 44790117, "end": 44790682}, {"filename": "/assets/Levels/multi_convert.xml", "start": 44790682, "end": 44799700}, {"filename": "/assets/Levels/multitouch.png", "start": 44799700, "end": 44800319}, {"filename": "/assets/Levels/multitouch.xml", "start": 44800319, "end": 44804961}, {"filename": "/assets/Levels/multitouch_FREE.png", "start": 44804961, "end": 44805580}, {"filename": "/assets/Levels/multitouch_FREE.xml", "start": 44805580, "end": 44810144}, {"filename": "/assets/Levels/must_come_down.png", "start": 44810144, "end": 44810789}, {"filename": "/assets/Levels/must_come_down.xml", "start": 44810789, "end": 44816788}, {"filename": "/assets/Levels/need_all_of_it.png", "start": 44816788, "end": 44817571}, {"filename": "/assets/Levels/need_all_of_it.xml", "start": 44817571, "end": 44829441}, {"filename": "/assets/Levels/never_let_you_go.png", "start": 44829441, "end": 44833435}, {"filename": "/assets/Levels/never_let_you_go.xml", "start": 44833435, "end": 44841555}, {"filename": "/assets/Levels/new_platformer.png", "start": 44841555, "end": 44842506}, {"filename": "/assets/Levels/new_platformer.xml", "start": 44842506, "end": 44860372}, {"filename": "/assets/Levels/nice_clogs.png", "start": 44860372, "end": 44860990}, {"filename": "/assets/Levels/nice_clogs.xml", "start": 44860990, "end": 44869826}, {"filename": "/assets/Levels/occlude_tutorial.png", "start": 44869826, "end": 44870350}, {"filename": "/assets/Levels/occlude_tutorial.xml", "start": 44870350, "end": 44885395}, {"filename": "/assets/Levels/octospout.png", "start": 44885395, "end": 44885845}, {"filename": "/assets/Levels/octospout.xml", "start": 44885845, "end": 44911609}, {"filename": "/assets/Levels/off_track.png", "start": 44911609, "end": 44912340}, {"filename": "/assets/Levels/off_track.xml", "start": 44912340, "end": 44918894}, {"filename": "/assets/Levels/ol_switcheroo.png", "start": 44918894, "end": 44919661}, {"filename": "/assets/Levels/ol_switcheroo.xml", "start": 44919661, "end": 44924570}, {"filename": "/assets/Levels/on_and_off.png", "start": 44924570, "end": 44925208}, {"filename": "/assets/Levels/on_and_off.xml", "start": 44925208, "end": 44929481}, {"filename": "/assets/Levels/on_and_off_FREE.png", "start": 44929481, "end": 44930119}, {"filename": "/assets/Levels/on_and_off_FREE.xml", "start": 44930119, "end": 44933708}, {"filename": "/assets/Levels/one_dimensional.png", "start": 44933708, "end": 44934454}, {"filename": "/assets/Levels/one_dimensional.xml", "start": 44934454, "end": 44950062}, {"filename": "/assets/Levels/one_drop.png", "start": 44950062, "end": 44950694}, {"filename": "/assets/Levels/one_drop.xml", "start": 44950694, "end": 44954549}, {"filename": "/assets/Levels/one_in_the_barrel.png", "start": 44954549, "end": 44955194}, {"filename": "/assets/Levels/one_in_the_barrel.xml", "start": 44955194, "end": 44969287}, {"filename": "/assets/Levels/one_step_at_a_time.png", "start": 44969287, "end": 44969861}, {"filename": "/assets/Levels/one_step_at_a_time.xml", "start": 44969861, "end": 44977248}, {"filename": "/assets/Levels/one_stream.png", "start": 44977248, "end": 44977938}, {"filename": "/assets/Levels/one_stream.xml", "start": 44977938, "end": 44991073}, {"filename": "/assets/Levels/onion_peel.png", "start": 44991073, "end": 44995175}, {"filename": "/assets/Levels/onion_peel.xml", "start": 44995175, "end": 44998871}, {"filename": "/assets/Levels/ooze_is_alright.png", "start": 44998871, "end": 44999407}, {"filename": "/assets/Levels/ooze_is_alright.xml", "start": 44999407, "end": 45010054}, {"filename": "/assets/Levels/ooze_stopper.png", "start": 45010054, "end": 45010782}, {"filename": "/assets/Levels/ooze_stopper.xml", "start": 45010782, "end": 45022305}, {"filename": "/assets/Levels/oozepocalypse2012.png", "start": 45022305, "end": 45023014}, {"filename": "/assets/Levels/oozepocalypse2012.xml", "start": 45023014, "end": 45034695}, {"filename": "/assets/Levels/orbit.png", "start": 45034695, "end": 45035439}, {"filename": "/assets/Levels/orbit.xml", "start": 45035439, "end": 45041948}, {"filename": "/assets/Levels/orbital_landing.png", "start": 45041948, "end": 45042365}, {"filename": "/assets/Levels/orbital_landing.xml", "start": 45042365, "end": 45046484}, {"filename": "/assets/Levels/order_gate.png", "start": 45046484, "end": 45047137}, {"filename": "/assets/Levels/order_gate.xml", "start": 45047137, "end": 45055407}, {"filename": "/assets/Levels/order_pool.png", "start": 45055407, "end": 45056006}, {"filename": "/assets/Levels/order_pool.xml", "start": 45056006, "end": 45061433}, {"filename": "/assets/Levels/ouch_my_eye.png", "start": 45061433, "end": 45062006}, {"filename": "/assets/Levels/ouch_my_eye.xml", "start": 45062006, "end": 45073543}, {"filename": "/assets/Levels/overlap.png", "start": 45073543, "end": 45074051}, {"filename": "/assets/Levels/overlap.xml", "start": 45074051, "end": 45081566}, {"filename": "/assets/Levels/pachinko.png", "start": 45081566, "end": 45081984}, {"filename": "/assets/Levels/pachinko.xml", "start": 45081984, "end": 45113716}, {"filename": "/assets/Levels/particle_accelerator.png", "start": 45113716, "end": 45114279}, {"filename": "/assets/Levels/particle_accelerator.xml", "start": 45114279, "end": 45152465}, {"filename": "/assets/Levels/pass_the_balloon.png", "start": 45152465, "end": 45153120}, {"filename": "/assets/Levels/pass_the_balloon.xml", "start": 45153120, "end": 45181211}, {"filename": "/assets/Levels/pass_the_peas.png", "start": 45181211, "end": 45181865}, {"filename": "/assets/Levels/pass_the_peas.xml", "start": 45181865, "end": 45205102}, {"filename": "/assets/Levels/pick_your_poison.png", "start": 45205102, "end": 45205529}, {"filename": "/assets/Levels/pick_your_poison.xml", "start": 45205529, "end": 45227000}, {"filename": "/assets/Levels/pipe_cleaner.png", "start": 45227000, "end": 45228223}, {"filename": "/assets/Levels/pipe_cleaner.xml", "start": 45228223, "end": 45238306}, {"filename": "/assets/Levels/piping.png", "start": 45238306, "end": 45238928}, {"filename": "/assets/Levels/piping.xml", "start": 45238928, "end": 45254660}, {"filename": "/assets/Levels/planets.png", "start": 45254660, "end": 45256264}, {"filename": "/assets/Levels/planets.xml", "start": 45256264, "end": 45260232}, {"filename": "/assets/Levels/plop.png", "start": 45260232, "end": 45260885}, {"filename": "/assets/Levels/plop.xml", "start": 45260885, "end": 45281544}, {"filename": "/assets/Levels/poison_dodge.png", "start": 45281544, "end": 45282996}, {"filename": "/assets/Levels/poison_dodge.xml", "start": 45282996, "end": 45291382}, {"filename": "/assets/Levels/press_the_valve.png", "start": 45291382, "end": 45291865}, {"filename": "/assets/Levels/press_the_valve.xml", "start": 45291865, "end": 45294901}, {"filename": "/assets/Levels/pump_system.png", "start": 45294901, "end": 45295661}, {"filename": "/assets/Levels/pump_system.xml", "start": 45295661, "end": 45309993}, {"filename": "/assets/Levels/purer_paths_prevail.png", "start": 45309993, "end": 45310601}, {"filename": "/assets/Levels/purer_paths_prevail.xml", "start": 45310601, "end": 45317849}, {"filename": "/assets/Levels/purification.png", "start": 45317849, "end": 45318295}, {"filename": "/assets/Levels/purification.xml", "start": 45318295, "end": 45325307}, {"filename": "/assets/Levels/purple_gift.png", "start": 45325307, "end": 45329216}, {"filename": "/assets/Levels/purple_gift.xml", "start": 45329216, "end": 45336744}, {"filename": "/assets/Levels/push_pop.png", "start": 45336744, "end": 45337349}, {"filename": "/assets/Levels/push_pop.xml", "start": 45337349, "end": 45347941}, {"filename": "/assets/Levels/race_the_ooze.png", "start": 45347941, "end": 45348589}, {"filename": "/assets/Levels/race_the_ooze.xml", "start": 45348589, "end": 45360192}, {"filename": "/assets/Levels/raincatcher.png", "start": 45360192, "end": 45360856}, {"filename": "/assets/Levels/raincatcher.xml", "start": 45360856, "end": 45369478}, {"filename": "/assets/Levels/rainmaker.png", "start": 45369478, "end": 45369960}, {"filename": "/assets/Levels/rainmaker.xml", "start": 45369960, "end": 45404422}, {"filename": "/assets/Levels/rat_in_a_maze.png", "start": 45404422, "end": 45404946}, {"filename": "/assets/Levels/rat_in_a_maze.xml", "start": 45404946, "end": 45415141}, {"filename": "/assets/Levels/rat_in_a_maze_FREE.png", "start": 45415141, "end": 45415665}, {"filename": "/assets/Levels/rat_in_a_maze_FREE.xml", "start": 45415665, "end": 45425941}, {"filename": "/assets/Levels/recycler.png", "start": 45425941, "end": 45426614}, {"filename": "/assets/Levels/recycler.xml", "start": 45426614, "end": 45434354}, {"filename": "/assets/Levels/recycler_lite.png", "start": 45434354, "end": 45435027}, {"filename": "/assets/Levels/recycler_lite.xml", "start": 45435027, "end": 45438718}, {"filename": "/assets/Levels/recycling_works.png", "start": 45438718, "end": 45439222}, {"filename": "/assets/Levels/recycling_works.xml", "start": 45439222, "end": 45453023}, {"filename": "/assets/Levels/redirection.png", "start": 45453023, "end": 45453587}, {"filename": "/assets/Levels/redirection.xml", "start": 45453587, "end": 45467421}, {"filename": "/assets/Levels/regroup.png", "start": 45467421, "end": 45468749}, {"filename": "/assets/Levels/regroup.xml", "start": 45468749, "end": 45473283}, {"filename": "/assets/Levels/reptiles_and_plumbers.png", "start": 45473283, "end": 45473829}, {"filename": "/assets/Levels/reptiles_and_plumbers.xml", "start": 45473829, "end": 45488546}, {"filename": "/assets/Levels/reuser.png", "start": 45488546, "end": 45489219}, {"filename": "/assets/Levels/reuser.xml", "start": 45489219, "end": 45493244}, {"filename": "/assets/Levels/reverse_dry_race.png", "start": 45493244, "end": 45493887}, {"filename": "/assets/Levels/reverse_dry_race.xml", "start": 45493887, "end": 45498316}, {"filename": "/assets/Levels/revolving_door.png", "start": 45498316, "end": 45499005}, {"filename": "/assets/Levels/revolving_door.xml", "start": 45499005, "end": 45508462}, {"filename": "/assets/Levels/rhythm_nirvana.png", "start": 45508462, "end": 45509007}, {"filename": "/assets/Levels/rhythm_nirvana.xml", "start": 45509007, "end": 45527596}, {"filename": "/assets/Levels/rinse_cycle.png", "start": 45527596, "end": 45528849}, {"filename": "/assets/Levels/rinse_cycle.xml", "start": 45528849, "end": 45538620}, {"filename": "/assets/Levels/rise_and_fall.png", "start": 45538620, "end": 45539279}, {"filename": "/assets/Levels/rise_and_fall.xml", "start": 45539279, "end": 45551586}, {"filename": "/assets/Levels/rising_tide.png", "start": 45551586, "end": 45552326}, {"filename": "/assets/Levels/rising_tide.xml", "start": 45552326, "end": 45555773}, {"filename": "/assets/Levels/rock_is_a_hard_place.png", "start": 45555773, "end": 45556242}, {"filename": "/assets/Levels/rock_is_a_hard_place.xml", "start": 45556242, "end": 45559212}, {"filename": "/assets/Levels/roll_your_own_poison.png", "start": 45559212, "end": 45560343}, {"filename": "/assets/Levels/roll_your_own_poison.xml", "start": 45560343, "end": 45569687}, {"filename": "/assets/Levels/save_your_shot.png", "start": 45569687, "end": 45570364}, {"filename": "/assets/Levels/save_your_shot.xml", "start": 45570364, "end": 45574823}, {"filename": "/assets/Levels/scaffolding.png", "start": 45574823, "end": 45575356}, {"filename": "/assets/Levels/scaffolding.xml", "start": 45575356, "end": 45585193}, {"filename": "/assets/Levels/second_dig.png", "start": 45585193, "end": 45585634}, {"filename": "/assets/Levels/second_dig.xml", "start": 45585634, "end": 45589496}, {"filename": "/assets/Levels/seesaw.png", "start": 45589496, "end": 45590059}, {"filename": "/assets/Levels/seesaw.xml", "start": 45590059, "end": 45600716}, {"filename": "/assets/Levels/separate_ways.png", "start": 45600716, "end": 45601655}, {"filename": "/assets/Levels/separate_ways.xml", "start": 45601655, "end": 45613344}, {"filename": "/assets/Levels/shut_the_windows.png", "start": 45613344, "end": 45616900}, {"filename": "/assets/Levels/shut_the_windows.xml", "start": 45616900, "end": 45623146}, {"filename": "/assets/Levels/skipping_stones.png", "start": 45623146, "end": 45623772}, {"filename": "/assets/Levels/skipping_stones.xml", "start": 45623772, "end": 45633246}, {"filename": "/assets/Levels/slide_puzzle.png", "start": 45633246, "end": 45633778}, {"filename": "/assets/Levels/slide_puzzle.xml", "start": 45633778, "end": 45645026}, {"filename": "/assets/Levels/sliders.png", "start": 45645026, "end": 45645720}, {"filename": "/assets/Levels/sliders.xml", "start": 45645720, "end": 45656375}, {"filename": "/assets/Levels/sliders_2.png", "start": 45656375, "end": 45656865}, {"filename": "/assets/Levels/sliders_2.xml", "start": 45656865, "end": 45741878}, {"filename": "/assets/Levels/sludge_the_destroyer.png", "start": 45741878, "end": 45742833}, {"filename": "/assets/Levels/sludge_the_destroyer.xml", "start": 45742833, "end": 45753045}, {"filename": "/assets/Levels/smash_them_together.png", "start": 45753045, "end": 45757231}, {"filename": "/assets/Levels/smash_them_together.xml", "start": 45757231, "end": 45762846}, {"filename": "/assets/Levels/spackle.png", "start": 45762846, "end": 45763257}, {"filename": "/assets/Levels/spackle.xml", "start": 45763257, "end": 45766955}, {"filename": "/assets/Levels/split_decision_numero_dos.png", "start": 45766955, "end": 45768289}, {"filename": "/assets/Levels/split_decision_numero_dos.xml", "start": 45768289, "end": 45774423}, {"filename": "/assets/Levels/split_stream.png", "start": 45774423, "end": 45775021}, {"filename": "/assets/Levels/split_stream.xml", "start": 45775021, "end": 45790187}, {"filename": "/assets/Levels/spot_on_the_wall.png", "start": 45790187, "end": 45790585}, {"filename": "/assets/Levels/spot_on_the_wall.xml", "start": 45790585, "end": 45792289}, {"filename": "/assets/Levels/spouting_off.png", "start": 45792289, "end": 45795695}, {"filename": "/assets/Levels/spouting_off.xml", "start": 45795695, "end": 45811943}, {"filename": "/assets/Levels/spread_the_wealth.png", "start": 45811943, "end": 45812633}, {"filename": "/assets/Levels/spread_the_wealth.xml", "start": 45812633, "end": 45830597}, {"filename": "/assets/Levels/spring_cleaning.png", "start": 45830597, "end": 45830942}, {"filename": "/assets/Levels/spring_cleaning.xml", "start": 45830942, "end": 45841582}, {"filename": "/assets/Levels/squeeze_my_water.png", "start": 45841582, "end": 45842126}, {"filename": "/assets/Levels/squeeze_my_water.xml", "start": 45842126, "end": 45852911}, {"filename": "/assets/Levels/stalagmite.png", "start": 45852911, "end": 45853505}, {"filename": "/assets/Levels/stalagmite.xml", "start": 45853505, "end": 45858168}, {"filename": "/assets/Levels/steam_bot.png", "start": 45858168, "end": 45858676}, {"filename": "/assets/Levels/steam_bot.xml", "start": 45858676, "end": 45875369}, {"filename": "/assets/Levels/steam_guidance.png", "start": 45875369, "end": 45875915}, {"filename": "/assets/Levels/steam_guidance.xml", "start": 45875915, "end": 45880215}, {"filename": "/assets/Levels/steam_intro.png", "start": 45880215, "end": 45880817}, {"filename": "/assets/Levels/steam_intro.xml", "start": 45880817, "end": 45885162}, {"filename": "/assets/Levels/steam_it_up.png", "start": 45885162, "end": 45885729}, {"filename": "/assets/Levels/steam_it_up.xml", "start": 45885729, "end": 45894416}, {"filename": "/assets/Levels/steam_quarantene.png", "start": 45894416, "end": 45895028}, {"filename": "/assets/Levels/steam_quarantene.xml", "start": 45895028, "end": 45909967}, {"filename": "/assets/Levels/steam_splitter.png", "start": 45909967, "end": 45910673}, {"filename": "/assets/Levels/steam_splitter.xml", "start": 45910673, "end": 45930529}, {"filename": "/assets/Levels/steamy_crossing.png", "start": 45930529, "end": 45931092}, {"filename": "/assets/Levels/steamy_crossing.xml", "start": 45931092, "end": 45936368}, {"filename": "/assets/Levels/steamy_dodger.png", "start": 45936368, "end": 45936952}, {"filename": "/assets/Levels/steamy_dodger.xml", "start": 45936952, "end": 45938503}, {"filename": "/assets/Levels/stoppit.png", "start": 45938503, "end": 45939062}, {"filename": "/assets/Levels/stoppit.xml", "start": 45939062, "end": 45958945}, {"filename": "/assets/Levels/stream_grind.png", "start": 45958945, "end": 45959443}, {"filename": "/assets/Levels/stream_grind.xml", "start": 45959443, "end": 45968026}, {"filename": "/assets/Levels/super_c.png", "start": 45968026, "end": 45968579}, {"filename": "/assets/Levels/super_c.xml", "start": 45968579, "end": 45992120}, {"filename": "/assets/Levels/swampy_secret_chadleee.png", "start": 45992120, "end": 45996182}, {"filename": "/assets/Levels/swampy_secret_chadleee.xml", "start": 45996182, "end": 46001941}, {"filename": "/assets/Levels/swampy_secret_see_you_later_alligator.png", "start": 46001941, "end": 46006655}, {"filename": "/assets/Levels/swampy_secret_see_you_later_alligator.xml", "start": 46006655, "end": 46100649}, {"filename": "/assets/Levels/swampy_secret_walaber_pipes.png", "start": 46100649, "end": 46104512}, {"filename": "/assets/Levels/swampy_secret_walaber_pipes.xml", "start": 46104512, "end": 46120677}, {"filename": "/assets/Levels/switch_fall.png", "start": 46120677, "end": 46121511}, {"filename": "/assets/Levels/switch_fall.xml", "start": 46121511, "end": 46134891}, {"filename": "/assets/Levels/switch_it_up.png", "start": 46134891, "end": 46135433}, {"filename": "/assets/Levels/switch_it_up.xml", "start": 46135433, "end": 46151002}, {"filename": "/assets/Levels/switch_off_the_grass.png", "start": 46151002, "end": 46151584}, {"filename": "/assets/Levels/switch_off_the_grass.xml", "start": 46151584, "end": 46165190}, {"filename": "/assets/Levels/tarred_and_feathered.png", "start": 46165190, "end": 46165777}, {"filename": "/assets/Levels/tarred_and_feathered.xml", "start": 46165777, "end": 46175007}, {"filename": "/assets/Levels/temple_tactics.png", "start": 46175007, "end": 46175685}, {"filename": "/assets/Levels/temple_tactics.xml", "start": 46175685, "end": 46186259}, {"filename": "/assets/Levels/test_tube_redux.png", "start": 46186259, "end": 46186792}, {"filename": "/assets/Levels/test_tube_redux.xml", "start": 46186792, "end": 46194096}, {"filename": "/assets/Levels/the_grid.png", "start": 46194096, "end": 46194646}, {"filename": "/assets/Levels/the_grid.xml", "start": 46194646, "end": 46201080}, {"filename": "/assets/Levels/the_pot_boils_over.png", "start": 46201080, "end": 46201427}, {"filename": "/assets/Levels/the_pot_boils_over.xml", "start": 46201427, "end": 46221395}, {"filename": "/assets/Levels/there_and_back_again.png", "start": 46221395, "end": 46221954}, {"filename": "/assets/Levels/there_and_back_again.xml", "start": 46221954, "end": 46234512}, {"filename": "/assets/Levels/theyve_got_chemistry.png", "start": 46234512, "end": 46235193}, {"filename": "/assets/Levels/theyve_got_chemistry.xml", "start": 46235193, "end": 46243719}, {"filename": "/assets/Levels/through_the_bridge.png", "start": 46243719, "end": 46244374}, {"filename": "/assets/Levels/through_the_bridge.xml", "start": 46244374, "end": 46249790}, {"filename": "/assets/Levels/time_to_split.png", "start": 46249790, "end": 46250851}, {"filename": "/assets/Levels/time_to_split.xml", "start": 46250851, "end": 46264011}, {"filename": "/assets/Levels/too_much_water.png", "start": 46264011, "end": 46264450}, {"filename": "/assets/Levels/too_much_water.xml", "start": 46264450, "end": 46290298}, {"filename": "/assets/Levels/total_conversion.png", "start": 46290298, "end": 46290820}, {"filename": "/assets/Levels/total_conversion.xml", "start": 46290820, "end": 46304977}, {"filename": "/assets/Levels/trap_door.png", "start": 46304977, "end": 46305580}, {"filename": "/assets/Levels/trap_door.xml", "start": 46305580, "end": 46318206}, {"filename": "/assets/Levels/triple_rainbow.png", "start": 46318206, "end": 46318725}, {"filename": "/assets/Levels/triple_rainbow.xml", "start": 46318725, "end": 46334343}, {"filename": "/assets/Levels/turkey_leg.png", "start": 46334343, "end": 46334817}, {"filename": "/assets/Levels/turkey_leg.xml", "start": 46334817, "end": 46338744}, {"filename": "/assets/Levels/two_dimensional.png", "start": 46338744, "end": 46339353}, {"filename": "/assets/Levels/two_dimensional.xml", "start": 46339353, "end": 46345056}, {"filename": "/assets/Levels/undercurrent.png", "start": 46345056, "end": 46346084}, {"filename": "/assets/Levels/undercurrent.xml", "start": 46346084, "end": 46354545}, {"filename": "/assets/Levels/untimely_growth.png", "start": 46354545, "end": 46355324}, {"filename": "/assets/Levels/untimely_growth.xml", "start": 46355324, "end": 46365527}, {"filename": "/assets/Levels/up_and_down.png", "start": 46365527, "end": 46366114}, {"filename": "/assets/Levels/up_and_down.xml", "start": 46366114, "end": 46376132}, {"filename": "/assets/Levels/updraft.png", "start": 46376132, "end": 46376865}, {"filename": "/assets/Levels/updraft.xml", "start": 46376865, "end": 46396262}, {"filename": "/assets/Levels/valley_of_evil.png", "start": 46396262, "end": 46396729}, {"filename": "/assets/Levels/valley_of_evil.xml", "start": 46396729, "end": 46402379}, {"filename": "/assets/Levels/valve_playground.png", "start": 46402379, "end": 46403289}, {"filename": "/assets/Levels/valve_playground.xml", "start": 46403289, "end": 46451139}, {"filename": "/assets/Levels/valve_the_press.png", "start": 46451139, "end": 46451671}, {"filename": "/assets/Levels/valve_the_press.xml", "start": 46451671, "end": 46457553}, {"filename": "/assets/Levels/ventilation_shaft.png", "start": 46457553, "end": 46458248}, {"filename": "/assets/Levels/ventilation_shaft.xml", "start": 46458248, "end": 46468147}, {"filename": "/assets/Levels/void.png", "start": 46468147, "end": 46468910}, {"filename": "/assets/Levels/void.xml", "start": 46468910, "end": 46484382}, {"filename": "/assets/Levels/volcano.png", "start": 46484382, "end": 46485331}, {"filename": "/assets/Levels/volcano.xml", "start": 46485331, "end": 46493843}, {"filename": "/assets/Levels/water_acrobatics.png", "start": 46493843, "end": 46495652}, {"filename": "/assets/Levels/water_acrobatics.xml", "start": 46495652, "end": 46512179}, {"filename": "/assets/Levels/water_cycle.png", "start": 46512179, "end": 46513343}, {"filename": "/assets/Levels/water_cycle.xml", "start": 46513343, "end": 46525946}, {"filename": "/assets/Levels/water_pinball.png", "start": 46525946, "end": 46526615}, {"filename": "/assets/Levels/water_pinball.xml", "start": 46526615, "end": 46537794}, {"filename": "/assets/Levels/waterfall.png", "start": 46537794, "end": 46538360}, {"filename": "/assets/Levels/waterfall.xml", "start": 46538360, "end": 46556955}, {"filename": "/assets/Levels/waterfall2.png", "start": 46556955, "end": 46557607}, {"filename": "/assets/Levels/waterfall2.xml", "start": 46557607, "end": 46570527}, {"filename": "/assets/Levels/waterslide.png", "start": 46570527, "end": 46571666}, {"filename": "/assets/Levels/waterslide.xml", "start": 46571666, "end": 46664108}, {"filename": "/assets/Levels/waterworld.png", "start": 46664108, "end": 46664910}, {"filename": "/assets/Levels/waterworld.xml", "start": 46664910, "end": 46686127}, {"filename": "/assets/Levels/what_goes_up.png", "start": 46686127, "end": 46686739}, {"filename": "/assets/Levels/what_goes_up.xml", "start": 46686739, "end": 46694306}, {"filename": "/assets/Levels/wind_slooper.png", "start": 46694306, "end": 46694710}, {"filename": "/assets/Levels/wind_slooper.xml", "start": 46694710, "end": 46718657}, {"filename": "/assets/Levels/worthless_water.png", "start": 46718657, "end": 46719437}, {"filename": "/assets/Levels/worthless_water.xml", "start": 46719437, "end": 46730105}, {"filename": "/assets/Levels/yellow_brick_road.png", "start": 46730105, "end": 46730944}, {"filename": "/assets/Levels/yellow_brick_road.xml", "start": 46730944, "end": 46737492}, {"filename": "/assets/Levels/you_need_a_new_plumber.png", "start": 46737492, "end": 46742217}, {"filename": "/assets/Levels/you_need_a_new_plumber.xml", "start": 46742217, "end": 46770575}, {"filename": "/assets/Levels/you_shall_not_pass.png", "start": 46770575, "end": 46771199}, {"filename": "/assets/Levels/you_shall_not_pass.xml", "start": 46771199, "end": 46778749}, {"filename": "/assets/Objects/balloon.hs", "start": 46778749, "end": 46782753}, {"filename": "/assets/Objects/basic_drain.hs", "start": 46782753, "end": 46783397}, {"filename": "/assets/Objects/bomb.hs", "start": 46783397, "end": 46783928}, {"filename": "/assets/Objects/broken_pipe.hs", "start": 46783928, "end": 46784675}, {"filename": "/assets/Objects/broken_pipe_allie.hs", "start": 46784675, "end": 46785421}, {"filename": "/assets/Objects/broken_pipe_cranky.hs", "start": 46785421, "end": 46786272}, {"filename": "/assets/Objects/converter_dynamic_all.hs", "start": 46786272, "end": 46787487}, {"filename": "/assets/Objects/converter_dynamic_all_horiz.hs", "start": 46787487, "end": 46788702}, {"filename": "/assets/Objects/converter_static_mud.hs", "start": 46788702, "end": 46789351}, {"filename": "/assets/Objects/converter_static_mud_dry.hs", "start": 46789351, "end": 46790000}, {"filename": "/assets/Objects/converter_static_murky.hs", "start": 46790000, "end": 46790657}, {"filename": "/assets/Objects/converter_static_sludge.hs", "start": 46790657, "end": 46791299}, {"filename": "/assets/Objects/converter_static_steam.hs", "start": 46791299, "end": 46791943}, {"filename": "/assets/Objects/converter_static_water.hs", "start": 46791943, "end": 46792585}, {"filename": "/assets/Objects/cup_5blocks.hs", "start": 46792585, "end": 46793799}, {"filename": "/assets/Objects/cup_5blocks_blue.hs", "start": 46793799, "end": 46795043}, {"filename": "/assets/Objects/cup_5blocks_brown.hs", "start": 46795043, "end": 46796293}, {"filename": "/assets/Objects/cup_5blocks_green.hs", "start": 46796293, "end": 46797543}, {"filename": "/assets/Objects/dirtywall_large.hs", "start": 46797543, "end": 46798186}, {"filename": "/assets/Objects/dirtywall_mid.hs", "start": 46798186, "end": 46798826}, {"filename": "/assets/Objects/dirtywall_small.hs", "start": 46798826, "end": 46799463}, {"filename": "/assets/Objects/fan_16x8.hs", "start": 46799463, "end": 46801244}, {"filename": "/assets/Objects/fan_16x8_gear2.hs", "start": 46801244, "end": 46803025}, {"filename": "/assets/Objects/fan_16x8_gear3.hs", "start": 46803025, "end": 46804806}, {"filename": "/assets/Objects/fan_16x8_gear4.hs", "start": 46804806, "end": 46806587}, {"filename": "/assets/Objects/fan_24x8.hs", "start": 46806587, "end": 46808769}, {"filename": "/assets/Objects/fan_24x8_gear2.hs", "start": 46808769, "end": 46810951}, {"filename": "/assets/Objects/fan_24x8_gear3.hs", "start": 46810951, "end": 46813133}, {"filename": "/assets/Objects/fan_24x8_gear4.hs", "start": 46813133, "end": 46815315}, {"filename": "/assets/Objects/fan_8x8.hs", "start": 46815315, "end": 46816804}, {"filename": "/assets/Objects/fan_8x8_gear2.hs", "start": 46816804, "end": 46818299}, {"filename": "/assets/Objects/fan_8x8_gear3.hs", "start": 46818299, "end": 46819793}, {"filename": "/assets/Objects/fan_8x8_gear4.hs", "start": 46819793, "end": 46821278}, {"filename": "/assets/Objects/fan_8x8_w_cable.hs", "start": 46821278, "end": 46822664}, {"filename": "/assets/Objects/fan_8x8_w_cable_gear2.hs", "start": 46822664, "end": 46824050}, {"filename": "/assets/Objects/fan_8x8_w_cable_gear3.hs", "start": 46824050, "end": 46825436}, {"filename": "/assets/Objects/fan_8x8_w_cable_gear4.hs", "start": 46825436, "end": 46826822}, {"filename": "/assets/Objects/fan_cable.hs", "start": 46826822, "end": 46827004}, {"filename": "/assets/Objects/fan_vacuum.hs", "start": 46827004, "end": 46827615}, {"filename": "/assets/Objects/fan_vacuum_gear2.hs", "start": 46827615, "end": 46828226}, {"filename": "/assets/Objects/fan_vacuum_gear3.hs", "start": 46828226, "end": 46828837}, {"filename": "/assets/Objects/fan_vacuum_gear4.hs", "start": 46828837, "end": 46829448}, {"filename": "/assets/Objects/fan_vacuum_tube.hs", "start": 46829448, "end": 46829907}, {"filename": "/assets/Objects/icicle.hs", "start": 46829907, "end": 46831057}, {"filename": "/assets/Objects/icicle_corner.hs", "start": 46831057, "end": 46832019}, {"filename": "/assets/Objects/icicle_corner_left.hs", "start": 46832019, "end": 46832985}, {"filename": "/assets/Objects/icicle_large.hs", "start": 46832985, "end": 46834336}, {"filename": "/assets/Objects/icicle_medium.hs", "start": 46834336, "end": 46835504}, {"filename": "/assets/Objects/icicle_small.hs", "start": 46835504, "end": 46836438}, {"filename": "/assets/Objects/jagged_large.hs", "start": 46836438, "end": 46837005}, {"filename": "/assets/Objects/jagged_medium.hs", "start": 46837005, "end": 46837565}, {"filename": "/assets/Objects/jagged_overlay.hs", "start": 46837565, "end": 46837750}, {"filename": "/assets/Objects/jagged_overlay_flipped.hs", "start": 46837750, "end": 46837936}, {"filename": "/assets/Objects/jagged_small.hs", "start": 46837936, "end": 46838470}, {"filename": "/assets/Objects/m_pipe_bend_1.hs", "start": 46838470, "end": 46838964}, {"filename": "/assets/Objects/m_pipe_bend_2.hs", "start": 46838964, "end": 46839458}, {"filename": "/assets/Objects/m_pipe_connector_90.hs", "start": 46839458, "end": 46840023}, {"filename": "/assets/Objects/m_pipe_elbow_1.hs", "start": 46840023, "end": 46840513}, {"filename": "/assets/Objects/m_pipe_elbow_2.hs", "start": 46840513, "end": 46840985}, {"filename": "/assets/Objects/m_pipe_into_wall_1.hs", "start": 46840985, "end": 46841435}, {"filename": "/assets/Objects/m_pipe_into_wall_2.hs", "start": 46841435, "end": 46841885}, {"filename": "/assets/Objects/m_pipe_spout_base.hs", "start": 46841885, "end": 46842298}, {"filename": "/assets/Objects/m_pipe_straight.hs", "start": 46842298, "end": 46842720}, {"filename": "/assets/Objects/m_pipe_straight_long.hs", "start": 46842720, "end": 46843137}, {"filename": "/assets/Objects/m_pipe_straight_short.hs", "start": 46843137, "end": 46843567}, {"filename": "/assets/Objects/mystery_cave_empty.hs", "start": 46843567, "end": 46844035}, {"filename": "/assets/Objects/mystery_cave_particle_spawner.hs", "start": 46844035, "end": 46844588}, {"filename": "/assets/Objects/mystery_cave_slant_high.hs", "start": 46844588, "end": 46845044}, {"filename": "/assets/Objects/mystery_cave_slant_low.hs", "start": 46845044, "end": 46845475}, {"filename": "/assets/Objects/mystery_cave_slant_mid.hs", "start": 46845475, "end": 46845859}, {"filename": "/assets/Objects/mystery_cave_square.hs", "start": 46845859, "end": 46846273}, {"filename": "/assets/Objects/mystery_dirt_slant_high.hs", "start": 46846273, "end": 46846780}, {"filename": "/assets/Objects/mystery_dirt_slant_low.hs", "start": 46846780, "end": 46847270}, {"filename": "/assets/Objects/mystery_dirt_slant_mid.hs", "start": 46847270, "end": 46847702}, {"filename": "/assets/Objects/mystery_dirt_square.hs", "start": 46847702, "end": 46848175}, {"filename": "/assets/Objects/mystery_drain.hs", "start": 46848175, "end": 46849165}, {"filename": "/assets/Objects/mystery_drain_flipped.hs", "start": 46849165, "end": 46850154}, {"filename": "/assets/Objects/mystery_spout.hs", "start": 46850154, "end": 46851062}, {"filename": "/assets/Objects/path_locking_elbow.hs", "start": 46851062, "end": 46851272}, {"filename": "/assets/Objects/path_locking_elbow_2.hs", "start": 46851272, "end": 46851484}, {"filename": "/assets/Objects/path_locking_elbow_3.hs", "start": 46851484, "end": 46851696}, {"filename": "/assets/Objects/path_locking_elbow_4.hs", "start": 46851696, "end": 46851908}, {"filename": "/assets/Objects/path_locking_elbow_5.hs", "start": 46851908, "end": 46852120}, {"filename": "/assets/Objects/path_locking_elbow_6.hs", "start": 46852120, "end": 46852332}, {"filename": "/assets/Objects/path_locking_end.hs", "start": 46852332, "end": 46852552}, {"filename": "/assets/Objects/path_locking_end_right.hs", "start": 46852552, "end": 46852773}, {"filename": "/assets/Objects/path_locking_mid.hs", "start": 46852773, "end": 46852988}, {"filename": "/assets/Objects/path_smooth_end.hs", "start": 46852988, "end": 46853215}, {"filename": "/assets/Objects/path_smooth_end_right.hs", "start": 46853215, "end": 46853443}, {"filename": "/assets/Objects/path_smooth_mid.hs", "start": 46853443, "end": 46853669}, {"filename": "/assets/Objects/path_smooth_vertical_end_bottom.hs", "start": 46853669, "end": 46853896}, {"filename": "/assets/Objects/path_smooth_vertical_end_top.hs", "start": 46853896, "end": 46854120}, {"filename": "/assets/Objects/path_smooth_vertical_mid.hs", "start": 46854120, "end": 46854340}, {"filename": "/assets/Objects/path_stopper.hs", "start": 46854340, "end": 46854549}, {"filename": "/assets/Objects/path_vertical_locking_end_bottom.hs", "start": 46854549, "end": 46854769}, {"filename": "/assets/Objects/path_vertical_locking_end_top.hs", "start": 46854769, "end": 46854986}, {"filename": "/assets/Objects/path_vertical_locking_mid.hs", "start": 46854986, "end": 46855199}, {"filename": "/assets/Objects/pipe_bend_1.hs", "start": 46855199, "end": 46855691}, {"filename": "/assets/Objects/pipe_bend_2.hs", "start": 46855691, "end": 46856183}, {"filename": "/assets/Objects/pipe_connector_90.hs", "start": 46856183, "end": 46856746}, {"filename": "/assets/Objects/pipe_connector_end.hs", "start": 46856746, "end": 46857175}, {"filename": "/assets/Objects/pipe_elbow_1.hs", "start": 46857175, "end": 46857663}, {"filename": "/assets/Objects/pipe_elbow_2.hs", "start": 46857663, "end": 46858133}, {"filename": "/assets/Objects/pipe_into_wall_1.hs", "start": 46858133, "end": 46858581}, {"filename": "/assets/Objects/pipe_into_wall_2.hs", "start": 46858581, "end": 46859029}, {"filename": "/assets/Objects/pipe_spout_base.hs", "start": 46859029, "end": 46859440}, {"filename": "/assets/Objects/pipe_straight.hs", "start": 46859440, "end": 46859860}, {"filename": "/assets/Objects/pipe_straight_long.hs", "start": 46859860, "end": 46860275}, {"filename": "/assets/Objects/pipe_straight_short.hs", "start": 46860275, "end": 46860703}, {"filename": "/assets/Objects/pipe_t_joint.hs", "start": 46860703, "end": 46861304}, {"filename": "/assets/Objects/pipe_y_switch_blocked_l.hs", "start": 46861304, "end": 46862881}, {"filename": "/assets/Objects/pipe_y_switch_blocked_r.hs", "start": 46862881, "end": 46864465}, {"filename": "/assets/Objects/pipe_y_switch_toggle.hs", "start": 46864465, "end": 46865880}, {"filename": "/assets/Objects/shower_head.hs", "start": 46865880, "end": 46866816}, {"filename": "/assets/Objects/shower_head_allie.hs", "start": 46866816, "end": 46867569}, {"filename": "/assets/Objects/shower_head_cranky.hs", "start": 46867569, "end": 46868482}, {"filename": "/assets/Objects/star.hs", "start": 46868482, "end": 46869445}, {"filename": "/assets/Objects/star_baby.hs", "start": 46869445, "end": 46870580}, {"filename": "/assets/Objects/star_bunny.hs", "start": 46870580, "end": 46871575}, {"filename": "/assets/Objects/star_frankenweenie_ducks.hs", "start": 46871575, "end": 46872589}, {"filename": "/assets/Objects/star_mega.hs", "start": 46872589, "end": 46873737}, {"filename": "/assets/Objects/star_note_1.hs", "start": 46873737, "end": 46875186}, {"filename": "/assets/Objects/star_note_2.hs", "start": 46875186, "end": 46876667}, {"filename": "/assets/Objects/star_note_3.hs", "start": 46876667, "end": 46878147}, {"filename": "/assets/Objects/star_note_4.hs", "start": 46878147, "end": 46879629}, {"filename": "/assets/Objects/star_note_5.hs", "start": 46879629, "end": 46881110}, {"filename": "/assets/Objects/star_note_6.hs", "start": 46881110, "end": 46882591}, {"filename": "/assets/Objects/star_note_allie_1.hs", "start": 46882591, "end": 46884046}, {"filename": "/assets/Objects/star_note_allie_2.hs", "start": 46884046, "end": 46885493}, {"filename": "/assets/Objects/star_note_allie_3.hs", "start": 46885493, "end": 46886979}, {"filename": "/assets/Objects/star_note_allie_4.hs", "start": 46886979, "end": 46888467}, {"filename": "/assets/Objects/star_note_allie_5.hs", "start": 46888467, "end": 46889954}, {"filename": "/assets/Objects/star_note_allie_6.hs", "start": 46889954, "end": 46891441}, {"filename": "/assets/Objects/star_note_cranky_1.hs", "start": 46891441, "end": 46892897}, {"filename": "/assets/Objects/star_note_cranky_2.hs", "start": 46892897, "end": 46894385}, {"filename": "/assets/Objects/star_note_cranky_3.hs", "start": 46894385, "end": 46895872}, {"filename": "/assets/Objects/star_note_cranky_4.hs", "start": 46895872, "end": 46897361}, {"filename": "/assets/Objects/star_note_cranky_5.hs", "start": 46897361, "end": 46898849}, {"filename": "/assets/Objects/star_note_cranky_6.hs", "start": 46898849, "end": 46900337}, {"filename": "/assets/Objects/star_poison.hs", "start": 46900337, "end": 46901482}, {"filename": "/assets/Objects/star_steam.hs", "start": 46901482, "end": 46902690}, {"filename": "/assets/Objects/star_steam_allie.hs", "start": 46902690, "end": 46903907}, {"filename": "/assets/Objects/star_teleport.hs", "start": 46903907, "end": 46905129}, {"filename": "/assets/Objects/swampy_shower_head.hs", "start": 46905129, "end": 46906026}, {"filename": "/assets/Objects/switch.hs", "start": 46906026, "end": 46906881}, {"filename": "/assets/Objects/switch_blue.hs", "start": 46906881, "end": 46907741}, {"filename": "/assets/Objects/switch_brown.hs", "start": 46907741, "end": 46908602}, {"filename": "/assets/Objects/switch_fan1.hs", "start": 46908602, "end": 46909456}, {"filename": "/assets/Objects/switch_fan2.hs", "start": 46909456, "end": 46910310}, {"filename": "/assets/Objects/switch_fan3.hs", "start": 46910310, "end": 46911164}, {"filename": "/assets/Objects/switch_fan4.hs", "start": 46911164, "end": 46912018}, {"filename": "/assets/Objects/switch_frankenweenie.hs", "start": 46912018, "end": 46912915}, {"filename": "/assets/Objects/switch_green.hs", "start": 46912915, "end": 46913776}, {"filename": "/assets/Objects/switch_momentary.hs", "start": 46913776, "end": 46915102}, {"filename": "/assets/Objects/switch_momentary_blue.hs", "start": 46915102, "end": 46916438}, {"filename": "/assets/Objects/switch_momentary_brown.hs", "start": 46916438, "end": 46917760}, {"filename": "/assets/Objects/switch_momentary_green.hs", "start": 46917760, "end": 46919098}, {"filename": "/assets/Objects/touch_spout.hs", "start": 46919098, "end": 46920217}, {"filename": "/assets/Objects/touch_spout_generic.hs", "start": 46920217, "end": 46921338}, {"filename": "/assets/Objects/touch_spout_mud.hs", "start": 46921338, "end": 46922453}, {"filename": "/assets/Objects/touch_spout_mud_dry.hs", "start": 46922453, "end": 46923733}, {"filename": "/assets/Objects/touch_spout_murky.hs", "start": 46923733, "end": 46924856}, {"filename": "/assets/Objects/touch_spout_sludge.hs", "start": 46924856, "end": 46925975}, {"filename": "/assets/Objects/touch_spout_steam.hs", "start": 46925975, "end": 46927094}, {"filename": "/assets/Objects/vacuum_drain.hs", "start": 46927094, "end": 46928238}, {"filename": "/assets/Objects/wall_16x8.hs", "start": 46928238, "end": 46928994}, {"filename": "/assets/Objects/wall_16x8_blue.hs", "start": 46928994, "end": 46929765}, {"filename": "/assets/Objects/wall_16x8_brown.hs", "start": 46929765, "end": 46930539}, {"filename": "/assets/Objects/wall_16x8_frankenweenie.hs", "start": 46930539, "end": 46931337}, {"filename": "/assets/Objects/wall_16x8_green.hs", "start": 46931337, "end": 46932111}, {"filename": "/assets/Objects/wall_16x8_locking_pivot.hs", "start": 46932111, "end": 46932826}, {"filename": "/assets/Objects/wall_16x8_sliding.hs", "start": 46932826, "end": 46933437}, {"filename": "/assets/Objects/wall_16x8_sliding_right.hs", "start": 46933437, "end": 46934049}, {"filename": "/assets/Objects/wall_16x8_sliding_updown.hs", "start": 46934049, "end": 46934658}, {"filename": "/assets/Objects/wall_16x8_sliding_updown_down.hs", "start": 46934658, "end": 46935268}, {"filename": "/assets/Objects/wall_24x8.hs", "start": 46935268, "end": 46936131}, {"filename": "/assets/Objects/wall_24x8_L_sliding.hs", "start": 46936131, "end": 46937034}, {"filename": "/assets/Objects/wall_24x8_blue.hs", "start": 46937034, "end": 46937917}, {"filename": "/assets/Objects/wall_24x8_brown.hs", "start": 46937917, "end": 46938804}, {"filename": "/assets/Objects/wall_24x8_frankenweenie.hs", "start": 46938804, "end": 46939723}, {"filename": "/assets/Objects/wall_24x8_green.hs", "start": 46939723, "end": 46940610}, {"filename": "/assets/Objects/wall_24x8_locking.hs", "start": 46940610, "end": 46941330}, {"filename": "/assets/Objects/wall_24x8_locking_pivot.hs", "start": 46941330, "end": 46942153}, {"filename": "/assets/Objects/wall_24x8_locking_updown.hs", "start": 46942153, "end": 46942871}, {"filename": "/assets/Objects/wall_24x8_no_gear.hs", "start": 46942871, "end": 46943587}, {"filename": "/assets/Objects/wall_24x8_pivot.hs", "start": 46943587, "end": 46944442}, {"filename": "/assets/Objects/wall_24x8_pivot_blue.hs", "start": 46944442, "end": 46945317}, {"filename": "/assets/Objects/wall_24x8_pivot_brown.hs", "start": 46945317, "end": 46946196}, {"filename": "/assets/Objects/wall_24x8_pivot_green.hs", "start": 46946196, "end": 46947075}, {"filename": "/assets/Objects/wall_24x8_sliding.hs", "start": 46947075, "end": 46947795}, {"filename": "/assets/Objects/wall_24x8_sliding_pivot.hs", "start": 46947795, "end": 46948618}, {"filename": "/assets/Objects/wall_24x8_sliding_updown.hs", "start": 46948618, "end": 46949336}, {"filename": "/assets/Objects/wall_8x8.hs", "start": 46949336, "end": 46949992}, {"filename": "/assets/Objects/wall_8x8_blue.hs", "start": 46949992, "end": 46950658}, {"filename": "/assets/Objects/wall_8x8_brown.hs", "start": 46950658, "end": 46951326}, {"filename": "/assets/Objects/wall_8x8_frankenweenie.hs", "start": 46951326, "end": 46952010}, {"filename": "/assets/Objects/wall_8x8_green.hs", "start": 46952010, "end": 46952678}, {"filename": "/assets/Objects/wall_8x8_locking.hs", "start": 46952678, "end": 46953178}, {"filename": "/assets/Objects/wall_8x8_plain.hs", "start": 46953178, "end": 46953691}, {"filename": "/assets/Objects/wall_8x8_plain_blue.hs", "start": 46953691, "end": 46954209}, {"filename": "/assets/Objects/wall_8x8_plain_brown.hs", "start": 46954209, "end": 46954728}, {"filename": "/assets/Objects/wall_8x8_plain_frankenweenie.hs", "start": 46954728, "end": 46955255}, {"filename": "/assets/Objects/wall_8x8_plain_green.hs", "start": 46955255, "end": 46955774}, {"filename": "/assets/Objects/wall_8x8_sliding.hs", "start": 46955774, "end": 46956158}, {"filename": "/assets/Objects/x_flat_drain.hs", "start": 46956158, "end": 46956771}, {"filename": "/assets/Objects/x_food_01.hs", "start": 46956771, "end": 46957460}, {"filename": "/assets/Objects/x_food_02.hs", "start": 46957460, "end": 46958142}, {"filename": "/assets/Objects/x_food_03.hs", "start": 46958142, "end": 46958824}, {"filename": "/assets/Objects/x_food_04.hs", "start": 46958824, "end": 46959513}, {"filename": "/assets/Objects/x_food_05.hs", "start": 46959513, "end": 46960202}, {"filename": "/assets/Objects/x_food_06.hs", "start": 46960202, "end": 46960892}, {"filename": "/assets/Objects/x_food_07.hs", "start": 46960892, "end": 46961580}, {"filename": "/assets/Objects/x_food_08.hs", "start": 46961580, "end": 46962267}, {"filename": "/assets/Objects/x_food_09.hs", "start": 46962267, "end": 46962957}, {"filename": "/assets/Objects/x_food_10.hs", "start": 46962957, "end": 46963639}, {"filename": "/assets/Objects/x_food_11.hs", "start": 46963639, "end": 46964324}, {"filename": "/assets/Objects/x_food_12.hs", "start": 46964324, "end": 46965011}, {"filename": "/assets/Objects/x_food_13.hs", "start": 46965011, "end": 46965693}, {"filename": "/assets/Objects/x_food_14.hs", "start": 46965693, "end": 46966375}, {"filename": "/assets/Objects/x_food_15.hs", "start": 46966375, "end": 46967057}, {"filename": "/assets/Objects/x_food_16.hs", "start": 46967057, "end": 46967739}, {"filename": "/assets/Objects/x_food_17.hs", "start": 46967739, "end": 46968421}, {"filename": "/assets/Objects/x_food_18.hs", "start": 46968421, "end": 46969103}, {"filename": "/assets/Objects/x_food_19.hs", "start": 46969103, "end": 46969785}, {"filename": "/assets/Objects/x_food_20.hs", "start": 46969785, "end": 46970467}, {"filename": "/assets/Objects/x_food_21.hs", "start": 46970467, "end": 46971149}, {"filename": "/assets/Objects/x_food_22.hs", "start": 46971149, "end": 46971831}, {"filename": "/assets/Objects/x_food_23.hs", "start": 46971831, "end": 46972513}, {"filename": "/assets/Objects/x_food_24.hs", "start": 46972513, "end": 46973195}, {"filename": "/assets/Objects/x_food_25.hs", "start": 46973195, "end": 46973877}, {"filename": "/assets/Objects/x_food_26.hs", "start": 46973877, "end": 46974559}, {"filename": "/assets/Objects/x_food_27.hs", "start": 46974559, "end": 46975241}, {"filename": "/assets/Objects/x_food_28.hs", "start": 46975241, "end": 46975923}, {"filename": "/assets/Objects/xx_floater_ducky.hs", "start": 46975923, "end": 46978569}, {"filename": "/assets/Objects/z_collectible_00.hs", "start": 46978569, "end": 46979244}, {"filename": "/assets/Objects/z_collectible_01.hs", "start": 46979244, "end": 46979874}, {"filename": "/assets/Objects/z_collectible_02.hs", "start": 46979874, "end": 46980550}, {"filename": "/assets/Objects/z_collectible_03.hs", "start": 46980550, "end": 46981151}, {"filename": "/assets/Objects/z_collectible_04.hs", "start": 46981151, "end": 46981803}, {"filename": "/assets/Objects/z_collectible_05.hs", "start": 46981803, "end": 46982465}, {"filename": "/assets/Objects/z_collectible_06.hs", "start": 46982465, "end": 46983094}, {"filename": "/assets/Objects/z_collectible_07.hs", "start": 46983094, "end": 46983807}, {"filename": "/assets/Objects/z_collectible_08.hs", "start": 46983807, "end": 46984464}, {"filename": "/assets/Objects/z_collectible_09.hs", "start": 46984464, "end": 46985178}, {"filename": "/assets/Objects/z_collectible_10.hs", "start": 46985178, "end": 46985863}, {"filename": "/assets/Objects/z_collectible_11.hs", "start": 46985863, "end": 46986462}, {"filename": "/assets/Objects/z_collectible_12.hs", "start": 46986462, "end": 46987119}, {"filename": "/assets/Objects/z_collectible_13.hs", "start": 46987119, "end": 46987805}, {"filename": "/assets/Objects/z_collectible_14.hs", "start": 46987805, "end": 46988464}, {"filename": "/assets/Objects/z_collectible_15.hs", "start": 46988464, "end": 46989092}, {"filename": "/assets/Objects/z_collectible_16.hs", "start": 46989092, "end": 46989720}, {"filename": "/assets/Objects/z_collectible_17.hs", "start": 46989720, "end": 46990431}, {"filename": "/assets/Objects/z_collectible_18.hs", "start": 46990431, "end": 46991113}, {"filename": "/assets/Objects/z_collectible_19.hs", "start": 46991113, "end": 46991767}, {"filename": "/assets/Objects/z_collectible_20.hs", "start": 46991767, "end": 46992502}, {"filename": "/assets/Objects/z_collectible_21.hs", "start": 46992502, "end": 46993217}, {"filename": "/assets/Objects/z_collectible_22.hs", "start": 46993217, "end": 46993847}, {"filename": "/assets/Objects/z_collectible_23.hs", "start": 46993847, "end": 46994504}, {"filename": "/assets/Objects/z_collectible_24.hs", "start": 46994504, "end": 46995168}, {"filename": "/assets/Objects/z_collectible_25.hs", "start": 46995168, "end": 46995801}, {"filename": "/assets/Objects/z_collectible_26.hs", "start": 46995801, "end": 46996431}, {"filename": "/assets/Objects/z_collectible_27.hs", "start": 46996431, "end": 46997064}, {"filename": "/assets/Objects/z_collectible_28.hs", "start": 46997064, "end": 46997785}, {"filename": "/assets/Objects/z_collectible_29.hs", "start": 46997785, "end": 46998511}, {"filename": "/assets/Objects/z_collectible_30.hs", "start": 46998511, "end": 46999171}, {"filename": "/assets/Objects/z_collectible_31.hs", "start": 46999171, "end": 46999837}, {"filename": "/assets/Objects/z_collectible_32.hs", "start": 46999837, "end": 47000499}, {"filename": "/assets/Objects/z_collectible_33.hs", "start": 47000499, "end": 47001220}, {"filename": "/assets/Objects/z_collectible_34.hs", "start": 47001220, "end": 47001910}, {"filename": "/assets/Objects/z_collectible_35.hs", "start": 47001910, "end": 47002571}, {"filename": "/assets/Objects/z_collectible_36.hs", "start": 47002571, "end": 47003328}, {"filename": "/assets/Objects/z_collectible_37.hs", "start": 47003328, "end": 47003961}, {"filename": "/assets/Objects/z_collectible_38.hs", "start": 47003961, "end": 47004590}, {"filename": "/assets/Objects/z_collectible_39.hs", "start": 47004590, "end": 47005280}, {"filename": "/assets/Objects/z_collectible_40.hs", "start": 47005280, "end": 47006029}, {"filename": "/assets/Objects/z_collectible_41.hs", "start": 47006029, "end": 47006690}, {"filename": "/assets/Objects/z_collectible_42.hs", "start": 47006690, "end": 47007351}, {"filename": "/assets/Objects/z_collectible_43.hs", "start": 47007351, "end": 47008014}, {"filename": "/assets/Objects/z_collectible_44.hs", "start": 47008014, "end": 47008706}, {"filename": "/assets/Objects/z_collectible_45.hs", "start": 47008706, "end": 47009308}, {"filename": "/assets/Objects/z_collectible_46.hs", "start": 47009308, "end": 47010029}, {"filename": "/assets/Objects/z_collectible_47.hs", "start": 47010029, "end": 47010722}, {"filename": "/assets/Objects/z_collectible_48.hs", "start": 47010722, "end": 47011353}, {"filename": "/assets/Objects/z_collectible_49.hs", "start": 47011353, "end": 47012047}, {"filename": "/assets/Objects/z_collectible_50.hs", "start": 47012047, "end": 47012739}, {"filename": "/assets/Objects/z_collectible_51.hs", "start": 47012739, "end": 47013699}, {"filename": "/assets/Objects/z_collectible_52.hs", "start": 47013699, "end": 47014421}, {"filename": "/assets/Objects/z_collectible_53.hs", "start": 47014421, "end": 47015171}, {"filename": "/assets/Objects/z_collectible_54.hs", "start": 47015171, "end": 47015944}, {"filename": "/assets/Objects/z_collectible_55.hs", "start": 47015944, "end": 47016883}, {"filename": "/assets/Objects/z_collectible_56.hs", "start": 47016883, "end": 47017574}, {"filename": "/assets/Objects/z_collectible_57.hs", "start": 47017574, "end": 47018473}, {"filename": "/assets/Objects/z_collectible_58.hs", "start": 47018473, "end": 47019453}, {"filename": "/assets/Objects/z_collectible_59.hs", "start": 47019453, "end": 47020390}, {"filename": "/assets/Objects/z_collectible_allie_00.hs", "start": 47020390, "end": 47021452}, {"filename": "/assets/Objects/z_collectible_allie_01.hs", "start": 47021452, "end": 47022346}, {"filename": "/assets/Objects/z_collectible_allie_02.hs", "start": 47022346, "end": 47023449}, {"filename": "/assets/Objects/z_collectible_allie_03.hs", "start": 47023449, "end": 47024468}, {"filename": "/assets/Objects/z_collectible_allie_04.hs", "start": 47024468, "end": 47025406}, {"filename": "/assets/Objects/z_collectible_allie_05.hs", "start": 47025406, "end": 47026634}, {"filename": "/assets/Objects/z_collectible_allie_06.hs", "start": 47026634, "end": 47027864}, {"filename": "/assets/Objects/z_collectible_allie_07.hs", "start": 47027864, "end": 47028840}, {"filename": "/assets/Objects/z_collectible_allie_08.hs", "start": 47028840, "end": 47029822}, {"filename": "/assets/Objects/z_collectible_allie_09.hs", "start": 47029822, "end": 47031129}, {"filename": "/assets/Objects/z_collectible_allie_10.hs", "start": 47031129, "end": 47032230}, {"filename": "/assets/Objects/z_collectible_allie_11.hs", "start": 47032230, "end": 47033211}, {"filename": "/assets/Objects/z_collectible_allie_12.hs", "start": 47033211, "end": 47034154}, {"filename": "/assets/Objects/z_collectible_allie_13.hs", "start": 47034154, "end": 47035094}, {"filename": "/assets/Objects/z_collectible_allie_14.hs", "start": 47035094, "end": 47036196}, {"filename": "/assets/Objects/z_collectible_allie_15.hs", "start": 47036196, "end": 47037218}, {"filename": "/assets/Objects/z_collectible_allie_16.hs", "start": 47037218, "end": 47038236}, {"filename": "/assets/Objects/z_collectible_allie_17.hs", "start": 47038236, "end": 47039178}, {"filename": "/assets/Objects/z_collectible_allie_18.hs", "start": 47039178, "end": 47039913}, {"filename": "/assets/Objects/z_collectible_allie_19.hs", "start": 47039913, "end": 47040689}, {"filename": "/assets/Objects/z_collectible_allie_20.hs", "start": 47040689, "end": 47041794}, {"filename": "/assets/Objects/z_collectible_allie_21.hs", "start": 47041794, "end": 47042983}, {"filename": "/assets/Objects/z_collectible_allie_22.hs", "start": 47042983, "end": 47044005}, {"filename": "/assets/Objects/z_collectible_allie_23.hs", "start": 47044005, "end": 47044908}, {"filename": "/assets/Objects/z_collectible_cranky_03.hs", "start": 47044908, "end": 47045806}, {"filename": "/assets/Objects/z_collectible_cranky_04.hs", "start": 47045806, "end": 47046664}, {"filename": "/assets/Objects/z_collectible_cranky_05.hs", "start": 47046664, "end": 47047562}, {"filename": "/assets/Objects/z_collectible_cranky_06.hs", "start": 47047562, "end": 47048634}, {"filename": "/assets/Objects/z_collectible_cranky_07.hs", "start": 47048634, "end": 47049667}, {"filename": "/assets/Objects/z_collectible_cranky_08.hs", "start": 47049667, "end": 47050649}, {"filename": "/assets/Objects/z_collectible_cranky_09.hs", "start": 47050649, "end": 47051633}, {"filename": "/assets/Objects/z_collectible_cranky_10.hs", "start": 47051633, "end": 47052616}, {"filename": "/assets/Objects/z_collectible_cranky_11.hs", "start": 47052616, "end": 47053637}, {"filename": "/assets/Objects/z_collectible_cranky_12.hs", "start": 47053637, "end": 47054621}, {"filename": "/assets/Objects/z_collectible_cranky_13.hs", "start": 47054621, "end": 47055599}, {"filename": "/assets/Objects/z_collectible_cranky_14.hs", "start": 47055599, "end": 47056457}, {"filename": "/assets/Objects/z_collectible_cranky_15.hs", "start": 47056457, "end": 47057364}, {"filename": "/assets/Objects/z_collectible_cranky_16.hs", "start": 47057364, "end": 47058222}, {"filename": "/assets/Objects/z_collectible_cranky_17.hs", "start": 47058222, "end": 47058998}, {"filename": "/assets/Objects/z_collectible_cranky_18.hs", "start": 47058998, "end": 47059943}, {"filename": "/assets/Objects/z_collectible_cranky_19.hs", "start": 47059943, "end": 47060926}, {"filename": "/assets/Objects/z_collectible_cranky_20.hs", "start": 47060926, "end": 47061946}, {"filename": "/assets/Objects/z_collectible_cranky_21.hs", "start": 47061946, "end": 47062848}, {"filename": "/assets/Objects/z_collectible_cranky_22.hs", "start": 47062848, "end": 47064072}, {"filename": "/assets/Objects/z_collectible_cranky_23.hs", "start": 47064072, "end": 47064973}, {"filename": "/assets/Objects/z_collectible_cranky_24.hs", "start": 47064973, "end": 47065873}, {"filename": "/assets/Objects/z_collectible_cranky_25.hs", "start": 47065873, "end": 47066896}, {"filename": "/assets/Objects/z_collectible_cranky_26.hs", "start": 47066896, "end": 47067753}, {"filename": "/assets/Objects/z_collectible_franken_01.hs", "start": 47067753, "end": 47068769}, {"filename": "/assets/Objects/z_collectible_franken_02.hs", "start": 47068769, "end": 47069459}, {"filename": "/assets/Objects/z_collectible_franken_03.hs", "start": 47069459, "end": 47070514}, {"filename": "/assets/PuppetShows/intro_pack_1.ps", "start": 47070514, "end": 47071543}, {"filename": "/assets/PuppetShows/intro_pack_10.ps", "start": 47071543, "end": 47072073}, {"filename": "/assets/PuppetShows/intro_pack_101.ps", "start": 47072073, "end": 47072835}, {"filename": "/assets/PuppetShows/intro_pack_101_camHeight.xml", "start": 47072835, "end": 47074464}, {"filename": "/assets/PuppetShows/intro_pack_101_camPosX.xml", "start": 47074464, "end": 47076262}, {"filename": "/assets/PuppetShows/intro_pack_101_camPosY.xml", "start": 47076262, "end": 47078260}, {"filename": "/assets/PuppetShows/intro_pack_102.ps", "start": 47078260, "end": 47078779}, {"filename": "/assets/PuppetShows/intro_pack_102_camHeight.xml", "start": 47078779, "end": 47079583}, {"filename": "/assets/PuppetShows/intro_pack_102_camPosX.xml", "start": 47079583, "end": 47081234}, {"filename": "/assets/PuppetShows/intro_pack_102_camPosY.xml", "start": 47081234, "end": 47082721}, {"filename": "/assets/PuppetShows/intro_pack_103.ps", "start": 47082721, "end": 47083255}, {"filename": "/assets/PuppetShows/intro_pack_103_camHeight.xml", "start": 47083255, "end": 47085050}, {"filename": "/assets/PuppetShows/intro_pack_103_camPosX.xml", "start": 47085050, "end": 47086690}, {"filename": "/assets/PuppetShows/intro_pack_103_camPosY.xml", "start": 47086690, "end": 47088840}, {"filename": "/assets/PuppetShows/intro_pack_104.ps", "start": 47088840, "end": 47089385}, {"filename": "/assets/PuppetShows/intro_pack_104_camHeight.xml", "start": 47089385, "end": 47090842}, {"filename": "/assets/PuppetShows/intro_pack_104_camPosX.xml", "start": 47090842, "end": 47096162}, {"filename": "/assets/PuppetShows/intro_pack_104_camPosY.xml", "start": 47096162, "end": 47101425}, {"filename": "/assets/PuppetShows/intro_pack_104_end.ps", "start": 47101425, "end": 47101961}, {"filename": "/assets/PuppetShows/intro_pack_104_end_camHeight.xml", "start": 47101961, "end": 47102575}, {"filename": "/assets/PuppetShows/intro_pack_104_end_camPosX.xml", "start": 47102575, "end": 47103692}, {"filename": "/assets/PuppetShows/intro_pack_104_end_camPosY.xml", "start": 47103692, "end": 47104806}, {"filename": "/assets/PuppetShows/intro_pack_10_camHeight.xml", "start": 47104806, "end": 47107258}, {"filename": "/assets/PuppetShows/intro_pack_10_camPosX.xml", "start": 47107258, "end": 47109406}, {"filename": "/assets/PuppetShows/intro_pack_10_camPosY.xml", "start": 47109406, "end": 47112191}, {"filename": "/assets/PuppetShows/intro_pack_1_camHeight.xml", "start": 47112191, "end": 47113065}, {"filename": "/assets/PuppetShows/intro_pack_1_camPosX.xml", "start": 47113065, "end": 47115002}, {"filename": "/assets/PuppetShows/intro_pack_1_camPosY.xml", "start": 47115002, "end": 47117111}, {"filename": "/assets/PuppetShows/intro_pack_1_lite.ps", "start": 47117111, "end": 47118140}, {"filename": "/assets/PuppetShows/intro_pack_1_lite_camHeight.xml", "start": 47118140, "end": 47119014}, {"filename": "/assets/PuppetShows/intro_pack_1_lite_camPosX.xml", "start": 47119014, "end": 47120951}, {"filename": "/assets/PuppetShows/intro_pack_1_lite_camPosY.xml", "start": 47120951, "end": 47123060}, {"filename": "/assets/PuppetShows/intro_pack_2.ps", "start": 47123060, "end": 47123573}, {"filename": "/assets/PuppetShows/intro_pack_201.ps", "start": 47123573, "end": 47124122}, {"filename": "/assets/PuppetShows/intro_pack_201_camHeight.xml", "start": 47124122, "end": 47126040}, {"filename": "/assets/PuppetShows/intro_pack_201_camPosX.xml", "start": 47126040, "end": 47127862}, {"filename": "/assets/PuppetShows/intro_pack_201_camPosY.xml", "start": 47127862, "end": 47130486}, {"filename": "/assets/PuppetShows/intro_pack_2_camHeight.xml", "start": 47130486, "end": 47131615}, {"filename": "/assets/PuppetShows/intro_pack_2_camPosX.xml", "start": 47131615, "end": 47133423}, {"filename": "/assets/PuppetShows/intro_pack_2_camPosY.xml", "start": 47133423, "end": 47135403}, {"filename": "/assets/PuppetShows/intro_pack_2_lite.ps", "start": 47135403, "end": 47136256}, {"filename": "/assets/PuppetShows/intro_pack_2_lite_camHeight.xml", "start": 47136256, "end": 47139089}, {"filename": "/assets/PuppetShows/intro_pack_2_lite_camPosX.xml", "start": 47139089, "end": 47145896}, {"filename": "/assets/PuppetShows/intro_pack_2_lite_camPosY.xml", "start": 47145896, "end": 47152152}, {"filename": "/assets/PuppetShows/intro_pack_3.ps", "start": 47152152, "end": 47152666}, {"filename": "/assets/PuppetShows/intro_pack_301.ps", "start": 47152666, "end": 47153197}, {"filename": "/assets/PuppetShows/intro_pack_301_camHeight.xml", "start": 47153197, "end": 47154859}, {"filename": "/assets/PuppetShows/intro_pack_301_camPosX.xml", "start": 47154859, "end": 47156205}, {"filename": "/assets/PuppetShows/intro_pack_301_camPosY.xml", "start": 47156205, "end": 47157877}, {"filename": "/assets/PuppetShows/intro_pack_302.ps", "start": 47157877, "end": 47158425}, {"filename": "/assets/PuppetShows/intro_pack_302_camHeight.xml", "start": 47158425, "end": 47159916}, {"filename": "/assets/PuppetShows/intro_pack_302_camPosX.xml", "start": 47159916, "end": 47161419}, {"filename": "/assets/PuppetShows/intro_pack_302_camPosY.xml", "start": 47161419, "end": 47162911}, {"filename": "/assets/PuppetShows/intro_pack_303.ps", "start": 47162911, "end": 47163448}, {"filename": "/assets/PuppetShows/intro_pack_303_camHeight.xml", "start": 47163448, "end": 47164937}, {"filename": "/assets/PuppetShows/intro_pack_303_camPosX.xml", "start": 47164937, "end": 47166426}, {"filename": "/assets/PuppetShows/intro_pack_303_camPosY.xml", "start": 47166426, "end": 47167899}, {"filename": "/assets/PuppetShows/intro_pack_304.ps", "start": 47167899, "end": 47168451}, {"filename": "/assets/PuppetShows/intro_pack_304_camHeight.xml", "start": 47168451, "end": 47169767}, {"filename": "/assets/PuppetShows/intro_pack_304_camPosX.xml", "start": 47169767, "end": 47171102}, {"filename": "/assets/PuppetShows/intro_pack_304_camPosY.xml", "start": 47171102, "end": 47172435}, {"filename": "/assets/PuppetShows/intro_pack_304_end.ps", "start": 47172435, "end": 47173026}, {"filename": "/assets/PuppetShows/intro_pack_304_end_camHeight.xml", "start": 47173026, "end": 47173501}, {"filename": "/assets/PuppetShows/intro_pack_304_end_camPosX.xml", "start": 47173501, "end": 47173987}, {"filename": "/assets/PuppetShows/intro_pack_304_end_camPosY.xml", "start": 47173987, "end": 47174470}, {"filename": "/assets/PuppetShows/intro_pack_3_camHeight.xml", "start": 47174470, "end": 47175399}, {"filename": "/assets/PuppetShows/intro_pack_3_camPosX.xml", "start": 47175399, "end": 47176878}, {"filename": "/assets/PuppetShows/intro_pack_3_camPosY.xml", "start": 47176878, "end": 47178342}, {"filename": "/assets/PuppetShows/intro_pack_4.ps", "start": 47178342, "end": 47178868}, {"filename": "/assets/PuppetShows/intro_pack_4_camHeight.xml", "start": 47178868, "end": 47179967}, {"filename": "/assets/PuppetShows/intro_pack_4_camPosX.xml", "start": 47179967, "end": 47181104}, {"filename": "/assets/PuppetShows/intro_pack_4_camPosY.xml", "start": 47181104, "end": 47182754}, {"filename": "/assets/PuppetShows/intro_pack_4_end.ps", "start": 47182754, "end": 47183284}, {"filename": "/assets/PuppetShows/intro_pack_4_end_camHeight.xml", "start": 47183284, "end": 47184358}, {"filename": "/assets/PuppetShows/intro_pack_4_end_camPosX.xml", "start": 47184358, "end": 47185316}, {"filename": "/assets/PuppetShows/intro_pack_4_end_camPosY.xml", "start": 47185316, "end": 47186609}, {"filename": "/assets/PuppetShows/intro_pack_5.ps", "start": 47186609, "end": 47187136}, {"filename": "/assets/PuppetShows/intro_pack_5_camHeight.xml", "start": 47187136, "end": 47189260}, {"filename": "/assets/PuppetShows/intro_pack_5_camPosX.xml", "start": 47189260, "end": 47192069}, {"filename": "/assets/PuppetShows/intro_pack_5_camPosY.xml", "start": 47192069, "end": 47195382}, {"filename": "/assets/PuppetShows/intro_pack_6.ps", "start": 47195382, "end": 47195910}, {"filename": "/assets/PuppetShows/intro_pack_6_camHeight.xml", "start": 47195910, "end": 47197030}, {"filename": "/assets/PuppetShows/intro_pack_6_camPosX.xml", "start": 47197030, "end": 47198365}, {"filename": "/assets/PuppetShows/intro_pack_6_camPosY.xml", "start": 47198365, "end": 47200026}, {"filename": "/assets/PuppetShows/intro_pack_7.ps", "start": 47200026, "end": 47200554}, {"filename": "/assets/PuppetShows/intro_pack_7_camHeight.xml", "start": 47200554, "end": 47202563}, {"filename": "/assets/PuppetShows/intro_pack_7_camPosX.xml", "start": 47202563, "end": 47205232}, {"filename": "/assets/PuppetShows/intro_pack_7_camPosY.xml", "start": 47205232, "end": 47207920}, {"filename": "/assets/PuppetShows/intro_pack_8.ps", "start": 47207920, "end": 47208431}, {"filename": "/assets/PuppetShows/intro_pack_8_camHeight.xml", "start": 47208431, "end": 47210205}, {"filename": "/assets/PuppetShows/intro_pack_8_camPosX.xml", "start": 47210205, "end": 47212329}, {"filename": "/assets/PuppetShows/intro_pack_8_camPosY.xml", "start": 47212329, "end": 47214651}, {"filename": "/assets/PuppetShows/intro_pack_9.ps", "start": 47214651, "end": 47215164}, {"filename": "/assets/PuppetShows/intro_pack_9_camHeight.xml", "start": 47215164, "end": 47217150}, {"filename": "/assets/PuppetShows/intro_pack_9_camPosX.xml", "start": 47217150, "end": 47219145}, {"filename": "/assets/PuppetShows/intro_pack_9_camPosY.xml", "start": 47219145, "end": 47221315}, {"filename": "/assets/Script/WC.txt", "start": 47221315, "end": 48010514}, {"filename": "/assets/Skeletons/Armature_5.skeleton", "start": 48010514, "end": 48011400}, {"filename": "/assets/Skeletons/allie.skeleton", "start": 48011400, "end": 48015216}, {"filename": "/assets/Skeletons/allie_level.skeleton", "start": 48015216, "end": 48019588}, {"filename": "/assets/Skeletons/cranky.skeleton", "start": 48019588, "end": 48022781}, {"filename": "/assets/Skeletons/crankyNew.skeleton", "start": 48022781, "end": 48026124}, {"filename": "/assets/Skeletons/cranky_level.skeleton", "start": 48026124, "end": 48029505}, {"filename": "/assets/Skeletons/mystery_duck.skeleton", "start": 48029505, "end": 48031604}, {"filename": "/assets/Skeletons/mystery_duck_hub.skeleton", "start": 48031604, "end": 48033768}, {"filename": "/assets/Skeletons/swampy.skeleton", "start": 48033768, "end": 48037372}, {"filename": "/assets/Skeletons/swampy_level.skeleton", "start": 48037372, "end": 48040977}, {"filename": "/assets/Skeletons/test_skel.skeleton", "start": 48040977, "end": 48041426}, {"filename": "/assets/Sprites/BottomLip.sprite", "start": 48041426, "end": 48049196}, {"filename": "/assets/Sprites/BottomLip_LS.sprite", "start": 48049196, "end": 48052830}, {"filename": "/assets/Sprites/Chassis.sprite", "start": 48052830, "end": 48053088}, {"filename": "/assets/Sprites/ChestBody.sprite", "start": 48053088, "end": 48053696}, {"filename": "/assets/Sprites/ChestLid.sprite", "start": 48053696, "end": 48054793}, {"filename": "/assets/Sprites/Chest_Bottom.sprite", "start": 48054793, "end": 48055047}, {"filename": "/assets/Sprites/Chest_Top.sprite", "start": 48055047, "end": 48056956}, {"filename": "/assets/Sprites/Cranky_Back Arm.sprite", "start": 48056956, "end": 48057676}, {"filename": "/assets/Sprites/Cranky_Body.sprite", "start": 48057676, "end": 48057936}, {"filename": "/assets/Sprites/Cranky_Front Arm.sprite", "start": 48057936, "end": 48058660}, {"filename": "/assets/Sprites/Cranky_Front_Foot.sprite", "start": 48058660, "end": 48058926}, {"filename": "/assets/Sprites/Cranky_Front_Leg.sprite", "start": 48058926, "end": 48059196}, {"filename": "/assets/Sprites/Cranky_Head_bottom.sprite", "start": 48059196, "end": 48059913}, {"filename": "/assets/Sprites/Cranky_Head_top.sprite", "start": 48059913, "end": 48061374}, {"filename": "/assets/Sprites/Cranky_Tail Base.sprite", "start": 48061374, "end": 48061644}, {"filename": "/assets/Sprites/Cranky_Tail Mid.sprite", "start": 48061644, "end": 48061912}, {"filename": "/assets/Sprites/Cranky_Tail Tip.sprite", "start": 48061912, "end": 48062176}, {"filename": "/assets/Sprites/Cranky_back Leg.sprite", "start": 48062176, "end": 48062444}, {"filename": "/assets/Sprites/Cranky_back_foot.sprite", "start": 48062444, "end": 48062709}, {"filename": "/assets/Sprites/Fluid_Convert_Mask.sprite", "start": 48062709, "end": 48062940}, {"filename": "/assets/Sprites/Fluid_Convert_MudDry.sprite", "start": 48062940, "end": 48063185}, {"filename": "/assets/Sprites/Fluid_Convert_MudWet.sprite", "start": 48063185, "end": 48063432}, {"filename": "/assets/Sprites/Fluid_Convert_Object.sprite", "start": 48063432, "end": 48063664}, {"filename": "/assets/Sprites/Fluid_Convert_Ooze.sprite", "start": 48063664, "end": 48063909}, {"filename": "/assets/Sprites/Fluid_Convert_Poison.sprite", "start": 48063909, "end": 48064156}, {"filename": "/assets/Sprites/Fluid_Convert_Steam.sprite", "start": 48064156, "end": 48064402}, {"filename": "/assets/Sprites/Fluid_Convert_Tap_Button.sprite", "start": 48064402, "end": 48064634}, {"filename": "/assets/Sprites/Fluid_Convert_Water.sprite", "start": 48064634, "end": 48064880}, {"filename": "/assets/Sprites/HolidayLights.sprite", "start": 48064880, "end": 48065122}, {"filename": "/assets/Sprites/Tire.sprite", "start": 48065122, "end": 48065377}, {"filename": "/assets/Sprites/TopLip.sprite", "start": 48065377, "end": 48070464}, {"filename": "/assets/Sprites/TopLip_LS.sprite", "start": 48070464, "end": 48073964}, {"filename": "/assets/Sprites/allie_Org_Drum.sprite", "start": 48073964, "end": 48081050}, {"filename": "/assets/Sprites/allie_Org_PipeA_Bulge.sprite", "start": 48081050, "end": 48095420}, {"filename": "/assets/Sprites/allie_Org_PipeA_End.sprite", "start": 48095420, "end": 48101922}, {"filename": "/assets/Sprites/allie_Org_PipeB_End.sprite", "start": 48101922, "end": 48108574}, {"filename": "/assets/Sprites/allie_Org_PipeC_Bulge.sprite", "start": 48108574, "end": 48119137}, {"filename": "/assets/Sprites/allie_Org_PipeC_End.sprite", "start": 48119137, "end": 48124382}, {"filename": "/assets/Sprites/allie_Org_WaterHeater_Main.sprite", "start": 48124382, "end": 48136737}, {"filename": "/assets/Sprites/allie_Org_WhistleBase.sprite", "start": 48136737, "end": 48144784}, {"filename": "/assets/Sprites/allie_PipeB_Bulge.sprite", "start": 48144784, "end": 48156510}, {"filename": "/assets/Sprites/allie_Steam.sprite", "start": 48156510, "end": 48158048}, {"filename": "/assets/Sprites/allie_WaterHeater_Top.sprite", "start": 48158048, "end": 48167065}, {"filename": "/assets/Sprites/allie_al_BottomLip.sprite", "start": 48167065, "end": 48171199}, {"filename": "/assets/Sprites/allie_al_arm_L.sprite", "start": 48171199, "end": 48219970}, {"filename": "/assets/Sprites/allie_al_arm_R.sprite", "start": 48219970, "end": 48277875}, {"filename": "/assets/Sprites/allie_al_bow.sprite", "start": 48277875, "end": 48323793}, {"filename": "/assets/Sprites/allie_al_eyes.sprite", "start": 48323793, "end": 48353488}, {"filename": "/assets/Sprites/allie_al_foot_L.sprite", "start": 48353488, "end": 48362328}, {"filename": "/assets/Sprites/allie_al_foot_R.sprite", "start": 48362328, "end": 48363223}, {"filename": "/assets/Sprites/allie_al_leg_L.sprite", "start": 48363223, "end": 48379231}, {"filename": "/assets/Sprites/allie_al_leg_R.sprite", "start": 48379231, "end": 48382060}, {"filename": "/assets/Sprites/allie_al_prop_curtains.sprite", "start": 48382060, "end": 48383828}, {"filename": "/assets/Sprites/allie_al_prop_curtainstring.sprite", "start": 48383828, "end": 48385515}, {"filename": "/assets/Sprites/allie_al_prop_window.sprite", "start": 48385515, "end": 48385769}, {"filename": "/assets/Sprites/allie_al_tail_a.sprite", "start": 48385769, "end": 48386016}, {"filename": "/assets/Sprites/allie_al_tail_b.sprite", "start": 48386016, "end": 48394156}, {"filename": "/assets/Sprites/allie_al_tail_c.sprite", "start": 48394156, "end": 48402109}, {"filename": "/assets/Sprites/allie_al_topLip.sprite", "start": 48402109, "end": 48403590}, {"filename": "/assets/Sprites/allie_al_torso.sprite", "start": 48403590, "end": 48438838}, {"filename": "/assets/Sprites/allie_level_al_level_bottom_lip.sprite", "start": 48438838, "end": 48439102}, {"filename": "/assets/Sprites/allie_level_al_level_bow.sprite", "start": 48439102, "end": 48439353}, {"filename": "/assets/Sprites/allie_level_al_level_eyes.sprite", "start": 48439353, "end": 48441385}, {"filename": "/assets/Sprites/allie_level_al_level_foot_right.sprite", "start": 48441385, "end": 48441654}, {"filename": "/assets/Sprites/allie_level_al_level_left_arm.sprite", "start": 48441654, "end": 48441914}, {"filename": "/assets/Sprites/allie_level_al_level_left_foot.sprite", "start": 48441914, "end": 48442175}, {"filename": "/assets/Sprites/allie_level_al_level_left_leg.sprite", "start": 48442175, "end": 48442431}, {"filename": "/assets/Sprites/allie_level_al_level_right_arm.sprite", "start": 48442431, "end": 48446341}, {"filename": "/assets/Sprites/allie_level_al_level_right_foot.sprite", "start": 48446341, "end": 48446609}, {"filename": "/assets/Sprites/allie_level_al_level_tail_a.sprite", "start": 48446609, "end": 48446867}, {"filename": "/assets/Sprites/allie_level_al_level_tail_b.sprite", "start": 48446867, "end": 48447128}, {"filename": "/assets/Sprites/allie_level_al_level_tail_c.sprite", "start": 48447128, "end": 48447389}, {"filename": "/assets/Sprites/allie_level_al_level_top_lip.sprite", "start": 48447389, "end": 48447647}, {"filename": "/assets/Sprites/allie_level_al_level_torso.sprite", "start": 48447647, "end": 48451696}, {"filename": "/assets/Sprites/allie_level_level_keyboard.sprite", "start": 48451696, "end": 48451964}, {"filename": "/assets/Sprites/allie_level_level_keyboard_keys.sprite", "start": 48451964, "end": 48455778}, {"filename": "/assets/Sprites/allie_level_level_root.sprite", "start": 48455778, "end": 48456031}, {"filename": "/assets/Sprites/allie_org_WhistleOutlet.sprite", "start": 48456031, "end": 48464996}, {"filename": "/assets/Sprites/allie_org_key_win.sprite", "start": 48464996, "end": 48467074}, {"filename": "/assets/Sprites/allie_org_musicsheet.sprite", "start": 48467074, "end": 48472327}, {"filename": "/assets/Sprites/allie_org_whistleRoof.sprite", "start": 48472327, "end": 48482493}, {"filename": "/assets/Sprites/allie_organ_barrel.sprite", "start": 48482493, "end": 48482746}, {"filename": "/assets/Sprites/allie_organ_keyboard.sprite", "start": 48482746, "end": 48483003}, {"filename": "/assets/Sprites/allie_organ_waterheater_main_HUD.sprite", "start": 48483003, "end": 48483278}, {"filename": "/assets/Sprites/allie_organ_waterheater_top_HUD.sprite", "start": 48483278, "end": 48483559}, {"filename": "/assets/Sprites/allie_pipeA_stem.sprite", "start": 48483559, "end": 48483807}, {"filename": "/assets/Sprites/allie_pipeB_stem.sprite", "start": 48483807, "end": 48484055}, {"filename": "/assets/Sprites/allie_pipe_c_stem.sprite", "start": 48484055, "end": 48484312}, {"filename": "/assets/Sprites/balloon.sprite", "start": 48484312, "end": 48484576}, {"filename": "/assets/Sprites/balloon_contaminated.sprite", "start": 48484576, "end": 48484849}, {"filename": "/assets/Sprites/balloon_mouth.sprite", "start": 48484849, "end": 48485332}, {"filename": "/assets/Sprites/balloon_mud.sprite", "start": 48485332, "end": 48485602}, {"filename": "/assets/Sprites/balloon_steam.sprite", "start": 48485602, "end": 48485874}, {"filename": "/assets/Sprites/bomb.sprite", "start": 48485874, "end": 48487292}, {"filename": "/assets/Sprites/broken_pipe.sprite", "start": 48487292, "end": 48487534}, {"filename": "/assets/Sprites/broken_pipe_background.sprite", "start": 48487534, "end": 48487775}, {"filename": "/assets/Sprites/broken_pipe_background_cranky.sprite", "start": 48487775, "end": 48488016}, {"filename": "/assets/Sprites/broken_pipe_cranky.sprite", "start": 48488016, "end": 48488265}, {"filename": "/assets/Sprites/calendar_01.sprite", "start": 48488265, "end": 48488772}, {"filename": "/assets/Sprites/calendar_02.sprite", "start": 48488772, "end": 48489262}, {"filename": "/assets/Sprites/calendar_03.sprite", "start": 48489262, "end": 48489770}, {"filename": "/assets/Sprites/city_top.sprite", "start": 48489770, "end": 48490000}, {"filename": "/assets/Sprites/collectible_starburst.sprite", "start": 48490000, "end": 48490233}, {"filename": "/assets/Sprites/collectible_starburst_promo.sprite", "start": 48490233, "end": 48490474}, {"filename": "/assets/Sprites/crankyNew_bd_arm_L.sprite", "start": 48490474, "end": 48498127}, {"filename": "/assets/Sprites/crankyNew_bd_arm_R.sprite", "start": 48498127, "end": 48515859}, {"filename": "/assets/Sprites/crankyNew_bd_foot_L.sprite", "start": 48515859, "end": 48516106}, {"filename": "/assets/Sprites/crankyNew_bd_foot_R.sprite", "start": 48516106, "end": 48516982}, {"filename": "/assets/Sprites/crankyNew_bd_leg_L.sprite", "start": 48516982, "end": 48517227}, {"filename": "/assets/Sprites/crankyNew_bd_leg_R.sprite", "start": 48517227, "end": 48517708}, {"filename": "/assets/Sprites/crankyNew_bd_tail_A.sprite", "start": 48517708, "end": 48517956}, {"filename": "/assets/Sprites/crankyNew_bd_tail_B.sprite", "start": 48517956, "end": 48518204}, {"filename": "/assets/Sprites/crankyNew_bd_tail_C.sprite", "start": 48518204, "end": 48518452}, {"filename": "/assets/Sprites/crankyNew_bd_torso.sprite", "start": 48518452, "end": 48550731}, {"filename": "/assets/Sprites/crankyNew_bubble_animation.sprite", "start": 48550731, "end": 48554127}, {"filename": "/assets/Sprites/crankyNew_burp.sprite", "start": 48554127, "end": 48555019}, {"filename": "/assets/Sprites/crankyNew_drip.sprite", "start": 48555019, "end": 48556131}, {"filename": "/assets/Sprites/crankyNew_fly.sprite", "start": 48556131, "end": 48556803}, {"filename": "/assets/Sprites/crankyNew_hd__jaw.sprite", "start": 48556803, "end": 48574018}, {"filename": "/assets/Sprites/crankyNew_hd__skull.sprite", "start": 48574018, "end": 48599272}, {"filename": "/assets/Sprites/crankyNew_moss_bottom_timeline.sprite", "start": 48599272, "end": 48605464}, {"filename": "/assets/Sprites/crankyNew_moss_top_timeline.sprite", "start": 48605464, "end": 48611031}, {"filename": "/assets/Sprites/crankyNew_mossanimation1.sprite", "start": 48611031, "end": 48614298}, {"filename": "/assets/Sprites/crankyNew_mossanimation2.sprite", "start": 48614298, "end": 48617484}, {"filename": "/assets/Sprites/crankyNew_mossguy.sprite", "start": 48617484, "end": 48636674}, {"filename": "/assets/Sprites/crankyNew_mossguytop.sprite", "start": 48636674, "end": 48654877}, {"filename": "/assets/Sprites/crankyNew_pipe_new.sprite", "start": 48654877, "end": 48657154}, {"filename": "/assets/Sprites/crankyNew_spout_01.sprite", "start": 48657154, "end": 48663203}, {"filename": "/assets/Sprites/cranky_bd_arm_L.sprite", "start": 48663203, "end": 48670462}, {"filename": "/assets/Sprites/cranky_bd_arm_L_LS.sprite", "start": 48670462, "end": 48671071}, {"filename": "/assets/Sprites/cranky_bd_arm_R.sprite", "start": 48671071, "end": 48685908}, {"filename": "/assets/Sprites/cranky_bd_arm_R_LS.sprite", "start": 48685908, "end": 48689201}, {"filename": "/assets/Sprites/cranky_bd_foot_L.sprite", "start": 48689201, "end": 48689469}, {"filename": "/assets/Sprites/cranky_bd_foot_L_LS.sprite", "start": 48689469, "end": 48689746}, {"filename": "/assets/Sprites/cranky_bd_foot_R.sprite", "start": 48689746, "end": 48690655}, {"filename": "/assets/Sprites/cranky_bd_foot_R_LS.sprite", "start": 48690655, "end": 48690932}, {"filename": "/assets/Sprites/cranky_bd_leg_L.sprite", "start": 48690932, "end": 48691198}, {"filename": "/assets/Sprites/cranky_bd_leg_L_LS.sprite", "start": 48691198, "end": 48691812}, {"filename": "/assets/Sprites/cranky_bd_leg_R.sprite", "start": 48691812, "end": 48692302}, {"filename": "/assets/Sprites/cranky_bd_leg_R_LS.sprite", "start": 48692302, "end": 48692912}, {"filename": "/assets/Sprites/cranky_bd_tail_A.sprite", "start": 48692912, "end": 48693181}, {"filename": "/assets/Sprites/cranky_bd_tail_A_LS.sprite", "start": 48693181, "end": 48693458}, {"filename": "/assets/Sprites/cranky_bd_tail_B.sprite", "start": 48693458, "end": 48693727}, {"filename": "/assets/Sprites/cranky_bd_tail_B_LS.sprite", "start": 48693727, "end": 48694004}, {"filename": "/assets/Sprites/cranky_bd_tail_C.sprite", "start": 48694004, "end": 48694273}, {"filename": "/assets/Sprites/cranky_bd_tail_C_LS.sprite", "start": 48694273, "end": 48694550}, {"filename": "/assets/Sprites/cranky_bd_torso.sprite", "start": 48694550, "end": 48724994}, {"filename": "/assets/Sprites/cranky_bd_torso_LS.sprite", "start": 48724994, "end": 48728803}, {"filename": "/assets/Sprites/cranky_food_banana_peel.sprite", "start": 48728803, "end": 48729070}, {"filename": "/assets/Sprites/cranky_food_boot.sprite", "start": 48729070, "end": 48729330}, {"filename": "/assets/Sprites/cranky_food_can.sprite", "start": 48729330, "end": 48729589}, {"filename": "/assets/Sprites/cranky_food_drumstick.sprite", "start": 48729589, "end": 48729854}, {"filename": "/assets/Sprites/cranky_food_gross_fish.sprite", "start": 48729854, "end": 48730120}, {"filename": "/assets/Sprites/cranky_food_moldy_burger.sprite", "start": 48730120, "end": 48730388}, {"filename": "/assets/Sprites/cranky_food_paper_boat.sprite", "start": 48730388, "end": 48730654}, {"filename": "/assets/Sprites/cranky_food_plunger.sprite", "start": 48730654, "end": 48730917}, {"filename": "/assets/Sprites/cranky_food_rotten_apple.sprite", "start": 48730917, "end": 48731185}, {"filename": "/assets/Sprites/cranky_food_safe.sprite", "start": 48731185, "end": 48731445}, {"filename": "/assets/Sprites/cranky_food_t_bone.sprite", "start": 48731445, "end": 48731707}, {"filename": "/assets/Sprites/cranky_food_telephone.sprite", "start": 48731707, "end": 48731972}, {"filename": "/assets/Sprites/cranky_food_tire.sprite", "start": 48731972, "end": 48732232}, {"filename": "/assets/Sprites/cranky_food_x_14.sprite", "start": 48732232, "end": 48732465}, {"filename": "/assets/Sprites/cranky_food_x_15.sprite", "start": 48732465, "end": 48732693}, {"filename": "/assets/Sprites/cranky_food_x_16.sprite", "start": 48732693, "end": 48732921}, {"filename": "/assets/Sprites/cranky_food_x_17.sprite", "start": 48732921, "end": 48733152}, {"filename": "/assets/Sprites/cranky_food_x_18.sprite", "start": 48733152, "end": 48733380}, {"filename": "/assets/Sprites/cranky_food_x_19.sprite", "start": 48733380, "end": 48733610}, {"filename": "/assets/Sprites/cranky_food_x_20.sprite", "start": 48733610, "end": 48733839}, {"filename": "/assets/Sprites/cranky_food_x_21.sprite", "start": 48733839, "end": 48734069}, {"filename": "/assets/Sprites/cranky_food_x_22.sprite", "start": 48734069, "end": 48734299}, {"filename": "/assets/Sprites/cranky_food_x_23.sprite", "start": 48734299, "end": 48734526}, {"filename": "/assets/Sprites/cranky_food_x_24.sprite", "start": 48734526, "end": 48734755}, {"filename": "/assets/Sprites/cranky_food_x_25.sprite", "start": 48734755, "end": 48734981}, {"filename": "/assets/Sprites/cranky_food_x_26.sprite", "start": 48734981, "end": 48735209}, {"filename": "/assets/Sprites/cranky_food_x_27.sprite", "start": 48735209, "end": 48735440}, {"filename": "/assets/Sprites/cranky_food_x_28.sprite", "start": 48735440, "end": 48735667}, {"filename": "/assets/Sprites/cranky_hd__jaw.sprite", "start": 48735667, "end": 48750122}, {"filename": "/assets/Sprites/cranky_hd__jaw_LS.sprite", "start": 48750122, "end": 48756929}, {"filename": "/assets/Sprites/cranky_hd__skull.sprite", "start": 48756929, "end": 48777758}, {"filename": "/assets/Sprites/cranky_hd__skull_LS.sprite", "start": 48777758, "end": 48790512}, {"filename": "/assets/Sprites/cranky_spout.sprite", "start": 48790512, "end": 48790761}, {"filename": "/assets/Sprites/cranky_spout_background.sprite", "start": 48790761, "end": 48791009}, {"filename": "/assets/Sprites/curtain.sprite", "start": 48791009, "end": 48792712}, {"filename": "/assets/Sprites/dirtywall_large.sprite", "start": 48792712, "end": 48792958}, {"filename": "/assets/Sprites/dirtywall_mid.sprite", "start": 48792958, "end": 48793200}, {"filename": "/assets/Sprites/dirtywall_small.sprite", "start": 48793200, "end": 48793446}, {"filename": "/assets/Sprites/drain.sprite", "start": 48793446, "end": 48793680}, {"filename": "/assets/Sprites/drain_background.sprite", "start": 48793680, "end": 48793914}, {"filename": "/assets/Sprites/duckanimation.sprite", "start": 48793914, "end": 48799527}, {"filename": "/assets/Sprites/duckhatanimation.sprite", "start": 48799527, "end": 48805798}, {"filename": "/assets/Sprites/fan_bg.sprite", "start": 48805798, "end": 48806366}, {"filename": "/assets/Sprites/fan_cable.sprite", "start": 48806366, "end": 48806598}, {"filename": "/assets/Sprites/fan_fg.sprite", "start": 48806598, "end": 48806838}, {"filename": "/assets/Sprites/fan_gear_1.sprite", "start": 48806838, "end": 48807068}, {"filename": "/assets/Sprites/fan_gear_2.sprite", "start": 48807068, "end": 48807297}, {"filename": "/assets/Sprites/fan_gear_3.sprite", "start": 48807297, "end": 48807525}, {"filename": "/assets/Sprites/fan_gear_4.sprite", "start": 48807525, "end": 48807755}, {"filename": "/assets/Sprites/fan_vacuum.sprite", "start": 48807755, "end": 48807984}, {"filename": "/assets/Sprites/fan_vacuum_tube.sprite", "start": 48807984, "end": 48808218}, {"filename": "/assets/Sprites/halflockcombo.sprite", "start": 48808218, "end": 48809167}, {"filename": "/assets/Sprites/icicle.sprite", "start": 48809167, "end": 48810058}, {"filename": "/assets/Sprites/icicle_corner.sprite", "start": 48810058, "end": 48810492}, {"filename": "/assets/Sprites/icicle_corner_glow.sprite", "start": 48810492, "end": 48810735}, {"filename": "/assets/Sprites/icicle_large.sprite", "start": 48810735, "end": 48811167}, {"filename": "/assets/Sprites/icicle_large_glow.sprite", "start": 48811167, "end": 48811409}, {"filename": "/assets/Sprites/icicle_medium.sprite", "start": 48811409, "end": 48811837}, {"filename": "/assets/Sprites/icicle_medium_glow.sprite", "start": 48811837, "end": 48812077}, {"filename": "/assets/Sprites/icicle_small.sprite", "start": 48812077, "end": 48812509}, {"filename": "/assets/Sprites/icicle_small_glow.sprite", "start": 48812509, "end": 48812751}, {"filename": "/assets/Sprites/intro_02_cranky.sprite", "start": 48812751, "end": 48813195}, {"filename": "/assets/Sprites/intro_02_front_door.sprite", "start": 48813195, "end": 48813646}, {"filename": "/assets/Sprites/intro_02_pipes.sprite", "start": 48813646, "end": 48814099}, {"filename": "/assets/Sprites/jagged_large.sprite", "start": 48814099, "end": 48814334}, {"filename": "/assets/Sprites/jagged_medium.sprite", "start": 48814334, "end": 48814570}, {"filename": "/assets/Sprites/jagged_overlay.sprite", "start": 48814570, "end": 48814809}, {"filename": "/assets/Sprites/jagged_small.sprite", "start": 48814809, "end": 48815046}, {"filename": "/assets/Sprites/lockcombo.sprite", "start": 48815046, "end": 48815980}, {"filename": "/assets/Sprites/locksmith_key.sprite", "start": 48815980, "end": 48821276}, {"filename": "/assets/Sprites/music_collect_00.sprite", "start": 48821276, "end": 48821511}, {"filename": "/assets/Sprites/music_collect_01.sprite", "start": 48821511, "end": 48821747}, {"filename": "/assets/Sprites/music_collect_02.sprite", "start": 48821747, "end": 48821984}, {"filename": "/assets/Sprites/music_collect_03.sprite", "start": 48821984, "end": 48822215}, {"filename": "/assets/Sprites/music_collect_04.sprite", "start": 48822215, "end": 48822451}, {"filename": "/assets/Sprites/music_collect_05.sprite", "start": 48822451, "end": 48822685}, {"filename": "/assets/Sprites/music_collect_06.sprite", "start": 48822685, "end": 48822921}, {"filename": "/assets/Sprites/music_collect_07.sprite", "start": 48822921, "end": 48823157}, {"filename": "/assets/Sprites/music_collect_08.sprite", "start": 48823157, "end": 48823389}, {"filename": "/assets/Sprites/music_collect_09.sprite", "start": 48823389, "end": 48823622}, {"filename": "/assets/Sprites/music_collect_10.sprite", "start": 48823622, "end": 48823855}, {"filename": "/assets/Sprites/music_collect_11.sprite", "start": 48823855, "end": 48824086}, {"filename": "/assets/Sprites/music_collect_12.sprite", "start": 48824086, "end": 48824318}, {"filename": "/assets/Sprites/music_collect_13.sprite", "start": 48824318, "end": 48824554}, {"filename": "/assets/Sprites/music_collect_14.sprite", "start": 48824554, "end": 48824789}, {"filename": "/assets/Sprites/music_collect_15.sprite", "start": 48824789, "end": 48825024}, {"filename": "/assets/Sprites/music_collect_16.sprite", "start": 48825024, "end": 48825258}, {"filename": "/assets/Sprites/music_collect_17.sprite", "start": 48825258, "end": 48825495}, {"filename": "/assets/Sprites/music_collect_18.sprite", "start": 48825495, "end": 48825732}, {"filename": "/assets/Sprites/music_collect_19.sprite", "start": 48825732, "end": 48825966}, {"filename": "/assets/Sprites/music_collect_20.sprite", "start": 48825966, "end": 48826200}, {"filename": "/assets/Sprites/music_collect_21.sprite", "start": 48826200, "end": 48826434}, {"filename": "/assets/Sprites/music_collect_22.sprite", "start": 48826434, "end": 48826667}, {"filename": "/assets/Sprites/music_collect_23.sprite", "start": 48826667, "end": 48826899}, {"filename": "/assets/Sprites/mystery_box_bottom.sprite", "start": 48826899, "end": 48828678}, {"filename": "/assets/Sprites/mystery_box_top.sprite", "start": 48828678, "end": 48830827}, {"filename": "/assets/Sprites/mystery_curtain.sprite", "start": 48830827, "end": 48833407}, {"filename": "/assets/Sprites/mystery_drain.sprite", "start": 48833407, "end": 48833653}, {"filename": "/assets/Sprites/mystery_drain_background.sprite", "start": 48833653, "end": 48833902}, {"filename": "/assets/Sprites/mystery_duck_bowtie.sprite", "start": 48833902, "end": 48834393}, {"filename": "/assets/Sprites/mystery_duck_duck.sprite", "start": 48834393, "end": 48836194}, {"filename": "/assets/Sprites/mystery_duck_extra02.sprite", "start": 48836194, "end": 48836748}, {"filename": "/assets/Sprites/mystery_duck_extra03.sprite", "start": 48836748, "end": 48837986}, {"filename": "/assets/Sprites/mystery_duck_extra04.sprite", "start": 48837986, "end": 48838529}, {"filename": "/assets/Sprites/mystery_duck_extra05.sprite", "start": 48838529, "end": 48840527}, {"filename": "/assets/Sprites/mystery_duck_hub_DUCKSHADOWANIM.sprite", "start": 48840527, "end": 48841845}, {"filename": "/assets/Sprites/mystery_duck_hub_babyduckanimation.sprite", "start": 48841845, "end": 48844032}, {"filename": "/assets/Sprites/mystery_duck_hub_duckballanim.sprite", "start": 48844032, "end": 48846157}, {"filename": "/assets/Sprites/mystery_duck_hub_globeanimation.sprite", "start": 48846157, "end": 48861841}, {"filename": "/assets/Sprites/mystery_duck_hub_hatanimation.sprite", "start": 48861841, "end": 48869697}, {"filename": "/assets/Sprites/mystery_duck_hub_hub_bowtie.sprite", "start": 48869697, "end": 48870182}, {"filename": "/assets/Sprites/mystery_duck_hub_hub_duck.sprite", "start": 48870182, "end": 48879971}, {"filename": "/assets/Sprites/mystery_duck_hub_hub_extra02.sprite", "start": 48879971, "end": 48880782}, {"filename": "/assets/Sprites/mystery_duck_hub_hub_extra03.sprite", "start": 48880782, "end": 48882804}, {"filename": "/assets/Sprites/mystery_duck_hub_hub_extra04.sprite", "start": 48882804, "end": 48883313}, {"filename": "/assets/Sprites/mystery_duck_hub_hub_extra05.sprite", "start": 48883313, "end": 48883952}, {"filename": "/assets/Sprites/mystery_duck_hub_hub_scarf.sprite", "start": 48883952, "end": 48884435}, {"filename": "/assets/Sprites/mystery_duck_hub_hub_starpin.sprite", "start": 48884435, "end": 48887013}, {"filename": "/assets/Sprites/mystery_duck_hub_inthecrystalballanimation.sprite", "start": 48887013, "end": 48890142}, {"filename": "/assets/Sprites/mystery_duck_hub_scarf.sprite", "start": 48890142, "end": 48890613}, {"filename": "/assets/Sprites/mystery_duck_hub_waterpickup.sprite", "start": 48890613, "end": 48895452}, {"filename": "/assets/Sprites/mystery_duck_inthecrystalballanimation.sprite", "start": 48895452, "end": 48898577}, {"filename": "/assets/Sprites/mystery_duck_scarf.sprite", "start": 48898577, "end": 48899078}, {"filename": "/assets/Sprites/mystery_spout.sprite", "start": 48899078, "end": 48899324}, {"filename": "/assets/Sprites/mystery_spout_background.sprite", "start": 48899324, "end": 48899573}, {"filename": "/assets/Sprites/object_gravity_main.sprite", "start": 48899573, "end": 48899817}, {"filename": "/assets/Sprites/object_gravity_pivot.sprite", "start": 48899817, "end": 48900062}, {"filename": "/assets/Sprites/object_gravity_plain.sprite", "start": 48900062, "end": 48900307}, {"filename": "/assets/Sprites/object_gravity_swing.sprite", "start": 48900307, "end": 48900552}, {"filename": "/assets/Sprites/object_locking_main.sprite", "start": 48900552, "end": 48900797}, {"filename": "/assets/Sprites/object_locking_pivot.sprite", "start": 48900797, "end": 48901043}, {"filename": "/assets/Sprites/object_locking_plain.sprite", "start": 48901043, "end": 48901289}, {"filename": "/assets/Sprites/object_locking_swing.sprite", "start": 48901289, "end": 48901535}, {"filename": "/assets/Sprites/object_motorized_gear.sprite", "start": 48901535, "end": 48901765}, {"filename": "/assets/Sprites/object_motorized_gear_blue.sprite", "start": 48901765, "end": 48901993}, {"filename": "/assets/Sprites/object_motorized_gear_brown.sprite", "start": 48901993, "end": 48902223}, {"filename": "/assets/Sprites/object_motorized_gear_frankenweenie.sprite", "start": 48902223, "end": 48902480}, {"filename": "/assets/Sprites/object_motorized_gear_green.sprite", "start": 48902480, "end": 48902709}, {"filename": "/assets/Sprites/object_motorized_gear_touch.sprite", "start": 48902709, "end": 48902939}, {"filename": "/assets/Sprites/object_motorized_main.sprite", "start": 48902939, "end": 48903168}, {"filename": "/assets/Sprites/object_motorized_main_blue.sprite", "start": 48903168, "end": 48903397}, {"filename": "/assets/Sprites/object_motorized_main_brown.sprite", "start": 48903397, "end": 48903626}, {"filename": "/assets/Sprites/object_motorized_main_frankenweenie.sprite", "start": 48903626, "end": 48903889}, {"filename": "/assets/Sprites/object_motorized_main_green.sprite", "start": 48903889, "end": 48904118}, {"filename": "/assets/Sprites/object_motorized_main_touch.sprite", "start": 48904118, "end": 48904347}, {"filename": "/assets/Sprites/object_motorized_plain.sprite", "start": 48904347, "end": 48904582}, {"filename": "/assets/Sprites/object_motorized_plain_blue.sprite", "start": 48904582, "end": 48904815}, {"filename": "/assets/Sprites/object_motorized_plain_brown.sprite", "start": 48904815, "end": 48905050}, {"filename": "/assets/Sprites/object_motorized_plain_frankenweenie.sprite", "start": 48905050, "end": 48905312}, {"filename": "/assets/Sprites/object_motorized_plain_green.sprite", "start": 48905312, "end": 48905546}, {"filename": "/assets/Sprites/object_motorized_plain_touch.sprite", "start": 48905546, "end": 48905780}, {"filename": "/assets/Sprites/object_touch.sprite", "start": 48905780, "end": 48906011}, {"filename": "/assets/Sprites/pipe_bend_1.sprite", "start": 48906011, "end": 48906243}, {"filename": "/assets/Sprites/pipe_bend_1_m.sprite", "start": 48906243, "end": 48906477}, {"filename": "/assets/Sprites/pipe_bend_2.sprite", "start": 48906477, "end": 48906709}, {"filename": "/assets/Sprites/pipe_bend_2_m.sprite", "start": 48906709, "end": 48906943}, {"filename": "/assets/Sprites/pipe_connector_90.sprite", "start": 48906943, "end": 48907175}, {"filename": "/assets/Sprites/pipe_connector_90_m.sprite", "start": 48907175, "end": 48907409}, {"filename": "/assets/Sprites/pipe_connector_end.sprite", "start": 48907409, "end": 48907641}, {"filename": "/assets/Sprites/pipe_elbow_1.sprite", "start": 48907641, "end": 48907873}, {"filename": "/assets/Sprites/pipe_elbow_1_m.sprite", "start": 48907873, "end": 48908107}, {"filename": "/assets/Sprites/pipe_elbow_2.sprite", "start": 48908107, "end": 48908339}, {"filename": "/assets/Sprites/pipe_elbow_2_m.sprite", "start": 48908339, "end": 48908573}, {"filename": "/assets/Sprites/pipe_into_wall_1.sprite", "start": 48908573, "end": 48908813}, {"filename": "/assets/Sprites/pipe_into_wall_1_m.sprite", "start": 48908813, "end": 48909055}, {"filename": "/assets/Sprites/pipe_into_wall_2.sprite", "start": 48909055, "end": 48909295}, {"filename": "/assets/Sprites/pipe_into_wall_2_m.sprite", "start": 48909295, "end": 48909537}, {"filename": "/assets/Sprites/pipe_straight.sprite", "start": 48909537, "end": 48909769}, {"filename": "/assets/Sprites/pipe_straight_m.sprite", "start": 48909769, "end": 48910003}, {"filename": "/assets/Sprites/pipe_straight_short.sprite", "start": 48910003, "end": 48910235}, {"filename": "/assets/Sprites/pipe_straight_short_m.sprite", "start": 48910235, "end": 48910469}, {"filename": "/assets/Sprites/pipe_t_joint.sprite", "start": 48910469, "end": 48910700}, {"filename": "/assets/Sprites/pipe_y_switch.sprite", "start": 48910700, "end": 48910932}, {"filename": "/assets/Sprites/pipe_y_switch_plug.sprite", "start": 48910932, "end": 48911174}, {"filename": "/assets/Sprites/pipe_y_switch_toggle.sprite", "start": 48911174, "end": 48911413}, {"filename": "/assets/Sprites/pipe_y_switch_window.sprite", "start": 48911413, "end": 48911652}, {"filename": "/assets/Sprites/shineanimation.sprite", "start": 48911652, "end": 48912653}, {"filename": "/assets/Sprites/smooth_track_horizontal_end_left.sprite", "start": 48912653, "end": 48912899}, {"filename": "/assets/Sprites/smooth_track_horizontal_end_mid.sprite", "start": 48912899, "end": 48913140}, {"filename": "/assets/Sprites/smooth_track_horizontal_end_right.sprite", "start": 48913140, "end": 48913387}, {"filename": "/assets/Sprites/smooth_track_vertical_end_bottom.sprite", "start": 48913387, "end": 48913629}, {"filename": "/assets/Sprites/smooth_track_vertical_end_top.sprite", "start": 48913629, "end": 48913868}, {"filename": "/assets/Sprites/smooth_track_vertical_mid.sprite", "start": 48913868, "end": 48914107}, {"filename": "/assets/Sprites/spout.sprite", "start": 48914107, "end": 48914341}, {"filename": "/assets/Sprites/spout_background.sprite", "start": 48914341, "end": 48914575}, {"filename": "/assets/Sprites/spout_base.sprite", "start": 48914575, "end": 48914809}, {"filename": "/assets/Sprites/spout_base_m.sprite", "start": 48914809, "end": 48915045}, {"filename": "/assets/Sprites/spout_touch.sprite", "start": 48915045, "end": 48915292}, {"filename": "/assets/Sprites/spout_valve_generic.sprite", "start": 48915292, "end": 48915530}, {"filename": "/assets/Sprites/spout_valve_mud.sprite", "start": 48915530, "end": 48915764}, {"filename": "/assets/Sprites/spout_valve_mud_dry.sprite", "start": 48915764, "end": 48916002}, {"filename": "/assets/Sprites/spout_valve_murky.sprite", "start": 48916002, "end": 48916238}, {"filename": "/assets/Sprites/spout_valve_sludge.sprite", "start": 48916238, "end": 48916475}, {"filename": "/assets/Sprites/spout_valve_steam.sprite", "start": 48916475, "end": 48916711}, {"filename": "/assets/Sprites/spout_valve_water.sprite", "start": 48916711, "end": 48916947}, {"filename": "/assets/Sprites/star_bunny.sprite", "start": 48916947, "end": 48917362}, {"filename": "/assets/Sprites/star_frankenweenie_duck_empty.sprite", "start": 48917362, "end": 48917864}, {"filename": "/assets/Sprites/star_frankenweenie_duck_glow.sprite", "start": 48917864, "end": 48918127}, {"filename": "/assets/Sprites/star_frankenweenie_duck_outline.sprite", "start": 48918127, "end": 48918397}, {"filename": "/assets/Sprites/star_frankenweenie_duck_ray.sprite", "start": 48918397, "end": 48918659}, {"filename": "/assets/Sprites/star_seed.sprite", "start": 48918659, "end": 48919097}, {"filename": "/assets/Sprites/star_seed_allie.sprite", "start": 48919097, "end": 48919537}, {"filename": "/assets/Sprites/star_seed_allie_outline.sprite", "start": 48919537, "end": 48919779}, {"filename": "/assets/Sprites/star_seed_baby.sprite", "start": 48919779, "end": 48920217}, {"filename": "/assets/Sprites/star_seed_baby_glow.sprite", "start": 48920217, "end": 48920451}, {"filename": "/assets/Sprites/star_seed_baby_outline.sprite", "start": 48920451, "end": 48920692}, {"filename": "/assets/Sprites/star_seed_baby_ray.sprite", "start": 48920692, "end": 48920925}, {"filename": "/assets/Sprites/star_seed_cranky.sprite", "start": 48920925, "end": 48921367}, {"filename": "/assets/Sprites/star_seed_cranky_outline.sprite", "start": 48921367, "end": 48921610}, {"filename": "/assets/Sprites/star_seed_glow.sprite", "start": 48921610, "end": 48921845}, {"filename": "/assets/Sprites/star_seed_glow_cranky.sprite", "start": 48921845, "end": 48922098}, {"filename": "/assets/Sprites/star_seed_glow_note.sprite", "start": 48922098, "end": 48922326}, {"filename": "/assets/Sprites/star_seed_mega.sprite", "start": 48922326, "end": 48922764}, {"filename": "/assets/Sprites/star_seed_mega_glow.sprite", "start": 48922764, "end": 48922998}, {"filename": "/assets/Sprites/star_seed_mega_outline.sprite", "start": 48922998, "end": 48923239}, {"filename": "/assets/Sprites/star_seed_mega_ray.sprite", "start": 48923239, "end": 48923472}, {"filename": "/assets/Sprites/star_seed_mystery.sprite", "start": 48923472, "end": 48925865}, {"filename": "/assets/Sprites/star_seed_mystery_outline.sprite", "start": 48925865, "end": 48928608}, {"filename": "/assets/Sprites/star_seed_note_1.sprite", "start": 48928608, "end": 48929032}, {"filename": "/assets/Sprites/star_seed_note_2.sprite", "start": 48929032, "end": 48929456}, {"filename": "/assets/Sprites/star_seed_note_3.sprite", "start": 48929456, "end": 48929880}, {"filename": "/assets/Sprites/star_seed_note_4.sprite", "start": 48929880, "end": 48930304}, {"filename": "/assets/Sprites/star_seed_note_5.sprite", "start": 48930304, "end": 48930728}, {"filename": "/assets/Sprites/star_seed_note_6.sprite", "start": 48930728, "end": 48931152}, {"filename": "/assets/Sprites/star_seed_note_outline.sprite", "start": 48931152, "end": 48931387}, {"filename": "/assets/Sprites/star_seed_outline.sprite", "start": 48931387, "end": 48931627}, {"filename": "/assets/Sprites/star_seed_ray.sprite", "start": 48931627, "end": 48931861}, {"filename": "/assets/Sprites/star_seed_ray_note.sprite", "start": 48931861, "end": 48932107}, {"filename": "/assets/Sprites/star_seed_ray_note_allie.sprite", "start": 48932107, "end": 48932353}, {"filename": "/assets/Sprites/star_seed_ray_note_cranky.sprite", "start": 48932353, "end": 48932599}, {"filename": "/assets/Sprites/star_seed_steam.sprite", "start": 48932599, "end": 48933039}, {"filename": "/assets/Sprites/star_seed_steam_outline.sprite", "start": 48933039, "end": 48933281}, {"filename": "/assets/Sprites/star_seed_teleport.sprite", "start": 48933281, "end": 48935757}, {"filename": "/assets/Sprites/star_seed_teleport_glow.sprite", "start": 48935757, "end": 48935995}, {"filename": "/assets/Sprites/star_seed_teleport_outline.sprite", "start": 48935995, "end": 48938759}, {"filename": "/assets/Sprites/star_seed_teleport_ray.sprite", "start": 48938759, "end": 48938996}, {"filename": "/assets/Sprites/star_seed_teleport_vortex.sprite", "start": 48938996, "end": 48939233}, {"filename": "/assets/Sprites/sw_arm_L.sprite", "start": 48939233, "end": 48948176}, {"filename": "/assets/Sprites/sw_arm_L_LS.sprite", "start": 48948176, "end": 48950107}, {"filename": "/assets/Sprites/sw_arm_R_hand2.sprite", "start": 48950107, "end": 48957043}, {"filename": "/assets/Sprites/sw_arm_R_hand2_LS.sprite", "start": 48957043, "end": 48957313}, {"filename": "/assets/Sprites/sw_eyes.sprite", "start": 48957313, "end": 48982387}, {"filename": "/assets/Sprites/sw_eyes_LS.sprite", "start": 48982387, "end": 48986952}, {"filename": "/assets/Sprites/sw_leg_L.sprite", "start": 48986952, "end": 48989911}, {"filename": "/assets/Sprites/sw_leg_L_LS.sprite", "start": 48989911, "end": 48992131}, {"filename": "/assets/Sprites/sw_leg_L_foot.sprite", "start": 48992131, "end": 48996076}, {"filename": "/assets/Sprites/sw_leg_L_foot_LS.sprite", "start": 48996076, "end": 48997886}, {"filename": "/assets/Sprites/sw_leg_R.sprite", "start": 48997886, "end": 48999100}, {"filename": "/assets/Sprites/sw_leg_R_LS.sprite", "start": 48999100, "end": 48999369}, {"filename": "/assets/Sprites/sw_leg_R_foot.sprite", "start": 48999369, "end": 49001463}, {"filename": "/assets/Sprites/sw_leg_R_foot_LS.sprite", "start": 49001463, "end": 49001731}, {"filename": "/assets/Sprites/sw_tail_a.sprite", "start": 49001731, "end": 49002649}, {"filename": "/assets/Sprites/sw_tail_a_LS.sprite", "start": 49002649, "end": 49002919}, {"filename": "/assets/Sprites/sw_tail_b.sprite", "start": 49002919, "end": 49004268}, {"filename": "/assets/Sprites/sw_tail_b_LS.sprite", "start": 49004268, "end": 49004538}, {"filename": "/assets/Sprites/sw_tail_c.sprite", "start": 49004538, "end": 49005238}, {"filename": "/assets/Sprites/sw_tail_c_LS.sprite", "start": 49005238, "end": 49005507}, {"filename": "/assets/Sprites/sw_torso.sprite", "start": 49005507, "end": 49017869}, {"filename": "/assets/Sprites/sw_torso_LS.sprite", "start": 49017869, "end": 49018156}, {"filename": "/assets/Sprites/swampy_BottomLip.sprite", "start": 49018156, "end": 49025393}, {"filename": "/assets/Sprites/swampy_ShowerAnim.sprite", "start": 49025393, "end": 49031898}, {"filename": "/assets/Sprites/swampy_TopLip.sprite", "start": 49031898, "end": 49037154}, {"filename": "/assets/Sprites/swampy_curtain.sprite", "start": 49037154, "end": 49038677}, {"filename": "/assets/Sprites/swampy_dropanimation.sprite", "start": 49038677, "end": 49043752}, {"filename": "/assets/Sprites/swampy_juggleanimation.sprite", "start": 49043752, "end": 49044940}, {"filename": "/assets/Sprites/swampy_showeranimation.sprite", "start": 49044940, "end": 49045398}, {"filename": "/assets/Sprites/swampy_spout.sprite", "start": 49045398, "end": 49045636}, {"filename": "/assets/Sprites/swampy_spout_background.sprite", "start": 49045636, "end": 49045874}, {"filename": "/assets/Sprites/swampy_sw_arm_L.sprite", "start": 49045874, "end": 49055789}, {"filename": "/assets/Sprites/swampy_sw_arm_R_hand2.sprite", "start": 49055789, "end": 49065134}, {"filename": "/assets/Sprites/swampy_sw_eyes.sprite", "start": 49065134, "end": 49085668}, {"filename": "/assets/Sprites/swampy_sw_leg_L.sprite", "start": 49085668, "end": 49088896}, {"filename": "/assets/Sprites/swampy_sw_leg_L_foot.sprite", "start": 49088896, "end": 49092962}, {"filename": "/assets/Sprites/swampy_sw_leg_R.sprite", "start": 49092962, "end": 49094204}, {"filename": "/assets/Sprites/swampy_sw_leg_R_foot.sprite", "start": 49094204, "end": 49096316}, {"filename": "/assets/Sprites/swampy_sw_tail_a.sprite", "start": 49096316, "end": 49097245}, {"filename": "/assets/Sprites/swampy_sw_tail_b.sprite", "start": 49097245, "end": 49098634}, {"filename": "/assets/Sprites/swampy_sw_tail_c.sprite", "start": 49098634, "end": 49099323}, {"filename": "/assets/Sprites/swampy_sw_torso.sprite", "start": 49099323, "end": 49114383}, {"filename": "/assets/Sprites/swampy_umbrella_outside.sprite", "start": 49114383, "end": 49129250}, {"filename": "/assets/Sprites/switch.sprite", "start": 49129250, "end": 49130077}, {"filename": "/assets/Sprites/switch_background.sprite", "start": 49130077, "end": 49130900}, {"filename": "/assets/Sprites/switch_background_frankenweenie.sprite", "start": 49130900, "end": 49131859}, {"filename": "/assets/Sprites/switch_frankenweenie.sprite", "start": 49131859, "end": 49132822}, {"filename": "/assets/Sprites/switch_gear.sprite", "start": 49132822, "end": 49133622}, {"filename": "/assets/Sprites/switch_gear_blue.sprite", "start": 49133622, "end": 49134414}, {"filename": "/assets/Sprites/switch_gear_brown.sprite", "start": 49134414, "end": 49135214}, {"filename": "/assets/Sprites/switch_gear_frankenweenie.sprite", "start": 49135214, "end": 49136122}, {"filename": "/assets/Sprites/switch_gear_green.sprite", "start": 49136122, "end": 49136918}, {"filename": "/assets/Sprites/switch_momentary.sprite", "start": 49136918, "end": 49137714}, {"filename": "/assets/Sprites/switch_momentary_blue.sprite", "start": 49137714, "end": 49138510}, {"filename": "/assets/Sprites/switch_momentary_button.sprite", "start": 49138510, "end": 49139342}, {"filename": "/assets/Sprites/switch_momentary_gear.sprite", "start": 49139342, "end": 49140142}, {"filename": "/assets/Sprites/switch_momentary_gear_blue.sprite", "start": 49140142, "end": 49140934}, {"filename": "/assets/Sprites/switch_momentary_gear_green.sprite", "start": 49140934, "end": 49141730}, {"filename": "/assets/Sprites/switch_momentary_green.sprite", "start": 49141730, "end": 49142526}, {"filename": "/assets/Sprites/tilt_prompt.sprite", "start": 49142526, "end": 49143050}, {"filename": "/assets/Sprites/track_elbow.sprite", "start": 49143050, "end": 49143281}, {"filename": "/assets/Sprites/track_elbow_2.sprite", "start": 49143281, "end": 49143514}, {"filename": "/assets/Sprites/track_elbow_3.sprite", "start": 49143514, "end": 49143747}, {"filename": "/assets/Sprites/track_elbow_4.sprite", "start": 49143747, "end": 49143980}, {"filename": "/assets/Sprites/track_elbow_5.sprite", "start": 49143980, "end": 49144213}, {"filename": "/assets/Sprites/track_elbow_6.sprite", "start": 49144213, "end": 49144446}, {"filename": "/assets/Sprites/track_horizontal_end_left.sprite", "start": 49144446, "end": 49144690}, {"filename": "/assets/Sprites/track_horizontal_end_right.sprite", "start": 49144690, "end": 49144935}, {"filename": "/assets/Sprites/track_horizontal_mid.sprite", "start": 49144935, "end": 49145174}, {"filename": "/assets/Sprites/track_stopper.sprite", "start": 49145174, "end": 49145407}, {"filename": "/assets/Sprites/track_vertical_end_bottom.sprite", "start": 49145407, "end": 49145651}, {"filename": "/assets/Sprites/track_vertical_end_top.sprite", "start": 49145651, "end": 49145892}, {"filename": "/assets/Sprites/track_vertical_mid.sprite", "start": 49145892, "end": 49146129}, {"filename": "/assets/Sprites/upperlockanimation.sprite", "start": 49146129, "end": 49147701}, {"filename": "/assets/Sprites/vacuum_drain.sprite", "start": 49147701, "end": 49147938}, {"filename": "/assets/Sprites/vacuum_drain_back.sprite", "start": 49147938, "end": 49148180}, {"filename": "/assets/Sprites/wall.sprite", "start": 49148180, "end": 49148417}, {"filename": "/assets/Sprites/whatsontv.sprite", "start": 49148417, "end": 49154581}, {"filename": "/assets/Sprites/world_calendar_promo.sprite", "start": 49154581, "end": 49155137}, {"filename": "/assets/Sprites/z_collectible_00.sprite", "start": 49155137, "end": 49155376}, {"filename": "/assets/Sprites/z_collectible_01.sprite", "start": 49155376, "end": 49155612}, {"filename": "/assets/Sprites/z_collectible_02.sprite", "start": 49155612, "end": 49155850}, {"filename": "/assets/Sprites/z_collectible_03.sprite", "start": 49155850, "end": 49156092}, {"filename": "/assets/Sprites/z_collectible_04.sprite", "start": 49156092, "end": 49156334}, {"filename": "/assets/Sprites/z_collectible_05.sprite", "start": 49156334, "end": 49156571}, {"filename": "/assets/Sprites/z_collectible_06.sprite", "start": 49156571, "end": 49156810}, {"filename": "/assets/Sprites/z_collectible_07.sprite", "start": 49156810, "end": 49157049}, {"filename": "/assets/Sprites/z_collectible_08.sprite", "start": 49157049, "end": 49157288}, {"filename": "/assets/Sprites/z_collectible_09.sprite", "start": 49157288, "end": 49157531}, {"filename": "/assets/Sprites/z_collectible_10.sprite", "start": 49157531, "end": 49157772}, {"filename": "/assets/Sprites/z_collectible_11.sprite", "start": 49157772, "end": 49158009}, {"filename": "/assets/Sprites/z_collectible_12.sprite", "start": 49158009, "end": 49158254}, {"filename": "/assets/Sprites/z_collectible_13.sprite", "start": 49158254, "end": 49158491}, {"filename": "/assets/Sprites/z_collectible_14.sprite", "start": 49158491, "end": 49158727}, {"filename": "/assets/Sprites/z_collectible_15.sprite", "start": 49158727, "end": 49158964}, {"filename": "/assets/Sprites/z_collectible_16.sprite", "start": 49158964, "end": 49159202}, {"filename": "/assets/Sprites/z_collectible_17.sprite", "start": 49159202, "end": 49159440}, {"filename": "/assets/Sprites/z_collectible_18.sprite", "start": 49159440, "end": 49159675}, {"filename": "/assets/Sprites/z_collectible_19.sprite", "start": 49159675, "end": 49159912}, {"filename": "/assets/Sprites/z_collectible_20.sprite", "start": 49159912, "end": 49160151}, {"filename": "/assets/Sprites/z_collectible_21.sprite", "start": 49160151, "end": 49160388}, {"filename": "/assets/Sprites/z_collectible_22.sprite", "start": 49160388, "end": 49160624}, {"filename": "/assets/Sprites/z_collectible_23.sprite", "start": 49160624, "end": 49160866}, {"filename": "/assets/Sprites/z_collectible_24.sprite", "start": 49160866, "end": 49161103}, {"filename": "/assets/Sprites/z_collectible_25.sprite", "start": 49161103, "end": 49161341}, {"filename": "/assets/Sprites/z_collectible_26.sprite", "start": 49161341, "end": 49161576}, {"filename": "/assets/Sprites/z_collectible_27.sprite", "start": 49161576, "end": 49161812}, {"filename": "/assets/Sprites/z_collectible_28.sprite", "start": 49161812, "end": 49162050}, {"filename": "/assets/Sprites/z_collectible_29.sprite", "start": 49162050, "end": 49162288}, {"filename": "/assets/Sprites/z_collectible_30.sprite", "start": 49162288, "end": 49162525}, {"filename": "/assets/Sprites/z_collectible_31.sprite", "start": 49162525, "end": 49162763}, {"filename": "/assets/Sprites/z_collectible_32.sprite", "start": 49162763, "end": 49163005}, {"filename": "/assets/Sprites/z_collectible_33.sprite", "start": 49163005, "end": 49163240}, {"filename": "/assets/Sprites/z_collectible_34.sprite", "start": 49163240, "end": 49163475}, {"filename": "/assets/Sprites/z_collectible_35.sprite", "start": 49163475, "end": 49163715}, {"filename": "/assets/Sprites/z_collectible_36.sprite", "start": 49163715, "end": 49163956}, {"filename": "/assets/Sprites/z_collectible_37.sprite", "start": 49163956, "end": 49164196}, {"filename": "/assets/Sprites/z_collectible_38.sprite", "start": 49164196, "end": 49164438}, {"filename": "/assets/Sprites/z_collectible_39.sprite", "start": 49164438, "end": 49164674}, {"filename": "/assets/Sprites/z_collectible_40.sprite", "start": 49164674, "end": 49164910}, {"filename": "/assets/Sprites/z_collectible_41.sprite", "start": 49164910, "end": 49165148}, {"filename": "/assets/Sprites/z_collectible_42.sprite", "start": 49165148, "end": 49165385}, {"filename": "/assets/Sprites/z_collectible_43.sprite", "start": 49165385, "end": 49165623}, {"filename": "/assets/Sprites/z_collectible_44.sprite", "start": 49165623, "end": 49165860}, {"filename": "/assets/Sprites/z_collectible_45.sprite", "start": 49165860, "end": 49166096}, {"filename": "/assets/Sprites/z_collectible_46.sprite", "start": 49166096, "end": 49166334}, {"filename": "/assets/Sprites/z_collectible_47.sprite", "start": 49166334, "end": 49166570}, {"filename": "/assets/Sprites/z_collectible_48.sprite", "start": 49166570, "end": 49166807}, {"filename": "/assets/Sprites/z_collectible_49.sprite", "start": 49166807, "end": 49167043}, {"filename": "/assets/Sprites/z_collectible_50.sprite", "start": 49167043, "end": 49167282}, {"filename": "/assets/Sprites/z_collectible_51.sprite", "start": 49167282, "end": 49167521}, {"filename": "/assets/Sprites/z_collectible_52.sprite", "start": 49167521, "end": 49167764}, {"filename": "/assets/Sprites/z_collectible_53.sprite", "start": 49167764, "end": 49168005}, {"filename": "/assets/Sprites/z_collectible_54.sprite", "start": 49168005, "end": 49168246}, {"filename": "/assets/Sprites/z_collectible_55.sprite", "start": 49168246, "end": 49168486}, {"filename": "/assets/Sprites/z_collectible_56.sprite", "start": 49168486, "end": 49168732}, {"filename": "/assets/Sprites/z_collectible_57.sprite", "start": 49168732, "end": 49168979}, {"filename": "/assets/Sprites/z_collectible_58.sprite", "start": 49168979, "end": 49169223}, {"filename": "/assets/Sprites/z_collectible_59.sprite", "start": 49169223, "end": 49169467}, {"filename": "/assets/Sprites/z_collectible_60.sprite", "start": 49169467, "end": 49169739}, {"filename": "/assets/Sprites/z_collectible_61.sprite", "start": 49169739, "end": 49170011}, {"filename": "/assets/Sprites/z_collectible_62.sprite", "start": 49170011, "end": 49170283}, {"filename": "/assets/Textures/Allie_Room-HD.webp", "start": 49170283, "end": 49206359}, {"filename": "/assets/Textures/Allie_Room.webp", "start": 49206359, "end": 49218995}, {"filename": "/assets/Textures/Allie_Room_Overlay-HD.webp", "start": 49218995, "end": 49243523}, {"filename": "/assets/Textures/Allie_Room_Overlay.webp", "start": 49243523, "end": 49253107}, {"filename": "/assets/Textures/Allie_ui_HUD_challenge_button-HD.webp", "start": 49253107, "end": 49256121}, {"filename": "/assets/Textures/Allie_ui_HUD_challenge_button.webp", "start": 49256121, "end": 49257523}, {"filename": "/assets/Textures/BUSY_INDICATOR-HD.webp", "start": 49257523, "end": 49258693}, {"filename": "/assets/Textures/BUSY_INDICATOR.webp", "start": 49258693, "end": 49259391}, {"filename": "/assets/Textures/Balloons-HD.imagelist", "start": 49259391, "end": 49260071}, {"filename": "/assets/Textures/Balloons-HD.webp", "start": 49260071, "end": 49269163}, {"filename": "/assets/Textures/Balloons.imagelist", "start": 49269163, "end": 49269823}, {"filename": "/assets/Textures/Balloons.webp", "start": 49269823, "end": 49274273}, {"filename": "/assets/Textures/Convert_Icon_Standalone_MudWet-HD.webp", "start": 49274273, "end": 49275843}, {"filename": "/assets/Textures/Convert_Icon_Standalone_MudWet.webp", "start": 49275843, "end": 49276613}, {"filename": "/assets/Textures/Convert_Icon_Standalone_Ooze-HD.webp", "start": 49276613, "end": 49277981}, {"filename": "/assets/Textures/Convert_Icon_Standalone_Ooze.webp", "start": 49277981, "end": 49278655}, {"filename": "/assets/Textures/Convert_Icon_Standalone_Poison-HD.webp", "start": 49278655, "end": 49280235}, {"filename": "/assets/Textures/Convert_Icon_Standalone_Poison.webp", "start": 49280235, "end": 49280971}, {"filename": "/assets/Textures/Convert_Icon_Standalone_Steam-HD.webp", "start": 49280971, "end": 49282167}, {"filename": "/assets/Textures/Convert_Icon_Standalone_Steam.webp", "start": 49282167, "end": 49282743}, {"filename": "/assets/Textures/Convert_Icon_Standalone_Water-HD.webp", "start": 49282743, "end": 49284179}, {"filename": "/assets/Textures/Convert_Icon_Standalone_Water.webp", "start": 49284179, "end": 49284885}, {"filename": "/assets/Textures/Cranky_Loading_Bar-HD.webp", "start": 49284885, "end": 49285997}, {"filename": "/assets/Textures/Cranky_Loading_Bar.webp", "start": 49285997, "end": 49286641}, {"filename": "/assets/Textures/Cranky_Room-HD.webp", "start": 49286641, "end": 49294385}, {"filename": "/assets/Textures/Cranky_Room.webp", "start": 49294385, "end": 49297301}, {"filename": "/assets/Textures/Cranky_Room_Overlay-HD.webp", "start": 49297301, "end": 49323723}, {"filename": "/assets/Textures/Cranky_Room_Overlay.webp", "start": 49323723, "end": 49334559}, {"filename": "/assets/Textures/Cranky_ui_HUD_challenge_button-HD.webp", "start": 49334559, "end": 49335589}, {"filename": "/assets/Textures/Cranky_ui_HUD_challenge_button.webp", "start": 49335589, "end": 49336073}, {"filename": "/assets/Textures/Endcap-01-HD.webp", "start": 49336073, "end": 49337317}, {"filename": "/assets/Textures/Endcap-01.webp", "start": 49337317, "end": 49337837}, {"filename": "/assets/Textures/Frankenweenie_do_not_open_tag-HD.png", "start": 49337837, "end": 49375244}, {"filename": "/assets/Textures/Frankenweenie_do_not_open_tag-HD.webp", "start": 49375244, "end": 49385734}, {"filename": "/assets/Textures/Frankenweenie_do_not_open_tag.png", "start": 49385734, "end": 49402438}, {"filename": "/assets/Textures/Frankenweenie_do_not_open_tag.webp", "start": 49402438, "end": 49407322}, {"filename": "/assets/Textures/Frankenweenie_shower_curtain1-HD.png", "start": 49407322, "end": 49431222}, {"filename": "/assets/Textures/Frankenweenie_shower_curtain1-HD.webp", "start": 49431222, "end": 49435038}, {"filename": "/assets/Textures/Frankenweenie_shower_curtain1.png", "start": 49435038, "end": 49444367}, {"filename": "/assets/Textures/Frankenweenie_shower_curtain1.webp", "start": 49444367, "end": 49445987}, {"filename": "/assets/Textures/HolidayLights-HD.imagelist", "start": 49445987, "end": 49446232}, {"filename": "/assets/Textures/HolidayLights-HD.png", "start": 49446232, "end": 49505758}, {"filename": "/assets/Textures/HolidayLights-HD.webp", "start": 49505758, "end": 49527450}, {"filename": "/assets/Textures/HolidayLights.imagelist", "start": 49527450, "end": 49527692}, {"filename": "/assets/Textures/HolidayLights.png", "start": 49527692, "end": 49549119}, {"filename": "/assets/Textures/HolidayLights.webp", "start": 49549119, "end": 49557489}, {"filename": "/assets/Textures/LRS_DUCK_SUCCESS_VALENTINES_2012.png", "start": 49557489, "end": 49562525}, {"filename": "/assets/Textures/LRS_DUCK_SUCCESS_VALENTINES_2012.webp", "start": 49562525, "end": 49565273}, {"filename": "/assets/Textures/LRS_DUCK_SUCCESS_WINTER_2011-HD.png", "start": 49565273, "end": 49570459}, {"filename": "/assets/Textures/LRS_DUCK_SUCCESS_WINTER_2011-HD.webp", "start": 49570459, "end": 49573505}, {"filename": "/assets/Textures/LRS_DUCK_SUCCESS_WINTER_2011.png", "start": 49573505, "end": 49580394}, {"filename": "/assets/Textures/LRS_DUCK_SUCCESS_WINTER_2011.webp", "start": 49580394, "end": 49582004}, {"filename": "/assets/Textures/Languages-HD.imagelist", "start": 49582004, "end": 49583126}, {"filename": "/assets/Textures/Languages-HD.webp", "start": 49583126, "end": 49620512}, {"filename": "/assets/Textures/Languages.imagelist", "start": 49620512, "end": 49621611}, {"filename": "/assets/Textures/Languages.webp", "start": 49621611, "end": 49636211}, {"filename": "/assets/Textures/Lock_button_body-HD.webp", "start": 49636211, "end": 49638515}, {"filename": "/assets/Textures/Lock_button_body.webp", "start": 49638515, "end": 49639497}, {"filename": "/assets/Textures/Lock_button_top-HD.webp", "start": 49639497, "end": 49642311}, {"filename": "/assets/Textures/Lock_button_top.webp", "start": 49642311, "end": 49643623}, {"filename": "/assets/Textures/MD_brick_tile-HD.webp", "start": 49643623, "end": 49653381}, {"filename": "/assets/Textures/MD_brick_tile.webp", "start": 49653381, "end": 49658025}, {"filename": "/assets/Textures/MD_result_spotlight-HD.webp", "start": 49658025, "end": 49669255}, {"filename": "/assets/Textures/MD_result_spotlight.webp", "start": 49669255, "end": 49674709}, {"filename": "/assets/Textures/MD_stars_level_tile-HD.webp", "start": 49674709, "end": 49697279}, {"filename": "/assets/Textures/MD_stars_level_tile.webp", "start": 49697279, "end": 49707593}, {"filename": "/assets/Textures/MD_stars_tile-HD.webp", "start": 49707593, "end": 49732547}, {"filename": "/assets/Textures/MD_stars_tile.webp", "start": 49732547, "end": 49742653}, {"filename": "/assets/Textures/MD_ui_mystery_preview_button-HD.webp", "start": 49742653, "end": 49743649}, {"filename": "/assets/Textures/MD_ui_mystery_preview_button.webp", "start": 49743649, "end": 49744145}, {"filename": "/assets/Textures/MD_upsell_button-HD.webp", "start": 49744145, "end": 49749447}, {"filename": "/assets/Textures/MD_upsell_button.webp", "start": 49749447, "end": 49751935}, {"filename": "/assets/Textures/MD_upsell_logo-HD.webp", "start": 49751935, "end": 49875787}, {"filename": "/assets/Textures/MD_upsell_logo.webp", "start": 49875787, "end": 49939467}, {"filename": "/assets/Textures/MD_upsell_mysteryduck-HD.webp", "start": 49939467, "end": 49958531}, {"filename": "/assets/Textures/MD_upsell_mysteryduck.webp", "start": 49958531, "end": 49967041}, {"filename": "/assets/Textures/MD_upsell_stars-HD.webp", "start": 49967041, "end": 49981235}, {"filename": "/assets/Textures/MD_upsell_stars.webp", "start": 49981235, "end": 49987753}, {"filename": "/assets/Textures/MD_upsell_x-HD.webp", "start": 49987753, "end": 49990635}, {"filename": "/assets/Textures/MD_upsell_x.webp", "start": 49990635, "end": 49992009}, {"filename": "/assets/Textures/NO_TEX.png", "start": 49992009, "end": 49994955}, {"filename": "/assets/Textures/NO_TEX.webp", "start": 49994955, "end": 49995067}, {"filename": "/assets/Textures/PARTICLE_BIG_STEAM_1-HD.webp", "start": 49995067, "end": 49997113}, {"filename": "/assets/Textures/PARTICLE_BIG_STEAM_1.webp", "start": 49997113, "end": 49998219}, {"filename": "/assets/Textures/PARTICLE_BIG_STEAM_2-HD.webp", "start": 49998219, "end": 50000077}, {"filename": "/assets/Textures/PARTICLE_BIG_STEAM_2.webp", "start": 50000077, "end": 50001085}, {"filename": "/assets/Textures/PARTICLE_BIG_STEAM_3-HD.webp", "start": 50001085, "end": 50002669}, {"filename": "/assets/Textures/PARTICLE_BIG_STEAM_3.webp", "start": 50002669, "end": 50003533}, {"filename": "/assets/Textures/Photofinish-HD.imagelist", "start": 50003533, "end": 50005070}, {"filename": "/assets/Textures/Photofinish-HD.webp", "start": 50005070, "end": 50082188}, {"filename": "/assets/Textures/Photofinish.imagelist", "start": 50082188, "end": 50083659}, {"filename": "/assets/Textures/Photofinish.webp", "start": 50083659, "end": 50117017}, {"filename": "/assets/Textures/RUBBER_D_FULL_VALENTINES_2012.png", "start": 50117017, "end": 50120190}, {"filename": "/assets/Textures/RUBBER_D_FULL_VALENTINES_2012.webp", "start": 50120190, "end": 50121704}, {"filename": "/assets/Textures/RUBBER_D_FULL_WINTER_2011-HD.png", "start": 50121704, "end": 50124814}, {"filename": "/assets/Textures/RUBBER_D_FULL_WINTER_2011-HD.webp", "start": 50124814, "end": 50126436}, {"filename": "/assets/Textures/RUBBER_D_FULL_WINTER_2011.imagelist", "start": 50126436, "end": 50126692}, {"filename": "/assets/Textures/RUBBER_D_FULL_WINTER_2011.png", "start": 50126692, "end": 50131143}, {"filename": "/assets/Textures/RUBBER_D_FULL_WINTER_2011.webp", "start": 50131143, "end": 50131989}, {"filename": "/assets/Textures/Secret_level_hasbro-HD.webp", "start": 50131989, "end": 50135395}, {"filename": "/assets/Textures/Secret_level_hasbro.webp", "start": 50135395, "end": 50136745}, {"filename": "/assets/Textures/Secret_level_sketches_mystery_planet-HD.webp", "start": 50136745, "end": 50144493}, {"filename": "/assets/Textures/Secret_level_sketches_mystery_planet.webp", "start": 50144493, "end": 50147181}, {"filename": "/assets/Textures/Secret_level_sketches_youtube-HD.webp", "start": 50147181, "end": 50151557}, {"filename": "/assets/Textures/Secret_level_sketches_youtube.webp", "start": 50151557, "end": 50153111}, {"filename": "/assets/Textures/Secret_level_up_down-HD.webp", "start": 50153111, "end": 50155595}, {"filename": "/assets/Textures/Secret_level_up_down.webp", "start": 50155595, "end": 50156599}, {"filename": "/assets/Textures/Secret_level_waterslide-HD.webp", "start": 50156599, "end": 50162049}, {"filename": "/assets/Textures/Secret_level_waterslide.webp", "start": 50162049, "end": 50163997}, {"filename": "/assets/Textures/UI_Radio-HD.webp", "start": 50163997, "end": 50170455}, {"filename": "/assets/Textures/UI_Radio.webp", "start": 50170455, "end": 50173227}, {"filename": "/assets/Textures/UI_Shower_Head-HD.webp", "start": 50173227, "end": 50176387}, {"filename": "/assets/Textures/UI_Shower_Head.webp", "start": 50176387, "end": 50177883}, {"filename": "/assets/Textures/UI_Tub-HD.webp", "start": 50177883, "end": 50239991}, {"filename": "/assets/Textures/UI_Tub.webp", "start": 50239991, "end": 50266623}, {"filename": "/assets/Textures/UI_loading-HD.webp", "start": 50266623, "end": 50318045}, {"filename": "/assets/Textures/UI_loading.webp", "start": 50318045, "end": 50338533}, {"filename": "/assets/Textures/WMW2_Logo-HD.webp", "start": 50338533, "end": 50387053}, {"filename": "/assets/Textures/WMW2_Logo.webp", "start": 50387053, "end": 50407337}, {"filename": "/assets/Textures/WMW2_Logo_de-HD.webp", "start": 50407337, "end": 50455879}, {"filename": "/assets/Textures/WMW2_Logo_de.webp", "start": 50455879, "end": 50476389}, {"filename": "/assets/Textures/WMW2_Logo_es-HD.webp", "start": 50476389, "end": 50524699}, {"filename": "/assets/Textures/WMW2_Logo_es.webp", "start": 50524699, "end": 50545177}, {"filename": "/assets/Textures/WMW2_Logo_fr-HD.webp", "start": 50545177, "end": 50596659}, {"filename": "/assets/Textures/WMW2_Logo_fr.webp", "start": 50596659, "end": 50618287}, {"filename": "/assets/Textures/WMW2_Logo_it-HD.webp", "start": 50618287, "end": 50667773}, {"filename": "/assets/Textures/WMW2_Logo_it.webp", "start": 50667773, "end": 50689093}, {"filename": "/assets/Textures/WMW2_Logo_ja-HD.webp", "start": 50689093, "end": 50737309}, {"filename": "/assets/Textures/WMW2_Logo_ja.webp", "start": 50737309, "end": 50757775}, {"filename": "/assets/Textures/WMW2_Logo_ko-HD.webp", "start": 50757775, "end": 50796963}, {"filename": "/assets/Textures/WMW2_Logo_ko.webp", "start": 50796963, "end": 50813769}, {"filename": "/assets/Textures/WMW2_Logo_pt-HD.webp", "start": 50813769, "end": 50862321}, {"filename": "/assets/Textures/WMW2_Logo_pt.webp", "start": 50862321, "end": 50882573}, {"filename": "/assets/Textures/WMW2_Logo_ru-HD.webp", "start": 50882573, "end": 50936973}, {"filename": "/assets/Textures/WMW2_Logo_ru.webp", "start": 50936973, "end": 50958971}, {"filename": "/assets/Textures/WMW2_Logo_zh-Hans-HD.webp", "start": 50958971, "end": 51017891}, {"filename": "/assets/Textures/WMW2_Logo_zh-Hans.webp", "start": 51017891, "end": 51043561}, {"filename": "/assets/Textures/WMW2_Logo_zh-Hant-HD.webp", "start": 51043561, "end": 51101549}, {"filename": "/assets/Textures/WMW2_Logo_zh-Hant.webp", "start": 51101549, "end": 51126205}, {"filename": "/assets/Textures/WMW_IAP_upsell_button-HD.webp", "start": 51126205, "end": 51140745}, {"filename": "/assets/Textures/WMW_IAP_upsell_button.webp", "start": 51140745, "end": 51147949}, {"filename": "/assets/Textures/WMW_IAP_upsell_cancel-HD.webp", "start": 51147949, "end": 51152521}, {"filename": "/assets/Textures/WMW_IAP_upsell_cancel.webp", "start": 51152521, "end": 51154577}, {"filename": "/assets/Textures/WMW_IAP_upsell_gift-HD.png", "start": 51154577, "end": 51226157}, {"filename": "/assets/Textures/WMW_IAP_upsell_gift-HD.webp", "start": 51226157, "end": 51246221}, {"filename": "/assets/Textures/WMW_IAP_upsell_gift.png", "start": 51246221, "end": 51279748}, {"filename": "/assets/Textures/WMW_IAP_upsell_gift.webp", "start": 51279748, "end": 51289020}, {"filename": "/assets/Textures/WMW_IAP_upsell_lights-HD.png", "start": 51289020, "end": 51404555}, {"filename": "/assets/Textures/WMW_IAP_upsell_lights-HD.webp", "start": 51404555, "end": 51440849}, {"filename": "/assets/Textures/WMW_IAP_upsell_lights.png", "start": 51440849, "end": 51480016}, {"filename": "/assets/Textures/WMW_IAP_upsell_lights.webp", "start": 51480016, "end": 51493140}, {"filename": "/assets/Textures/WMW_IAP_upsell_logo-HD.webp", "start": 51493140, "end": 51579434}, {"filename": "/assets/Textures/WMW_IAP_upsell_logo.webp", "start": 51579434, "end": 51627526}, {"filename": "/assets/Textures/WMW_IAP_upsell_texture1-HD.png", "start": 51627526, "end": 51873515}, {"filename": "/assets/Textures/WMW_IAP_upsell_texture1-HD.webp", "start": 51873515, "end": 51921443}, {"filename": "/assets/Textures/WMW_IAP_upsell_texture1.png", "start": 51921443, "end": 51999849}, {"filename": "/assets/Textures/WMW_IAP_upsell_texture1.webp", "start": 51999849, "end": 52018203}, {"filename": "/assets/Textures/WMW_LL_background-HD.webp", "start": 52018203, "end": 52048049}, {"filename": "/assets/Textures/WMW_LL_background.webp", "start": 52048049, "end": 52059881}, {"filename": "/assets/Textures/WMW_LL_water_dark_select-HD.webp", "start": 52059881, "end": 52063353}, {"filename": "/assets/Textures/WMW_LL_water_dark_select.webp", "start": 52063353, "end": 52066825}, {"filename": "/assets/Textures/WMW_LL_water_light_select-HD.webp", "start": 52066825, "end": 52070309}, {"filename": "/assets/Textures/WMW_LL_water_light_select.webp", "start": 52070309, "end": 52073793}, {"filename": "/assets/Textures/WMW_Level_Icon_perry_demo-HD.png", "start": 52073793, "end": 52136405}, {"filename": "/assets/Textures/WMW_Level_Icon_perry_demo-HD.webp", "start": 52136405, "end": 52145239}, {"filename": "/assets/Textures/WMW_Level_Icon_perry_demo.png", "start": 52145239, "end": 52171728}, {"filename": "/assets/Textures/WMW_Level_Icon_perry_demo.webp", "start": 52171728, "end": 52175606}, {"filename": "/assets/Textures/WMW_UI_20_atlas-HD.imagelist", "start": 52175606, "end": 52182974}, {"filename": "/assets/Textures/WMW_UI_20_atlas-HD.webp", "start": 52182974, "end": 53026974}, {"filename": "/assets/Textures/WMW_UI_20_atlas.imagelist", "start": 53026974, "end": 53034093}, {"filename": "/assets/Textures/WMW_UI_20_atlas.webp", "start": 53034093, "end": 53366157}, {"filename": "/assets/Textures/WMW_UI_IAP_cranky_buy_button-HD.webp", "start": 53366157, "end": 53370989}, {"filename": "/assets/Textures/WMW_UI_IAP_cranky_buy_button.webp", "start": 53370989, "end": 53373219}, {"filename": "/assets/Textures/WMW_UI_IAP_upsell_gift_generic-HD.webp", "start": 53373219, "end": 53397829}, {"filename": "/assets/Textures/WMW_UI_IAP_upsell_gift_generic.webp", "start": 53397829, "end": 53408911}, {"filename": "/assets/Textures/WMW_UI_IAP_upsell_logo_generic-HD.webp", "start": 53408911, "end": 53491689}, {"filename": "/assets/Textures/WMW_UI_IAP_upsell_logo_generic.webp", "start": 53491689, "end": 53538395}, {"filename": "/assets/Textures/WMW_UI_LL_summer_curtain-HD.webp", "start": 53538395, "end": 53541307}, {"filename": "/assets/Textures/WMW_UI_LL_summer_curtain.webp", "start": 53541307, "end": 53542529}, {"filename": "/assets/Textures/WMW_UI_allie_empty-HD.webp", "start": 53542529, "end": 53620113}, {"filename": "/assets/Textures/WMW_UI_allie_empty.webp", "start": 53620113, "end": 53649899}, {"filename": "/assets/Textures/WMW_UI_allie_logo_ja-HD.webp", "start": 53649899, "end": 53669081}, {"filename": "/assets/Textures/WMW_UI_allie_logo_ja.webp", "start": 53669081, "end": 53677445}, {"filename": "/assets/Textures/WMW_UI_allie_logo_ko-HD.webp", "start": 53677445, "end": 53701433}, {"filename": "/assets/Textures/WMW_UI_allie_logo_ko.webp", "start": 53701433, "end": 53712269}, {"filename": "/assets/Textures/WMW_UI_allie_logo_ru-HD.webp", "start": 53712269, "end": 53747227}, {"filename": "/assets/Textures/WMW_UI_allie_logo_ru.webp", "start": 53747227, "end": 53760921}, {"filename": "/assets/Textures/WMW_UI_allie_logo_zh-hans-HD.webp", "start": 53760921, "end": 53799147}, {"filename": "/assets/Textures/WMW_UI_allie_logo_zh-hans.webp", "start": 53799147, "end": 53816767}, {"filename": "/assets/Textures/WMW_UI_allie_logo_zh-hant-HD.webp", "start": 53816767, "end": 53859681}, {"filename": "/assets/Textures/WMW_UI_allie_logo_zh-hant.webp", "start": 53859681, "end": 53878153}, {"filename": "/assets/Textures/WMW_UI_allie_picture-HD.webp", "start": 53878153, "end": 54040019}, {"filename": "/assets/Textures/WMW_UI_allie_picture.webp", "start": 54040019, "end": 54099485}, {"filename": "/assets/Textures/WMW_UI_background-HD.webp", "start": 54099485, "end": 54139725}, {"filename": "/assets/Textures/WMW_UI_background.webp", "start": 54139725, "end": 54154201}, {"filename": "/assets/Textures/WMW_UI_brick-HD.webp", "start": 54154201, "end": 54164515}, {"filename": "/assets/Textures/WMW_UI_brick.webp", "start": 54164515, "end": 54169143}, {"filename": "/assets/Textures/WMW_UI_button_purple-HD.webp", "start": 54169143, "end": 54170701}, {"filename": "/assets/Textures/WMW_UI_button_purple.webp", "start": 54170701, "end": 54171425}, {"filename": "/assets/Textures/WMW_UI_button_purple_2-HD.webp", "start": 54171425, "end": 54173007}, {"filename": "/assets/Textures/WMW_UI_button_purple_2.webp", "start": 54173007, "end": 54173729}, {"filename": "/assets/Textures/WMW_UI_button_purple_2_highlight-HD.webp", "start": 54173729, "end": 54175103}, {"filename": "/assets/Textures/WMW_UI_button_purple_2_highlight.webp", "start": 54175103, "end": 54175773}, {"filename": "/assets/Textures/WMW_UI_button_purple_highlight-HD.webp", "start": 54175773, "end": 54177083}, {"filename": "/assets/Textures/WMW_UI_button_purple_highlight.webp", "start": 54177083, "end": 54177723}, {"filename": "/assets/Textures/WMW_UI_button_upsell_close-HD.webp", "start": 54177723, "end": 54178667}, {"filename": "/assets/Textures/WMW_UI_button_upsell_close.webp", "start": 54178667, "end": 54179469}, {"filename": "/assets/Textures/WMW_UI_cranky_empty-HD.webp", "start": 54179469, "end": 54195557}, {"filename": "/assets/Textures/WMW_UI_cranky_empty.webp", "start": 54195557, "end": 54202409}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_ja-HD.webp", "start": 54202409, "end": 54211723}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_ja.webp", "start": 54211723, "end": 54215809}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_ko-HD.webp", "start": 54215809, "end": 54224921}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_ko.webp", "start": 54224921, "end": 54228903}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_ru-HD.webp", "start": 54228903, "end": 54240763}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_ru.webp", "start": 54240763, "end": 54245665}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_zh-hans-HD.webp", "start": 54245665, "end": 54259497}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_zh-hans.webp", "start": 54259497, "end": 54265489}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_zh-hant-HD.webp", "start": 54265489, "end": 54278807}, {"filename": "/assets/Textures/WMW_UI_cranky_logo_zh-hant.webp", "start": 54278807, "end": 54284709}, {"filename": "/assets/Textures/WMW_UI_cranky_picture-HD.webp", "start": 54284709, "end": 54417169}, {"filename": "/assets/Textures/WMW_UI_cranky_picture.webp", "start": 54417169, "end": 54469039}, {"filename": "/assets/Textures/WMW_UI_footer-HD.webp", "start": 54469039, "end": 54472707}, {"filename": "/assets/Textures/WMW_UI_footer.webp", "start": 54472707, "end": 54474849}, {"filename": "/assets/Textures/WMW_UI_gradiant-HD.png", "start": 54474849, "end": 54475304}, {"filename": "/assets/Textures/WMW_UI_gradiant-HD.webp", "start": 54475304, "end": 54475716}, {"filename": "/assets/Textures/WMW_UI_gradiant.png", "start": 54475716, "end": 54476094}, {"filename": "/assets/Textures/WMW_UI_gradiant.webp", "start": 54476094, "end": 54476378}, {"filename": "/assets/Textures/WMW_UI_light-HD.webp", "start": 54476378, "end": 54479532}, {"filename": "/assets/Textures/WMW_UI_light.webp", "start": 54479532, "end": 54481022}, {"filename": "/assets/Textures/WMW_UI_light_large.png", "start": 54481022, "end": 54499990}, {"filename": "/assets/Textures/WMW_UI_light_large.webp", "start": 54499990, "end": 54516236}, {"filename": "/assets/Textures/WMW_UI_light_screen.png", "start": 54516236, "end": 54710113}, {"filename": "/assets/Textures/WMW_UI_light_screen.webp", "start": 54710113, "end": 54717519}, {"filename": "/assets/Textures/WMW_UI_light_test.png", "start": 54717519, "end": 54718327}, {"filename": "/assets/Textures/WMW_UI_light_test.webp", "start": 54718327, "end": 54718845}, {"filename": "/assets/Textures/WMW_UI_low_notification.webp", "start": 54718845, "end": 54722801}, {"filename": "/assets/Textures/WMW_UI_low_posters.webp", "start": 54722801, "end": 54745171}, {"filename": "/assets/Textures/WMW_UI_main_tv_back.webp", "start": 54745171, "end": 54754333}, {"filename": "/assets/Textures/WMW_UI_main_tv_front.webp", "start": 54754333, "end": 54763377}, {"filename": "/assets/Textures/WMW_UI_mystery_empty-HD.webp", "start": 54763377, "end": 54802163}, {"filename": "/assets/Textures/WMW_UI_mystery_empty.webp", "start": 54802163, "end": 54819467}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_de-HD.webp", "start": 54819467, "end": 54833245}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_de.webp", "start": 54833245, "end": 54839099}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_fr-HD.webp", "start": 54839099, "end": 54857133}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_fr.webp", "start": 54857133, "end": 54864663}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_it-HD.webp", "start": 54864663, "end": 54881713}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_it.webp", "start": 54881713, "end": 54888469}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_ja-HD.webp", "start": 54888469, "end": 54902955}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_ja.webp", "start": 54902955, "end": 54909015}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_ko-HD.webp", "start": 54909015, "end": 54920687}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_ko.webp", "start": 54920687, "end": 54925865}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_ru-HD.webp", "start": 54925865, "end": 54941205}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_ru.webp", "start": 54941205, "end": 54947357}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_zh-hans-HD.webp", "start": 54947357, "end": 54959635}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_zh-hans.webp", "start": 54959635, "end": 54965019}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_zh-hant-HD.webp", "start": 54965019, "end": 54977351}, {"filename": "/assets/Textures/WMW_UI_mystery_logo_zh-hant.webp", "start": 54977351, "end": 54982661}, {"filename": "/assets/Textures/WMW_UI_mystery_picture-HD.webp", "start": 54982661, "end": 55055441}, {"filename": "/assets/Textures/WMW_UI_mystery_picture.webp", "start": 55055441, "end": 55086131}, {"filename": "/assets/Textures/WMW_UI_pf_gradiant.png", "start": 55086131, "end": 55149038}, {"filename": "/assets/Textures/WMW_UI_portal-HD.webp", "start": 55149038, "end": 55197466}, {"filename": "/assets/Textures/WMW_UI_portal.webp", "start": 55197466, "end": 55218900}, {"filename": "/assets/Textures/WMW_UI_settings_water-HD.webp", "start": 55218900, "end": 55221566}, {"filename": "/assets/Textures/WMW_UI_settings_water.webp", "start": 55221566, "end": 55222984}, {"filename": "/assets/Textures/WMW_UI_settings_wave-HD.webp", "start": 55222984, "end": 55224322}, {"filename": "/assets/Textures/WMW_UI_settings_wave.webp", "start": 55224322, "end": 55225042}, {"filename": "/assets/Textures/WMW_UI_swampy_empty-HD.webp", "start": 55225042, "end": 55281692}, {"filename": "/assets/Textures/WMW_UI_swampy_empty.webp", "start": 55281692, "end": 55304692}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_ja-HD.webp", "start": 55304692, "end": 55317170}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_ja.webp", "start": 55317170, "end": 55322484}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_ko-HD.webp", "start": 55322484, "end": 55332866}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_ko.webp", "start": 55332866, "end": 55337716}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_ru-HD.webp", "start": 55337716, "end": 55351980}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_ru.webp", "start": 55351980, "end": 55357956}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_zh-hans-HD.webp", "start": 55357956, "end": 55373302}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_zh-hans.webp", "start": 55373302, "end": 55379678}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_zh-hant-HD.webp", "start": 55379678, "end": 55395574}, {"filename": "/assets/Textures/WMW_UI_swampy_logo_zh-hant.webp", "start": 55395574, "end": 55402028}, {"filename": "/assets/Textures/WMW_UI_swampy_picture-HD.webp", "start": 55402028, "end": 55513694}, {"filename": "/assets/Textures/WMW_UI_swampy_picture.webp", "start": 55513694, "end": 55557742}, {"filename": "/assets/Textures/WMW_UI_wallpaper_icon.png", "start": 55557742, "end": 55581958}, {"filename": "/assets/Textures/WMW_UI_wallpaper_icon.webp", "start": 55581958, "end": 55592870}, {"filename": "/assets/Textures/WMW_UI_water_back-HD.webp", "start": 55592870, "end": 55595322}, {"filename": "/assets/Textures/WMW_UI_water_back.webp", "start": 55595322, "end": 55596680}, {"filename": "/assets/Textures/WMW_UI_water_dark-HD.webp", "start": 55596680, "end": 55597920}, {"filename": "/assets/Textures/WMW_UI_water_dark.webp", "start": 55597920, "end": 55598732}, {"filename": "/assets/Textures/WMW_UI_water_front-HD.webp", "start": 55598732, "end": 55601086}, {"filename": "/assets/Textures/WMW_UI_water_front.webp", "start": 55601086, "end": 55602116}, {"filename": "/assets/Textures/WMW_UI_water_light-HD.webp", "start": 55602116, "end": 55603442}, {"filename": "/assets/Textures/WMW_UI_water_light.webp", "start": 55603442, "end": 55604254}, {"filename": "/assets/Textures/WMW_perry_duck.png", "start": 55604254, "end": 55620702}, {"filename": "/assets/Textures/WMW_perry_duck.webp", "start": 55620702, "end": 55628332}, {"filename": "/assets/Textures/ach_frame-HD.webp", "start": 55628332, "end": 55629634}, {"filename": "/assets/Textures/ach_frame.webp", "start": 55629634, "end": 55630246}, {"filename": "/assets/Textures/ach_null-HD.webp", "start": 55630246, "end": 55631952}, {"filename": "/assets/Textures/ach_null.webp", "start": 55631952, "end": 55632810}, {"filename": "/assets/Textures/ach_string_0-HD.webp", "start": 55632810, "end": 55634148}, {"filename": "/assets/Textures/ach_string_0.webp", "start": 55634148, "end": 55635204}, {"filename": "/assets/Textures/ach_string_1-HD.webp", "start": 55635204, "end": 55636478}, {"filename": "/assets/Textures/ach_string_1.webp", "start": 55636478, "end": 55637098}, {"filename": "/assets/Textures/achievements_atlas-HD.imagelist", "start": 55637098, "end": 55641519}, {"filename": "/assets/Textures/achievements_atlas-HD.webp", "start": 55641519, "end": 55828757}, {"filename": "/assets/Textures/achievements_atlas.imagelist", "start": 55828757, "end": 55832949}, {"filename": "/assets/Textures/achievements_atlas.webp", "start": 55832949, "end": 55903743}, {"filename": "/assets/Textures/allie-HD.imagelist", "start": 55903743, "end": 55938410}, {"filename": "/assets/Textures/allie-HD.webp", "start": 55938410, "end": 56588378}, {"filename": "/assets/Textures/allie.imagelist", "start": 56588378, "end": 56622496}, {"filename": "/assets/Textures/allie.webp", "start": 56622496, "end": 56866452}, {"filename": "/assets/Textures/allie_badge_challenge_locked-HD.webp", "start": 56866452, "end": 56892682}, {"filename": "/assets/Textures/allie_badge_challenge_locked.webp", "start": 56892682, "end": 56902868}, {"filename": "/assets/Textures/allie_badge_challenge_open-HD.webp", "start": 56902868, "end": 56924960}, {"filename": "/assets/Textures/allie_badge_challenge_open.webp", "start": 56924960, "end": 56934202}, {"filename": "/assets/Textures/allie_bricks_blue-HD.webp", "start": 56934202, "end": 56942194}, {"filename": "/assets/Textures/allie_bricks_blue.webp", "start": 56942194, "end": 56945670}, {"filename": "/assets/Textures/allie_collection-HD.imagelist", "start": 56945670, "end": 56946231}, {"filename": "/assets/Textures/allie_collection-HD.webp", "start": 56946231, "end": 56956145}, {"filename": "/assets/Textures/allie_collection.imagelist", "start": 56956145, "end": 56956674}, {"filename": "/assets/Textures/allie_collection.webp", "start": 56956674, "end": 56961194}, {"filename": "/assets/Textures/allie_level-HD.imagelist", "start": 56961194, "end": 56966680}, {"filename": "/assets/Textures/allie_level-HD.webp", "start": 56966680, "end": 57187458}, {"filename": "/assets/Textures/allie_level.imagelist", "start": 57187458, "end": 57192812}, {"filename": "/assets/Textures/allie_level.webp", "start": 57192812, "end": 57275150}, {"filename": "/assets/Textures/allie_level_props-HD.imagelist", "start": 57275150, "end": 57276127}, {"filename": "/assets/Textures/allie_level_props-HD.webp", "start": 57276127, "end": 57287825}, {"filename": "/assets/Textures/allie_level_props.imagelist", "start": 57287825, "end": 57288760}, {"filename": "/assets/Textures/allie_level_props.webp", "start": 57288760, "end": 57293670}, {"filename": "/assets/Textures/allie_music_sheet-HD.webp", "start": 57293670, "end": 57325432}, {"filename": "/assets/Textures/allie_music_sheet.webp", "start": 57325432, "end": 57338356}, {"filename": "/assets/Textures/allie_pipe_rail-HD.webp", "start": 57338356, "end": 57365950}, {"filename": "/assets/Textures/allie_pipe_rail.webp", "start": 57365950, "end": 57377046}, {"filename": "/assets/Textures/allie_props-HD.imagelist", "start": 57377046, "end": 57383542}, {"filename": "/assets/Textures/allie_props-HD.webp", "start": 57383542, "end": 57695400}, {"filename": "/assets/Textures/allie_props.imagelist", "start": 57695400, "end": 57701696}, {"filename": "/assets/Textures/allie_props.webp", "start": 57701696, "end": 57825860}, {"filename": "/assets/Textures/allie_record_01-HD.webp", "start": 57825860, "end": 57884726}, {"filename": "/assets/Textures/allie_record_01.webp", "start": 57884726, "end": 57909314}, {"filename": "/assets/Textures/allie_record_half-HD.webp", "start": 57909314, "end": 57948964}, {"filename": "/assets/Textures/allie_record_half.webp", "start": 57948964, "end": 57966186}, {"filename": "/assets/Textures/allie_results_frame-HD.webp", "start": 57966186, "end": 57980590}, {"filename": "/assets/Textures/allie_results_frame.webp", "start": 57980590, "end": 57986822}, {"filename": "/assets/Textures/allie_results_frame_challenge-HD.webp", "start": 57986822, "end": 57999332}, {"filename": "/assets/Textures/allie_results_frame_challenge.webp", "start": 57999332, "end": 58004654}, {"filename": "/assets/Textures/allie_steam_tile-HD.webp", "start": 58004654, "end": 58008576}, {"filename": "/assets/Textures/allie_steam_tile.webp", "start": 58008576, "end": 58010198}, {"filename": "/assets/Textures/allie_steamcloud01-HD.webp", "start": 58010198, "end": 58017848}, {"filename": "/assets/Textures/allie_steamcloud01.webp", "start": 58017848, "end": 58021712}, {"filename": "/assets/Textures/allie_wood_floor-HD.webp", "start": 58021712, "end": 58029562}, {"filename": "/assets/Textures/allie_wood_floor.webp", "start": 58029562, "end": 58032564}, {"filename": "/assets/Textures/alliemusic-HD.imagelist", "start": 58032564, "end": 58034886}, {"filename": "/assets/Textures/alliemusic-HD.webp", "start": 58034886, "end": 58108478}, {"filename": "/assets/Textures/alliemusic.imagelist", "start": 58108478, "end": 58110673}, {"filename": "/assets/Textures/alliemusic.webp", "start": 58110673, "end": 58138641}, {"filename": "/assets/Textures/bg_tile-HD.webp", "start": 58138641, "end": 58157363}, {"filename": "/assets/Textures/bg_tile.webp", "start": 58157363, "end": 58163437}, {"filename": "/assets/Textures/bg_tile_bright-HD.webp", "start": 58163437, "end": 58203179}, {"filename": "/assets/Textures/bg_tile_bright.webp", "start": 58203179, "end": 58218647}, {"filename": "/assets/Textures/calendar_level_icons-HD.imagelist", "start": 58218647, "end": 58220017}, {"filename": "/assets/Textures/calendar_level_icons-HD.webp", "start": 58220017, "end": 58244263}, {"filename": "/assets/Textures/calendar_level_icons.imagelist", "start": 58244263, "end": 58245629}, {"filename": "/assets/Textures/calendar_level_icons.webp", "start": 58245629, "end": 58254299}, {"filename": "/assets/Textures/clear.webp", "start": 58254299, "end": 58254401}, {"filename": "/assets/Textures/coal_haze.png", "start": 58254401, "end": 58255258}, {"filename": "/assets/Textures/coal_haze.webp", "start": 58255258, "end": 58255762}, {"filename": "/assets/Textures/collectible_musicsheet_bottom-HD.webp", "start": 58255762, "end": 58286838}, {"filename": "/assets/Textures/collectible_musicsheet_bottom.webp", "start": 58286838, "end": 58300306}, {"filename": "/assets/Textures/collectible_screen-HD.imagelist", "start": 58300306, "end": 58300828}, {"filename": "/assets/Textures/collectible_screen-HD.webp", "start": 58300828, "end": 58370648}, {"filename": "/assets/Textures/collectible_screen.imagelist", "start": 58370648, "end": 58371169}, {"filename": "/assets/Textures/collectible_screen.webp", "start": 58371169, "end": 58396763}, {"filename": "/assets/Textures/collectible_shelf_bottom_lite-HD.png", "start": 58396763, "end": 58452615}, {"filename": "/assets/Textures/collectible_shelf_bottom_lite-HD.webp", "start": 58452615, "end": 58463411}, {"filename": "/assets/Textures/collectible_shelf_bottom_lite.png", "start": 58463411, "end": 58486294}, {"filename": "/assets/Textures/collectible_shelf_bottom_lite.webp", "start": 58486294, "end": 58490990}, {"filename": "/assets/Textures/collectible_shelf_top_3_lite-HD.png", "start": 58490990, "end": 58602771}, {"filename": "/assets/Textures/collectible_shelf_top_3_lite-HD.webp", "start": 58602771, "end": 58623601}, {"filename": "/assets/Textures/collectible_shelf_top_3_lite.png", "start": 58623601, "end": 58735382}, {"filename": "/assets/Textures/collectible_shelf_top_3_lite.webp", "start": 58735382, "end": 58756212}, {"filename": "/assets/Textures/collectible_shelf_top_lite-HD.png", "start": 58756212, "end": 58887963}, {"filename": "/assets/Textures/collectible_shelf_top_lite-HD.webp", "start": 58887963, "end": 58904425}, {"filename": "/assets/Textures/collectible_shelf_top_lite.png", "start": 58904425, "end": 58955970}, {"filename": "/assets/Textures/collectible_shelf_top_lite.webp", "start": 58955970, "end": 58962298}, {"filename": "/assets/Textures/collectible_wall-HD.imagelist", "start": 58962298, "end": 58963144}, {"filename": "/assets/Textures/collectible_wall-HD.webp", "start": 58963144, "end": 58992652}, {"filename": "/assets/Textures/collectible_wall.imagelist", "start": 58992652, "end": 58993482}, {"filename": "/assets/Textures/collectible_wall.webp", "start": 58993482, "end": 59005294}, {"filename": "/assets/Textures/collectible_wall_runner-HD.webp", "start": 59005294, "end": 59011236}, {"filename": "/assets/Textures/collectible_wall_runner.webp", "start": 59011236, "end": 59013418}, {"filename": "/assets/Textures/collectible_wallpaper-HD.webp", "start": 59013418, "end": 59022232}, {"filename": "/assets/Textures/collectible_wallpaper.webp", "start": 59022232, "end": 59025566}, {"filename": "/assets/Textures/collectibles-HD.imagelist", "start": 59025566, "end": 59031656}, {"filename": "/assets/Textures/collectibles-HD.webp", "start": 59031656, "end": 59249320}, {"filename": "/assets/Textures/collectibles.imagelist", "start": 59249320, "end": 59255113}, {"filename": "/assets/Textures/collectibles.webp", "start": 59255113, "end": 59338961}, {"filename": "/assets/Textures/corner_shade.png", "start": 59338961, "end": 59339986}, {"filename": "/assets/Textures/corner_shade.webp", "start": 59339986, "end": 59340272}, {"filename": "/assets/Textures/cranky-HD.imagelist", "start": 59340272, "end": 59342503}, {"filename": "/assets/Textures/cranky-HD.png", "start": 59342503, "end": 59441727}, {"filename": "/assets/Textures/cranky-HD.webp", "start": 59441727, "end": 59505989}, {"filename": "/assets/Textures/cranky.imagelist", "start": 59505989, "end": 59508165}, {"filename": "/assets/Textures/cranky.png", "start": 59508165, "end": 59551181}, {"filename": "/assets/Textures/cranky.webp", "start": 59551181, "end": 59578249}, {"filename": "/assets/Textures/crankyNew-HD.imagelist", "start": 59578249, "end": 59595949}, {"filename": "/assets/Textures/crankyNew-HD.webp", "start": 59595949, "end": 60446215}, {"filename": "/assets/Textures/crankyNew.imagelist", "start": 60446215, "end": 60463157}, {"filename": "/assets/Textures/crankyNew.webp", "start": 60463157, "end": 60768501}, {"filename": "/assets/Textures/crankyNew_props-HD.imagelist", "start": 60768501, "end": 60771855}, {"filename": "/assets/Textures/crankyNew_props-HD.webp", "start": 60771855, "end": 60840581}, {"filename": "/assets/Textures/crankyNew_props.imagelist", "start": 60840581, "end": 60843810}, {"filename": "/assets/Textures/crankyNew_props.webp", "start": 60843810, "end": 60869370}, {"filename": "/assets/Textures/cranky_badge_challenge_locked-HD.webp", "start": 60869370, "end": 60876860}, {"filename": "/assets/Textures/cranky_badge_challenge_locked.webp", "start": 60876860, "end": 60879876}, {"filename": "/assets/Textures/cranky_badge_challenge_open-HD.webp", "start": 60879876, "end": 60888310}, {"filename": "/assets/Textures/cranky_badge_challenge_open.webp", "start": 60888310, "end": 60891832}, {"filename": "/assets/Textures/cranky_bricks_deep_purple-HD.webp", "start": 60891832, "end": 60901712}, {"filename": "/assets/Textures/cranky_bricks_deep_purple.webp", "start": 60901712, "end": 60905966}, {"filename": "/assets/Textures/cranky_bricks_green-HD.webp", "start": 60905966, "end": 60912216}, {"filename": "/assets/Textures/cranky_bricks_green.webp", "start": 60912216, "end": 60915182}, {"filename": "/assets/Textures/cranky_bricks_purple-HD.webp", "start": 60915182, "end": 60922516}, {"filename": "/assets/Textures/cranky_bricks_purple.webp", "start": 60922516, "end": 60925866}, {"filename": "/assets/Textures/cranky_challenge_poster_0-HD.webp", "start": 60925866, "end": 60930058}, {"filename": "/assets/Textures/cranky_challenge_poster_0.webp", "start": 60930058, "end": 60932228}, {"filename": "/assets/Textures/cranky_challenge_poster_1-HD.webp", "start": 60932228, "end": 60936060}, {"filename": "/assets/Textures/cranky_challenge_poster_1.webp", "start": 60936060, "end": 60937924}, {"filename": "/assets/Textures/cranky_level-HD.imagelist", "start": 60937924, "end": 60947184}, {"filename": "/assets/Textures/cranky_level-HD.webp", "start": 60947184, "end": 61168456}, {"filename": "/assets/Textures/cranky_level.imagelist", "start": 61168456, "end": 61177458}, {"filename": "/assets/Textures/cranky_level.webp", "start": 61177458, "end": 61281356}, {"filename": "/assets/Textures/cranky_lighting-HD.png", "start": 61281356, "end": 61289639}, {"filename": "/assets/Textures/cranky_lighting-HD.webp", "start": 61289639, "end": 61292605}, {"filename": "/assets/Textures/cranky_lighting.png", "start": 61292605, "end": 61296349}, {"filename": "/assets/Textures/cranky_lighting.webp", "start": 61296349, "end": 61297565}, {"filename": "/assets/Textures/cranky_lrs_corner_0-HD.webp", "start": 61297565, "end": 61298519}, {"filename": "/assets/Textures/cranky_lrs_corner_0.webp", "start": 61298519, "end": 61299027}, {"filename": "/assets/Textures/cranky_lrs_corner_1-HD.webp", "start": 61299027, "end": 61299959}, {"filename": "/assets/Textures/cranky_lrs_corner_1.webp", "start": 61299959, "end": 61300481}, {"filename": "/assets/Textures/cranky_lrs_left-HD.webp", "start": 61300481, "end": 61309269}, {"filename": "/assets/Textures/cranky_lrs_left.webp", "start": 61309269, "end": 61313469}, {"filename": "/assets/Textures/cranky_lrs_pipe_pixel-HD.webp", "start": 61313469, "end": 61313651}, {"filename": "/assets/Textures/cranky_lrs_pipe_pixel.webp", "start": 61313651, "end": 61313819}, {"filename": "/assets/Textures/cranky_lrs_pipe_pixel_vertical-HD.webp", "start": 61313819, "end": 61313999}, {"filename": "/assets/Textures/cranky_lrs_pipe_pixel_vertical.webp", "start": 61313999, "end": 61314161}, {"filename": "/assets/Textures/cranky_lrs_right-HD.webp", "start": 61314161, "end": 61323175}, {"filename": "/assets/Textures/cranky_lrs_right.webp", "start": 61323175, "end": 61327533}, {"filename": "/assets/Textures/cranky_spotlight.webp", "start": 61327533, "end": 61328101}, {"filename": "/assets/Textures/cranky_water_0-HD.webp", "start": 61328101, "end": 61332595}, {"filename": "/assets/Textures/cranky_water_0.webp", "start": 61332595, "end": 61335011}, {"filename": "/assets/Textures/cranky_water_1-HD.webp", "start": 61335011, "end": 61339321}, {"filename": "/assets/Textures/cranky_water_1.webp", "start": 61339321, "end": 61341741}, {"filename": "/assets/Textures/cranky_world_bottom_pipe-HD.webp", "start": 61341741, "end": 61349623}, {"filename": "/assets/Textures/cranky_world_bottom_pipe.webp", "start": 61349623, "end": 61353013}, {"filename": "/assets/Textures/cranky_world_top_pipe-HD.webp", "start": 61353013, "end": 61364845}, {"filename": "/assets/Textures/cranky_world_top_pipe.webp", "start": 61364845, "end": 61369837}, {"filename": "/assets/Textures/crankyfood-HD.imagelist", "start": 61369837, "end": 61372375}, {"filename": "/assets/Textures/crankyfood-HD.webp", "start": 61372375, "end": 61443187}, {"filename": "/assets/Textures/crankyfood.imagelist", "start": 61443187, "end": 61445589}, {"filename": "/assets/Textures/crankyfood.webp", "start": 61445589, "end": 61473863}, {"filename": "/assets/Textures/credits_creature_feep-HD.webp", "start": 61473863, "end": 61484063}, {"filename": "/assets/Textures/credits_creature_feep.webp", "start": 61484063, "end": 61488753}, {"filename": "/assets/Textures/credits_disney_mobile-HD.webp", "start": 61488753, "end": 61503071}, {"filename": "/assets/Textures/credits_disney_mobile.webp", "start": 61503071, "end": 61510065}, {"filename": "/assets/Textures/credits_lighting-HD.png", "start": 61510065, "end": 61517325}, {"filename": "/assets/Textures/credits_lighting-HD.webp", "start": 61517325, "end": 61520327}, {"filename": "/assets/Textures/credits_lighting.png", "start": 61520327, "end": 61522817}, {"filename": "/assets/Textures/credits_lighting.webp", "start": 61522817, "end": 61524161}, {"filename": "/assets/Textures/credits_lighting_TabHD.png", "start": 61524161, "end": 61541514}, {"filename": "/assets/Textures/credits_lighting_TabHD.webp", "start": 61541514, "end": 61548944}, {"filename": "/assets/Textures/credits_tile-HD.webp", "start": 61548944, "end": 61549348}, {"filename": "/assets/Textures/credits_tile.webp", "start": 61549348, "end": 61549552}, {"filename": "/assets/Textures/credits_twiitch-HD.webp", "start": 61549552, "end": 61552316}, {"filename": "/assets/Textures/credits_twiitch.webp", "start": 61552316, "end": 61553676}, {"filename": "/assets/Textures/curtain-HD.imagelist", "start": 61553676, "end": 61554702}, {"filename": "/assets/Textures/curtain-HD.webp", "start": 61554702, "end": 61603700}, {"filename": "/assets/Textures/curtain.imagelist", "start": 61603700, "end": 61604710}, {"filename": "/assets/Textures/curtain.webp", "start": 61604710, "end": 61627962}, {"filename": "/assets/Textures/db_logout.png", "start": 61627962, "end": 61631995}, {"filename": "/assets/Textures/db_logout.webp", "start": 61631995, "end": 61633225}, {"filename": "/assets/Textures/dialogue_box.webp", "start": 61633225, "end": 61636967}, {"filename": "/assets/Textures/dialogue_vinette.png", "start": 61636967, "end": 61639278}, {"filename": "/assets/Textures/dialogue_vinette.webp", "start": 61639278, "end": 61640668}, {"filename": "/assets/Textures/dialogue_vinette_dark.png", "start": 61640668, "end": 61642923}, {"filename": "/assets/Textures/dialogue_vinette_dark.webp", "start": 61642923, "end": 61644395}, {"filename": "/assets/Textures/dirt-HD.webp", "start": 61644395, "end": 61661967}, {"filename": "/assets/Textures/dirt.webp", "start": 61661967, "end": 61668355}, {"filename": "/assets/Textures/disney_mobile-HD.webp", "start": 61668355, "end": 61691339}, {"filename": "/assets/Textures/disney_mobile.webp", "start": 61691339, "end": 61702129}, {"filename": "/assets/Textures/duck_counter-HD.webp", "start": 61702129, "end": 61704821}, {"filename": "/assets/Textures/duck_counter.webp", "start": 61704821, "end": 61705993}, {"filename": "/assets/Textures/duck_counter_world-HD.webp", "start": 61705993, "end": 61708609}, {"filename": "/assets/Textures/duck_counter_world.webp", "start": 61708609, "end": 61709809}, {"filename": "/assets/Textures/duckies-HD.imagelist", "start": 61709809, "end": 61716962}, {"filename": "/assets/Textures/duckies-HD.webp", "start": 61716962, "end": 61818316}, {"filename": "/assets/Textures/duckies.imagelist", "start": 61818316, "end": 61825399}, {"filename": "/assets/Textures/duckies.webp", "start": 61825399, "end": 61865735}, {"filename": "/assets/Textures/ducky_dirty_water_tile-HD.webp", "start": 61865735, "end": 61866561}, {"filename": "/assets/Textures/ducky_dirty_water_tile.webp", "start": 61866561, "end": 61867011}, {"filename": "/assets/Textures/ducky_hud_skull-HD.webp", "start": 61867011, "end": 61868853}, {"filename": "/assets/Textures/ducky_hud_skull.webp", "start": 61868853, "end": 61869785}, {"filename": "/assets/Textures/ducky_steam_tile-HD.webp", "start": 61869785, "end": 61870495}, {"filename": "/assets/Textures/ducky_steam_tile.webp", "start": 61870495, "end": 61870887}, {"filename": "/assets/Textures/ducky_water_tile-HD.webp", "start": 61870887, "end": 61871709}, {"filename": "/assets/Textures/ducky_water_tile.webp", "start": 61871709, "end": 61872137}, {"filename": "/assets/Textures/editor_add.png", "start": 61872137, "end": 61873504}, {"filename": "/assets/Textures/editor_add.webp", "start": 61873504, "end": 61874046}, {"filename": "/assets/Textures/editor_addpoint.png", "start": 61874046, "end": 61874915}, {"filename": "/assets/Textures/editor_addpoint.webp", "start": 61874915, "end": 61875671}, {"filename": "/assets/Textures/editor_addshape.png", "start": 61875671, "end": 61876494}, {"filename": "/assets/Textures/editor_addshape.webp", "start": 61876494, "end": 61877112}, {"filename": "/assets/Textures/editor_cave_particle_spawner.png", "start": 61877112, "end": 61877539}, {"filename": "/assets/Textures/editor_cave_particle_spawner.webp", "start": 61877539, "end": 61878941}, {"filename": "/assets/Textures/editor_cave_slant_high.png", "start": 61878941, "end": 61882655}, {"filename": "/assets/Textures/editor_cave_slant_high.webp", "start": 61882655, "end": 61883109}, {"filename": "/assets/Textures/editor_cave_slant_low.png", "start": 61883109, "end": 61886794}, {"filename": "/assets/Textures/editor_cave_slant_low.webp", "start": 61886794, "end": 61887190}, {"filename": "/assets/Textures/editor_cave_slant_mid.png", "start": 61887190, "end": 61890975}, {"filename": "/assets/Textures/editor_cave_slant_mid.webp", "start": 61890975, "end": 61891621}, {"filename": "/assets/Textures/editor_cave_square.png", "start": 61891621, "end": 61895242}, {"filename": "/assets/Textures/editor_cave_square.webp", "start": 61895242, "end": 61895450}, {"filename": "/assets/Textures/editor_delete.png", "start": 61895450, "end": 61896639}, {"filename": "/assets/Textures/editor_delete.webp", "start": 61896639, "end": 61897271}, {"filename": "/assets/Textures/editor_ducksboth.png", "start": 61897271, "end": 61898981}, {"filename": "/assets/Textures/editor_ducksboth.webp", "start": 61898981, "end": 61900933}, {"filename": "/assets/Textures/editor_ducksnormal.png", "start": 61900933, "end": 61902422}, {"filename": "/assets/Textures/editor_ducksnormal.webp", "start": 61902422, "end": 61903978}, {"filename": "/assets/Textures/editor_ducksplatinum.png", "start": 61903978, "end": 61905529}, {"filename": "/assets/Textures/editor_ducksplatinum.webp", "start": 61905529, "end": 61907377}, {"filename": "/assets/Textures/editor_ghost.png", "start": 61907377, "end": 61908692}, {"filename": "/assets/Textures/editor_ghost.webp", "start": 61908692, "end": 61909454}, {"filename": "/assets/Textures/editor_group.png", "start": 61909454, "end": 61910536}, {"filename": "/assets/Textures/editor_group.webp", "start": 61910536, "end": 61911878}, {"filename": "/assets/Textures/editor_hand_off.png", "start": 61911878, "end": 61913483}, {"filename": "/assets/Textures/editor_hand_off.webp", "start": 61913483, "end": 61914113}, {"filename": "/assets/Textures/editor_hand_on.png", "start": 61914113, "end": 61915828}, {"filename": "/assets/Textures/editor_hand_on.webp", "start": 61915828, "end": 61916578}, {"filename": "/assets/Textures/editor_layer_bottom.png", "start": 61916578, "end": 61917492}, {"filename": "/assets/Textures/editor_layer_bottom.webp", "start": 61917492, "end": 61918078}, {"filename": "/assets/Textures/editor_layer_top.png", "start": 61918078, "end": 61918980}, {"filename": "/assets/Textures/editor_layer_top.webp", "start": 61918980, "end": 61919584}, {"filename": "/assets/Textures/editor_line.png", "start": 61919584, "end": 61919676}, {"filename": "/assets/Textures/editor_line.webp", "start": 61919676, "end": 61919734}, {"filename": "/assets/Textures/editor_link.png", "start": 61919734, "end": 61920532}, {"filename": "/assets/Textures/editor_link.webp", "start": 61920532, "end": 61921308}, {"filename": "/assets/Textures/editor_nextshape.png", "start": 61921308, "end": 61922193}, {"filename": "/assets/Textures/editor_nextshape.webp", "start": 61922193, "end": 61922979}, {"filename": "/assets/Textures/editor_objectedit.png", "start": 61922979, "end": 61925426}, {"filename": "/assets/Textures/editor_objectedit.webp", "start": 61925426, "end": 61926168}, {"filename": "/assets/Textures/editor_paste.png", "start": 61926168, "end": 61928500}, {"filename": "/assets/Textures/editor_paste.webp", "start": 61928500, "end": 61929634}, {"filename": "/assets/Textures/editor_pause.png", "start": 61929634, "end": 61930332}, {"filename": "/assets/Textures/editor_pause.webp", "start": 61930332, "end": 61931406}, {"filename": "/assets/Textures/editor_play.png", "start": 61931406, "end": 61932239}, {"filename": "/assets/Textures/editor_play.webp", "start": 61932239, "end": 61933415}, {"filename": "/assets/Textures/editor_port.png", "start": 61933415, "end": 61934488}, {"filename": "/assets/Textures/editor_port.webp", "start": 61934488, "end": 61935638}, {"filename": "/assets/Textures/editor_ptypeboth.png", "start": 61935638, "end": 61937245}, {"filename": "/assets/Textures/editor_ptypeboth.webp", "start": 61937245, "end": 61938969}, {"filename": "/assets/Textures/editor_ptypenormal.png", "start": 61938969, "end": 61940481}, {"filename": "/assets/Textures/editor_ptypenormal.webp", "start": 61940481, "end": 61941975}, {"filename": "/assets/Textures/editor_ptypenote.webp", "start": 61941975, "end": 61942663}, {"filename": "/assets/Textures/editor_ptypeplatinum.png", "start": 61942663, "end": 61944194}, {"filename": "/assets/Textures/editor_ptypeplatinum.webp", "start": 61944194, "end": 61945726}, {"filename": "/assets/Textures/editor_refresh.png", "start": 61945726, "end": 61947096}, {"filename": "/assets/Textures/editor_refresh.webp", "start": 61947096, "end": 61947730}, {"filename": "/assets/Textures/editor_removepoint.png", "start": 61947730, "end": 61948643}, {"filename": "/assets/Textures/editor_removepoint.webp", "start": 61948643, "end": 61949527}, {"filename": "/assets/Textures/editor_removeshape.png", "start": 61949527, "end": 61950392}, {"filename": "/assets/Textures/editor_removeshape.webp", "start": 61950392, "end": 61951136}, {"filename": "/assets/Textures/editor_rotationlock_off.png", "start": 61951136, "end": 61952073}, {"filename": "/assets/Textures/editor_rotationlock_off.webp", "start": 61952073, "end": 61952759}, {"filename": "/assets/Textures/editor_rotationlock_on.png", "start": 61952759, "end": 61953802}, {"filename": "/assets/Textures/editor_rotationlock_on.webp", "start": 61953802, "end": 61954790}, {"filename": "/assets/Textures/editor_save.png", "start": 61954790, "end": 61955986}, {"filename": "/assets/Textures/editor_save.webp", "start": 61955986, "end": 61956560}, {"filename": "/assets/Textures/editor_selectall.png", "start": 61956560, "end": 61957498}, {"filename": "/assets/Textures/editor_selectall.webp", "start": 61957498, "end": 61958856}, {"filename": "/assets/Textures/editor_snap_off.png", "start": 61958856, "end": 61959723}, {"filename": "/assets/Textures/editor_snap_off.webp", "start": 61959723, "end": 61960499}, {"filename": "/assets/Textures/editor_snap_on.png", "start": 61960499, "end": 61961548}, {"filename": "/assets/Textures/editor_snap_on.webp", "start": 61961548, "end": 61962994}, {"filename": "/assets/Textures/editor_target.png", "start": 61962994, "end": 61963394}, {"filename": "/assets/Textures/editor_target.webp", "start": 61963394, "end": 61965058}, {"filename": "/assets/Textures/editor_track.png", "start": 61965058, "end": 61966685}, {"filename": "/assets/Textures/editor_track.webp", "start": 61966685, "end": 61967577}, {"filename": "/assets/Textures/f_logo-HD.webp", "start": 61967577, "end": 61968233}, {"filename": "/assets/Textures/f_logo.webp", "start": 61968233, "end": 61968651}, {"filename": "/assets/Textures/finger_texture.webp", "start": 61968651, "end": 61969073}, {"filename": "/assets/Textures/food_pyramid-HD.imagelist", "start": 61969073, "end": 61973959}, {"filename": "/assets/Textures/food_pyramid-HD.webp", "start": 61973959, "end": 62226979}, {"filename": "/assets/Textures/food_pyramid.imagelist", "start": 62226979, "end": 62231685}, {"filename": "/assets/Textures/food_pyramid.webp", "start": 62231685, "end": 62317143}, {"filename": "/assets/Textures/foodcollect_cranky-HD.webp", "start": 62317143, "end": 62322771}, {"filename": "/assets/Textures/foodcollect_cranky.webp", "start": 62322771, "end": 62324813}, {"filename": "/assets/Textures/frankenweenie_collectables_atlas-HD.imagelist", "start": 62324813, "end": 62325266}, {"filename": "/assets/Textures/frankenweenie_collectables_atlas-HD.png", "start": 62325266, "end": 62347462}, {"filename": "/assets/Textures/frankenweenie_collectables_atlas-HD.webp", "start": 62347462, "end": 62355402}, {"filename": "/assets/Textures/frankenweenie_collectables_atlas.imagelist", "start": 62355402, "end": 62355841}, {"filename": "/assets/Textures/frankenweenie_collectables_atlas.png", "start": 62355841, "end": 62364129}, {"filename": "/assets/Textures/frankenweenie_collectables_atlas.webp", "start": 62364129, "end": 62367601}, {"filename": "/assets/Textures/frankenweenie_in_game_atlas-HD.imagelist", "start": 62367601, "end": 62369730}, {"filename": "/assets/Textures/frankenweenie_in_game_atlas-HD.png", "start": 62369730, "end": 62527347}, {"filename": "/assets/Textures/frankenweenie_in_game_atlas-HD.webp", "start": 62527347, "end": 62572821}, {"filename": "/assets/Textures/frankenweenie_in_game_atlas.imagelist", "start": 62572821, "end": 62574942}, {"filename": "/assets/Textures/frankenweenie_in_game_atlas.png", "start": 62574942, "end": 62635855}, {"filename": "/assets/Textures/frankenweenie_in_game_atlas.webp", "start": 62635855, "end": 62654287}, {"filename": "/assets/Textures/frankenweenie_out_of_game_atlas-HD.imagelist", "start": 62654287, "end": 62657323}, {"filename": "/assets/Textures/frankenweenie_out_of_game_atlas-HD.png", "start": 62657323, "end": 62913666}, {"filename": "/assets/Textures/frankenweenie_out_of_game_atlas-HD.webp", "start": 62913666, "end": 62978444}, {"filename": "/assets/Textures/frankenweenie_out_of_game_atlas.imagelist", "start": 62978444, "end": 62981421}, {"filename": "/assets/Textures/frankenweenie_out_of_game_atlas.png", "start": 62981421, "end": 63075862}, {"filename": "/assets/Textures/frankenweenie_out_of_game_atlas.webp", "start": 63075862, "end": 63102618}, {"filename": "/assets/Textures/free_sketch_waterslide-HD.png", "start": 63102618, "end": 63109439}, {"filename": "/assets/Textures/free_sketch_waterslide-HD.webp", "start": 63109439, "end": 63113893}, {"filename": "/assets/Textures/free_sketch_waterslide.webp", "start": 63113893, "end": 63115515}, {"filename": "/assets/Textures/fullscreen_alert_display-HD.png", "start": 63115515, "end": 63127143}, {"filename": "/assets/Textures/fullscreen_alert_display-HD.webp", "start": 63127143, "end": 63130703}, {"filename": "/assets/Textures/fullscreen_alert_display.png", "start": 63130703, "end": 63135879}, {"filename": "/assets/Textures/fullscreen_alert_display.webp", "start": 63135879, "end": 63137613}, {"filename": "/assets/Textures/hd_notification_bg-HD.webp", "start": 63137613, "end": 63138711}, {"filename": "/assets/Textures/hd_notification_bg.webp", "start": 63138711, "end": 63139297}, {"filename": "/assets/Textures/hd_notification_close-HD.webp", "start": 63139297, "end": 63141281}, {"filename": "/assets/Textures/hd_notification_close.webp", "start": 63141281, "end": 63142345}, {"filename": "/assets/Textures/hexagon_tiles-HD.webp", "start": 63142345, "end": 63142919}, {"filename": "/assets/Textures/hexagon_tiles.webp", "start": 63142919, "end": 63143169}, {"filename": "/assets/Textures/hub_jpg_atlas-HD.imagelist", "start": 63143169, "end": 63143969}, {"filename": "/assets/Textures/hub_jpg_atlas-HD.webp", "start": 63143969, "end": 63245559}, {"filename": "/assets/Textures/hub_jpg_atlas.imagelist", "start": 63245559, "end": 63246355}, {"filename": "/assets/Textures/hub_jpg_atlas.webp", "start": 63246355, "end": 63286397}, {"filename": "/assets/Textures/iap_allie_button-HD.webp", "start": 63286397, "end": 63290245}, {"filename": "/assets/Textures/iap_allie_button.webp", "start": 63290245, "end": 63292115}, {"filename": "/assets/Textures/iap_allie_button_depressed-HD.webp", "start": 63292115, "end": 63295593}, {"filename": "/assets/Textures/iap_allie_button_depressed.webp", "start": 63295593, "end": 63297353}, {"filename": "/assets/Textures/iap_allie_frame-HD.webp", "start": 63297353, "end": 63300037}, {"filename": "/assets/Textures/iap_allie_frame.webp", "start": 63300037, "end": 63301057}, {"filename": "/assets/Textures/iap_allie_portal-HD.webp", "start": 63301057, "end": 63326285}, {"filename": "/assets/Textures/iap_allie_portal.webp", "start": 63326285, "end": 63335705}, {"filename": "/assets/Textures/iap_notification-HD.imagelist", "start": 63335705, "end": 63336671}, {"filename": "/assets/Textures/iap_notification-HD.png", "start": 63336671, "end": 63525572}, {"filename": "/assets/Textures/iap_notification-HD.webp", "start": 63525572, "end": 63561408}, {"filename": "/assets/Textures/iap_notification.imagelist", "start": 63561408, "end": 63562340}, {"filename": "/assets/Textures/iap_notification.png", "start": 63562340, "end": 63634502}, {"filename": "/assets/Textures/iap_notification.webp", "start": 63634502, "end": 63648956}, {"filename": "/assets/Textures/icicle-HD.imagelist", "start": 63648956, "end": 63650343}, {"filename": "/assets/Textures/icicle-HD.webp", "start": 63650343, "end": 63676637}, {"filename": "/assets/Textures/icicle.imagelist", "start": 63676637, "end": 63678003}, {"filename": "/assets/Textures/icicle.webp", "start": 63678003, "end": 63689553}, {"filename": "/assets/Textures/intro_pack_01_a-HD.webp", "start": 63689553, "end": 63764851}, {"filename": "/assets/Textures/intro_pack_01_a.webp", "start": 63764851, "end": 63797231}, {"filename": "/assets/Textures/intro_pack_01_b-HD.webp", "start": 63797231, "end": 63828215}, {"filename": "/assets/Textures/intro_pack_01_b.webp", "start": 63828215, "end": 63841519}, {"filename": "/assets/Textures/intro_pack_01_c-HD.webp", "start": 63841519, "end": 63972913}, {"filename": "/assets/Textures/intro_pack_01_c.webp", "start": 63972913, "end": 64028163}, {"filename": "/assets/Textures/intro_pack_01_d-HD.webp", "start": 64028163, "end": 64150687}, {"filename": "/assets/Textures/intro_pack_01_d.webp", "start": 64150687, "end": 64207881}, {"filename": "/assets/Textures/intro_pack_02-HD.webp", "start": 64207881, "end": 64355313}, {"filename": "/assets/Textures/intro_pack_02.webp", "start": 64355313, "end": 64409669}, {"filename": "/assets/Textures/intro_pack_03-HD.webp", "start": 64409669, "end": 64636755}, {"filename": "/assets/Textures/intro_pack_03.webp", "start": 64636755, "end": 64718841}, {"filename": "/assets/Textures/intro_pack_04-HD.webp", "start": 64718841, "end": 64897231}, {"filename": "/assets/Textures/intro_pack_04.webp", "start": 64897231, "end": 64966963}, {"filename": "/assets/Textures/intro_pack_04_end-HD.webp", "start": 64966963, "end": 65136437}, {"filename": "/assets/Textures/intro_pack_04_end.webp", "start": 65136437, "end": 65203989}, {"filename": "/assets/Textures/intro_pack_05-HD.webp", "start": 65203989, "end": 65430601}, {"filename": "/assets/Textures/intro_pack_05.webp", "start": 65430601, "end": 65509011}, {"filename": "/assets/Textures/intro_pack_06-HD.webp", "start": 65509011, "end": 65740483}, {"filename": "/assets/Textures/intro_pack_06.webp", "start": 65740483, "end": 65828531}, {"filename": "/assets/Textures/intro_pack_07-HD.webp", "start": 65828531, "end": 66052015}, {"filename": "/assets/Textures/intro_pack_07.webp", "start": 66052015, "end": 66137911}, {"filename": "/assets/Textures/intro_pack_08-HD.webp", "start": 66137911, "end": 66396891}, {"filename": "/assets/Textures/intro_pack_08.webp", "start": 66396891, "end": 66485455}, {"filename": "/assets/Textures/intro_pack_09-HD.webp", "start": 66485455, "end": 66739533}, {"filename": "/assets/Textures/intro_pack_09.webp", "start": 66739533, "end": 66843825}, {"filename": "/assets/Textures/intro_pack_10-HD.webp", "start": 66843825, "end": 67081209}, {"filename": "/assets/Textures/intro_pack_10.webp", "start": 67081209, "end": 67172007}, {"filename": "/assets/Textures/intro_pack_101_a-HD.webp", "start": 67172007, "end": 67289757}, {"filename": "/assets/Textures/intro_pack_101_a.webp", "start": 67289757, "end": 67337279}, {"filename": "/assets/Textures/intro_pack_101_b-HD.webp", "start": 67337279, "end": 67578143}, {"filename": "/assets/Textures/intro_pack_101_b.webp", "start": 67578143, "end": 67675989}, {"filename": "/assets/Textures/intro_pack_102-HD.webp", "start": 67675989, "end": 67908365}, {"filename": "/assets/Textures/intro_pack_102.webp", "start": 67908365, "end": 67995503}, {"filename": "/assets/Textures/intro_pack_103-HD.webp", "start": 67995503, "end": 68216439}, {"filename": "/assets/Textures/intro_pack_103.webp", "start": 68216439, "end": 68299283}, {"filename": "/assets/Textures/intro_pack_104-HD.webp", "start": 68299283, "end": 68635459}, {"filename": "/assets/Textures/intro_pack_104.webp", "start": 68635459, "end": 68758259}, {"filename": "/assets/Textures/intro_pack_104_end-HD.webp", "start": 68758259, "end": 68845963}, {"filename": "/assets/Textures/intro_pack_104_end.webp", "start": 68845963, "end": 68882221}, {"filename": "/assets/Textures/intro_pack_201-HD.webp", "start": 68882221, "end": 69120667}, {"filename": "/assets/Textures/intro_pack_201.webp", "start": 69120667, "end": 69212841}, {"filename": "/assets/Textures/intro_pack_2a-HD.webp", "start": 69212841, "end": 69416805}, {"filename": "/assets/Textures/intro_pack_2a.webp", "start": 69416805, "end": 69495357}, {"filename": "/assets/Textures/intro_pack_2b-HD.webp", "start": 69495357, "end": 69529095}, {"filename": "/assets/Textures/intro_pack_2b.webp", "start": 69529095, "end": 69543519}, {"filename": "/assets/Textures/intro_pack_2c-HD.webp", "start": 69543519, "end": 69614887}, {"filename": "/assets/Textures/intro_pack_2c.webp", "start": 69614887, "end": 69642201}, {"filename": "/assets/Textures/intro_pack_301-HD.webp", "start": 69642201, "end": 69940413}, {"filename": "/assets/Textures/intro_pack_301.webp", "start": 69940413, "end": 70052715}, {"filename": "/assets/Textures/intro_pack_302-HD.webp", "start": 70052715, "end": 70347031}, {"filename": "/assets/Textures/intro_pack_302.webp", "start": 70347031, "end": 70458107}, {"filename": "/assets/Textures/intro_pack_303-HD.webp", "start": 70458107, "end": 70818057}, {"filename": "/assets/Textures/intro_pack_303.webp", "start": 70818057, "end": 70942201}, {"filename": "/assets/Textures/intro_pack_304-HD.webp", "start": 70942201, "end": 71171031}, {"filename": "/assets/Textures/intro_pack_304.webp", "start": 71171031, "end": 71249591}, {"filename": "/assets/Textures/intro_pack_304_end-HD.webp", "start": 71249591, "end": 71393911}, {"filename": "/assets/Textures/intro_pack_304_end.webp", "start": 71393911, "end": 71447889}, {"filename": "/assets/Textures/jellycar-HD.imagelist", "start": 71447889, "end": 71448186}, {"filename": "/assets/Textures/jellycar-HD.webp", "start": 71448186, "end": 71452358}, {"filename": "/assets/Textures/jellycar.imagelist", "start": 71452358, "end": 71452638}, {"filename": "/assets/Textures/jellycar.webp", "start": 71452638, "end": 71454564}, {"filename": "/assets/Textures/level_end_cap-HD.webp", "start": 71454564, "end": 71458338}, {"filename": "/assets/Textures/level_end_cap.webp", "start": 71458338, "end": 71459950}, {"filename": "/assets/Textures/level_endcap_gradient-HD.webp", "start": 71459950, "end": 71460110}, {"filename": "/assets/Textures/level_endcap_gradient.webp", "start": 71460110, "end": 71460238}, {"filename": "/assets/Textures/lock_gray_water-HD.webp", "start": 71460238, "end": 71461254}, {"filename": "/assets/Textures/lock_gray_water.webp", "start": 71461254, "end": 71461768}, {"filename": "/assets/Textures/locksmith_duck-HD.imagelist", "start": 71461768, "end": 71463679}, {"filename": "/assets/Textures/locksmith_duck-HD.webp", "start": 71463679, "end": 71513815}, {"filename": "/assets/Textures/locksmith_duck.imagelist", "start": 71513815, "end": 71515656}, {"filename": "/assets/Textures/locksmith_duck.webp", "start": 71515656, "end": 71536456}, {"filename": "/assets/Textures/lost_level_atlas-HD.imagelist", "start": 71536456, "end": 71538901}, {"filename": "/assets/Textures/lost_level_atlas-HD.webp", "start": 71538901, "end": 71656463}, {"filename": "/assets/Textures/lost_level_atlas.imagelist", "start": 71656463, "end": 71658852}, {"filename": "/assets/Textures/lost_level_atlas.webp", "start": 71658852, "end": 71708956}, {"filename": "/assets/Textures/main_menu-HD.jpg", "start": 71708956, "end": 71775540}, {"filename": "/assets/Textures/main_menu-HD.webp", "start": 71775540, "end": 71807502}, {"filename": "/assets/Textures/main_menu.jpg", "start": 71807502, "end": 71831105}, {"filename": "/assets/Textures/main_menu.webp", "start": 71831105, "end": 71844731}, {"filename": "/assets/Textures/mining_laser-HD.webp", "start": 71844731, "end": 71851167}, {"filename": "/assets/Textures/mining_laser.webp", "start": 71851167, "end": 71852603}, {"filename": "/assets/Textures/musiccollect_allie-HD.webp", "start": 71852603, "end": 71861021}, {"filename": "/assets/Textures/musiccollect_allie.webp", "start": 71861021, "end": 71864429}, {"filename": "/assets/Textures/mystery_atlas-HD.imagelist", "start": 71864429, "end": 71866254}, {"filename": "/assets/Textures/mystery_atlas-HD.webp", "start": 71866254, "end": 71999678}, {"filename": "/assets/Textures/mystery_atlas.imagelist", "start": 71999678, "end": 72001460}, {"filename": "/assets/Textures/mystery_atlas.webp", "start": 72001460, "end": 72058162}, {"filename": "/assets/Textures/mystery_duck-HD.imagelist", "start": 72058162, "end": 72066663}, {"filename": "/assets/Textures/mystery_duck-HD.webp", "start": 72066663, "end": 72481589}, {"filename": "/assets/Textures/mystery_duck.imagelist", "start": 72481589, "end": 72489839}, {"filename": "/assets/Textures/mystery_duck.webp", "start": 72489839, "end": 72665529}, {"filename": "/assets/Textures/mystery_duck_hub-HD.imagelist", "start": 72665529, "end": 72667576}, {"filename": "/assets/Textures/mystery_duck_hub-HD.webp", "start": 72667576, "end": 72789452}, {"filename": "/assets/Textures/mystery_duck_hub.imagelist", "start": 72789452, "end": 72791450}, {"filename": "/assets/Textures/mystery_duck_hub.webp", "start": 72791450, "end": 72844666}, {"filename": "/assets/Textures/mystery_duck_hub_props-HD.imagelist", "start": 72844666, "end": 72845953}, {"filename": "/assets/Textures/mystery_duck_hub_props-HD.webp", "start": 72845953, "end": 72895839}, {"filename": "/assets/Textures/mystery_duck_hub_props.imagelist", "start": 72895839, "end": 72897083}, {"filename": "/assets/Textures/mystery_duck_hub_props.webp", "start": 72897083, "end": 72919801}, {"filename": "/assets/Textures/mysteryduck_stage_md_stage_1-HD.webp", "start": 72919801, "end": 72927763}, {"filename": "/assets/Textures/mysteryduck_stage_md_stage_1.webp", "start": 72927763, "end": 72931039}, {"filename": "/assets/Textures/mysteryduck_stage_md_stage_2-HD.webp", "start": 72931039, "end": 72939675}, {"filename": "/assets/Textures/mysteryduck_stage_md_stage_2.webp", "start": 72939675, "end": 72943931}, {"filename": "/assets/Textures/new_particle_atlas-HD.imagelist", "start": 72943931, "end": 72953916}, {"filename": "/assets/Textures/new_particle_atlas-HD.webp", "start": 72953916, "end": 73007962}, {"filename": "/assets/Textures/new_particle_atlas.imagelist", "start": 73007962, "end": 73017747}, {"filename": "/assets/Textures/new_particle_atlas.webp", "start": 73017747, "end": 73042157}, {"filename": "/assets/Textures/objects-HD.imagelist", "start": 73042157, "end": 73052755}, {"filename": "/assets/Textures/objects-HD.webp", "start": 73052755, "end": 73180121}, {"filename": "/assets/Textures/objects.imagelist", "start": 73180121, "end": 73190634}, {"filename": "/assets/Textures/objects.webp", "start": 73190634, "end": 73244278}, {"filename": "/assets/Textures/part_water_drop.webp", "start": 73244278, "end": 73245284}, {"filename": "/assets/Textures/particle_wind_ribbon_4-HD.webp", "start": 73245284, "end": 73245472}, {"filename": "/assets/Textures/particle_wind_ribbon_4.webp", "start": 73245472, "end": 73245620}, {"filename": "/assets/Textures/pattern_magic_curtain-HD.webp", "start": 73245620, "end": 73249340}, {"filename": "/assets/Textures/pattern_magic_curtain.webp", "start": 73249340, "end": 73251070}, {"filename": "/assets/Textures/pattern_wind_zone-HD.webp", "start": 73251070, "end": 73252638}, {"filename": "/assets/Textures/pattern_wind_zone.webp", "start": 73252638, "end": 73253410}, {"filename": "/assets/Textures/pause_menu_background-HD.webp", "start": 73253410, "end": 73258290}, {"filename": "/assets/Textures/pause_menu_background.webp", "start": 73258290, "end": 73260012}, {"filename": "/assets/Textures/pause_menu_background_med-HD.webp", "start": 73260012, "end": 73264516}, {"filename": "/assets/Textures/pause_menu_background_med.webp", "start": 73264516, "end": 73266180}, {"filename": "/assets/Textures/pause_menu_background_sml-HD.webp", "start": 73266180, "end": 73270082}, {"filename": "/assets/Textures/pause_menu_background_sml.webp", "start": 73270082, "end": 73271564}, {"filename": "/assets/Textures/pause_menu_background_white-HD.webp", "start": 73271564, "end": 73272480}, {"filename": "/assets/Textures/pause_menu_background_white.webp", "start": 73272480, "end": 73273006}, {"filename": "/assets/Textures/pause_menu_background_white_med-HD.webp", "start": 73273006, "end": 73273688}, {"filename": "/assets/Textures/pause_menu_background_white_med.webp", "start": 73273688, "end": 73274144}, {"filename": "/assets/Textures/pause_menu_background_white_sml-HD.webp", "start": 73274144, "end": 73274788}, {"filename": "/assets/Textures/pause_menu_background_white_sml.webp", "start": 73274788, "end": 73275214}, {"filename": "/assets/Textures/progress_bar_bg-HD.webp", "start": 73275214, "end": 73276874}, {"filename": "/assets/Textures/progress_bar_bg.webp", "start": 73276874, "end": 73277662}, {"filename": "/assets/Textures/progress_bar_fg-HD.webp", "start": 73277662, "end": 73278920}, {"filename": "/assets/Textures/progress_bar_fg.webp", "start": 73278920, "end": 73279654}, {"filename": "/assets/Textures/rock-HD.webp", "start": 73279654, "end": 73288742}, {"filename": "/assets/Textures/rock.webp", "start": 73288742, "end": 73292330}, {"filename": "/assets/Textures/rock_hilight-HD.webp", "start": 73292330, "end": 73301270}, {"filename": "/assets/Textures/rock_hilight.webp", "start": 73301270, "end": 73305652}, {"filename": "/assets/Textures/rock_shadow-HD.webp", "start": 73305652, "end": 73309682}, {"filename": "/assets/Textures/rock_shadow.webp", "start": 73309682, "end": 73311176}, {"filename": "/assets/Textures/room-HD.webp", "start": 73311176, "end": 73318740}, {"filename": "/assets/Textures/room.webp", "start": 73318740, "end": 73322094}, {"filename": "/assets/Textures/room_overlay-HD.webp", "start": 73322094, "end": 73332912}, {"filename": "/assets/Textures/room_overlay.webp", "start": 73332912, "end": 73337666}, {"filename": "/assets/Textures/scroll_set_bar-HD.webp", "start": 73337666, "end": 73338732}, {"filename": "/assets/Textures/scroll_set_bar.webp", "start": 73338732, "end": 73339268}, {"filename": "/assets/Textures/scroll_set_mini_bar-HD.webp", "start": 73339268, "end": 73341806}, {"filename": "/assets/Textures/scroll_set_mini_bar.webp", "start": 73341806, "end": 73342742}, {"filename": "/assets/Textures/scroll_set_scrubber-HD.webp", "start": 73342742, "end": 73343376}, {"filename": "/assets/Textures/scroll_set_scrubber.webp", "start": 73343376, "end": 73343714}, {"filename": "/assets/Textures/scroll_set_selected-HD.webp", "start": 73343714, "end": 73343982}, {"filename": "/assets/Textures/scroll_set_selected.webp", "start": 73343982, "end": 73344184}, {"filename": "/assets/Textures/scroll_set_stroke-HD.webp", "start": 73344184, "end": 73344222}, {"filename": "/assets/Textures/scroll_set_stroke.webp", "start": 73344222, "end": 73344260}, {"filename": "/assets/Textures/scroll_set_unselected-HD.webp", "start": 73344260, "end": 73344442}, {"filename": "/assets/Textures/scroll_set_unselected.webp", "start": 73344442, "end": 73344554}, {"filename": "/assets/Textures/settings-HD.imagelist", "start": 73344554, "end": 73345226}, {"filename": "/assets/Textures/settings-HD.webp", "start": 73345226, "end": 73354476}, {"filename": "/assets/Textures/settings.imagelist", "start": 73354476, "end": 73355123}, {"filename": "/assets/Textures/settings.webp", "start": 73355123, "end": 73359425}, {"filename": "/assets/Textures/shower_curtain_01-HD.webp", "start": 73359425, "end": 73362115}, {"filename": "/assets/Textures/shower_curtain_01.webp", "start": 73362115, "end": 73363481}, {"filename": "/assets/Textures/shower_curtain_01_WINTER_2011-HD.webp", "start": 73363481, "end": 73368619}, {"filename": "/assets/Textures/shower_curtain_01_WINTER_2011.webp", "start": 73368619, "end": 73370953}, {"filename": "/assets/Textures/shower_curtain_02-HD.webp", "start": 73370953, "end": 73373893}, {"filename": "/assets/Textures/shower_curtain_02.webp", "start": 73373893, "end": 73375309}, {"filename": "/assets/Textures/shower_curtain_02_WINTER_2011-HD.webp", "start": 73375309, "end": 73384013}, {"filename": "/assets/Textures/shower_curtain_02_WINTER_2011.webp", "start": 73384013, "end": 73387585}, {"filename": "/assets/Textures/shower_curtain_03-HD.webp", "start": 73387585, "end": 73390663}, {"filename": "/assets/Textures/shower_curtain_03.webp", "start": 73390663, "end": 73392121}, {"filename": "/assets/Textures/shower_curtain_03_WINTER_2011-HD.webp", "start": 73392121, "end": 73395133}, {"filename": "/assets/Textures/shower_curtain_03_WINTER_2011.webp", "start": 73395133, "end": 73396407}, {"filename": "/assets/Textures/shower_curtain_04-HD.webp", "start": 73396407, "end": 73399293}, {"filename": "/assets/Textures/shower_curtain_04.webp", "start": 73399293, "end": 73400683}, {"filename": "/assets/Textures/shower_curtain_04_WINTER_2011-HD.webp", "start": 73400683, "end": 73404143}, {"filename": "/assets/Textures/shower_curtain_04_WINTER_2011.webp", "start": 73404143, "end": 73405629}, {"filename": "/assets/Textures/shower_curtain_VALENTINES_2012-HD.webp", "start": 73405629, "end": 73408579}, {"filename": "/assets/Textures/shower_curtain_VALENTINES_2012.webp", "start": 73408579, "end": 73410015}, {"filename": "/assets/Textures/shower_curtain_bonus-HD.webp", "start": 73410015, "end": 73412867}, {"filename": "/assets/Textures/shower_curtain_bonus.webp", "start": 73412867, "end": 73413587}, {"filename": "/assets/Textures/shower_curtain_bonus_WINTER_2011.webp", "start": 73413587, "end": 73415663}, {"filename": "/assets/Textures/shower_rod-HD.webp", "start": 73415663, "end": 73415737}, {"filename": "/assets/Textures/shower_rod.webp", "start": 73415737, "end": 73415805}, {"filename": "/assets/Textures/sketches_good_morning-HD.webp", "start": 73415805, "end": 73417417}, {"filename": "/assets/Textures/sketches_good_morning.webp", "start": 73417417, "end": 73418393}, {"filename": "/assets/Textures/sketches_mia-HD.webp", "start": 73418393, "end": 73423017}, {"filename": "/assets/Textures/sketches_mia.webp", "start": 73423017, "end": 73424623}, {"filename": "/assets/Textures/sketches_sara-HD.webp", "start": 73424623, "end": 73429177}, {"filename": "/assets/Textures/sketches_sara.webp", "start": 73429177, "end": 73430963}, {"filename": "/assets/Textures/sketches_up_down-HD.webp", "start": 73430963, "end": 73433231}, {"filename": "/assets/Textures/sketches_up_down.webp", "start": 73433231, "end": 73434451}, {"filename": "/assets/Textures/spinner_cell-HD.webp", "start": 73434451, "end": 73434739}, {"filename": "/assets/Textures/spinner_cell.webp", "start": 73434739, "end": 73434903}, {"filename": "/assets/Textures/spinner_frame-HD.webp", "start": 73434903, "end": 73439939}, {"filename": "/assets/Textures/spinner_frame.webp", "start": 73439939, "end": 73442399}, {"filename": "/assets/Textures/steam_alpha.webp", "start": 73442399, "end": 73442785}, {"filename": "/assets/Textures/steam_color.webp", "start": 73442785, "end": 73443051}, {"filename": "/assets/Textures/steam_murk.webp", "start": 73443051, "end": 73443907}, {"filename": "/assets/Textures/swampy-HD.imagelist", "start": 73443907, "end": 73472320}, {"filename": "/assets/Textures/swampy-HD.webp", "start": 73472320, "end": 74899208}, {"filename": "/assets/Textures/swampy.imagelist", "start": 74899208, "end": 74926724}, {"filename": "/assets/Textures/swampy.webp", "start": 74926724, "end": 75571908}, {"filename": "/assets/Textures/swampy_hand-HD.webp", "start": 75571908, "end": 75574440}, {"filename": "/assets/Textures/swampy_hand.webp", "start": 75574440, "end": 75575654}, {"filename": "/assets/Textures/swampy_level-HD.imagelist", "start": 75575654, "end": 75586522}, {"filename": "/assets/Textures/swampy_level-HD.webp", "start": 75586522, "end": 76039822}, {"filename": "/assets/Textures/swampy_level.imagelist", "start": 76039822, "end": 76050338}, {"filename": "/assets/Textures/swampy_level.webp", "start": 76050338, "end": 76370984}, {"filename": "/assets/Textures/swampy_planet-HD.webp", "start": 76370984, "end": 76376812}, {"filename": "/assets/Textures/swampy_planet.webp", "start": 76376812, "end": 76378856}, {"filename": "/assets/Textures/swampy_props-HD.imagelist", "start": 76378856, "end": 76380468}, {"filename": "/assets/Textures/swampy_props-HD.webp", "start": 76380468, "end": 76520076}, {"filename": "/assets/Textures/swampy_props.imagelist", "start": 76520076, "end": 76521653}, {"filename": "/assets/Textures/swampy_props.webp", "start": 76521653, "end": 76583449}, {"filename": "/assets/Textures/t_logo-a-HD.webp", "start": 76583449, "end": 76584221}, {"filename": "/assets/Textures/t_logo-a.webp", "start": 76584221, "end": 76584641}, {"filename": "/assets/Textures/test_frame.png", "start": 76584641, "end": 76691333}, {"filename": "/assets/Textures/test_frame.webp", "start": 76691333, "end": 76714117}, {"filename": "/assets/Textures/test_tex.png", "start": 76714117, "end": 76726023}, {"filename": "/assets/Textures/test_tex.webp", "start": 76726023, "end": 76731395}, {"filename": "/assets/Textures/theme_snowflake_00.webp", "start": 76731395, "end": 76734101}, {"filename": "/assets/Textures/theme_snowflake_01.webp", "start": 76734101, "end": 76736797}, {"filename": "/assets/Textures/theme_snowflake_02.webp", "start": 76736797, "end": 76740089}, {"filename": "/assets/Textures/theme_snowflake_03.webp", "start": 76740089, "end": 76742889}, {"filename": "/assets/Textures/theme_snowflake_04.webp", "start": 76742889, "end": 76745411}, {"filename": "/assets/Textures/tile_green-HD.webp", "start": 76745411, "end": 76745999}, {"filename": "/assets/Textures/tile_green.webp", "start": 76745999, "end": 76746321}, {"filename": "/assets/Textures/tile_green_lighting-HD.webp", "start": 76746321, "end": 76749959}, {"filename": "/assets/Textures/tile_green_lighting.webp", "start": 76749959, "end": 76751263}, {"filename": "/assets/Textures/tile_magenta-HD.webp", "start": 76751263, "end": 76751855}, {"filename": "/assets/Textures/tile_magenta.webp", "start": 76751855, "end": 76752175}, {"filename": "/assets/Textures/tile_magenta_lighting-HD.webp", "start": 76752175, "end": 76755751}, {"filename": "/assets/Textures/tile_magenta_lighting.webp", "start": 76755751, "end": 76757003}, {"filename": "/assets/Textures/tile_purple-HD.webp", "start": 76757003, "end": 76757675}, {"filename": "/assets/Textures/tile_purple.webp", "start": 76757675, "end": 76758017}, {"filename": "/assets/Textures/tile_purple_lighting-HD.webp", "start": 76758017, "end": 76761691}, {"filename": "/assets/Textures/tile_purple_lighting.webp", "start": 76761691, "end": 76762983}, {"filename": "/assets/Textures/tile_yellow-HD.webp", "start": 76762983, "end": 76763631}, {"filename": "/assets/Textures/tile_yellow.webp", "start": 76763631, "end": 76763983}, {"filename": "/assets/Textures/tile_yellow_lighting-HD.webp", "start": 76763983, "end": 76767749}, {"filename": "/assets/Textures/tile_yellow_lighting.webp", "start": 76767749, "end": 76769209}, {"filename": "/assets/Textures/tilt_prompt-HD.imagelist", "start": 76769209, "end": 76769808}, {"filename": "/assets/Textures/tilt_prompt-HD.webp", "start": 76769808, "end": 76816016}, {"filename": "/assets/Textures/tilt_prompt.imagelist", "start": 76816016, "end": 76816614}, {"filename": "/assets/Textures/tilt_prompt.webp", "start": 76816614, "end": 76834820}, {"filename": "/assets/Textures/toggle_off.png", "start": 76834820, "end": 76835942}, {"filename": "/assets/Textures/toggle_off.webp", "start": 76835942, "end": 76836472}, {"filename": "/assets/Textures/toggle_on.png", "start": 76836472, "end": 76837573}, {"filename": "/assets/Textures/toggle_on.webp", "start": 76837573, "end": 76838129}, {"filename": "/assets/Textures/transparent_black.webp", "start": 76838129, "end": 76838231}, {"filename": "/assets/Textures/treasure_chest-HD.imagelist", "start": 76838231, "end": 76839097}, {"filename": "/assets/Textures/treasure_chest-HD.webp", "start": 76839097, "end": 76855303}, {"filename": "/assets/Textures/treasure_chest.imagelist", "start": 76855303, "end": 76856136}, {"filename": "/assets/Textures/treasure_chest.webp", "start": 76856136, "end": 76863236}, {"filename": "/assets/Textures/triduck_0_VALENTINES_2012.png", "start": 76863236, "end": 76876697}, {"filename": "/assets/Textures/triduck_0_VALENTINES_2012.webp", "start": 76876697, "end": 76880003}, {"filename": "/assets/Textures/triduck_0_WINTER_2011-HD.png", "start": 76880003, "end": 76895024}, {"filename": "/assets/Textures/triduck_0_WINTER_2011-HD.webp", "start": 76895024, "end": 76898796}, {"filename": "/assets/Textures/triduck_0_WINTER_2011.png", "start": 76898796, "end": 76905891}, {"filename": "/assets/Textures/triduck_0_WINTER_2011.webp", "start": 76905891, "end": 76907711}, {"filename": "/assets/Textures/twitter_icon.png", "start": 76907711, "end": 76915324}, {"filename": "/assets/Textures/twitter_icon.webp", "start": 76915324, "end": 76916610}, {"filename": "/assets/Textures/ui_allie_atlas-HD.imagelist", "start": 76916610, "end": 76919539}, {"filename": "/assets/Textures/ui_allie_atlas-HD.webp", "start": 76919539, "end": 76977633}, {"filename": "/assets/Textures/ui_allie_atlas.imagelist", "start": 76977633, "end": 76980450}, {"filename": "/assets/Textures/ui_allie_atlas.webp", "start": 76980450, "end": 77004794}, {"filename": "/assets/Textures/ui_allie_lighting.png", "start": 77004794, "end": 77012077}, {"filename": "/assets/Textures/ui_atlas-HD.imagelist", "start": 77012077, "end": 77015069}, {"filename": "/assets/Textures/ui_atlas-HD.webp", "start": 77015069, "end": 77073459}, {"filename": "/assets/Textures/ui_atlas.imagelist", "start": 77073459, "end": 77076347}, {"filename": "/assets/Textures/ui_atlas.webp", "start": 77076347, "end": 77100769}, {"filename": "/assets/Textures/ui_button_tweet.png", "start": 77100769, "end": 77109744}, {"filename": "/assets/Textures/ui_cranky_atlas-HD.imagelist", "start": 77109744, "end": 77112798}, {"filename": "/assets/Textures/ui_cranky_atlas-HD.webp", "start": 77112798, "end": 77167232}, {"filename": "/assets/Textures/ui_cranky_atlas.imagelist", "start": 77167232, "end": 77170179}, {"filename": "/assets/Textures/ui_cranky_atlas.webp", "start": 77170179, "end": 77193835}, {"filename": "/assets/Textures/ui_cranky_lighting.png", "start": 77193835, "end": 77201118}, {"filename": "/assets/Textures/ui_cranky_lighting.webp", "start": 77201118, "end": 77203700}, {"filename": "/assets/Textures/ui_mystery_atlas-HD.imagelist", "start": 77203700, "end": 77207084}, {"filename": "/assets/Textures/ui_mystery_atlas-HD.webp", "start": 77207084, "end": 77287500}, {"filename": "/assets/Textures/ui_mystery_atlas.imagelist", "start": 77287500, "end": 77290779}, {"filename": "/assets/Textures/ui_mystery_atlas.webp", "start": 77290779, "end": 77324359}, {"filename": "/assets/Textures/ui_progress_bar_bg-HD.webp", "start": 77324359, "end": 77326093}, {"filename": "/assets/Textures/ui_progress_bar_bg.webp", "start": 77326093, "end": 77327011}, {"filename": "/assets/Textures/ui_progress_bar_fg-HD.webp", "start": 77327011, "end": 77328143}, {"filename": "/assets/Textures/ui_progress_bar_fg.webp", "start": 77328143, "end": 77328855}, {"filename": "/assets/Textures/upsell_allie_button-HD.webp", "start": 77328855, "end": 77341611}, {"filename": "/assets/Textures/upsell_allie_button.webp", "start": 77341611, "end": 77347861}, {"filename": "/assets/Textures/upsell_allie_close-HD.webp", "start": 77347861, "end": 77352217}, {"filename": "/assets/Textures/upsell_allie_close.webp", "start": 77352217, "end": 77353955}, {"filename": "/assets/Textures/upsell_allie_keyart-HD.webp", "start": 77353955, "end": 77409725}, {"filename": "/assets/Textures/upsell_allie_keyart.webp", "start": 77409725, "end": 77431263}, {"filename": "/assets/Textures/upsell_allie_title-HD.webp", "start": 77431263, "end": 77497557}, {"filename": "/assets/Textures/upsell_allie_title-de-HD.webp", "start": 77497557, "end": 77556331}, {"filename": "/assets/Textures/upsell_allie_title-de.webp", "start": 77556331, "end": 77578235}, {"filename": "/assets/Textures/upsell_allie_title-fr-HD.webp", "start": 77578235, "end": 77640045}, {"filename": "/assets/Textures/upsell_allie_title-fr.webp", "start": 77640045, "end": 77663557}, {"filename": "/assets/Textures/upsell_allie_title-it-HD.webp", "start": 77663557, "end": 77726561}, {"filename": "/assets/Textures/upsell_allie_title-it.webp", "start": 77726561, "end": 77750635}, {"filename": "/assets/Textures/upsell_allie_title-ja-HD.webp", "start": 77750635, "end": 77787655}, {"filename": "/assets/Textures/upsell_allie_title-ja.webp", "start": 77787655, "end": 77803019}, {"filename": "/assets/Textures/upsell_allie_title-ko-HD.webp", "start": 77803019, "end": 77846005}, {"filename": "/assets/Textures/upsell_allie_title-ko.webp", "start": 77846005, "end": 77862905}, {"filename": "/assets/Textures/upsell_allie_title-nl-HD.webp", "start": 77862905, "end": 77929409}, {"filename": "/assets/Textures/upsell_allie_title-nl.webp", "start": 77929409, "end": 77955239}, {"filename": "/assets/Textures/upsell_allie_title-ru-HD.webp", "start": 77955239, "end": 78006765}, {"filename": "/assets/Textures/upsell_allie_title-ru.webp", "start": 78006765, "end": 78027105}, {"filename": "/assets/Textures/upsell_allie_title-zh-hans-HD.webp", "start": 78027105, "end": 78093477}, {"filename": "/assets/Textures/upsell_allie_title-zh-hans.webp", "start": 78093477, "end": 78120847}, {"filename": "/assets/Textures/upsell_allie_title-zh-hant-HD.webp", "start": 78120847, "end": 78190459}, {"filename": "/assets/Textures/upsell_allie_title-zh-hant.webp", "start": 78190459, "end": 78218743}, {"filename": "/assets/Textures/upsell_allie_title.webp", "start": 78218743, "end": 78244261}, {"filename": "/assets/Textures/upsell_atlas-HD.imagelist", "start": 78244261, "end": 78244684}, {"filename": "/assets/Textures/upsell_atlas-HD.webp", "start": 78244684, "end": 78252362}, {"filename": "/assets/Textures/upsell_atlas.imagelist", "start": 78252362, "end": 78252763}, {"filename": "/assets/Textures/upsell_atlas.webp", "start": 78252763, "end": 78255895}, {"filename": "/assets/Textures/upsell_bg-HD.jpg", "start": 78255895, "end": 78362354}, {"filename": "/assets/Textures/upsell_bg-HD.webp", "start": 78362354, "end": 78432510}, {"filename": "/assets/Textures/upsell_bg.jpg", "start": 78432510, "end": 78507362}, {"filename": "/assets/Textures/upsell_bg.webp", "start": 78507362, "end": 78533026}, {"filename": "/assets/Textures/upsell_cranky_close-HD.webp", "start": 78533026, "end": 78534280}, {"filename": "/assets/Textures/upsell_cranky_close.webp", "start": 78534280, "end": 78534880}, {"filename": "/assets/Textures/upsell_cranky_keyart-HD.webp", "start": 78534880, "end": 78568518}, {"filename": "/assets/Textures/upsell_cranky_keyart.webp", "start": 78568518, "end": 78581578}, {"filename": "/assets/Textures/upsell_cranky_title-HD.webp", "start": 78581578, "end": 78604754}, {"filename": "/assets/Textures/upsell_cranky_title-de-HD.webp", "start": 78604754, "end": 78626282}, {"filename": "/assets/Textures/upsell_cranky_title-de.webp", "start": 78626282, "end": 78635278}, {"filename": "/assets/Textures/upsell_cranky_title-fr-HD.webp", "start": 78635278, "end": 78656538}, {"filename": "/assets/Textures/upsell_cranky_title-fr.webp", "start": 78656538, "end": 78665302}, {"filename": "/assets/Textures/upsell_cranky_title-it-HD.webp", "start": 78665302, "end": 78686694}, {"filename": "/assets/Textures/upsell_cranky_title-it.webp", "start": 78686694, "end": 78695832}, {"filename": "/assets/Textures/upsell_cranky_title-ja-HD.webp", "start": 78695832, "end": 78712250}, {"filename": "/assets/Textures/upsell_cranky_title-ja.webp", "start": 78712250, "end": 78719570}, {"filename": "/assets/Textures/upsell_cranky_title-ko-HD.webp", "start": 78719570, "end": 78731398}, {"filename": "/assets/Textures/upsell_cranky_title-ko.webp", "start": 78731398, "end": 78736790}, {"filename": "/assets/Textures/upsell_cranky_title-ru-HD.webp", "start": 78736790, "end": 78755248}, {"filename": "/assets/Textures/upsell_cranky_title-ru.webp", "start": 78755248, "end": 78762710}, {"filename": "/assets/Textures/upsell_cranky_title-zh-hans-HD.webp", "start": 78762710, "end": 78780316}, {"filename": "/assets/Textures/upsell_cranky_title-zh-hans.webp", "start": 78780316, "end": 78787436}, {"filename": "/assets/Textures/upsell_cranky_title-zh-hant-HD.webp", "start": 78787436, "end": 78805030}, {"filename": "/assets/Textures/upsell_cranky_title-zh-hant.webp", "start": 78805030, "end": 78812076}, {"filename": "/assets/Textures/upsell_cranky_title.webp", "start": 78812076, "end": 78821868}, {"filename": "/assets/Textures/upsell_lock-HD.webp", "start": 78821868, "end": 78829342}, {"filename": "/assets/Textures/upsell_lock.webp", "start": 78829342, "end": 78832642}, {"filename": "/assets/Textures/upsell_locksmith_duck-HD.webp", "start": 78832642, "end": 78864652}, {"filename": "/assets/Textures/upsell_locksmith_duck.webp", "start": 78864652, "end": 78878752}, {"filename": "/assets/Textures/upsell_logo-HD.webp", "start": 78878752, "end": 78912678}, {"filename": "/assets/Textures/upsell_logo-de-HD.webp", "start": 78912678, "end": 78946694}, {"filename": "/assets/Textures/upsell_logo-de.webp", "start": 78946694, "end": 78961318}, {"filename": "/assets/Textures/upsell_logo-fr-HD.webp", "start": 78961318, "end": 78991526}, {"filename": "/assets/Textures/upsell_logo-fr.webp", "start": 78991526, "end": 79004600}, {"filename": "/assets/Textures/upsell_logo-it-HD.webp", "start": 79004600, "end": 79036560}, {"filename": "/assets/Textures/upsell_logo-it.webp", "start": 79036560, "end": 79050722}, {"filename": "/assets/Textures/upsell_logo-ja-HD.webp", "start": 79050722, "end": 79082684}, {"filename": "/assets/Textures/upsell_logo-ja.webp", "start": 79082684, "end": 79096190}, {"filename": "/assets/Textures/upsell_logo-ko-HD.webp", "start": 79096190, "end": 79121250}, {"filename": "/assets/Textures/upsell_logo-ko.webp", "start": 79121250, "end": 79132238}, {"filename": "/assets/Textures/upsell_logo-ru-HD.webp", "start": 79132238, "end": 79169100}, {"filename": "/assets/Textures/upsell_logo-ru.webp", "start": 79169100, "end": 79184534}, {"filename": "/assets/Textures/upsell_logo-zh-hans-HD.webp", "start": 79184534, "end": 79203494}, {"filename": "/assets/Textures/upsell_logo-zh-hans.webp", "start": 79203494, "end": 79211512}, {"filename": "/assets/Textures/upsell_logo-zh-hant-HD.webp", "start": 79211512, "end": 79230312}, {"filename": "/assets/Textures/upsell_logo-zh-hant.webp", "start": 79230312, "end": 79238492}, {"filename": "/assets/Textures/upsell_logo.webp", "start": 79238492, "end": 79252840}, {"filename": "/assets/Textures/upsell_perry_art-HD.webp", "start": 79252840, "end": 79272544}, {"filename": "/assets/Textures/upsell_perry_art.webp", "start": 79272544, "end": 79280994}, {"filename": "/assets/Textures/upsell_perry_x_button-HD.webp", "start": 79280994, "end": 79282422}, {"filename": "/assets/Textures/upsell_perry_x_button.webp", "start": 79282422, "end": 79283078}, {"filename": "/assets/Textures/upsell_unlock_all_button-HD.webp", "start": 79283078, "end": 79295876}, {"filename": "/assets/Textures/upsell_unlock_all_button.webp", "start": 79295876, "end": 79301902}, {"filename": "/assets/Textures/upsell_unlock_one_button-HD.webp", "start": 79301902, "end": 79306392}, {"filename": "/assets/Textures/upsell_unlock_one_button.webp", "start": 79306392, "end": 79308406}, {"filename": "/assets/Textures/upsell_xbutton-HD.webp", "start": 79308406, "end": 79310998}, {"filename": "/assets/Textures/upsell_xbutton.webp", "start": 79310998, "end": 79312164}, {"filename": "/assets/Textures/water_alpha.webp", "start": 79312164, "end": 79312418}, {"filename": "/assets/Textures/water_color.webp", "start": 79312418, "end": 79312694}, {"filename": "/assets/Textures/water_color_gpu1.webp", "start": 79312694, "end": 79312968}, {"filename": "/assets/Textures/water_color_ooze.webp", "start": 79312968, "end": 79313284}, {"filename": "/assets/Textures/water_sunset-HD.webp", "start": 79313284, "end": 79410962}, {"filename": "/assets/Textures/water_sunset.webp", "start": 79410962, "end": 79453634}, {"filename": "/assets/Textures/whatson_tv-HD.imagelist", "start": 79453634, "end": 79454183}, {"filename": "/assets/Textures/whatson_tv-HD.webp", "start": 79454183, "end": 79471469}, {"filename": "/assets/Textures/whatson_tv.imagelist", "start": 79471469, "end": 79471997}, {"filename": "/assets/Textures/whatson_tv.webp", "start": 79471997, "end": 79478073}, {"filename": "/assets/Textures/white.png", "start": 79478073, "end": 79480987}, {"filename": "/assets/Textures/white.webp", "start": 79480987, "end": 79481045}, {"filename": "/assets/Textures/wmp_ui_logo_de-HD.webp", "start": 79481045, "end": 79509145}, {"filename": "/assets/Textures/wmp_ui_logo_de.webp", "start": 79509145, "end": 79520529}, {"filename": "/assets/Textures/wmp_ui_logo_en-HD.webp", "start": 79520529, "end": 79548091}, {"filename": "/assets/Textures/wmp_ui_logo_en.webp", "start": 79548091, "end": 79559383}, {"filename": "/assets/Textures/wmp_ui_logo_fr-HD.webp", "start": 79559383, "end": 79588165}, {"filename": "/assets/Textures/wmp_ui_logo_fr.webp", "start": 79588165, "end": 79600371}, {"filename": "/assets/Textures/wmp_ui_logo_it-HD.webp", "start": 79600371, "end": 79627661}, {"filename": "/assets/Textures/wmp_ui_logo_it.webp", "start": 79627661, "end": 79639393}, {"filename": "/assets/Textures/wmp_ui_logo_ja-HD.webp", "start": 79639393, "end": 79665547}, {"filename": "/assets/Textures/wmp_ui_logo_ja.webp", "start": 79665547, "end": 79675731}, {"filename": "/assets/Textures/wmp_ui_logo_ko-HD.webp", "start": 79675731, "end": 79702751}, {"filename": "/assets/Textures/wmp_ui_logo_ko.webp", "start": 79702751, "end": 79713915}, {"filename": "/assets/Textures/wmp_ui_logo_nl-HD.webp", "start": 79713915, "end": 79741391}, {"filename": "/assets/Textures/wmp_ui_logo_nl.webp", "start": 79741391, "end": 79752559}, {"filename": "/assets/Textures/wmp_ui_logo_ru-HD.webp", "start": 79752559, "end": 79782381}, {"filename": "/assets/Textures/wmp_ui_logo_ru.webp", "start": 79782381, "end": 79794709}, {"filename": "/assets/Textures/wmp_ui_logo_zh-Hans-HD.webp", "start": 79794709, "end": 79822773}, {"filename": "/assets/Textures/wmp_ui_logo_zh-Hans.webp", "start": 79822773, "end": 79834427}, {"filename": "/assets/Textures/wmp_ui_logo_zh-Hant-HD.webp", "start": 79834427, "end": 79863183}, {"filename": "/assets/Textures/wmp_ui_logo_zh-Hant.webp", "start": 79863183, "end": 79874899}, {"filename": "/assets/Textures/wmw2_upsell_background-HD.webp", "start": 79874899, "end": 79899479}, {"filename": "/assets/Textures/wmw2_upsell_background.webp", "start": 79899479, "end": 79909021}, {"filename": "/assets/Textures/wmw2_upsell_characters-HD.webp", "start": 79909021, "end": 80111387}, {"filename": "/assets/Textures/wmw2_upsell_characters.webp", "start": 80111387, "end": 80179835}, {"filename": "/assets/Textures/wmw2_upsell_water-HD.webp", "start": 80179835, "end": 80183051}, {"filename": "/assets/Textures/wmw2_upsell_water.webp", "start": 80183051, "end": 80184537}, {"filename": "/assets/Textures/wmw_logo-HD.webp", "start": 80184537, "end": 80243811}, {"filename": "/assets/Textures/wmw_logo-Lite-HD.webp", "start": 80243811, "end": 80303271}, {"filename": "/assets/Textures/wmw_logo-Lite-de-HD.webp", "start": 80303271, "end": 80361077}, {"filename": "/assets/Textures/wmw_logo-Lite-de.webp", "start": 80361077, "end": 80383657}, {"filename": "/assets/Textures/wmw_logo-Lite-fr-HD.webp", "start": 80383657, "end": 80431913}, {"filename": "/assets/Textures/wmw_logo-Lite-fr.webp", "start": 80431913, "end": 80451021}, {"filename": "/assets/Textures/wmw_logo-Lite-it-HD.webp", "start": 80451021, "end": 80505641}, {"filename": "/assets/Textures/wmw_logo-Lite-it.webp", "start": 80505641, "end": 80526513}, {"filename": "/assets/Textures/wmw_logo-Lite-ja-HD.webp", "start": 80526513, "end": 80594425}, {"filename": "/assets/Textures/wmw_logo-Lite-ja.webp", "start": 80594425, "end": 80620219}, {"filename": "/assets/Textures/wmw_logo-Lite-ko-HD.webp", "start": 80620219, "end": 80673595}, {"filename": "/assets/Textures/wmw_logo-Lite-ko.webp", "start": 80673595, "end": 80691773}, {"filename": "/assets/Textures/wmw_logo-Lite-ru-HD.webp", "start": 80691773, "end": 80749581}, {"filename": "/assets/Textures/wmw_logo-Lite-ru.webp", "start": 80749581, "end": 80771711}, {"filename": "/assets/Textures/wmw_logo-Lite-zh-Hans-HD.webp", "start": 80771711, "end": 80831117}, {"filename": "/assets/Textures/wmw_logo-Lite-zh-Hans.webp", "start": 80831117, "end": 80854311}, {"filename": "/assets/Textures/wmw_logo-Lite-zh-Hant-HD.webp", "start": 80854311, "end": 80920295}, {"filename": "/assets/Textures/wmw_logo-Lite-zh-Hant.webp", "start": 80920295, "end": 80945119}, {"filename": "/assets/Textures/wmw_logo-Lite.webp", "start": 80945119, "end": 80966261}, {"filename": "/assets/Textures/wmw_logo-de-HD.webp", "start": 80966261, "end": 81023395}, {"filename": "/assets/Textures/wmw_logo-de.webp", "start": 81023395, "end": 81045795}, {"filename": "/assets/Textures/wmw_logo-fr-HD.webp", "start": 81045795, "end": 81088253}, {"filename": "/assets/Textures/wmw_logo-fr.webp", "start": 81088253, "end": 81107355}, {"filename": "/assets/Textures/wmw_logo-it-HD.webp", "start": 81107355, "end": 81161263}, {"filename": "/assets/Textures/wmw_logo-it.webp", "start": 81161263, "end": 81182053}, {"filename": "/assets/Textures/wmw_logo-ja-HD.webp", "start": 81182053, "end": 81249531}, {"filename": "/assets/Textures/wmw_logo-ja.webp", "start": 81249531, "end": 81275135}, {"filename": "/assets/Textures/wmw_logo-ko-HD.webp", "start": 81275135, "end": 81309503}, {"filename": "/assets/Textures/wmw_logo-ko.webp", "start": 81309503, "end": 81324435}, {"filename": "/assets/Textures/wmw_logo-ru-HD.webp", "start": 81324435, "end": 81370485}, {"filename": "/assets/Textures/wmw_logo-ru.webp", "start": 81370485, "end": 81389849}, {"filename": "/assets/Textures/wmw_logo-zh-Hans-HD.webp", "start": 81389849, "end": 81439285}, {"filename": "/assets/Textures/wmw_logo-zh-Hans.webp", "start": 81439285, "end": 81460007}, {"filename": "/assets/Textures/wmw_logo-zh-Hant-HD.webp", "start": 81460007, "end": 81511897}, {"filename": "/assets/Textures/wmw_logo-zh-Hant.webp", "start": 81511897, "end": 81533729}, {"filename": "/assets/Textures/wmw_logo.webp", "start": 81533729, "end": 81554535}, {"filename": "/assets/Textures/world_select_atlas-HD.imagelist", "start": 81554535, "end": 81557054}, {"filename": "/assets/Textures/world_select_atlas-HD.webp", "start": 81557054, "end": 81975132}, {"filename": "/assets/Textures/world_select_atlas.imagelist", "start": 81975132, "end": 81977618}, {"filename": "/assets/Textures/world_select_atlas.webp", "start": 81977618, "end": 82134270}, {"filename": "/assets/Textures/world_select_atlas_lite-HD.imagelist", "start": 82134270, "end": 82134978}, {"filename": "/assets/Textures/world_select_atlas_lite-HD.webp", "start": 82134978, "end": 82217140}, {"filename": "/assets/Textures/world_select_atlas_lite.imagelist", "start": 82217140, "end": 82217846}, {"filename": "/assets/Textures/world_select_atlas_lite.webp", "start": 82217846, "end": 82246702}, {"filename": "/assets/Textures/world_select_buy_full-HD.png", "start": 82246702, "end": 82352143}, {"filename": "/assets/Textures/world_select_buy_full-HD.webp", "start": 82352143, "end": 82369055}, {"filename": "/assets/Textures/world_select_buy_full.png", "start": 82369055, "end": 82408325}, {"filename": "/assets/Textures/world_select_buy_full.webp", "start": 82408325, "end": 82415739}, {"filename": "/assets/Textures/world_select_frame-HD.webp", "start": 82415739, "end": 82422223}, {"filename": "/assets/Textures/world_select_frame.webp", "start": 82422223, "end": 82424825}, {"filename": "/assets/Textures/world_select_lighting-HD.webp", "start": 82424825, "end": 82426377}, {"filename": "/assets/Textures/world_select_lighting.webp", "start": 82426377, "end": 82427121}, {"filename": "/assets/offline.html", "start": 82427121, "end": 82427861}, {"filename": "/assets/res0", "start": 82427861, "end": 82478880}, {"filename": "/data/app/com.disney.WMW/base.apk", "start": 82478880, "end": 167481007}, {"filename": "/image.bin", "start": 167481007, "end": 177303215}], "remote_package_size": 177303215});
  })();
Error.stackTraceLimit = 400;
if (typeof WorkerGlobalScope === 'undefined' && typeof Module !== 'undefined' && Module.printErr) Module.printErr("[build] AndroidRecomp 0.6.1, threads OFF, -O1, built 2026-12-06 23:47:37");
var arguments_ = [];
var thisProgram = './this.program';
var quit_ = (status, toThrow) => {
  throw toThrow;
};
var _scriptName = globalThis.document?.currentScript?.src;
if (typeof __filename != 'undefined') {
  _scriptName = __filename;
} else
if (ENVIRONMENT_IS_WORKER) {
  _scriptName = self.location.href;
}
var scriptDirectory = '';
function locateFile(path) {
  if (Module['locateFile']) {
    return Module['locateFile'](path, scriptDirectory);
  }
  return scriptDirectory + path;
}
var readAsync, readBinary;
if (ENVIRONMENT_IS_NODE) {
  var fs = require('fs');
  scriptDirectory = __dirname + '/';
readBinary = (filename) => {
  filename = isFileURI(filename) ? new URL(filename) : filename;
  var ret = fs.readFileSync(filename);
  return ret;
};
readAsync = async (filename, binary = true) => {
  filename = isFileURI(filename) ? new URL(filename) : filename;
  var ret = fs.readFileSync(filename, binary ? undefined : 'utf8');
  return ret;
};
  if (process.argv.length > 1) {
    thisProgram = process.argv[1].replace(/\\/g, '/');
  }
  arguments_ = process.argv.slice(2);
  if (typeof module != 'undefined') {
    module['exports'] = Module;
  }
  quit_ = (status, toThrow) => {
    process.exitCode = status;
    throw toThrow;
  };
} else
if (ENVIRONMENT_IS_WEB || ENVIRONMENT_IS_WORKER) {
  try {
    scriptDirectory = new URL('.', _scriptName).href;
  } catch {
  }
  {
if (ENVIRONMENT_IS_WORKER) {
    readBinary = (url) => {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.responseType = 'arraybuffer';
      xhr.send(null);
      return new Uint8Array( (xhr.response));
    };
  }
  readAsync = async (url) => {
    if (isFileURI(url)) {
      return new Promise((resolve, reject) => {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'arraybuffer';
        xhr.onload = () => {
          if (xhr.status == 200 || (xhr.status == 0 && xhr.response)) {
            resolve(xhr.response);
            return;
          }
          reject(xhr.status);
        };
        xhr.onerror = reject;
        xhr.send(null);
      });
    }
    var response = await fetch(url, { credentials: 'same-origin' });
    if (response.ok) {
      return response.arrayBuffer();
    }
    throw new Error(response.status + ' : ' + response.url);
  };
  }
} else
{
}
var out = console.log.bind(console);
var err = console.error.bind(console);
var wasmBinary;
var ABORT = false;
var EXITSTATUS;
function assert(condition, text) {
  if (!condition) {
    abort(text);
  }
}
var isFileURI = (filename) => filename.startsWith('file://');
var
  HEAP8,
  HEAPU8,
  HEAP16,
  HEAPU16,
  HEAP32,
  HEAPU32,
  HEAPF32,
  HEAPF64;
var
  HEAP64,
  HEAPU64;
var runtimeInitialized = false;
function updateMemoryViews() {
  var b = wasmMemory.buffer;
  HEAP8 = new Int8Array(b);
  HEAP16 = new Int16Array(b);
  HEAPU8 = new Uint8Array(b);
  HEAPU16 = new Uint16Array(b);
  HEAP32 = new Int32Array(b);
  HEAPU32 = new Uint32Array(b);
  HEAPF32 = new Float32Array(b);
  HEAPF64 = new Float64Array(b);
  HEAP64 = new BigInt64Array(b);
  HEAPU64 = new BigUint64Array(b);
}
function preRun() {
  if (Module['preRun']) {
    if (typeof Module['preRun'] == 'function') Module['preRun'] = [Module['preRun']];
    while (Module['preRun'].length) {
      addOnPreRun(Module['preRun'].shift());
    }
  }
  callRuntimeCallbacks(onPreRuns);
}
function initRuntime() {
  runtimeInitialized = true;
  if (!Module['noFSInit'] && !FS.initialized) FS.init();
TTY.init();
  wasmExports['__wasm_call_ctors']();
  FS.ignorePermissions = false;
}
function preMain() {
}
function postRun() {
  if (Module['postRun']) {
    if (typeof Module['postRun'] == 'function') Module['postRun'] = [Module['postRun']];
    while (Module['postRun'].length) {
      addOnPostRun(Module['postRun'].shift());
    }
  }
  callRuntimeCallbacks(onPostRuns);
}
function abort(what) {
  Module['onAbort']?.(what);
  what = 'Aborted(' + what + ')';
  err(what);
  ABORT = true;
  what += '. Build with -sASSERTIONS for more info.';
  var e = new WebAssembly.RuntimeError(what);
  throw e;
}
var wasmBinaryFile;
function findWasmBinary() {
  return locateFile('index.wasm');
}
function getBinarySync(file) {
  if (file == wasmBinaryFile && wasmBinary) {
    return new Uint8Array(wasmBinary);
  }
  if (readBinary) {
    return readBinary(file);
  }
  throw 'both async and sync fetching of the wasm failed';
}
async function getWasmBinary(binaryFile) {
  if (!wasmBinary) {
    try {
      var response = await readAsync(binaryFile);
      return new Uint8Array(response);
    } catch {
    }
  }
  return getBinarySync(binaryFile);
}
async function instantiateArrayBuffer(binaryFile, imports) {
  try {
    var binary = await getWasmBinary(binaryFile);
    var instance = await WebAssembly.instantiate(binary, imports);
    return instance;
  } catch (reason) {
    err(`failed to asynchronously prepare wasm: ${reason}`);
    abort(reason);
  }
}
async function instantiateAsync(binary, binaryFile, imports) {
  if (!binary
      && !isFileURI(binaryFile)
      && !ENVIRONMENT_IS_NODE
     ) {
    try {
      var response = fetch(binaryFile, { credentials: 'same-origin' });
      var instantiationResult = await WebAssembly.instantiateStreaming(response, imports);
      return instantiationResult;
    } catch (reason) {
      err(`wasm streaming compile failed: ${reason}`);
      err('falling back to ArrayBuffer instantiation');
    };
  }
  return instantiateArrayBuffer(binaryFile, imports);
}
function getWasmImports() {
  var imports = {
    'env': wasmImports,
    'wasi_snapshot_preview1': wasmImports,
  };
  return imports;
}
async function createWasm() {
  function receiveInstance(instance, module) {
    wasmExports = instance.exports;
    assignWasmExports(wasmExports);
    updateMemoryViews();
    removeRunDependency('wasm-instantiate');
    return wasmExports;
  }
  addRunDependency('wasm-instantiate');
  function receiveInstantiationResult(result) {
    return receiveInstance(result['instance']);
  }
  var info = getWasmImports();
  if (Module['instantiateWasm']) {
    return new Promise((resolve, reject) => {
        Module['instantiateWasm'](info, (inst, mod) => {
          resolve(receiveInstance(inst, mod));
        });
    });
  }
  wasmBinaryFile ??= findWasmBinary();
  var result = await instantiateAsync(wasmBinary, wasmBinaryFile, info);
  var exports = receiveInstantiationResult(result);
  return exports;
}
  class ExitStatus {
      name = 'ExitStatus';
      constructor(status) {
        this.message = `Program terminated with exit(${status})`;
        this.status = status;
      }
    }
  var callRuntimeCallbacks = (callbacks) => {
      while (callbacks.length > 0) {
        callbacks.shift()(Module);
      }
    };
  var onPostRuns = [];
  var addOnPostRun = (cb) => onPostRuns.push(cb);
  var onPreRuns = [];
  var addOnPreRun = (cb) => onPreRuns.push(cb);
  var runDependencies = 0;
  var dependenciesFulfilled = null;
  var removeRunDependency = (id) => {
      runDependencies--;
      Module['monitorRunDependencies']?.(runDependencies);
      if (runDependencies == 0) {
        if (dependenciesFulfilled) {
          var callback = dependenciesFulfilled;
          dependenciesFulfilled = null;
          callback();
        }
      }
    };
  var addRunDependency = (id) => {
      runDependencies++;
      Module['monitorRunDependencies']?.(runDependencies);
    };
  function getValue(ptr, type = 'i8') {
    if (type.endsWith('*')) type = '*';
    switch (type) {
      case 'i1': return HEAP8[ptr];
      case 'i8': return HEAP8[ptr];
      case 'i16': return HEAP16[((ptr)>>1)];
      case 'i32': return HEAP32[((ptr)>>2)];
      case 'i64': return HEAP64[((ptr)>>3)];
      case 'float': return HEAPF32[((ptr)>>2)];
      case 'double': return HEAPF64[((ptr)>>3)];
      case '*': return HEAPU32[((ptr)>>2)];
      default: abort(`invalid type for getValue: ${type}`);
    }
  }
  var noExitRuntime = true;
  function setValue(ptr, value, type = 'i8') {
    if (type.endsWith('*')) type = '*';
    switch (type) {
      case 'i1': HEAP8[ptr] = value; break;
      case 'i8': HEAP8[ptr] = value; break;
      case 'i16': HEAP16[((ptr)>>1)] = value; break;
      case 'i32': HEAP32[((ptr)>>2)] = value; break;
      case 'i64': HEAP64[((ptr)>>3)] = BigInt(value); break;
      case 'float': HEAPF32[((ptr)>>2)] = value; break;
      case 'double': HEAPF64[((ptr)>>3)] = value; break;
      case '*': HEAPU32[((ptr)>>2)] = value; break;
      default: abort(`invalid type for setValue: ${type}`);
    }
  }
  var PATH = {
  isAbs:(path) => path.charAt(0) === '/',
  splitPath:(filename) => {
        var splitPathRe = /^(\/?|)([\s\S]*?)((?:\.{1,2}|[^\/]+?|)(\.[^.\/]*|))(?:[\/]*)$/;
        return splitPathRe.exec(filename).slice(1);
      },
  normalizeArray:(parts, allowAboveRoot) => {
        var up = 0;
        for (var i = parts.length - 1; i >= 0; i--) {
          var last = parts[i];
          if (last === '.') {
            parts.splice(i, 1);
          } else if (last === '..') {
            parts.splice(i, 1);
            up++;
          } else if (up) {
            parts.splice(i, 1);
            up--;
          }
        }
        if (allowAboveRoot) {
          for (; up; up--) {
            parts.unshift('..');
          }
        }
        return parts;
      },
  normalize:(path) => {
        var isAbsolute = PATH.isAbs(path),
            trailingSlash = path.slice(-1) === '/';
        path = PATH.normalizeArray(path.split('/').filter((p) => !!p), !isAbsolute).join('/');
        if (!path && !isAbsolute) {
          path = '.';
        }
        if (path && trailingSlash) {
          path += '/';
        }
        return (isAbsolute ? '/' : '') + path;
      },
  dirname:(path) => {
        var result = PATH.splitPath(path),
            root = result[0],
            dir = result[1];
        if (!root && !dir) {
          return '.';
        }
        if (dir) {
          dir = dir.slice(0, -1);
        }
        return root + dir;
      },
  basename:(path) => path && path.match(/([^\/]+|\/)\/*$/)[1],
  join:(...paths) => PATH.normalize(paths.join('/')),
  join2:(l, r) => PATH.normalize(l + '/' + r),
  };
  var initRandomFill = () => {
      if (ENVIRONMENT_IS_NODE) {
        var nodeCrypto = require('crypto');
        return (view) => nodeCrypto.randomFillSync(view);
      }
      return (view) => crypto.getRandomValues(view);
    };
  var randomFill = (view) => {
      (randomFill = initRandomFill())(view);
    };
  var PATH_FS = {
  resolve:(...args) => {
        var resolvedPath = '',
          resolvedAbsolute = false;
        for (var i = args.length - 1; i >= -1 && !resolvedAbsolute; i--) {
          var path = (i >= 0) ? args[i] : FS.cwd();
          if (typeof path != 'string') {
            throw new TypeError('Arguments to path.resolve must be strings');
          } else if (!path) {
            return '';
          }
          resolvedPath = path + '/' + resolvedPath;
          resolvedAbsolute = PATH.isAbs(path);
        }
        resolvedPath = PATH.normalizeArray(resolvedPath.split('/').filter((p) => !!p), !resolvedAbsolute).join('/');
        return ((resolvedAbsolute ? '/' : '') + resolvedPath) || '.';
      },
  relative:(from, to) => {
        from = PATH_FS.resolve(from).slice(1);
        to = PATH_FS.resolve(to).slice(1);
        function trim(arr) {
          var start = 0;
          for (; start < arr.length; start++) {
            if (arr[start] !== '') break;
          }
          var end = arr.length - 1;
          for (; end >= 0; end--) {
            if (arr[end] !== '') break;
          }
          if (start > end) return [];
          return arr.slice(start, end - start + 1);
        }
        var fromParts = trim(from.split('/'));
        var toParts = trim(to.split('/'));
        var length = Math.min(fromParts.length, toParts.length);
        var samePartsLength = length;
        for (var i = 0; i < length; i++) {
          if (fromParts[i] !== toParts[i]) {
            samePartsLength = i;
            break;
          }
        }
        var outputParts = [];
        for (var i = samePartsLength; i < fromParts.length; i++) {
          outputParts.push('..');
        }
        outputParts = outputParts.concat(toParts.slice(samePartsLength));
        return outputParts.join('/');
      },
  };
  var UTF8Decoder = globalThis.TextDecoder && new TextDecoder();
  var findStringEnd = (heapOrArray, idx, maxBytesToRead, ignoreNul) => {
      var maxIdx = idx + maxBytesToRead;
      if (ignoreNul) return maxIdx;
      while (heapOrArray[idx] && !(idx >= maxIdx)) ++idx;
      return idx;
    };
  var UTF8ArrayToString = (heapOrArray, idx = 0, maxBytesToRead, ignoreNul) => {
      var endPtr = findStringEnd(heapOrArray, idx, maxBytesToRead, ignoreNul);
      if (endPtr - idx > 16 && heapOrArray.buffer && UTF8Decoder) {
        return UTF8Decoder.decode(heapOrArray.subarray(idx, endPtr));
      }
      var str = '';
      while (idx < endPtr) {
        var u0 = heapOrArray[idx++];
        if (!(u0 & 0x80)) { str += String.fromCharCode(u0); continue; }
        var u1 = heapOrArray[idx++] & 63;
        if ((u0 & 0xE0) == 0xC0) { str += String.fromCharCode(((u0 & 31) << 6) | u1); continue; }
        var u2 = heapOrArray[idx++] & 63;
        if ((u0 & 0xF0) == 0xE0) {
          u0 = ((u0 & 15) << 12) | (u1 << 6) | u2;
        } else {
          u0 = ((u0 & 7) << 18) | (u1 << 12) | (u2 << 6) | (heapOrArray[idx++] & 63);
        }
        if (u0 < 0x10000) {
          str += String.fromCharCode(u0);
        } else {
          var ch = u0 - 0x10000;
          str += String.fromCharCode(0xD800 | (ch >> 10), 0xDC00 | (ch & 0x3FF));
        }
      }
      return str;
    };
  var FS_stdin_getChar_buffer = [];
  var lengthBytesUTF8 = (str) => {
      var len = 0;
      for (var i = 0; i < str.length; ++i) {
        var c = str.charCodeAt(i);
        if (c <= 0x7F) {
          len++;
        } else if (c <= 0x7FF) {
          len += 2;
        } else if (c >= 0xD800 && c <= 0xDFFF) {
          len += 4; ++i;
        } else {
          len += 3;
        }
      }
      return len;
    };
  var stringToUTF8Array = (str, heap, outIdx, maxBytesToWrite) => {
      if (!(maxBytesToWrite > 0))
        return 0;
      var startIdx = outIdx;
      var endIdx = outIdx + maxBytesToWrite - 1;
      for (var i = 0; i < str.length; ++i) {
        var u = str.codePointAt(i);
        if (u <= 0x7F) {
          if (outIdx >= endIdx) break;
          heap[outIdx++] = u;
        } else if (u <= 0x7FF) {
          if (outIdx + 1 >= endIdx) break;
          heap[outIdx++] = 0xC0 | (u >> 6);
          heap[outIdx++] = 0x80 | (u & 63);
        } else if (u <= 0xFFFF) {
          if (outIdx + 2 >= endIdx) break;
          heap[outIdx++] = 0xE0 | (u >> 12);
          heap[outIdx++] = 0x80 | ((u >> 6) & 63);
          heap[outIdx++] = 0x80 | (u & 63);
        } else {
          if (outIdx + 3 >= endIdx) break;
          heap[outIdx++] = 0xF0 | (u >> 18);
          heap[outIdx++] = 0x80 | ((u >> 12) & 63);
          heap[outIdx++] = 0x80 | ((u >> 6) & 63);
          heap[outIdx++] = 0x80 | (u & 63);
          i++;
        }
      }
      heap[outIdx] = 0;
      return outIdx - startIdx;
    };
  var intArrayFromString = (stringy, dontAddNull, length) => {
      var len = length > 0 ? length : lengthBytesUTF8(stringy)+1;
      var u8array = new Array(len);
      var numBytesWritten = stringToUTF8Array(stringy, u8array, 0, u8array.length);
      if (dontAddNull) u8array.length = numBytesWritten;
      return u8array;
    };
  var FS_stdin_getChar = () => {
      if (!FS_stdin_getChar_buffer.length) {
        var result = null;
        if (ENVIRONMENT_IS_NODE) {
          var BUFSIZE = 256;
          var buf = Buffer.alloc(BUFSIZE);
          var bytesRead = 0;
          var fd = process.stdin.fd;
          try {
            bytesRead = fs.readSync(fd, buf, 0, BUFSIZE);
          } catch(e) {
            if (e.toString().includes('EOF')) bytesRead = 0;
            else throw e;
          }
          if (bytesRead > 0) {
            result = buf.slice(0, bytesRead).toString('utf-8');
          }
        } else
        if (globalThis.window?.prompt) {
          result = window.prompt('Input: ');
          if (result !== null) {
            result += '\n';
          }
        } else
        {}
        if (!result) {
          return null;
        }
        FS_stdin_getChar_buffer = intArrayFromString(result, true);
      }
      return FS_stdin_getChar_buffer.shift();
    };
  var TTY = {
  ttys:[],
  init() {
      },
  shutdown() {
      },
  register(dev, ops) {
        TTY.ttys[dev] = { input: [], output: [], ops: ops };
        FS.registerDevice(dev, TTY.stream_ops);
      },
  stream_ops:{
  open(stream) {
          var tty = TTY.ttys[stream.node.rdev];
          if (!tty) {
            throw new FS.ErrnoError(43);
          }
          stream.tty = tty;
          stream.seekable = false;
        },
  close(stream) {
          stream.tty.ops.fsync(stream.tty);
        },
  fsync(stream) {
          stream.tty.ops.fsync(stream.tty);
        },
  read(stream, buffer, offset, length, pos  ) {
          if (!stream.tty || !stream.tty.ops.get_char) {
            throw new FS.ErrnoError(60);
          }
          var bytesRead = 0;
          for (var i = 0; i < length; i++) {
            var result;
            try {
              result = stream.tty.ops.get_char(stream.tty);
            } catch (e) {
              throw new FS.ErrnoError(29);
            }
            if (result === undefined && bytesRead === 0) {
              throw new FS.ErrnoError(6);
            }
            if (result === null || result === undefined) break;
            bytesRead++;
            buffer[offset+i] = result;
          }
          if (bytesRead) {
            stream.node.atime = Date.now();
          }
          return bytesRead;
        },
  write(stream, buffer, offset, length, pos) {
          if (!stream.tty || !stream.tty.ops.put_char) {
            throw new FS.ErrnoError(60);
          }
          try {
            for (var i = 0; i < length; i++) {
              stream.tty.ops.put_char(stream.tty, buffer[offset+i]);
            }
          } catch (e) {
            throw new FS.ErrnoError(29);
          }
          if (length) {
            stream.node.mtime = stream.node.ctime = Date.now();
          }
          return i;
        },
  },
  default_tty_ops:{
  get_char(tty) {
          return FS_stdin_getChar();
        },
  put_char(tty, val) {
          if (val === null || val === 10) {
            out(UTF8ArrayToString(tty.output));
            tty.output = [];
          } else {
            if (val != 0) tty.output.push(val);
          }
        },
  fsync(tty) {
          if (tty.output?.length > 0) {
            out(UTF8ArrayToString(tty.output));
            tty.output = [];
          }
        },
  ioctl_tcgets(tty) {
          return {
            c_iflag: 25856,
            c_oflag: 5,
            c_cflag: 191,
            c_lflag: 35387,
            c_cc: [
              0x03, 0x1c, 0x7f, 0x15, 0x04, 0x00, 0x01, 0x00, 0x11, 0x13, 0x1a, 0x00,
              0x12, 0x0f, 0x17, 0x16, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
              0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
            ]
          };
        },
  ioctl_tcsets(tty, optional_actions, data) {
          return 0;
        },
  ioctl_tiocgwinsz(tty) {
          return [24, 80];
        },
  },
  default_tty1_ops:{
  put_char(tty, val) {
          if (val === null || val === 10) {
            err(UTF8ArrayToString(tty.output));
            tty.output = [];
          } else {
            if (val != 0) tty.output.push(val);
          }
        },
  fsync(tty) {
          if (tty.output?.length > 0) {
            err(UTF8ArrayToString(tty.output));
            tty.output = [];
          }
        },
  },
  };
  var mmapAlloc = (size) => {
      abort();
    };
  var MEMFS = {
  ops_table:null,
  mount(mount) {
        return MEMFS.createNode(null, '/', 16895, 0);
      },
  createNode(parent, name, mode, dev) {
        if (FS.isBlkdev(mode) || FS.isFIFO(mode)) {
          throw new FS.ErrnoError(63);
        }
        MEMFS.ops_table ||= {
          dir: {
            node: {
              getattr: MEMFS.node_ops.getattr,
              setattr: MEMFS.node_ops.setattr,
              lookup: MEMFS.node_ops.lookup,
              mknod: MEMFS.node_ops.mknod,
              rename: MEMFS.node_ops.rename,
              unlink: MEMFS.node_ops.unlink,
              rmdir: MEMFS.node_ops.rmdir,
              readdir: MEMFS.node_ops.readdir,
              symlink: MEMFS.node_ops.symlink
            },
            stream: {
              llseek: MEMFS.stream_ops.llseek
            }
          },
          file: {
            node: {
              getattr: MEMFS.node_ops.getattr,
              setattr: MEMFS.node_ops.setattr
            },
            stream: {
              llseek: MEMFS.stream_ops.llseek,
              read: MEMFS.stream_ops.read,
              write: MEMFS.stream_ops.write,
              mmap: MEMFS.stream_ops.mmap,
              msync: MEMFS.stream_ops.msync
            }
          },
          link: {
            node: {
              getattr: MEMFS.node_ops.getattr,
              setattr: MEMFS.node_ops.setattr,
              readlink: MEMFS.node_ops.readlink
            },
            stream: {}
          },
          chrdev: {
            node: {
              getattr: MEMFS.node_ops.getattr,
              setattr: MEMFS.node_ops.setattr
            },
            stream: FS.chrdev_stream_ops
          }
        };
        var node = FS.createNode(parent, name, mode, dev);
        if (FS.isDir(node.mode)) {
          node.node_ops = MEMFS.ops_table.dir.node;
          node.stream_ops = MEMFS.ops_table.dir.stream;
          node.contents = {};
        } else if (FS.isFile(node.mode)) {
          node.node_ops = MEMFS.ops_table.file.node;
          node.stream_ops = MEMFS.ops_table.file.stream;
          node.usedBytes = 0;
          node.contents = null;
        } else if (FS.isLink(node.mode)) {
          node.node_ops = MEMFS.ops_table.link.node;
          node.stream_ops = MEMFS.ops_table.link.stream;
        } else if (FS.isChrdev(node.mode)) {
          node.node_ops = MEMFS.ops_table.chrdev.node;
          node.stream_ops = MEMFS.ops_table.chrdev.stream;
        }
        node.atime = node.mtime = node.ctime = Date.now();
        if (parent) {
          parent.contents[name] = node;
          parent.atime = parent.mtime = parent.ctime = node.atime;
        }
        return node;
      },
  getFileDataAsTypedArray(node) {
        if (!node.contents) return new Uint8Array(0);
        if (node.contents.subarray) return node.contents.subarray(0, node.usedBytes);
        return new Uint8Array(node.contents);
      },
  expandFileStorage(node, newCapacity) {
        var prevCapacity = node.contents ? node.contents.length : 0;
        if (prevCapacity >= newCapacity) return;
        var CAPACITY_DOUBLING_MAX = 1024 * 1024;
        newCapacity = Math.max(newCapacity, (prevCapacity * (prevCapacity < CAPACITY_DOUBLING_MAX ? 2.0 : 1.125)) >>> 0);
        if (prevCapacity != 0) newCapacity = Math.max(newCapacity, 256);
        var oldContents = node.contents;
        node.contents = new Uint8Array(newCapacity);
        if (node.usedBytes > 0) node.contents.set(oldContents.subarray(0, node.usedBytes), 0);
      },
  resizeFileStorage(node, newSize) {
        if (node.usedBytes == newSize) return;
        if (newSize == 0) {
          node.contents = null;
          node.usedBytes = 0;
        } else {
          var oldContents = node.contents;
          node.contents = new Uint8Array(newSize);
          if (oldContents) {
            node.contents.set(oldContents.subarray(0, Math.min(newSize, node.usedBytes)));
          }
          node.usedBytes = newSize;
        }
      },
  node_ops:{
  getattr(node) {
          var attr = {};
          attr.dev = FS.isChrdev(node.mode) ? node.id : 1;
          attr.ino = node.id;
          attr.mode = node.mode;
          attr.nlink = 1;
          attr.uid = 0;
          attr.gid = 0;
          attr.rdev = node.rdev;
          if (FS.isDir(node.mode)) {
            attr.size = 4096;
          } else if (FS.isFile(node.mode)) {
            attr.size = node.usedBytes;
          } else if (FS.isLink(node.mode)) {
            attr.size = node.link.length;
          } else {
            attr.size = 0;
          }
          attr.atime = new Date(node.atime);
          attr.mtime = new Date(node.mtime);
          attr.ctime = new Date(node.ctime);
          attr.blksize = 4096;
          attr.blocks = Math.ceil(attr.size / attr.blksize);
          return attr;
        },
  setattr(node, attr) {
          for (const key of ["mode", "atime", "mtime", "ctime"]) {
            if (attr[key] != null) {
              node[key] = attr[key];
            }
          }
          if (attr.size !== undefined) {
            MEMFS.resizeFileStorage(node, attr.size);
          }
        },
  lookup(parent, name) {
          if (!MEMFS.doesNotExistError) {
            MEMFS.doesNotExistError = new FS.ErrnoError(44);
            MEMFS.doesNotExistError.stack = '<generic error, no stack>';
          }
          throw MEMFS.doesNotExistError;
        },
  mknod(parent, name, mode, dev) {
          return MEMFS.createNode(parent, name, mode, dev);
        },
  rename(old_node, new_dir, new_name) {
          var new_node;
          try {
            new_node = FS.lookupNode(new_dir, new_name);
          } catch (e) {}
          if (new_node) {
            if (FS.isDir(old_node.mode)) {
              for (var i in new_node.contents) {
                throw new FS.ErrnoError(55);
              }
            }
            FS.hashRemoveNode(new_node);
          }
          delete old_node.parent.contents[old_node.name];
          new_dir.contents[new_name] = old_node;
          old_node.name = new_name;
          new_dir.ctime = new_dir.mtime = old_node.parent.ctime = old_node.parent.mtime = Date.now();
        },
  unlink(parent, name) {
          delete parent.contents[name];
          parent.ctime = parent.mtime = Date.now();
        },
  rmdir(parent, name) {
          var node = FS.lookupNode(parent, name);
          for (var i in node.contents) {
            throw new FS.ErrnoError(55);
          }
          delete parent.contents[name];
          parent.ctime = parent.mtime = Date.now();
        },
  readdir(node) {
          return ['.', '..', ...Object.keys(node.contents)];
        },
  symlink(parent, newname, oldpath) {
          var node = MEMFS.createNode(parent, newname, 0o777 | 40960, 0);
          node.link = oldpath;
          return node;
        },
  readlink(node) {
          if (!FS.isLink(node.mode)) {
            throw new FS.ErrnoError(28);
          }
          return node.link;
        },
  },
  stream_ops:{
  read(stream, buffer, offset, length, position) {
          var contents = stream.node.contents;
          if (position >= stream.node.usedBytes) return 0;
          var size = Math.min(stream.node.usedBytes - position, length);
          if (size > 8 && contents.subarray) {
            buffer.set(contents.subarray(position, position + size), offset);
          } else {
            for (var i = 0; i < size; i++) buffer[offset + i] = contents[position + i];
          }
          return size;
        },
  write(stream, buffer, offset, length, position, canOwn) {
          if (buffer.buffer === HEAP8.buffer) {
            canOwn = false;
          }
          if (!length) return 0;
          var node = stream.node;
          node.mtime = node.ctime = Date.now();
          if (buffer.subarray && (!node.contents || node.contents.subarray)) {
            if (canOwn) {
              node.contents = buffer.subarray(offset, offset + length);
              node.usedBytes = length;
              return length;
            } else if (node.usedBytes === 0 && position === 0) {
              node.contents = buffer.slice(offset, offset + length);
              node.usedBytes = length;
              return length;
            } else if (position + length <= node.usedBytes) {
              node.contents.set(buffer.subarray(offset, offset + length), position);
              return length;
            }
          }
          MEMFS.expandFileStorage(node, position+length);
          if (node.contents.subarray && buffer.subarray) {
            node.contents.set(buffer.subarray(offset, offset + length), position);
          } else {
            for (var i = 0; i < length; i++) {
             node.contents[position + i] = buffer[offset + i];
            }
          }
          node.usedBytes = Math.max(node.usedBytes, position + length);
          return length;
        },
  llseek(stream, offset, whence) {
          var position = offset;
          if (whence === 1) {
            position += stream.position;
          } else if (whence === 2) {
            if (FS.isFile(stream.node.mode)) {
              position += stream.node.usedBytes;
            }
          }
          if (position < 0) {
            throw new FS.ErrnoError(28);
          }
          return position;
        },
  mmap(stream, length, position, prot, flags) {
          if (!FS.isFile(stream.node.mode)) {
            throw new FS.ErrnoError(43);
          }
          var ptr;
          var allocated;
          var contents = stream.node.contents;
          if (!(flags & 2) && contents && contents.buffer === HEAP8.buffer) {
            allocated = false;
            ptr = contents.byteOffset;
          } else {
            allocated = true;
            ptr = mmapAlloc(length);
            if (!ptr) {
              throw new FS.ErrnoError(48);
            }
            if (contents) {
              if (position > 0 || position + length < contents.length) {
                if (contents.subarray) {
                  contents = contents.subarray(position, position + length);
                } else {
                  contents = Array.prototype.slice.call(contents, position, position + length);
                }
              }
              HEAP8.set(contents, ptr);
            }
          }
          return { ptr, allocated };
        },
  msync(stream, buffer, offset, length, mmapFlags) {
          MEMFS.stream_ops.write(stream, buffer, 0, length, offset, false);
          return 0;
        },
  },
  };
  var FS_modeStringToFlags = (str) => {
      var flagModes = {
        'r': 0,
        'r+': 2,
        'w': 512 | 64 | 1,
        'w+': 512 | 64 | 2,
        'a': 1024 | 64 | 1,
        'a+': 1024 | 64 | 2,
      };
      var flags = flagModes[str];
      if (typeof flags == 'undefined') {
        throw new Error(`Unknown file open mode: ${str}`);
      }
      return flags;
    };
  var FS_getMode = (canRead, canWrite) => {
      var mode = 0;
      if (canRead) mode |= 292 | 73;
      if (canWrite) mode |= 146;
      return mode;
    };
  var IDBFS = {
  dbs:{
  },
  indexedDB:() => {
        return indexedDB;
      },
  DB_VERSION:21,
  DB_STORE_NAME:"FILE_DATA",
  queuePersist:(mount) => {
        function onPersistComplete() {
          if (mount.idbPersistState === 'again') startPersist();
          else mount.idbPersistState = 0;
        }
        function startPersist() {
          mount.idbPersistState = 'idb';
          IDBFS.syncfs(mount,  false, onPersistComplete);
        }
        if (!mount.idbPersistState) {
          mount.idbPersistState = setTimeout(startPersist, 0);
        } else if (mount.idbPersistState === 'idb') {
          mount.idbPersistState = 'again';
        }
      },
  mount:(mount) => {
        var mnt = MEMFS.mount(mount);
        if (mount?.opts?.autoPersist) {
          mount.idbPersistState = 0;
          var memfs_node_ops = mnt.node_ops;
          mnt.node_ops = {...mnt.node_ops};
          mnt.node_ops.mknod = (parent, name, mode, dev) => {
            var node = memfs_node_ops.mknod(parent, name, mode, dev);
            node.node_ops = mnt.node_ops;
            node.idbfs_mount = mnt.mount;
            node.memfs_stream_ops = node.stream_ops;
            node.stream_ops = {...node.stream_ops};
            node.stream_ops.write = (stream, buffer, offset, length, position, canOwn) => {
              stream.node.isModified = true;
              return node.memfs_stream_ops.write(stream, buffer, offset, length, position, canOwn);
            };
            node.stream_ops.close = (stream) => {
              var n = stream.node;
              if (n.isModified) {
                IDBFS.queuePersist(n.idbfs_mount);
                n.isModified = false;
              }
              if (n.memfs_stream_ops.close) return n.memfs_stream_ops.close(stream);
            };
            IDBFS.queuePersist(mnt.mount);
            return node;
          };
          mnt.node_ops.rmdir   = (...args) => (IDBFS.queuePersist(mnt.mount), memfs_node_ops.rmdir(...args));
          mnt.node_ops.symlink = (...args) => (IDBFS.queuePersist(mnt.mount), memfs_node_ops.symlink(...args));
          mnt.node_ops.unlink  = (...args) => (IDBFS.queuePersist(mnt.mount), memfs_node_ops.unlink(...args));
          mnt.node_ops.rename  = (...args) => (IDBFS.queuePersist(mnt.mount), memfs_node_ops.rename(...args));
        }
        return mnt;
      },
  syncfs:(mount, populate, callback) => {
        IDBFS.getLocalSet(mount, (err, local) => {
          if (err) return callback(err);
          IDBFS.getRemoteSet(mount, (err, remote) => {
            if (err) return callback(err);
            var src = populate ? remote : local;
            var dst = populate ? local : remote;
            IDBFS.reconcile(src, dst, callback);
          });
        });
      },
  quit:() => {
        for (var value of Object.values(IDBFS.dbs)) {
          value.close()
        }
        IDBFS.dbs = {};
      },
  getDB:(name, callback) => {
        var db = IDBFS.dbs[name];
        if (db) {
          return callback(null, db);
        }
        var req;
        try {
          req = IDBFS.indexedDB().open(name, IDBFS.DB_VERSION);
        } catch (e) {
          return callback(e);
        }
        if (!req) {
          return callback("Unable to connect to IndexedDB");
        }
        req.onupgradeneeded = (e) => {
          var db =   (e.target.result);
          var transaction = e.target.transaction;
          var fileStore;
          if (db.objectStoreNames.contains(IDBFS.DB_STORE_NAME)) {
            fileStore = transaction.objectStore(IDBFS.DB_STORE_NAME);
          } else {
            fileStore = db.createObjectStore(IDBFS.DB_STORE_NAME);
          }
          if (!fileStore.indexNames.contains('timestamp')) {
            fileStore.createIndex('timestamp', 'timestamp', { unique: false });
          }
        };
        req.onsuccess = () => {
          db =   (req.result);
          IDBFS.dbs[name] = db;
          callback(null, db);
        };
        req.onerror = (e) => {
          callback(e.target.error);
          e.preventDefault();
        };
      },
  getLocalSet:(mount, callback) => {
        var entries = {};
        function isRealDir(p) {
          return p !== '.' && p !== '..';
        };
        function toAbsolute(root) {
          return (p) => PATH.join2(root, p);
        };
        var check = FS.readdir(mount.mountpoint).filter(isRealDir).map(toAbsolute(mount.mountpoint));
        while (check.length) {
          var path = check.pop();
          var stat;
          try {
            stat = FS.stat(path);
          } catch (e) {
            return callback(e);
          }
          if (FS.isDir(stat.mode)) {
            check.push(...FS.readdir(path).filter(isRealDir).map(toAbsolute(path)));
          }
          entries[path] = { 'timestamp': stat.mtime };
        }
        return callback(null, { type: 'local', entries: entries });
      },
  getRemoteSet:(mount, callback) => {
        var entries = {};
        IDBFS.getDB(mount.mountpoint, (err, db) => {
          if (err) return callback(err);
          try {
            var transaction = db.transaction([IDBFS.DB_STORE_NAME], 'readonly');
            transaction.onerror = (e) => {
              callback(e.target.error);
              e.preventDefault();
            };
            var store = transaction.objectStore(IDBFS.DB_STORE_NAME);
            var index = store.index('timestamp');
            index.openKeyCursor().onsuccess = (event) => {
              var cursor = event.target.result;
              if (!cursor) {
                return callback(null, { type: 'remote', db, entries });
              }
              entries[cursor.primaryKey] = { 'timestamp': cursor.key };
              cursor.continue();
            };
          } catch (e) {
            return callback(e);
          }
        });
      },
  loadLocalEntry:(path, callback) => {
        var stat, node;
        try {
          var lookup = FS.lookupPath(path);
          node = lookup.node;
          stat = FS.stat(path);
        } catch (e) {
          return callback(e);
        }
        if (FS.isDir(stat.mode)) {
          return callback(null, { 'timestamp': stat.mtime, 'mode': stat.mode });
        } else if (FS.isFile(stat.mode)) {
          node.contents = MEMFS.getFileDataAsTypedArray(node);
          return callback(null, { 'timestamp': stat.mtime, 'mode': stat.mode, 'contents': node.contents });
        } else {
          return callback(new Error('node type not supported'));
        }
      },
  storeLocalEntry:(path, entry, callback) => {
        try {
          if (FS.isDir(entry['mode'])) {
            FS.mkdirTree(path, entry['mode']);
          } else if (FS.isFile(entry['mode'])) {
            FS.writeFile(path, entry['contents'], { canOwn: true });
          } else {
            return callback(new Error('node type not supported'));
          }
          FS.chmod(path, entry['mode']);
          FS.utime(path, entry['timestamp'], entry['timestamp']);
        } catch (e) {
          return callback(e);
        }
        callback(null);
      },
  removeLocalEntry:(path, callback) => {
        try {
          var stat = FS.stat(path);
          if (FS.isDir(stat.mode)) {
            FS.rmdir(path);
          } else if (FS.isFile(stat.mode)) {
            FS.unlink(path);
          }
        } catch (e) {
          return callback(e);
        }
        callback(null);
      },
  loadRemoteEntry:(store, path, callback) => {
        var req = store.get(path);
        req.onsuccess = (event) => callback(null, event.target.result);
        req.onerror = (e) => {
          callback(e.target.error);
          e.preventDefault();
        };
      },
  storeRemoteEntry:(store, path, entry, callback) => {
        try {
          var req = store.put(entry, path);
        } catch (e) {
          callback(e);
          return;
        }
        req.onsuccess = (event) => callback();
        req.onerror = (e) => {
          callback(e.target.error);
          e.preventDefault();
        };
      },
  removeRemoteEntry:(store, path, callback) => {
        var req = store.delete(path);
        req.onsuccess = (event) => callback();
        req.onerror = (e) => {
          callback(e.target.error);
          e.preventDefault();
        };
      },
  reconcile:(src, dst, callback) => {
        var total = 0;
        var create = [];
        for (var [key, e] of Object.entries(src.entries)) {
          var e2 = dst.entries[key];
          if (!e2 || e['timestamp'].getTime() != e2['timestamp'].getTime()) {
            create.push(key);
            total++;
          }
        }
        var remove = [];
        for (var key of Object.keys(dst.entries)) {
          if (!src.entries[key]) {
            remove.push(key);
            total++;
          }
        }
        if (!total) {
          return callback(null);
        }
        var errored = false;
        var db = src.type === 'remote' ? src.db : dst.db;
        var transaction = db.transaction([IDBFS.DB_STORE_NAME], 'readwrite');
        var store = transaction.objectStore(IDBFS.DB_STORE_NAME);
        function done(err) {
          if (err && !errored) {
            errored = true;
            return callback(err);
          }
        };
        transaction.onerror = transaction.onabort = (e) => {
          done(e.target.error);
          e.preventDefault();
        };
        transaction.oncomplete = (e) => {
          if (!errored) {
            callback(null);
          }
        };
        for (const path of create.sort()) {
          if (dst.type === 'local') {
            IDBFS.loadRemoteEntry(store, path, (err, entry) => {
              if (err) return done(err);
              IDBFS.storeLocalEntry(path, entry, done);
            });
          } else {
            IDBFS.loadLocalEntry(path, (err, entry) => {
              if (err) return done(err);
              IDBFS.storeRemoteEntry(store, path, entry, done);
            });
          }
        }
        for (var path of remove.sort().reverse()) {
          if (dst.type === 'local') {
            IDBFS.removeLocalEntry(path, done);
          } else {
            IDBFS.removeRemoteEntry(store, path, done);
          }
        }
      },
  };
  var asyncLoad = async (url) => {
      var arrayBuffer = await readAsync(url);
      return new Uint8Array(arrayBuffer);
    };
  var FS_createDataFile = (...args) => FS.createDataFile(...args);
  var getUniqueRunDependency = (id) => {
      return id;
    };
  var preloadPlugins = [];
  var FS_handledByPreloadPlugin = async (byteArray, fullname) => {
      if (typeof Browser != 'undefined') Browser.init();
      for (var plugin of preloadPlugins) {
        if (plugin['canHandle'](fullname)) {
          return plugin['handle'](byteArray, fullname);
        }
      }
      return byteArray;
    };
  var FS_preloadFile = async (parent, name, url, canRead, canWrite, dontCreateFile, canOwn, preFinish) => {
      var fullname = name ? PATH_FS.resolve(PATH.join2(parent, name)) : parent;
      var dep = getUniqueRunDependency(`cp ${fullname}`);
      addRunDependency(dep);
      try {
        var byteArray = url;
        if (typeof url == 'string') {
          byteArray = await asyncLoad(url);
        }
        byteArray = await FS_handledByPreloadPlugin(byteArray, fullname);
        preFinish?.();
        if (!dontCreateFile) {
          FS_createDataFile(parent, name, byteArray, canRead, canWrite, canOwn);
        }
      } finally {
        removeRunDependency(dep);
      }
    };
  var FS_createPreloadedFile = (parent, name, url, canRead, canWrite, onload, onerror, dontCreateFile, canOwn, preFinish) => {
      FS_preloadFile(parent, name, url, canRead, canWrite, dontCreateFile, canOwn, preFinish).then(onload).catch(onerror);
    };
  var FS = {
  root:null,
  mounts:[],
  devices:{
  },
  streams:[],
  nextInode:1,
  nameTable:null,
  currentPath:"/",
  initialized:false,
  ignorePermissions:true,
  filesystems:null,
  syncFSRequests:0,
  readFiles:{
  },
  ErrnoError:class {
        name = 'ErrnoError';
        constructor(errno) {
          this.errno = errno;
        }
      },
  FSStream:class {
        shared = {};
        get object() {
          return this.node;
        }
        set object(val) {
          this.node = val;
        }
        get isRead() {
          return (this.flags & 2097155) !== 1;
        }
        get isWrite() {
          return (this.flags & 2097155) !== 0;
        }
        get isAppend() {
          return (this.flags & 1024);
        }
        get flags() {
          return this.shared.flags;
        }
        set flags(val) {
          this.shared.flags = val;
        }
        get position() {
          return this.shared.position;
        }
        set position(val) {
          this.shared.position = val;
        }
      },
  FSNode:class {
        node_ops = {};
        stream_ops = {};
        readMode = 292 | 73;
        writeMode = 146;
        mounted = null;
        constructor(parent, name, mode, rdev) {
          if (!parent) {
            parent = this;
          }
          this.parent = parent;
          this.mount = parent.mount;
          this.id = FS.nextInode++;
          this.name = name;
          this.mode = mode;
          this.rdev = rdev;
          this.atime = this.mtime = this.ctime = Date.now();
        }
        get read() {
          return (this.mode & this.readMode) === this.readMode;
        }
        set read(val) {
          val ? this.mode |= this.readMode : this.mode &= ~this.readMode;
        }
        get write() {
          return (this.mode & this.writeMode) === this.writeMode;
        }
        set write(val) {
          val ? this.mode |= this.writeMode : this.mode &= ~this.writeMode;
        }
        get isFolder() {
          return FS.isDir(this.mode);
        }
        get isDevice() {
          return FS.isChrdev(this.mode);
        }
      },
  lookupPath(path, opts = {}) {
        if (!path) {
          throw new FS.ErrnoError(44);
        }
        opts.follow_mount ??= true
        if (!PATH.isAbs(path)) {
          path = FS.cwd() + '/' + path;
        }
        linkloop: for (var nlinks = 0; nlinks < 40; nlinks++) {
          var parts = path.split('/').filter((p) => !!p);
          var current = FS.root;
          var current_path = '/';
          for (var i = 0; i < parts.length; i++) {
            var islast = (i === parts.length-1);
            if (islast && opts.parent) {
              break;
            }
            if (parts[i] === '.') {
              continue;
            }
            if (parts[i] === '..') {
              current_path = PATH.dirname(current_path);
              if (FS.isRoot(current)) {
                path = current_path + '/' + parts.slice(i + 1).join('/');
                nlinks--;
                continue linkloop;
              } else {
                current = current.parent;
              }
              continue;
            }
            current_path = PATH.join2(current_path, parts[i]);
            try {
              current = FS.lookupNode(current, parts[i]);
            } catch (e) {
              if ((e?.errno === 44) && islast && opts.noent_okay) {
                return { path: current_path };
              }
              throw e;
            }
            if (FS.isMountpoint(current) && (!islast || opts.follow_mount)) {
              current = current.mounted.root;
            }
            if (FS.isLink(current.mode) && (!islast || opts.follow)) {
              if (!current.node_ops.readlink) {
                throw new FS.ErrnoError(52);
              }
              var link = current.node_ops.readlink(current);
              if (!PATH.isAbs(link)) {
                link = PATH.dirname(current_path) + '/' + link;
              }
              path = link + '/' + parts.slice(i + 1).join('/');
              continue linkloop;
            }
          }
          return { path: current_path, node: current };
        }
        throw new FS.ErrnoError(32);
      },
  getPath(node) {
        var path;
        while (true) {
          if (FS.isRoot(node)) {
            var mount = node.mount.mountpoint;
            if (!path) return mount;
            return mount[mount.length-1] !== '/' ? `${mount}/${path}` : mount + path;
          }
          path = path ? `${node.name}/${path}` : node.name;
          node = node.parent;
        }
      },
  hashName(parentid, name) {
        var hash = 0;
        for (var i = 0; i < name.length; i++) {
          hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
        }
        return ((parentid + hash) >>> 0) % FS.nameTable.length;
      },
  hashAddNode(node) {
        var hash = FS.hashName(node.parent.id, node.name);
        node.name_next = FS.nameTable[hash];
        FS.nameTable[hash] = node;
      },
  hashRemoveNode(node) {
        var hash = FS.hashName(node.parent.id, node.name);
        if (FS.nameTable[hash] === node) {
          FS.nameTable[hash] = node.name_next;
        } else {
          var current = FS.nameTable[hash];
          while (current) {
            if (current.name_next === node) {
              current.name_next = node.name_next;
              break;
            }
            current = current.name_next;
          }
        }
      },
  lookupNode(parent, name) {
        var errCode = FS.mayLookup(parent);
        if (errCode) {
          throw new FS.ErrnoError(errCode);
        }
        var hash = FS.hashName(parent.id, name);
        for (var node = FS.nameTable[hash]; node; node = node.name_next) {
          var nodeName = node.name;
          if (node.parent.id === parent.id && nodeName === name) {
            return node;
          }
        }
        return FS.lookup(parent, name);
      },
  createNode(parent, name, mode, rdev) {
        var node = new FS.FSNode(parent, name, mode, rdev);
        FS.hashAddNode(node);
        return node;
      },
  destroyNode(node) {
        FS.hashRemoveNode(node);
      },
  isRoot(node) {
        return node === node.parent;
      },
  isMountpoint(node) {
        return !!node.mounted;
      },
  isFile(mode) {
        return (mode & 61440) === 32768;
      },
  isDir(mode) {
        return (mode & 61440) === 16384;
      },
  isLink(mode) {
        return (mode & 61440) === 40960;
      },
  isChrdev(mode) {
        return (mode & 61440) === 8192;
      },
  isBlkdev(mode) {
        return (mode & 61440) === 24576;
      },
  isFIFO(mode) {
        return (mode & 61440) === 4096;
      },
  isSocket(mode) {
        return (mode & 49152) === 49152;
      },
  flagsToPermissionString(flag) {
        var perms = ['r', 'w', 'rw'][flag & 3];
        if ((flag & 512)) {
          perms += 'w';
        }
        return perms;
      },
  nodePermissions(node, perms) {
        if (FS.ignorePermissions) {
          return 0;
        }
        if (perms.includes('r') && !(node.mode & 292)) {
          return 2;
        } else if (perms.includes('w') && !(node.mode & 146)) {
          return 2;
        } else if (perms.includes('x') && !(node.mode & 73)) {
          return 2;
        }
        return 0;
      },
  mayLookup(dir) {
        if (!FS.isDir(dir.mode)) return 54;
        var errCode = FS.nodePermissions(dir, 'x');
        if (errCode) return errCode;
        if (!dir.node_ops.lookup) return 2;
        return 0;
      },
  mayCreate(dir, name) {
        if (!FS.isDir(dir.mode)) {
          return 54;
        }
        try {
          var node = FS.lookupNode(dir, name);
          return 20;
        } catch (e) {
        }
        return FS.nodePermissions(dir, 'wx');
      },
  mayDelete(dir, name, isdir) {
        var node;
        try {
          node = FS.lookupNode(dir, name);
        } catch (e) {
          return e.errno;
        }
        var errCode = FS.nodePermissions(dir, 'wx');
        if (errCode) {
          return errCode;
        }
        if (isdir) {
          if (!FS.isDir(node.mode)) {
            return 54;
          }
          if (FS.isRoot(node) || FS.getPath(node) === FS.cwd()) {
            return 10;
          }
        } else {
          if (FS.isDir(node.mode)) {
            return 31;
          }
        }
        return 0;
      },
  mayOpen(node, flags) {
        if (!node) {
          return 44;
        }
        if (FS.isLink(node.mode)) {
          return 32;
        } else if (FS.isDir(node.mode)) {
          if (FS.flagsToPermissionString(flags) !== 'r'
              || (flags & (512 | 64))) {
            return 31;
          }
        }
        return FS.nodePermissions(node, FS.flagsToPermissionString(flags));
      },
  checkOpExists(op, err) {
        if (!op) {
          throw new FS.ErrnoError(err);
        }
        return op;
      },
  MAX_OPEN_FDS:4096,
  nextfd() {
        for (var fd = 0; fd <= FS.MAX_OPEN_FDS; fd++) {
          if (!FS.streams[fd]) {
            return fd;
          }
        }
        throw new FS.ErrnoError(33);
      },
  getStreamChecked(fd) {
        var stream = FS.getStream(fd);
        if (!stream) {
          throw new FS.ErrnoError(8);
        }
        return stream;
      },
  getStream:(fd) => FS.streams[fd],
  createStream(stream, fd = -1) {
        stream = Object.assign(new FS.FSStream(), stream);
        if (fd == -1) {
          fd = FS.nextfd();
        }
        stream.fd = fd;
        FS.streams[fd] = stream;
        return stream;
      },
  closeStream(fd) {
        FS.streams[fd] = null;
      },
  dupStream(origStream, fd = -1) {
        var stream = FS.createStream(origStream, fd);
        stream.stream_ops?.dup?.(stream);
        return stream;
      },
  doSetAttr(stream, node, attr) {
        var setattr = stream?.stream_ops.setattr;
        var arg = setattr ? stream : node;
        setattr ??= node.node_ops.setattr;
        FS.checkOpExists(setattr, 63)
        setattr(arg, attr);
      },
  chrdev_stream_ops:{
  open(stream) {
          var device = FS.getDevice(stream.node.rdev);
          stream.stream_ops = device.stream_ops;
          stream.stream_ops.open?.(stream);
        },
  llseek() {
          throw new FS.ErrnoError(70);
        },
  },
  major:(dev) => ((dev) >> 8),
  minor:(dev) => ((dev) & 0xff),
  makedev:(ma, mi) => ((ma) << 8 | (mi)),
  registerDevice(dev, ops) {
        FS.devices[dev] = { stream_ops: ops };
      },
  getDevice:(dev) => FS.devices[dev],
  getMounts(mount) {
        var mounts = [];
        var check = [mount];
        while (check.length) {
          var m = check.pop();
          mounts.push(m);
          check.push(...m.mounts);
        }
        return mounts;
      },
  syncfs(populate, callback) {
        if (typeof populate == 'function') {
          callback = populate;
          populate = false;
        }
        FS.syncFSRequests++;
        if (FS.syncFSRequests > 1) {
          err(`warning: ${FS.syncFSRequests} FS.syncfs operations in flight at once, probably just doing extra work`);
        }
        var mounts = FS.getMounts(FS.root.mount);
        var completed = 0;
        function doCallback(errCode) {
          FS.syncFSRequests--;
          return callback(errCode);
        }
        function done(errCode) {
          if (errCode) {
            if (!done.errored) {
              done.errored = true;
              return doCallback(errCode);
            }
            return;
          }
          if (++completed >= mounts.length) {
            doCallback(null);
          }
        };
        for (var mount of mounts) {
          if (mount.type.syncfs) {
            mount.type.syncfs(mount, populate, done);
          } else {
            done(null);
          }
        }
      },
  mount(type, opts, mountpoint) {
        var root = mountpoint === '/';
        var pseudo = !mountpoint;
        var node;
        if (root && FS.root) {
          throw new FS.ErrnoError(10);
        } else if (!root && !pseudo) {
          var lookup = FS.lookupPath(mountpoint, { follow_mount: false });
          mountpoint = lookup.path;
          node = lookup.node;
          if (FS.isMountpoint(node)) {
            throw new FS.ErrnoError(10);
          }
          if (!FS.isDir(node.mode)) {
            throw new FS.ErrnoError(54);
          }
        }
        var mount = {
          type,
          opts,
          mountpoint,
          mounts: []
        };
        var mountRoot = type.mount(mount);
        mountRoot.mount = mount;
        mount.root = mountRoot;
        if (root) {
          FS.root = mountRoot;
        } else if (node) {
          node.mounted = mount;
          if (node.mount) {
            node.mount.mounts.push(mount);
          }
        }
        return mountRoot;
      },
  unmount(mountpoint) {
        var lookup = FS.lookupPath(mountpoint, { follow_mount: false });
        if (!FS.isMountpoint(lookup.node)) {
          throw new FS.ErrnoError(28);
        }
        var node = lookup.node;
        var mount = node.mounted;
        var mounts = FS.getMounts(mount);
        for (var [hash, current] of Object.entries(FS.nameTable)) {
          while (current) {
            var next = current.name_next;
            if (mounts.includes(current.mount)) {
              FS.destroyNode(current);
            }
            current = next;
          }
        }
        node.mounted = null;
        var idx = node.mount.mounts.indexOf(mount);
        node.mount.mounts.splice(idx, 1);
      },
  lookup(parent, name) {
        return parent.node_ops.lookup(parent, name);
      },
  mknod(path, mode, dev) {
        var lookup = FS.lookupPath(path, { parent: true });
        var parent = lookup.node;
        var name = PATH.basename(path);
        if (!name) {
          throw new FS.ErrnoError(28);
        }
        if (name === '.' || name === '..') {
          throw new FS.ErrnoError(20);
        }
        var errCode = FS.mayCreate(parent, name);
        if (errCode) {
          throw new FS.ErrnoError(errCode);
        }
        if (!parent.node_ops.mknod) {
          throw new FS.ErrnoError(63);
        }
        return parent.node_ops.mknod(parent, name, mode, dev);
      },
  statfs(path) {
        return FS.statfsNode(FS.lookupPath(path, {follow: true}).node);
      },
  statfsStream(stream) {
        return FS.statfsNode(stream.node);
      },
  statfsNode(node) {
        var rtn = {
          bsize: 4096,
          frsize: 4096,
          blocks: 1e6,
          bfree: 5e5,
          bavail: 5e5,
          files: FS.nextInode,
          ffree: FS.nextInode - 1,
          fsid: 42,
          flags: 2,
          namelen: 255,
        };
        if (node.node_ops.statfs) {
          Object.assign(rtn, node.node_ops.statfs(node.mount.opts.root));
        }
        return rtn;
      },
  create(path, mode = 0o666) {
        mode &= 4095;
        mode |= 32768;
        return FS.mknod(path, mode, 0);
      },
  mkdir(path, mode = 0o777) {
        mode &= 511 | 512;
        mode |= 16384;
        return FS.mknod(path, mode, 0);
      },
  mkdirTree(path, mode) {
        var dirs = path.split('/');
        var d = '';
        for (var dir of dirs) {
          if (!dir) continue;
          if (d || PATH.isAbs(path)) d += '/';
          d += dir;
          try {
            FS.mkdir(d, mode);
          } catch(e) {
            if (e.errno != 20) throw e;
          }
        }
      },
  mkdev(path, mode, dev) {
        if (typeof dev == 'undefined') {
          dev = mode;
          mode = 0o666;
        }
        mode |= 8192;
        return FS.mknod(path, mode, dev);
      },
  symlink(oldpath, newpath) {
        if (!PATH_FS.resolve(oldpath)) {
          throw new FS.ErrnoError(44);
        }
        var lookup = FS.lookupPath(newpath, { parent: true });
        var parent = lookup.node;
        if (!parent) {
          throw new FS.ErrnoError(44);
        }
        var newname = PATH.basename(newpath);
        var errCode = FS.mayCreate(parent, newname);
        if (errCode) {
          throw new FS.ErrnoError(errCode);
        }
        if (!parent.node_ops.symlink) {
          throw new FS.ErrnoError(63);
        }
        return parent.node_ops.symlink(parent, newname, oldpath);
      },
  rename(old_path, new_path) {
        var old_dirname = PATH.dirname(old_path);
        var new_dirname = PATH.dirname(new_path);
        var old_name = PATH.basename(old_path);
        var new_name = PATH.basename(new_path);
        var lookup, old_dir, new_dir;
        lookup = FS.lookupPath(old_path, { parent: true });
        old_dir = lookup.node;
        lookup = FS.lookupPath(new_path, { parent: true });
        new_dir = lookup.node;
        if (!old_dir || !new_dir) throw new FS.ErrnoError(44);
        if (old_dir.mount !== new_dir.mount) {
          throw new FS.ErrnoError(75);
        }
        var old_node = FS.lookupNode(old_dir, old_name);
        var relative = PATH_FS.relative(old_path, new_dirname);
        if (relative.charAt(0) !== '.') {
          throw new FS.ErrnoError(28);
        }
        relative = PATH_FS.relative(new_path, old_dirname);
        if (relative.charAt(0) !== '.') {
          throw new FS.ErrnoError(55);
        }
        var new_node;
        try {
          new_node = FS.lookupNode(new_dir, new_name);
        } catch (e) {
        }
        if (old_node === new_node) {
          return;
        }
        var isdir = FS.isDir(old_node.mode);
        var errCode = FS.mayDelete(old_dir, old_name, isdir);
        if (errCode) {
          throw new FS.ErrnoError(errCode);
        }
        errCode = new_node ?
          FS.mayDelete(new_dir, new_name, isdir) :
          FS.mayCreate(new_dir, new_name);
        if (errCode) {
          throw new FS.ErrnoError(errCode);
        }
        if (!old_dir.node_ops.rename) {
          throw new FS.ErrnoError(63);
        }
        if (FS.isMountpoint(old_node) || (new_node && FS.isMountpoint(new_node))) {
          throw new FS.ErrnoError(10);
        }
        if (new_dir !== old_dir) {
          errCode = FS.nodePermissions(old_dir, 'w');
          if (errCode) {
            throw new FS.ErrnoError(errCode);
          }
        }
        FS.hashRemoveNode(old_node);
        try {
          old_dir.node_ops.rename(old_node, new_dir, new_name);
          old_node.parent = new_dir;
        } catch (e) {
          throw e;
        } finally {
          FS.hashAddNode(old_node);
        }
      },
  rmdir(path) {
        var lookup = FS.lookupPath(path, { parent: true });
        var parent = lookup.node;
        var name = PATH.basename(path);
        var node = FS.lookupNode(parent, name);
        var errCode = FS.mayDelete(parent, name, true);
        if (errCode) {
          throw new FS.ErrnoError(errCode);
        }
        if (!parent.node_ops.rmdir) {
          throw new FS.ErrnoError(63);
        }
        if (FS.isMountpoint(node)) {
          throw new FS.ErrnoError(10);
        }
        parent.node_ops.rmdir(parent, name);
        FS.destroyNode(node);
      },
  readdir(path) {
        var lookup = FS.lookupPath(path, { follow: true });
        var node = lookup.node;
        var readdir = FS.checkOpExists(node.node_ops.readdir, 54);
        return readdir(node);
      },
  unlink(path) {
        var lookup = FS.lookupPath(path, { parent: true });
        var parent = lookup.node;
        if (!parent) {
          throw new FS.ErrnoError(44);
        }
        var name = PATH.basename(path);
        var node = FS.lookupNode(parent, name);
        var errCode = FS.mayDelete(parent, name, false);
        if (errCode) {
          throw new FS.ErrnoError(errCode);
        }
        if (!parent.node_ops.unlink) {
          throw new FS.ErrnoError(63);
        }
        if (FS.isMountpoint(node)) {
          throw new FS.ErrnoError(10);
        }
        parent.node_ops.unlink(parent, name);
        FS.destroyNode(node);
      },
  readlink(path) {
        var lookup = FS.lookupPath(path);
        var link = lookup.node;
        if (!link) {
          throw new FS.ErrnoError(44);
        }
        if (!link.node_ops.readlink) {
          throw new FS.ErrnoError(28);
        }
        return link.node_ops.readlink(link);
      },
  stat(path, dontFollow) {
        var lookup = FS.lookupPath(path, { follow: !dontFollow });
        var node = lookup.node;
        var getattr = FS.checkOpExists(node.node_ops.getattr, 63);
        return getattr(node);
      },
  fstat(fd) {
        var stream = FS.getStreamChecked(fd);
        var node = stream.node;
        var getattr = stream.stream_ops.getattr;
        var arg = getattr ? stream : node;
        getattr ??= node.node_ops.getattr;
        FS.checkOpExists(getattr, 63)
        return getattr(arg);
      },
  lstat(path) {
        return FS.stat(path, true);
      },
  doChmod(stream, node, mode, dontFollow) {
        FS.doSetAttr(stream, node, {
          mode: (mode & 4095) | (node.mode & ~4095),
          ctime: Date.now(),
          dontFollow
        });
      },
  chmod(path, mode, dontFollow) {
        var node;
        if (typeof path == 'string') {
          var lookup = FS.lookupPath(path, { follow: !dontFollow });
          node = lookup.node;
        } else {
          node = path;
        }
        FS.doChmod(null, node, mode, dontFollow);
      },
  lchmod(path, mode) {
        FS.chmod(path, mode, true);
      },
  fchmod(fd, mode) {
        var stream = FS.getStreamChecked(fd);
        FS.doChmod(stream, stream.node, mode, false);
      },
  doChown(stream, node, dontFollow) {
        FS.doSetAttr(stream, node, {
          timestamp: Date.now(),
          dontFollow
        });
      },
  chown(path, uid, gid, dontFollow) {
        var node;
        if (typeof path == 'string') {
          var lookup = FS.lookupPath(path, { follow: !dontFollow });
          node = lookup.node;
        } else {
          node = path;
        }
        FS.doChown(null, node, dontFollow);
      },
  lchown(path, uid, gid) {
        FS.chown(path, uid, gid, true);
      },
  fchown(fd, uid, gid) {
        var stream = FS.getStreamChecked(fd);
        FS.doChown(stream, stream.node, false);
      },
  doTruncate(stream, node, len) {
        if (FS.isDir(node.mode)) {
          throw new FS.ErrnoError(31);
        }
        if (!FS.isFile(node.mode)) {
          throw new FS.ErrnoError(28);
        }
        var errCode = FS.nodePermissions(node, 'w');
        if (errCode) {
          throw new FS.ErrnoError(errCode);
        }
        FS.doSetAttr(stream, node, {
          size: len,
          timestamp: Date.now()
        });
      },
  truncate(path, len) {
        if (len < 0) {
          throw new FS.ErrnoError(28);
        }
        var node;
        if (typeof path == 'string') {
          var lookup = FS.lookupPath(path, { follow: true });
          node = lookup.node;
        } else {
          node = path;
        }
        FS.doTruncate(null, node, len);
      },
  ftruncate(fd, len) {
        var stream = FS.getStreamChecked(fd);
        if (len < 0 || (stream.flags & 2097155) === 0) {
          throw new FS.ErrnoError(28);
        }
        FS.doTruncate(stream, stream.node, len);
      },
  utime(path, atime, mtime) {
        var lookup = FS.lookupPath(path, { follow: true });
        var node = lookup.node;
        var setattr = FS.checkOpExists(node.node_ops.setattr, 63);
        setattr(node, {
          atime: atime,
          mtime: mtime
        });
      },
  open(path, flags, mode = 0o666) {
        if (path === "") {
          throw new FS.ErrnoError(44);
        }
        flags = typeof flags == 'string' ? FS_modeStringToFlags(flags) : flags;
        if ((flags & 64)) {
          mode = (mode & 4095) | 32768;
        } else {
          mode = 0;
        }
        var node;
        var isDirPath;
        if (typeof path == 'object') {
          node = path;
        } else {
          isDirPath = path.endsWith("/");
          var lookup = FS.lookupPath(path, {
            follow: !(flags & 131072),
            noent_okay: true
          });
          node = lookup.node;
          path = lookup.path;
        }
        var created = false;
        if ((flags & 64)) {
          if (node) {
            if ((flags & 128)) {
              throw new FS.ErrnoError(20);
            }
          } else if (isDirPath) {
            throw new FS.ErrnoError(31);
          } else {
            node = FS.mknod(path, mode | 0o777, 0);
            created = true;
          }
        }
        if (!node) {
          throw new FS.ErrnoError(44);
        }
        if (FS.isChrdev(node.mode)) {
          flags &= ~512;
        }
        if ((flags & 65536) && !FS.isDir(node.mode)) {
          throw new FS.ErrnoError(54);
        }
        if (!created) {
          var errCode = FS.mayOpen(node, flags);
          if (errCode) {
            throw new FS.ErrnoError(errCode);
          }
        }
        if ((flags & 512) && !created) {
          FS.truncate(node, 0);
        }
        flags &= ~(128 | 512 | 131072);
        var stream = FS.createStream({
          node,
          path: FS.getPath(node),
          flags,
          seekable: true,
          position: 0,
          stream_ops: node.stream_ops,
          ungotten: [],
          error: false
        });
        if (stream.stream_ops.open) {
          stream.stream_ops.open(stream);
        }
        if (created) {
          FS.chmod(node, mode & 0o777);
        }
        if (Module['logReadFiles'] && !(flags & 1)) {
          if (!(path in FS.readFiles)) {
            FS.readFiles[path] = 1;
          }
        }
        return stream;
      },
  close(stream) {
        if (FS.isClosed(stream)) {
          throw new FS.ErrnoError(8);
        }
        if (stream.getdents) stream.getdents = null;
        try {
          if (stream.stream_ops.close) {
            stream.stream_ops.close(stream);
          }
        } catch (e) {
          throw e;
        } finally {
          FS.closeStream(stream.fd);
        }
        stream.fd = null;
      },
  isClosed(stream) {
        return stream.fd === null;
      },
  llseek(stream, offset, whence) {
        if (FS.isClosed(stream)) {
          throw new FS.ErrnoError(8);
        }
        if (!stream.seekable || !stream.stream_ops.llseek) {
          throw new FS.ErrnoError(70);
        }
        if (whence != 0 && whence != 1 && whence != 2) {
          throw new FS.ErrnoError(28);
        }
        stream.position = stream.stream_ops.llseek(stream, offset, whence);
        stream.ungotten = [];
        return stream.position;
      },
  read(stream, buffer, offset, length, position) {
        if (length < 0 || position < 0) {
          throw new FS.ErrnoError(28);
        }
        if (FS.isClosed(stream)) {
          throw new FS.ErrnoError(8);
        }
        if ((stream.flags & 2097155) === 1) {
          throw new FS.ErrnoError(8);
        }
        if (FS.isDir(stream.node.mode)) {
          throw new FS.ErrnoError(31);
        }
        if (!stream.stream_ops.read) {
          throw new FS.ErrnoError(28);
        }
        var seeking = typeof position != 'undefined';
        if (!seeking) {
          position = stream.position;
        } else if (!stream.seekable) {
          throw new FS.ErrnoError(70);
        }
        var bytesRead = stream.stream_ops.read(stream, buffer, offset, length, position);
        if (!seeking) stream.position += bytesRead;
        return bytesRead;
      },
  write(stream, buffer, offset, length, position, canOwn) {
        if (length < 0 || position < 0) {
          throw new FS.ErrnoError(28);
        }
        if (FS.isClosed(stream)) {
          throw new FS.ErrnoError(8);
        }
        if ((stream.flags & 2097155) === 0) {
          throw new FS.ErrnoError(8);
        }
        if (FS.isDir(stream.node.mode)) {
          throw new FS.ErrnoError(31);
        }
        if (!stream.stream_ops.write) {
          throw new FS.ErrnoError(28);
        }
        if (stream.seekable && stream.flags & 1024) {
          FS.llseek(stream, 0, 2);
        }
        var seeking = typeof position != 'undefined';
        if (!seeking) {
          position = stream.position;
        } else if (!stream.seekable) {
          throw new FS.ErrnoError(70);
        }
        var bytesWritten = stream.stream_ops.write(stream, buffer, offset, length, position, canOwn);
        if (!seeking) stream.position += bytesWritten;
        return bytesWritten;
      },
  mmap(stream, length, position, prot, flags) {
        if ((prot & 2) !== 0
            && (flags & 2) === 0
            && (stream.flags & 2097155) !== 2) {
          throw new FS.ErrnoError(2);
        }
        if ((stream.flags & 2097155) === 1) {
          throw new FS.ErrnoError(2);
        }
        if (!stream.stream_ops.mmap) {
          throw new FS.ErrnoError(43);
        }
        if (!length) {
          throw new FS.ErrnoError(28);
        }
        return stream.stream_ops.mmap(stream, length, position, prot, flags);
      },
  msync(stream, buffer, offset, length, mmapFlags) {
        if (!stream.stream_ops.msync) {
          return 0;
        }
        return stream.stream_ops.msync(stream, buffer, offset, length, mmapFlags);
      },
  ioctl(stream, cmd, arg) {
        if (!stream.stream_ops.ioctl) {
          throw new FS.ErrnoError(59);
        }
        return stream.stream_ops.ioctl(stream, cmd, arg);
      },
  readFile(path, opts = {}) {
        opts.flags = opts.flags || 0;
        opts.encoding = opts.encoding || 'binary';
        if (opts.encoding !== 'utf8' && opts.encoding !== 'binary') {
          abort(`Invalid encoding type "${opts.encoding}"`);
        }
        var stream = FS.open(path, opts.flags);
        var stat = FS.stat(path);
        var length = stat.size;
        var buf = new Uint8Array(length);
        FS.read(stream, buf, 0, length, 0);
        if (opts.encoding === 'utf8') {
          buf = UTF8ArrayToString(buf);
        }
        FS.close(stream);
        return buf;
      },
  writeFile(path, data, opts = {}) {
        opts.flags = opts.flags || 577;
        var stream = FS.open(path, opts.flags, opts.mode);
        if (typeof data == 'string') {
          data = new Uint8Array(intArrayFromString(data, true));
        }
        if (ArrayBuffer.isView(data)) {
          FS.write(stream, data, 0, data.byteLength, undefined, opts.canOwn);
        } else {
          abort('Unsupported data type');
        }
        FS.close(stream);
      },
  cwd:() => FS.currentPath,
  chdir(path) {
        var lookup = FS.lookupPath(path, { follow: true });
        if (lookup.node === null) {
          throw new FS.ErrnoError(44);
        }
        if (!FS.isDir(lookup.node.mode)) {
          throw new FS.ErrnoError(54);
        }
        var errCode = FS.nodePermissions(lookup.node, 'x');
        if (errCode) {
          throw new FS.ErrnoError(errCode);
        }
        FS.currentPath = lookup.path;
      },
  createDefaultDirectories() {
        FS.mkdir('/tmp');
        FS.mkdir('/home');
        FS.mkdir('/home/web_user');
      },
  createDefaultDevices() {
        FS.mkdir('/dev');
        FS.registerDevice(FS.makedev(1, 3), {
          read: () => 0,
          write: (stream, buffer, offset, length, pos) => length,
          llseek: () => 0,
        });
        FS.mkdev('/dev/null', FS.makedev(1, 3));
        TTY.register(FS.makedev(5, 0), TTY.default_tty_ops);
        TTY.register(FS.makedev(6, 0), TTY.default_tty1_ops);
        FS.mkdev('/dev/tty', FS.makedev(5, 0));
        FS.mkdev('/dev/tty1', FS.makedev(6, 0));
        var randomBuffer = new Uint8Array(1024), randomLeft = 0;
        var randomByte = () => {
          if (randomLeft === 0) {
            randomFill(randomBuffer);
            randomLeft = randomBuffer.byteLength;
          }
          return randomBuffer[--randomLeft];
        };
        FS.createDevice('/dev', 'random', randomByte);
        FS.createDevice('/dev', 'urandom', randomByte);
        FS.mkdir('/dev/shm');
        FS.mkdir('/dev/shm/tmp');
      },
  createSpecialDirectories() {
        FS.mkdir('/proc');
        var proc_self = FS.mkdir('/proc/self');
        FS.mkdir('/proc/self/fd');
        FS.mount({
          mount() {
            var node = FS.createNode(proc_self, 'fd', 16895, 73);
            node.stream_ops = {
              llseek: MEMFS.stream_ops.llseek,
            };
            node.node_ops = {
              lookup(parent, name) {
                var fd = +name;
                var stream = FS.getStreamChecked(fd);
                var ret = {
                  parent: null,
                  mount: { mountpoint: 'fake' },
                  node_ops: { readlink: () => stream.path },
                  id: fd + 1,
                };
                ret.parent = ret;
                return ret;
              },
              readdir() {
                return Array.from(FS.streams.entries())
                  .filter(([k, v]) => v)
                  .map(([k, v]) => k.toString());
              }
            };
            return node;
          }
        }, {}, '/proc/self/fd');
      },
  createStandardStreams(input, output, error) {
        if (input) {
          FS.createDevice('/dev', 'stdin', input);
        } else {
          FS.symlink('/dev/tty', '/dev/stdin');
        }
        if (output) {
          FS.createDevice('/dev', 'stdout', null, output);
        } else {
          FS.symlink('/dev/tty', '/dev/stdout');
        }
        if (error) {
          FS.createDevice('/dev', 'stderr', null, error);
        } else {
          FS.symlink('/dev/tty1', '/dev/stderr');
        }
        var stdin = FS.open('/dev/stdin', 0);
        var stdout = FS.open('/dev/stdout', 1);
        var stderr = FS.open('/dev/stderr', 1);
      },
  staticInit() {
        FS.nameTable = new Array(4096);
        FS.mount(MEMFS, {}, '/');
        FS.createDefaultDirectories();
        FS.createDefaultDevices();
        FS.createSpecialDirectories();
        FS.filesystems = {
          'MEMFS': MEMFS,
          'IDBFS': IDBFS,
        };
      },
  init(input, output, error) {
        FS.initialized = true;
        input ??= Module['stdin'];
        output ??= Module['stdout'];
        error ??= Module['stderr'];
        FS.createStandardStreams(input, output, error);
      },
  quit() {
        FS.initialized = false;
        for (var stream of FS.streams) {
          if (stream) {
            FS.close(stream);
          }
        }
      },
  findObject(path, dontResolveLastLink) {
        var ret = FS.analyzePath(path, dontResolveLastLink);
        if (!ret.exists) {
          return null;
        }
        return ret.object;
      },
  analyzePath(path, dontResolveLastLink) {
        try {
          var lookup = FS.lookupPath(path, { follow: !dontResolveLastLink });
          path = lookup.path;
        } catch (e) {
        }
        var ret = {
          isRoot: false, exists: false, error: 0, name: null, path: null, object: null,
          parentExists: false, parentPath: null, parentObject: null
        };
        try {
          var lookup = FS.lookupPath(path, { parent: true });
          ret.parentExists = true;
          ret.parentPath = lookup.path;
          ret.parentObject = lookup.node;
          ret.name = PATH.basename(path);
          lookup = FS.lookupPath(path, { follow: !dontResolveLastLink });
          ret.exists = true;
          ret.path = lookup.path;
          ret.object = lookup.node;
          ret.name = lookup.node.name;
          ret.isRoot = lookup.path === '/';
        } catch (e) {
          ret.error = e.errno;
        };
        return ret;
      },
  createPath(parent, path, canRead, canWrite) {
        parent = typeof parent == 'string' ? parent : FS.getPath(parent);
        var parts = path.split('/').reverse();
        while (parts.length) {
          var part = parts.pop();
          if (!part) continue;
          var current = PATH.join2(parent, part);
          try {
            FS.mkdir(current);
          } catch (e) {
            if (e.errno != 20) throw e;
          }
          parent = current;
        }
        return current;
      },
  createFile(parent, name, properties, canRead, canWrite) {
        var path = PATH.join2(typeof parent == 'string' ? parent : FS.getPath(parent), name);
        var mode = FS_getMode(canRead, canWrite);
        return FS.create(path, mode);
      },
  createDataFile(parent, name, data, canRead, canWrite, canOwn) {
        var path = name;
        if (parent) {
          parent = typeof parent == 'string' ? parent : FS.getPath(parent);
          path = name ? PATH.join2(parent, name) : parent;
        }
        var mode = FS_getMode(canRead, canWrite);
        var node = FS.create(path, mode);
        if (data) {
          if (typeof data == 'string') {
            var arr = new Array(data.length);
            for (var i = 0, len = data.length; i < len; ++i) arr[i] = data.charCodeAt(i);
            data = arr;
          }
          FS.chmod(node, mode | 146);
          var stream = FS.open(node, 577);
          FS.write(stream, data, 0, data.length, 0, canOwn);
          FS.close(stream);
          FS.chmod(node, mode);
        }
      },
  createDevice(parent, name, input, output) {
        var path = PATH.join2(typeof parent == 'string' ? parent : FS.getPath(parent), name);
        var mode = FS_getMode(!!input, !!output);
        FS.createDevice.major ??= 64;
        var dev = FS.makedev(FS.createDevice.major++, 0);
        FS.registerDevice(dev, {
          open(stream) {
            stream.seekable = false;
          },
          close(stream) {
            if (output?.buffer?.length) {
              output(10);
            }
          },
          read(stream, buffer, offset, length, pos  ) {
            var bytesRead = 0;
            for (var i = 0; i < length; i++) {
              var result;
              try {
                result = input();
              } catch (e) {
                throw new FS.ErrnoError(29);
              }
              if (result === undefined && bytesRead === 0) {
                throw new FS.ErrnoError(6);
              }
              if (result === null || result === undefined) break;
              bytesRead++;
              buffer[offset+i] = result;
            }
            if (bytesRead) {
              stream.node.atime = Date.now();
            }
            return bytesRead;
          },
          write(stream, buffer, offset, length, pos) {
            for (var i = 0; i < length; i++) {
              try {
                output(buffer[offset+i]);
              } catch (e) {
                throw new FS.ErrnoError(29);
              }
            }
            if (length) {
              stream.node.mtime = stream.node.ctime = Date.now();
            }
            return i;
          }
        });
        return FS.mkdev(path, mode, dev);
      },
  forceLoadFile(obj) {
        if (obj.isDevice || obj.isFolder || obj.link || obj.contents) return true;
        if (globalThis.XMLHttpRequest) {
          abort("Lazy loading should have been performed (contents set) in createLazyFile, but it was not. Lazy loading only works in web workers. Use --embed-file or --preload-file in emcc on the main thread.");
        } else {
          try {
            obj.contents = readBinary(obj.url);
          } catch (e) {
            throw new FS.ErrnoError(29);
          }
        }
      },
  createLazyFile(parent, name, url, canRead, canWrite) {
        class LazyUint8Array {
          lengthKnown = false;
          chunks = [];
          get(idx) {
            if (idx > this.length-1 || idx < 0) {
              return undefined;
            }
            var chunkOffset = idx % this.chunkSize;
            var chunkNum = (idx / this.chunkSize)|0;
            return this.getter(chunkNum)[chunkOffset];
          }
          setDataGetter(getter) {
            this.getter = getter;
          }
          cacheLength() {
            var xhr = new XMLHttpRequest();
            xhr.open('HEAD', url, false);
            xhr.send(null);
            if (!(xhr.status >= 200 && xhr.status < 300 || xhr.status === 304)) abort("Couldn't load " + url + ". Status: " + xhr.status);
            var datalength = Number(xhr.getResponseHeader("Content-length"));
            var header;
            var hasByteServing = (header = xhr.getResponseHeader("Accept-Ranges")) && header === "bytes";
            var usesGzip = (header = xhr.getResponseHeader("Content-Encoding")) && header === "gzip";
            var chunkSize = 1024*1024;
            if (!hasByteServing) chunkSize = datalength;
            var doXHR = (from, to) => {
              if (from > to) abort("invalid range (" + from + ", " + to + ") or no bytes requested!");
              if (to > datalength-1) abort("only " + datalength + " bytes available! programmer error!");
              var xhr = new XMLHttpRequest();
              xhr.open('GET', url, false);
              if (datalength !== chunkSize) xhr.setRequestHeader("Range", "bytes=" + from + "-" + to);
              xhr.responseType = 'arraybuffer';
              if (xhr.overrideMimeType) {
                xhr.overrideMimeType('text/plain; charset=x-user-defined');
              }
              xhr.send(null);
              if (!(xhr.status >= 200 && xhr.status < 300 || xhr.status === 304)) abort("Couldn't load " + url + ". Status: " + xhr.status);
              if (xhr.response !== undefined) {
                return new Uint8Array( (xhr.response || []));
              }
              return intArrayFromString(xhr.responseText || '', true);
            };
            var lazyArray = this;
            lazyArray.setDataGetter((chunkNum) => {
              var start = chunkNum * chunkSize;
              var end = (chunkNum+1) * chunkSize - 1;
              end = Math.min(end, datalength-1);
              if (typeof lazyArray.chunks[chunkNum] == 'undefined') {
                lazyArray.chunks[chunkNum] = doXHR(start, end);
              }
              if (typeof lazyArray.chunks[chunkNum] == 'undefined') abort('doXHR failed!');
              return lazyArray.chunks[chunkNum];
            });
            if (usesGzip || !datalength) {
              chunkSize = datalength = 1;
              datalength = this.getter(0).length;
              chunkSize = datalength;
              out("LazyFiles on gzip forces download of the whole file when length is accessed");
            }
            this._length = datalength;
            this._chunkSize = chunkSize;
            this.lengthKnown = true;
          }
          get length() {
            if (!this.lengthKnown) {
              this.cacheLength();
            }
            return this._length;
          }
          get chunkSize() {
            if (!this.lengthKnown) {
              this.cacheLength();
            }
            return this._chunkSize;
          }
        }
        if (globalThis.XMLHttpRequest) {
          if (!ENVIRONMENT_IS_WORKER) abort('Cannot do synchronous binary XHRs outside webworkers in modern browsers. Use --embed-file or --preload-file in emcc');
          var lazyArray = new LazyUint8Array();
          var properties = { isDevice: false, contents: lazyArray };
        } else {
          var properties = { isDevice: false, url: url };
        }
        var node = FS.createFile(parent, name, properties, canRead, canWrite);
        if (properties.contents) {
          node.contents = properties.contents;
        } else if (properties.url) {
          node.contents = null;
          node.url = properties.url;
        }
        Object.defineProperties(node, {
          usedBytes: {
            get: function() { return this.contents.length; }
          }
        });
        var stream_ops = {};
        for (const [key, fn] of Object.entries(node.stream_ops)) {
          stream_ops[key] = (...args) => {
            FS.forceLoadFile(node);
            return fn(...args);
          };
        }
        function writeChunks(stream, buffer, offset, length, position) {
          var contents = stream.node.contents;
          if (position >= contents.length)
            return 0;
          var size = Math.min(contents.length - position, length);
          if (contents.slice) {
            for (var i = 0; i < size; i++) {
              buffer[offset + i] = contents[position + i];
            }
          } else {
            for (var i = 0; i < size; i++) {
              buffer[offset + i] = contents.get(position + i);
            }
          }
          return size;
        }
        stream_ops.read = (stream, buffer, offset, length, position) => {
          FS.forceLoadFile(node);
          return writeChunks(stream, buffer, offset, length, position)
        };
        stream_ops.mmap = (stream, length, position, prot, flags) => {
          FS.forceLoadFile(node);
          var ptr = mmapAlloc(length);
          if (!ptr) {
            throw new FS.ErrnoError(48);
          }
          writeChunks(stream, HEAP8, ptr, length, position);
          return { ptr, allocated: true };
        };
        node.stream_ops = stream_ops;
        return node;
      },
  };
  var UTF8ToString = (ptr, maxBytesToRead, ignoreNul) => {
      return ptr ? UTF8ArrayToString(HEAPU8, ptr, maxBytesToRead, ignoreNul) : '';
    };
  var SYSCALLS = {
  DEFAULT_POLLMASK:5,
  calculateAt(dirfd, path, allowEmpty) {
        if (PATH.isAbs(path)) {
          return path;
        }
        var dir;
        if (dirfd === -100) {
          dir = FS.cwd();
        } else {
          var dirstream = SYSCALLS.getStreamFromFD(dirfd);
          dir = dirstream.path;
        }
        if (path.length == 0) {
          if (!allowEmpty) {
            throw new FS.ErrnoError(44);;
          }
          return dir;
        }
        return dir + '/' + path;
      },
  writeStat(buf, stat) {
        HEAPU32[((buf)>>2)] = stat.dev;
        HEAPU32[(((buf)+(4))>>2)] = stat.mode;
        HEAPU32[(((buf)+(8))>>2)] = stat.nlink;
        HEAPU32[(((buf)+(12))>>2)] = stat.uid;
        HEAPU32[(((buf)+(16))>>2)] = stat.gid;
        HEAPU32[(((buf)+(20))>>2)] = stat.rdev;
        HEAP64[(((buf)+(24))>>3)] = BigInt(stat.size);
        HEAP32[(((buf)+(32))>>2)] = 4096;
        HEAP32[(((buf)+(36))>>2)] = stat.blocks;
        var atime = stat.atime.getTime();
        var mtime = stat.mtime.getTime();
        var ctime = stat.ctime.getTime();
        HEAP64[(((buf)+(40))>>3)] = BigInt(Math.floor(atime / 1000));
        HEAPU32[(((buf)+(48))>>2)] = (atime % 1000) * 1000 * 1000;
        HEAP64[(((buf)+(56))>>3)] = BigInt(Math.floor(mtime / 1000));
        HEAPU32[(((buf)+(64))>>2)] = (mtime % 1000) * 1000 * 1000;
        HEAP64[(((buf)+(72))>>3)] = BigInt(Math.floor(ctime / 1000));
        HEAPU32[(((buf)+(80))>>2)] = (ctime % 1000) * 1000 * 1000;
        HEAP64[(((buf)+(88))>>3)] = BigInt(stat.ino);
        return 0;
      },
  writeStatFs(buf, stats) {
        HEAPU32[(((buf)+(4))>>2)] = stats.bsize;
        HEAPU32[(((buf)+(60))>>2)] = stats.bsize;
        HEAP64[(((buf)+(8))>>3)] = BigInt(stats.blocks);
        HEAP64[(((buf)+(16))>>3)] = BigInt(stats.bfree);
        HEAP64[(((buf)+(24))>>3)] = BigInt(stats.bavail);
        HEAP64[(((buf)+(32))>>3)] = BigInt(stats.files);
        HEAP64[(((buf)+(40))>>3)] = BigInt(stats.ffree);
        HEAPU32[(((buf)+(48))>>2)] = stats.fsid;
        HEAPU32[(((buf)+(64))>>2)] = stats.flags;
        HEAPU32[(((buf)+(56))>>2)] = stats.namelen;
      },
  doMsync(addr, stream, len, flags, offset) {
        if (!FS.isFile(stream.node.mode)) {
          throw new FS.ErrnoError(43);
        }
        if (flags & 2) {
          return 0;
        }
        var buffer = HEAPU8.slice(addr, addr + len);
        FS.msync(stream, buffer, offset, len, flags);
      },
  getStreamFromFD(fd) {
        var stream = FS.getStreamChecked(fd);
        return stream;
      },
  varargs:undefined,
  getStr(ptr) {
        var ret = UTF8ToString(ptr);
        return ret;
      },
  };
  function ___syscall_chdir(path) {
  try {
      path = SYSCALLS.getStr(path);
      FS.chdir(path);
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_dup(fd) {
  try {
      var old = SYSCALLS.getStreamFromFD(fd);
      return FS.dupStream(old).fd;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_dup3(fd, newfd, flags) {
  try {
      var old = SYSCALLS.getStreamFromFD(fd);
      if (old.fd === newfd) return -28;
      if (newfd < 0 || newfd >= FS.MAX_OPEN_FDS) return -8;
      var existing = FS.getStream(newfd);
      if (existing) FS.close(existing);
      return FS.dupStream(old, newfd).fd;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_faccessat(dirfd, path, amode, flags) {
  try {
      path = SYSCALLS.getStr(path);
      path = SYSCALLS.calculateAt(dirfd, path);
      if (amode & ~7) {
        return -28;
      }
      var lookup = FS.lookupPath(path, { follow: true });
      var node = lookup.node;
      if (!node) {
        return -44;
      }
      var perms = '';
      if (amode & 4) perms += 'r';
      if (amode & 2) perms += 'w';
      if (amode & 1) perms += 'x';
      if (perms   && FS.nodePermissions(node, perms)) {
        return -2;
      }
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  var syscallGetVarargI = () => {
      var ret = HEAP32[((+SYSCALLS.varargs)>>2)];
      SYSCALLS.varargs += 4;
      return ret;
    };
  var syscallGetVarargP = syscallGetVarargI;
  function ___syscall_fcntl64(fd, cmd, varargs) {
  SYSCALLS.varargs = varargs;
  try {
      var stream = SYSCALLS.getStreamFromFD(fd);
      switch (cmd) {
        case 0: {
          var arg = syscallGetVarargI();
          if (arg < 0) {
            return -28;
          }
          while (FS.streams[arg]) {
            arg++;
          }
          var newStream;
          newStream = FS.dupStream(stream, arg);
          return newStream.fd;
        }
        case 1:
        case 2:
          return 0;
        case 3:
          return stream.flags;
        case 4: {
          var arg = syscallGetVarargI();
          stream.flags |= arg;
          return 0;
        }
        case 12: {
          var arg = syscallGetVarargP();
          var offset = 0;
          HEAP16[(((arg)+(offset))>>1)] = 2;
          return 0;
        }
        case 13:
        case 14:
          return 0;
      }
      return -28;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_fstat64(fd, buf) {
  try {
      return SYSCALLS.writeStat(buf, FS.fstat(fd));
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  var INT53_MAX = 9007199254740992;
  var INT53_MIN = -9007199254740992;
  var bigintToI53Checked = (num) => (num < INT53_MIN || num > INT53_MAX) ? NaN : Number(num);
  function ___syscall_ftruncate64(fd, length) {
    length = bigintToI53Checked(length);
  try {
      if (isNaN(length)) return -61;
      FS.ftruncate(fd, length);
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  ;
  }
  var stringToUTF8 = (str, outPtr, maxBytesToWrite) => {
      return stringToUTF8Array(str, HEAPU8, outPtr, maxBytesToWrite);
    };
  function ___syscall_getcwd(buf, size) {
  try {
      if (size === 0) return -28;
      var cwd = FS.cwd();
      var cwdLengthInBytes = lengthBytesUTF8(cwd) + 1;
      if (size < cwdLengthInBytes) return -68;
      stringToUTF8(cwd, buf, size);
      return cwdLengthInBytes;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_getdents64(fd, dirp, count) {
  try {
      var stream = SYSCALLS.getStreamFromFD(fd)
      stream.getdents ||= FS.readdir(stream.path);
      var struct_size = 280;
      var pos = 0;
      var off = FS.llseek(stream, 0, 1);
      var startIdx = Math.floor(off / struct_size);
      var endIdx = Math.min(stream.getdents.length, startIdx + Math.floor(count/struct_size))
      for (var idx = startIdx; idx < endIdx; idx++) {
        var id;
        var type;
        var name = stream.getdents[idx];
        if (name === '.') {
          id = stream.node.id;
          type = 4;
        }
        else if (name === '..') {
          var lookup = FS.lookupPath(stream.path, { parent: true });
          id = lookup.node.id;
          type = 4;
        }
        else {
          var child;
          try {
            child = FS.lookupNode(stream.node, name);
          } catch (e) {
            if (e?.errno === 28) {
              continue;
            }
            throw e;
          }
          id = child.id;
          type = FS.isChrdev(child.mode) ? 2 :
                 FS.isDir(child.mode) ? 4 :
                 FS.isLink(child.mode) ? 10 :
                 8;
        }
        HEAP64[((dirp + pos)>>3)] = BigInt(id);
        HEAP64[(((dirp + pos)+(8))>>3)] = BigInt((idx + 1) * struct_size);
        HEAP16[(((dirp + pos)+(16))>>1)] = 280;
        HEAP8[(dirp + pos)+(18)] = type;
        stringToUTF8(name, dirp + pos + 19, 256);
        pos += struct_size;
      }
      FS.llseek(stream, idx * struct_size, 0);
      return pos;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_ioctl(fd, op, varargs) {
  SYSCALLS.varargs = varargs;
  try {
      var stream = SYSCALLS.getStreamFromFD(fd);
      switch (op) {
        case 21509: {
          if (!stream.tty) return -59;
          return 0;
        }
        case 21505: {
          if (!stream.tty) return -59;
          if (stream.tty.ops.ioctl_tcgets) {
            var termios = stream.tty.ops.ioctl_tcgets(stream);
            var argp = syscallGetVarargP();
            HEAP32[((argp)>>2)] = termios.c_iflag || 0;
            HEAP32[(((argp)+(4))>>2)] = termios.c_oflag || 0;
            HEAP32[(((argp)+(8))>>2)] = termios.c_cflag || 0;
            HEAP32[(((argp)+(12))>>2)] = termios.c_lflag || 0;
            for (var i = 0; i < 32; i++) {
              HEAP8[(argp + i)+(17)] = termios.c_cc[i] || 0;
            }
            return 0;
          }
          return 0;
        }
        case 21510:
        case 21511:
        case 21512: {
          if (!stream.tty) return -59;
          return 0;
        }
        case 21506:
        case 21507:
        case 21508: {
          if (!stream.tty) return -59;
          if (stream.tty.ops.ioctl_tcsets) {
            var argp = syscallGetVarargP();
            var c_iflag = HEAP32[((argp)>>2)];
            var c_oflag = HEAP32[(((argp)+(4))>>2)];
            var c_cflag = HEAP32[(((argp)+(8))>>2)];
            var c_lflag = HEAP32[(((argp)+(12))>>2)];
            var c_cc = []
            for (var i = 0; i < 32; i++) {
              c_cc.push(HEAP8[(argp + i)+(17)]);
            }
            return stream.tty.ops.ioctl_tcsets(stream.tty, op, { c_iflag, c_oflag, c_cflag, c_lflag, c_cc });
          }
          return 0;
        }
        case 21519: {
          if (!stream.tty) return -59;
          var argp = syscallGetVarargP();
          HEAP32[((argp)>>2)] = 0;
          return 0;
        }
        case 21520: {
          if (!stream.tty) return -59;
          return -28;
        }
        case 21537:
        case 21531: {
          var argp = syscallGetVarargP();
          return FS.ioctl(stream, op, argp);
        }
        case 21523: {
          if (!stream.tty) return -59;
          if (stream.tty.ops.ioctl_tiocgwinsz) {
            var winsize = stream.tty.ops.ioctl_tiocgwinsz(stream.tty);
            var argp = syscallGetVarargP();
            HEAP16[((argp)>>1)] = winsize[0];
            HEAP16[(((argp)+(2))>>1)] = winsize[1];
          }
          return 0;
        }
        case 21524: {
          if (!stream.tty) return -59;
          return 0;
        }
        case 21515: {
          if (!stream.tty) return -59;
          return 0;
        }
        default: return -28;
      }
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_lstat64(path, buf) {
  try {
      path = SYSCALLS.getStr(path);
      return SYSCALLS.writeStat(buf, FS.lstat(path));
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_mkdirat(dirfd, path, mode) {
  try {
      path = SYSCALLS.getStr(path);
      path = SYSCALLS.calculateAt(dirfd, path);
      FS.mkdir(path, mode, 0);
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_newfstatat(dirfd, path, buf, flags) {
  try {
      path = SYSCALLS.getStr(path);
      var nofollow = flags & 256;
      var allowEmpty = flags & 4096;
      flags = flags & (~6400);
      path = SYSCALLS.calculateAt(dirfd, path, allowEmpty);
      return SYSCALLS.writeStat(buf, nofollow ? FS.lstat(path) : FS.stat(path));
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_openat(dirfd, path, flags, varargs) {
  SYSCALLS.varargs = varargs;
  try {
      path = SYSCALLS.getStr(path);
      path = SYSCALLS.calculateAt(dirfd, path);
      var mode = varargs ? syscallGetVarargI() : 0;
      return FS.open(path, flags, mode).fd;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_poll(fds, nfds, timeout) {
  try {
      var nonzero = 0;
      for (var i = 0; i < nfds; i++) {
        var pollfd = fds + 8 * i;
        var fd = HEAP32[((pollfd)>>2)];
        var events = HEAP16[(((pollfd)+(4))>>1)];
        var mask = 32;
        var stream = FS.getStream(fd);
        if (stream) {
          mask = SYSCALLS.DEFAULT_POLLMASK;
          if (stream.stream_ops.poll) {
            mask = stream.stream_ops.poll(stream, -1);
          }
        }
        mask &= events | 8 | 16;
        if (mask) nonzero++;
        HEAP16[(((pollfd)+(6))>>1)] = mask;
      }
      return nonzero;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_readlinkat(dirfd, path, buf, bufsize) {
  try {
      path = SYSCALLS.getStr(path);
      path = SYSCALLS.calculateAt(dirfd, path);
      if (bufsize <= 0) return -28;
      var ret = FS.readlink(path);
      var len = Math.min(bufsize, lengthBytesUTF8(ret));
      var endChar = HEAP8[buf+len];
      stringToUTF8(ret, buf, bufsize+1);
      HEAP8[buf+len] = endChar;
      return len;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_renameat(olddirfd, oldpath, newdirfd, newpath) {
  try {
      oldpath = SYSCALLS.getStr(oldpath);
      newpath = SYSCALLS.getStr(newpath);
      oldpath = SYSCALLS.calculateAt(olddirfd, oldpath);
      newpath = SYSCALLS.calculateAt(newdirfd, newpath);
      FS.rename(oldpath, newpath);
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_rmdir(path) {
  try {
      path = SYSCALLS.getStr(path);
      FS.rmdir(path);
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_stat64(path, buf) {
  try {
      path = SYSCALLS.getStr(path);
      return SYSCALLS.writeStat(buf, FS.stat(path));
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_symlinkat(target, dirfd, linkpath) {
  try {
      target = SYSCALLS.getStr(target);
      linkpath = SYSCALLS.getStr(linkpath);
      linkpath = SYSCALLS.calculateAt(dirfd, linkpath);
      FS.symlink(target, linkpath);
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  function ___syscall_unlinkat(dirfd, path, flags) {
  try {
      path = SYSCALLS.getStr(path);
      path = SYSCALLS.calculateAt(dirfd, path);
      if (!flags) {
        FS.unlink(path);
      } else if (flags === 512) {
        FS.rmdir(path);
      } else {
        return -28;
      }
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return -e.errno;
  }
  }
  var __abort_js = () =>
      abort('');
  function __gmtime_js(time, tmPtr) {
    time = bigintToI53Checked(time);
      var date = new Date(time * 1000);
      HEAP32[((tmPtr)>>2)] = date.getUTCSeconds();
      HEAP32[(((tmPtr)+(4))>>2)] = date.getUTCMinutes();
      HEAP32[(((tmPtr)+(8))>>2)] = date.getUTCHours();
      HEAP32[(((tmPtr)+(12))>>2)] = date.getUTCDate();
      HEAP32[(((tmPtr)+(16))>>2)] = date.getUTCMonth();
      HEAP32[(((tmPtr)+(20))>>2)] = date.getUTCFullYear()-1900;
      HEAP32[(((tmPtr)+(24))>>2)] = date.getUTCDay();
      var start = Date.UTC(date.getUTCFullYear(), 0, 1, 0, 0, 0, 0);
      var yday = ((date.getTime() - start) / (1000 * 60 * 60 * 24))|0;
      HEAP32[(((tmPtr)+(28))>>2)] = yday;
    ;
  }
  var isLeapYear = (year) => year%4 === 0 && (year%100 !== 0 || year%400 === 0);
  var MONTH_DAYS_LEAP_CUMULATIVE = [0,31,60,91,121,152,182,213,244,274,305,335];
  var MONTH_DAYS_REGULAR_CUMULATIVE = [0,31,59,90,120,151,181,212,243,273,304,334];
  var ydayFromDate = (date) => {
      var leap = isLeapYear(date.getFullYear());
      var monthDaysCumulative = (leap ? MONTH_DAYS_LEAP_CUMULATIVE : MONTH_DAYS_REGULAR_CUMULATIVE);
      var yday = monthDaysCumulative[date.getMonth()] + date.getDate() - 1;
      return yday;
    };
  function __localtime_js(time, tmPtr) {
    time = bigintToI53Checked(time);
      var date = new Date(time*1000);
      HEAP32[((tmPtr)>>2)] = date.getSeconds();
      HEAP32[(((tmPtr)+(4))>>2)] = date.getMinutes();
      HEAP32[(((tmPtr)+(8))>>2)] = date.getHours();
      HEAP32[(((tmPtr)+(12))>>2)] = date.getDate();
      HEAP32[(((tmPtr)+(16))>>2)] = date.getMonth();
      HEAP32[(((tmPtr)+(20))>>2)] = date.getFullYear()-1900;
      HEAP32[(((tmPtr)+(24))>>2)] = date.getDay();
      var yday = ydayFromDate(date)|0;
      HEAP32[(((tmPtr)+(28))>>2)] = yday;
      HEAP32[(((tmPtr)+(36))>>2)] = -(date.getTimezoneOffset() * 60);
      var start = new Date(date.getFullYear(), 0, 1);
      var summerOffset = new Date(date.getFullYear(), 6, 1).getTimezoneOffset();
      var winterOffset = start.getTimezoneOffset();
      var dst = (summerOffset != winterOffset && date.getTimezoneOffset() == Math.min(winterOffset, summerOffset))|0;
      HEAP32[(((tmPtr)+(32))>>2)] = dst;
    ;
  }
  var __mktime_js = function(tmPtr) {
  var ret = (() => {
      var date = new Date(HEAP32[(((tmPtr)+(20))>>2)] + 1900,
                          HEAP32[(((tmPtr)+(16))>>2)],
                          HEAP32[(((tmPtr)+(12))>>2)],
                          HEAP32[(((tmPtr)+(8))>>2)],
                          HEAP32[(((tmPtr)+(4))>>2)],
                          HEAP32[((tmPtr)>>2)],
                          0);
      var dst = HEAP32[(((tmPtr)+(32))>>2)];
      var guessedOffset = date.getTimezoneOffset();
      var start = new Date(date.getFullYear(), 0, 1);
      var summerOffset = new Date(date.getFullYear(), 6, 1).getTimezoneOffset();
      var winterOffset = start.getTimezoneOffset();
      var dstOffset = Math.min(winterOffset, summerOffset);
      if (dst < 0) {
        HEAP32[(((tmPtr)+(32))>>2)] = Number(summerOffset != winterOffset && dstOffset == guessedOffset);
      } else if ((dst > 0) != (dstOffset == guessedOffset)) {
        var nonDstOffset = Math.max(winterOffset, summerOffset);
        var trueOffset = dst > 0 ? dstOffset : nonDstOffset;
        date.setTime(date.getTime() + (trueOffset - guessedOffset)*60000);
      }
      HEAP32[(((tmPtr)+(24))>>2)] = date.getDay();
      var yday = ydayFromDate(date)|0;
      HEAP32[(((tmPtr)+(28))>>2)] = yday;
      HEAP32[((tmPtr)>>2)] = date.getSeconds();
      HEAP32[(((tmPtr)+(4))>>2)] = date.getMinutes();
      HEAP32[(((tmPtr)+(8))>>2)] = date.getHours();
      HEAP32[(((tmPtr)+(12))>>2)] = date.getDate();
      HEAP32[(((tmPtr)+(16))>>2)] = date.getMonth();
      HEAP32[(((tmPtr)+(20))>>2)] = date.getYear();
      var timeMs = date.getTime();
      if (isNaN(timeMs)) {
        return -1;
      }
      return timeMs / 1000;
     })();
  return BigInt(ret);
  };
  var __tzset_js = (timezone, daylight, std_name, dst_name) => {
      var currentYear = new Date().getFullYear();
      var winter = new Date(currentYear, 0, 1);
      var summer = new Date(currentYear, 6, 1);
      var winterOffset = winter.getTimezoneOffset();
      var summerOffset = summer.getTimezoneOffset();
      var stdTimezoneOffset = Math.max(winterOffset, summerOffset);
      HEAPU32[((timezone)>>2)] = stdTimezoneOffset * 60;
      HEAP32[((daylight)>>2)] = Number(winterOffset != summerOffset);
      var extractZone = (timezoneOffset) => {
        var sign = timezoneOffset >= 0 ? "-" : "+";
        var absOffset = Math.abs(timezoneOffset)
        var hours = String(Math.floor(absOffset / 60)).padStart(2, "0");
        var minutes = String(absOffset % 60).padStart(2, "0");
        return `UTC${sign}${hours}${minutes}`;
      }
      var winterName = extractZone(winterOffset);
      var summerName = extractZone(summerOffset);
      if (summerOffset < winterOffset) {
        stringToUTF8(winterName, std_name, 17);
        stringToUTF8(summerName, dst_name, 17);
      } else {
        stringToUTF8(winterName, dst_name, 17);
        stringToUTF8(summerName, std_name, 17);
      }
    };
  var ARNet = {
  socket:null,
  next:1,
  pending:{
  },
  failed:false,
  };
  function _ar_net_cancel(id) {delete ARNet.pending[id];if(ARNet.socket)ARNet.socket.close();ARNet.failed=true;}
  function _ar_net_result(id,p,capacity) {
      var entry=ARNet.pending[id];
      if(!entry || ARNet.failed) {delete ARNet.pending[id];return -1;}
      if(!entry.reply) return 0;
      if(entry.reply.length>capacity) {delete ARNet.pending[id];return -1;}
      HEAPU8.set(entry.reply,p>>>0);
      delete ARNet.pending[id];
      return entry.reply.length;
    }
  function _ar_net_start(op,a,b,c,p,n) {
      if (ARNet.failed) return -1;
      var id=ARNet.next++, packet=new Uint8Array(20+n), view=new DataView(packet.buffer);
      [id,op,a,b,c].forEach(function(v,i){view.setInt32(i*4,v,true);});
      packet.set(HEAPU8.subarray(p>>>0,(p>>>0)+n),20);
      ARNet.pending[id]={packet:packet, reply:null};
      if (!ARNet.socket) {
        var url=Module['networkBridge'] || globalThis['ARECOMP_NET_BRIDGE'] || (typeof process!='undefined' && process.env['ARECOMP_NET_BRIDGE']) || (typeof location!='undefined' && /^https?:$/.test(location.protocol) ? location.origin.replace(/^http/,'ws')+'/bridge' : 'ws://127.0.0.1:8765/bridge');
        try { ARNet.socket=new WebSocket(url); } catch(e) {ARNet.failed=true;return id;}
        ARNet.socket.binaryType='arraybuffer';
        ARNet.socket.onopen=function(){Object.keys(ARNet.pending).forEach(function(k){ARNet.socket.send(ARNet.pending[k].packet);});};
        ARNet.socket.onmessage=function(event){
          var bytes=new Uint8Array(event.data), v=new DataView(bytes.buffer);
          if(bytes.length<12) {ARNet.socket.close();return;}
          var k=v.getUint32(0,true);
          if(ARNet.pending[k]) ARNet.pending[k].reply=bytes;
        };
        ARNet.socket.onerror=function(){ARNet.failed=true;};
        ARNet.socket.onclose=function(){ARNet.failed=true;};
      } else if(ARNet.socket.readyState===1) ARNet.socket.send(packet);
      return id;
    }
  var _emscripten_get_now = () => performance.now();
  var _emscripten_date_now = () => Date.now();
  var nowIsMonotonic = 1;
  var checkWasiClock = (clock_id) => clock_id >= 0 && clock_id <= 3;
  function _clock_time_get(clk_id, ignored_precision, ptime) {
    ignored_precision = bigintToI53Checked(ignored_precision);
      if (!checkWasiClock(clk_id)) {
        return 28;
      }
      var now;
      if (clk_id === 0) {
        now = _emscripten_date_now();
      } else if (nowIsMonotonic) {
        now = _emscripten_get_now();
      } else {
        return 52;
      }
      var nsec = Math.round(now * 1000 * 1000);
      HEAP64[((ptime)>>3)] = BigInt(nsec);
      return 0;
    ;
  }
  var readEmAsmArgsArray = [];
  var readEmAsmArgs = (sigPtr, buf) => {
      readEmAsmArgsArray.length = 0;
      var ch;
      while (ch = HEAPU8[sigPtr++]) {
        var wide = (ch != 105);
        wide &= (ch != 112);
        buf += wide && (buf % 8) ? 4 : 0;
        readEmAsmArgsArray.push(
          ch == 112 ? HEAPU32[((buf)>>2)] :
          ch == 106 ? HEAP64[((buf)>>3)] :
          ch == 105 ?
            HEAP32[((buf)>>2)] :
            HEAPF64[((buf)>>3)]
        );
        buf += wide ? 8 : 4;
      }
      return readEmAsmArgsArray;
    };
  var runEmAsmFunction = (code, sigPtr, argbuf) => {
      var args = readEmAsmArgs(sigPtr, argbuf);
      return ASM_CONSTS[code](...args);
    };
  var _emscripten_asm_const_int = (code, sigPtr, argbuf) => {
      return runEmAsmFunction(code, sigPtr, argbuf);
    };
  var maybeCStringToJsString = (cString) => {
      return cString > 2 ? UTF8ToString(cString) : cString;
    };
  var specialHTMLTargets = [0, typeof document != 'undefined' ? document : 0, typeof window != 'undefined' ? window : 0];
  var findEventTarget = (target) => {
      target = maybeCStringToJsString(target);
      var domElement = specialHTMLTargets[target] || (typeof document != 'undefined' ? document.querySelector(target) : null);
      return domElement;
    };
  var findCanvasEventTarget = findEventTarget;
  var _emscripten_get_canvas_element_size = (target, width, height) => {
      var canvas = findCanvasEventTarget(target);
      if (!canvas) return -4;
      HEAP32[((width)>>2)] = canvas.width;
      HEAP32[((height)>>2)] = canvas.height;
    };
  var getHeapMax = () =>
      1610612736;
  var _emscripten_get_heap_max = () => getHeapMax();
  var alignMemory = (size, alignment) => {
      return Math.ceil(size / alignment) * alignment;
    };
  var growMemory = (size) => {
      var oldHeapSize = wasmMemory.buffer.byteLength;
      var pages = ((size - oldHeapSize + 65535) / 65536) | 0;
      try {
        wasmMemory.grow(pages);
        updateMemoryViews();
        return 1  ;
      } catch(e) {
      }
    };
  var _emscripten_resize_heap = (requestedSize) => {
      var oldSize = HEAPU8.length;
      requestedSize >>>= 0;
      var maxHeapSize = getHeapMax();
      if (requestedSize > maxHeapSize) {
        return false;
      }
      for (var cutDown = 1; cutDown <= 4; cutDown *= 2) {
        var overGrownHeapSize = oldSize * (1 + 0.2 / cutDown);
        overGrownHeapSize = Math.min(overGrownHeapSize, requestedSize + 100663296 );
        var newSize = Math.min(maxHeapSize, alignMemory(Math.max(requestedSize, overGrownHeapSize), 65536));
        var replacement = growMemory(newSize);
        if (replacement) {
          return true;
        }
      }
      return false;
    };
  var runtimeKeepaliveCounter = 0;
  var runtimeKeepalivePush = () => {
      runtimeKeepaliveCounter += 1;
    };
  var _emscripten_runtime_keepalive_push = runtimeKeepalivePush;
  var _emscripten_set_canvas_element_size = (target, width, height) => {
      var canvas = findCanvasEventTarget(target);
      if (!canvas) return -4;
      canvas.width = width;
      canvas.height = height;
      return 0;
    };
  var handleException = (e) => {
      if (e instanceof ExitStatus || e == 'unwind') {
        return EXITSTATUS;
      }
      quit_(1, e);
    };
  var keepRuntimeAlive = () => noExitRuntime || runtimeKeepaliveCounter > 0;
  var _proc_exit = (code) => {
      EXITSTATUS = code;
      if (!keepRuntimeAlive()) {
        Module['onExit']?.(code);
        ABORT = true;
      }
      quit_(code, new ExitStatus(code));
    };
  var exitJS = (status, implicit) => {
      EXITSTATUS = status;
      _proc_exit(status);
    };
  var _exit = exitJS;
  var maybeExit = () => {
      if (!keepRuntimeAlive()) {
        try {
          _exit(EXITSTATUS);
        } catch (e) {
          handleException(e);
        }
      }
    };
  var callUserCallback = (func) => {
      if (ABORT) {
        return;
      }
      try {
        func();
        maybeExit();
      } catch (e) {
        handleException(e);
      }
    };
  var _emscripten_set_main_loop_timing = (mode, value) => {
      MainLoop.timingMode = mode;
      MainLoop.timingValue = value;
      if (!MainLoop.func) {
        return 1;
      }
      if (!MainLoop.running) {
        MainLoop.running = true;
      }
      if (mode == 0) {
        MainLoop.scheduler = function MainLoop_scheduler_setTimeout() {
          var timeUntilNextTick = Math.max(0, MainLoop.tickStartTime + value - _emscripten_get_now())|0;
          setTimeout(MainLoop.runner, timeUntilNextTick);
        };
        MainLoop.method = 'timeout';
      } else if (mode == 1) {
        MainLoop.scheduler = function MainLoop_scheduler_rAF() {
          MainLoop.requestAnimationFrame(MainLoop.runner);
        };
        MainLoop.method = 'rAF';
      } else if (mode == 2) {
        if (!MainLoop.setImmediate) {
          if (globalThis.setImmediate) {
            MainLoop.setImmediate = setImmediate;
          } else {
            var setImmediates = [];
            var emscriptenMainLoopMessageId = 'setimmediate';
            var MainLoop_setImmediate_messageHandler = (event) => {
              if (event.data === emscriptenMainLoopMessageId || event.data.target === emscriptenMainLoopMessageId) {
                event.stopPropagation();
                setImmediates.shift()();
              }
            };
            addEventListener("message", MainLoop_setImmediate_messageHandler, true);
            MainLoop.setImmediate =  ((func) => {
              setImmediates.push(func);
              if (ENVIRONMENT_IS_WORKER) {
                Module['setImmediates'] ??= [];
                Module['setImmediates'].push(func);
                postMessage({target: emscriptenMainLoopMessageId});
              } else postMessage(emscriptenMainLoopMessageId, "*");
            });
          }
        }
        MainLoop.scheduler = function MainLoop_scheduler_setImmediate() {
          MainLoop.setImmediate(MainLoop.runner);
        };
        MainLoop.method = 'immediate';
      }
      return 0;
    };
  var MainLoop = {
  running:false,
  scheduler:null,
  method:"",
  currentlyRunningMainloop:0,
  func:null,
  arg:0,
  timingMode:0,
  timingValue:0,
  currentFrameNumber:0,
  queue:[],
  preMainLoop:[],
  postMainLoop:[],
  pause() {
        MainLoop.scheduler = null;
        MainLoop.currentlyRunningMainloop++;
      },
  resume() {
        MainLoop.currentlyRunningMainloop++;
        var timingMode = MainLoop.timingMode;
        var timingValue = MainLoop.timingValue;
        var func = MainLoop.func;
        MainLoop.func = null;
        setMainLoop(func, 0, false, MainLoop.arg, true);
        _emscripten_set_main_loop_timing(timingMode, timingValue);
        MainLoop.scheduler();
      },
  updateStatus() {
        if (Module['setStatus']) {
          var message = Module['statusMessage'] || 'Please wait...';
          var remaining = MainLoop.remainingBlockers ?? 0;
          var expected = MainLoop.expectedBlockers ?? 0;
          if (remaining) {
            if (remaining < expected) {
              Module['setStatus'](`{message} ({expected - remaining}/{expected})`);
            } else {
              Module['setStatus'](message);
            }
          } else {
            Module['setStatus']('');
          }
        }
      },
  init() {
        Module['preMainLoop'] && MainLoop.preMainLoop.push(Module['preMainLoop']);
        Module['postMainLoop'] && MainLoop.postMainLoop.push(Module['postMainLoop']);
      },
  runIter(func) {
        if (ABORT) return;
        for (var pre of MainLoop.preMainLoop) {
          if (pre() === false) {
            return;
          }
        }
        callUserCallback(func);
        for (var post of MainLoop.postMainLoop) {
          post();
        }
      },
  nextRAF:0,
  fakeRequestAnimationFrame(func) {
        var now = Date.now();
        if (MainLoop.nextRAF === 0) {
          MainLoop.nextRAF = now + 1000/60;
        } else {
          while (now + 2 >= MainLoop.nextRAF) {
            MainLoop.nextRAF += 1000/60;
          }
        }
        var delay = Math.max(MainLoop.nextRAF - now, 0);
        setTimeout(func, delay);
      },
  requestAnimationFrame(func) {
        if (globalThis.requestAnimationFrame) {
          requestAnimationFrame(func);
        } else {
          MainLoop.fakeRequestAnimationFrame(func);
        }
      },
  };
  var setMainLoop = (iterFunc, fps, simulateInfiniteLoop, arg, noSetTiming) => {
      MainLoop.func = iterFunc;
      MainLoop.arg = arg;
      var thisMainLoopId = MainLoop.currentlyRunningMainloop;
      function checkIsRunning() {
        if (thisMainLoopId < MainLoop.currentlyRunningMainloop) {
          maybeExit();
          return false;
        }
        return true;
      }
      MainLoop.running = false;
      MainLoop.runner = function MainLoop_runner() {
        if (ABORT) return;
        if (MainLoop.queue.length > 0) {
          var start = Date.now();
          var blocker = MainLoop.queue.shift();
          blocker.func(blocker.arg);
          if (MainLoop.remainingBlockers) {
            var remaining = MainLoop.remainingBlockers;
            var next = remaining%1 == 0 ? remaining-1 : Math.floor(remaining);
            if (blocker.counted) {
              MainLoop.remainingBlockers = next;
            } else {
              next = next + 0.5;
              MainLoop.remainingBlockers = (8*remaining + next)/9;
            }
          }
          MainLoop.updateStatus();
          if (!checkIsRunning()) return;
          setTimeout(MainLoop.runner, 0);
          return;
        }
        if (!checkIsRunning()) return;
        MainLoop.currentFrameNumber = MainLoop.currentFrameNumber + 1 | 0;
        if (MainLoop.timingMode == 1 && MainLoop.timingValue > 1 && MainLoop.currentFrameNumber % MainLoop.timingValue != 0) {
          MainLoop.scheduler();
          return;
        } else if (MainLoop.timingMode == 0) {
          MainLoop.tickStartTime = _emscripten_get_now();
        }
        MainLoop.runIter(iterFunc);
        if (!checkIsRunning()) return;
        MainLoop.scheduler();
      }
      if (!noSetTiming) {
        if (fps > 0) {
          _emscripten_set_main_loop_timing(0, 1000.0 / fps);
        } else {
          _emscripten_set_main_loop_timing(1, 1);
        }
        MainLoop.scheduler();
      }
      if (simulateInfiniteLoop) {
        throw 'unwind';
      }
    };
  var wasmTableMirror = [];
  var getWasmTableEntry = (funcPtr) => {
      var func = wasmTableMirror[funcPtr];
      if (!func) {
        wasmTableMirror[funcPtr] = func = wasmTable.get(funcPtr);
      }
      return func;
    };
  var _emscripten_set_main_loop = (func, fps, simulateInfiniteLoop) => {
      var iterFunc = getWasmTableEntry(func);
      setMainLoop(iterFunc, fps, simulateInfiniteLoop);
    };
  var GLctx;
  var webgl_enable_WEBGL_draw_instanced_base_vertex_base_instance = (ctx) =>
      !!(ctx.dibvbi = ctx.getExtension('WEBGL_draw_instanced_base_vertex_base_instance'));
  var webgl_enable_WEBGL_multi_draw_instanced_base_vertex_base_instance = (ctx) => {
      return !!(ctx.mdibvbi = ctx.getExtension('WEBGL_multi_draw_instanced_base_vertex_base_instance'));
    };
  var webgl_enable_EXT_polygon_offset_clamp = (ctx) =>
      !!(ctx.extPolygonOffsetClamp = ctx.getExtension('EXT_polygon_offset_clamp'));
  var webgl_enable_EXT_clip_control = (ctx) =>
      !!(ctx.extClipControl = ctx.getExtension('EXT_clip_control'));
  var webgl_enable_WEBGL_polygon_mode = (ctx) =>
      !!(ctx.webglPolygonMode = ctx.getExtension('WEBGL_polygon_mode'));
  var webgl_enable_WEBGL_multi_draw = (ctx) =>
      !!(ctx.multiDrawWebgl = ctx.getExtension('WEBGL_multi_draw'));
  var getEmscriptenSupportedExtensions = (ctx) => {
      var supportedExtensions = [
        'EXT_color_buffer_float',
        'EXT_conservative_depth',
        'EXT_disjoint_timer_query_webgl2',
        'EXT_texture_norm16',
        'NV_shader_noperspective_interpolation',
        'WEBGL_clip_cull_distance',
        'EXT_clip_control',
        'EXT_color_buffer_half_float',
        'EXT_depth_clamp',
        'EXT_float_blend',
        'EXT_polygon_offset_clamp',
        'EXT_texture_compression_bptc',
        'EXT_texture_compression_rgtc',
        'EXT_texture_filter_anisotropic',
        'KHR_parallel_shader_compile',
        'OES_texture_float_linear',
        'WEBGL_blend_func_extended',
        'WEBGL_compressed_texture_astc',
        'WEBGL_compressed_texture_etc',
        'WEBGL_compressed_texture_etc1',
        'WEBGL_compressed_texture_s3tc',
        'WEBGL_compressed_texture_s3tc_srgb',
        'WEBGL_debug_renderer_info',
        'WEBGL_debug_shaders',
        'WEBGL_lose_context',
        'WEBGL_multi_draw',
        'WEBGL_polygon_mode'
      ];
      return (ctx.getSupportedExtensions() || []).filter(ext => supportedExtensions.includes(ext));
    };
  var registerPreMainLoop = (f) => {
      typeof MainLoop != 'undefined' && MainLoop.preMainLoop.push(f);
    };
  var GL = {
  counter:1,
  buffers:[],
  programs:[],
  framebuffers:[],
  renderbuffers:[],
  textures:[],
  shaders:[],
  vaos:[],
  contexts:[],
  offscreenCanvases:{
  },
  queries:[],
  samplers:[],
  transformFeedbacks:[],
  syncs:[],
  byteSizeByTypeRoot:5120,
  byteSizeByType:[1,1,2,2,4,4,4,2,3,4,8],
  stringCache:{
  },
  stringiCache:{
  },
  unpackAlignment:4,
  unpackRowLength:0,
  recordError:(errorCode) => {
        if (!GL.lastError) {
          GL.lastError = errorCode;
        }
      },
  getNewId:(table) => {
        var ret = GL.counter++;
        for (var i = table.length; i < ret; i++) {
          table[i] = null;
        }
        return ret;
      },
  genObject:(n, buffers, createFunction, objectTable
        ) => {
        for (var i = 0; i < n; i++) {
          var buffer = GLctx[createFunction]();
          var id = buffer && GL.getNewId(objectTable);
          if (buffer) {
            buffer.name = id;
            objectTable[id] = buffer;
          } else {
            GL.recordError(0x502  );
          }
          HEAP32[(((buffers)+(i*4))>>2)] = id;
        }
      },
  MAX_TEMP_BUFFER_SIZE:2097152,
  numTempVertexBuffersPerSize:64,
  log2ceilLookup:(i) => 32 - Math.clz32(i === 0 ? 0 : i - 1),
  generateTempBuffers:(quads, context) => {
        var largestIndex = GL.log2ceilLookup(GL.MAX_TEMP_BUFFER_SIZE);
        context.tempVertexBufferCounters1 = [];
        context.tempVertexBufferCounters2 = [];
        context.tempVertexBufferCounters1.length = context.tempVertexBufferCounters2.length = largestIndex+1;
        context.tempVertexBuffers1 = [];
        context.tempVertexBuffers2 = [];
        context.tempVertexBuffers1.length = context.tempVertexBuffers2.length = largestIndex+1;
        context.tempIndexBuffers = [];
        context.tempIndexBuffers.length = largestIndex+1;
        for (var i = 0; i <= largestIndex; ++i) {
          context.tempIndexBuffers[i] = null;
          context.tempVertexBufferCounters1[i] = context.tempVertexBufferCounters2[i] = 0;
          var ringbufferLength = GL.numTempVertexBuffersPerSize;
          context.tempVertexBuffers1[i] = [];
          context.tempVertexBuffers2[i] = [];
          var ringbuffer1 = context.tempVertexBuffers1[i];
          var ringbuffer2 = context.tempVertexBuffers2[i];
          ringbuffer1.length = ringbuffer2.length = ringbufferLength;
          for (var j = 0; j < ringbufferLength; ++j) {
            ringbuffer1[j] = ringbuffer2[j] = null;
          }
        }
        if (quads) {
          context.tempQuadIndexBuffer = GLctx.createBuffer();
          context.GLctx.bindBuffer(0x8893  , context.tempQuadIndexBuffer);
          var numIndexes = GL.MAX_TEMP_BUFFER_SIZE >> 1;
          var quadIndexes = new Uint16Array(numIndexes);
          var i = 0, v = 0;
          while (1) {
            quadIndexes[i++] = v;
            if (i >= numIndexes) break;
            quadIndexes[i++] = v+1;
            if (i >= numIndexes) break;
            quadIndexes[i++] = v+2;
            if (i >= numIndexes) break;
            quadIndexes[i++] = v;
            if (i >= numIndexes) break;
            quadIndexes[i++] = v+2;
            if (i >= numIndexes) break;
            quadIndexes[i++] = v+3;
            if (i >= numIndexes) break;
            v += 4;
          }
          context.GLctx.bufferData(0x8893  , quadIndexes, 0x88E4  );
          context.GLctx.bindBuffer(0x8893  , null);
        }
      },
  getTempVertexBuffer:(sizeBytes) => {
        var idx = GL.log2ceilLookup(sizeBytes);
        var ringbuffer = GL.currentContext.tempVertexBuffers1[idx];
        var nextFreeBufferIndex = GL.currentContext.tempVertexBufferCounters1[idx];
        GL.currentContext.tempVertexBufferCounters1[idx] = (GL.currentContext.tempVertexBufferCounters1[idx]+1) & (GL.numTempVertexBuffersPerSize-1);
        var vbo = ringbuffer[nextFreeBufferIndex];
        if (vbo) {
          return vbo;
        }
        var prevVBO = GLctx.getParameter(0x8894  );
        ringbuffer[nextFreeBufferIndex] = GLctx.createBuffer();
        GLctx.bindBuffer(0x8892  , ringbuffer[nextFreeBufferIndex]);
        GLctx.bufferData(0x8892  , 1 << idx, 0x88E8  );
        GLctx.bindBuffer(0x8892  , prevVBO);
        return ringbuffer[nextFreeBufferIndex];
      },
  getTempIndexBuffer:(sizeBytes) => {
        var idx = GL.log2ceilLookup(sizeBytes);
        var ibo = GL.currentContext.tempIndexBuffers[idx];
        if (ibo) {
          return ibo;
        }
        var prevIBO = GLctx.getParameter(0x8895  );
        GL.currentContext.tempIndexBuffers[idx] = GLctx.createBuffer();
        GLctx.bindBuffer(0x8893  , GL.currentContext.tempIndexBuffers[idx]);
        GLctx.bufferData(0x8893  , 1 << idx, 0x88E8  );
        GLctx.bindBuffer(0x8893  , prevIBO);
        return GL.currentContext.tempIndexBuffers[idx];
      },
  newRenderingFrameStarted:() => {
        if (!GL.currentContext) {
          return;
        }
        var vb = GL.currentContext.tempVertexBuffers1;
        GL.currentContext.tempVertexBuffers1 = GL.currentContext.tempVertexBuffers2;
        GL.currentContext.tempVertexBuffers2 = vb;
        vb = GL.currentContext.tempVertexBufferCounters1;
        GL.currentContext.tempVertexBufferCounters1 = GL.currentContext.tempVertexBufferCounters2;
        GL.currentContext.tempVertexBufferCounters2 = vb;
        var largestIndex = GL.log2ceilLookup(GL.MAX_TEMP_BUFFER_SIZE);
        for (var i = 0; i <= largestIndex; ++i) {
          GL.currentContext.tempVertexBufferCounters1[i] = 0;
        }
      },
  getSource:(shader, count, string, length) => {
        var source = '';
        for (var i = 0; i < count; ++i) {
          var len = length ? HEAPU32[(((length)+(i*4))>>2)] : undefined;
          source += UTF8ToString(HEAPU32[(((string)+(i*4))>>2)], len);
        }
        var type = GLctx.getShaderParameter(GL.shaders[shader], 0x8B4F  );
        if (type == 0x8B30  ) {
          if (GLEmulation.findToken(source, "dFdx") ||
              GLEmulation.findToken(source, "dFdy") ||
              GLEmulation.findToken(source, "fwidth")) {
            source = "#extension GL_OES_standard_derivatives : enable\n" + source;
            var extension = GLctx.getExtension("OES_standard_derivatives");
          }
        }
        return source;
      },
  enabledClientAttribIndices:[],
  enableVertexAttribArray:(index) => {
        if (!GL.enabledClientAttribIndices[index]) {
          GL.enabledClientAttribIndices[index] = true;
          GLctx.enableVertexAttribArray(index);
        }
      },
  disableVertexAttribArray:(index) => {
        if (GL.enabledClientAttribIndices[index]) {
          GL.enabledClientAttribIndices[index] = false;
          GLctx.disableVertexAttribArray(index);
        }
      },
  createContext:(  canvas, webGLContextAttributes) => {
        if (!canvas.getContextSafariWebGL2Fixed) {
          canvas.getContextSafariWebGL2Fixed = canvas.getContext;
          function fixedGetContext(ver, attrs) {
            var gl = canvas.getContextSafariWebGL2Fixed(ver, attrs);
            return ((ver == 'webgl') == (gl instanceof WebGLRenderingContext)) ? gl : null;
          }
          canvas.getContext = fixedGetContext;
        }
        var ctx = canvas.getContext("webgl2", webGLContextAttributes);
        if (!ctx) return 0;
        var handle = GL.registerContext(ctx, webGLContextAttributes);
        return handle;
      },
  registerContext:(ctx, webGLContextAttributes) => {
        var handle = GL.getNewId(GL.contexts);
        var context = {
          handle,
          attributes: webGLContextAttributes,
          version: webGLContextAttributes.majorVersion,
          GLctx: ctx
        };
        if (ctx.canvas) ctx.canvas.GLctxObject = context;
        GL.contexts[handle] = context;
        if (typeof webGLContextAttributes.enableExtensionsByDefault == 'undefined' || webGLContextAttributes.enableExtensionsByDefault) {
          GL.initExtensions(context);
        }
        return handle;
      },
  makeContextCurrent:(contextHandle) => {
        GL.currentContext = GL.contexts[contextHandle];
        Module['ctx'] = GLctx = GL.currentContext?.GLctx;
        return !(contextHandle && !GLctx);
      },
  getContext:(contextHandle) => {
        return GL.contexts[contextHandle];
      },
  deleteContext:(contextHandle) => {
        if (GL.currentContext === GL.contexts[contextHandle]) {
          GL.currentContext = null;
        }
        if (typeof JSEvents == 'object') {
          JSEvents.removeAllHandlersOnTarget(GL.contexts[contextHandle].GLctx.canvas);
        }
        if (GL.contexts[contextHandle]?.GLctx.canvas) {
          GL.contexts[contextHandle].GLctx.canvas.GLctxObject = undefined;
        }
        GL.contexts[contextHandle] = null;
      },
  initExtensions:(context) => {
        context ||= GL.currentContext;
        if (context.initExtensionsDone) return;
        context.initExtensionsDone = true;
        var GLctx = context.GLctx;
        context.compressionExt = GLctx.getExtension('WEBGL_compressed_texture_s3tc');
        context.anisotropicExt = GLctx.getExtension('EXT_texture_filter_anisotropic');
        webgl_enable_WEBGL_multi_draw(GLctx);
        webgl_enable_EXT_polygon_offset_clamp(GLctx);
        webgl_enable_EXT_clip_control(GLctx);
        webgl_enable_WEBGL_polygon_mode(GLctx);
        webgl_enable_WEBGL_draw_instanced_base_vertex_base_instance(GLctx);
        webgl_enable_WEBGL_multi_draw_instanced_base_vertex_base_instance(GLctx);
        if (context.version >= 2) {
          GLctx.disjointTimerQueryExt = GLctx.getExtension("EXT_disjoint_timer_query_webgl2");
        }
        if (context.version < 2 || !GLctx.disjointTimerQueryExt)
        {
          GLctx.disjointTimerQueryExt = GLctx.getExtension("EXT_disjoint_timer_query");
        }
        for (var ext of getEmscriptenSupportedExtensions(GLctx)) {
          if (!ext.includes('lose_context') && !ext.includes('debug')) {
            GLctx.getExtension(ext);
          }
        }
      },
  };
  var webglPowerPreferences = ["default","low-power","high-performance"];
  var _emscripten_webgl_do_create_context = (target, attributes) => {
      var attr32 = ((attributes)>>2);
      var powerPreference = HEAP32[attr32 + (8>>2)];
      var contextAttributes = {
        'alpha': !!HEAP8[attributes + 0],
        'depth': !!HEAP8[attributes + 1],
        'stencil': !!HEAP8[attributes + 2],
        'antialias': !!HEAP8[attributes + 3],
        'premultipliedAlpha': !!HEAP8[attributes + 4],
        'preserveDrawingBuffer': !!HEAP8[attributes + 5],
        'powerPreference': webglPowerPreferences[powerPreference],
        'failIfMajorPerformanceCaveat': !!HEAP8[attributes + 12],
        majorVersion: HEAP32[attr32 + (16>>2)],
        minorVersion: HEAP32[attr32 + (20>>2)],
        enableExtensionsByDefault: HEAP8[attributes + 24],
        explicitSwapControl: HEAP8[attributes + 25],
        proxyContextToMainThread: HEAP32[attr32 + (28>>2)],
        renderViaOffscreenBackBuffer: HEAP8[attributes + 32]
      };
      var canvas = findCanvasEventTarget(target);
      if (!canvas) {
        return 0;
      }
      if (contextAttributes.explicitSwapControl) {
        return 0;
      }
      var contextHandle = GL.createContext(canvas, contextAttributes);
      return contextHandle;
    };
  var _emscripten_webgl_create_context = _emscripten_webgl_do_create_context;
  var _emscripten_webgl_make_context_current = (contextHandle) => {
      var success = GL.makeContextCurrent(contextHandle);
      return success ? 0 : -5;
    };
  var ENV = {
  };
  var getExecutableName = () => thisProgram || './this.program';
  var getEnvStrings = () => {
      if (!getEnvStrings.strings) {
        var lang = ((typeof navigator == 'object' && navigator.language) || 'C').replace('-', '_') + '.UTF-8';
        var env = {
          'USER': 'web_user',
          'LOGNAME': 'web_user',
          'PATH': '/',
          'PWD': '/',
          'HOME': '/home/web_user',
          'LANG': lang,
          '_': getExecutableName()
        };
        for (var x in ENV) {
          if (ENV[x] === undefined) delete env[x];
          else env[x] = ENV[x];
        }
        var strings = [];
        for (var x in env) {
          strings.push(`${x}=${env[x]}`);
        }
        getEnvStrings.strings = strings;
      }
      return getEnvStrings.strings;
    };
  var _environ_get = (__environ, environ_buf) => {
      var bufSize = 0;
      var envp = 0;
      for (var string of getEnvStrings()) {
        var ptr = environ_buf + bufSize;
        HEAPU32[(((__environ)+(envp))>>2)] = ptr;
        bufSize += stringToUTF8(string, ptr, Infinity) + 1;
        envp += 4;
      }
      return 0;
    };
  var _environ_sizes_get = (penviron_count, penviron_buf_size) => {
      var strings = getEnvStrings();
      HEAPU32[((penviron_count)>>2)] = strings.length;
      var bufSize = 0;
      for (var string of strings) {
        bufSize += lengthBytesUTF8(string) + 1;
      }
      HEAPU32[((penviron_buf_size)>>2)] = bufSize;
      return 0;
    };
  function _fd_close(fd) {
  try {
      var stream = SYSCALLS.getStreamFromFD(fd);
      FS.close(stream);
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return e.errno;
  }
  }
  function _fd_fdstat_get(fd, pbuf) {
  try {
      var rightsBase = 0;
      var rightsInheriting = 0;
      var flags = 0;
      {
        var stream = SYSCALLS.getStreamFromFD(fd);
        var type = stream.tty ? 2 :
                   FS.isDir(stream.mode) ? 3 :
                   FS.isLink(stream.mode) ? 7 :
                   4;
      }
      HEAP8[pbuf] = type;
      HEAP16[(((pbuf)+(2))>>1)] = flags;
      HEAP64[(((pbuf)+(8))>>3)] = BigInt(rightsBase);
      HEAP64[(((pbuf)+(16))>>3)] = BigInt(rightsInheriting);
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return e.errno;
  }
  }
  var doReadv = (stream, iov, iovcnt, offset) => {
      var ret = 0;
      for (var i = 0; i < iovcnt; i++) {
        var ptr = HEAPU32[((iov)>>2)];
        var len = HEAPU32[(((iov)+(4))>>2)];
        iov += 8;
        var curr = FS.read(stream, HEAP8, ptr, len, offset);
        if (curr < 0) return -1;
        ret += curr;
        if (curr < len) break;
        if (typeof offset != 'undefined') {
          offset += curr;
        }
      }
      return ret;
    };
  function _fd_pread(fd, iov, iovcnt, offset, pnum) {
    offset = bigintToI53Checked(offset);
  try {
      if (isNaN(offset)) return 61;
      var stream = SYSCALLS.getStreamFromFD(fd)
      var num = doReadv(stream, iov, iovcnt, offset);
      HEAPU32[((pnum)>>2)] = num;
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return e.errno;
  }
  ;
  }
  var doWritev = (stream, iov, iovcnt, offset) => {
      var ret = 0;
      for (var i = 0; i < iovcnt; i++) {
        var ptr = HEAPU32[((iov)>>2)];
        var len = HEAPU32[(((iov)+(4))>>2)];
        iov += 8;
        var curr = FS.write(stream, HEAP8, ptr, len, offset);
        if (curr < 0) return -1;
        ret += curr;
        if (curr < len) {
          break;
        }
        if (typeof offset != 'undefined') {
          offset += curr;
        }
      }
      return ret;
    };
  function _fd_pwrite(fd, iov, iovcnt, offset, pnum) {
    offset = bigintToI53Checked(offset);
  try {
      if (isNaN(offset)) return 61;
      var stream = SYSCALLS.getStreamFromFD(fd)
      var num = doWritev(stream, iov, iovcnt, offset);
      HEAPU32[((pnum)>>2)] = num;
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return e.errno;
  }
  ;
  }
  function _fd_read(fd, iov, iovcnt, pnum) {
  try {
      var stream = SYSCALLS.getStreamFromFD(fd);
      var num = doReadv(stream, iov, iovcnt);
      HEAPU32[((pnum)>>2)] = num;
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return e.errno;
  }
  }
  function _fd_seek(fd, offset, whence, newOffset) {
    offset = bigintToI53Checked(offset);
  try {
      if (isNaN(offset)) return 61;
      var stream = SYSCALLS.getStreamFromFD(fd);
      FS.llseek(stream, offset, whence);
      HEAP64[((newOffset)>>3)] = BigInt(stream.position);
      if (stream.getdents && offset === 0 && whence === 0) stream.getdents = null;
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return e.errno;
  }
  ;
  }
  function _fd_write(fd, iov, iovcnt, pnum) {
  try {
      var stream = SYSCALLS.getStreamFromFD(fd);
      var num = doWritev(stream, iov, iovcnt);
      HEAPU32[((pnum)>>2)] = num;
      return 0;
    } catch (e) {
    if (typeof FS == 'undefined' || !(e.name === 'ErrnoError')) throw e;
    return e.errno;
  }
  }
  var _emscripten_glActiveTexture = (x0) => GLctx.activeTexture(x0);
  var _glActiveTexture = _emscripten_glActiveTexture;
  var _emscripten_glAttachShader = (program, shader) => {
      GLctx.attachShader(GL.programs[program], GL.shaders[shader]);
    };
  var _glAttachShader = _emscripten_glAttachShader;
  var _emscripten_glBeginQuery = (target, id) => {
      GLctx.beginQuery(target, GL.queries[id]);
    };
  var _glBeginQuery = _emscripten_glBeginQuery;
  var _emscripten_glBeginTransformFeedback = (x0) => GLctx.beginTransformFeedback(x0);
  var _glBeginTransformFeedback = _emscripten_glBeginTransformFeedback;
  var _emscripten_glBindAttribLocation = (program, index, name) => {
      GLctx.bindAttribLocation(GL.programs[program], index, UTF8ToString(name));
    };
  var _glBindAttribLocation = _emscripten_glBindAttribLocation;
  var _emscripten_glBindBuffer = (target, buffer) => {
      if (target == 0x8892  ) {
        GLctx.currentArrayBufferBinding = buffer;
        GLImmediate.lastArrayBuffer = buffer;
      } else if (target == 0x8893  ) {
        GLctx.currentElementArrayBufferBinding = buffer;
      }
      if (target == 0x88EB  ) {
        GLctx.currentPixelPackBufferBinding = buffer;
      } else if (target == 0x88EC  ) {
        GLctx.currentPixelUnpackBufferBinding = buffer;
      }
      GLctx.bindBuffer(target, GL.buffers[buffer]);
    };
  var _glBindBuffer = _emscripten_glBindBuffer;
  var _emscripten_glBindBufferBase = (target, index, buffer) => {
      GLctx.bindBufferBase(target, index, GL.buffers[buffer]);
    };
  var _glBindBufferBase = _emscripten_glBindBufferBase;
  var _emscripten_glBindBufferRange = (target, index, buffer, offset, ptrsize) => {
      GLctx.bindBufferRange(target, index, GL.buffers[buffer], offset, ptrsize);
    };
  var _glBindBufferRange = _emscripten_glBindBufferRange;
  var _emscripten_glBindFramebuffer = (target, framebuffer) => {
      GLctx.bindFramebuffer(target, GL.framebuffers[framebuffer]);
    };
  var _glBindFramebuffer = _emscripten_glBindFramebuffer;
  var _emscripten_glBindRenderbuffer = (target, renderbuffer) => {
      GLctx.bindRenderbuffer(target, GL.renderbuffers[renderbuffer]);
    };
  var _glBindRenderbuffer = _emscripten_glBindRenderbuffer;
  var _emscripten_glBindSampler = (unit, sampler) => {
      GLctx.bindSampler(unit, GL.samplers[sampler]);
    };
  var _glBindSampler = _emscripten_glBindSampler;
  var _emscripten_glBindTexture = (target, texture) => {
      GLctx.bindTexture(target, GL.textures[texture]);
    };
  var _glBindTexture = _emscripten_glBindTexture;
  var _emscripten_glBindTransformFeedback = (target, id) => {
      GLctx.bindTransformFeedback(target, GL.transformFeedbacks[id]);
    };
  var _glBindTransformFeedback = _emscripten_glBindTransformFeedback;
  var _emscripten_glEnableVertexAttribArray = (index) => {
      GLctx.enableVertexAttribArray(index);
    };
  var _glEnableVertexAttribArray = _emscripten_glEnableVertexAttribArray;
  var _emscripten_glVertexAttribPointer = (index, size, type, normalized, stride, ptr) => {
      GLctx.vertexAttribPointer(index, size, type, !!normalized, stride, ptr);
    };
  var _glVertexAttribPointer = _emscripten_glVertexAttribPointer;
  var _emscripten_glEnableClientState = (cap) => {
      var attrib = GLEmulation.getAttributeFromCapability(cap);
      if (attrib === null) {
        return;
      }
      if (!GLImmediate.enabledClientAttributes[attrib]) {
        GLImmediate.enabledClientAttributes[attrib] = true;
        GLImmediate.totalEnabledClientAttributes++;
        GLImmediate.currentRenderer = null;
        GL.enableVertexAttribArray(attrib);
        if (GLEmulation.currentVao) GLEmulation.currentVao.enabledClientStates[cap] = 1;
        GLImmediate.modifiedClientAttributes = true;
      }
    };
  var _glEnableClientState = _emscripten_glEnableClientState;
  var emulGlBindVertexArray = (vao) => {
      GLEmulation.currentVao = null;
      GLImmediate.lastRenderer?.cleanup();
      _glBindBuffer(GLctx.ARRAY_BUFFER, 0);
      _glBindBuffer(GLctx.ELEMENT_ARRAY_BUFFER, 0);
      for (var vaa in GLEmulation.enabledVertexAttribArrays) {
        GLctx.disableVertexAttribArray(vaa);
      }
      GLEmulation.enabledVertexAttribArrays = {};
      GLImmediate.enabledClientAttributes = [0, 0];
      GLImmediate.totalEnabledClientAttributes = 0;
      GLImmediate.modifiedClientAttributes = true;
      if (vao) {
        var info = GLEmulation.vaos[vao];
        _glBindBuffer(GLctx.ARRAY_BUFFER, info.arrayBuffer);
        _glBindBuffer(GLctx.ELEMENT_ARRAY_BUFFER, info.elementArrayBuffer);
        for (var vaa in info.enabledVertexAttribArrays) {
          _glEnableVertexAttribArray(vaa);
        }
        for (var vaa in info.vertexAttribPointers) {
          _glVertexAttribPointer(...info.vertexAttribPointers[vaa]);
        }
        for (var attrib in info.enabledClientStates) {
          _glEnableClientState(attrib|0);
        }
        GLEmulation.currentVao = info;
      }
    };
  var _emscripten_glBindVertexArray = (vao) => {
      emulGlBindVertexArray(vao);
      var ibo = GLctx.getParameter(0x8895  );
      GLctx.currentElementArrayBufferBinding = ibo ? (ibo.name | 0) : 0;
    };
  var _glBindVertexArray = _emscripten_glBindVertexArray;
  var _emscripten_glBlendColor = (x0, x1, x2, x3) => GLctx.blendColor(x0, x1, x2, x3);
  var _glBlendColor = _emscripten_glBlendColor;
  var _emscripten_glBlendEquation = (x0) => GLctx.blendEquation(x0);
  var _glBlendEquation = _emscripten_glBlendEquation;
  var _emscripten_glBlendEquationSeparate = (x0, x1) => GLctx.blendEquationSeparate(x0, x1);
  var _glBlendEquationSeparate = _emscripten_glBlendEquationSeparate;
  var _emscripten_glBlendFunc = (x0, x1) => GLctx.blendFunc(x0, x1);
  var _glBlendFunc = _emscripten_glBlendFunc;
  var _emscripten_glBlendFuncSeparate = (x0, x1, x2, x3) => GLctx.blendFuncSeparate(x0, x1, x2, x3);
  var _glBlendFuncSeparate = _emscripten_glBlendFuncSeparate;
  var _emscripten_glBlitFramebuffer = (x0, x1, x2, x3, x4, x5, x6, x7, x8, x9) => GLctx.blitFramebuffer(x0, x1, x2, x3, x4, x5, x6, x7, x8, x9);
  var _glBlitFramebuffer = _emscripten_glBlitFramebuffer;
  var _emscripten_glBufferData = (target, size, data, usage) => {
      switch (usage) {
        case 0x88E1:
        case 0x88E2:
          usage = 0x88E0;
          break;
        case 0x88E5:
        case 0x88E6:
          usage = 0x88E4;
          break;
        case 0x88E9:
        case 0x88EA:
          usage = 0x88E8;
          break;
      }
      if (true) {
        if (data && size) {
          GLctx.bufferData(target, HEAPU8, usage, data, size);
        } else {
          GLctx.bufferData(target, size, usage);
        }
        return;
      }
    };
  var _glBufferData = _emscripten_glBufferData;
  var _emscripten_glBufferSubData = (target, offset, size, data) => {
      if (true) {
        size && GLctx.bufferSubData(target, offset, HEAPU8, data, size);
        return;
      }
    };
  var _glBufferSubData = _emscripten_glBufferSubData;
  var _emscripten_glCheckFramebufferStatus = (x0) => GLctx.checkFramebufferStatus(x0);
  var _glCheckFramebufferStatus = _emscripten_glCheckFramebufferStatus;
  var _emscripten_glClear = (x0) => GLctx.clear(x0);
  var _glClear = _emscripten_glClear;
  var _emscripten_glClearBufferfi = (x0, x1, x2, x3) => GLctx.clearBufferfi(x0, x1, x2, x3);
  var _glClearBufferfi = _emscripten_glClearBufferfi;
  var _emscripten_glClearBufferfv = (buffer, drawbuffer, value) => {
      GLctx.clearBufferfv(buffer, drawbuffer, HEAPF32, ((value)>>2));
    };
  var _glClearBufferfv = _emscripten_glClearBufferfv;
  var _emscripten_glClearBufferiv = (buffer, drawbuffer, value) => {
      GLctx.clearBufferiv(buffer, drawbuffer, HEAP32, ((value)>>2));
    };
  var _glClearBufferiv = _emscripten_glClearBufferiv;
  var _emscripten_glClearBufferuiv = (buffer, drawbuffer, value) => {
      GLctx.clearBufferuiv(buffer, drawbuffer, HEAPU32, ((value)>>2));
    };
  var _glClearBufferuiv = _emscripten_glClearBufferuiv;
  var _emscripten_glClearColor = (x0, x1, x2, x3) => GLctx.clearColor(x0, x1, x2, x3);
  var _glClearColor = _emscripten_glClearColor;
  var _emscripten_glClearDepthf = (x0) => GLctx.clearDepth(x0);
  var _glClearDepthf = _emscripten_glClearDepthf;
  var _emscripten_glClearStencil = (x0) => GLctx.clearStencil(x0);
  var _glClearStencil = _emscripten_glClearStencil;
  var _emscripten_glClientActiveTexture = (texture) => {
      GLImmediate.clientActiveTexture = texture - 0x84C0;
    };
  var _glClientActiveTexture = _emscripten_glClientActiveTexture;
  var _emscripten_glClientWaitSync = (sync, flags, timeout) => {
      timeout = Number(timeout);
      return GLctx.clientWaitSync(GL.syncs[sync], flags, timeout);
    };
  var _glClientWaitSync = _emscripten_glClientWaitSync;
  var _emscripten_glColor4f = (r, g, b, a) => {
      r = Math.max(Math.min(r, 1), 0);
      g = Math.max(Math.min(g, 1), 0);
      b = Math.max(Math.min(b, 1), 0);
      a = Math.max(Math.min(a, 1), 0);
      if (GLImmediate.mode >= 0) {
        var start = GLImmediate.vertexCounter << 2;
        GLImmediate.vertexDataU8[start + 0] = r * 255;
        GLImmediate.vertexDataU8[start + 1] = g * 255;
        GLImmediate.vertexDataU8[start + 2] = b * 255;
        GLImmediate.vertexDataU8[start + 3] = a * 255;
        GLImmediate.vertexCounter++;
        GLImmediate.addRendererComponent(GLImmediate.COLOR, 4, GLctx.UNSIGNED_BYTE);
      } else {
        GLImmediate.clientColor[0] = r;
        GLImmediate.clientColor[1] = g;
        GLImmediate.clientColor[2] = b;
        GLImmediate.clientColor[3] = a;
        GLctx.vertexAttrib4fv(GLImmediate.COLOR, GLImmediate.clientColor);
      }
    };
  var _glColor4f = _emscripten_glColor4f;
  var _emscripten_glColorMask = (red, green, blue, alpha) => {
      GLctx.colorMask(!!red, !!green, !!blue, !!alpha);
    };
  var _glColorMask = _emscripten_glColorMask;
  var _emscripten_glColorPointer = (size, type, stride, pointer) => {
      GLImmediate.setClientAttribute(GLImmediate.COLOR, size, type, stride, pointer);
      if (GLctx.currentArrayBufferBinding) {
        GLctx.vertexAttribPointer(GLImmediate.COLOR, size, type, true, stride, pointer);
      }
    };
  var _glColorPointer = _emscripten_glColorPointer;
  var _emscripten_glCompileShader = (shader) => {
      GLctx.compileShader(GL.shaders[shader]);
    };
  var _glCompileShader = _emscripten_glCompileShader;
  var _emscripten_glCompressedTexImage2D = (target, level, internalFormat, width, height, border, imageSize, data) => {
      if (true) {
        if (GLctx.currentPixelUnpackBufferBinding || !imageSize) {
          GLctx.compressedTexImage2D(target, level, internalFormat, width, height, border, imageSize, data);
          return;
        }
        GLctx.compressedTexImage2D(target, level, internalFormat, width, height, border, HEAPU8, data, imageSize);
        return;
      }
    };
  var _glCompressedTexImage2D = _emscripten_glCompressedTexImage2D;
  var _emscripten_glCompressedTexImage3D = (target, level, internalFormat, width, height, depth, border, imageSize, data) => {
      if (GLctx.currentPixelUnpackBufferBinding) {
        GLctx.compressedTexImage3D(target, level, internalFormat, width, height, depth, border, imageSize, data);
      } else {
        GLctx.compressedTexImage3D(target, level, internalFormat, width, height, depth, border, HEAPU8, data, imageSize);
      }
    };
  var _glCompressedTexImage3D = _emscripten_glCompressedTexImage3D;
  var _emscripten_glCompressedTexSubImage2D = (target, level, xoffset, yoffset, width, height, format, imageSize, data) => {
      if (true) {
        if (GLctx.currentPixelUnpackBufferBinding || !imageSize) {
          GLctx.compressedTexSubImage2D(target, level, xoffset, yoffset, width, height, format, imageSize, data);
          return;
        }
        GLctx.compressedTexSubImage2D(target, level, xoffset, yoffset, width, height, format, HEAPU8, data, imageSize);
        return;
      }
    };
  var _glCompressedTexSubImage2D = _emscripten_glCompressedTexSubImage2D;
  var _emscripten_glCompressedTexSubImage3D = (target, level, xoffset, yoffset, zoffset, width, height, depth, format, imageSize, data) => {
      if (GLctx.currentPixelUnpackBufferBinding) {
        GLctx.compressedTexSubImage3D(target, level, xoffset, yoffset, zoffset, width, height, depth, format, imageSize, data);
      } else {
        GLctx.compressedTexSubImage3D(target, level, xoffset, yoffset, zoffset, width, height, depth, format, HEAPU8, data, imageSize);
      }
    };
  var _glCompressedTexSubImage3D = _emscripten_glCompressedTexSubImage3D;
  var _emscripten_glCopyBufferSubData = (x0, x1, x2, x3, x4) => GLctx.copyBufferSubData(x0, x1, x2, x3, x4);
  var _glCopyBufferSubData = _emscripten_glCopyBufferSubData;
  var _emscripten_glCopyTexImage2D = (x0, x1, x2, x3, x4, x5, x6, x7) => GLctx.copyTexImage2D(x0, x1, x2, x3, x4, x5, x6, x7);
  var _glCopyTexImage2D = _emscripten_glCopyTexImage2D;
  var _emscripten_glCopyTexSubImage2D = (x0, x1, x2, x3, x4, x5, x6, x7) => GLctx.copyTexSubImage2D(x0, x1, x2, x3, x4, x5, x6, x7);
  var _glCopyTexSubImage2D = _emscripten_glCopyTexSubImage2D;
  var _emscripten_glCopyTexSubImage3D = (x0, x1, x2, x3, x4, x5, x6, x7, x8) => GLctx.copyTexSubImage3D(x0, x1, x2, x3, x4, x5, x6, x7, x8);
  var _glCopyTexSubImage3D = _emscripten_glCopyTexSubImage3D;
  var _emscripten_glCreateProgram = () => {
      var id = GL.getNewId(GL.programs);
      var program = GLctx.createProgram();
      program.name = id;
      program.maxUniformLength = program.maxAttributeLength = program.maxUniformBlockNameLength = 0;
      program.uniformIdCounter = 1;
      GL.programs[id] = program;
      return id;
    };
  var _glCreateProgram = _emscripten_glCreateProgram;
  var _emscripten_glCreateShader = (shaderType) => {
      var id = GL.getNewId(GL.shaders);
      GL.shaders[id] = GLctx.createShader(shaderType);
      return id;
    };
  var _glCreateShader = _emscripten_glCreateShader;
  var _emscripten_glCullFace = (x0) => GLctx.cullFace(x0);
  var _glCullFace = _emscripten_glCullFace;
  var _emscripten_glDeleteBuffers = (n, buffers) => {
      for (var i = 0; i < n; i++) {
        var id = HEAP32[(((buffers)+(i*4))>>2)];
        var buffer = GL.buffers[id];
        if (!buffer) continue;
        GLctx.deleteBuffer(buffer);
        buffer.name = 0;
        GL.buffers[id] = null;
        if (id == GLctx.currentArrayBufferBinding) GLctx.currentArrayBufferBinding = 0;
        if (id == GLctx.currentElementArrayBufferBinding) GLctx.currentElementArrayBufferBinding = 0;
        if (id == GLctx.currentPixelPackBufferBinding) GLctx.currentPixelPackBufferBinding = 0;
        if (id == GLctx.currentPixelUnpackBufferBinding) GLctx.currentPixelUnpackBufferBinding = 0;
      }
    };
  var _glDeleteBuffers = _emscripten_glDeleteBuffers;
  var _emscripten_glDeleteFramebuffers = (n, framebuffers) => {
      for (var i = 0; i < n; ++i) {
        var id = HEAP32[(((framebuffers)+(i*4))>>2)];
        var framebuffer = GL.framebuffers[id];
        if (!framebuffer) continue;
        GLctx.deleteFramebuffer(framebuffer);
        framebuffer.name = 0;
        GL.framebuffers[id] = null;
      }
    };
  var _glDeleteFramebuffers = _emscripten_glDeleteFramebuffers;
  var _emscripten_glDeleteProgram = (id) => {
      if (!id) return;
      var program = GL.programs[id];
      if (!program) {
        GL.recordError(0x501  );
        return;
      }
      GLctx.deleteProgram(program);
      program.name = 0;
      GL.programs[id] = null;
    };
  var _glDeleteProgram = _emscripten_glDeleteProgram;
  var _emscripten_glDeleteQueries = (n, ids) => {
      for (var i = 0; i < n; i++) {
        var id = HEAP32[(((ids)+(i*4))>>2)];
        var query = GL.queries[id];
        if (!query) continue;
        GLctx.deleteQuery(query);
        GL.queries[id] = null;
      }
    };
  var _glDeleteQueries = _emscripten_glDeleteQueries;
  var _emscripten_glDeleteRenderbuffers = (n, renderbuffers) => {
      for (var i = 0; i < n; i++) {
        var id = HEAP32[(((renderbuffers)+(i*4))>>2)];
        var renderbuffer = GL.renderbuffers[id];
        if (!renderbuffer) continue;
        GLctx.deleteRenderbuffer(renderbuffer);
        renderbuffer.name = 0;
        GL.renderbuffers[id] = null;
      }
    };
  var _glDeleteRenderbuffers = _emscripten_glDeleteRenderbuffers;
  var _emscripten_glDeleteSamplers = (n, samplers) => {
      for (var i = 0; i < n; i++) {
        var id = HEAP32[(((samplers)+(i*4))>>2)];
        var sampler = GL.samplers[id];
        if (!sampler) continue;
        GLctx.deleteSampler(sampler);
        sampler.name = 0;
        GL.samplers[id] = null;
      }
    };
  var _glDeleteSamplers = _emscripten_glDeleteSamplers;
  var _emscripten_glDeleteShader = (id) => {
      if (!id) return;
      var shader = GL.shaders[id];
      if (!shader) {
        GL.recordError(0x501  );
        return;
      }
      GLctx.deleteShader(shader);
      GL.shaders[id] = null;
    };
  var _glDeleteShader = _emscripten_glDeleteShader;
  var _emscripten_glDeleteSync = (id) => {
      if (!id) return;
      var sync = GL.syncs[id];
      if (!sync) {
        GL.recordError(0x501  );
        return;
      }
      GLctx.deleteSync(sync);
      sync.name = 0;
      GL.syncs[id] = null;
    };
  var _glDeleteSync = _emscripten_glDeleteSync;
  var _emscripten_glDeleteTextures = (n, textures) => {
      for (var i = 0; i < n; i++) {
        var id = HEAP32[(((textures)+(i*4))>>2)];
        var texture = GL.textures[id];
        if (!texture) continue;
        GLctx.deleteTexture(texture);
        texture.name = 0;
        GL.textures[id] = null;
      }
    };
  var _glDeleteTextures = _emscripten_glDeleteTextures;
  var _emscripten_glDeleteTransformFeedbacks = (n, ids) => {
      for (var i = 0; i < n; i++) {
        var id = HEAP32[(((ids)+(i*4))>>2)];
        var transformFeedback = GL.transformFeedbacks[id];
        if (!transformFeedback) continue;
        GLctx.deleteTransformFeedback(transformFeedback);
        transformFeedback.name = 0;
        GL.transformFeedbacks[id] = null;
      }
    };
  var _glDeleteTransformFeedbacks = _emscripten_glDeleteTransformFeedbacks;
  var emulGlDeleteVertexArrays = (n, vaos) => {
      for (var i = 0; i < n; i++) {
        var id = HEAP32[(((vaos)+(i*4))>>2)];
        GLEmulation.vaos[id] = null;
        if (GLEmulation.currentVao?.id == id) GLEmulation.currentVao = null;
      }
    };
  var _emscripten_glDeleteVertexArrays = (n, vaos) => {
      emulGlDeleteVertexArrays(n, vaos);
    };
  var _glDeleteVertexArrays = _emscripten_glDeleteVertexArrays;
  var _emscripten_glDepthFunc = (x0) => GLctx.depthFunc(x0);
  var _glDepthFunc = _emscripten_glDepthFunc;
  var _emscripten_glDepthMask = (flag) => {
      GLctx.depthMask(!!flag);
    };
  var _glDepthMask = _emscripten_glDepthMask;
  var _emscripten_glDepthRangef = (x0, x1) => GLctx.depthRange(x0, x1);
  var _glDepthRangef = _emscripten_glDepthRangef;
  var _emscripten_glDetachShader = (program, shader) => {
      GLctx.detachShader(GL.programs[program], GL.shaders[shader]);
    };
  var _glDetachShader = _emscripten_glDetachShader;
  var _emscripten_glDisable = (x0) => GLctx.disable(x0);
  var _glDisable = _emscripten_glDisable;
  var _emscripten_glDisableClientState = (cap) => {
      var attrib = GLEmulation.getAttributeFromCapability(cap);
      if (attrib === null) {
        return;
      }
      if (GLImmediate.enabledClientAttributes[attrib]) {
        GLImmediate.enabledClientAttributes[attrib] = false;
        GLImmediate.totalEnabledClientAttributes--;
        GLImmediate.currentRenderer = null;
        GL.disableVertexAttribArray(attrib);
        if (GLEmulation.currentVao) delete GLEmulation.currentVao.enabledClientStates[cap];
        GLImmediate.modifiedClientAttributes = true;
      }
    };
  var _glDisableClientState = _emscripten_glDisableClientState;
  var _emscripten_glDisableVertexAttribArray = (index) => {
      GLctx.disableVertexAttribArray(index);
    };
  var _glDisableVertexAttribArray = _emscripten_glDisableVertexAttribArray;
  var _emscripten_glDrawArrays = (mode, first, count) => {
      if (GLImmediate.totalEnabledClientAttributes == 0 && mode <= 6) {
        GLctx.drawArrays(mode, first, count);
        return;
      }
      GLImmediate.prepareClientAttributes(count, false);
      GLImmediate.mode = mode;
      if (!GLctx.currentArrayBufferBinding) {
        GLImmediate.vertexData = HEAPF32.subarray((((GLImmediate.vertexPointer)>>2)), ((GLImmediate.vertexPointer + (first+count)*GLImmediate.stride)>>2));
        GLImmediate.firstVertex = first;
        GLImmediate.lastVertex = first + count;
      }
      GLImmediate.flush(null, first);
      GLImmediate.mode = -1;
    };
  var _glDrawArrays = _emscripten_glDrawArrays;
  var _emscripten_glDrawArraysInstanced = (mode, first, count, primcount) => {
      GLctx.drawArraysInstanced(mode, first, count, primcount);
    };
  var _glDrawArraysInstanced = _emscripten_glDrawArraysInstanced;
  var tempFixedLengthArray = [];
  var _emscripten_glDrawBuffers = (n, bufs) => {
      var bufArray = tempFixedLengthArray[n];
      for (var i = 0; i < n; i++) {
        bufArray[i] = HEAP32[(((bufs)+(i*4))>>2)];
      }
      GLctx.drawBuffers(bufArray);
    };
  var _glDrawBuffers = _emscripten_glDrawBuffers;
  var _emscripten_glDrawElements = (mode, count, type, indices, start, end) => {
      if (GLImmediate.totalEnabledClientAttributes == 0 && mode <= 6 && GLctx.currentElementArrayBufferBinding) {
        GLctx.drawElements(mode, count, type, indices);
        return;
      }
      GLImmediate.prepareClientAttributes(count, false);
      GLImmediate.mode = mode;
      if (!GLctx.currentArrayBufferBinding) {
        GLImmediate.firstVertex = end ? start : HEAP8.length;
        GLImmediate.lastVertex = end ? end + 1 : 0;
        start = GLImmediate.vertexPointer;
        if (end) {
          end = GLImmediate.vertexPointer + (end +1 ) * GLImmediate.stride;
          GLImmediate.vertexData = HEAPF32.subarray(((start)>>2), ((end)>>2));
        } else {
          GLImmediate.vertexData = HEAPF32.subarray(((start)>>2));
        }
      }
      GLImmediate.flush(count, 0, indices);
      GLImmediate.mode = -1;
    };
  var _glDrawElements = _emscripten_glDrawElements;
  var _emscripten_glDrawElementsInstanced = (mode, count, type, indices, primcount) => {
      GLctx.drawElementsInstanced(mode, count, type, indices, primcount);
    };
  var _glDrawElementsInstanced = _emscripten_glDrawElementsInstanced;
  var _emscripten_glDrawRangeElements = (mode, start, end, count, type, indices) => {
      _glDrawElements(mode, count, type, indices, start, end);
    };
  var _glDrawRangeElements = _emscripten_glDrawRangeElements;
  var _emscripten_glEnable = (x0) => GLctx.enable(x0);
  var _glEnable = _emscripten_glEnable;
  var _emscripten_glEndQuery = (x0) => GLctx.endQuery(x0);
  var _glEndQuery = _emscripten_glEndQuery;
  var _emscripten_glEndTransformFeedback = () => GLctx.endTransformFeedback();
  var _glEndTransformFeedback = _emscripten_glEndTransformFeedback;
  var _emscripten_glFenceSync = (condition, flags) => {
      var sync = GLctx.fenceSync(condition, flags);
      if (sync) {
        var id = GL.getNewId(GL.syncs);
        sync.name = id;
        GL.syncs[id] = sync;
        return id;
      }
      return 0;
    };
  var _glFenceSync = _emscripten_glFenceSync;
  var _emscripten_glFinish = () => GLctx.finish();
  var _glFinish = _emscripten_glFinish;
  var _emscripten_glFlush = () => GLctx.flush();
  var _glFlush = _emscripten_glFlush;
  var _emscripten_glFramebufferRenderbuffer = (target, attachment, renderbuffertarget, renderbuffer) => {
      GLctx.framebufferRenderbuffer(target, attachment, renderbuffertarget,
                                         GL.renderbuffers[renderbuffer]);
    };
  var _glFramebufferRenderbuffer = _emscripten_glFramebufferRenderbuffer;
  var _emscripten_glFramebufferTexture2D = (target, attachment, textarget, texture, level) => {
      GLctx.framebufferTexture2D(target, attachment, textarget,
                                      GL.textures[texture], level);
    };
  var _glFramebufferTexture2D = _emscripten_glFramebufferTexture2D;
  var _emscripten_glFramebufferTextureLayer = (target, attachment, texture, level, layer) => {
      GLctx.framebufferTextureLayer(target, attachment, GL.textures[texture], level, layer);
    };
  var _glFramebufferTextureLayer = _emscripten_glFramebufferTextureLayer;
  var _emscripten_glFrontFace = (x0) => GLctx.frontFace(x0);
  var _glFrontFace = _emscripten_glFrontFace;
  var _emscripten_glGenBuffers = (n, buffers) => {
      GL.genObject(n, buffers, 'createBuffer', GL.buffers
        );
    };
  var _glGenBuffers = _emscripten_glGenBuffers;
  var _emscripten_glGenFramebuffers = (n, ids) => {
      GL.genObject(n, ids, 'createFramebuffer', GL.framebuffers
        );
    };
  var _glGenFramebuffers = _emscripten_glGenFramebuffers;
  var _emscripten_glGenQueries = (n, ids) => {
      GL.genObject(n, ids, 'createQuery', GL.queries
        );
    };
  var _glGenQueries = _emscripten_glGenQueries;
  var _emscripten_glGenRenderbuffers = (n, renderbuffers) => {
      GL.genObject(n, renderbuffers, 'createRenderbuffer', GL.renderbuffers
        );
    };
  var _glGenRenderbuffers = _emscripten_glGenRenderbuffers;
  var _emscripten_glGenSamplers = (n, samplers) => {
      GL.genObject(n, samplers, 'createSampler', GL.samplers
        );
    };
  var _glGenSamplers = _emscripten_glGenSamplers;
  var _emscripten_glGenTextures = (n, textures) => {
      GL.genObject(n, textures, 'createTexture', GL.textures
        );
    };
  var _glGenTextures = _emscripten_glGenTextures;
  var _emscripten_glGenTransformFeedbacks = (n, ids) => {
      GL.genObject(n, ids, 'createTransformFeedback', GL.transformFeedbacks
        );
    };
  var _glGenTransformFeedbacks = _emscripten_glGenTransformFeedbacks;
  function getFullscreenElement() {
      return document.fullscreenElement || document.mozFullScreenElement ||
             document.webkitFullscreenElement || document.webkitCurrentFullScreenElement ||
             document.msFullscreenElement;
    }
  var safeSetTimeout = (func, timeout) => {
      return setTimeout(() => {
        callUserCallback(func);
      }, timeout);
    };
  var warnOnce = (text) => {
      warnOnce.shown ||= {};
      if (!warnOnce.shown[text]) {
        warnOnce.shown[text] = 1;
        if (ENVIRONMENT_IS_NODE) text = 'warning: ' + text;
        err(text);
      }
    };
  var Browser = {
  useWebGL:false,
  isFullscreen:false,
  pointerLock:false,
  moduleContextCreatedCallbacks:[],
  workers:[],
  preloadedImages:{
  },
  preloadedAudios:{
  },
  getCanvas:() => Module['canvas'],
  init() {
        if (Browser.initted) return;
        Browser.initted = true;
        var imagePlugin = {};
        imagePlugin['canHandle'] = function imagePlugin_canHandle(name) {
          return !Module['noImageDecoding'] && /\.(jpg|jpeg|png|bmp|webp)$/i.test(name);
        };
        imagePlugin['handle'] = async function imagePlugin_handle(byteArray, name) {
          var b = new Blob([byteArray], { type: Browser.getMimetype(name) });
          if (b.size !== byteArray.length) {
            b = new Blob([(new Uint8Array(byteArray)).buffer], { type: Browser.getMimetype(name) });
          }
          var url = URL.createObjectURL(b);
          return new Promise((resolve, reject) => {
            var img = new Image();
            img.onload = () => {
              var canvas =   (document.createElement('canvas'));
              canvas.width = img.width;
              canvas.height = img.height;
              var ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0);
              Browser.preloadedImages[name] = canvas;
              URL.revokeObjectURL(url);
              resolve(byteArray);
            };
            img.onerror = (event) => {
              err(`Image ${url} could not be decoded`);
              reject();
            };
            img.src = url;
          });
        };
        preloadPlugins.push(imagePlugin);
        var audioPlugin = {};
        audioPlugin['canHandle'] = function audioPlugin_canHandle(name) {
          return !Module['noAudioDecoding'] && name.slice(-4) in { '.ogg': 1, '.wav': 1, '.mp3': 1 };
        };
        audioPlugin['handle'] = async function audioPlugin_handle(byteArray, name) {
          return new Promise((resolve, reject) => {
            var done = false;
            function finish(audio) {
              if (done) return;
              done = true;
              Browser.preloadedAudios[name] = audio;
              resolve(byteArray);
            }
            var b = new Blob([byteArray], { type: Browser.getMimetype(name) });
            var url = URL.createObjectURL(b);
            var audio = new Audio();
            audio.addEventListener('canplaythrough', () => finish(audio), false);
            audio.onerror = function audio_onerror(event) {
              if (done) return;
              err(`warning: browser could not fully decode audio ${name}, trying slower base64 approach`);
              function encode64(data) {
                var BASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
                var PAD = '=';
                var ret = '';
                var leftchar = 0;
                var leftbits = 0;
                for (var i = 0; i < data.length; i++) {
                  leftchar = (leftchar << 8) | data[i];
                  leftbits += 8;
                  while (leftbits >= 6) {
                    var curr = (leftchar >> (leftbits-6)) & 0x3f;
                    leftbits -= 6;
                    ret += BASE[curr];
                  }
                }
                if (leftbits == 2) {
                  ret += BASE[(leftchar&3) << 4];
                  ret += PAD + PAD;
                } else if (leftbits == 4) {
                  ret += BASE[(leftchar&0xf) << 2];
                  ret += PAD;
                }
                return ret;
              }
              audio.src = 'data:audio/x-' + name.slice(-3) + ';base64,' + encode64(byteArray);
              finish(audio);
            };
            audio.src = url;
            safeSetTimeout(() => {
              finish(audio);
            }, 10000);
          });
        };
        preloadPlugins.push(audioPlugin);
        function pointerLockChange() {
          var canvas = Browser.getCanvas();
          Browser.pointerLock = document.pointerLockElement === canvas;
        }
        var canvas = Browser.getCanvas();
        if (canvas) {
          document.addEventListener('pointerlockchange', pointerLockChange, false);
          if (Module['elementPointerLock']) {
            canvas.addEventListener("click", (ev) => {
              if (!Browser.pointerLock && Browser.getCanvas().requestPointerLock) {
                Browser.getCanvas().requestPointerLock();
                ev.preventDefault();
              }
            }, false);
          }
        }
      },
  createContext(  canvas, useWebGL, setInModule, webGLContextAttributes) {
        if (useWebGL && Module['ctx'] && canvas == Browser.getCanvas()) return Module['ctx'];
        var ctx;
        var contextHandle;
        if (useWebGL) {
          var contextAttributes = {
            antialias: false,
            alpha: false,
            majorVersion: 2,
          };
          if (webGLContextAttributes) {
            for (var attribute in webGLContextAttributes) {
              contextAttributes[attribute] = webGLContextAttributes[attribute];
            }
          }
          if (typeof GL != 'undefined') {
            contextHandle = GL.createContext(canvas, contextAttributes);
            if (contextHandle) {
              ctx = GL.getContext(contextHandle).GLctx;
            }
          }
        } else {
          ctx = canvas.getContext('2d');
        }
        if (!ctx) return null;
        if (setInModule) {
          Module['ctx'] = ctx;
          if (useWebGL) GL.makeContextCurrent(contextHandle);
          Browser.useWebGL = useWebGL;
          Browser.moduleContextCreatedCallbacks.forEach((callback) => callback());
          Browser.init();
        }
        return ctx;
      },
  fullscreenHandlersInstalled:false,
  lockPointer:undefined,
  resizeCanvas:undefined,
  requestFullscreen(lockPointer, resizeCanvas) {
        Browser.lockPointer = lockPointer;
        Browser.resizeCanvas = resizeCanvas;
        if (typeof Browser.lockPointer == 'undefined') Browser.lockPointer = true;
        if (typeof Browser.resizeCanvas == 'undefined') Browser.resizeCanvas = false;
        var canvas = Browser.getCanvas();
        function fullscreenChange() {
          Browser.isFullscreen = false;
          var canvasContainer = canvas.parentNode;
          if (getFullscreenElement() === canvasContainer) {
            canvas.exitFullscreen = Browser.exitFullscreen;
            if (Browser.lockPointer) canvas.requestPointerLock();
            Browser.isFullscreen = true;
            if (Browser.resizeCanvas) {
              Browser.setFullscreenCanvasSize();
            } else {
              Browser.updateCanvasDimensions(canvas);
            }
          } else {
            canvasContainer.parentNode.insertBefore(canvas, canvasContainer);
            canvasContainer.parentNode.removeChild(canvasContainer);
            if (Browser.resizeCanvas) {
              Browser.setWindowedCanvasSize();
            } else {
              Browser.updateCanvasDimensions(canvas);
            }
          }
          Module['onFullScreen']?.(Browser.isFullscreen);
          Module['onFullscreen']?.(Browser.isFullscreen);
        }
        if (!Browser.fullscreenHandlersInstalled) {
          Browser.fullscreenHandlersInstalled = true;
          document.addEventListener('fullscreenchange', fullscreenChange, false);
          document.addEventListener('mozfullscreenchange', fullscreenChange, false);
          document.addEventListener('webkitfullscreenchange', fullscreenChange, false);
          document.addEventListener('MSFullscreenChange', fullscreenChange, false);
        }
        var canvasContainer = document.createElement("div");
        canvas.parentNode.insertBefore(canvasContainer, canvas);
        canvasContainer.appendChild(canvas);
        canvasContainer.requestFullscreen = canvasContainer['requestFullscreen'] ||
                                            canvasContainer['mozRequestFullScreen'] ||
                                            canvasContainer['msRequestFullscreen'] ||
                                           (canvasContainer['webkitRequestFullscreen'] ? () => canvasContainer['webkitRequestFullscreen'](Element['ALLOW_KEYBOARD_INPUT']) : null) ||
                                           (canvasContainer['webkitRequestFullScreen'] ? () => canvasContainer['webkitRequestFullScreen'](Element['ALLOW_KEYBOARD_INPUT']) : null);
        canvasContainer.requestFullscreen();
      },
  exitFullscreen() {
        if (!Browser.isFullscreen) {
          return false;
        }
        var CFS = document['exitFullscreen'] ||
                  document['cancelFullScreen'] ||
                  document['mozCancelFullScreen'] ||
                  document['msExitFullscreen'] ||
                  document['webkitCancelFullScreen'] ||
            (() => {});
        CFS.apply(document, []);
        return true;
      },
  safeSetTimeout(func, timeout) {
        return safeSetTimeout(func, timeout);
      },
  getMimetype(name) {
        return {
          'jpg': 'image/jpeg',
          'jpeg': 'image/jpeg',
          'png': 'image/png',
          'bmp': 'image/bmp',
          'ogg': 'audio/ogg',
          'wav': 'audio/wav',
          'mp3': 'audio/mpeg'
        }[name.slice(name.lastIndexOf('.')+1)];
      },
  getUserMedia(func) {
        window.getUserMedia ||= navigator['getUserMedia'] ||
                                navigator['mozGetUserMedia'];
        window.getUserMedia(func);
      },
  getMovementX(event) {
        return event['movementX'] ||
               event['mozMovementX'] ||
               event['webkitMovementX'] ||
               0;
      },
  getMovementY(event) {
        return event['movementY'] ||
               event['mozMovementY'] ||
               event['webkitMovementY'] ||
               0;
      },
  getMouseWheelDelta(event) {
        var delta = 0;
        switch (event.type) {
          case 'DOMMouseScroll':
            delta = event.detail / 3;
            break;
          case 'mousewheel':
            delta = event.wheelDelta / 120;
            break;
          case 'wheel':
            delta = event.deltaY
            switch (event.deltaMode) {
              case 0:
                delta /= 100;
                break;
              case 1:
                delta /= 3;
                break;
              case 2:
                delta *= 80;
                break;
              default:
                abort('unrecognized mouse wheel delta mode: ' + event.deltaMode);
            }
            break;
          default:
            abort('unrecognized mouse wheel event: ' + event.type);
        }
        return delta;
      },
  mouseX:0,
  mouseY:0,
  mouseMovementX:0,
  mouseMovementY:0,
  touches:{
  },
  lastTouches:{
  },
  calculateMouseCoords(pageX, pageY) {
        var canvas = Browser.getCanvas();
        var rect = canvas.getBoundingClientRect();
        var scrollX = ((typeof window.scrollX != 'undefined') ? window.scrollX : window.pageXOffset);
        var scrollY = ((typeof window.scrollY != 'undefined') ? window.scrollY : window.pageYOffset);
        var adjustedX = pageX - (scrollX + rect.left);
        var adjustedY = pageY - (scrollY + rect.top);
        adjustedX = adjustedX * (canvas.width / rect.width);
        adjustedY = adjustedY * (canvas.height / rect.height);
        return { x: adjustedX, y: adjustedY };
      },
  setMouseCoords(pageX, pageY) {
        const {x, y} = Browser.calculateMouseCoords(pageX, pageY);
        Browser.mouseMovementX = x - Browser.mouseX;
        Browser.mouseMovementY = y - Browser.mouseY;
        Browser.mouseX = x;
        Browser.mouseY = y;
      },
  calculateMouseEvent(event) {
        if (Browser.pointerLock) {
          if (event.type != 'mousemove' &&
              ('mozMovementX' in event)) {
            Browser.mouseMovementX = Browser.mouseMovementY = 0;
          } else {
            Browser.mouseMovementX = Browser.getMovementX(event);
            Browser.mouseMovementY = Browser.getMovementY(event);
          }
          Browser.mouseX += Browser.mouseMovementX;
          Browser.mouseY += Browser.mouseMovementY;
        } else {
          if (event.type === 'touchstart' || event.type === 'touchend' || event.type === 'touchmove') {
            var touch = event.touch;
            if (touch === undefined) {
              return;
            }
            var coords = Browser.calculateMouseCoords(touch.pageX, touch.pageY);
            if (event.type === 'touchstart') {
              Browser.lastTouches[touch.identifier] = coords;
              Browser.touches[touch.identifier] = coords;
            } else if (event.type === 'touchend' || event.type === 'touchmove') {
              var last = Browser.touches[touch.identifier];
              last ||= coords;
              Browser.lastTouches[touch.identifier] = last;
              Browser.touches[touch.identifier] = coords;
            }
            return;
          }
          Browser.setMouseCoords(event.pageX, event.pageY);
        }
      },
  resizeListeners:[],
  updateResizeListeners() {
        var canvas = Browser.getCanvas();
        Browser.resizeListeners.forEach((listener) => listener(canvas.width, canvas.height));
      },
  setCanvasSize(width, height, noUpdates) {
        var canvas = Browser.getCanvas();
        Browser.updateCanvasDimensions(canvas, width, height);
        if (!noUpdates) Browser.updateResizeListeners();
      },
  windowedWidth:0,
  windowedHeight:0,
  setFullscreenCanvasSize() {
        if (typeof SDL != "undefined") {
          var flags = HEAPU32[((SDL.screen)>>2)];
          flags = flags | 0x00800000;
          HEAP32[((SDL.screen)>>2)] = flags;
        }
        Browser.updateCanvasDimensions(Browser.getCanvas());
        Browser.updateResizeListeners();
      },
  setWindowedCanvasSize() {
        if (typeof SDL != "undefined") {
          var flags = HEAPU32[((SDL.screen)>>2)];
          flags = flags & ~0x00800000;
          HEAP32[((SDL.screen)>>2)] = flags;
        }
        Browser.updateCanvasDimensions(Browser.getCanvas());
        Browser.updateResizeListeners();
      },
  updateCanvasDimensions(canvas, wNative, hNative) {
        if (wNative && hNative) {
          canvas.widthNative = wNative;
          canvas.heightNative = hNative;
        } else {
          wNative = canvas.widthNative;
          hNative = canvas.heightNative;
        }
        var w = wNative;
        var h = hNative;
        if (Module['forcedAspectRatio'] > 0) {
          if (w/h < Module['forcedAspectRatio']) {
            w = Math.round(h * Module['forcedAspectRatio']);
          } else {
            h = Math.round(w / Module['forcedAspectRatio']);
          }
        }
        if ((getFullscreenElement() === canvas.parentNode) && (typeof screen != 'undefined')) {
           var factor = Math.min(screen.width / w, screen.height / h);
           w = Math.round(w * factor);
           h = Math.round(h * factor);
        }
        if (Browser.resizeCanvas) {
          if (canvas.width  != w) canvas.width  = w;
          if (canvas.height != h) canvas.height = h;
          if (typeof canvas.style != 'undefined') {
            canvas.style.removeProperty( "width");
            canvas.style.removeProperty("height");
          }
        } else {
          if (canvas.width  != wNative) canvas.width  = wNative;
          if (canvas.height != hNative) canvas.height = hNative;
          if (typeof canvas.style != 'undefined') {
            if (w != wNative || h != hNative) {
              canvas.style.setProperty( "width", w + "px", "important");
              canvas.style.setProperty("height", h + "px", "important");
            } else {
              canvas.style.removeProperty( "width");
              canvas.style.removeProperty("height");
            }
          }
        }
      },
  };
  var GLImmediate = {
  MapTreeLib:null,
  spawnMapTreeLib:() => {
        function CNaiveListMap() {
          var list = [];
          this.insert = function CNaiveListMap_insert(key, val) {
            if (this.contains(key|0)) return false;
            list.push([key, val]);
            return true;
          };
          var __contains_i;
          this.contains = function CNaiveListMap_contains(key) {
            for (__contains_i = 0; __contains_i < list.length; ++__contains_i) {
              if (list[__contains_i][0] === key) return true;
            }
            return false;
          };
          var __get_i;
          this.get = function CNaiveListMap_get(key) {
            for (__get_i = 0; __get_i < list.length; ++__get_i) {
              if (list[__get_i][0] === key) return list[__get_i][1];
            }
            return undefined;
          };
        };
        function CMapTree() {
          function CNLNode() {
            var map = new CNaiveListMap();
            this.child = function CNLNode_child(keyFrag) {
              if (!map.contains(keyFrag|0)) {
                map.insert(keyFrag|0, new CNLNode());
              }
              return map.get(keyFrag|0);
            };
            this.value = undefined;
            this.get = function CNLNode_get() {
              return this.value;
            };
            this.set = function CNLNode_set(val) {
              this.value = val;
            };
          }
          function CKeyView(root) {
            var cur;
            this.reset = function CKeyView_reset() {
              cur = root;
              return this;
            };
            this.reset();
            this.next = function CKeyView_next(keyFrag) {
              cur = cur.child(keyFrag);
              return this;
            };
            this.get = function CKeyView_get() {
              return cur.get();
            };
            this.set = function CKeyView_set(val) {
              cur.set(val);
            };
          };
          var root;
          var staticKeyView;
          this.createKeyView = function CNLNode_createKeyView() {
            return new CKeyView(root);
          }
          this.clear = function CNLNode_clear() {
            root = new CNLNode();
            staticKeyView = this.createKeyView();
          };
          this.clear();
          this.getStaticKeyView = function CNLNode_getStaticKeyView() {
            staticKeyView.reset();
            return staticKeyView;
          };
        };
        return {
          create: () => new CMapTree(),
        };
      },
  TexEnvJIT:null,
  spawnTexEnvJIT:() => {
        var GL_TEXTURE0 = 0x84C0;
        var GL_TEXTURE_1D = 0xDE0;
        var GL_TEXTURE_2D = 0xDE1;
        var GL_TEXTURE_3D = 0x806f;
        var GL_TEXTURE_CUBE_MAP = 0x8513;
        var GL_TEXTURE_ENV = 0x2300;
        var GL_TEXTURE_ENV_MODE = 0x2200;
        var GL_TEXTURE_ENV_COLOR = 0x2201;
        var GL_TEXTURE_CUBE_MAP_POSITIVE_X = 0x8515;
        var GL_TEXTURE_CUBE_MAP_NEGATIVE_X = 0x8516;
        var GL_TEXTURE_CUBE_MAP_POSITIVE_Y = 0x8517;
        var GL_TEXTURE_CUBE_MAP_NEGATIVE_Y = 0x8518;
        var GL_TEXTURE_CUBE_MAP_POSITIVE_Z = 0x8519;
        var GL_TEXTURE_CUBE_MAP_NEGATIVE_Z = 0x851A;
        var GL_SRC0_RGB = 0x8580;
        var GL_SRC1_RGB = 0x8581;
        var GL_SRC2_RGB = 0x8582;
        var GL_SRC0_ALPHA = 0x8588;
        var GL_SRC1_ALPHA = 0x8589;
        var GL_SRC2_ALPHA = 0x858A;
        var GL_OPERAND0_RGB = 0x8590;
        var GL_OPERAND1_RGB = 0x8591;
        var GL_OPERAND2_RGB = 0x8592;
        var GL_OPERAND0_ALPHA = 0x8598;
        var GL_OPERAND1_ALPHA = 0x8599;
        var GL_OPERAND2_ALPHA = 0x859A;
        var GL_COMBINE_RGB = 0x8571;
        var GL_COMBINE_ALPHA = 0x8572;
        var GL_RGB_SCALE = 0x8573;
        var GL_ALPHA_SCALE = 0xD1C;
        var GL_ADD      = 0x104;
        var GL_BLEND    = 0xBE2;
        var GL_REPLACE  = 0x1E01;
        var GL_MODULATE = 0x2100;
        var GL_DECAL    = 0x2101;
        var GL_COMBINE  = 0x8570;
        var GL_SUBTRACT    = 0x84E7;
        var GL_INTERPOLATE = 0x8575;
        var GL_TEXTURE       = 0x1702;
        var GL_CONSTANT      = 0x8576;
        var GL_PRIMARY_COLOR = 0x8577;
        var GL_PREVIOUS      = 0x8578;
        var GL_SRC_COLOR           = 0x300;
        var GL_ONE_MINUS_SRC_COLOR = 0x301;
        var GL_SRC_ALPHA           = 0x302;
        var GL_ONE_MINUS_SRC_ALPHA = 0x303;
        var GL_RGB  = 0x1907;
        var GL_RGBA = 0x1908;
        var TEXENVJIT_NAMESPACE_PREFIX = "tej_";
        var TEX_UNIT_UNIFORM_PREFIX = "uTexUnit";
        var TEX_COORD_VARYING_PREFIX = "vTexCoord";
        var PRIM_COLOR_VARYING = "vPrimColor";
        var TEX_MATRIX_UNIFORM_PREFIX = "uTexMatrix";
        var s_texUnits = null;
        var s_activeTexture = 0;
        var s_requiredTexUnitsForPass = [];
        function abort_noSupport(info) {
          abort("[TexEnvJIT] ABORT: No support: " + info);
        }
        function abort_sanity(info) {
          abort("[TexEnvJIT] ABORT: Sanity failure: " + info);
        }
        function genTexUnitSampleExpr(texUnitID) {
          var texUnit = s_texUnits[texUnitID];
          var texType = texUnit.getTexType();
          var func = null;
          switch (texType) {
            case GL_TEXTURE_1D:
              func = "texture2D";
              break;
            case GL_TEXTURE_2D:
              func = "texture2D";
              break;
            case GL_TEXTURE_3D:
              return abort_noSupport("No support for 3D textures.");
            case GL_TEXTURE_CUBE_MAP:
              func = "textureCube";
              break;
            default:
              return abort_sanity(`Unknown texType: ${ptrToString(texType)}`);
          }
          var texCoordExpr = TEX_COORD_VARYING_PREFIX + texUnitID;
          if (TEX_MATRIX_UNIFORM_PREFIX != null) {
            texCoordExpr = `(${TEX_MATRIX_UNIFORM_PREFIX}${texUnitID} * ${texCoordExpr})`;
          }
          return `${func}(${TEX_UNIT_UNIFORM_PREFIX}${texUnitID}, ${texCoordExpr}.xy)`;
        }
        function getTypeFromCombineOp(op) {
          switch (op) {
            case GL_SRC_COLOR:
            case GL_ONE_MINUS_SRC_COLOR:
              return "vec3";
            case GL_SRC_ALPHA:
            case GL_ONE_MINUS_SRC_ALPHA:
              return "float";
          }
          return abort_noSupport("Unsupported combiner op: " + ptrToString(op));
        }
        function getCurTexUnit() {
          return s_texUnits[s_activeTexture];
        }
        function genCombinerSourceExpr(texUnitID, constantExpr, previousVar,
                                       src, op)
        {
          var srcExpr = null;
          switch (src) {
            case GL_TEXTURE:
              srcExpr = genTexUnitSampleExpr(texUnitID);
              break;
            case GL_CONSTANT:
              srcExpr = constantExpr;
              break;
            case GL_PRIMARY_COLOR:
              srcExpr = PRIM_COLOR_VARYING;
              break;
            case GL_PREVIOUS:
              srcExpr = previousVar;
              break;
            default:
                return abort_noSupport("Unsupported combiner src: " + ptrToString(src));
          }
          var expr = null;
          switch (op) {
            case GL_SRC_COLOR:
              expr = srcExpr + ".rgb";
              break;
            case GL_ONE_MINUS_SRC_COLOR:
              expr = "(vec3(1.0) - " + srcExpr + ".rgb)";
              break;
            case GL_SRC_ALPHA:
              expr = srcExpr + ".a";
              break;
            case GL_ONE_MINUS_SRC_ALPHA:
              expr = "(1.0 - " + srcExpr + ".a)";
              break;
            default:
              return abort_noSupport("Unsupported combiner op: " + ptrToString(op));
          }
          return expr;
        }
        function valToFloatLiteral(val) {
          if (val == Math.round(val)) return val + '.0';
          return val;
        }
        function CTexEnv() {
          this.mode = GL_MODULATE;
          this.colorCombiner = GL_MODULATE;
          this.alphaCombiner = GL_MODULATE;
          this.colorScale = 1;
          this.alphaScale = 1;
          this.envColor = [0, 0, 0, 0];
          this.colorSrc = [
            GL_TEXTURE,
            GL_PREVIOUS,
            GL_CONSTANT
          ];
          this.alphaSrc = [
            GL_TEXTURE,
            GL_PREVIOUS,
            GL_CONSTANT
          ];
          this.colorOp = [
            GL_SRC_COLOR,
            GL_SRC_COLOR,
            GL_SRC_ALPHA
          ];
          this.alphaOp = [
            GL_SRC_ALPHA,
            GL_SRC_ALPHA,
            GL_SRC_ALPHA
          ];
          this.traverseKey = {
            0x1E01  : 0,
            0x2100  : 1,
            0x104  : 2,
            0xBE2  : 3,
            0x2101  : 4,
            0x8570  : 5,
            0x84E7  : 3,
            0x8575  : 4,
            0x1702  : 0,
            0x8576  : 1,
            0x8577  : 2,
            0x8578  : 3,
            0x300  : 0,
            0x301  : 1,
            0x302  : 2,
            0x303  : 3
          };
          this.key0 = -1;
          this.key1 = 0;
          this.key2 = 0;
          this.computeKey0 = function() {
            var k = this.traverseKey;
            var key = k[this.mode] * 1638400;
            key += k[this.colorCombiner] * 327680;
            key += k[this.alphaCombiner] * 65536;
            key += (this.colorScale-1) * 16384;
            key += (this.alphaScale-1) * 4096;
            key += k[this.colorSrc[0]] * 1024;
            key += k[this.colorSrc[1]] * 256;
            key += k[this.colorSrc[2]] * 64;
            key += k[this.alphaSrc[0]] * 16;
            key += k[this.alphaSrc[1]] * 4;
            key += k[this.alphaSrc[2]];
            return key;
          }
          this.computeKey1 = function() {
            var k = this.traverseKey;
            var key = k[this.colorOp[0]] * 4096;
            key += k[this.colorOp[1]] * 1024;
            key += k[this.colorOp[2]] * 256;
            key += k[this.alphaOp[0]] * 16;
            key += k[this.alphaOp[1]] * 4;
            key += k[this.alphaOp[2]];
            return key;
          }
          this.computeKey2 = function() {
            return this.envColor[0] * 16777216 + this.envColor[1] * 65536 + this.envColor[2] * 256 + 1 + this.envColor[3];
          }
          this.recomputeKey = function() {
            this.key0 = this.computeKey0();
            this.key1 = this.computeKey1();
            this.key2 = this.computeKey2();
          }
          this.invalidateKey = function() {
            this.key0 = -1;
            GLImmediate.currentRenderer = null;
          }
        }
        function CTexUnit() {
          this.env = new CTexEnv();
          this.enabled_tex1D   = false;
          this.enabled_tex2D   = false;
          this.enabled_tex3D   = false;
          this.enabled_texCube = false;
          this.texTypesEnabled = 0;
          this.traverseState = function CTexUnit_traverseState(keyView) {
            if (this.texTypesEnabled) {
              if (this.env.key0 == -1) {
                this.env.recomputeKey();
              }
              keyView.next(this.texTypesEnabled | (this.env.key0 << 4));
              keyView.next(this.env.key1);
              keyView.next(this.env.key2);
            } else {
              keyView.next(0);
            }
          };
        };
        CTexUnit.prototype.enabled = function CTexUnit_enabled() {
          return this.texTypesEnabled;
        }
        CTexUnit.prototype.genPassLines = function CTexUnit_genPassLines(passOutputVar, passInputVar, texUnitID) {
          if (!this.enabled()) {
            return ["vec4 " + passOutputVar + " = " + passInputVar + ";"];
          }
          var lines = this.env.genPassLines(passOutputVar, passInputVar, texUnitID).join('\n');
          var texLoadLines = '';
          var texLoadRegex = /(texture.*?\(.*?\))/g;
          var loadCounter = 0;
          var load;
          while (load = texLoadRegex.exec(lines)) {
            var texLoadExpr = load[1];
            var secondOccurrence = lines.slice(load.index+1).indexOf(texLoadExpr);
            if (secondOccurrence != -1) {
              var prefix = TEXENVJIT_NAMESPACE_PREFIX + 'env' + texUnitID + "_";
              var texLoadVar = prefix + 'texload' + loadCounter++;
              var texLoadLine = 'vec4 ' + texLoadVar + ' = ' + texLoadExpr + ';\n';
              texLoadLines += texLoadLine + '\n';
              lines = lines.split(texLoadExpr).join(texLoadVar);
              texLoadRegex = /(texture.*\(.*\))/g;
            }
          }
          return [texLoadLines + lines];
        }
        CTexUnit.prototype.getTexType = function CTexUnit_getTexType() {
          if (this.enabled_texCube) {
            return GL_TEXTURE_CUBE_MAP;
          } else if (this.enabled_tex3D) {
            return GL_TEXTURE_3D;
          } else if (this.enabled_tex2D) {
            return GL_TEXTURE_2D;
          } else if (this.enabled_tex1D) {
            return GL_TEXTURE_1D;
          }
          return 0;
        }
        CTexEnv.prototype.genPassLines = function CTexEnv_genPassLines(passOutputVar, passInputVar, texUnitID) {
          switch (this.mode) {
            case GL_REPLACE: {
              return [
                "vec4 " + passOutputVar + " = " + genTexUnitSampleExpr(texUnitID) + ";",
              ];
            }
            case GL_ADD: {
              var prefix = TEXENVJIT_NAMESPACE_PREFIX + 'env' + texUnitID + "_";
              var texVar = prefix + "tex";
              var colorVar = prefix + "color";
              var alphaVar = prefix + "alpha";
              return [
                "vec4 " + texVar + " = " + genTexUnitSampleExpr(texUnitID) + ";",
                "vec3 " + colorVar + " = " + passInputVar + ".rgb + " + texVar + ".rgb;",
                "float " + alphaVar + " = " + passInputVar + ".a * " + texVar + ".a;",
                "vec4 " + passOutputVar + " = vec4(" + colorVar + ", " + alphaVar + ");",
              ];
            }
            case GL_MODULATE: {
              var line = [
                "vec4 " + passOutputVar,
                " = ",
                  passInputVar,
                  " * ",
                  genTexUnitSampleExpr(texUnitID),
                ";",
              ];
              return [line.join("")];
            }
            case GL_DECAL: {
              var prefix = TEXENVJIT_NAMESPACE_PREFIX + 'env' + texUnitID + "_";
              var texVar = prefix + "tex";
              var colorVar = prefix + "color";
              var alphaVar = prefix + "alpha";
              return [
                "vec4 " + texVar + " = " + genTexUnitSampleExpr(texUnitID) + ";",
                [
                  "vec3 " + colorVar + " = ",
                    passInputVar + ".rgb * (1.0 - " + texVar + ".a)",
                      " + ",
                    texVar + ".rgb * " + texVar + ".a",
                  ";"
                ].join(""),
                "float " + alphaVar + " = " + passInputVar + ".a;",
                "vec4 " + passOutputVar + " = vec4(" + colorVar + ", " + alphaVar + ");",
              ];
            }
            case GL_BLEND: {
              var prefix = TEXENVJIT_NAMESPACE_PREFIX + 'env' + texUnitID + "_";
              var texVar = prefix + "tex";
              var colorVar = prefix + "color";
              var alphaVar = prefix + "alpha";
              return [
                "vec4 " + texVar + " = " + genTexUnitSampleExpr(texUnitID) + ";",
                [
                  "vec3 " + colorVar + " = ",
                    passInputVar + ".rgb * (1.0 - " + texVar + ".rgb)",
                      " + ",
                    PRIM_COLOR_VARYING + ".rgb * " + texVar + ".rgb",
                  ";"
                ].join(""),
                "float " + alphaVar + " = " + texVar + ".a;",
                "vec4 " + passOutputVar + " = vec4(" + colorVar + ", " + alphaVar + ");",
              ];
            }
            case GL_COMBINE: {
              var prefix = TEXENVJIT_NAMESPACE_PREFIX + 'env' + texUnitID + "_";
              var colorVar = prefix + "color";
              var alphaVar = prefix + "alpha";
              var colorLines = this.genCombinerLines(true, colorVar,
                                                     passInputVar, texUnitID,
                                                     this.colorCombiner, this.colorSrc, this.colorOp);
              var alphaLines = this.genCombinerLines(false, alphaVar,
                                                     passInputVar, texUnitID,
                                                     this.alphaCombiner, this.alphaSrc, this.alphaOp);
              var scaledColor = (this.colorScale == 1) ? colorVar : (colorVar + " * " + valToFloatLiteral(this.colorScale));
              var scaledAlpha = (this.alphaScale == 1) ? alphaVar : (alphaVar + " * " + valToFloatLiteral(this.alphaScale));
              var line = [
                "vec4 " + passOutputVar,
                " = ",
                  "vec4(",
                      scaledColor,
                      ", ",
                      scaledAlpha,
                  ")",
                ";",
              ].join("");
              return [].concat(colorLines, alphaLines, [line]);
            }
          }
          return abort_noSupport("Unsupported TexEnv mode: " + ptrToString(this.mode));
        }
        CTexEnv.prototype.genCombinerLines = function CTexEnv_getCombinerLines(isColor, outputVar,
                                                                               passInputVar, texUnitID,
                                                                               combiner, srcArr, opArr)
        {
          var argsNeeded = null;
          switch (combiner) {
            case GL_REPLACE:
              argsNeeded = 1;
              break;
            case GL_MODULATE:
            case GL_ADD:
            case GL_SUBTRACT:
              argsNeeded = 2;
              break;
            case GL_INTERPOLATE:
              argsNeeded = 3;
              break;
            default:
              return abort_noSupport("Unsupported combiner: " + ptrToString(combiner));
          }
          var constantExpr = [
            "vec4(",
              valToFloatLiteral(this.envColor[0]),
              ", ",
              valToFloatLiteral(this.envColor[1]),
              ", ",
              valToFloatLiteral(this.envColor[2]),
              ", ",
              valToFloatLiteral(this.envColor[3]),
            ")",
          ].join("");
          var src0Expr = (argsNeeded >= 1) ? genCombinerSourceExpr(texUnitID, constantExpr, passInputVar, srcArr[0], opArr[0])
                                           : null;
          var src1Expr = (argsNeeded >= 2) ? genCombinerSourceExpr(texUnitID, constantExpr, passInputVar, srcArr[1], opArr[1])
                                           : null;
          var src2Expr = (argsNeeded >= 3) ? genCombinerSourceExpr(texUnitID, constantExpr, passInputVar, srcArr[2], opArr[2])
                                           : null;
          var outputType = isColor ? "vec3" : "float";
          var lines = null;
          switch (combiner) {
            case GL_REPLACE: {
              lines = [`${outputType} ${outputVar} = ${src0Expr};`]
              break;
            }
            case GL_MODULATE: {
              lines = [`${outputType} ${outputVar} = ${src0Expr} * ${src1Expr};`];
              break;
            }
            case GL_ADD: {
              lines = [`${outputType} ${outputVar} = ${src0Expr} + ${src1Expr};`]
              break;
            }
            case GL_SUBTRACT: {
              lines = [`${outputType} ${outputVar} = ${src0Expr} - ${src1Expr};`]
              break;
            }
            case GL_INTERPOLATE: {
              var prefix = `${TEXENVJIT_NAMESPACE_PREFIX}env${texUnitID}_`;
              var arg2Var = `${prefix}colorSrc2`;
              var arg2Type = getTypeFromCombineOp(this.colorOp[2]);
              lines = [
                `${arg2Type} ${arg2Var} = ${src2Expr};`,
                `${outputType} ${outputVar} = ${src0Expr} * ${arg2Var} + ${src1Expr} * (1.0 - ${arg2Var});`,
              ];
              break;
            }
            default:
              return abort_sanity("Unmatched TexEnv.colorCombiner?");
          }
          return lines;
        }
        return {
          init: (gl, specifiedMaxTextureImageUnits) => {
            var maxTexUnits = 0;
            if (specifiedMaxTextureImageUnits) {
              maxTexUnits = specifiedMaxTextureImageUnits;
            } else if (gl) {
              maxTexUnits = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
            }
            s_texUnits = [];
            for (var i = 0; i < maxTexUnits; i++) {
              s_texUnits.push(new CTexUnit());
            }
          },
          setGLSLVars: (uTexUnitPrefix, vTexCoordPrefix, vPrimColor, uTexMatrixPrefix) => {
            TEX_UNIT_UNIFORM_PREFIX   = uTexUnitPrefix;
            TEX_COORD_VARYING_PREFIX  = vTexCoordPrefix;
            PRIM_COLOR_VARYING        = vPrimColor;
            TEX_MATRIX_UNIFORM_PREFIX = uTexMatrixPrefix;
          },
          genAllPassLines: (resultDest, indentSize = 0) => {
            s_requiredTexUnitsForPass.length = 0;
            var lines = [];
            var lastPassVar = PRIM_COLOR_VARYING;
            for (var i = 0; i < s_texUnits.length; i++) {
              if (!s_texUnits[i].enabled()) continue;
              s_requiredTexUnitsForPass.push(i);
              var prefix = TEXENVJIT_NAMESPACE_PREFIX + 'env' + i + "_";
              var passOutputVar = prefix + "result";
              var newLines = s_texUnits[i].genPassLines(passOutputVar, lastPassVar, i);
              lines = lines.concat(newLines, [""]);
              lastPassVar = passOutputVar;
            }
            lines.push(resultDest + " = " + lastPassVar + ";");
            var indent = "";
            for (var i = 0; i < indentSize; i++) indent += " ";
            var output = indent + lines.join("\n" + indent);
            return output;
          },
          getUsedTexUnitList: () => s_requiredTexUnitsForPass,
          getActiveTexture: () => s_activeTexture,
          traverseState: (keyView) => {
            for (var texUnit of s_texUnits) {
              texUnit.traverseState(keyView);
            }
          },
          getTexUnitType: (texUnitID) => {
            return s_texUnits[texUnitID].getTexType();
          },
          hook_activeTexture: (texture) => {
            s_activeTexture = texture - GL_TEXTURE0;
            if (GLImmediate.currentMatrix >= 2) {
              GLImmediate.currentMatrix = 2 + s_activeTexture;
            }
          },
          hook_enable: (cap) => {
            var cur = getCurTexUnit();
            switch (cap) {
              case GL_TEXTURE_1D:
                if (!cur.enabled_tex1D) {
                  GLImmediate.currentRenderer = null;
                  cur.enabled_tex1D = true;
                  cur.texTypesEnabled |= 1;
                }
                break;
              case GL_TEXTURE_2D:
                if (!cur.enabled_tex2D) {
                  GLImmediate.currentRenderer = null;
                  cur.enabled_tex2D = true;
                  cur.texTypesEnabled |= 2;
                }
                break;
              case GL_TEXTURE_3D:
                if (!cur.enabled_tex3D) {
                  GLImmediate.currentRenderer = null;
                  cur.enabled_tex3D = true;
                  cur.texTypesEnabled |= 4;
                }
                break;
              case GL_TEXTURE_CUBE_MAP:
                if (!cur.enabled_texCube) {
                  GLImmediate.currentRenderer = null;
                  cur.enabled_texCube = true;
                  cur.texTypesEnabled |= 8;
                }
                break;
            }
          },
          hook_disable: (cap) => {
            var cur = getCurTexUnit();
            switch (cap) {
              case GL_TEXTURE_1D:
                if (cur.enabled_tex1D) {
                  GLImmediate.currentRenderer = null;
                  cur.enabled_tex1D = false;
                  cur.texTypesEnabled &= ~1;
                }
                break;
              case GL_TEXTURE_2D:
                if (cur.enabled_tex2D) {
                  GLImmediate.currentRenderer = null;
                  cur.enabled_tex2D = false;
                  cur.texTypesEnabled &= ~2;
                }
                break;
              case GL_TEXTURE_3D:
                if (cur.enabled_tex3D) {
                  GLImmediate.currentRenderer = null;
                  cur.enabled_tex3D = false;
                  cur.texTypesEnabled &= ~4;
                }
                break;
              case GL_TEXTURE_CUBE_MAP:
                if (cur.enabled_texCube) {
                  GLImmediate.currentRenderer = null;
                  cur.enabled_texCube = false;
                  cur.texTypesEnabled &= ~8;
                }
                break;
            }
          },
          hook_texEnvf(target, pname, param) {
            if (target != GL_TEXTURE_ENV)
              return;
            var env = getCurTexUnit().env;
            switch (pname) {
              case GL_RGB_SCALE:
                if (env.colorScale != param) {
                  env.invalidateKey();
                  env.colorScale = param;
                }
                break;
              case GL_ALPHA_SCALE:
                if (env.alphaScale != param) {
                  env.invalidateKey();
                  env.alphaScale = param;
                }
                break;
              default:
                err('WARNING: Unhandled `pname` in call to `glTexEnvf`.');
            }
          },
          hook_texEnvi(target, pname, param) {
            if (target != GL_TEXTURE_ENV)
              return;
            var env = getCurTexUnit().env;
            switch (pname) {
              case GL_TEXTURE_ENV_MODE:
                if (env.mode != param) {
                  env.invalidateKey();
                  env.mode = param;
                }
                break;
              case GL_COMBINE_RGB:
                if (env.colorCombiner != param) {
                  env.invalidateKey();
                  env.colorCombiner = param;
                }
                break;
              case GL_COMBINE_ALPHA:
                if (env.alphaCombiner != param) {
                  env.invalidateKey();
                  env.alphaCombiner = param;
                }
                break;
              case GL_SRC0_RGB:
                if (env.colorSrc[0] != param) {
                  env.invalidateKey();
                  env.colorSrc[0] = param;
                }
                break;
              case GL_SRC1_RGB:
                if (env.colorSrc[1] != param) {
                  env.invalidateKey();
                  env.colorSrc[1] = param;
                }
                break;
              case GL_SRC2_RGB:
                if (env.colorSrc[2] != param) {
                  env.invalidateKey();
                  env.colorSrc[2] = param;
                }
                break;
              case GL_SRC0_ALPHA:
                if (env.alphaSrc[0] != param) {
                  env.invalidateKey();
                  env.alphaSrc[0] = param;
                }
                break;
              case GL_SRC1_ALPHA:
                if (env.alphaSrc[1] != param) {
                  env.invalidateKey();
                  env.alphaSrc[1] = param;
                }
                break;
              case GL_SRC2_ALPHA:
                if (env.alphaSrc[2] != param) {
                  env.invalidateKey();
                  env.alphaSrc[2] = param;
                }
                break;
              case GL_OPERAND0_RGB:
                if (env.colorOp[0] != param) {
                  env.invalidateKey();
                  env.colorOp[0] = param;
                }
                break;
              case GL_OPERAND1_RGB:
                if (env.colorOp[1] != param) {
                  env.invalidateKey();
                  env.colorOp[1] = param;
                }
                break;
              case GL_OPERAND2_RGB:
                if (env.colorOp[2] != param) {
                  env.invalidateKey();
                  env.colorOp[2] = param;
                }
                break;
              case GL_OPERAND0_ALPHA:
                if (env.alphaOp[0] != param) {
                  env.invalidateKey();
                  env.alphaOp[0] = param;
                }
                break;
              case GL_OPERAND1_ALPHA:
                if (env.alphaOp[1] != param) {
                  env.invalidateKey();
                  env.alphaOp[1] = param;
                }
                break;
              case GL_OPERAND2_ALPHA:
                if (env.alphaOp[2] != param) {
                  env.invalidateKey();
                  env.alphaOp[2] = param;
                }
                break;
              case GL_RGB_SCALE:
                if (env.colorScale != param) {
                  env.invalidateKey();
                  env.colorScale = param;
                }
                break;
              case GL_ALPHA_SCALE:
                if (env.alphaScale != param) {
                  env.invalidateKey();
                  env.alphaScale = param;
                }
                break;
              default:
                err('WARNING: Unhandled `pname` in call to `glTexEnvi`.');
            }
          },
          hook_texEnvfv(target, pname, params) {
            if (target != GL_TEXTURE_ENV) return;
            var env = getCurTexUnit().env;
            switch (pname) {
              case GL_TEXTURE_ENV_COLOR: {
                for (var i = 0; i < 4; i++) {
                  var param = HEAPF32[(((params)+(i*4))>>2)];
                  if (env.envColor[i] != param) {
                    env.invalidateKey();
                    env.envColor[i] = param;
                  }
                }
                break
              }
              default:
                err('WARNING: Unhandled `pname` in call to `glTexEnvfv`.');
            }
          },
          hook_getTexEnviv(target, pname, param) {
            if (target != GL_TEXTURE_ENV)
              return;
            var env = getCurTexUnit().env;
            switch (pname) {
              case GL_TEXTURE_ENV_MODE:
                HEAP32[((param)>>2)] = env.mode;
                return;
              case GL_TEXTURE_ENV_COLOR:
                HEAP32[((param)>>2)] = Math.max(Math.min(env.envColor[0]*255, 255, -255));
                HEAP32[(((param)+(1))>>2)] = Math.max(Math.min(env.envColor[1]*255, 255, -255));
                HEAP32[(((param)+(2))>>2)] = Math.max(Math.min(env.envColor[2]*255, 255, -255));
                HEAP32[(((param)+(3))>>2)] = Math.max(Math.min(env.envColor[3]*255, 255, -255));
                return;
              case GL_COMBINE_RGB:
                HEAP32[((param)>>2)] = env.colorCombiner;
                return;
              case GL_COMBINE_ALPHA:
                HEAP32[((param)>>2)] = env.alphaCombiner;
                return;
              case GL_SRC0_RGB:
                HEAP32[((param)>>2)] = env.colorSrc[0];
                return;
              case GL_SRC1_RGB:
                HEAP32[((param)>>2)] = env.colorSrc[1];
                return;
              case GL_SRC2_RGB:
                HEAP32[((param)>>2)] = env.colorSrc[2];
                return;
              case GL_SRC0_ALPHA:
                HEAP32[((param)>>2)] = env.alphaSrc[0];
                return;
              case GL_SRC1_ALPHA:
                HEAP32[((param)>>2)] = env.alphaSrc[1];
                return;
              case GL_SRC2_ALPHA:
                HEAP32[((param)>>2)] = env.alphaSrc[2];
                return;
              case GL_OPERAND0_RGB:
                HEAP32[((param)>>2)] = env.colorOp[0];
                return;
              case GL_OPERAND1_RGB:
                HEAP32[((param)>>2)] = env.colorOp[1];
                return;
              case GL_OPERAND2_RGB:
                HEAP32[((param)>>2)] = env.colorOp[2];
                return;
              case GL_OPERAND0_ALPHA:
                HEAP32[((param)>>2)] = env.alphaOp[0];
                return;
              case GL_OPERAND1_ALPHA:
                HEAP32[((param)>>2)] = env.alphaOp[1];
                return;
              case GL_OPERAND2_ALPHA:
                HEAP32[((param)>>2)] = env.alphaOp[2];
                return;
              case GL_RGB_SCALE:
                HEAP32[((param)>>2)] = env.colorScale;
                return;
              case GL_ALPHA_SCALE:
                HEAP32[((param)>>2)] = env.alphaScale;
                return;
              default:
                err('WARNING: Unhandled `pname` in call to `glGetTexEnvi`.');
            }
          },
          hook_getTexEnvfv: (target, pname, param) => {
            if (target != GL_TEXTURE_ENV)
              return;
            var env = getCurTexUnit().env;
            switch (pname) {
              case GL_TEXTURE_ENV_COLOR:
                HEAPF32[((param)>>2)] = env.envColor[0];
                HEAPF32[(((param)+(4))>>2)] = env.envColor[1];
                HEAPF32[(((param)+(8))>>2)] = env.envColor[2];
                HEAPF32[(((param)+(12))>>2)] = env.envColor[3];
                return;
            }
          }
        };
      },
  vertexData:null,
  vertexDataU8:null,
  tempData:null,
  indexData:null,
  vertexCounter:0,
  mode:-1,
  rendererCache:null,
  rendererComponents:[],
  rendererComponentPointer:0,
  lastRenderer:null,
  lastArrayBuffer:null,
  lastProgram:null,
  lastStride:-1,
  matrix:[],
  matrixStack:[],
  currentMatrix:0,
  tempMatrix:null,
  matricesModified:false,
  useTextureMatrix:false,
  VERTEX:0,
  NORMAL:1,
  COLOR:2,
  TEXTURE0:3,
  NUM_ATTRIBUTES:-1,
  MAX_TEXTURES:-1,
  totalEnabledClientAttributes:0,
  enabledClientAttributes:[0,0],
  clientAttributes:[],
  liveClientAttributes:[],
  currentRenderer:null,
  modifiedClientAttributes:false,
  clientActiveTexture:0,
  clientColor:null,
  usedTexUnitList:[],
  fixedFunctionProgram:null,
  setClientAttribute(name, size, type, stride, pointer) {
        var attrib = GLImmediate.clientAttributes[name];
        if (!attrib) {
          for (var i = 0; i <= name; i++) {
            GLImmediate.clientAttributes[i] ||= {
              name,
              size,
              type,
              stride,
              pointer,
              offset: 0
            };
          }
        } else {
          attrib.name = name;
          attrib.size = size;
          attrib.type = type;
          attrib.stride = stride;
          attrib.pointer = pointer;
          attrib.offset = 0;
        }
        GLImmediate.modifiedClientAttributes = true;
      },
  addRendererComponent(name, size, type) {
        if (!GLImmediate.rendererComponents[name]) {
          GLImmediate.rendererComponents[name] = 1;
          GLImmediate.enabledClientAttributes[name] = true;
          GLImmediate.setClientAttribute(name, size, type, 0, GLImmediate.rendererComponentPointer);
          GLImmediate.rendererComponentPointer += size * GL.byteSizeByType[type - GL.byteSizeByTypeRoot];
          GL.enableVertexAttribArray(name);
        } else {
          GLImmediate.rendererComponents[name]++;
        }
      },
  disableBeginEndClientAttributes() {
        for (var i = 0; i < GLImmediate.NUM_ATTRIBUTES; i++) {
          if (GLImmediate.rendererComponents[i]) GLImmediate.enabledClientAttributes[i] = false;
        }
      },
  getRenderer() {
        if (GLImmediate.currentRenderer) {
          return GLImmediate.currentRenderer;
        }
        var attributes = GLImmediate.liveClientAttributes;
        var cacheMap = GLImmediate.rendererCache;
        var keyView = cacheMap.getStaticKeyView().reset();
        var enabledAttributesKey = 0;
        for (var attr of attributes) {
          enabledAttributesKey |= 1 << attr.name;
        }
        keyView.next(enabledAttributesKey);
        enabledAttributesKey = 0;
        var fogParam = 0;
        if (GLEmulation.fogEnabled) {
          switch (GLEmulation.fogMode) {
            case 0x801:
              fogParam = 1;
              break;
            case 0x2601:
              fogParam = 2;
              break;
            default:
              fogParam = 3;
              break;
          }
        }
        enabledAttributesKey = (enabledAttributesKey << 2) | fogParam;
        for (var clipPlaneId = 0; clipPlaneId < GLEmulation.MAX_CLIP_PLANES; clipPlaneId++) {
          enabledAttributesKey = (enabledAttributesKey << 1) | GLEmulation.clipPlaneEnabled[clipPlaneId];
        }
        enabledAttributesKey = (enabledAttributesKey << 1) | GLEmulation.lightingEnabled;
        for (var lightId = 0; lightId < GLEmulation.MAX_LIGHTS; lightId++) {
          enabledAttributesKey = (enabledAttributesKey << 1) | (GLEmulation.lightingEnabled ? GLEmulation.lightEnabled[lightId] : 0);
        }
        enabledAttributesKey = (enabledAttributesKey << 3) | (GLEmulation.alphaTestEnabled ? (GLEmulation.alphaTestFunc - 0x200) : 0x7);
        enabledAttributesKey = (enabledAttributesKey << 1) | (GLImmediate.mode == GLctx.POINTS ? 1 : 0);
        keyView.next(enabledAttributesKey);
          GLImmediate.TexEnvJIT.traverseState(keyView);
        var renderer = keyView.get();
        if (!renderer) {
          renderer = GLImmediate.createRenderer();
          GLImmediate.currentRenderer = renderer;
          keyView.set(renderer);
          return renderer;
        }
        GLImmediate.currentRenderer = renderer;
        return renderer;
      },
  createRenderer(renderer) {
        var useCurrProgram = !!GL.currProgram;
        var hasTextures = false;
        for (var i = 0; i < GLImmediate.MAX_TEXTURES; i++) {
          var texAttribName = GLImmediate.TEXTURE0 + i;
          if (!GLImmediate.enabledClientAttributes[texAttribName])
            continue;
          hasTextures = true;
        }
        function Renderer() {
          this.init = function() {
            var uTexUnitPrefix = 'u_texUnit';
            var aTexCoordPrefix = 'a_texCoord';
            var vTexCoordPrefix = 'v_texCoord';
            var vPrimColor = 'v_color';
            var uTexMatrixPrefix = GLImmediate.useTextureMatrix ? 'u_textureMatrix' : null;
            if (useCurrProgram) {
              if (GL.shaderInfos[GL.programShaders[GL.currProgram][0]].type == GLctx.VERTEX_SHADER) {
                this.vertexShader = GL.shaders[GL.programShaders[GL.currProgram][0]];
                this.fragmentShader = GL.shaders[GL.programShaders[GL.currProgram][1]];
              } else {
                this.vertexShader = GL.shaders[GL.programShaders[GL.currProgram][1]];
                this.fragmentShader = GL.shaders[GL.programShaders[GL.currProgram][0]];
              }
              this.program = GL.programs[GL.currProgram];
              this.usedTexUnitList = [];
            } else {
              if (GLEmulation.fogEnabled) {
                switch (GLEmulation.fogMode) {
                  case 0x801:
                    var fogFormula = '  float fog = exp(-u_fogDensity * u_fogDensity * ecDistance * ecDistance); \n';
                    break;
                  case 0x2601:
                    var fogFormula = '  float fog = (u_fogEnd - ecDistance) * u_fogScale; \n';
                    break;
                  default:
                    var fogFormula = '  float fog = exp(-u_fogDensity * ecDistance); \n';
                    break;
                }
              }
              GLImmediate.TexEnvJIT.setGLSLVars(uTexUnitPrefix, vTexCoordPrefix, vPrimColor, uTexMatrixPrefix);
              var fsTexEnvPass = GLImmediate.TexEnvJIT.genAllPassLines('gl_FragColor', 2);
              var texUnitAttribList = '';
              var texUnitVaryingList = '';
              var texUnitUniformList = '';
              var vsTexCoordInits = '';
              this.usedTexUnitList = GLImmediate.TexEnvJIT.getUsedTexUnitList();
              for (var texUnit of this.usedTexUnitList) {
                texUnitAttribList += 'attribute vec4 ' + aTexCoordPrefix + texUnit + ';\n';
                texUnitVaryingList += 'varying vec4 ' + vTexCoordPrefix + texUnit + ';\n';
                texUnitUniformList += 'uniform sampler2D ' + uTexUnitPrefix + texUnit + ';\n';
                vsTexCoordInits += '  ' + vTexCoordPrefix + texUnit + ' = ' + aTexCoordPrefix + texUnit + ';\n';
                if (GLImmediate.useTextureMatrix) {
                  texUnitUniformList += 'uniform mat4 ' + uTexMatrixPrefix + texUnit + ';\n';
                }
              }
              var vsFogVaryingInit = null;
              if (GLEmulation.fogEnabled) {
                vsFogVaryingInit = '  v_fogFragCoord = abs(ecPosition.z);\n';
              }
              var vsPointSizeDefs = null;
              var vsPointSizeInit = null;
              if (GLImmediate.mode == GLctx.POINTS) {
                vsPointSizeDefs = 'uniform float u_pointSize;\n';
                vsPointSizeInit = '  gl_PointSize = u_pointSize;\n';
              }
              var vsClipPlaneDefs = '';
              var vsClipPlaneInit = '';
              var fsClipPlaneDefs = '';
              var fsClipPlanePass = '';
              for (var clipPlaneId = 0; clipPlaneId < GLEmulation.MAX_CLIP_PLANES; clipPlaneId++) {
                if (GLEmulation.clipPlaneEnabled[clipPlaneId]) {
                  vsClipPlaneDefs += 'uniform vec4 u_clipPlaneEquation' + clipPlaneId + ';';
                  vsClipPlaneDefs += 'varying float v_clipDistance' + clipPlaneId + ';';
                  vsClipPlaneInit += '  v_clipDistance' + clipPlaneId + ' = dot(ecPosition, u_clipPlaneEquation' + clipPlaneId + ');';
                  fsClipPlaneDefs += 'varying float v_clipDistance' + clipPlaneId + ';';
                  fsClipPlanePass += '  if (v_clipDistance' + clipPlaneId + ' < 0.0) discard;';
                }
              }
              var vsLightingDefs = '';
              var vsLightingPass = '';
              if (GLEmulation.lightingEnabled) {
                vsLightingDefs += 'attribute vec3 a_normal;';
                vsLightingDefs += 'uniform mat3 u_normalMatrix;';
                vsLightingDefs += 'uniform vec4 u_lightModelAmbient;';
                vsLightingDefs += 'uniform vec4 u_materialAmbient;';
                vsLightingDefs += 'uniform vec4 u_materialDiffuse;';
                vsLightingDefs += 'uniform vec4 u_materialSpecular;';
                vsLightingDefs += 'uniform float u_materialShininess;';
                vsLightingDefs += 'uniform vec4 u_materialEmission;';
                vsLightingPass += '  vec3 ecNormal = normalize(u_normalMatrix * a_normal);';
                vsLightingPass += '  v_color.w = u_materialDiffuse.w;';
                vsLightingPass += '  v_color.xyz = u_materialEmission.xyz;';
                vsLightingPass += '  v_color.xyz += u_lightModelAmbient.xyz * u_materialAmbient.xyz;';
                for (var lightId = 0; lightId < GLEmulation.MAX_LIGHTS; lightId++) {
                  if (GLEmulation.lightEnabled[lightId]) {
                    vsLightingDefs += 'uniform vec4 u_lightAmbient' + lightId + ';';
                    vsLightingDefs += 'uniform vec4 u_lightDiffuse' + lightId + ';';
                    vsLightingDefs += 'uniform vec4 u_lightSpecular' + lightId + ';';
                    vsLightingDefs += 'uniform vec4 u_lightPosition' + lightId + ';';
                    vsLightingPass += '  {';
                    vsLightingPass += '    vec3 lightDirection = normalize(u_lightPosition' + lightId + ').xyz;';
                    vsLightingPass += '    vec3 halfVector = normalize(lightDirection + vec3(0,0,1));';
                    vsLightingPass += '    vec3 ambient = u_lightAmbient' + lightId + '.xyz * u_materialAmbient.xyz;';
                    vsLightingPass += '    float diffuseI = max(dot(ecNormal, lightDirection), 0.0);';
                    vsLightingPass += '    float specularI = max(dot(ecNormal, halfVector), 0.0);';
                    vsLightingPass += '    vec3 diffuse = diffuseI * u_lightDiffuse' + lightId + '.xyz * u_materialDiffuse.xyz;';
                    vsLightingPass += '    specularI = (diffuseI > 0.0 && specularI > 0.0) ? exp(u_materialShininess * log(specularI)) : 0.0;';
                    vsLightingPass += '    vec3 specular = specularI * u_lightSpecular' + lightId + '.xyz * u_materialSpecular.xyz;';
                    vsLightingPass += '    v_color.xyz += ambient + diffuse + specular;';
                    vsLightingPass += '  }';
                  }
                }
                vsLightingPass += '  v_color = clamp(v_color, 0.0, 1.0);';
              }
              var vsSource = [
                'attribute vec4 a_position;',
                'attribute vec4 a_color;',
                'varying vec4 v_color;',
                texUnitAttribList,
                texUnitVaryingList,
                (GLEmulation.fogEnabled ? 'varying float v_fogFragCoord;' : null),
                'uniform mat4 u_modelView;',
                'uniform mat4 u_projection;',
                vsPointSizeDefs,
                vsClipPlaneDefs,
                vsLightingDefs,
                'void main()',
                '{',
                '  vec4 ecPosition = u_modelView * a_position;',
                '  gl_Position = u_projection * ecPosition;',
                '  v_color = a_color;',
                vsTexCoordInits,
                vsFogVaryingInit,
                vsPointSizeInit,
                vsClipPlaneInit,
                vsLightingPass,
                '}',
                ''
              ].join('\n').replace(/\n\n+/g, '\n');
              this.vertexShader = GLctx.createShader(GLctx.VERTEX_SHADER);
              GLctx.shaderSource(this.vertexShader, vsSource);
              GLctx.compileShader(this.vertexShader);
              var fogHeaderIfNeeded = null;
              if (GLEmulation.fogEnabled) {
                fogHeaderIfNeeded = [
                  '',
                  'varying float v_fogFragCoord; ',
                  'uniform vec4 u_fogColor;      ',
                  'uniform float u_fogEnd;       ',
                  'uniform float u_fogScale;     ',
                  'uniform float u_fogDensity;   ',
                  'float ffog(in float ecDistance) { ',
                  fogFormula,
                  '  fog = clamp(fog, 0.0, 1.0); ',
                  '  return fog;                 ',
                  '}',
                  '',
                ].join("\n");
              }
              var fogPass = null;
              if (GLEmulation.fogEnabled) {
                fogPass = 'gl_FragColor = vec4(mix(u_fogColor.rgb, gl_FragColor.rgb, ffog(v_fogFragCoord)), gl_FragColor.a);\n';
              }
              var fsAlphaTestDefs = '';
              var fsAlphaTestPass = '';
              if (GLEmulation.alphaTestEnabled) {
                fsAlphaTestDefs = 'uniform float u_alphaTestRef;';
                switch (GLEmulation.alphaTestFunc) {
                  case 0x200:
                    fsAlphaTestPass = 'discard;';
                    break;
                  case 0x201:
                    fsAlphaTestPass = 'if (!(gl_FragColor.a < u_alphaTestRef)) { discard; }';
                    break;
                  case 0x202:
                    fsAlphaTestPass = 'if (!(gl_FragColor.a == u_alphaTestRef)) { discard; }';
                    break;
                  case 0x203:
                    fsAlphaTestPass = 'if (!(gl_FragColor.a <= u_alphaTestRef)) { discard; }';
                    break;
                  case 0x204:
                    fsAlphaTestPass = 'if (!(gl_FragColor.a > u_alphaTestRef)) { discard; }';
                    break;
                  case 0x205:
                    fsAlphaTestPass = 'if (!(gl_FragColor.a != u_alphaTestRef)) { discard; }';
                    break;
                  case 0x206:
                    fsAlphaTestPass = 'if (!(gl_FragColor.a >= u_alphaTestRef)) { discard; }';
                    break;
                  case 0x207:
                    fsAlphaTestPass = '';
                    break;
                }
              }
              var fsSource = [
                'precision mediump float;',
                texUnitVaryingList,
                texUnitUniformList,
                'varying vec4 v_color;',
                fogHeaderIfNeeded,
                fsClipPlaneDefs,
                fsAlphaTestDefs,
                'void main()',
                '{',
                fsClipPlanePass,
                fsTexEnvPass,
                fogPass,
                fsAlphaTestPass,
                '}',
                ''
              ].join("\n").replace(/\n\n+/g, '\n');
              this.fragmentShader = GLctx.createShader(GLctx.FRAGMENT_SHADER);
              GLctx.shaderSource(this.fragmentShader, fsSource);
              GLctx.compileShader(this.fragmentShader);
              this.program = GLctx.createProgram();
              GLctx.attachShader(this.program, this.vertexShader);
              GLctx.attachShader(this.program, this.fragmentShader);
              GLctx.bindAttribLocation(this.program, GLImmediate.VERTEX, 'a_position');
              GLctx.bindAttribLocation(this.program, GLImmediate.COLOR, 'a_color');
              GLctx.bindAttribLocation(this.program, GLImmediate.NORMAL, 'a_normal');
              var maxVertexAttribs = GLctx.getParameter(GLctx.MAX_VERTEX_ATTRIBS);
              for (var i = 0; i < GLImmediate.MAX_TEXTURES && GLImmediate.TEXTURE0 + i < maxVertexAttribs; i++) {
                GLctx.bindAttribLocation(this.program, GLImmediate.TEXTURE0 + i, 'a_texCoord'+i);
                GLctx.bindAttribLocation(this.program, GLImmediate.TEXTURE0 + i, aTexCoordPrefix+i);
              }
              GLctx.linkProgram(this.program);
            }
            this.textureMatrixVersion = [ 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 ];
            this.positionLocation = GLctx.getAttribLocation(this.program, 'a_position');
            this.texCoordLocations = [];
            for (var i = 0; i < GLImmediate.MAX_TEXTURES; i++) {
              if (!GLImmediate.enabledClientAttributes[GLImmediate.TEXTURE0 + i]) {
                this.texCoordLocations[i] = -1;
                continue;
              }
              if (useCurrProgram) {
                this.texCoordLocations[i] = GLctx.getAttribLocation(this.program, `a_texCoord${i}`);
              } else {
                this.texCoordLocations[i] = GLctx.getAttribLocation(this.program, aTexCoordPrefix + i);
              }
            }
            this.colorLocation = GLctx.getAttribLocation(this.program, 'a_color');
            if (!useCurrProgram) {
              var prevBoundProg = GLctx.getParameter(GLctx.CURRENT_PROGRAM);
              GLctx.useProgram(this.program);
              {
                for (var i = 0; i < this.usedTexUnitList.length; i++) {
                  var texUnitID = this.usedTexUnitList[i];
                  var texSamplerLoc = GLctx.getUniformLocation(this.program, uTexUnitPrefix + texUnitID);
                  GLctx.uniform1i(texSamplerLoc, texUnitID);
                }
              }
              GLctx.vertexAttrib4fv(this.colorLocation, [1,1,1,1]);
              GLctx.useProgram(prevBoundProg);
            }
            this.textureMatrixLocations = [];
            for (var i = 0; i < GLImmediate.MAX_TEXTURES; i++) {
              this.textureMatrixLocations[i] = GLctx.getUniformLocation(this.program, `u_textureMatrix${i}`);
            }
            this.normalLocation = GLctx.getAttribLocation(this.program, 'a_normal');
            this.modelViewLocation = GLctx.getUniformLocation(this.program, 'u_modelView');
            this.projectionLocation = GLctx.getUniformLocation(this.program, 'u_projection');
            this.normalMatrixLocation = GLctx.getUniformLocation(this.program, 'u_normalMatrix');
            this.hasTextures = hasTextures;
            this.hasNormal = GLImmediate.enabledClientAttributes[GLImmediate.NORMAL] &&
                             GLImmediate.clientAttributes[GLImmediate.NORMAL].size > 0 &&
                             this.normalLocation >= 0;
            this.hasColor = (this.colorLocation === 0) || this.colorLocation > 0;
            this.floatType = GLctx.FLOAT;
            this.fogColorLocation = GLctx.getUniformLocation(this.program, 'u_fogColor');
            this.fogEndLocation = GLctx.getUniformLocation(this.program, 'u_fogEnd');
            this.fogScaleLocation = GLctx.getUniformLocation(this.program, 'u_fogScale');
            this.fogDensityLocation = GLctx.getUniformLocation(this.program, 'u_fogDensity');
            this.hasFog = !!(this.fogColorLocation || this.fogEndLocation ||
                             this.fogScaleLocation || this.fogDensityLocation);
            this.pointSizeLocation = GLctx.getUniformLocation(this.program, 'u_pointSize');
            this.hasClipPlane = false;
            this.clipPlaneEquationLocation = [];
            for (var clipPlaneId = 0; clipPlaneId < GLEmulation.MAX_CLIP_PLANES; clipPlaneId++) {
              this.clipPlaneEquationLocation[clipPlaneId] = GLctx.getUniformLocation(this.program, `u_clipPlaneEquation${clipPlaneId}`);
              this.hasClipPlane = (this.hasClipPlane || this.clipPlaneEquationLocation[clipPlaneId]);
            }
            this.hasLighting = GLEmulation.lightingEnabled;
            this.lightModelAmbientLocation = GLctx.getUniformLocation(this.program, 'u_lightModelAmbient');
            this.materialAmbientLocation = GLctx.getUniformLocation(this.program, 'u_materialAmbient');
            this.materialDiffuseLocation = GLctx.getUniformLocation(this.program, 'u_materialDiffuse');
            this.materialSpecularLocation = GLctx.getUniformLocation(this.program, 'u_materialSpecular');
            this.materialShininessLocation = GLctx.getUniformLocation(this.program, 'u_materialShininess');
            this.materialEmissionLocation = GLctx.getUniformLocation(this.program, 'u_materialEmission');
            this.lightAmbientLocation = []
            this.lightDiffuseLocation = []
            this.lightSpecularLocation = []
            this.lightPositionLocation = []
            for (var lightId = 0; lightId < GLEmulation.MAX_LIGHTS; lightId++) {
              this.lightAmbientLocation[lightId] = GLctx.getUniformLocation(this.program, `u_lightAmbient${lightId}`);
              this.lightDiffuseLocation[lightId] = GLctx.getUniformLocation(this.program, `u_lightDiffuse${lightId}`);
              this.lightSpecularLocation[lightId] = GLctx.getUniformLocation(this.program, `u_lightSpecular${lightId}`);
              this.lightPositionLocation[lightId] = GLctx.getUniformLocation(this.program, `u_lightPosition${lightId}`);
            }
            this.hasAlphaTest = GLEmulation.alphaTestEnabled;
            this.alphaTestRefLocation = GLctx.getUniformLocation(this.program, 'u_alphaTestRef');
          };
          this.prepare = function() {
            var arrayBuffer;
            if (!GLctx.currentArrayBufferBinding) {
              var start = GLImmediate.firstVertex*GLImmediate.stride;
              var end = GLImmediate.lastVertex*GLImmediate.stride;
              arrayBuffer = GL.getTempVertexBuffer(end);
            } else {
              arrayBuffer = GLctx.currentArrayBufferBinding;
            }
            var lastRenderer = GLImmediate.lastRenderer;
            var canSkip = this == lastRenderer &&
                          arrayBuffer == GLImmediate.lastArrayBuffer &&
                          (GL.currProgram || this.program) == GLImmediate.lastProgram &&
                          GLImmediate.stride == GLImmediate.lastStride &&
                          !GLImmediate.matricesModified;
            if (!canSkip && lastRenderer) lastRenderer.cleanup();
            if (!GLctx.currentArrayBufferBinding) {
              if (arrayBuffer != GLImmediate.lastArrayBuffer) {
                GLctx.bindBuffer(GLctx.ARRAY_BUFFER, arrayBuffer);
                GLImmediate.lastArrayBuffer = arrayBuffer;
              }
              GLctx.bufferSubData(GLctx.ARRAY_BUFFER, start, GLImmediate.vertexData.subarray(start >> 2, end >> 2));
            }
            if (canSkip) return;
            GLImmediate.lastRenderer = this;
            GLImmediate.lastProgram = GL.currProgram || this.program;
            GLImmediate.lastStride = GLImmediate.stride;
            GLImmediate.matricesModified = false;
            if (!GL.currProgram) {
              if (GLImmediate.fixedFunctionProgram != this.program) {
                GLctx.useProgram(this.program);
                GLImmediate.fixedFunctionProgram = this.program;
              }
            }
            if (this.modelViewLocation && this.modelViewMatrixVersion != GLImmediate.matrixVersion[0 ]) {
              this.modelViewMatrixVersion = GLImmediate.matrixVersion[0 ];
              GLctx.uniformMatrix4fv(this.modelViewLocation, false, GLImmediate.matrix[0 ]);
              if (GLEmulation.lightEnabled) {
                var tmpMVinv = GLImmediate.matrixLib.mat4.create(GLImmediate.matrix[0]);
                GLImmediate.matrixLib.mat4.inverse(tmpMVinv);
                GLImmediate.matrixLib.mat4.transpose(tmpMVinv);
                GLctx.uniformMatrix3fv(this.normalMatrixLocation, false, GLImmediate.matrixLib.mat4.toMat3(tmpMVinv));
              }
            }
            if (this.projectionLocation && this.projectionMatrixVersion != GLImmediate.matrixVersion[1 ]) {
              this.projectionMatrixVersion = GLImmediate.matrixVersion[1 ];
              GLctx.uniformMatrix4fv(this.projectionLocation, false, GLImmediate.matrix[1 ]);
            }
            var clientAttributes = GLImmediate.clientAttributes;
            var posAttr = clientAttributes[GLImmediate.VERTEX];
            if (!GLctx.currentArrayBufferBinding) {
              GLctx.vertexAttribPointer(GLImmediate.VERTEX, posAttr.size, posAttr.type, false, GLImmediate.stride, posAttr.offset);
              if (this.hasNormal) {
                var normalAttr = clientAttributes[GLImmediate.NORMAL];
                GLctx.vertexAttribPointer(GLImmediate.NORMAL, normalAttr.size, normalAttr.type, true, GLImmediate.stride, normalAttr.offset);
              }
            }
            if (this.hasTextures) {
              for (var i = 0; i < GLImmediate.MAX_TEXTURES; i++) {
                if (!GLctx.currentArrayBufferBinding) {
                  var attribLoc = GLImmediate.TEXTURE0+i;
                  var texAttr = clientAttributes[attribLoc];
                  if (texAttr.size) {
                    GLctx.vertexAttribPointer(attribLoc, texAttr.size, texAttr.type, false, GLImmediate.stride, texAttr.offset);
                  } else {
                    GLctx.vertexAttrib4f(attribLoc, 0, 0, 0, 1);
                  }
                }
                var t = 2 +i;
                if (this.textureMatrixLocations[i] && this.textureMatrixVersion[t] != GLImmediate.matrixVersion[t]) {
                  this.textureMatrixVersion[t] = GLImmediate.matrixVersion[t];
                  GLctx.uniformMatrix4fv(this.textureMatrixLocations[i], false, GLImmediate.matrix[t]);
                }
              }
            }
            if (GLImmediate.enabledClientAttributes[GLImmediate.COLOR]) {
              var colorAttr = clientAttributes[GLImmediate.COLOR];
              if (!GLctx.currentArrayBufferBinding) {
                GLctx.vertexAttribPointer(GLImmediate.COLOR, colorAttr.size, colorAttr.type, true, GLImmediate.stride, colorAttr.offset);
              }
            }
            if (this.hasFog) {
              if (this.fogColorLocation) GLctx.uniform4fv(this.fogColorLocation, GLEmulation.fogColor);
              if (this.fogEndLocation) GLctx.uniform1f(this.fogEndLocation, GLEmulation.fogEnd);
              if (this.fogScaleLocation) GLctx.uniform1f(this.fogScaleLocation, 1/(GLEmulation.fogEnd - GLEmulation.fogStart));
              if (this.fogDensityLocation) GLctx.uniform1f(this.fogDensityLocation, GLEmulation.fogDensity);
            }
            if (this.hasClipPlane) {
              for (var clipPlaneId = 0; clipPlaneId < GLEmulation.MAX_CLIP_PLANES; clipPlaneId++) {
                if (this.clipPlaneEquationLocation[clipPlaneId]) GLctx.uniform4fv(this.clipPlaneEquationLocation[clipPlaneId], GLEmulation.clipPlaneEquation[clipPlaneId]);
              }
            }
            if (this.hasLighting) {
              if (this.lightModelAmbientLocation) GLctx.uniform4fv(this.lightModelAmbientLocation, GLEmulation.lightModelAmbient);
              if (this.materialAmbientLocation) GLctx.uniform4fv(this.materialAmbientLocation, GLEmulation.materialAmbient);
              if (this.materialDiffuseLocation) GLctx.uniform4fv(this.materialDiffuseLocation, GLEmulation.materialDiffuse);
              if (this.materialSpecularLocation) GLctx.uniform4fv(this.materialSpecularLocation, GLEmulation.materialSpecular);
              if (this.materialShininessLocation) GLctx.uniform1f(this.materialShininessLocation, GLEmulation.materialShininess[0]);
              if (this.materialEmissionLocation) GLctx.uniform4fv(this.materialEmissionLocation, GLEmulation.materialEmission);
              for (var lightId = 0; lightId < GLEmulation.MAX_LIGHTS; lightId++) {
                if (this.lightAmbientLocation[lightId]) GLctx.uniform4fv(this.lightAmbientLocation[lightId], GLEmulation.lightAmbient[lightId]);
                if (this.lightDiffuseLocation[lightId]) GLctx.uniform4fv(this.lightDiffuseLocation[lightId], GLEmulation.lightDiffuse[lightId]);
                if (this.lightSpecularLocation[lightId]) GLctx.uniform4fv(this.lightSpecularLocation[lightId], GLEmulation.lightSpecular[lightId]);
                if (this.lightPositionLocation[lightId]) GLctx.uniform4fv(this.lightPositionLocation[lightId], GLEmulation.lightPosition[lightId]);
              }
            }
            if (this.hasAlphaTest) {
              if (this.alphaTestRefLocation) GLctx.uniform1f(this.alphaTestRefLocation, GLEmulation.alphaTestRef);
            }
            if (GLImmediate.mode == GLctx.POINTS) {
              if (this.pointSizeLocation) {
                GLctx.uniform1f(this.pointSizeLocation, GLEmulation.pointSize);
              }
            }
          };
          this.cleanup = function() {
          }
          this.init();
        }
        return new Renderer();
      },
  setupFuncs() {
        GLImmediate.MapTreeLib = GLImmediate.spawnMapTreeLib();
        GLImmediate.spawnMapTreeLib = null;
        GLImmediate.TexEnvJIT = GLImmediate.spawnTexEnvJIT();
        GLImmediate.spawnTexEnvJIT = null;
        GLImmediate.setupHooks();
      },
  setupHooks() {
        if (!GLEmulation.hasRunInit) {
          GLEmulation.init();
        }
        var glActiveTexture = _glActiveTexture;
        _glActiveTexture = _emscripten_glActiveTexture = (texture) => {
          GLImmediate.TexEnvJIT.hook_activeTexture(texture);
          glActiveTexture(texture);
        };
        var glEnable = _glEnable;
        _glEnable = _emscripten_glEnable = (cap) => {
          GLImmediate.TexEnvJIT.hook_enable(cap);
          glEnable(cap);
        };
        var glDisable = _glDisable;
        _glDisable = _emscripten_glDisable = (cap) => {
          GLImmediate.TexEnvJIT.hook_disable(cap);
          glDisable(cap);
        };
        var glTexEnvf = (typeof _glTexEnvf != 'undefined') ? _glTexEnvf : () => {};
        _glTexEnvf = _emscripten_glTexEnvf = (target, pname, param) => {
          GLImmediate.TexEnvJIT.hook_texEnvf(target, pname, param);
        };
        var glTexEnvi = (typeof _glTexEnvi != 'undefined') ? _glTexEnvi : () => {};
        _glTexEnvi = _emscripten_glTexEnvi = (target, pname, param) => {
          GLImmediate.TexEnvJIT.hook_texEnvi(target, pname, param);
        };
        var glTexEnvfv = (typeof _glTexEnvfv != 'undefined') ? _glTexEnvfv : () => {};
        _glTexEnvfv = _emscripten_glTexEnvfv = (target, pname, param) => {
          GLImmediate.TexEnvJIT.hook_texEnvfv(target, pname, param);
        };
        _glGetTexEnviv = (target, pname, param) => {
          GLImmediate.TexEnvJIT.hook_getTexEnviv(target, pname, param);
        };
        _glGetTexEnvfv = (target, pname, param) => {
          GLImmediate.TexEnvJIT.hook_getTexEnvfv(target, pname, param);
        };
        var glGetIntegerv = _glGetIntegerv;
        _glGetIntegerv = _emscripten_glGetIntegerv = (pname, params) => {
          switch (pname) {
            case 0x8B8D: {
              var cur = GLctx.getParameter(GLctx.CURRENT_PROGRAM);
              if (cur == GLImmediate.fixedFunctionProgram) {
                HEAP32[((params)>>2)] = 0;
                return;
              }
              break;
            }
          }
          glGetIntegerv(pname, params);
        };
      },
  initted:false,
  init() {
        err('WARNING: using emscripten GL immediate mode emulation. This is very limited in what it supports');
        GLImmediate.initted = true;
        if (!Browser.useWebGL) return;
        GLImmediate.MAX_TEXTURES = Math.min(Module['GL_MAX_TEXTURE_IMAGE_UNITS'] || GLctx.getParameter(GLctx.MAX_TEXTURE_IMAGE_UNITS), 28);
        GLImmediate.TexEnvJIT.init(GLctx, GLImmediate.MAX_TEXTURES);
        GLImmediate.NUM_ATTRIBUTES = 3   + GLImmediate.MAX_TEXTURES;
        GLImmediate.clientAttributes = [];
        GLEmulation.enabledClientAttribIndices = [];
        for (var i = 0; i < GLImmediate.NUM_ATTRIBUTES; i++) {
          GLImmediate.clientAttributes.push({});
          GLEmulation.enabledClientAttribIndices.push(false);
        }
        GLImmediate.matrix = [];
        GLImmediate.matrixStack = [];
        GLImmediate.matrixVersion = [];
        for (var i = 0; i < 2 + GLImmediate.MAX_TEXTURES; i++) {
          GLImmediate.matrixStack.push([]);
          GLImmediate.matrixVersion.push(0);
          GLImmediate.matrix.push(GLImmediate.matrixLib.mat4.create());
          GLImmediate.matrixLib.mat4.identity(GLImmediate.matrix[i]);
        }
        GLImmediate.rendererCache = GLImmediate.MapTreeLib.create();
        GLImmediate.tempData = new Float32Array(GL.MAX_TEMP_BUFFER_SIZE >> 2);
        GLImmediate.indexData = new Uint16Array(GL.MAX_TEMP_BUFFER_SIZE >> 1);
        GLImmediate.vertexDataU8 = new Uint8Array(GLImmediate.tempData.buffer);
        GL.generateTempBuffers(true, GL.currentContext);
        GLImmediate.clientColor = new Float32Array([1, 1, 1, 1]);
      },
  prepareClientAttributes(count, beginEnd) {
        if (!GLImmediate.modifiedClientAttributes) {
          GLImmediate.vertexCounter = (GLImmediate.stride * count) / 4;
          return;
        }
        GLImmediate.modifiedClientAttributes = false;
        var clientStartPointer = 0xFFFFFFFF;
        var bytes = 0;
        var minStride = 0xFFFFFFFF;
        var maxStride = 0;
        var attributes = GLImmediate.liveClientAttributes;
        attributes.length = 0;
        for (var i = 0; i < 3+GLImmediate.MAX_TEXTURES; i++) {
          if (GLImmediate.enabledClientAttributes[i]) {
            var attr = GLImmediate.clientAttributes[i];
            attributes.push(attr);
            clientStartPointer = Math.min(clientStartPointer, attr.pointer);
            attr.sizeBytes = attr.size * GL.byteSizeByType[attr.type - GL.byteSizeByTypeRoot];
            bytes += attr.sizeBytes;
            minStride = Math.min(minStride, attr.stride);
            maxStride = Math.max(maxStride, attr.stride);
          }
        }
        if ((minStride != maxStride || maxStride < bytes) && !beginEnd) {
          GLImmediate.restrideBuffer ||= _malloc(GL.MAX_TEMP_BUFFER_SIZE);
          var start = GLImmediate.restrideBuffer;
          bytes = 0;
          for (var attr of attributes) {
            var size = attr.sizeBytes;
            if (size % 4 != 0) size += 4 - (size % 4);
            attr.offset = bytes;
            bytes += size;
          }
          for (var attr of attributes) {
            var srcStride = Math.max(attr.sizeBytes, attr.stride);
            if ((srcStride & 3) == 0 && (attr.sizeBytes & 3) == 0) {
              for (var j = 0; j < count; j++) {
                for (var k = 0; k < attr.sizeBytes; k+=4) {
                  var val = HEAP32[(((attr.pointer)+(j*srcStride + k))>>2)];
                  HEAP32[(((start + attr.offset)+(bytes*j + k))>>2)] = val;
                }
              }
            } else {
              for (var j = 0; j < count; j++) {
                for (var k = 0; k < attr.sizeBytes; k++) {
                  HEAP8[start + attr.offset + bytes*j + k] = HEAP8[attr.pointer + j*srcStride + k];
                }
              }
            }
            attr.pointer = start + attr.offset;
          }
          GLImmediate.stride = bytes;
          GLImmediate.vertexPointer = start;
        } else {
          if (GLctx.currentArrayBufferBinding) {
            GLImmediate.vertexPointer = 0;
          } else {
            GLImmediate.vertexPointer = clientStartPointer;
          }
          for (var attr of attributes) {
            attr.offset = attr.pointer - GLImmediate.vertexPointer;
          }
          GLImmediate.stride = Math.max(maxStride, bytes);
        }
        if (!beginEnd) {
          GLImmediate.vertexCounter = (GLImmediate.stride * count) / 4;
        }
      },
  flush(numProvidedIndexes, startIndex = 0, ptr = 0) {
        var renderer = GLImmediate.getRenderer();
        var numVertices = 4 * GLImmediate.vertexCounter / GLImmediate.stride;
        if (!numVertices) return;
        var emulatedElementArrayBuffer = false;
        var numIndexes = 0;
        if (numProvidedIndexes) {
          numIndexes = numProvidedIndexes;
          if (!GLctx.currentArrayBufferBinding && GLImmediate.firstVertex > GLImmediate.lastVertex) {
            for (var i = 0; i < numProvidedIndexes; i++) {
              var currIndex = HEAPU16[(((ptr)+(i*2))>>1)];
              GLImmediate.firstVertex = Math.min(GLImmediate.firstVertex, currIndex);
              GLImmediate.lastVertex = Math.max(GLImmediate.lastVertex, currIndex+1);
            }
          }
          if (!GLctx.currentElementArrayBufferBinding) {
            var indexBuffer = GL.getTempIndexBuffer(numProvidedIndexes << 1);
            GLctx.bindBuffer(GLctx.ELEMENT_ARRAY_BUFFER, indexBuffer);
            GLctx.bufferSubData(GLctx.ELEMENT_ARRAY_BUFFER, 0, HEAPU16.subarray((((ptr)>>1)), ((ptr + (numProvidedIndexes << 1))>>1)));
            ptr = 0;
            emulatedElementArrayBuffer = true;
          }
        } else if (GLImmediate.mode > 6) {
          if (GLImmediate.mode != 7) abort('unsupported immediate mode ' + GLImmediate.mode);
          ptr = GLImmediate.firstVertex * 3;
          var numQuads = numVertices / 4;
          numIndexes = numQuads * 6;
          GLctx.bindBuffer(GLctx.ELEMENT_ARRAY_BUFFER, GL.currentContext.tempQuadIndexBuffer);
          emulatedElementArrayBuffer = true;
          GLImmediate.mode = GLctx.TRIANGLES;
        }
        renderer.prepare();
        if (numIndexes) {
          GLctx.drawElements(GLImmediate.mode, numIndexes, GLctx.UNSIGNED_SHORT, ptr);
        } else {
          GLctx.drawArrays(GLImmediate.mode, startIndex, numVertices);
        }
        if (emulatedElementArrayBuffer) {
          GLctx.bindBuffer(GLctx.ELEMENT_ARRAY_BUFFER, GL.buffers[GLctx.currentElementArrayBufferBinding] || null);
        }
      },
  };
  GLImmediate.matrixLib = (() => {
  var vec3 = {};
  var mat3 = {};
  var mat4 = {};
  var quat4 = {};
  var MatrixArray = Float32Array;
  vec3.create = function (vec) {
      var dest = new MatrixArray(3);
      if (vec) {
          dest[0] = vec[0];
          dest[1] = vec[1];
          dest[2] = vec[2];
      } else {
          dest[0] = dest[1] = dest[2] = 0;
      }
      return dest;
  };
  vec3.set = function (vec, dest) {
      dest[0] = vec[0];
      dest[1] = vec[1];
      dest[2] = vec[2];
      return dest;
  };
  vec3.add = function (vec, vec2, dest) {
      if (!dest || vec === dest) {
          vec[0] += vec2[0];
          vec[1] += vec2[1];
          vec[2] += vec2[2];
          return vec;
      }
      dest[0] = vec[0] + vec2[0];
      dest[1] = vec[1] + vec2[1];
      dest[2] = vec[2] + vec2[2];
      return dest;
  };
  vec3.subtract = function (vec, vec2, dest) {
      if (!dest || vec === dest) {
          vec[0] -= vec2[0];
          vec[1] -= vec2[1];
          vec[2] -= vec2[2];
          return vec;
      }
      dest[0] = vec[0] - vec2[0];
      dest[1] = vec[1] - vec2[1];
      dest[2] = vec[2] - vec2[2];
      return dest;
  };
  vec3.multiply = function (vec, vec2, dest) {
      if (!dest || vec === dest) {
          vec[0] *= vec2[0];
          vec[1] *= vec2[1];
          vec[2] *= vec2[2];
          return vec;
      }
      dest[0] = vec[0] * vec2[0];
      dest[1] = vec[1] * vec2[1];
      dest[2] = vec[2] * vec2[2];
      return dest;
  };
  vec3.negate = function (vec, dest) {
      if (!dest) { dest = vec; }
      dest[0] = -vec[0];
      dest[1] = -vec[1];
      dest[2] = -vec[2];
      return dest;
  };
  vec3.scale = function (vec, val, dest) {
      if (!dest || vec === dest) {
          vec[0] *= val;
          vec[1] *= val;
          vec[2] *= val;
          return vec;
      }
      dest[0] = vec[0] * val;
      dest[1] = vec[1] * val;
      dest[2] = vec[2] * val;
      return dest;
  };
  vec3.normalize = function (vec, dest) {
      if (!dest) { dest = vec; }
      var x = vec[0], y = vec[1], z = vec[2],
          len = Math.sqrt(x * x + y * y + z * z);
      if (!len) {
          dest[0] = 0;
          dest[1] = 0;
          dest[2] = 0;
          return dest;
      } else if (len === 1) {
          dest[0] = x;
          dest[1] = y;
          dest[2] = z;
          return dest;
      }
      len = 1 / len;
      dest[0] = x * len;
      dest[1] = y * len;
      dest[2] = z * len;
      return dest;
  };
  vec3.cross = function (vec, vec2, dest) {
      if (!dest) { dest = vec; }
      var x = vec[0], y = vec[1], z = vec[2],
          x2 = vec2[0], y2 = vec2[1], z2 = vec2[2];
      dest[0] = y * z2 - z * y2;
      dest[1] = z * x2 - x * z2;
      dest[2] = x * y2 - y * x2;
      return dest;
  };
  vec3.length = function (vec) {
      var x = vec[0], y = vec[1], z = vec[2];
      return Math.sqrt(x * x + y * y + z * z);
  };
  vec3.dot = function (vec, vec2) {
      return vec[0] * vec2[0] + vec[1] * vec2[1] + vec[2] * vec2[2];
  };
  vec3.direction = function (vec, vec2, dest) {
      if (!dest) { dest = vec; }
      var x = vec[0] - vec2[0],
          y = vec[1] - vec2[1],
          z = vec[2] - vec2[2],
          len = Math.sqrt(x * x + y * y + z * z);
      if (!len) {
          dest[0] = 0;
          dest[1] = 0;
          dest[2] = 0;
          return dest;
      }
      len = 1 / len;
      dest[0] = x * len;
      dest[1] = y * len;
      dest[2] = z * len;
      return dest;
  };
  vec3.lerp = function (vec, vec2, lerp, dest) {
      if (!dest) { dest = vec; }
      dest[0] = vec[0] + lerp * (vec2[0] - vec[0]);
      dest[1] = vec[1] + lerp * (vec2[1] - vec[1]);
      dest[2] = vec[2] + lerp * (vec2[2] - vec[2]);
      return dest;
  };
  vec3.dist = function (vec, vec2) {
      var x = vec2[0] - vec[0],
          y = vec2[1] - vec[1],
          z = vec2[2] - vec[2];
      return Math.sqrt(x*x + y*y + z*z);
  };
  vec3.unproject = function (vec, view, proj, viewport, dest) {
      if (!dest) { dest = vec; }
      var m = mat4.create();
      var v = new MatrixArray(4);
      v[0] = (vec[0] - viewport[0]) * 2.0 / viewport[2] - 1.0;
      v[1] = (vec[1] - viewport[1]) * 2.0 / viewport[3] - 1.0;
      v[2] = 2.0 * vec[2] - 1.0;
      v[3] = 1.0;
      mat4.multiply(proj, view, m);
      if(!mat4.inverse(m)) { return null; }
      mat4.multiplyVec4(m, v);
      if(v[3] === 0.0) { return null; }
      dest[0] = v[0] / v[3];
      dest[1] = v[1] / v[3];
      dest[2] = v[2] / v[3];
      return dest;
  };
  vec3.str = function (vec) {
      return '[' + vec[0] + ', ' + vec[1] + ', ' + vec[2] + ']';
  };
  mat3.create = function (mat) {
      var dest = new MatrixArray(9);
      if (mat) {
          dest[0] = mat[0];
          dest[1] = mat[1];
          dest[2] = mat[2];
          dest[3] = mat[3];
          dest[4] = mat[4];
          dest[5] = mat[5];
          dest[6] = mat[6];
          dest[7] = mat[7];
          dest[8] = mat[8];
      }
      return dest;
  };
  mat3.set = function (mat, dest) {
      dest[0] = mat[0];
      dest[1] = mat[1];
      dest[2] = mat[2];
      dest[3] = mat[3];
      dest[4] = mat[4];
      dest[5] = mat[5];
      dest[6] = mat[6];
      dest[7] = mat[7];
      dest[8] = mat[8];
      return dest;
  };
  mat3.identity = function (dest) {
      if (!dest) { dest = mat3.create(); }
      dest[0] = 1;
      dest[1] = 0;
      dest[2] = 0;
      dest[3] = 0;
      dest[4] = 1;
      dest[5] = 0;
      dest[6] = 0;
      dest[7] = 0;
      dest[8] = 1;
      return dest;
  };
  mat3.transpose = function (mat, dest) {
      if (!dest || mat === dest) {
          var a01 = mat[1], a02 = mat[2],
              a12 = mat[5];
          mat[1] = mat[3];
          mat[2] = mat[6];
          mat[3] = a01;
          mat[5] = mat[7];
          mat[6] = a02;
          mat[7] = a12;
          return mat;
      }
      dest[0] = mat[0];
      dest[1] = mat[3];
      dest[2] = mat[6];
      dest[3] = mat[1];
      dest[4] = mat[4];
      dest[5] = mat[7];
      dest[6] = mat[2];
      dest[7] = mat[5];
      dest[8] = mat[8];
      return dest;
  };
  mat3.toMat4 = function (mat, dest) {
      if (!dest) { dest = mat4.create(); }
      dest[15] = 1;
      dest[14] = 0;
      dest[13] = 0;
      dest[12] = 0;
      dest[11] = 0;
      dest[10] = mat[8];
      dest[9] = mat[7];
      dest[8] = mat[6];
      dest[7] = 0;
      dest[6] = mat[5];
      dest[5] = mat[4];
      dest[4] = mat[3];
      dest[3] = 0;
      dest[2] = mat[2];
      dest[1] = mat[1];
      dest[0] = mat[0];
      return dest;
  };
  mat3.str = function (mat) {
      return '[' + mat[0] + ', ' + mat[1] + ', ' + mat[2] +
          ', ' + mat[3] + ', ' + mat[4] + ', ' + mat[5] +
          ', ' + mat[6] + ', ' + mat[7] + ', ' + mat[8] + ']';
  };
  mat4.create = function (mat) {
      var dest = new MatrixArray(16);
      if (mat) {
          dest[0] = mat[0];
          dest[1] = mat[1];
          dest[2] = mat[2];
          dest[3] = mat[3];
          dest[4] = mat[4];
          dest[5] = mat[5];
          dest[6] = mat[6];
          dest[7] = mat[7];
          dest[8] = mat[8];
          dest[9] = mat[9];
          dest[10] = mat[10];
          dest[11] = mat[11];
          dest[12] = mat[12];
          dest[13] = mat[13];
          dest[14] = mat[14];
          dest[15] = mat[15];
      }
      return dest;
  };
  mat4.set = function (mat, dest) {
      dest[0] = mat[0];
      dest[1] = mat[1];
      dest[2] = mat[2];
      dest[3] = mat[3];
      dest[4] = mat[4];
      dest[5] = mat[5];
      dest[6] = mat[6];
      dest[7] = mat[7];
      dest[8] = mat[8];
      dest[9] = mat[9];
      dest[10] = mat[10];
      dest[11] = mat[11];
      dest[12] = mat[12];
      dest[13] = mat[13];
      dest[14] = mat[14];
      dest[15] = mat[15];
      return dest;
  };
  mat4.identity = function (dest) {
      if (!dest) { dest = mat4.create(); }
      dest[0] = 1;
      dest[1] = 0;
      dest[2] = 0;
      dest[3] = 0;
      dest[4] = 0;
      dest[5] = 1;
      dest[6] = 0;
      dest[7] = 0;
      dest[8] = 0;
      dest[9] = 0;
      dest[10] = 1;
      dest[11] = 0;
      dest[12] = 0;
      dest[13] = 0;
      dest[14] = 0;
      dest[15] = 1;
      return dest;
  };
  mat4.transpose = function (mat, dest) {
      if (!dest || mat === dest) {
          var a01 = mat[1], a02 = mat[2], a03 = mat[3],
              a12 = mat[6], a13 = mat[7],
              a23 = mat[11];
          mat[1] = mat[4];
          mat[2] = mat[8];
          mat[3] = mat[12];
          mat[4] = a01;
          mat[6] = mat[9];
          mat[7] = mat[13];
          mat[8] = a02;
          mat[9] = a12;
          mat[11] = mat[14];
          mat[12] = a03;
          mat[13] = a13;
          mat[14] = a23;
          return mat;
      }
      dest[0] = mat[0];
      dest[1] = mat[4];
      dest[2] = mat[8];
      dest[3] = mat[12];
      dest[4] = mat[1];
      dest[5] = mat[5];
      dest[6] = mat[9];
      dest[7] = mat[13];
      dest[8] = mat[2];
      dest[9] = mat[6];
      dest[10] = mat[10];
      dest[11] = mat[14];
      dest[12] = mat[3];
      dest[13] = mat[7];
      dest[14] = mat[11];
      dest[15] = mat[15];
      return dest;
  };
  mat4.determinant = function (mat) {
      var a00 = mat[0], a01 = mat[1], a02 = mat[2], a03 = mat[3],
          a10 = mat[4], a11 = mat[5], a12 = mat[6], a13 = mat[7],
          a20 = mat[8], a21 = mat[9], a22 = mat[10], a23 = mat[11],
          a30 = mat[12], a31 = mat[13], a32 = mat[14], a33 = mat[15];
      return (a30 * a21 * a12 * a03 - a20 * a31 * a12 * a03 - a30 * a11 * a22 * a03 + a10 * a31 * a22 * a03 +
              a20 * a11 * a32 * a03 - a10 * a21 * a32 * a03 - a30 * a21 * a02 * a13 + a20 * a31 * a02 * a13 +
              a30 * a01 * a22 * a13 - a00 * a31 * a22 * a13 - a20 * a01 * a32 * a13 + a00 * a21 * a32 * a13 +
              a30 * a11 * a02 * a23 - a10 * a31 * a02 * a23 - a30 * a01 * a12 * a23 + a00 * a31 * a12 * a23 +
              a10 * a01 * a32 * a23 - a00 * a11 * a32 * a23 - a20 * a11 * a02 * a33 + a10 * a21 * a02 * a33 +
              a20 * a01 * a12 * a33 - a00 * a21 * a12 * a33 - a10 * a01 * a22 * a33 + a00 * a11 * a22 * a33);
  };
  mat4.inverse = function (mat, dest) {
      if (!dest) { dest = mat; }
      var a00 = mat[0], a01 = mat[1], a02 = mat[2], a03 = mat[3],
          a10 = mat[4], a11 = mat[5], a12 = mat[6], a13 = mat[7],
          a20 = mat[8], a21 = mat[9], a22 = mat[10], a23 = mat[11],
          a30 = mat[12], a31 = mat[13], a32 = mat[14], a33 = mat[15],
          b00 = a00 * a11 - a01 * a10,
          b01 = a00 * a12 - a02 * a10,
          b02 = a00 * a13 - a03 * a10,
          b03 = a01 * a12 - a02 * a11,
          b04 = a01 * a13 - a03 * a11,
          b05 = a02 * a13 - a03 * a12,
          b06 = a20 * a31 - a21 * a30,
          b07 = a20 * a32 - a22 * a30,
          b08 = a20 * a33 - a23 * a30,
          b09 = a21 * a32 - a22 * a31,
          b10 = a21 * a33 - a23 * a31,
          b11 = a22 * a33 - a23 * a32,
          d = (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06),
          invDet;
          if (!d) { return null; }
          invDet = 1 / d;
      dest[0] = (a11 * b11 - a12 * b10 + a13 * b09) * invDet;
      dest[1] = (-a01 * b11 + a02 * b10 - a03 * b09) * invDet;
      dest[2] = (a31 * b05 - a32 * b04 + a33 * b03) * invDet;
      dest[3] = (-a21 * b05 + a22 * b04 - a23 * b03) * invDet;
      dest[4] = (-a10 * b11 + a12 * b08 - a13 * b07) * invDet;
      dest[5] = (a00 * b11 - a02 * b08 + a03 * b07) * invDet;
      dest[6] = (-a30 * b05 + a32 * b02 - a33 * b01) * invDet;
      dest[7] = (a20 * b05 - a22 * b02 + a23 * b01) * invDet;
      dest[8] = (a10 * b10 - a11 * b08 + a13 * b06) * invDet;
      dest[9] = (-a00 * b10 + a01 * b08 - a03 * b06) * invDet;
      dest[10] = (a30 * b04 - a31 * b02 + a33 * b00) * invDet;
      dest[11] = (-a20 * b04 + a21 * b02 - a23 * b00) * invDet;
      dest[12] = (-a10 * b09 + a11 * b07 - a12 * b06) * invDet;
      dest[13] = (a00 * b09 - a01 * b07 + a02 * b06) * invDet;
      dest[14] = (-a30 * b03 + a31 * b01 - a32 * b00) * invDet;
      dest[15] = (a20 * b03 - a21 * b01 + a22 * b00) * invDet;
      return dest;
  };
  mat4.toRotationMat = function (mat, dest) {
      if (!dest) { dest = mat4.create(); }
      dest[0] = mat[0];
      dest[1] = mat[1];
      dest[2] = mat[2];
      dest[3] = mat[3];
      dest[4] = mat[4];
      dest[5] = mat[5];
      dest[6] = mat[6];
      dest[7] = mat[7];
      dest[8] = mat[8];
      dest[9] = mat[9];
      dest[10] = mat[10];
      dest[11] = mat[11];
      dest[12] = 0;
      dest[13] = 0;
      dest[14] = 0;
      dest[15] = 1;
      return dest;
  };
  mat4.toMat3 = function (mat, dest) {
      if (!dest) { dest = mat3.create(); }
      dest[0] = mat[0];
      dest[1] = mat[1];
      dest[2] = mat[2];
      dest[3] = mat[4];
      dest[4] = mat[5];
      dest[5] = mat[6];
      dest[6] = mat[8];
      dest[7] = mat[9];
      dest[8] = mat[10];
      return dest;
  };
  mat4.toInverseMat3 = function (mat, dest) {
      var a00 = mat[0], a01 = mat[1], a02 = mat[2],
          a10 = mat[4], a11 = mat[5], a12 = mat[6],
          a20 = mat[8], a21 = mat[9], a22 = mat[10],
          b01 = a22 * a11 - a12 * a21,
          b11 = -a22 * a10 + a12 * a20,
          b21 = a21 * a10 - a11 * a20,
          d = a00 * b01 + a01 * b11 + a02 * b21,
          id;
      if (!d) { return null; }
      id = 1 / d;
      if (!dest) { dest = mat3.create(); }
      dest[0] = b01 * id;
      dest[1] = (-a22 * a01 + a02 * a21) * id;
      dest[2] = (a12 * a01 - a02 * a11) * id;
      dest[3] = b11 * id;
      dest[4] = (a22 * a00 - a02 * a20) * id;
      dest[5] = (-a12 * a00 + a02 * a10) * id;
      dest[6] = b21 * id;
      dest[7] = (-a21 * a00 + a01 * a20) * id;
      dest[8] = (a11 * a00 - a01 * a10) * id;
      return dest;
  };
  mat4.multiply = function (mat, mat2, dest) {
      if (!dest) { dest = mat; }
      var a00 = mat[0], a01 = mat[1], a02 = mat[2], a03 = mat[3],
          a10 = mat[4], a11 = mat[5], a12 = mat[6], a13 = mat[7],
          a20 = mat[8], a21 = mat[9], a22 = mat[10], a23 = mat[11],
          a30 = mat[12], a31 = mat[13], a32 = mat[14], a33 = mat[15],
          b00 = mat2[0], b01 = mat2[1], b02 = mat2[2], b03 = mat2[3],
          b10 = mat2[4], b11 = mat2[5], b12 = mat2[6], b13 = mat2[7],
          b20 = mat2[8], b21 = mat2[9], b22 = mat2[10], b23 = mat2[11],
          b30 = mat2[12], b31 = mat2[13], b32 = mat2[14], b33 = mat2[15];
      dest[0] = b00 * a00 + b01 * a10 + b02 * a20 + b03 * a30;
      dest[1] = b00 * a01 + b01 * a11 + b02 * a21 + b03 * a31;
      dest[2] = b00 * a02 + b01 * a12 + b02 * a22 + b03 * a32;
      dest[3] = b00 * a03 + b01 * a13 + b02 * a23 + b03 * a33;
      dest[4] = b10 * a00 + b11 * a10 + b12 * a20 + b13 * a30;
      dest[5] = b10 * a01 + b11 * a11 + b12 * a21 + b13 * a31;
      dest[6] = b10 * a02 + b11 * a12 + b12 * a22 + b13 * a32;
      dest[7] = b10 * a03 + b11 * a13 + b12 * a23 + b13 * a33;
      dest[8] = b20 * a00 + b21 * a10 + b22 * a20 + b23 * a30;
      dest[9] = b20 * a01 + b21 * a11 + b22 * a21 + b23 * a31;
      dest[10] = b20 * a02 + b21 * a12 + b22 * a22 + b23 * a32;
      dest[11] = b20 * a03 + b21 * a13 + b22 * a23 + b23 * a33;
      dest[12] = b30 * a00 + b31 * a10 + b32 * a20 + b33 * a30;
      dest[13] = b30 * a01 + b31 * a11 + b32 * a21 + b33 * a31;
      dest[14] = b30 * a02 + b31 * a12 + b32 * a22 + b33 * a32;
      dest[15] = b30 * a03 + b31 * a13 + b32 * a23 + b33 * a33;
      return dest;
  };
  mat4.multiplyVec3 = function (mat, vec, dest) {
      if (!dest) { dest = vec; }
      var x = vec[0], y = vec[1], z = vec[2];
      dest[0] = mat[0] * x + mat[4] * y + mat[8] * z + mat[12];
      dest[1] = mat[1] * x + mat[5] * y + mat[9] * z + mat[13];
      dest[2] = mat[2] * x + mat[6] * y + mat[10] * z + mat[14];
      return dest;
  };
  mat4.multiplyVec4 = function (mat, vec, dest) {
      if (!dest) { dest = vec; }
      var x = vec[0], y = vec[1], z = vec[2], w = vec[3];
      dest[0] = mat[0] * x + mat[4] * y + mat[8] * z + mat[12] * w;
      dest[1] = mat[1] * x + mat[5] * y + mat[9] * z + mat[13] * w;
      dest[2] = mat[2] * x + mat[6] * y + mat[10] * z + mat[14] * w;
      dest[3] = mat[3] * x + mat[7] * y + mat[11] * z + mat[15] * w;
      return dest;
  };
  mat4.translate = function (mat, vec, dest) {
      var x = vec[0], y = vec[1], z = vec[2],
          a00, a01, a02, a03,
          a10, a11, a12, a13,
          a20, a21, a22, a23;
      if (!dest || mat === dest) {
          mat[12] = mat[0] * x + mat[4] * y + mat[8] * z + mat[12];
          mat[13] = mat[1] * x + mat[5] * y + mat[9] * z + mat[13];
          mat[14] = mat[2] * x + mat[6] * y + mat[10] * z + mat[14];
          mat[15] = mat[3] * x + mat[7] * y + mat[11] * z + mat[15];
          return mat;
      }
      a00 = mat[0]; a01 = mat[1]; a02 = mat[2]; a03 = mat[3];
      a10 = mat[4]; a11 = mat[5]; a12 = mat[6]; a13 = mat[7];
      a20 = mat[8]; a21 = mat[9]; a22 = mat[10]; a23 = mat[11];
      dest[0] = a00; dest[1] = a01; dest[2] = a02; dest[3] = a03;
      dest[4] = a10; dest[5] = a11; dest[6] = a12; dest[7] = a13;
      dest[8] = a20; dest[9] = a21; dest[10] = a22; dest[11] = a23;
      dest[12] = a00 * x + a10 * y + a20 * z + mat[12];
      dest[13] = a01 * x + a11 * y + a21 * z + mat[13];
      dest[14] = a02 * x + a12 * y + a22 * z + mat[14];
      dest[15] = a03 * x + a13 * y + a23 * z + mat[15];
      return dest;
  };
  mat4.scale = function (mat, vec, dest) {
      var x = vec[0], y = vec[1], z = vec[2];
      if (!dest || mat === dest) {
          mat[0] *= x;
          mat[1] *= x;
          mat[2] *= x;
          mat[3] *= x;
          mat[4] *= y;
          mat[5] *= y;
          mat[6] *= y;
          mat[7] *= y;
          mat[8] *= z;
          mat[9] *= z;
          mat[10] *= z;
          mat[11] *= z;
          return mat;
      }
      dest[0] = mat[0] * x;
      dest[1] = mat[1] * x;
      dest[2] = mat[2] * x;
      dest[3] = mat[3] * x;
      dest[4] = mat[4] * y;
      dest[5] = mat[5] * y;
      dest[6] = mat[6] * y;
      dest[7] = mat[7] * y;
      dest[8] = mat[8] * z;
      dest[9] = mat[9] * z;
      dest[10] = mat[10] * z;
      dest[11] = mat[11] * z;
      dest[12] = mat[12];
      dest[13] = mat[13];
      dest[14] = mat[14];
      dest[15] = mat[15];
      return dest;
  };
  mat4.rotate = function (mat, angle, axis, dest) {
      var x = axis[0], y = axis[1], z = axis[2],
          len = Math.sqrt(x * x + y * y + z * z),
          s, c, t,
          a00, a01, a02, a03,
          a10, a11, a12, a13,
          a20, a21, a22, a23,
          b00, b01, b02,
          b10, b11, b12,
          b20, b21, b22;
      if (!len) { return null; }
      if (len !== 1) {
          len = 1 / len;
          x *= len;
          y *= len;
          z *= len;
      }
      s = Math.sin(angle);
      c = Math.cos(angle);
      t = 1 - c;
      a00 = mat[0]; a01 = mat[1]; a02 = mat[2]; a03 = mat[3];
      a10 = mat[4]; a11 = mat[5]; a12 = mat[6]; a13 = mat[7];
      a20 = mat[8]; a21 = mat[9]; a22 = mat[10]; a23 = mat[11];
      b00 = x * x * t + c; b01 = y * x * t + z * s; b02 = z * x * t - y * s;
      b10 = x * y * t - z * s; b11 = y * y * t + c; b12 = z * y * t + x * s;
      b20 = x * z * t + y * s; b21 = y * z * t - x * s; b22 = z * z * t + c;
      if (!dest) {
          dest = mat;
      } else if (mat !== dest) {
          dest[12] = mat[12];
          dest[13] = mat[13];
          dest[14] = mat[14];
          dest[15] = mat[15];
      }
      dest[0] = a00 * b00 + a10 * b01 + a20 * b02;
      dest[1] = a01 * b00 + a11 * b01 + a21 * b02;
      dest[2] = a02 * b00 + a12 * b01 + a22 * b02;
      dest[3] = a03 * b00 + a13 * b01 + a23 * b02;
      dest[4] = a00 * b10 + a10 * b11 + a20 * b12;
      dest[5] = a01 * b10 + a11 * b11 + a21 * b12;
      dest[6] = a02 * b10 + a12 * b11 + a22 * b12;
      dest[7] = a03 * b10 + a13 * b11 + a23 * b12;
      dest[8] = a00 * b20 + a10 * b21 + a20 * b22;
      dest[9] = a01 * b20 + a11 * b21 + a21 * b22;
      dest[10] = a02 * b20 + a12 * b21 + a22 * b22;
      dest[11] = a03 * b20 + a13 * b21 + a23 * b22;
      return dest;
  };
  mat4.rotateX = function (mat, angle, dest) {
      var s = Math.sin(angle),
          c = Math.cos(angle),
          a10 = mat[4],
          a11 = mat[5],
          a12 = mat[6],
          a13 = mat[7],
          a20 = mat[8],
          a21 = mat[9],
          a22 = mat[10],
          a23 = mat[11];
      if (!dest) {
          dest = mat;
      } else if (mat !== dest) {
          dest[0] = mat[0];
          dest[1] = mat[1];
          dest[2] = mat[2];
          dest[3] = mat[3];
          dest[12] = mat[12];
          dest[13] = mat[13];
          dest[14] = mat[14];
          dest[15] = mat[15];
      }
      dest[4] = a10 * c + a20 * s;
      dest[5] = a11 * c + a21 * s;
      dest[6] = a12 * c + a22 * s;
      dest[7] = a13 * c + a23 * s;
      dest[8] = a10 * -s + a20 * c;
      dest[9] = a11 * -s + a21 * c;
      dest[10] = a12 * -s + a22 * c;
      dest[11] = a13 * -s + a23 * c;
      return dest;
  };
  mat4.rotateY = function (mat, angle, dest) {
      var s = Math.sin(angle),
          c = Math.cos(angle),
          a00 = mat[0],
          a01 = mat[1],
          a02 = mat[2],
          a03 = mat[3],
          a20 = mat[8],
          a21 = mat[9],
          a22 = mat[10],
          a23 = mat[11];
      if (!dest) {
          dest = mat;
      } else if (mat !== dest) {
          dest[4] = mat[4];
          dest[5] = mat[5];
          dest[6] = mat[6];
          dest[7] = mat[7];
          dest[12] = mat[12];
          dest[13] = mat[13];
          dest[14] = mat[14];
          dest[15] = mat[15];
      }
      dest[0] = a00 * c + a20 * -s;
      dest[1] = a01 * c + a21 * -s;
      dest[2] = a02 * c + a22 * -s;
      dest[3] = a03 * c + a23 * -s;
      dest[8] = a00 * s + a20 * c;
      dest[9] = a01 * s + a21 * c;
      dest[10] = a02 * s + a22 * c;
      dest[11] = a03 * s + a23 * c;
      return dest;
  };
  mat4.rotateZ = function (mat, angle, dest) {
      var s = Math.sin(angle),
          c = Math.cos(angle),
          a00 = mat[0],
          a01 = mat[1],
          a02 = mat[2],
          a03 = mat[3],
          a10 = mat[4],
          a11 = mat[5],
          a12 = mat[6],
          a13 = mat[7];
      if (!dest) {
          dest = mat;
      } else if (mat !== dest) {
          dest[8] = mat[8];
          dest[9] = mat[9];
          dest[10] = mat[10];
          dest[11] = mat[11];
          dest[12] = mat[12];
          dest[13] = mat[13];
          dest[14] = mat[14];
          dest[15] = mat[15];
      }
      dest[0] = a00 * c + a10 * s;
      dest[1] = a01 * c + a11 * s;
      dest[2] = a02 * c + a12 * s;
      dest[3] = a03 * c + a13 * s;
      dest[4] = a00 * -s + a10 * c;
      dest[5] = a01 * -s + a11 * c;
      dest[6] = a02 * -s + a12 * c;
      dest[7] = a03 * -s + a13 * c;
      return dest;
  };
  mat4.frustum = function (left, right, bottom, top, near, far, dest) {
      if (!dest) { dest = mat4.create(); }
      var rl = (right - left),
          tb = (top - bottom),
          fn = (far - near);
      dest[0] = (near * 2) / rl;
      dest[1] = 0;
      dest[2] = 0;
      dest[3] = 0;
      dest[4] = 0;
      dest[5] = (near * 2) / tb;
      dest[6] = 0;
      dest[7] = 0;
      dest[8] = (right + left) / rl;
      dest[9] = (top + bottom) / tb;
      dest[10] = -(far + near) / fn;
      dest[11] = -1;
      dest[12] = 0;
      dest[13] = 0;
      dest[14] = -(far * near * 2) / fn;
      dest[15] = 0;
      return dest;
  };
  mat4.perspective = function (fovy, aspect, near, far, dest) {
      var top = near * Math.tan(fovy * Math.PI / 360.0),
          right = top * aspect;
      return mat4.frustum(-right, right, -top, top, near, far, dest);
  };
  mat4.ortho = function (left, right, bottom, top, near, far, dest) {
      if (!dest) { dest = mat4.create(); }
      var rl = (right - left),
          tb = (top - bottom),
          fn = (far - near);
      dest[0] = 2 / rl;
      dest[1] = 0;
      dest[2] = 0;
      dest[3] = 0;
      dest[4] = 0;
      dest[5] = 2 / tb;
      dest[6] = 0;
      dest[7] = 0;
      dest[8] = 0;
      dest[9] = 0;
      dest[10] = -2 / fn;
      dest[11] = 0;
      dest[12] = -(left + right) / rl;
      dest[13] = -(top + bottom) / tb;
      dest[14] = -(far + near) / fn;
      dest[15] = 1;
      return dest;
  };
  mat4.lookAt = function (eye, center, up, dest) {
      if (!dest) { dest = mat4.create(); }
      var x0, x1, x2, y0, y1, y2, z0, z1, z2, len,
          eyex = eye[0],
          eyey = eye[1],
          eyez = eye[2],
          upx = up[0],
          upy = up[1],
          upz = up[2],
          centerx = center[0],
          centery = center[1],
          centerz = center[2];
      if (eyex === centerx && eyey === centery && eyez === centerz) {
          return mat4.identity(dest);
      }
      z0 = eyex - centerx;
      z1 = eyey - centery;
      z2 = eyez - centerz;
      len = 1 / Math.sqrt(z0 * z0 + z1 * z1 + z2 * z2);
      z0 *= len;
      z1 *= len;
      z2 *= len;
      x0 = upy * z2 - upz * z1;
      x1 = upz * z0 - upx * z2;
      x2 = upx * z1 - upy * z0;
      len = Math.sqrt(x0 * x0 + x1 * x1 + x2 * x2);
      if (!len) {
          x0 = 0;
          x1 = 0;
          x2 = 0;
      } else {
          len = 1 / len;
          x0 *= len;
          x1 *= len;
          x2 *= len;
      }
      y0 = z1 * x2 - z2 * x1;
      y1 = z2 * x0 - z0 * x2;
      y2 = z0 * x1 - z1 * x0;
      len = Math.sqrt(y0 * y0 + y1 * y1 + y2 * y2);
      if (!len) {
          y0 = 0;
          y1 = 0;
          y2 = 0;
      } else {
          len = 1 / len;
          y0 *= len;
          y1 *= len;
          y2 *= len;
      }
      dest[0] = x0;
      dest[1] = y0;
      dest[2] = z0;
      dest[3] = 0;
      dest[4] = x1;
      dest[5] = y1;
      dest[6] = z1;
      dest[7] = 0;
      dest[8] = x2;
      dest[9] = y2;
      dest[10] = z2;
      dest[11] = 0;
      dest[12] = -(x0 * eyex + x1 * eyey + x2 * eyez);
      dest[13] = -(y0 * eyex + y1 * eyey + y2 * eyez);
      dest[14] = -(z0 * eyex + z1 * eyey + z2 * eyez);
      dest[15] = 1;
      return dest;
  };
  mat4.fromRotationTranslation = function (quat, vec, dest) {
      if (!dest) { dest = mat4.create(); }
      var x = quat[0], y = quat[1], z = quat[2], w = quat[3],
          x2 = x + x,
          y2 = y + y,
          z2 = z + z,
          xx = x * x2,
          xy = x * y2,
          xz = x * z2,
          yy = y * y2,
          yz = y * z2,
          zz = z * z2,
          wx = w * x2,
          wy = w * y2,
          wz = w * z2;
      dest[0] = 1 - (yy + zz);
      dest[1] = xy + wz;
      dest[2] = xz - wy;
      dest[3] = 0;
      dest[4] = xy - wz;
      dest[5] = 1 - (xx + zz);
      dest[6] = yz + wx;
      dest[7] = 0;
      dest[8] = xz + wy;
      dest[9] = yz - wx;
      dest[10] = 1 - (xx + yy);
      dest[11] = 0;
      dest[12] = vec[0];
      dest[13] = vec[1];
      dest[14] = vec[2];
      dest[15] = 1;
      return dest;
  };
  mat4.str = function (mat) {
      return '[' + mat[0] + ', ' + mat[1] + ', ' + mat[2] + ', ' + mat[3] +
          ', ' + mat[4] + ', ' + mat[5] + ', ' + mat[6] + ', ' + mat[7] +
          ', ' + mat[8] + ', ' + mat[9] + ', ' + mat[10] + ', ' + mat[11] +
          ', ' + mat[12] + ', ' + mat[13] + ', ' + mat[14] + ', ' + mat[15] + ']';
  };
  quat4.create = function (quat) {
      var dest = new MatrixArray(4);
      if (quat) {
          dest[0] = quat[0];
          dest[1] = quat[1];
          dest[2] = quat[2];
          dest[3] = quat[3];
      }
      return dest;
  };
  quat4.set = function (quat, dest) {
      dest[0] = quat[0];
      dest[1] = quat[1];
      dest[2] = quat[2];
      dest[3] = quat[3];
      return dest;
  };
  quat4.calculateW = function (quat, dest) {
      var x = quat[0], y = quat[1], z = quat[2];
      if (!dest || quat === dest) {
          quat[3] = -Math.sqrt(Math.abs(1.0 - x * x - y * y - z * z));
          return quat;
      }
      dest[0] = x;
      dest[1] = y;
      dest[2] = z;
      dest[3] = -Math.sqrt(Math.abs(1.0 - x * x - y * y - z * z));
      return dest;
  };
  quat4.dot = function(quat, quat2){
      return quat[0]*quat2[0] + quat[1]*quat2[1] + quat[2]*quat2[2] + quat[3]*quat2[3];
  };
  quat4.inverse = function(quat, dest) {
      var q0 = quat[0], q1 = quat[1], q2 = quat[2], q3 = quat[3],
          dot = q0*q0 + q1*q1 + q2*q2 + q3*q3,
          invDot = dot ? 1.0/dot : 0;
      if(!dest || quat === dest) {
          quat[0] *= -invDot;
          quat[1] *= -invDot;
          quat[2] *= -invDot;
          quat[3] *= invDot;
          return quat;
      }
      dest[0] = -quat[0]*invDot;
      dest[1] = -quat[1]*invDot;
      dest[2] = -quat[2]*invDot;
      dest[3] = quat[3]*invDot;
      return dest;
  };
  quat4.conjugate = function (quat, dest) {
      if (!dest || quat === dest) {
          quat[0] *= -1;
          quat[1] *= -1;
          quat[2] *= -1;
          return quat;
      }
      dest[0] = -quat[0];
      dest[1] = -quat[1];
      dest[2] = -quat[2];
      dest[3] = quat[3];
      return dest;
  };
  quat4.length = function (quat) {
      var x = quat[0], y = quat[1], z = quat[2], w = quat[3];
      return Math.sqrt(x * x + y * y + z * z + w * w);
  };
  quat4.normalize = function (quat, dest) {
      if (!dest) { dest = quat; }
      var x = quat[0], y = quat[1], z = quat[2], w = quat[3],
          len = Math.sqrt(x * x + y * y + z * z + w * w);
      if (len === 0) {
          dest[0] = 0;
          dest[1] = 0;
          dest[2] = 0;
          dest[3] = 0;
          return dest;
      }
      len = 1 / len;
      dest[0] = x * len;
      dest[1] = y * len;
      dest[2] = z * len;
      dest[3] = w * len;
      return dest;
  };
  quat4.add = function (quat, quat2, dest) {
      if(!dest || quat === dest) {
          quat[0] += quat2[0];
          quat[1] += quat2[1];
          quat[2] += quat2[2];
          quat[3] += quat2[3];
          return quat;
      }
      dest[0] = quat[0]+quat2[0];
      dest[1] = quat[1]+quat2[1];
      dest[2] = quat[2]+quat2[2];
      dest[3] = quat[3]+quat2[3];
      return dest;
  };
  quat4.multiply = function (quat, quat2, dest) {
      if (!dest) { dest = quat; }
      var qax = quat[0], qay = quat[1], qaz = quat[2], qaw = quat[3],
          qbx = quat2[0], qby = quat2[1], qbz = quat2[2], qbw = quat2[3];
      dest[0] = qax * qbw + qaw * qbx + qay * qbz - qaz * qby;
      dest[1] = qay * qbw + qaw * qby + qaz * qbx - qax * qbz;
      dest[2] = qaz * qbw + qaw * qbz + qax * qby - qay * qbx;
      dest[3] = qaw * qbw - qax * qbx - qay * qby - qaz * qbz;
      return dest;
  };
  quat4.multiplyVec3 = function (quat, vec, dest) {
      if (!dest) { dest = vec; }
      var x = vec[0], y = vec[1], z = vec[2],
          qx = quat[0], qy = quat[1], qz = quat[2], qw = quat[3],
          ix = qw * x + qy * z - qz * y,
          iy = qw * y + qz * x - qx * z,
          iz = qw * z + qx * y - qy * x,
          iw = -qx * x - qy * y - qz * z;
      dest[0] = ix * qw + iw * -qx + iy * -qz - iz * -qy;
      dest[1] = iy * qw + iw * -qy + iz * -qx - ix * -qz;
      dest[2] = iz * qw + iw * -qz + ix * -qy - iy * -qx;
      return dest;
  };
  quat4.scale = function (quat, val, dest) {
      if(!dest || quat === dest) {
          quat[0] *= val;
          quat[1] *= val;
          quat[2] *= val;
          quat[3] *= val;
          return quat;
      }
      dest[0] = quat[0]*val;
      dest[1] = quat[1]*val;
      dest[2] = quat[2]*val;
      dest[3] = quat[3]*val;
      return dest;
  };
  quat4.toMat3 = function (quat, dest) {
      if (!dest) { dest = mat3.create(); }
      var x = quat[0], y = quat[1], z = quat[2], w = quat[3],
          x2 = x + x,
          y2 = y + y,
          z2 = z + z,
          xx = x * x2,
          xy = x * y2,
          xz = x * z2,
          yy = y * y2,
          yz = y * z2,
          zz = z * z2,
          wx = w * x2,
          wy = w * y2,
          wz = w * z2;
      dest[0] = 1 - (yy + zz);
      dest[1] = xy + wz;
      dest[2] = xz - wy;
      dest[3] = xy - wz;
      dest[4] = 1 - (xx + zz);
      dest[5] = yz + wx;
      dest[6] = xz + wy;
      dest[7] = yz - wx;
      dest[8] = 1 - (xx + yy);
      return dest;
  };
  quat4.toMat4 = function (quat, dest) {
      if (!dest) { dest = mat4.create(); }
      var x = quat[0], y = quat[1], z = quat[2], w = quat[3],
          x2 = x + x,
          y2 = y + y,
          z2 = z + z,
          xx = x * x2,
          xy = x * y2,
          xz = x * z2,
          yy = y * y2,
          yz = y * z2,
          zz = z * z2,
          wx = w * x2,
          wy = w * y2,
          wz = w * z2;
      dest[0] = 1 - (yy + zz);
      dest[1] = xy + wz;
      dest[2] = xz - wy;
      dest[3] = 0;
      dest[4] = xy - wz;
      dest[5] = 1 - (xx + zz);
      dest[6] = yz + wx;
      dest[7] = 0;
      dest[8] = xz + wy;
      dest[9] = yz - wx;
      dest[10] = 1 - (xx + yy);
      dest[11] = 0;
      dest[12] = 0;
      dest[13] = 0;
      dest[14] = 0;
      dest[15] = 1;
      return dest;
  };
  quat4.slerp = function (quat, quat2, slerp, dest) {
      if (!dest) { dest = quat; }
      var cosHalfTheta = quat[0] * quat2[0] + quat[1] * quat2[1] + quat[2] * quat2[2] + quat[3] * quat2[3],
          halfTheta,
          sinHalfTheta,
          ratioA,
          ratioB;
      if (Math.abs(cosHalfTheta) >= 1.0) {
          if (dest !== quat) {
              dest[0] = quat[0];
              dest[1] = quat[1];
              dest[2] = quat[2];
              dest[3] = quat[3];
          }
          return dest;
      }
      halfTheta = Math.acos(cosHalfTheta);
      sinHalfTheta = Math.sqrt(1.0 - cosHalfTheta * cosHalfTheta);
      if (Math.abs(sinHalfTheta) < 0.001) {
          dest[0] = (quat[0] * 0.5 + quat2[0] * 0.5);
          dest[1] = (quat[1] * 0.5 + quat2[1] * 0.5);
          dest[2] = (quat[2] * 0.5 + quat2[2] * 0.5);
          dest[3] = (quat[3] * 0.5 + quat2[3] * 0.5);
          return dest;
      }
      ratioA = Math.sin((1 - slerp) * halfTheta) / sinHalfTheta;
      ratioB = Math.sin(slerp * halfTheta) / sinHalfTheta;
      dest[0] = (quat[0] * ratioA + quat2[0] * ratioB);
      dest[1] = (quat[1] * ratioA + quat2[1] * ratioB);
      dest[2] = (quat[2] * ratioA + quat2[2] * ratioB);
      dest[3] = (quat[3] * ratioA + quat2[3] * ratioB);
      return dest;
  };
  quat4.str = function (quat) {
      return '[' + quat[0] + ', ' + quat[1] + ', ' + quat[2] + ', ' + quat[3] + ']';
  };
  return {
    vec3: vec3,
    mat3: mat3,
    mat4: mat4,
    quat4: quat4
  };
  })();
  ;
  var GLImmediateSetup = {
  };
  var _emscripten_glIsEnabled = (x0) => GLctx.isEnabled(x0);
  var _glIsEnabled = _emscripten_glIsEnabled;
  var writeI53ToI64 = (ptr, num) => {
      HEAPU32[((ptr)>>2)] = num;
      var lower = HEAPU32[((ptr)>>2)];
      HEAPU32[(((ptr)+(4))>>2)] = (num - lower)/4294967296;
    };
  var webglGetExtensions = () => {
      var exts = getEmscriptenSupportedExtensions(GLctx);
      exts = exts.concat(exts.map((e) => "GL_" + e));
      return exts;
    };
  var emscriptenWebGLGet = (name_, p, type) => {
      if (!p) {
        GL.recordError(0x501  );
        return;
      }
      var ret = undefined;
      switch (name_) {
        case 0x8DFA:
          ret = 1;
          break;
        case 0x8DF8:
          if (type != 0 && type != 1) {
            GL.recordError(0x500);
          }
          return;
        case 0x87FE:
        case 0x8DF9:
          ret = 0;
          break;
        case 0x86A2:
          var formats = GLctx.getParameter(0x86A3  );
          ret = formats ? formats.length : 0;
          break;
        case 0x821D:
          if (GL.currentContext.version < 2) {
            GL.recordError(0x502  );
            return;
          }
          ret = webglGetExtensions().length;
          break;
        case 0x821B:
        case 0x821C:
          if (GL.currentContext.version < 2) {
            GL.recordError(0x500);
            return;
          }
          ret = name_ == 0x821B ? 3 : 0;
          break;
      }
      if (ret === undefined) {
        var result = GLctx.getParameter(name_);
        switch (typeof result) {
          case "number":
            ret = result;
            break;
          case "boolean":
            ret = result ? 1 : 0;
            break;
          case "string":
            GL.recordError(0x500);
            return;
          case "object":
            if (result === null) {
              switch (name_) {
                case 0x8894:
                case 0x8B8D:
                case 0x8895:
                case 0x8CA6:
                case 0x8CA7:
                case 0x8069:
                case 0x85B5:
                case 0x8F36:
                case 0x8F37:
                case 0x88ED:
                case 0x88EF:
                case 0x8CAA:
                case 0x8919:
                case 0x8C1D:
                case 0x806A:
                case 0x8E25:
                case 0x8C8F:
                case 0x8A28:
                case 0x8514: {
                  ret = 0;
                  break;
                }
                default: {
                  GL.recordError(0x500);
                  return;
                }
              }
            } else if (result instanceof Float32Array ||
                       result instanceof Uint32Array ||
                       result instanceof Int32Array ||
                       result instanceof Array) {
              for (var i = 0; i < result.length; ++i) {
                switch (type) {
                  case 0: HEAP32[(((p)+(i*4))>>2)] = result[i]; break;
                  case 2: HEAPF32[(((p)+(i*4))>>2)] = result[i]; break;
                  case 4: HEAP8[(p)+(i)] = result[i] ? 1 : 0; break;
                }
              }
              return;
            } else {
              try {
                ret = result.name | 0;
              } catch(e) {
                GL.recordError(0x500);
                err(`GL_INVALID_ENUM in glGet${type}v: Unknown object returned from WebGL getParameter(${name_})! (error: ${e})`);
                return;
              }
            }
            break;
          default:
            GL.recordError(0x500);
            err(`GL_INVALID_ENUM in glGet${type}v: Native code calling glGet${type}v(${name_}) and it returns ${result} of type ${typeof(result)}!`);
            return;
        }
      }
      switch (type) {
        case 1: writeI53ToI64(p, ret); break;
        case 0: HEAP32[((p)>>2)] = ret; break;
        case 2:   HEAPF32[((p)>>2)] = ret; break;
        case 4: HEAP8[p] = ret ? 1 : 0; break;
      }
    };
  var _emscripten_glGetBooleanv = (name_, p) => emscriptenWebGLGet(name_, p, 4);
  var _glGetBooleanv = _emscripten_glGetBooleanv;
  var _emscripten_glGetIntegerv = (name_, p) => emscriptenWebGLGet(name_, p, 0);
  var _glGetIntegerv = _emscripten_glGetIntegerv;
  var stringToNewUTF8 = (str) => {
      var size = lengthBytesUTF8(str) + 1;
      var ret = _malloc(size);
      if (ret) stringToUTF8(str, ret, size);
      return ret;
    };
  var _emscripten_glGetString = (name_) => {
      var ret = GL.stringCache[name_];
      if (!ret) {
        switch (name_) {
          case 0x1F03  :
            ret = stringToNewUTF8(webglGetExtensions().join(' '));
            break;
          case 0x1F00  :
          case 0x1F01  :
          case 0x9245  :
          case 0x9246  :
            var s = GLctx.getParameter(name_);
            if (!s) {
              GL.recordError(0x500 );
            }
            ret = s ? stringToNewUTF8(s) : 0;
            break;
          case 0x1F02  :
            var webGLVersion = GLctx.getParameter(0x1F02  );
            var glVersion = `OpenGL ES 2.0 (${webGLVersion})`;
            if (true) glVersion = `OpenGL ES 3.0 (${webGLVersion})`;
            ret = stringToNewUTF8(glVersion);
            break;
          case 0x8B8C  :
            var glslVersion = GLctx.getParameter(0x8B8C  );
            var ver_re = /^WebGL GLSL ES ([0-9]\.[0-9][0-9]?)(?:$| .*)/;
            var ver_num = glslVersion.match(ver_re);
            if (ver_num !== null) {
              if (ver_num[1].length == 3) ver_num[1] = ver_num[1] + '0';
              glslVersion = `OpenGL ES GLSL ES ${ver_num[1]} (${glslVersion})`;
            }
            ret = stringToNewUTF8(glslVersion);
            break;
          default:
            GL.recordError(0x500 );
        }
        GL.stringCache[name_] = ret;
      }
      return ret;
    };
  var _glGetString = _emscripten_glGetString;
  var _emscripten_glShaderSource = (shader, count, string, length) => {
      var source = GL.getSource(shader, count, string, length);
      GLctx.shaderSource(GL.shaders[shader], source);
    };
  var _glShaderSource = _emscripten_glShaderSource;
  var _emscripten_glUseProgram = (program) => {
      program = GL.programs[program];
      GLctx.useProgram(program);
      GLctx.currentProgram = program;
    };
  var _glUseProgram = _emscripten_glUseProgram;
  var _emscripten_glLinkProgram = (program) => {
      program = GL.programs[program];
      GLctx.linkProgram(program);
      program.uniformLocsById = 0;
      program.uniformSizeAndIdsByName = {};
    };
  var _glLinkProgram = _emscripten_glLinkProgram;
  var _emscripten_glGetFloatv = (name_, p) => emscriptenWebGLGet(name_, p, 2);
  var _glGetFloatv = _emscripten_glGetFloatv;
  var _emscripten_glHint = (x0, x1) => GLctx.hint(x0, x1);
  var _glHint = _emscripten_glHint;
  var ptrToString = (ptr) => {
      ptr >>>= 0;
      return '0x' + ptr.toString(16).padStart(8, '0');
    };
  var GLEmulation = {
  fogStart:0,
  fogEnd:1,
  fogDensity:1,
  fogColor:null,
  fogMode:2048,
  fogEnabled:false,
  MAX_CLIP_PLANES:6,
  clipPlaneEnabled:[false,false,false,false,false,false],
  clipPlaneEquation:[],
  lightingEnabled:false,
  lightModelAmbient:null,
  lightModelLocalViewer:false,
  lightModelTwoSide:false,
  materialAmbient:null,
  materialDiffuse:null,
  materialSpecular:null,
  materialShininess:null,
  materialEmission:null,
  MAX_LIGHTS:8,
  lightEnabled:[false,false,false,false,false,false,false,false],
  lightAmbient:[],
  lightDiffuse:[],
  lightSpecular:[],
  lightPosition:[],
  alphaTestEnabled:false,
  alphaTestFunc:519,
  alphaTestRef:0,
  pointSize:1,
  vaos:[],
  currentVao:null,
  enabledVertexAttribArrays:{
  },
  hasRunInit:false,
  findToken(source, token) {
        function isIdentChar(ch) {
          if (ch >= 48 && ch <= 57)
            return true;
          if (ch >= 65 && ch <= 90)
            return true;
          if (ch >= 97 && ch <= 122)
            return true;
          return false;
        }
        var i = -1;
        do {
          i = source.indexOf(token, i + 1);
          if (i < 0) {
            break;
          }
          if (i > 0 && isIdentChar(source[i - 1])) {
            continue;
          }
          i += token.length;
          if (i < source.length - 1 && isIdentChar(source[i + 1])) {
            continue;
          }
          return true;
        } while (true);
        return false;
      },
  init() {
        if (GLEmulation.hasRunInit) {
          return;
        }
        GLEmulation.hasRunInit = true;
        GLEmulation.fogColor = new Float32Array(4);
        for (var clipPlaneId = 0; clipPlaneId < GLEmulation.MAX_CLIP_PLANES; clipPlaneId++) {
          GLEmulation.clipPlaneEquation[clipPlaneId] = new Float32Array(4);
        }
        GLEmulation.lightModelAmbient = new Float32Array([0.2, 0.2, 0.2, 1.0]);
        GLEmulation.materialAmbient = new Float32Array([0.2, 0.2, 0.2, 1.0]);
        GLEmulation.materialDiffuse = new Float32Array([0.8, 0.8, 0.8, 1.0]);
        GLEmulation.materialSpecular = new Float32Array([0.0, 0.0, 0.0, 1.0]);
        GLEmulation.materialShininess = new Float32Array([0.0]);
        GLEmulation.materialEmission = new Float32Array([0.0, 0.0, 0.0, 1.0]);
        for (var lightId = 0; lightId < GLEmulation.MAX_LIGHTS; lightId++) {
          GLEmulation.lightAmbient[lightId] = new Float32Array([0.0, 0.0, 0.0, 1.0]);
          GLEmulation.lightDiffuse[lightId] = lightId ? new Float32Array([0.0, 0.0, 0.0, 1.0]) : new Float32Array([1.0, 1.0, 1.0, 1.0]);
          GLEmulation.lightSpecular[lightId] = lightId ? new Float32Array([0.0, 0.0, 0.0, 1.0]) : new Float32Array([1.0, 1.0, 1.0, 1.0]);
          GLEmulation.lightPosition[lightId] = new Float32Array([0.0, 0.0, 1.0, 0.0]);
        }
        err('WARNING: using emscripten GL emulation. This is a collection of limited workarounds, do not expect it to work.');
        err('WARNING: using emscripten GL emulation unsafe opts. If weirdness happens, try -sGL_UNSAFE_OPTS=0');
        var validCapabilities = {
          0xB44: 1,
          0xBE2: 1,
          0xBD0: 1,
          0xB90: 1,
          0xB71: 1,
          0xC11: 1,
          0x8037: 1,
          0x809E: 1,
          0x80A0: 1
        };
        var orig_glEnable = _glEnable;
        _glEnable = _emscripten_glEnable = (cap) => {
          GLImmediate.lastRenderer?.cleanup();
          if (cap == 0xB60  ) {
            if (GLEmulation.fogEnabled != true) {
              GLImmediate.currentRenderer = null;
              GLEmulation.fogEnabled = true;
            }
            return;
          } else if ((cap >= 0x3000) && (cap < 0x3006)   ) {
            var clipPlaneId = cap - 0x3000;
            if (GLEmulation.clipPlaneEnabled[clipPlaneId] != true) {
              GLImmediate.currentRenderer = null;
              GLEmulation.clipPlaneEnabled[clipPlaneId] = true;
            }
            return;
          } else if ((cap >= 0x4000) && (cap < 0x4008)   ) {
            var lightId = cap - 0x4000;
            if (GLEmulation.lightEnabled[lightId] != true) {
              GLImmediate.currentRenderer = null;
              GLEmulation.lightEnabled[lightId] = true;
            }
            return;
          } else if (cap == 0xB50  ) {
            if (GLEmulation.lightingEnabled != true) {
              GLImmediate.currentRenderer = null;
              GLEmulation.lightingEnabled = true;
            }
            return;
          } else if (cap == 0xBC0  ) {
            if (GLEmulation.alphaTestEnabled != true) {
              GLImmediate.currentRenderer = null;
              GLEmulation.alphaTestEnabled = true;
            }
            return;
          } else if (cap == 0xDE1  ) {
            return;
          } else if (!(cap in validCapabilities)) {
            return;
          }
          orig_glEnable(cap);
        };
        var orig_glDisable = _glDisable;
        _glDisable = _emscripten_glDisable = (cap) => {
          GLImmediate.lastRenderer?.cleanup();
          if (cap == 0xB60  ) {
            if (GLEmulation.fogEnabled != false) {
              GLImmediate.currentRenderer = null;
              GLEmulation.fogEnabled = false;
            }
            return;
          } else if ((cap >= 0x3000) && (cap < 0x3006)   ) {
            var clipPlaneId = cap - 0x3000;
            if (GLEmulation.clipPlaneEnabled[clipPlaneId] != false) {
              GLImmediate.currentRenderer = null;
              GLEmulation.clipPlaneEnabled[clipPlaneId] = false;
            }
            return;
          } else if ((cap >= 0x4000) && (cap < 0x4008)   ) {
            var lightId = cap - 0x4000;
            if (GLEmulation.lightEnabled[lightId] != false) {
              GLImmediate.currentRenderer = null;
              GLEmulation.lightEnabled[lightId] = false;
            }
            return;
          } else if (cap == 0xB50  ) {
            if (GLEmulation.lightingEnabled != false) {
              GLImmediate.currentRenderer = null;
              GLEmulation.lightingEnabled = false;
            }
            return;
          } else if (cap == 0xBC0  ) {
            if (GLEmulation.alphaTestEnabled != false) {
              GLImmediate.currentRenderer = null;
              GLEmulation.alphaTestEnabled = false;
            }
            return;
          } else if (cap == 0xDE1  ) {
            return;
          } else if (!(cap in validCapabilities)) {
            return;
          }
          orig_glDisable(cap);
        };
        var orig_glIsEnabled = _glIsEnabled;
        _glIsEnabled = _emscripten_glIsEnabled = (cap) => {
          if (cap == 0xB60  ) {
            return GLEmulation.fogEnabled ? 1 : 0;
          } else if ((cap >= 0x3000) && (cap < 0x3006)   ) {
            var clipPlaneId = cap - 0x3000;
            return GLEmulation.clipPlaneEnabled[clipPlaneId] ? 1 : 0;
          } else if ((cap >= 0x4000) && (cap < 0x4008)   ) {
            var lightId = cap - 0x4000;
            return GLEmulation.lightEnabled[lightId] ? 1 : 0;
          } else if (cap == 0xB50  ) {
            return GLEmulation.lightingEnabled ? 1 : 0;
          } else if (cap == 0xBC0  ) {
            return GLEmulation.alphaTestEnabled ? 1 : 0;
          } else if (!(cap in validCapabilities)) {
            return 0;
          }
          return GLctx.isEnabled(cap);
        };
        var orig_glGetBooleanv = _glGetBooleanv;
        _glGetBooleanv = _emscripten_glGetBooleanv = (pname, p) => {
          var attrib = GLEmulation.getAttributeFromCapability(pname);
          if (attrib !== null) {
            var result = GLImmediate.enabledClientAttributes[attrib];
            HEAP8[p] = result === true ? 1 : 0;
            return;
          }
          orig_glGetBooleanv(pname, p);
        };
        var orig_glGetIntegerv = _glGetIntegerv;
        _glGetIntegerv = _emscripten_glGetIntegerv = (pname, params) => {
          switch (pname) {
            case 0x84E2: pname = GLctx.MAX_TEXTURE_IMAGE_UNITS  ; break;
            case 0x8B4A: {
              var result = GLctx.getParameter(GLctx.MAX_VERTEX_UNIFORM_VECTORS);
              HEAP32[((params)>>2)] = result*4;
              return;
            }
            case 0x8B49: {
              var result = GLctx.getParameter(GLctx.MAX_FRAGMENT_UNIFORM_VECTORS);
              HEAP32[((params)>>2)] = result*4;
              return;
            }
            case 0x8B4B: {
              var result = GLctx.getParameter(GLctx.MAX_VARYING_VECTORS);
              HEAP32[((params)>>2)] = result*4;
              return;
            }
            case 0x8871: pname = GLctx.MAX_COMBINED_TEXTURE_IMAGE_UNITS  ; break;
            case 0x807A: {
              var attribute = GLImmediate.clientAttributes[GLImmediate.VERTEX];
              HEAP32[((params)>>2)] = attribute ? attribute.size : 0;
              return;
            }
            case 0x807B: {
              var attribute = GLImmediate.clientAttributes[GLImmediate.VERTEX];
              HEAP32[((params)>>2)] = attribute ? attribute.type : 0;
              return;
            }
            case 0x807C: {
              var attribute = GLImmediate.clientAttributes[GLImmediate.VERTEX];
              HEAP32[((params)>>2)] = attribute ? attribute.stride : 0;
              return;
            }
            case 0x8081: {
              var attribute = GLImmediate.clientAttributes[GLImmediate.COLOR];
              HEAP32[((params)>>2)] = attribute ? attribute.size : 0;
              return;
            }
            case 0x8082: {
              var attribute = GLImmediate.clientAttributes[GLImmediate.COLOR];
              HEAP32[((params)>>2)] = attribute ? attribute.type : 0;
              return;
            }
            case 0x8083: {
              var attribute = GLImmediate.clientAttributes[GLImmediate.COLOR];
              HEAP32[((params)>>2)] = attribute ? attribute.stride : 0;
              return;
            }
            case 0x8088: {
              var attribute = GLImmediate.clientAttributes[GLImmediate.TEXTURE0 + GLImmediate.clientActiveTexture];
              HEAP32[((params)>>2)] = attribute ? attribute.size : 0;
              return;
            }
            case 0x8089: {
              var attribute = GLImmediate.clientAttributes[GLImmediate.TEXTURE0 + GLImmediate.clientActiveTexture];
              HEAP32[((params)>>2)] = attribute ? attribute.type : 0;
              return;
            }
            case 0x808A: {
              var attribute = GLImmediate.clientAttributes[GLImmediate.TEXTURE0 + GLImmediate.clientActiveTexture];
              HEAP32[((params)>>2)] = attribute ? attribute.stride : 0;
              return;
            }
            case 0x0D32: {
              HEAP32[((params)>>2)] = GLEmulation.MAX_CLIP_PLANES;
              return;
            }
            case 0x0BA0: {
              HEAP32[((params)>>2)] = GLImmediate.currentMatrix + 0x1700;
              return;
            }
            case 0x0BC1: {
              HEAP32[((params)>>2)] = GLEmulation.alphaTestFunc;
              return;
            }
          }
          orig_glGetIntegerv(pname, params);
        };
        var orig_glGetString = _glGetString;
        _glGetString = _emscripten_glGetString = (name_) => {
          if (GL.stringCache[name_]) return GL.stringCache[name_];
          switch (name_) {
            case 0x1F03  :
              var ret = stringToNewUTF8(getEmscriptenSupportedExtensions(GLctx).join(' ') +
                     ' GL_EXT_texture_env_combine GL_ARB_texture_env_crossbar GL_ATI_texture_env_combine3 GL_NV_texture_env_combine4 GL_EXT_texture_env_dot3 GL_ARB_multitexture GL_ARB_vertex_buffer_object GL_EXT_framebuffer_object GL_ARB_vertex_program GL_ARB_fragment_program GL_ARB_shading_language_100 GL_ARB_shader_objects GL_ARB_vertex_shader GL_ARB_fragment_shader GL_ARB_texture_cube_map GL_EXT_draw_range_elements' +
                     (GL.currentContext.compressionExt ? ' GL_ARB_texture_compression GL_EXT_texture_compression_s3tc' : '') +
                     (GL.currentContext.anisotropicExt ? ' GL_EXT_texture_filter_anisotropic' : '')
              );
              return GL.stringCache[name_] = ret;
          }
          return orig_glGetString(name_);
        };
        GL.shaderInfos = {};
        var orig_glCreateShader = _glCreateShader;
        _glCreateShader = _emscripten_glCreateShader = (shaderType) => {
          var id = orig_glCreateShader(shaderType);
          GL.shaderInfos[id] = {
            type: shaderType,
            ftransform: false
          };
          return id;
        };
        function ensurePrecision(source) {
          if (!/precision +(low|medium|high)p +float *;/.test(source)) {
            source = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' + source;
          }
          return source;
        }
        var orig_glShaderSource = _glShaderSource;
        _glShaderSource = _emscripten_glShaderSource = (shader, count, string, length) => {
          var source = GL.getSource(shader, count, string, length);
          if (GL.shaderInfos[shader].type == GLctx.VERTEX_SHADER) {
            var has_pm = source.search(/u_projection/) >= 0;
            var has_mm = source.search(/u_modelView/) >= 0;
            var has_pv = source.search(/a_position/) >= 0;
            var need_pm = 0, need_mm = 0, need_pv = 0;
            var old = source;
            source = source.replace(/ftransform\(\)/g, '(u_projection * u_modelView * a_position)');
            if (old != source) need_pm = need_mm = need_pv = 1;
            old = source;
            source = source.replace(/gl_ProjectionMatrix/g, 'u_projection');
            if (old != source) need_pm = 1;
            old = source;
            source = source.replace(/gl_ModelViewMatrixTranspose\[2\]/g, 'vec4(u_modelView[0][2], u_modelView[1][2], u_modelView[2][2], u_modelView[3][2])');
            if (old != source) need_mm = 1;
            old = source;
            source = source.replace(/gl_ModelViewMatrix/g, 'u_modelView');
            if (old != source) need_mm = 1;
            old = source;
            source = source.replace(/gl_Vertex/g, 'a_position');
            if (old != source) need_pv = 1;
            old = source;
            source = source.replace(/gl_ModelViewProjectionMatrix/g, '(u_projection * u_modelView)');
            if (old != source) need_pm = need_mm = 1;
            if (need_pv && !has_pv) source = 'attribute vec4 a_position; \n' + source;
            if (need_mm && !has_mm) source = 'uniform mat4 u_modelView; \n' + source;
            if (need_pm && !has_pm) source = 'uniform mat4 u_projection; \n' + source;
            GL.shaderInfos[shader].ftransform = need_pm || need_mm || need_pv;
            for (var i = 0; i < GLImmediate.MAX_TEXTURES; i++) {
              old = source;
              var need_vtc = source.search(`v_texCoord${i}`) == -1;
              source = source.replace(new RegExp(`gl_TexCoord\\[${i}\\]`, 'g'), `v_texCoord${i}`)
                             .replace(new RegExp(`gl_MultiTexCoord${i}`, 'g'), `a_texCoord${i}`);
              if (source != old) {
                source = `attribute vec4 a_texCoord${i}; \n${source}`;
                if (need_vtc) {
                  source = `varying vec4 v_texCoord${i};   \n${source}`;
                }
              }
              old = source;
              source = source.replace(new RegExp(`gl_TextureMatrix\\[${i}\\]`, 'g'), `u_textureMatrix${i}`);
              if (source != old) {
                source = `uniform mat4 u_textureMatrix${i}; \n${source}`;
              }
            }
            if (source.includes('gl_FrontColor')) {
              source = 'varying vec4 v_color; \n' +
                       source.replace(/gl_FrontColor/g, 'v_color');
            }
            if (source.includes('gl_Color')) {
              source = 'attribute vec4 a_color; \n' +
                       source.replace(/gl_Color/g, 'a_color');
            }
            if (source.includes('gl_Normal')) {
              source = 'attribute vec3 a_normal; \n' +
                       source.replace(/gl_Normal/g, 'a_normal');
            }
            if (source.includes('gl_FogFragCoord')) {
              source = 'varying float v_fogFragCoord;   \n' +
                       source.replace(/gl_FogFragCoord/g, 'v_fogFragCoord');
            }
          } else {
            for (i = 0; i < GLImmediate.MAX_TEXTURES; i++) {
              old = source;
              source = source.replace(new RegExp(`gl_TexCoord\\[${i}\\]`, 'g'), `v_texCoord${i}`);
              if (source != old) {
                source = 'varying vec4 v_texCoord' + i + ';   \n' + source;
              }
            }
            if (source.includes('gl_Color')) {
              source = 'varying vec4 v_color; \n' + source.replace(/gl_Color/g, 'v_color');
            }
            if (source.includes('gl_Fog.color')) {
              source = 'uniform vec4 u_fogColor;   \n' +
                       source.replace(/gl_Fog.color/g, 'u_fogColor');
            }
            if (source.includes('gl_Fog.end')) {
              source = 'uniform float u_fogEnd;   \n' +
                       source.replace(/gl_Fog.end/g, 'u_fogEnd');
            }
            if (source.includes('gl_Fog.scale')) {
              source = 'uniform float u_fogScale;   \n' +
                       source.replace(/gl_Fog.scale/g, 'u_fogScale');
            }
            if (source.includes('gl_Fog.density')) {
              source = 'uniform float u_fogDensity;   \n' +
                       source.replace(/gl_Fog.density/g, 'u_fogDensity');
            }
            if (source.includes('gl_FogFragCoord')) {
              source = 'varying float v_fogFragCoord;   \n' +
                       source.replace(/gl_FogFragCoord/g, 'v_fogFragCoord');
            }
            source = ensurePrecision(source);
          }
          GLctx.shaderSource(GL.shaders[shader], source);
        };
        var orig_glCompileShader = _glCompileShader;
        _glCompileShader = _emscripten_glCompileShader = (shader) => {
          GLctx.compileShader(GL.shaders[shader]);
        };
        GL.programShaders = {};
        var orig_glAttachShader = _glAttachShader;
        _glAttachShader = _emscripten_glAttachShader = (program, shader) => {
          GL.programShaders[program] ||= [];
          GL.programShaders[program].push(shader);
          orig_glAttachShader(program, shader);
        };
        var orig_glDetachShader = _glDetachShader;
        _glDetachShader = _emscripten_glDetachShader = (program, shader) => {
          var programShader = GL.programShaders[program];
          if (!programShader) {
            err(`WARNING: _glDetachShader received invalid program: ${program}`);
            return;
          }
          var index = programShader.indexOf(shader);
          programShader.splice(index, 1);
          orig_glDetachShader(program, shader);
        };
        var orig_glUseProgram = _glUseProgram;
        _glUseProgram = _emscripten_glUseProgram = (program) => {
          if (GL.currProgram != program) {
            GLImmediate.currentRenderer = null;
            GL.currProgram = program;
            GLImmediate.fixedFunctionProgram = 0;
            orig_glUseProgram(program);
          }
        }
        var orig_glDeleteProgram = _glDeleteProgram;
        _glDeleteProgram = _emscripten_glDeleteProgram = (program) => {
          orig_glDeleteProgram(program);
          if (program == GL.currProgram) {
            GLImmediate.currentRenderer = null;
            GL.currProgram = 0;
          }
        };
        var zeroUsedPrograms = {};
        var orig_glBindAttribLocation = _glBindAttribLocation;
        _glBindAttribLocation = _emscripten_glBindAttribLocation = (program, index, name) => {
          if (index == 0) zeroUsedPrograms[program] = true;
          orig_glBindAttribLocation(program, index, name);
        };
        var orig_glLinkProgram = _glLinkProgram;
        _glLinkProgram = _emscripten_glLinkProgram = (program) => {
          if (!(program in zeroUsedPrograms)) {
            GLctx.bindAttribLocation(GL.programs[program], 0, 'a_position');
          }
          orig_glLinkProgram(program);
        };
        var orig_glBindBuffer = _glBindBuffer;
        _glBindBuffer = _emscripten_glBindBuffer = (target, buffer) => {
          orig_glBindBuffer(target, buffer);
          if (target == GLctx.ARRAY_BUFFER) {
            if (GLEmulation.currentVao) {
              GLEmulation.currentVao.arrayBuffer = buffer;
            }
          } else if (target == GLctx.ELEMENT_ARRAY_BUFFER) {
            if (GLEmulation.currentVao) GLEmulation.currentVao.elementArrayBuffer = buffer;
          }
        };
        var orig_glGetFloatv = _glGetFloatv;
        _glGetFloatv = _emscripten_glGetFloatv = (pname, params) => {
          if (pname == 0xBA6) {
            HEAPF32.set(GLImmediate.matrix[0 ], ((params)>>2));
          } else if (pname == 0xBA7) {
            HEAPF32.set(GLImmediate.matrix[1 ], ((params)>>2));
          } else if (pname == 0xBA8) {
            HEAPF32.set(GLImmediate.matrix[2  + GLImmediate.clientActiveTexture], ((params)>>2));
          } else if (pname == 0xB66) {
            HEAPF32.set(GLEmulation.fogColor, ((params)>>2));
          } else if (pname == 0xB63) {
            HEAPF32[((params)>>2)] = GLEmulation.fogStart;
          } else if (pname == 0xB64) {
            HEAPF32[((params)>>2)] = GLEmulation.fogEnd;
          } else if (pname == 0xB62) {
            HEAPF32[((params)>>2)] = GLEmulation.fogDensity;
          } else if (pname == 0xB65) {
            HEAPF32[((params)>>2)] = GLEmulation.fogMode;
          } else if (pname == 0xB53) {
            HEAPF32[((params)>>2)] = GLEmulation.lightModelAmbient[0];
            HEAPF32[(((params)+(4))>>2)] = GLEmulation.lightModelAmbient[1];
            HEAPF32[(((params)+(8))>>2)] = GLEmulation.lightModelAmbient[2];
            HEAPF32[(((params)+(12))>>2)] = GLEmulation.lightModelAmbient[3];
          } else if (pname == 0xBC2) {
            HEAPF32[((params)>>2)] = GLEmulation.alphaTestRef;
          } else {
            orig_glGetFloatv(pname, params);
          }
        };
        var orig_glHint = _glHint;
        _glHint = _emscripten_glHint = (target, mode) => {
          if (target == 0x84EF) {
            return;
          }
          orig_glHint(target, mode);
        };
        var orig_glEnableVertexAttribArray = _glEnableVertexAttribArray;
        _glEnableVertexAttribArray = _emscripten_glEnableVertexAttribArray = (index) => {
          orig_glEnableVertexAttribArray(index);
          GLEmulation.enabledVertexAttribArrays[index] = 1;
          if (GLEmulation.currentVao) GLEmulation.currentVao.enabledVertexAttribArrays[index] = 1;
        };
        var orig_glDisableVertexAttribArray = _glDisableVertexAttribArray;
        _glDisableVertexAttribArray = _emscripten_glDisableVertexAttribArray = (index) => {
          orig_glDisableVertexAttribArray(index);
          delete GLEmulation.enabledVertexAttribArrays[index];
          if (GLEmulation.currentVao) delete GLEmulation.currentVao.enabledVertexAttribArrays[index];
        };
        var orig_glVertexAttribPointer = _glVertexAttribPointer;
        _glVertexAttribPointer = _emscripten_glVertexAttribPointer = (index, size, type, normalized, stride, pointer) => {
          orig_glVertexAttribPointer(index, size, type, normalized, stride, pointer);
          if (GLEmulation.currentVao) {
            GLEmulation.currentVao.vertexAttribPointers[index] = [index, size, type, normalized, stride, pointer];
          }
        };
      },
  getAttributeFromCapability(cap) {
        var attrib = null;
        switch (cap) {
          case 0xDE1:
          case 0x8078:
            attrib = GLImmediate.TEXTURE0 + GLImmediate.clientActiveTexture; break;
          case 0x8074:
            attrib = GLImmediate.VERTEX; break;
          case 0x8075:
            attrib = GLImmediate.NORMAL; break;
          case 0x8076:
            attrib = GLImmediate.COLOR; break;
        }
        return attrib;
      },
  };
  var emulGlGenVertexArrays = (n, vaos) => {
      for (var i = 0; i < n; i++) {
        var id = GL.getNewId(GLEmulation.vaos);
        GLEmulation.vaos[id] = {
          id,
          arrayBuffer: 0,
          elementArrayBuffer: 0,
          enabledVertexAttribArrays: {},
          vertexAttribPointers: {},
          enabledClientStates: {},
        };
        HEAP32[(((vaos)+(i*4))>>2)] = id;
      }
    };
  var _emscripten_glGenVertexArrays = (n, arrays) => {
      emulGlGenVertexArrays(n, arrays);
    };
  var _glGenVertexArrays = _emscripten_glGenVertexArrays;
  var _emscripten_glGenerateMipmap = (x0) => GLctx.generateMipmap(x0);
  var _glGenerateMipmap = _emscripten_glGenerateMipmap;
  var __glGetActiveAttribOrUniform = (funcName, program, index, bufSize, length, size, type, name) => {
      program = GL.programs[program];
      var info = GLctx[funcName](program, index);
      if (info) {
        var numBytesWrittenExclNull = name && stringToUTF8(info.name, name, bufSize);
        if (length) HEAP32[((length)>>2)] = numBytesWrittenExclNull;
        if (size) HEAP32[((size)>>2)] = info.size;
        if (type) HEAP32[((type)>>2)] = info.type;
      }
    };
  var _emscripten_glGetActiveAttrib = (program, index, bufSize, length, size, type, name) =>
      __glGetActiveAttribOrUniform('getActiveAttrib', program, index, bufSize, length, size, type, name);
  var _glGetActiveAttrib = _emscripten_glGetActiveAttrib;
  var _emscripten_glGetActiveUniform = (program, index, bufSize, length, size, type, name) =>
      __glGetActiveAttribOrUniform('getActiveUniform', program, index, bufSize, length, size, type, name);
  var _glGetActiveUniform = _emscripten_glGetActiveUniform;
  var _emscripten_glGetActiveUniformBlockName = (program, uniformBlockIndex, bufSize, length, uniformBlockName) => {
      program = GL.programs[program];
      var result = GLctx.getActiveUniformBlockName(program, uniformBlockIndex);
      if (!result) return;
      if (uniformBlockName && bufSize > 0) {
        var numBytesWrittenExclNull = stringToUTF8(result, uniformBlockName, bufSize);
        if (length) HEAP32[((length)>>2)] = numBytesWrittenExclNull;
      } else {
        if (length) HEAP32[((length)>>2)] = 0;
      }
    };
  var _glGetActiveUniformBlockName = _emscripten_glGetActiveUniformBlockName;
  var _emscripten_glGetActiveUniformBlockiv = (program, uniformBlockIndex, pname, params) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      program = GL.programs[program];
      if (pname == 0x8A41  ) {
        var name = GLctx.getActiveUniformBlockName(program, uniformBlockIndex);
        HEAP32[((params)>>2)] = name.length+1;
        return;
      }
      var result = GLctx.getActiveUniformBlockParameter(program, uniformBlockIndex, pname);
      if (result === null) return;
      if (pname == 0x8A43  ) {
        for (var i = 0; i < result.length; i++) {
          HEAP32[(((params)+(i*4))>>2)] = result[i];
        }
      } else {
        HEAP32[((params)>>2)] = result;
      }
    };
  var _glGetActiveUniformBlockiv = _emscripten_glGetActiveUniformBlockiv;
  var _emscripten_glGetActiveUniformsiv = (program, uniformCount, uniformIndices, pname, params) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      if (uniformCount > 0 && uniformIndices == 0) {
        GL.recordError(0x501  );
        return;
      }
      program = GL.programs[program];
      var ids = [];
      for (var i = 0; i < uniformCount; i++) {
        ids.push(HEAP32[(((uniformIndices)+(i*4))>>2)]);
      }
      var result = GLctx.getActiveUniforms(program, ids, pname);
      if (!result) return;
      var len = result.length;
      for (var i = 0; i < len; i++) {
        HEAP32[(((params)+(i*4))>>2)] = result[i];
      }
    };
  var _glGetActiveUniformsiv = _emscripten_glGetActiveUniformsiv;
  var _emscripten_glGetAttachedShaders = (program, maxCount, count, shaders) => {
      var result = GLctx.getAttachedShaders(GL.programs[program]);
      var len = result.length;
      if (len > maxCount) {
        len = maxCount;
      }
      HEAP32[((count)>>2)] = len;
      for (var i = 0; i < len; ++i) {
        var id = GL.shaders.indexOf(result[i]);
        HEAP32[(((shaders)+(i*4))>>2)] = id;
      }
    };
  var _glGetAttachedShaders = _emscripten_glGetAttachedShaders;
  var _emscripten_glGetAttribLocation = (program, name) =>
      GLctx.getAttribLocation(GL.programs[program], UTF8ToString(name));
  var _glGetAttribLocation = _emscripten_glGetAttribLocation;
  var _emscripten_glGetBufferParameteri64v = (target, value, data) => {
      if (!data) {
        GL.recordError(0x501  );
        return;
      }
      writeI53ToI64(data, GLctx.getBufferParameter(target, value));
    };
  var _glGetBufferParameteri64v = _emscripten_glGetBufferParameteri64v;
  var _emscripten_glGetBufferParameteriv = (target, value, data) => {
      if (!data) {
        GL.recordError(0x501  );
        return;
      }
      HEAP32[((data)>>2)] = GLctx.getBufferParameter(target, value);
    };
  var _glGetBufferParameteriv = _emscripten_glGetBufferParameteriv;
  var _emscripten_glGetError = () => {
      var error = GLctx.getError() || GL.lastError;
      GL.lastError = 0 ;
      return error;
    };
  var _glGetError = _emscripten_glGetError;
  var _emscripten_glGetFragDataLocation = (program, name) => {
      return GLctx.getFragDataLocation(GL.programs[program], UTF8ToString(name));
    };
  var _glGetFragDataLocation = _emscripten_glGetFragDataLocation;
  var _emscripten_glGetFramebufferAttachmentParameteriv = (target, attachment, pname, params) => {
      var result = GLctx.getFramebufferAttachmentParameter(target, attachment, pname);
      if (result instanceof WebGLRenderbuffer ||
          result instanceof WebGLTexture) {
        result = result.name | 0;
      }
      HEAP32[((params)>>2)] = result;
    };
  var _glGetFramebufferAttachmentParameteriv = _emscripten_glGetFramebufferAttachmentParameteriv;
  var emscriptenWebGLGetIndexed = (target, index, data, type) => {
      if (!data) {
        GL.recordError(0x501  );
        return;
      }
      var result = GLctx.getIndexedParameter(target, index);
      var ret;
      switch (typeof result) {
        case 'boolean':
          ret = result ? 1 : 0;
          break;
        case 'number':
          ret = result;
          break;
        case 'object':
          if (result === null) {
            switch (target) {
              case 0x8C8F:
              case 0x8A28:
                ret = 0;
                break;
              default: {
                GL.recordError(0x500);
                return;
              }
            }
          } else if (result instanceof WebGLBuffer) {
            ret = result.name | 0;
          } else {
            GL.recordError(0x500);
            return;
          }
          break;
        default:
          GL.recordError(0x500);
          return;
      }
      switch (type) {
        case 1: writeI53ToI64(data, ret); break;
        case 0: HEAP32[((data)>>2)] = ret; break;
        case 2: HEAPF32[((data)>>2)] = ret; break;
        case 4: HEAP8[data] = ret ? 1 : 0; break;
        default: abort('internal emscriptenWebGLGetIndexed() error, bad type: ' + type);
      }
    };
  var _emscripten_glGetInteger64i_v = (target, index, data) =>
      emscriptenWebGLGetIndexed(target, index, data, 1);
  var _glGetInteger64i_v = _emscripten_glGetInteger64i_v;
  var _emscripten_glGetInteger64v = (name_, p) => {
      emscriptenWebGLGet(name_, p, 1);
    };
  var _glGetInteger64v = _emscripten_glGetInteger64v;
  var _emscripten_glGetIntegeri_v = (target, index, data) =>
      emscriptenWebGLGetIndexed(target, index, data, 0);
  var _glGetIntegeri_v = _emscripten_glGetIntegeri_v;
  var _emscripten_glGetInternalformativ = (target, internalformat, pname, bufSize, params) => {
      if (bufSize < 0) {
        GL.recordError(0x501  );
        return;
      }
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      var ret = GLctx.getInternalformatParameter(target, internalformat, pname);
      if (ret === null) return;
      for (var i = 0; i < ret.length && i < bufSize; ++i) {
        HEAP32[(((params)+(i*4))>>2)] = ret[i];
      }
    };
  var _glGetInternalformativ = _emscripten_glGetInternalformativ;
  var _emscripten_glGetPointerv = (name, p) => {
      var attribute;
      switch (name) {
        case 0x808E:
          attribute = GLImmediate.clientAttributes[GLImmediate.VERTEX]; break;
        case 0x8090:
          attribute = GLImmediate.clientAttributes[GLImmediate.COLOR]; break;
        case 0x8092:
          attribute = GLImmediate.clientAttributes[GLImmediate.TEXTURE0 + GLImmediate.clientActiveTexture]; break;
        default:
          GL.recordError(0x500 );
          return;
      }
      HEAP32[((p)>>2)] = attribute ? attribute.pointer : 0;
    };
  var _glGetPointerv = _emscripten_glGetPointerv;
  var _emscripten_glGetProgramBinary = (program, bufSize, length, binaryFormat, binary) => {
      GL.recordError(0x502 );
    };
  var _glGetProgramBinary = _emscripten_glGetProgramBinary;
  var _emscripten_glGetProgramInfoLog = (program, maxLength, length, infoLog) => {
      var log = GLctx.getProgramInfoLog(GL.programs[program]);
      if (log === null) log = '(unknown error)';
      var numBytesWrittenExclNull = (maxLength > 0 && infoLog) ? stringToUTF8(log, infoLog, maxLength) : 0;
      if (length) HEAP32[((length)>>2)] = numBytesWrittenExclNull;
    };
  var _glGetProgramInfoLog = _emscripten_glGetProgramInfoLog;
  var _emscripten_glGetProgramiv = (program, pname, p) => {
      if (!p) {
        GL.recordError(0x501  );
        return;
      }
      if (program >= GL.counter) {
        GL.recordError(0x501  );
        return;
      }
      program = GL.programs[program];
      if (pname == 0x8B84) {
        var log = GLctx.getProgramInfoLog(program);
        if (log === null) log = '(unknown error)';
        HEAP32[((p)>>2)] = log.length + 1;
      } else if (pname == 0x8B87  ) {
        if (!program.maxUniformLength) {
          var numActiveUniforms = GLctx.getProgramParameter(program, 0x8B86 );
          for (var i = 0; i < numActiveUniforms; ++i) {
            program.maxUniformLength = Math.max(program.maxUniformLength, GLctx.getActiveUniform(program, i).name.length+1);
          }
        }
        HEAP32[((p)>>2)] = program.maxUniformLength;
      } else if (pname == 0x8B8A  ) {
        if (!program.maxAttributeLength) {
          var numActiveAttributes = GLctx.getProgramParameter(program, 0x8B89 );
          for (var i = 0; i < numActiveAttributes; ++i) {
            program.maxAttributeLength = Math.max(program.maxAttributeLength, GLctx.getActiveAttrib(program, i).name.length+1);
          }
        }
        HEAP32[((p)>>2)] = program.maxAttributeLength;
      } else if (pname == 0x8A35  ) {
        if (!program.maxUniformBlockNameLength) {
          var numActiveUniformBlocks = GLctx.getProgramParameter(program, 0x8A36 );
          for (var i = 0; i < numActiveUniformBlocks; ++i) {
            program.maxUniformBlockNameLength = Math.max(program.maxUniformBlockNameLength, GLctx.getActiveUniformBlockName(program, i).length+1);
          }
        }
        HEAP32[((p)>>2)] = program.maxUniformBlockNameLength;
      } else {
        HEAP32[((p)>>2)] = GLctx.getProgramParameter(program, pname);
      }
    };
  var _glGetProgramiv = _emscripten_glGetProgramiv;
  var _emscripten_glGetQueryObjectuiv = (id, pname, params) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      var query = GL.queries[id];
      var param = GLctx.getQueryParameter(query, pname);
      var ret;
      if (typeof param == 'boolean') {
        ret = param ? 1 : 0;
      } else {
        ret = param;
      }
      HEAP32[((params)>>2)] = ret;
    };
  var _glGetQueryObjectuiv = _emscripten_glGetQueryObjectuiv;
  var _emscripten_glGetQueryiv = (target, pname, params) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      HEAP32[((params)>>2)] = GLctx.getQuery(target, pname);
    };
  var _glGetQueryiv = _emscripten_glGetQueryiv;
  var _emscripten_glGetRenderbufferParameteriv = (target, pname, params) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      HEAP32[((params)>>2)] = GLctx.getRenderbufferParameter(target, pname);
    };
  var _glGetRenderbufferParameteriv = _emscripten_glGetRenderbufferParameteriv;
  var _emscripten_glGetSamplerParameterfv = (sampler, pname, params) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      HEAPF32[((params)>>2)] = GLctx.getSamplerParameter(GL.samplers[sampler], pname);
    };
  var _glGetSamplerParameterfv = _emscripten_glGetSamplerParameterfv;
  var _emscripten_glGetSamplerParameteriv = (sampler, pname, params) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      HEAP32[((params)>>2)] = GLctx.getSamplerParameter(GL.samplers[sampler], pname);
    };
  var _glGetSamplerParameteriv = _emscripten_glGetSamplerParameteriv;
  var _emscripten_glGetShaderInfoLog = (shader, maxLength, length, infoLog) => {
      var log = GLctx.getShaderInfoLog(GL.shaders[shader]);
      if (log === null) log = '(unknown error)';
      var numBytesWrittenExclNull = (maxLength > 0 && infoLog) ? stringToUTF8(log, infoLog, maxLength) : 0;
      if (length) HEAP32[((length)>>2)] = numBytesWrittenExclNull;
    };
  var _glGetShaderInfoLog = _emscripten_glGetShaderInfoLog;
  var _emscripten_glGetShaderPrecisionFormat = (shaderType, precisionType, range, precision) => {
      var result = GLctx.getShaderPrecisionFormat(shaderType, precisionType);
      HEAP32[((range)>>2)] = result.rangeMin;
      HEAP32[(((range)+(4))>>2)] = result.rangeMax;
      HEAP32[((precision)>>2)] = result.precision;
    };
  var _glGetShaderPrecisionFormat = _emscripten_glGetShaderPrecisionFormat;
  var _emscripten_glGetShaderSource = (shader, bufSize, length, source) => {
      var result = GLctx.getShaderSource(GL.shaders[shader]);
      if (!result) return;
      var numBytesWrittenExclNull = (bufSize > 0 && source) ? stringToUTF8(result, source, bufSize) : 0;
      if (length) HEAP32[((length)>>2)] = numBytesWrittenExclNull;
    };
  var _glGetShaderSource = _emscripten_glGetShaderSource;
  var _emscripten_glGetShaderiv = (shader, pname, p) => {
      if (!p) {
        GL.recordError(0x501  );
        return;
      }
      if (pname == 0x8B84) {
        var log = GLctx.getShaderInfoLog(GL.shaders[shader]);
        if (log === null) log = '(unknown error)';
        var logLength = log ? log.length + 1 : 0;
        HEAP32[((p)>>2)] = logLength;
      } else if (pname == 0x8B88) {
        var source = GLctx.getShaderSource(GL.shaders[shader]);
        var sourceLength = source ? source.length + 1 : 0;
        HEAP32[((p)>>2)] = sourceLength;
      } else {
        HEAP32[((p)>>2)] = GLctx.getShaderParameter(GL.shaders[shader], pname);
      }
    };
  var _glGetShaderiv = _emscripten_glGetShaderiv;
  var _emscripten_glGetStringi = (name, index) => {
      if (GL.currentContext.version < 2) {
        GL.recordError(0x502  );
        return 0;
      }
      var stringiCache = GL.stringiCache[name];
      if (stringiCache) {
        if (index < 0 || index >= stringiCache.length) {
          GL.recordError(0x501 );
          return 0;
        }
        return stringiCache[index];
      }
      switch (name) {
        case 0x1F03  :
          var exts = webglGetExtensions().map(stringToNewUTF8);
          stringiCache = GL.stringiCache[name] = exts;
          if (index < 0 || index >= stringiCache.length) {
            GL.recordError(0x501 );
            return 0;
          }
          return stringiCache[index];
        default:
          GL.recordError(0x500 );
          return 0;
      }
    };
  var _glGetStringi = _emscripten_glGetStringi;
  var _emscripten_glGetSynciv = (sync, pname, bufSize, length, values) => {
      if (bufSize < 0) {
        GL.recordError(0x501  );
        return;
      }
      if (!values) {
        GL.recordError(0x501  );
        return;
      }
      var ret = GLctx.getSyncParameter(GL.syncs[sync], pname);
      if (ret !== null) {
        HEAP32[((values)>>2)] = ret;
        if (length) HEAP32[((length)>>2)] = 1;
      }
    };
  var _glGetSynciv = _emscripten_glGetSynciv;
  var _emscripten_glGetTexEnvfv = (target, pname, param) => abort('GL emulation not initialized!');
  var _glGetTexEnvfv = _emscripten_glGetTexEnvfv;
  var _emscripten_glGetTexEnviv = (target, pname, param) => abort('GL emulation not initialized!');
  var _glGetTexEnviv = _emscripten_glGetTexEnviv;
  var _emscripten_glGetTexParameterfv = (target, pname, params) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      HEAPF32[((params)>>2)] = GLctx.getTexParameter(target, pname);
    };
  var _glGetTexParameterfv = _emscripten_glGetTexParameterfv;
  var _emscripten_glGetTexParameteriv = (target, pname, params) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      HEAP32[((params)>>2)] = GLctx.getTexParameter(target, pname);
    };
  var _glGetTexParameteriv = _emscripten_glGetTexParameteriv;
  var _emscripten_glGetTransformFeedbackVarying = (program, index, bufSize, length, size, type, name) => {
      program = GL.programs[program];
      var info = GLctx.getTransformFeedbackVarying(program, index);
      if (!info) return;
      if (name && bufSize > 0) {
        var numBytesWrittenExclNull = stringToUTF8(info.name, name, bufSize);
        if (length) HEAP32[((length)>>2)] = numBytesWrittenExclNull;
      } else {
        if (length) HEAP32[((length)>>2)] = 0;
      }
      if (size) HEAP32[((size)>>2)] = info.size;
      if (type) HEAP32[((type)>>2)] = info.type;
    };
  var _glGetTransformFeedbackVarying = _emscripten_glGetTransformFeedbackVarying;
  var _emscripten_glGetUniformBlockIndex = (program, uniformBlockName) => {
      return GLctx.getUniformBlockIndex(GL.programs[program], UTF8ToString(uniformBlockName));
    };
  var _glGetUniformBlockIndex = _emscripten_glGetUniformBlockIndex;
  var _emscripten_glGetUniformIndices = (program, uniformCount, uniformNames, uniformIndices) => {
      if (!uniformIndices) {
        GL.recordError(0x501  );
        return;
      }
      if (uniformCount > 0 && (uniformNames == 0 || uniformIndices == 0)) {
        GL.recordError(0x501  );
        return;
      }
      program = GL.programs[program];
      var names = [];
      for (var i = 0; i < uniformCount; i++)
        names.push(UTF8ToString(HEAP32[(((uniformNames)+(i*4))>>2)]));
      var result = GLctx.getUniformIndices(program, names);
      if (!result) return;
      var len = result.length;
      for (var i = 0; i < len; i++) {
        HEAP32[(((uniformIndices)+(i*4))>>2)] = result[i];
      }
    };
  var _glGetUniformIndices = _emscripten_glGetUniformIndices;
  var jstoi_q = (str) => parseInt(str);
  var webglGetLeftBracePos = (name) => name.slice(-1) == ']' && name.lastIndexOf('[');
  var webglPrepareUniformLocationsBeforeFirstUse = (program) => {
      var uniformLocsById = program.uniformLocsById,
        uniformSizeAndIdsByName = program.uniformSizeAndIdsByName,
        i, j;
      if (!uniformLocsById) {
        program.uniformLocsById = uniformLocsById = {};
        program.uniformArrayNamesById = {};
        var numActiveUniforms = GLctx.getProgramParameter(program, 0x8B86 );
        for (i = 0; i < numActiveUniforms; ++i) {
          var u = GLctx.getActiveUniform(program, i);
          var nm = u.name;
          var sz = u.size;
          var lb = webglGetLeftBracePos(nm);
          var arrayName = lb > 0 ? nm.slice(0, lb) : nm;
          var id = program.uniformIdCounter;
          program.uniformIdCounter += sz;
          uniformSizeAndIdsByName[arrayName] = [sz, id];
          for (j = 0; j < sz; ++j) {
            uniformLocsById[id] = j;
            program.uniformArrayNamesById[id++] = arrayName;
          }
        }
      }
    };
  var _emscripten_glGetUniformLocation = (program, name) => {
      name = UTF8ToString(name);
      if (program = GL.programs[program]) {
        webglPrepareUniformLocationsBeforeFirstUse(program);
        var uniformLocsById = program.uniformLocsById;
        var arrayIndex = 0;
        var uniformBaseName = name;
        var leftBrace = webglGetLeftBracePos(name);
        if (leftBrace > 0) {
          arrayIndex = jstoi_q(name.slice(leftBrace + 1)) >>> 0;
          uniformBaseName = name.slice(0, leftBrace);
        }
        var sizeAndId = program.uniformSizeAndIdsByName[uniformBaseName];
        if (sizeAndId && arrayIndex < sizeAndId[0]) {
          arrayIndex += sizeAndId[1];
          if ((uniformLocsById[arrayIndex] = uniformLocsById[arrayIndex] || GLctx.getUniformLocation(program, name))) {
            return arrayIndex;
          }
        }
      }
      else {
        GL.recordError(0x501  );
      }
      return -1;
    };
  var _glGetUniformLocation = _emscripten_glGetUniformLocation;
  var webglGetUniformLocation = (location) => {
      var p = GLctx.currentProgram;
      if (p) {
        var webglLoc = p.uniformLocsById[location];
        if (typeof webglLoc == 'number') {
          p.uniformLocsById[location] = webglLoc = GLctx.getUniformLocation(p, p.uniformArrayNamesById[location] + (webglLoc > 0 ? `[${webglLoc}]` : ''));
        }
        return webglLoc;
      } else {
        GL.recordError(0x502 );
      }
    };
  var emscriptenWebGLGetUniform = (program, location, params, type) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      program = GL.programs[program];
      webglPrepareUniformLocationsBeforeFirstUse(program);
      var data = GLctx.getUniform(program, webglGetUniformLocation(location));
      if (typeof data == 'number' || typeof data == 'boolean') {
        switch (type) {
          case 0: HEAP32[((params)>>2)] = data; break;
          case 2: HEAPF32[((params)>>2)] = data; break;
        }
      } else {
        for (var i = 0; i < data.length; i++) {
          switch (type) {
            case 0: HEAP32[(((params)+(i*4))>>2)] = data[i]; break;
            case 2: HEAPF32[(((params)+(i*4))>>2)] = data[i]; break;
          }
        }
      }
    };
  var _emscripten_glGetUniformfv = (program, location, params) => {
      emscriptenWebGLGetUniform(program, location, params, 2);
    };
  var _glGetUniformfv = _emscripten_glGetUniformfv;
  var _emscripten_glGetUniformiv = (program, location, params) => {
      emscriptenWebGLGetUniform(program, location, params, 0);
    };
  var _glGetUniformiv = _emscripten_glGetUniformiv;
  var _emscripten_glGetUniformuiv = (program, location, params) =>
      emscriptenWebGLGetUniform(program, location, params, 0);
  var _glGetUniformuiv = _emscripten_glGetUniformuiv;
  var emscriptenWebGLGetVertexAttrib = (index, pname, params, type) => {
      if (!params) {
        GL.recordError(0x501  );
        return;
      }
      var data = GLctx.getVertexAttrib(index, pname);
      if (pname == 0x889F ) {
        HEAP32[((params)>>2)] = data && data["name"];
      } else if (typeof data == 'number' || typeof data == 'boolean') {
        switch (type) {
          case 0: HEAP32[((params)>>2)] = data; break;
          case 2: HEAPF32[((params)>>2)] = data; break;
          case 5: HEAP32[((params)>>2)] = Math.fround(data); break;
        }
      } else {
        for (var i = 0; i < data.length; i++) {
          switch (type) {
            case 0: HEAP32[(((params)+(i*4))>>2)] = data[i]; break;
            case 2: HEAPF32[(((params)+(i*4))>>2)] = data[i]; break;
            case 5: HEAP32[(((params)+(i*4))>>2)] = Math.fround(data[i]); break;
          }
        }
      }
    };
  var _emscripten_glGetVertexAttribIiv = (index, pname, params) => {
      emscriptenWebGLGetVertexAttrib(index, pname, params, 0);
    };
  var _glGetVertexAttribIiv = _emscripten_glGetVertexAttribIiv;
  var _glGetVertexAttribIuiv = _emscripten_glGetVertexAttribIiv;
  var _emscripten_glGetVertexAttribPointerv = (index, pname, pointer) => {
      if (!pointer) {
        GL.recordError(0x501  );
        return;
      }
      HEAP32[((pointer)>>2)] = GLctx.getVertexAttribOffset(index, pname);
    };
  var _glGetVertexAttribPointerv = _emscripten_glGetVertexAttribPointerv;
  var _emscripten_glGetVertexAttribfv = (index, pname, params) => {
      emscriptenWebGLGetVertexAttrib(index, pname, params, 2);
    };
  var _glGetVertexAttribfv = _emscripten_glGetVertexAttribfv;
  var _emscripten_glGetVertexAttribiv = (index, pname, params) => {
      emscriptenWebGLGetVertexAttrib(index, pname, params, 5);
    };
  var _glGetVertexAttribiv = _emscripten_glGetVertexAttribiv;
  var _emscripten_glInvalidateFramebuffer = (target, numAttachments, attachments) => {
      var list = tempFixedLengthArray[numAttachments];
      for (var i = 0; i < numAttachments; i++) {
        list[i] = HEAP32[(((attachments)+(i*4))>>2)];
      }
      GLctx.invalidateFramebuffer(target, list);
    };
  var _glInvalidateFramebuffer = _emscripten_glInvalidateFramebuffer;
  var _emscripten_glInvalidateSubFramebuffer = (target, numAttachments, attachments, x, y, width, height) => {
      var list = tempFixedLengthArray[numAttachments];
      for (var i = 0; i < numAttachments; i++) {
        list[i] = HEAP32[(((attachments)+(i*4))>>2)];
      }
      GLctx.invalidateSubFramebuffer(target, list, x, y, width, height);
    };
  var _glInvalidateSubFramebuffer = _emscripten_glInvalidateSubFramebuffer;
  var _emscripten_glIsBuffer = (buffer) => {
      var b = GL.buffers[buffer];
      if (!b) return 0;
      return GLctx.isBuffer(b);
    };
  var _glIsBuffer = _emscripten_glIsBuffer;
  var _emscripten_glIsFramebuffer = (framebuffer) => {
      var fb = GL.framebuffers[framebuffer];
      if (!fb) return 0;
      return GLctx.isFramebuffer(fb);
    };
  var _glIsFramebuffer = _emscripten_glIsFramebuffer;
  var _emscripten_glIsProgram = (program) => {
      program = GL.programs[program];
      if (!program) return 0;
      return GLctx.isProgram(program);
    };
  var _glIsProgram = _emscripten_glIsProgram;
  var _emscripten_glIsQuery = (id) => {
      var query = GL.queries[id];
      if (!query) return 0;
      return GLctx.isQuery(query);
    };
  var _glIsQuery = _emscripten_glIsQuery;
  var _emscripten_glIsRenderbuffer = (renderbuffer) => {
      var rb = GL.renderbuffers[renderbuffer];
      if (!rb) return 0;
      return GLctx.isRenderbuffer(rb);
    };
  var _glIsRenderbuffer = _emscripten_glIsRenderbuffer;
  var _emscripten_glIsSampler = (id) => {
      var sampler = GL.samplers[id];
      if (!sampler) return 0;
      return GLctx.isSampler(sampler);
    };
  var _glIsSampler = _emscripten_glIsSampler;
  var _emscripten_glIsShader = (shader) => {
      var s = GL.shaders[shader];
      if (!s) return 0;
      return GLctx.isShader(s);
    };
  var _glIsShader = _emscripten_glIsShader;
  var _emscripten_glIsSync = (sync) => GLctx.isSync(GL.syncs[sync]);
  var _glIsSync = _emscripten_glIsSync;
  var _emscripten_glIsTexture = (id) => {
      var texture = GL.textures[id];
      if (!texture) return 0;
      return GLctx.isTexture(texture);
    };
  var _glIsTexture = _emscripten_glIsTexture;
  var _emscripten_glIsTransformFeedback = (id) => GLctx.isTransformFeedback(GL.transformFeedbacks[id]);
  var _glIsTransformFeedback = _emscripten_glIsTransformFeedback;
  var emulGlIsVertexArray = (array) => {
      var vao = GLEmulation.vaos[array];
      if (!vao) return 0;
      return 1;
    };
  var _emscripten_glIsVertexArray = (array) => {
      return emulGlIsVertexArray(array);
    };
  var _glIsVertexArray = _emscripten_glIsVertexArray;
  var _emscripten_glLineWidth = (x0) => GLctx.lineWidth(x0);
  var _glLineWidth = _emscripten_glLineWidth;
  var _emscripten_glLoadIdentity = () => {
      GLImmediate.matricesModified = true;
      GLImmediate.matrixVersion[GLImmediate.currentMatrix] = (GLImmediate.matrixVersion[GLImmediate.currentMatrix] + 1)|0;
      GLImmediate.matrixLib.mat4.identity(GLImmediate.matrix[GLImmediate.currentMatrix]);
    };
  var _glLoadIdentity = _emscripten_glLoadIdentity;
  var _emscripten_glLoadMatrixf = (matrix) => {
      GLImmediate.matricesModified = true;
      GLImmediate.matrixVersion[GLImmediate.currentMatrix] = (GLImmediate.matrixVersion[GLImmediate.currentMatrix] + 1)|0;
      GLImmediate.matrixLib.mat4.set(HEAPF32.subarray((((matrix)>>2)), ((matrix+64)>>2)), GLImmediate.matrix[GLImmediate.currentMatrix]);
    };
  var _glLoadMatrixf = _emscripten_glLoadMatrixf;
  var _emscripten_glMatrixMode = (mode) => {
      if (mode == 0x1700  ) {
        GLImmediate.currentMatrix = 0 ;
      } else if (mode == 0x1701  ) {
        GLImmediate.currentMatrix = 1 ;
      } else if (mode == 0x1702) {
        GLImmediate.useTextureMatrix = true;
        GLImmediate.currentMatrix = 2  + GLImmediate.TexEnvJIT.getActiveTexture();
      } else {
        throw `Wrong mode ${mode} passed to glMatrixMode`;
      }
    };
  var _glMatrixMode = _emscripten_glMatrixMode;
  var _emscripten_glOrtho = (left, right, bottom, top_, nearVal, farVal) => {
      GLImmediate.matricesModified = true;
      GLImmediate.matrixVersion[GLImmediate.currentMatrix] = (GLImmediate.matrixVersion[GLImmediate.currentMatrix] + 1)|0;
      GLImmediate.matrixLib.mat4.multiply(GLImmediate.matrix[GLImmediate.currentMatrix],
          GLImmediate.matrixLib.mat4.ortho(left, right, bottom, top_, nearVal, farVal));
    };
  var _glOrthof = _emscripten_glOrtho;
  var _emscripten_glPauseTransformFeedback = () => GLctx.pauseTransformFeedback();
  var _glPauseTransformFeedback = _emscripten_glPauseTransformFeedback;
  var _emscripten_glPixelStorei = (pname, param) => {
      if (pname == 3317) {
        GL.unpackAlignment = param;
      } else if (pname == 3314) {
        GL.unpackRowLength = param;
      }
      GLctx.pixelStorei(pname, param);
    };
  var _glPixelStorei = _emscripten_glPixelStorei;
  var _emscripten_glPolygonOffset = (x0, x1) => GLctx.polygonOffset(x0, x1);
  var _glPolygonOffset = _emscripten_glPolygonOffset;
  var _emscripten_glPopMatrix = () => {
      if (GLImmediate.matrixStack[GLImmediate.currentMatrix].length == 0) {
        GL.recordError(0x504 );
        return;
      }
      GLImmediate.matricesModified = true;
      GLImmediate.matrixVersion[GLImmediate.currentMatrix] = (GLImmediate.matrixVersion[GLImmediate.currentMatrix] + 1)|0;
      GLImmediate.matrix[GLImmediate.currentMatrix] = GLImmediate.matrixStack[GLImmediate.currentMatrix].pop();
    };
  var _glPopMatrix = _emscripten_glPopMatrix;
  var _emscripten_glProgramBinary = (program, binaryFormat, binary, length) => {
      GL.recordError(0x500 );
    };
  var _glProgramBinary = _emscripten_glProgramBinary;
  var _emscripten_glProgramParameteri = (program, pname, value) => {
      GL.recordError(0x500 );
    };
  var _glProgramParameteri = _emscripten_glProgramParameteri;
  var _emscripten_glPushMatrix = () => {
      GLImmediate.matricesModified = true;
      GLImmediate.matrixVersion[GLImmediate.currentMatrix] = (GLImmediate.matrixVersion[GLImmediate.currentMatrix] + 1)|0;
      GLImmediate.matrixStack[GLImmediate.currentMatrix].push(
          Array.prototype.slice.call(GLImmediate.matrix[GLImmediate.currentMatrix]));
    };
  var _glPushMatrix = _emscripten_glPushMatrix;
  var _emscripten_glReadBuffer = (x0) => GLctx.readBuffer(x0);
  var _glReadBuffer = _emscripten_glReadBuffer;
  var heapObjectForWebGLType = (type) => {
      type -= 0x1400;
      if (type == 0) return HEAP8;
      if (type == 1) return HEAPU8;
      if (type == 2) return HEAP16;
      if (type == 4) return HEAP32;
      if (type == 6) return HEAPF32;
      if (type == 5
        || type == 28922
        || type == 28520
        || type == 30779
        || type == 30782
        )
        return HEAPU32;
      return HEAPU16;
    };
  var toTypedArrayIndex = (pointer, heap) =>
      pointer >>> (31 - Math.clz32(heap.BYTES_PER_ELEMENT));
  var _emscripten_glReadPixels = (x, y, width, height, format, type, pixels) => {
      if (true) {
        if (GLctx.currentPixelPackBufferBinding) {
          GLctx.readPixels(x, y, width, height, format, type, pixels);
          return;
        }
        var heap = heapObjectForWebGLType(type);
        var target = toTypedArrayIndex(pixels, heap);
        GLctx.readPixels(x, y, width, height, format, type, heap, target);
        return;
      }
    };
  var _glReadPixels = _emscripten_glReadPixels;
  var _emscripten_glReleaseShaderCompiler = () => {
    };
  var _glReleaseShaderCompiler = _emscripten_glReleaseShaderCompiler;
  var _emscripten_glRenderbufferStorage = (x0, x1, x2, x3) => GLctx.renderbufferStorage(x0, x1, x2, x3);
  var _glRenderbufferStorage = _emscripten_glRenderbufferStorage;
  var _emscripten_glRenderbufferStorageMultisample = (x0, x1, x2, x3, x4) => GLctx.renderbufferStorageMultisample(x0, x1, x2, x3, x4);
  var _glRenderbufferStorageMultisample = _emscripten_glRenderbufferStorageMultisample;
  var _emscripten_glResumeTransformFeedback = () => GLctx.resumeTransformFeedback();
  var _glResumeTransformFeedback = _emscripten_glResumeTransformFeedback;
  var _emscripten_glRotated = (angle, x, y, z) => {
      GLImmediate.matricesModified = true;
      GLImmediate.matrixVersion[GLImmediate.currentMatrix] = (GLImmediate.matrixVersion[GLImmediate.currentMatrix] + 1)|0;
      GLImmediate.matrixLib.mat4.rotate(GLImmediate.matrix[GLImmediate.currentMatrix], angle*Math.PI/180, [x, y, z]);
    };
  var _glRotatef = _emscripten_glRotated;
  var _emscripten_glSampleCoverage = (value, invert) => {
      GLctx.sampleCoverage(value, !!invert);
    };
  var _glSampleCoverage = _emscripten_glSampleCoverage;
  var _emscripten_glSamplerParameterf = (sampler, pname, param) => {
      GLctx.samplerParameterf(GL.samplers[sampler], pname, param);
    };
  var _glSamplerParameterf = _emscripten_glSamplerParameterf;
  var _emscripten_glSamplerParameterfv = (sampler, pname, params) => {
      var param = HEAPF32[((params)>>2)];
      GLctx.samplerParameterf(GL.samplers[sampler], pname, param);
    };
  var _glSamplerParameterfv = _emscripten_glSamplerParameterfv;
  var _emscripten_glSamplerParameteri = (sampler, pname, param) => {
      GLctx.samplerParameteri(GL.samplers[sampler], pname, param);
    };
  var _glSamplerParameteri = _emscripten_glSamplerParameteri;
  var _emscripten_glSamplerParameteriv = (sampler, pname, params) => {
      var param = HEAP32[((params)>>2)];
      GLctx.samplerParameteri(GL.samplers[sampler], pname, param);
    };
  var _glSamplerParameteriv = _emscripten_glSamplerParameteriv;
  var _emscripten_glScaled = (x, y, z) => {
      GLImmediate.matricesModified = true;
      GLImmediate.matrixVersion[GLImmediate.currentMatrix] = (GLImmediate.matrixVersion[GLImmediate.currentMatrix] + 1)|0;
      GLImmediate.matrixLib.mat4.scale(GLImmediate.matrix[GLImmediate.currentMatrix], [x, y, z]);
    };
  var _glScalef = _emscripten_glScaled;
  var _emscripten_glScissor = (x0, x1, x2, x3) => GLctx.scissor(x0, x1, x2, x3);
  var _glScissor = _emscripten_glScissor;
  var _emscripten_glShaderBinary = (count, shaders, binaryformat, binary, length) => {
      GL.recordError(0x500 );
    };
  var _glShaderBinary = _emscripten_glShaderBinary;
  var _emscripten_glStencilFunc = (x0, x1, x2) => GLctx.stencilFunc(x0, x1, x2);
  var _glStencilFunc = _emscripten_glStencilFunc;
  var _emscripten_glStencilFuncSeparate = (x0, x1, x2, x3) => GLctx.stencilFuncSeparate(x0, x1, x2, x3);
  var _glStencilFuncSeparate = _emscripten_glStencilFuncSeparate;
  var _emscripten_glStencilMask = (x0) => GLctx.stencilMask(x0);
  var _glStencilMask = _emscripten_glStencilMask;
  var _emscripten_glStencilMaskSeparate = (x0, x1) => GLctx.stencilMaskSeparate(x0, x1);
  var _glStencilMaskSeparate = _emscripten_glStencilMaskSeparate;
  var _emscripten_glStencilOp = (x0, x1, x2) => GLctx.stencilOp(x0, x1, x2);
  var _glStencilOp = _emscripten_glStencilOp;
  var _emscripten_glStencilOpSeparate = (x0, x1, x2, x3) => GLctx.stencilOpSeparate(x0, x1, x2, x3);
  var _glStencilOpSeparate = _emscripten_glStencilOpSeparate;
  var _emscripten_glTexCoordPointer = (size, type, stride, pointer) => {
      GLImmediate.setClientAttribute(GLImmediate.TEXTURE0 + GLImmediate.clientActiveTexture, size, type, stride, pointer);
      if (GLctx.currentArrayBufferBinding) {
        var loc = GLImmediate.TEXTURE0 + GLImmediate.clientActiveTexture;
        GLctx.vertexAttribPointer(loc, size, type, false, stride, pointer);
      }
    };
  var _glTexCoordPointer = _emscripten_glTexCoordPointer;
  var _emscripten_glTexEnvfv = (target, pname, params) => warnOnce('glTexEnvfv: TODO');
  var _glTexEnvfv = _emscripten_glTexEnvfv;
  var _emscripten_glTexEnvi = (target, pname, params) => warnOnce('glTexEnvi: TODO');
  var _glTexEnvi = _emscripten_glTexEnvi;
  var computeUnpackAlignedImageSize = (width, height, sizePerPixel) => {
      function roundedToNextMultipleOf(x, y) {
        return (x + y - 1) & -y;
      }
      var plainRowSize = (GL.unpackRowLength || width) * sizePerPixel;
      var alignedRowSize = roundedToNextMultipleOf(plainRowSize, GL.unpackAlignment);
      return height * alignedRowSize;
    };
  var colorChannelsInGlTextureFormat = (format) => {
      var colorChannels = {
        5: 3,
        6: 4,
        8: 2,
        29502: 3,
        29504: 4,
        26917: 2,
        26918: 2,
        29846: 3,
        29847: 4
      };
      return colorChannels[format - 0x1902]||1;
    };
  var emscriptenWebGLGetTexPixelData = (type, format, width, height, pixels, internalFormat) => {
      var heap = heapObjectForWebGLType(type);
      var sizePerPixel = colorChannelsInGlTextureFormat(format) * heap.BYTES_PER_ELEMENT;
      var bytes = computeUnpackAlignedImageSize(width, height, sizePerPixel);
      return heap.subarray(toTypedArrayIndex(pixels, heap), toTypedArrayIndex(pixels + bytes, heap));
    };
  var _emscripten_glTexImage2D = (target, level, internalFormat, width, height, border, format, type, pixels) => {
      if (true) {
        if (GLctx.currentPixelUnpackBufferBinding) {
          GLctx.texImage2D(target, level, internalFormat, width, height, border, format, type, pixels);
          return;
        }
        if (pixels) {
          var heap = heapObjectForWebGLType(type);
          var index = toTypedArrayIndex(pixels, heap);
          GLctx.texImage2D(target, level, internalFormat, width, height, border, format, type, heap, index);
          return;
        }
      }
      var pixelData = pixels ? emscriptenWebGLGetTexPixelData(type, format, width, height, pixels, internalFormat) : null;
      GLctx.texImage2D(target, level, internalFormat, width, height, border, format, type, pixelData);
    };
  var _glTexImage2D = _emscripten_glTexImage2D;
  var _emscripten_glTexImage3D = (target, level, internalFormat, width, height, depth, border, format, type, pixels) => {
      if (GLctx.currentPixelUnpackBufferBinding) {
        GLctx.texImage3D(target, level, internalFormat, width, height, depth, border, format, type, pixels);
      } else if (pixels) {
        var heap = heapObjectForWebGLType(type);
        GLctx.texImage3D(target, level, internalFormat, width, height, depth, border, format, type, heap, toTypedArrayIndex(pixels, heap));
      } else {
        GLctx.texImage3D(target, level, internalFormat, width, height, depth, border, format, type, null);
      }
    };
  var _glTexImage3D = _emscripten_glTexImage3D;
  var _emscripten_glTexParameterf = (x0, x1, x2) => GLctx.texParameterf(x0, x1, x2);
  var _glTexParameterf = _emscripten_glTexParameterf;
  var _emscripten_glTexParameterfv = (target, pname, params) => {
      var param = HEAPF32[((params)>>2)];
      GLctx.texParameterf(target, pname, param);
    };
  var _glTexParameterfv = _emscripten_glTexParameterfv;
  var _emscripten_glTexParameteri = (x0, x1, x2) => GLctx.texParameteri(x0, x1, x2);
  var _glTexParameteri = _emscripten_glTexParameteri;
  var _emscripten_glTexParameteriv = (target, pname, params) => {
      var param = HEAP32[((params)>>2)];
      GLctx.texParameteri(target, pname, param);
    };
  var _glTexParameteriv = _emscripten_glTexParameteriv;
  var _emscripten_glTexStorage2D = (x0, x1, x2, x3, x4) => GLctx.texStorage2D(x0, x1, x2, x3, x4);
  var _glTexStorage2D = _emscripten_glTexStorage2D;
  var _emscripten_glTexStorage3D = (x0, x1, x2, x3, x4, x5) => GLctx.texStorage3D(x0, x1, x2, x3, x4, x5);
  var _glTexStorage3D = _emscripten_glTexStorage3D;
  var _emscripten_glTexSubImage2D = (target, level, xoffset, yoffset, width, height, format, type, pixels) => {
      if (true) {
        if (GLctx.currentPixelUnpackBufferBinding) {
          GLctx.texSubImage2D(target, level, xoffset, yoffset, width, height, format, type, pixels);
          return;
        }
        if (pixels) {
          var heap = heapObjectForWebGLType(type);
          GLctx.texSubImage2D(target, level, xoffset, yoffset, width, height, format, type, heap, toTypedArrayIndex(pixels, heap));
          return;
        }
      }
      var pixelData = pixels ? emscriptenWebGLGetTexPixelData(type, format, width, height, pixels, 0) : null;
      GLctx.texSubImage2D(target, level, xoffset, yoffset, width, height, format, type, pixelData);
    };
  var _glTexSubImage2D = _emscripten_glTexSubImage2D;
  var _emscripten_glTexSubImage3D = (target, level, xoffset, yoffset, zoffset, width, height, depth, format, type, pixels) => {
      if (GLctx.currentPixelUnpackBufferBinding) {
        GLctx.texSubImage3D(target, level, xoffset, yoffset, zoffset, width, height, depth, format, type, pixels);
      } else if (pixels) {
        var heap = heapObjectForWebGLType(type);
        GLctx.texSubImage3D(target, level, xoffset, yoffset, zoffset, width, height, depth, format, type, heap, toTypedArrayIndex(pixels, heap));
      } else {
        GLctx.texSubImage3D(target, level, xoffset, yoffset, zoffset, width, height, depth, format, type, null);
      }
    };
  var _glTexSubImage3D = _emscripten_glTexSubImage3D;
  var _emscripten_glTransformFeedbackVaryings = (program, count, varyings, bufferMode) => {
      program = GL.programs[program];
      var vars = [];
      for (var i = 0; i < count; i++)
        vars.push(UTF8ToString(HEAP32[(((varyings)+(i*4))>>2)]));
      GLctx.transformFeedbackVaryings(program, vars, bufferMode);
    };
  var _glTransformFeedbackVaryings = _emscripten_glTransformFeedbackVaryings;
  var _emscripten_glTranslated = (x, y, z) => {
      GLImmediate.matricesModified = true;
      GLImmediate.matrixVersion[GLImmediate.currentMatrix] = (GLImmediate.matrixVersion[GLImmediate.currentMatrix] + 1)|0;
      GLImmediate.matrixLib.mat4.translate(GLImmediate.matrix[GLImmediate.currentMatrix], [x, y, z]);
    };
  var _glTranslatef = _emscripten_glTranslated;
  var _emscripten_glUniform1f = (location, v0) => {
      GLctx.uniform1f(webglGetUniformLocation(location), v0);
    };
  var _glUniform1f = _emscripten_glUniform1f;
  var _emscripten_glUniform1fv = (location, count, value) => {
      count && GLctx.uniform1fv(webglGetUniformLocation(location), HEAPF32, ((value)>>2), count);
    };
  var _glUniform1fv = _emscripten_glUniform1fv;
  var _emscripten_glUniform1i = (location, v0) => {
      GLctx.uniform1i(webglGetUniformLocation(location), v0);
    };
  var _glUniform1i = _emscripten_glUniform1i;
  var _emscripten_glUniform1iv = (location, count, value) => {
      count && GLctx.uniform1iv(webglGetUniformLocation(location), HEAP32, ((value)>>2), count);
    };
  var _glUniform1iv = _emscripten_glUniform1iv;
  var _emscripten_glUniform1ui = (location, v0) => {
      GLctx.uniform1ui(webglGetUniformLocation(location), v0);
    };
  var _glUniform1ui = _emscripten_glUniform1ui;
  var _emscripten_glUniform1uiv = (location, count, value) => {
      count && GLctx.uniform1uiv(webglGetUniformLocation(location), HEAPU32, ((value)>>2), count);
    };
  var _glUniform1uiv = _emscripten_glUniform1uiv;
  var _emscripten_glUniform2f = (location, v0, v1) => {
      GLctx.uniform2f(webglGetUniformLocation(location), v0, v1);
    };
  var _glUniform2f = _emscripten_glUniform2f;
  var _emscripten_glUniform2fv = (location, count, value) => {
      count && GLctx.uniform2fv(webglGetUniformLocation(location), HEAPF32, ((value)>>2), count*2);
    };
  var _glUniform2fv = _emscripten_glUniform2fv;
  var _emscripten_glUniform2i = (location, v0, v1) => {
      GLctx.uniform2i(webglGetUniformLocation(location), v0, v1);
    };
  var _glUniform2i = _emscripten_glUniform2i;
  var _emscripten_glUniform2iv = (location, count, value) => {
      count && GLctx.uniform2iv(webglGetUniformLocation(location), HEAP32, ((value)>>2), count*2);
    };
  var _glUniform2iv = _emscripten_glUniform2iv;
  var _emscripten_glUniform2ui = (location, v0, v1) => {
      GLctx.uniform2ui(webglGetUniformLocation(location), v0, v1);
    };
  var _glUniform2ui = _emscripten_glUniform2ui;
  var _emscripten_glUniform2uiv = (location, count, value) => {
      count && GLctx.uniform2uiv(webglGetUniformLocation(location), HEAPU32, ((value)>>2), count*2);
    };
  var _glUniform2uiv = _emscripten_glUniform2uiv;
  var _emscripten_glUniform3f = (location, v0, v1, v2) => {
      GLctx.uniform3f(webglGetUniformLocation(location), v0, v1, v2);
    };
  var _glUniform3f = _emscripten_glUniform3f;
  var _emscripten_glUniform3fv = (location, count, value) => {
      count && GLctx.uniform3fv(webglGetUniformLocation(location), HEAPF32, ((value)>>2), count*3);
    };
  var _glUniform3fv = _emscripten_glUniform3fv;
  var _emscripten_glUniform3i = (location, v0, v1, v2) => {
      GLctx.uniform3i(webglGetUniformLocation(location), v0, v1, v2);
    };
  var _glUniform3i = _emscripten_glUniform3i;
  var _emscripten_glUniform3iv = (location, count, value) => {
      count && GLctx.uniform3iv(webglGetUniformLocation(location), HEAP32, ((value)>>2), count*3);
    };
  var _glUniform3iv = _emscripten_glUniform3iv;
  var _emscripten_glUniform3ui = (location, v0, v1, v2) => {
      GLctx.uniform3ui(webglGetUniformLocation(location), v0, v1, v2);
    };
  var _glUniform3ui = _emscripten_glUniform3ui;
  var _emscripten_glUniform3uiv = (location, count, value) => {
      count && GLctx.uniform3uiv(webglGetUniformLocation(location), HEAPU32, ((value)>>2), count*3);
    };
  var _glUniform3uiv = _emscripten_glUniform3uiv;
  var _emscripten_glUniform4f = (location, v0, v1, v2, v3) => {
      GLctx.uniform4f(webglGetUniformLocation(location), v0, v1, v2, v3);
    };
  var _glUniform4f = _emscripten_glUniform4f;
  var _emscripten_glUniform4fv = (location, count, value) => {
      count && GLctx.uniform4fv(webglGetUniformLocation(location), HEAPF32, ((value)>>2), count*4);
    };
  var _glUniform4fv = _emscripten_glUniform4fv;
  var _emscripten_glUniform4i = (location, v0, v1, v2, v3) => {
      GLctx.uniform4i(webglGetUniformLocation(location), v0, v1, v2, v3);
    };
  var _glUniform4i = _emscripten_glUniform4i;
  var _emscripten_glUniform4iv = (location, count, value) => {
      count && GLctx.uniform4iv(webglGetUniformLocation(location), HEAP32, ((value)>>2), count*4);
    };
  var _glUniform4iv = _emscripten_glUniform4iv;
  var _emscripten_glUniform4ui = (location, v0, v1, v2, v3) => {
      GLctx.uniform4ui(webglGetUniformLocation(location), v0, v1, v2, v3);
    };
  var _glUniform4ui = _emscripten_glUniform4ui;
  var _emscripten_glUniform4uiv = (location, count, value) => {
      count && GLctx.uniform4uiv(webglGetUniformLocation(location), HEAPU32, ((value)>>2), count*4);
    };
  var _glUniform4uiv = _emscripten_glUniform4uiv;
  var _emscripten_glUniformBlockBinding = (program, uniformBlockIndex, uniformBlockBinding) => {
      program = GL.programs[program];
      GLctx.uniformBlockBinding(program, uniformBlockIndex, uniformBlockBinding);
    };
  var _glUniformBlockBinding = _emscripten_glUniformBlockBinding;
  var _emscripten_glUniformMatrix2fv = (location, count, transpose, value) => {
      count && GLctx.uniformMatrix2fv(webglGetUniformLocation(location), !!transpose, HEAPF32, ((value)>>2), count*4);
    };
  var _glUniformMatrix2fv = _emscripten_glUniformMatrix2fv;
  var _emscripten_glUniformMatrix2x3fv = (location, count, transpose, value) => {
      count && GLctx.uniformMatrix2x3fv(webglGetUniformLocation(location), !!transpose, HEAPF32, ((value)>>2), count*6);
    };
  var _glUniformMatrix2x3fv = _emscripten_glUniformMatrix2x3fv;
  var _emscripten_glUniformMatrix2x4fv = (location, count, transpose, value) => {
      count && GLctx.uniformMatrix2x4fv(webglGetUniformLocation(location), !!transpose, HEAPF32, ((value)>>2), count*8);
    };
  var _glUniformMatrix2x4fv = _emscripten_glUniformMatrix2x4fv;
  var _emscripten_glUniformMatrix3fv = (location, count, transpose, value) => {
      count && GLctx.uniformMatrix3fv(webglGetUniformLocation(location), !!transpose, HEAPF32, ((value)>>2), count*9);
    };
  var _glUniformMatrix3fv = _emscripten_glUniformMatrix3fv;
  var _emscripten_glUniformMatrix3x2fv = (location, count, transpose, value) => {
      count && GLctx.uniformMatrix3x2fv(webglGetUniformLocation(location), !!transpose, HEAPF32, ((value)>>2), count*6);
    };
  var _glUniformMatrix3x2fv = _emscripten_glUniformMatrix3x2fv;
  var _emscripten_glUniformMatrix3x4fv = (location, count, transpose, value) => {
      count && GLctx.uniformMatrix3x4fv(webglGetUniformLocation(location), !!transpose, HEAPF32, ((value)>>2), count*12);
    };
  var _glUniformMatrix3x4fv = _emscripten_glUniformMatrix3x4fv;
  var _emscripten_glUniformMatrix4fv = (location, count, transpose, value) => {
      count && GLctx.uniformMatrix4fv(webglGetUniformLocation(location), !!transpose, HEAPF32, ((value)>>2), count*16);
    };
  var _glUniformMatrix4fv = _emscripten_glUniformMatrix4fv;
  var _emscripten_glUniformMatrix4x2fv = (location, count, transpose, value) => {
      count && GLctx.uniformMatrix4x2fv(webglGetUniformLocation(location), !!transpose, HEAPF32, ((value)>>2), count*8);
    };
  var _glUniformMatrix4x2fv = _emscripten_glUniformMatrix4x2fv;
  var _emscripten_glUniformMatrix4x3fv = (location, count, transpose, value) => {
      count && GLctx.uniformMatrix4x3fv(webglGetUniformLocation(location), !!transpose, HEAPF32, ((value)>>2), count*12);
    };
  var _glUniformMatrix4x3fv = _emscripten_glUniformMatrix4x3fv;
  var _emscripten_glValidateProgram = (program) => {
      GLctx.validateProgram(GL.programs[program]);
    };
  var _glValidateProgram = _emscripten_glValidateProgram;
  var _emscripten_glVertexAttrib1f = (x0, x1) => GLctx.vertexAttrib1f(x0, x1);
  var _glVertexAttrib1f = _emscripten_glVertexAttrib1f;
  var _emscripten_glVertexAttrib1fv = (index, v) => {
      GLctx.vertexAttrib1f(index, HEAPF32[v>>2]);
    };
  var _glVertexAttrib1fv = _emscripten_glVertexAttrib1fv;
  var _emscripten_glVertexAttrib2f = (x0, x1, x2) => GLctx.vertexAttrib2f(x0, x1, x2);
  var _glVertexAttrib2f = _emscripten_glVertexAttrib2f;
  var _emscripten_glVertexAttrib2fv = (index, v) => {
      GLctx.vertexAttrib2f(index, HEAPF32[v>>2], HEAPF32[v+4>>2]);
    };
  var _glVertexAttrib2fv = _emscripten_glVertexAttrib2fv;
  var _emscripten_glVertexAttrib3f = (x0, x1, x2, x3) => GLctx.vertexAttrib3f(x0, x1, x2, x3);
  var _glVertexAttrib3f = _emscripten_glVertexAttrib3f;
  var _emscripten_glVertexAttrib3fv = (index, v) => {
      GLctx.vertexAttrib3f(index, HEAPF32[v>>2], HEAPF32[v+4>>2], HEAPF32[v+8>>2]);
    };
  var _glVertexAttrib3fv = _emscripten_glVertexAttrib3fv;
  var _emscripten_glVertexAttrib4f = (x0, x1, x2, x3, x4) => GLctx.vertexAttrib4f(x0, x1, x2, x3, x4);
  var _glVertexAttrib4f = _emscripten_glVertexAttrib4f;
  var _emscripten_glVertexAttrib4fv = (index, v) => {
      GLctx.vertexAttrib4f(index, HEAPF32[v>>2], HEAPF32[v+4>>2], HEAPF32[v+8>>2], HEAPF32[v+12>>2]);
    };
  var _glVertexAttrib4fv = _emscripten_glVertexAttrib4fv;
  var _emscripten_glVertexAttribDivisor = (index, divisor) => {
      GLctx.vertexAttribDivisor(index, divisor);
    };
  var _glVertexAttribDivisor = _emscripten_glVertexAttribDivisor;
  var _emscripten_glVertexAttribI4i = (x0, x1, x2, x3, x4) => GLctx.vertexAttribI4i(x0, x1, x2, x3, x4);
  var _glVertexAttribI4i = _emscripten_glVertexAttribI4i;
  var _emscripten_glVertexAttribI4iv = (index, v) => {
      GLctx.vertexAttribI4i(index, HEAP32[v>>2], HEAP32[v+4>>2], HEAP32[v+8>>2], HEAP32[v+12>>2]);
    };
  var _glVertexAttribI4iv = _emscripten_glVertexAttribI4iv;
  var _emscripten_glVertexAttribI4ui = (x0, x1, x2, x3, x4) => GLctx.vertexAttribI4ui(x0, x1, x2, x3, x4);
  var _glVertexAttribI4ui = _emscripten_glVertexAttribI4ui;
  var _emscripten_glVertexAttribI4uiv = (index, v) => {
      GLctx.vertexAttribI4ui(index, HEAPU32[v>>2], HEAPU32[v+4>>2], HEAPU32[v+8>>2], HEAPU32[v+12>>2]);
    };
  var _glVertexAttribI4uiv = _emscripten_glVertexAttribI4uiv;
  var _emscripten_glVertexAttribIPointer = (index, size, type, stride, ptr) => {
      GLctx.vertexAttribIPointer(index, size, type, stride, ptr);
    };
  var _glVertexAttribIPointer = _emscripten_glVertexAttribIPointer;
  var _emscripten_glVertexPointer = (size, type, stride, pointer) => {
      GLImmediate.setClientAttribute(GLImmediate.VERTEX, size, type, stride, pointer);
      if (GLctx.currentArrayBufferBinding) {
        GLctx.vertexAttribPointer(GLImmediate.VERTEX, size, type, false, stride, pointer);
      }
    };
  var _glVertexPointer = _emscripten_glVertexPointer;
  var _emscripten_glViewport = (x0, x1, x2, x3) => GLctx.viewport(x0, x1, x2, x3);
  var _glViewport = _emscripten_glViewport;
  var _emscripten_glWaitSync = (sync, flags, timeout) => {
      timeout = Number(timeout);
      GLctx.waitSync(GL.syncs[sync], flags, timeout);
    };
  var _glWaitSync = _emscripten_glWaitSync;
  var getCFunc = (ident) => {
      var func = Module['_' + ident];
      return func;
    };
  var writeArrayToMemory = (array, buffer) => {
      HEAP8.set(array, buffer);
    };
  var stackAlloc = (sz) => __emscripten_stack_alloc(sz);
  var stringToUTF8OnStack = (str) => {
      var size = lengthBytesUTF8(str) + 1;
      var ret = stackAlloc(size);
      stringToUTF8(str, ret, size);
      return ret;
    };
  var stackSave = () => _emscripten_stack_get_current();
  var stackRestore = (val) => __emscripten_stack_restore(val);
  var ccall = (ident, returnType, argTypes, args, opts) => {
      var toC = {
        'string': (str) => {
          var ret = 0;
          if (str !== null && str !== undefined && str !== 0) {
            ret = stringToUTF8OnStack(str);
          }
          return ret;
        },
        'array': (arr) => {
          var ret = stackAlloc(arr.length);
          writeArrayToMemory(arr, ret);
          return ret;
        }
      };
      function convertReturnValue(ret) {
        if (returnType === 'string') {
          return UTF8ToString(ret);
        }
        if (returnType === 'boolean') return Boolean(ret);
        return ret;
      }
      var func = getCFunc(ident);
      var cArgs = [];
      var stack = 0;
      if (args) {
        for (var i = 0; i < args.length; i++) {
          var converter = toC[argTypes[i]];
          if (converter) {
            if (stack === 0) stack = stackSave();
            cArgs[i] = converter(args[i]);
          } else {
            cArgs[i] = args[i];
          }
        }
      }
      var ret = func(...cArgs);
      function onDone(ret) {
        if (stack !== 0) stackRestore(stack);
        return convertReturnValue(ret);
      }
      ret = onDone(ret);
      return ret;
    };
  var cwrap = (ident, returnType, argTypes, opts) => {
      var numericArgs = !argTypes || argTypes.every((type) => type === 'number' || type === 'boolean');
      var numericRet = returnType !== 'string';
      if (numericRet && numericArgs && !opts) {
        return getCFunc(ident);
      }
      return (...args) => ccall(ident, returnType, argTypes, args, opts);
    };
  var FS_createPath = (...args) => FS.createPath(...args);
  var FS_unlink = (...args) => FS.unlink(...args);
  var FS_createLazyFile = (...args) => FS.createLazyFile(...args);
  var FS_createDevice = (...args) => FS.createDevice(...args);
  FS.createPreloadedFile = FS_createPreloadedFile;
  FS.preloadFile = FS_preloadFile;
  FS.staticInit();;
      Module['requestAnimationFrame'] = MainLoop.requestAnimationFrame;
      Module['pauseMainLoop'] = MainLoop.pause;
      Module['resumeMainLoop'] = MainLoop.resume;
      MainLoop.init();;
      registerPreMainLoop(() => GL.newRenderingFrameStarted());
    ;
for (let i = 0; i < 32; ++i) tempFixedLengthArray.push(new Array(i));;
 var _emscripten_glDrawArrays; var _emscripten_glDrawElements; var _emscripten_glActiveTexture; var _emscripten_glEnable; var _emscripten_glDisable; var _emscripten_glTexEnvf; var _emscripten_glTexEnvi; var _emscripten_glTexEnvfv; var _emscripten_glGetIntegerv; var _emscripten_glIsEnabled; var _emscripten_glGetBooleanv; var _emscripten_glGetString; var _emscripten_glCreateShader; var _emscripten_glShaderSource; var _emscripten_glCompileShader; var _emscripten_glAttachShader; var _emscripten_glDetachShader; var _emscripten_glUseProgram; var _emscripten_glDeleteProgram; var _emscripten_glBindAttribLocation; var _emscripten_glLinkProgram; var _emscripten_glBindBuffer; var _emscripten_glGetFloatv; var _emscripten_glHint; var _emscripten_glEnableVertexAttribArray; var _emscripten_glDisableVertexAttribArray; var _emscripten_glVertexAttribPointer; var _glTexEnvf; var _glTexEnvi; var _glTexEnvfv; var _glGetTexEnviv; var _glGetTexEnvfv;GLEmulation.init();;
GLImmediate.setupFuncs(); Browser.moduleContextCreatedCallbacks.push(() => GLImmediate.init());;
{
  if (Module['noExitRuntime']) noExitRuntime = Module['noExitRuntime'];
if (Module['preloadPlugins']) preloadPlugins = Module['preloadPlugins'];
if (Module['print']) out = Module['print'];
if (Module['printErr']) err = Module['printErr'];
if (Module['wasmBinary']) wasmBinary = Module['wasmBinary'];
  if (Module['arguments']) arguments_ = Module['arguments'];
  if (Module['thisProgram']) thisProgram = Module['thisProgram'];
  if (Module['preInit']) {
    if (typeof Module['preInit'] == 'function') Module['preInit'] = [Module['preInit']];
    while (Module['preInit'].length > 0) {
      Module['preInit'].shift()();
    }
  }
}
  Module['addRunDependency'] = addRunDependency;
  Module['removeRunDependency'] = removeRunDependency;
  Module['ccall'] = ccall;
  Module['cwrap'] = cwrap;
  Module['FS_preloadFile'] = FS_preloadFile;
  Module['FS_unlink'] = FS_unlink;
  Module['FS_createPath'] = FS_createPath;
  Module['FS_createDevice'] = FS_createDevice;
  Module['FS'] = FS;
  Module['FS_createDataFile'] = FS_createDataFile;
  Module['FS_createLazyFile'] = FS_createLazyFile;
var ASM_CONSTS = {
  12165040: () => { Browser.useWebGL = true; GLImmediate.init(); },
 12165089: () => { FS.mkdir('/persist'); FS.mount(IDBFS, {}, '/persist'); FS.syncfs(true, function (err) { if (err) console.error(err); ccall('arecomp_start', 'void', [], []); }); }
};
function audio_need() {return Module.wmwAudioNeed?Module.wmwAudioNeed():0;}
function audio_config(rate) {if(Module.wmwAudioConfig)Module.wmwAudioConfig(rate);}
function audio_push(p,n) {if(Module.wmwAudioPush)Module.wmwAudioPush(p,n);}
var _arecomp_dump_recent,
  _arecomp_frame_count,
  _wmw_frame_count,
  _arecomp_input_pointer,
  _arecomp_input_key,
  _arecomp_resize,
  _arecomp_start,
  _main,
  _malloc,
  _wmw_pause,
  __emscripten_stack_restore,
  __emscripten_stack_alloc,
  _emscripten_stack_get_current,
  memory,
  __indirect_function_table,
  wasmMemory,
  wasmTable;
function assignWasmExports(wasmExports) {
  _arecomp_dump_recent = Module['_arecomp_dump_recent'] = wasmExports['arecomp_dump_recent'];
  _arecomp_frame_count = Module['_arecomp_frame_count'] = wasmExports['arecomp_frame_count'];
  _wmw_frame_count = Module['_wmw_frame_count'] = wasmExports['wmw_frame_count'];
  _arecomp_input_pointer = Module['_arecomp_input_pointer'] = wasmExports['arecomp_input_pointer'];
  _arecomp_input_key = Module['_arecomp_input_key'] = wasmExports['arecomp_input_key'];
  _arecomp_resize = Module['_arecomp_resize'] = wasmExports['arecomp_resize'];
  _arecomp_start = Module['_arecomp_start'] = wasmExports['arecomp_start'];
  _main = Module['_main'] = wasmExports['main'];
  _malloc = wasmExports['malloc'];
  _wmw_pause = Module['_wmw_pause'] = wasmExports['wmw_pause'];
  __emscripten_stack_restore = wasmExports['_emscripten_stack_restore'];
  __emscripten_stack_alloc = wasmExports['_emscripten_stack_alloc'];
  _emscripten_stack_get_current = wasmExports['emscripten_stack_get_current'];
  memory = wasmMemory = wasmExports['memory'];
  __indirect_function_table = wasmTable = wasmExports['__indirect_function_table'];
}
var wasmImports = {
  __syscall_chdir: ___syscall_chdir,
  __syscall_dup: ___syscall_dup,
  __syscall_dup3: ___syscall_dup3,
  __syscall_faccessat: ___syscall_faccessat,
  __syscall_fcntl64: ___syscall_fcntl64,
  __syscall_fstat64: ___syscall_fstat64,
  __syscall_ftruncate64: ___syscall_ftruncate64,
  __syscall_getcwd: ___syscall_getcwd,
  __syscall_getdents64: ___syscall_getdents64,
  __syscall_ioctl: ___syscall_ioctl,
  __syscall_lstat64: ___syscall_lstat64,
  __syscall_mkdirat: ___syscall_mkdirat,
  __syscall_newfstatat: ___syscall_newfstatat,
  __syscall_openat: ___syscall_openat,
  __syscall_poll: ___syscall_poll,
  __syscall_readlinkat: ___syscall_readlinkat,
  __syscall_renameat: ___syscall_renameat,
  __syscall_rmdir: ___syscall_rmdir,
  __syscall_stat64: ___syscall_stat64,
  __syscall_symlinkat: ___syscall_symlinkat,
  __syscall_unlinkat: ___syscall_unlinkat,
  _abort_js: __abort_js,
  _gmtime_js: __gmtime_js,
  _localtime_js: __localtime_js,
  _mktime_js: __mktime_js,
  _tzset_js: __tzset_js,
  ar_net_cancel: _ar_net_cancel,
  ar_net_result: _ar_net_result,
  ar_net_start: _ar_net_start,
  audio_config,
  audio_need,
  audio_push,
  clock_time_get: _clock_time_get,
  emscripten_asm_const_int: _emscripten_asm_const_int,
  emscripten_date_now: _emscripten_date_now,
  emscripten_get_canvas_element_size: _emscripten_get_canvas_element_size,
  emscripten_get_heap_max: _emscripten_get_heap_max,
  emscripten_get_now: _emscripten_get_now,
  emscripten_resize_heap: _emscripten_resize_heap,
  emscripten_runtime_keepalive_push: _emscripten_runtime_keepalive_push,
  emscripten_set_canvas_element_size: _emscripten_set_canvas_element_size,
  emscripten_set_main_loop: _emscripten_set_main_loop,
  emscripten_webgl_create_context: _emscripten_webgl_create_context,
  emscripten_webgl_make_context_current: _emscripten_webgl_make_context_current,
  environ_get: _environ_get,
  environ_sizes_get: _environ_sizes_get,
  exit: _exit,
  fd_close: _fd_close,
  fd_fdstat_get: _fd_fdstat_get,
  fd_pread: _fd_pread,
  fd_pwrite: _fd_pwrite,
  fd_read: _fd_read,
  fd_seek: _fd_seek,
  fd_write: _fd_write,
  glActiveTexture: _glActiveTexture,
  glAttachShader: _glAttachShader,
  glBeginQuery: _glBeginQuery,
  glBeginTransformFeedback: _glBeginTransformFeedback,
  glBindAttribLocation: _glBindAttribLocation,
  glBindBuffer: _glBindBuffer,
  glBindBufferBase: _glBindBufferBase,
  glBindBufferRange: _glBindBufferRange,
  glBindFramebuffer: _glBindFramebuffer,
  glBindRenderbuffer: _glBindRenderbuffer,
  glBindSampler: _glBindSampler,
  glBindTexture: _glBindTexture,
  glBindTransformFeedback: _glBindTransformFeedback,
  glBindVertexArray: _glBindVertexArray,
  glBlendColor: _glBlendColor,
  glBlendEquation: _glBlendEquation,
  glBlendEquationSeparate: _glBlendEquationSeparate,
  glBlendFunc: _glBlendFunc,
  glBlendFuncSeparate: _glBlendFuncSeparate,
  glBlitFramebuffer: _glBlitFramebuffer,
  glBufferData: _glBufferData,
  glBufferSubData: _glBufferSubData,
  glCheckFramebufferStatus: _glCheckFramebufferStatus,
  glClear: _glClear,
  glClearBufferfi: _glClearBufferfi,
  glClearBufferfv: _glClearBufferfv,
  glClearBufferiv: _glClearBufferiv,
  glClearBufferuiv: _glClearBufferuiv,
  glClearColor: _glClearColor,
  glClearDepthf: _glClearDepthf,
  glClearStencil: _glClearStencil,
  glClientActiveTexture: _glClientActiveTexture,
  glClientWaitSync: _glClientWaitSync,
  glColor4f: _glColor4f,
  glColorMask: _glColorMask,
  glColorPointer: _glColorPointer,
  glCompileShader: _glCompileShader,
  glCompressedTexImage2D: _glCompressedTexImage2D,
  glCompressedTexImage3D: _glCompressedTexImage3D,
  glCompressedTexSubImage2D: _glCompressedTexSubImage2D,
  glCompressedTexSubImage3D: _glCompressedTexSubImage3D,
  glCopyBufferSubData: _glCopyBufferSubData,
  glCopyTexImage2D: _glCopyTexImage2D,
  glCopyTexSubImage2D: _glCopyTexSubImage2D,
  glCopyTexSubImage3D: _glCopyTexSubImage3D,
  glCreateProgram: _glCreateProgram,
  glCreateShader: _glCreateShader,
  glCullFace: _glCullFace,
  glDeleteBuffers: _glDeleteBuffers,
  glDeleteFramebuffers: _glDeleteFramebuffers,
  glDeleteProgram: _glDeleteProgram,
  glDeleteQueries: _glDeleteQueries,
  glDeleteRenderbuffers: _glDeleteRenderbuffers,
  glDeleteSamplers: _glDeleteSamplers,
  glDeleteShader: _glDeleteShader,
  glDeleteSync: _glDeleteSync,
  glDeleteTextures: _glDeleteTextures,
  glDeleteTransformFeedbacks: _glDeleteTransformFeedbacks,
  glDeleteVertexArrays: _glDeleteVertexArrays,
  glDepthFunc: _glDepthFunc,
  glDepthMask: _glDepthMask,
  glDepthRangef: _glDepthRangef,
  glDetachShader: _glDetachShader,
  glDisable: _glDisable,
  glDisableClientState: _glDisableClientState,
  glDisableVertexAttribArray: _glDisableVertexAttribArray,
  glDrawArrays: _glDrawArrays,
  glDrawArraysInstanced: _glDrawArraysInstanced,
  glDrawBuffers: _glDrawBuffers,
  glDrawElements: _glDrawElements,
  glDrawElementsInstanced: _glDrawElementsInstanced,
  glDrawRangeElements: _glDrawRangeElements,
  glEnable: _glEnable,
  glEnableClientState: _glEnableClientState,
  glEnableVertexAttribArray: _glEnableVertexAttribArray,
  glEndQuery: _glEndQuery,
  glEndTransformFeedback: _glEndTransformFeedback,
  glFenceSync: _glFenceSync,
  glFinish: _glFinish,
  glFlush: _glFlush,
  glFramebufferRenderbuffer: _glFramebufferRenderbuffer,
  glFramebufferTexture2D: _glFramebufferTexture2D,
  glFramebufferTextureLayer: _glFramebufferTextureLayer,
  glFrontFace: _glFrontFace,
  glGenBuffers: _glGenBuffers,
  glGenFramebuffers: _glGenFramebuffers,
  glGenQueries: _glGenQueries,
  glGenRenderbuffers: _glGenRenderbuffers,
  glGenSamplers: _glGenSamplers,
  glGenTextures: _glGenTextures,
  glGenTransformFeedbacks: _glGenTransformFeedbacks,
  glGenVertexArrays: _glGenVertexArrays,
  glGenerateMipmap: _glGenerateMipmap,
  glGetActiveAttrib: _glGetActiveAttrib,
  glGetActiveUniform: _glGetActiveUniform,
  glGetActiveUniformBlockName: _glGetActiveUniformBlockName,
  glGetActiveUniformBlockiv: _glGetActiveUniformBlockiv,
  glGetActiveUniformsiv: _glGetActiveUniformsiv,
  glGetAttachedShaders: _glGetAttachedShaders,
  glGetAttribLocation: _glGetAttribLocation,
  glGetBooleanv: _glGetBooleanv,
  glGetBufferParameteri64v: _glGetBufferParameteri64v,
  glGetBufferParameteriv: _glGetBufferParameteriv,
  glGetError: _glGetError,
  glGetFloatv: _glGetFloatv,
  glGetFragDataLocation: _glGetFragDataLocation,
  glGetFramebufferAttachmentParameteriv: _glGetFramebufferAttachmentParameteriv,
  glGetInteger64i_v: _glGetInteger64i_v,
  glGetInteger64v: _glGetInteger64v,
  glGetIntegeri_v: _glGetIntegeri_v,
  glGetIntegerv: _glGetIntegerv,
  glGetInternalformativ: _glGetInternalformativ,
  glGetPointerv: _glGetPointerv,
  glGetProgramBinary: _glGetProgramBinary,
  glGetProgramInfoLog: _glGetProgramInfoLog,
  glGetProgramiv: _glGetProgramiv,
  glGetQueryObjectuiv: _glGetQueryObjectuiv,
  glGetQueryiv: _glGetQueryiv,
  glGetRenderbufferParameteriv: _glGetRenderbufferParameteriv,
  glGetSamplerParameterfv: _glGetSamplerParameterfv,
  glGetSamplerParameteriv: _glGetSamplerParameteriv,
  glGetShaderInfoLog: _glGetShaderInfoLog,
  glGetShaderPrecisionFormat: _glGetShaderPrecisionFormat,
  glGetShaderSource: _glGetShaderSource,
  glGetShaderiv: _glGetShaderiv,
  glGetString: _glGetString,
  glGetStringi: _glGetStringi,
  glGetSynciv: _glGetSynciv,
  glGetTexEnvfv: _glGetTexEnvfv,
  glGetTexEnviv: _glGetTexEnviv,
  glGetTexParameterfv: _glGetTexParameterfv,
  glGetTexParameteriv: _glGetTexParameteriv,
  glGetTransformFeedbackVarying: _glGetTransformFeedbackVarying,
  glGetUniformBlockIndex: _glGetUniformBlockIndex,
  glGetUniformIndices: _glGetUniformIndices,
  glGetUniformLocation: _glGetUniformLocation,
  glGetUniformfv: _glGetUniformfv,
  glGetUniformiv: _glGetUniformiv,
  glGetUniformuiv: _glGetUniformuiv,
  glGetVertexAttribIiv: _glGetVertexAttribIiv,
  glGetVertexAttribIuiv: _glGetVertexAttribIuiv,
  glGetVertexAttribPointerv: _glGetVertexAttribPointerv,
  glGetVertexAttribfv: _glGetVertexAttribfv,
  glGetVertexAttribiv: _glGetVertexAttribiv,
  glHint: _glHint,
  glInvalidateFramebuffer: _glInvalidateFramebuffer,
  glInvalidateSubFramebuffer: _glInvalidateSubFramebuffer,
  glIsBuffer: _glIsBuffer,
  glIsEnabled: _glIsEnabled,
  glIsFramebuffer: _glIsFramebuffer,
  glIsProgram: _glIsProgram,
  glIsQuery: _glIsQuery,
  glIsRenderbuffer: _glIsRenderbuffer,
  glIsSampler: _glIsSampler,
  glIsShader: _glIsShader,
  glIsSync: _glIsSync,
  glIsTexture: _glIsTexture,
  glIsTransformFeedback: _glIsTransformFeedback,
  glIsVertexArray: _glIsVertexArray,
  glLineWidth: _glLineWidth,
  glLinkProgram: _glLinkProgram,
  glLoadIdentity: _glLoadIdentity,
  glLoadMatrixf: _glLoadMatrixf,
  glMatrixMode: _glMatrixMode,
  glOrthof: _glOrthof,
  glPauseTransformFeedback: _glPauseTransformFeedback,
  glPixelStorei: _glPixelStorei,
  glPolygonOffset: _glPolygonOffset,
  glPopMatrix: _glPopMatrix,
  glProgramBinary: _glProgramBinary,
  glProgramParameteri: _glProgramParameteri,
  glPushMatrix: _glPushMatrix,
  glReadBuffer: _glReadBuffer,
  glReadPixels: _glReadPixels,
  glReleaseShaderCompiler: _glReleaseShaderCompiler,
  glRenderbufferStorage: _glRenderbufferStorage,
  glRenderbufferStorageMultisample: _glRenderbufferStorageMultisample,
  glResumeTransformFeedback: _glResumeTransformFeedback,
  glRotatef: _glRotatef,
  glSampleCoverage: _glSampleCoverage,
  glSamplerParameterf: _glSamplerParameterf,
  glSamplerParameterfv: _glSamplerParameterfv,
  glSamplerParameteri: _glSamplerParameteri,
  glSamplerParameteriv: _glSamplerParameteriv,
  glScalef: _glScalef,
  glScissor: _glScissor,
  glShaderBinary: _glShaderBinary,
  glShaderSource: _glShaderSource,
  glStencilFunc: _glStencilFunc,
  glStencilFuncSeparate: _glStencilFuncSeparate,
  glStencilMask: _glStencilMask,
  glStencilMaskSeparate: _glStencilMaskSeparate,
  glStencilOp: _glStencilOp,
  glStencilOpSeparate: _glStencilOpSeparate,
  glTexCoordPointer: _glTexCoordPointer,
  glTexEnvfv: _glTexEnvfv,
  glTexEnvi: _glTexEnvi,
  glTexImage2D: _glTexImage2D,
  glTexImage3D: _glTexImage3D,
  glTexParameterf: _glTexParameterf,
  glTexParameterfv: _glTexParameterfv,
  glTexParameteri: _glTexParameteri,
  glTexParameteriv: _glTexParameteriv,
  glTexStorage2D: _glTexStorage2D,
  glTexStorage3D: _glTexStorage3D,
  glTexSubImage2D: _glTexSubImage2D,
  glTexSubImage3D: _glTexSubImage3D,
  glTransformFeedbackVaryings: _glTransformFeedbackVaryings,
  glTranslatef: _glTranslatef,
  glUniform1f: _glUniform1f,
  glUniform1fv: _glUniform1fv,
  glUniform1i: _glUniform1i,
  glUniform1iv: _glUniform1iv,
  glUniform1ui: _glUniform1ui,
  glUniform1uiv: _glUniform1uiv,
  glUniform2f: _glUniform2f,
  glUniform2fv: _glUniform2fv,
  glUniform2i: _glUniform2i,
  glUniform2iv: _glUniform2iv,
  glUniform2ui: _glUniform2ui,
  glUniform2uiv: _glUniform2uiv,
  glUniform3f: _glUniform3f,
  glUniform3fv: _glUniform3fv,
  glUniform3i: _glUniform3i,
  glUniform3iv: _glUniform3iv,
  glUniform3ui: _glUniform3ui,
  glUniform3uiv: _glUniform3uiv,
  glUniform4f: _glUniform4f,
  glUniform4fv: _glUniform4fv,
  glUniform4i: _glUniform4i,
  glUniform4iv: _glUniform4iv,
  glUniform4ui: _glUniform4ui,
  glUniform4uiv: _glUniform4uiv,
  glUniformBlockBinding: _glUniformBlockBinding,
  glUniformMatrix2fv: _glUniformMatrix2fv,
  glUniformMatrix2x3fv: _glUniformMatrix2x3fv,
  glUniformMatrix2x4fv: _glUniformMatrix2x4fv,
  glUniformMatrix3fv: _glUniformMatrix3fv,
  glUniformMatrix3x2fv: _glUniformMatrix3x2fv,
  glUniformMatrix3x4fv: _glUniformMatrix3x4fv,
  glUniformMatrix4fv: _glUniformMatrix4fv,
  glUniformMatrix4x2fv: _glUniformMatrix4x2fv,
  glUniformMatrix4x3fv: _glUniformMatrix4x3fv,
  glUseProgram: _glUseProgram,
  glValidateProgram: _glValidateProgram,
  glVertexAttrib1f: _glVertexAttrib1f,
  glVertexAttrib1fv: _glVertexAttrib1fv,
  glVertexAttrib2f: _glVertexAttrib2f,
  glVertexAttrib2fv: _glVertexAttrib2fv,
  glVertexAttrib3f: _glVertexAttrib3f,
  glVertexAttrib3fv: _glVertexAttrib3fv,
  glVertexAttrib4f: _glVertexAttrib4f,
  glVertexAttrib4fv: _glVertexAttrib4fv,
  glVertexAttribDivisor: _glVertexAttribDivisor,
  glVertexAttribI4i: _glVertexAttribI4i,
  glVertexAttribI4iv: _glVertexAttribI4iv,
  glVertexAttribI4ui: _glVertexAttribI4ui,
  glVertexAttribI4uiv: _glVertexAttribI4uiv,
  glVertexAttribIPointer: _glVertexAttribIPointer,
  glVertexAttribPointer: _glVertexAttribPointer,
  glVertexPointer: _glVertexPointer,
  glViewport: _glViewport,
  glWaitSync: _glWaitSync
};
function callMain() {
  var entryFunction = _main;
  var argc = 0;
  var argv = 0;
  try {
    var ret = entryFunction(argc, argv);
    exitJS(ret,   true);
    return ret;
  } catch (e) {
    return handleException(e);
  }
}
function run() {
  if (runDependencies > 0) {
    dependenciesFulfilled = run;
    return;
  }
  preRun();
  if (runDependencies > 0) {
    dependenciesFulfilled = run;
    return;
  }
  function doRun() {
    Module['calledRun'] = true;
    if (ABORT) return;
    initRuntime();
    preMain();
    Module['onRuntimeInitialized']?.();
    var noInitialRun = Module['noInitialRun'] || false;
    if (!noInitialRun) callMain();
    postRun();
  }
  if (Module['setStatus']) {
    Module['setStatus']('Running...');
    setTimeout(() => {
      setTimeout(() => Module['setStatus'](''), 1);
      doRun();
    }, 1);
  } else
  {
    doRun();
  }
}
var wasmExports;
createWasm();
run();
