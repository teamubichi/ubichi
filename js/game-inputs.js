const profiles = {
  'drive-mad':'Drive', hcr:'Drive', 'moto-x3m':'Race', 'happy-wheels':'Race',
  'fnf-vslice':'Rhythm', 'fnf-suicide-mouse':'Rhythm', osu:'Tap',
  celeste:'Celeste', 'hollow-knight':'Knight', cuphead:'Cuphead',
  omori:'Classic', undertale:'Classic', deltarune:'Classic', earthbound:'Classic',
  'isaac-rebirth':'Isaac', amongus:'Crew', gilla:'Run',
  granny:'Stealth', 'granny-2':'Stealth', 'granny-3':'Stealth',
  portal:'Shooter', 'half-life':'Shooter', BATIM:'Shooter', 'baldis-plus':'WASD',
  terraria:'WASD', 'stardew-valley':'WASD', miside:'WASD', stanley:'WASD',
  'shrek-kart':'Race', 'crossy-road':'Arrows', '1-on-1-soccer':'Arrows',
  ddlc:'Confirm', 'ddlc-plus':'Confirm', 'class-of-09':'Confirm',
};
export const nativeTouch = new Set(['undertale','deltarune','happy-wheels','crossy-road','gilla','moto-x3m']);
export function isMobileDevice() {
  return navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
export function controlLayout(id) {
  return id.startsWith('geometry-dash') ? 'Jump' : profiles[id];
}
const mobile = new Set('pixel-gun-3d beach-buggy-racing-2 candy-crush-saga my-talking-tom-2 the-battle-cats township flowfree nathanrun simulacra beach-buggy-racing bitlife chuchel henry-stickmin-collection minion-rush my-talking-tom talking-john-dog wheres-my-water pocket-mortys retro-bowl retro-bowl-college smash-hit block-blast btd6 msm draw-a-stickman-epic bpac ting-wd plauge balatro'.split(' '));
const desktop = new Set('beatblock hiveswap-act-1 casualties-unknown just-volleyball super-meat-boy raft subnautica ultrakill beamng pikmin pikmin-2 rain-world fnf-vslice drive-mad megabonk shrek-kart chuchel henry-stickmin-collection your-only-move-is-hustle octodad rhythia ddlc escapists2 bpac ting-wd plauge oneshot-wme ksp BATIM amongus cuphead lethal rimworld mouthwashing fnf-suicide-mouse stanley meccha-chameleon ddlc-plus balatro geometry-dash moto-x3m terraria miside nubby-s-number-factory 1-on-1-soccer celeste hollow-knight needy-streamer-overload omori class-of-09 yandere-simulator class-of-09-re-up class-of-09-flip-side isaac-rebirth castle-crashers deltarune endacopia baldis-plus yume-nikki half-life happy-wheels raldis repo stardew-valley undertale wobbledogs nodebuster parappa-2 portal osu'.split(' '));
export function matchesDevice(id, device) {
  if (device === 'mobile') return mobile.has(id) || nativeTouch.has(id) || Boolean(controlLayout(id));
  if (device === 'pc') return desktop.has(id);
  if (device === 'controller') return Boolean(controlLayout(id));
  return true;
}
