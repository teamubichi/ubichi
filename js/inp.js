const profiles = {
  'drive-mad':'Drive', hcr:'Drive', 'moto-x3m':'Race', 'happy-wheels':'Race',
  'fnf-vslice':'Rhythm', 'fnf-suicide-mouse':'Rhythm', osu:'Tap',
  celeste:'Celeste', 'hollow-knight':'Knight', cuphead:'Cuphead',
  omori:'Classic', undertale:'Classic', deltarune:'Classic', earthbound:'Classic',
  'isaac-rebirth':'Isaac', amongus:'Crew', gilla:'Run',
  granny:'Stealth', 'granny-2':'Stealth', 'granny-3':'Stealth',
  portal:'Shooter', 'half-life':'Shooter', BATIM:'Shooter', 'baldis-plus':'Baldi',
  terraria:'WASD', 'stardew-valley':'WASD', miside:'WASD', stanley:'WASD',
  'shrek-kart':'Race', 'crossy-road':'Arrows', '1-on-1-soccer':'Arrows',
  'vex':'Arrows', 'vex-2':'Arrows', 'vex-3':'Arrows', 'vex-3-xmas':'Arrows', 'vex-4':'Arrows', 'vex-5':'Arrows', 'vex-6':'Arrows', 'vex-7':'Arrows', 'vex-8':'Arrows', 'vex-challenges':'Arrows', 'learn-to-fly':'Arrows', 'learn-to-fly-2':'Arrows', 'learn-to-fly-3':'Arrows',
  'duck-life':'Arrows', 'duck-life-2':'Arrows', 'duck-life-3':'Arrows',
  'fireboy-and-watergirl':'Duo', 'fireboy-and-watergirl-2':'Duo', 'fireboy-and-watergirl-3':'Duo', 'fireboy-and-watergirl-4':'Duo',
  'run-1':'Runner', 'run-2':'Runner', 'run-3':'Runner', ovo:'Runner', 'ovo-2':'Runner', 'ovo-dimensions':'Runner', 'duck-life-4':'Runner', 'duck-life-space':'Runner', 'duck-life-battle':'Runner', 'duck-life-adventure':'Runner', 'duck-life-9':'Runner',
  hobo:'Brawl', 'hobo-2':'Brawl', 'hobo-3':'Brawl', 'hobo-4':'Brawl', 'hobo-5':'Brawl', 'hobo-6':'Brawl', 'hobo-7':'Brawl',
  'touhou-1':'Bullet', 'touhou-2':'Bullet', 'touhou-3':'Bullet', 'touhou-4':'Bullet', 'touhou-5':'Bullet',
  'pizza-tower':'Pizza', 'pizza-tower-scoutdigo':'Pizza',
  'rain-world':'Slugcat',
  'sonic-mania':'Mania',
  'sonic-robo-blast-2':'Robo',
  'mario-kart-double-dash':'Kart',
  'pikmin-2':'Pikmin',
  quake:'Quake', 'quake-2':'Quake', 'quake-3':'Quake',
  ultrakill:'Ultra',
  'time-shooter':'Aim', 'time-shooter-2':'Aim', 'time-shooter-3':'Aim', 'postal-2':'Aim',
  raft:'Survive', subnautica:'Survive', escapists2:'Survive', 'yandere-simulator':'Survive',
  'minecraft-1-12':'Blocks',
  lethal:'Loot', repo:'Loot', mouthwashing:'Loot', 'gang-beasts':'Loot',
  raldis:'Baldi',
  megabonk:'Slide',
  'dome-keeper':'Dome',
  'just-volleyball':'Volley',
  windowkill:'Move', 'madness-interactive':'Move', 'madness-project-nexus':'Move', 'madness-accelerant':'Move', 'madness-melee':'Move', 'fnaf-into-the-pit':'Move',
  'undertale-10th':'Classic', 'undertale-yellow':'Classic', 'touhou-mother':'Classic', 'oneshot-wme':'Classic', 'sonic-exe':'Classic', 'sonic-worlds-next':'Classic',
  'binding-of-isaac':'Isaac', 'isaac-eternal':'Isaac',
  'class-of-09-re-up':'Confirm', 'class-of-09-flip-side':'Confirm', 'pokemon-academy':'Confirm',
  beamng:'Race',
  ddlc:'Confirm', 'ddlc-plus':'Confirm', 'class-of-09':'Confirm',
};
export const nativeTouch = new Set(['undertale','deltarune','happy-wheels','crossy-road','gilla','moto-x3m','run-3','fireboy-and-watergirl','fireboy-and-watergirl-2','fireboy-and-watergirl-3','fireboy-and-watergirl-4']);
export function isMobileDevice() {
  return navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
export function jspiMissing() {
  return typeof globalThis.WebAssembly?.Suspending !== 'function' || typeof globalThis.WebAssembly?.promising !== 'function';
}
export function needsComputer() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
export function controlLayout(id) {
  return id.startsWith('geometry-dash') ? 'Jump' : profiles[id];
}
const mobile = new Set('papas-freezeria papas-burgeria papas-pizzeria papas-cheeseria papas-donuteria papas-bakeria riddle-school riddle-school-2 riddle-school-3 riddle-school-4 riddle-school-5 riddle-transfer riddle-transfer-2 impossible-quiz impossible-quiz-2 run-1 run-2 run-3 mario-party mario-party-2 mario-party-3 pokemon-red pokemon-blue pokemon-yellow pokemon-gold pokemon-silver pokemon-crystal pokemon-emerald pokemon-firered pokemon-stadium pokemon-stadium-2 sonic sonic-2 sonic-3 sonic-cd peggle minecraft-1-12 minecraft-pocket-edition undertale-yellow wall-kickers duck-life-9 vex-3 vex-3-xmas vex-4 vex-5 vex-6 vex-7 vex-8 vex-challenges fireboy-and-watergirl fireboy-and-watergirl-2 fireboy-and-watergirl-3 fireboy-and-watergirl-4 fnaf fnaf-2 fnaf-3 fnaf-4 fnaf-4-halloween fnaf-world fnaf-world-refreshed fnaf-sister-location fnaf-pizzeria-simulator ultimate-custom-night five-nights-at-candys five-nights-at-candys-2 five-nights-at-candys-3 learn-to-fly learn-to-fly-2 learn-to-fly-3 learn-to-fly-idle mario-kart-wii mario-kart-64 mario-kart-ds madness-combat-defense duck-life duck-life-2 duck-life-3 duck-life-4 duck-life-space duck-life-battle duck-life-adventure cookie-run-kingdom angry-birds-space angry-birds-rio angry-birds-seasons angry-birds angry-birds-slingshot-frenzy angry-birds-star-wars-ii angry-birds-star-wars animal-crossing pixel-gun-3d beach-buggy-racing-2 candy-crush-saga my-talking-tom-2 the-battle-cats township flowfree nathanrun simulacra beach-buggy-racing bitlife chuchel henry-stickmin-collection minion-rush my-talking-tom talking-john-dog wheres-my-water pocket-mortys retro-bowl retro-bowl-college smash-hit block-blast btd6 msm draw-a-stickman-epic bpac ting-wd plauge balatro'.split(' '));
const desktop = new Set('papas-freezeria papas-burgeria papas-pizzeria papas-cheeseria papas-donuteria papas-bakeria riddle-school riddle-school-2 riddle-school-3 riddle-school-4 riddle-school-5 riddle-transfer riddle-transfer-2 impossible-quiz impossible-quiz-2 binding-of-isaac isaac-eternal run-1 run-2 run-3 ovo ovo-2 ovo-dimensions time-shooter time-shooter-2 time-shooter-3 mario-party mario-party-2 mario-party-3 pokemon-red pokemon-blue pokemon-yellow pokemon-gold pokemon-silver pokemon-crystal pokemon-emerald pokemon-firered pokemon-stadium pokemon-stadium-2 pokemon-academy sonic sonic-2 sonic-3 sonic-cd sonic-4 sonic-mania sonic-worlds-next sonic-robo-blast-2 sonic-exe peggle peggle-deluxe peggle-extreme peggle-nights peggle-wow minecraft minecraft-1-12 minecraft-pocket-edition touhou-1 touhou-2 touhou-3 touhou-4 touhou-5 touhou-mother undertale-yellow undertale-10th pizza-tower pizza-tower-scoutdigo quake quake-2 quake-3 postal postal-2 slay-the-spire wall-kickers windowkill duck-life-9 vex vex-2 vex-3 vex-3-xmas vex-4 vex-5 vex-6 vex-7 vex-8 vex-challenges fireboy-and-watergirl fireboy-and-watergirl-2 fireboy-and-watergirl-3 fireboy-and-watergirl-4 fnaf fnaf-2 fnaf-3 fnaf-4 fnaf-4-halloween fnaf-world fnaf-world-refreshed fnaf-sister-location fnaf-pizzeria-simulator ultimate-custom-night fnaf-into-the-pit five-nights-at-candys five-nights-at-candys-2 five-nights-at-candys-3 five-nights-at-frickbears-3 five-nights-at-winstons hobo hobo-2 hobo-3 hobo-4 hobo-5 hobo-6 hobo-7 learn-to-fly learn-to-fly-2 learn-to-fly-3 learn-to-fly-idle mario-kart-64 mario-kart-double-dash mario-kart-ds mario-kart-wii mario-kart-7 animal-crossing-new-leaf madness-interactive madness-combat-defense madness-project-nexus madness-accelerant madness-ambulation madness-gemini madness-hydraulic madness-premeditation madness-retaliation madness-combat-hot-dogs madness-off-color madness-melee duck-life duck-life-2 duck-life-3 duck-life-4 duck-life-space duck-life-battle duck-life-adventure cookie-run-kingdom dome-keeper gang-beasts angry-birds-space angry-birds-rio angry-birds-seasons angry-birds angry-birds-slingshot-frenzy angry-birds-star-wars-ii angry-birds-star-wars choicer-voicer animal-crossing filestudio cemu beatblock hiveswap-act-1 casualties-unknown just-volleyball super-meat-boy raft subnautica ultrakill beamng pikmin pikmin-2 rain-world fnf-vslice drive-mad megabonk shrek-kart chuchel henry-stickmin-collection your-only-move-is-hustle octodad rhythia ddlc escapists2 bpac ting-wd plauge oneshot-wme ksp BATIM amongus cuphead lethal rimworld mouthwashing fnf-suicide-mouse stanley meccha-chameleon ddlc-plus balatro geometry-dash moto-x3m terraria miside nubby-s-number-factory 1-on-1-soccer celeste hollow-knight needy-streamer-overload omori class-of-09 yandere-simulator class-of-09-re-up class-of-09-flip-side isaac-rebirth castle-crashers deltarune endacopia baldis-plus yume-nikki half-life happy-wheels raldis repo stardew-valley undertale wobbledogs nodebuster parappa-2 portal osu'.split(' '));
export function matchesDevice(id, device) {
  if (device === 'mobile') return mobile.has(id) || nativeTouch.has(id) || Boolean(controlLayout(id));
  if (device === 'pc') return desktop.has(id);
  if (device === 'controller') return Boolean(controlLayout(id));
  return true;
}
