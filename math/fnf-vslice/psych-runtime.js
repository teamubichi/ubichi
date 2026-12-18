(() => {
"use strict";
const songs = new Map();
let active;

// Each script has private globals. Only primitive values cross the Lua boundary.
function scriptVM(source, name, functions, globals) {
  const {lua:l,lauxlib:a,lualib:lib,to_luastring:str} = window.fengari;
  const L = a.luaL_newstate();
  const disabled = new Set();
  function push(value) {
    if (typeof value === "string") l.lua_pushstring(L,str(value));
    else if (typeof value === "number") l.lua_pushnumber(L,value);
    else if (typeof value === "boolean") l.lua_pushboolean(L,value);
    else l.lua_pushnil(L);
  }
  function set(key,value) { push(value); l.lua_setglobal(L,str(key)); }
  function invoke(key,args) {
    if (disabled.has(key)) return;
    l.lua_getglobal(L,str(key));
    if (!l.lua_isfunction(L,-1)) { l.lua_pop(L,1); disabled.add(key); return; }
    for (const arg of args) push(arg);
    if (l.lua_pcall(L,args.length,0,0)!==l.LUA_OK) {
      console.warn(name,key,l.lua_tojsstring(L,-1));
      disabled.add(key);
      l.lua_settop(L,0);
    }
  }
  try {
    a.luaL_requiref(L,str("_G"),lib.luaopen_base,1);
    l.lua_pop(L,1);
    for (const key of ["load","dofile","loadfile","collectgarbage","pcall","xpcall","print"]) set(key,null);
    for (const key of ["math","table","string"]) {
      a.luaL_requiref(L,str(key),lib["luaopen_"+key],1);
      l.lua_pop(L,1);
    }
    for (const [key,value] of Object.entries(globals)) set(key,value);
    for (const [key,fn] of Object.entries(functions)) {
      l.lua_pushjsfunction(L,state=>{
        const args=[];
        for(let i=1;i<=l.lua_gettop(state);i++){
          const type=l.lua_type(state,i);
          args.push(type===l.LUA_TNUMBER ? l.lua_tonumber(state,i) :
            type===l.LUA_TSTRING ? l.lua_tojsstring(state,i) :
            type===l.LUA_TBOOLEAN ? l.lua_toboolean(state,i) : null);
        }
        push(fn(...args));
        return 1;
      });
      l.lua_setglobal(L,str(key));
    }
    l.lua_sethook(L,state=>a.luaL_error(state,str("Script instruction limit")),l.LUA_MASKCOUNT,100000);
    const bytes=str(source);
    if(a.luaL_loadbufferx(L,bytes,bytes.length,str(name),str("t")) || l.lua_pcall(L,0,0,0))
      throw Error(l.lua_tojsstring(L,-1));
    return {invoke,set,dispose:()=>l.lua_close(L)};
  } catch(error) { l.lua_close(L); throw error; }
}

// Index Sparrow frames by their animation labels, independently of file names.
function skinFrames(xml) {
  const labels = new Map();
  for(const match of xml.matchAll(/<SubTexture\b[^>]*\bname=["']([^"']+)["']/gi)) {
    const prefix=match[1].replace(/\d{4}$/,"");
    labels.set(prefix.toLowerCase(),prefix);
  }
  return ["purple","blue","green","red"].map((color,i)=>{
    const dir=["left","down","up","right"][i];
    const splash=[...labels].filter(([name])=>name.startsWith("note splash "+color+" ")).map(([,prefix])=>prefix);
    return {color,static:labels.get("arrow"+dir),press:labels.get(dir+" press"),
      confirm:labels.get(dir+" confirm"),scroll:labels.has(color) ? labels.get(color)+"0" : labels.get(color+"0"),splash};
  });
}
const atlases=new Map();
function applySkin(sprite,asset,kind,direction) {
  if(!sprite || !asset) return;
  const api=window.VSliceMods;
  const skin=api.sprites[asset];
  if(!skin || !api.psychAtlas) return;
  const lanes=skin.lanes ||= skinFrames(skin.xml);
  const lane=lanes[direction];
  if(!lane) return;
  if(kind==="receptor" && !(lane.static && lane.press && lane.confirm)) return;
  if(kind==="note" && !lanes.every(x=>x.scroll)) return;
  if(kind==="splash" && !lanes.every(x=>x.splash.length)) return;
  let atlas=atlases.get(asset);
  if(!atlas) {
    atlas=api.psychAtlas(asset);
    if(!atlas) return;
    atlases.set(asset,atlas);
  }
  if(sprite.frames!==atlas) sprite.set_frames(atlas);
  const anim=sprite.animation;
  const add=(name,prefix,fps=24)=>anim.addByPrefix(name,prefix,fps,false);
  if(kind==="receptor") {
    add("static",lane.static); add("press",lane.press); add("confirm",lane.confirm);
    add("confirm-hold",lane.confirm);
    sprite.playAnimation("static",true);
  } else if(kind==="note") {
    for(const l of lanes) add(l.color+"Scroll",l.scroll);
    sprite.playNoteAnimation(direction);
  } else {
    lanes.forEach((l,i)=>l.splash.forEach((prefix,n)=>add("splash"+["LEFT","DOWN","UP","RIGHT"][i]+n,prefix)));
  }
}
function start(state,config) {
  const scripts=[], timers=new Map(), difficulty=state.currentDifficulty;
  const chart=config.charts[difficulty] || config.charts.normal || Object.values(config.charts)[0];
  let position=0, step=-1, next=0, section=-1, depth=0;
  const globals={songName:config.name,difficultyName:difficulty,curBeat:0,curStep:0,mustHitSection:false,
    screenWidth:1280,screenHeight:720,lowQuality:false,downscroll:false,Function_Continue:0,Function_Stop:1};
  function set(key,value) {
    if (globals[key]===value) return;
    globals[key]=value;
    for(const vm of scripts) vm.set(key,value);
  }
  function dispatch(key,...args) {
    if(depth>=5) return;
    depth++;
    try { for(const vm of scripts) vm.invoke(key,args); }
    finally { depth--; }
  }
  function target(tag) {
    const stage=state.currentStage;
    switch(tag) {
      case "boyfriend": case "bf": return stage?.getBoyfriend();
      case "dad": return stage?.getDad();
      case "gf": return stage?.getGirlfriend();
      case "camGame": return state.camGame;
      case "camHUD": return state.camHUD;
    }
  }
  const gameOver = new Map();
  const pending = Object.entries(chart.types).map(([key,[index,noteType]])=>{
    const [time,lane,side]=key.split(":").map(Number);
    return {index,texture:chart.texture,noteSplashTexture:chart.noteSplashTexture,strumTime:time,noteData:lane,mustPress:side===0,noteType};
  }).sort((a,b)=>a.strumTime-b.strumTime);
  const unsupported=new Set();
  const skinName=value=>config.skins?.[String(value).toLowerCase().replace(/\s+/g,"-").replace(/\.png$/,"")];
  const noteIndex=new Map(pending.map(item=>[item.strumTime+":"+item.noteData+":"+item.mustPress,item]));
  const splashes=new Map();
  function noteInfo(note,player) {
    return noteIndex.get(note.get_strumTime()+":"+note.direction+":"+player);
  }
  function skinNote(note,player) {
    const item=noteInfo(note,player);
    if(item?.texture || chart.texture) applySkin(note,skinName(item?.texture || chart.texture),"note",note.direction);
  }
  function group(name) {
    const player=state.playerStrumline, rival=state.opponentStrumline;
    const members=line=>line?.strumlineNotes?.group?.members||[];
    switch(name) {
      case "playerStrums": return members(player);
      case "opponentStrums": return members(rival);
      case "strumLineNotes": return [...members(rival),...members(player)];
      case "unspawnNotes": return pending;
      case "notes": return [player,rival].flatMap(line=>line?.notes?.group?.members||[]).filter(n=>n?.alive);
    }
  }
  function groupProperty(name,index,key,value) {
    const item=group(name)?.[index];
    if(!item) return null;
    if(key==="texture" || key==="noteSplashTexture") {
      const receptor=name.endsWith("Strums")||name==="strumLineNotes";
      const record=name==="notes" ? noteInfo(item,state.playerStrumline.notes.group.members.includes(item)) : item;
      if(!record) return null;
      if(typeof value==="string" && record[key]!==value) {
        record[key]=value;
        if(receptor) applySkin(item,skinName(value),"receptor",index%4);
        else if(key==="texture" && name==="notes") applySkin(item,skinName(value),"note",item.direction);
      }
      return record[key]||"";
    }
    if(name==="unspawnNotes" && ["mustPress","noteType","noteData","strumTime"].includes(key)) return item[key];
    if(name==="notes") {
      if(key==="mustPress") return state.playerStrumline.notes.group.members.includes(item);
      if(key==="strumTime") return item.get_strumTime();
      if(key==="noteData") return item.direction;
    }
    if(!["x","y","alpha","angle","visible"].includes(key)) {
      if(!unsupported.has(key)) console.warn("Unsupported Psych group property",key);
      unsupported.add(key);
      return null;
    }
    if(name==="unspawnNotes") return null;
    if(Number.isFinite(value)||typeof value==="boolean") {
      if(typeof item["set_"+key]==="function") item["set_"+key](value);
      else item[key]=value;
    }
    return item[key];
  }
  function classProperty(type,key,value) {
    if(String(type).split(".").pop().toLowerCase()!=="gameoversubstate") return null;
    if(value!==undefined) gameOver.set(key,value);
    return gameOver.get(key);
  }
  function sound(key) {
    const name=gameOver.get(key);
    if(!name) return null;
    const folder=key==="deathSoundName"?"sounds":"music";
    const path=folder+"/"+config.audioPrefix+"/"+String(name).toLowerCase().replace(/\s+/g,"-");
    return window.VSliceMods?.audio.has("assets/"+path+".mp3") ? path : null;
  }
  function property(path,value) {
    if(String(path).endsWith(".length")) return group(path.slice(0,-7))?.length;
    if(path==="health") {
      if(Number.isFinite(value)) state.health=Math.max(0,Math.min(2,value));
      return state.health;
    }
    const [tag,key,...rest]=String(path).split(".");
    const object=target(tag);
    if (!object) return null;
    if (key==="animation" && rest.join(".")==="curAnim.name")
      return object.getCurrentAnimation?.() || object.animation?.curAnim?.name || "idle";
    if(!["x","y","alpha","angle","visible","zoom"].includes(key)) return null;
    if(Number.isFinite(value) || typeof value==="boolean") {
      if(typeof object["set_"+key]==="function") object["set_"+key](value);
      else object[key]=value;
    }
    return object[key];
  }
  function triggerEvent(name,a="",b="") {
    if(String(name).toLowerCase()==="camera follow pos" && (a!=="" || b!==""))
      state.cameraFollowPoint?.setPosition(Number(a)||0,Number(b)||0);
    dispatch("onEvent",name,String(a),String(b));
  }
  const functions={
    getPropertyFromGroup:groupProperty,setPropertyFromGroup:groupProperty,
    getPropertyFromClass:classProperty,setPropertyFromClass:classProperty,
    getProperty:path=>property(path), setProperty:property,
    getSongPosition:()=>position,getHealth:()=>state.health,
    setHealth:v=>property("health",v),addHealth:v=>property("health",state.health+v),
    characterPlayAnim:(tag,anim,force)=>target(tag)?.playAnimation?.(anim,force),
    triggerEvent,debugPrint(){},close(){},
    runTimer(tag,seconds=1,loops=1) {
      if(timers.size<256 && Number.isFinite(seconds)) timers.set(tag,{seconds,left:seconds,loops,count:0});
    },
    cancelTimer:tag=>timers.delete(tag)
  };
  // Apply chart defaults first so a script can override individual lanes or notes.
  if (chart.texture) {
    for (const name of ["playerStrums","opponentStrums"]) {
      group(name).forEach((_,index)=>groupProperty(name,index,"texture",chart.texture));
    }
  }
  for (const [name,source] of Object.entries(config.scripts)) {
    try { scripts.push(scriptVM(source,name,functions,globals)); }
    catch(error) { console.warn("Psych script",name,error); }
  }
  dispatch("onCreate"); dispatch("onCreatePost"); dispatch("onSongStart");
  // Countdown notes can already be on screen when the song starts.
  for (const line of [state.playerStrumline,state.opponentStrumline]) {
    for (const note of line?.notes?.group?.members || []) {
      if (note?.alive) skinNote(note,line===state.playerStrumline);
    }
  }
  return {
    state,dispatch,sound,skinNote,
    skinSplash(sprite,direction,player) {applySkin(sprite,splashes.get(direction+":"+player),"splash",direction);},
    update(elapsed,conductor) {
      position=conductor.songPosition;
      const current=Math.floor(conductor.currentStep);
      if (current<step) { step=current-1; next=0; section=-1; while(chart.events[next]?.[0]<position) next++; }
      while (chart.sections[section+1]?.[0]<=current) {
        const [,hit,bpm]=chart.sections[++section];
        set("mustHitSection",hit); set("curSection",section); set("curBpm",bpm);
        set("crochet",60000/bpm); set("stepCrochet",15000/bpm);
        dispatch("onSectionHit");
      }
      if (step!==current) {
        const beat=Math.floor(current/4), previous=Math.floor(step/4);
        step=current;
        set("curStep",step); set("curBeat",beat);
        dispatch("onStepHit");
        if(previous!==beat) dispatch("onBeatHit");
      }
      while(chart.events[next]?.[0]<=position) {
        const [,commands]=chart.events[next++];
        for (const command of commands) triggerEvent(...command);
      }
      for(const [tag,timer] of timers) {
        timer.left-=elapsed;
        if(timer.left>0) continue;
        timer.left+=timer.seconds;
        timer.count++;
        if(timer.loops && timer.count>=timer.loops) timers.delete(tag);
        dispatch("onTimerCompleted",tag,timer.count,Math.max(0,timer.loops-timer.count));
      }
      dispatch("onUpdate",elapsed);
      dispatch("onUpdatePost",elapsed);
    },
    note(key,note) {
      const t=note.get_strumTime(), d=Number(note.direction)%4;
      const player=key!=="opponentNoteHit";
      splashes.set(d+":"+player,skinName(noteInfo(note,player)?.noteSplashTexture || chart.noteSplashTexture));
      const info=chart.types[t+":"+d+":"+(key==="opponentNoteHit"?1:0)];
      dispatch(key,info?.[0]??-1,d,info?.[1]||"",false);
    },
    stop() { dispatch("onDestroy"); for(const vm of scripts) vm.dispose(); }
  };
}
window.ubichiPsych={
  sound(key) { return active?.sound(key); },
  skinNote(note,player) { active?.skinNote(note,player); },
  skinSplash(sprite,direction,player) { active?.skinSplash(sprite,direction,player); },
  register(id,config) {songs.set(id,config);},
  start(state) {
    active?.stop(); active=null;
    const config=songs.get(state.currentSong?.id);
    if(config && window.fengari) active=start(state,config);
  },
  update(state,elapsed,conductor) {
    if(active?.state===state && !state.get_isGamePaused()) active.update(elapsed,conductor);
  },
  note(state,key,note) {if(active?.state===state) active.note(key,note);},
  stop(state) {if(active?.state===state){active.stop(); active=null;}}
};
})();
