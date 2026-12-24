export const genres = {
  Action: 'megabonk cuphead castle-crashers your-only-move-is-hustle bpac isaac-rebirth hollow-knight ultrakill half-life pixel-gun-3d yandere-simulator nodebuster',
  Adventure: 'hiveswap-act-1 rain-world pikmin pikmin-2 chuchel henry-stickmin-collection octodad draw-a-stickman-epic escapists2 ting-wd oneshot-wme BATIM stanley terraria hollow-knight endacopia yume-nikki subnautica',
  Arcade: 'crossy-road nathanrun minion-rush smash-hit happy-wheels meccha-chameleon gilla',
  Horror: 'casualties-unknown simulacra ddlc ddlc-plus BATIM lethal mouthwashing miside omori endacopia baldis-plus yume-nikki granny granny-2 granny-3 raldis repo',
  Platformers: 'super-meat-boy geometry-dash geometry-dash-world geometry-dash-subzero geometry-dash-meltdown cuphead celeste hollow-knight rain-world terraria',
  Puzzles: 'portal candy-crush-saga flowfree wheres-my-water block-blast chuchel ting-wd oneshot-wme draw-a-stickman-epic nubby-s-number-factory',
  Racing: 'beach-buggy-racing-2 beach-buggy-racing shrek-kart beamng drive-mad hcr moto-x3m happy-wheels',
  Rhythm: 'pjsk beatblock fnf-vslice fnf-suicide-mouse geometry-dash geometry-dash-world geometry-dash-subzero geometry-dash-meltdown rhythia parappa-2 osu',
  RPG: 'pocket-mortys earthbound omori deltarune undertale stardew-valley castle-crashers',
  Shooters: 'pixel-gun-3d ultrakill half-life bpac isaac-rebirth megabonk',
  Simulation: 'township bitlife beamng my-talking-tom my-talking-tom-2 talking-john-dog msm octodad ksp rimworld needy-streamer-overload yandere-simulator stardew-valley wobbledogs plauge',
  Sports: 'just-volleyball retro-bowl retro-bowl-college 1-on-1-soccer',
  Strategy: 'the-battle-cats pikmin pikmin-2 btd6 escapists2 plauge amongus rimworld balatro township nodebuster retro-bowl retro-bowl-college',
  Story: 'hiveswap-act-1 simulacra henry-stickmin-collection ddlc ddlc-plus oneshot-wme mouthwashing stanley miside needy-streamer-overload omori class-of-09 class-of-09-re-up class-of-09-flip-side deltarune undertale earthbound',
  Survival: 'raft subnautica casualties-unknown rain-world lethal rimworld terraria repo granny granny-2 granny-3 megabonk bpac',
};
const groups = {
  'Geometry Dash': 'geometry-dash geometry-dash-world geometry-dash-subzero geometry-dash-meltdown',
  'Kart club': 'shrek-kart beach-buggy-racing-2 beach-buggy-racing',
  'Granny': 'granny granny-2 granny-3',
  'Small towns': 'stardew-valley township msm',
  "Class of '09": 'class-of-09 class-of-09-re-up class-of-09-flip-side',
  'One more run': 'megabonk bpac isaac-rebirth balatro',
  'Virtual pets': 'my-talking-tom my-talking-tom-2 talking-john-dog wobbledogs',
  'Off the rails': 'drive-mad moto-x3m hcr happy-wheels beamng',
  'Pikmin': 'pikmin pikmin-2',
  'Retro Bowl': 'retro-bowl retro-bowl-college',
  "Friday Night Funkin'": 'fnf-vslice fnf-suicide-mouse',
  'Doki Doki Literature Club': 'ddlc ddlc-plus',
  'Deep water': 'raft subnautica',
  'Underground': 'undertale deltarune earthbound omori',
  'Last shift': 'repo lethal amongus',
  'School escapes': 'baldis-plus raldis',
};
export const bundles = Object.entries(groups).map(([name, ids]) => ({
  id: 'bundle:' + name, name, games: ids.split(' '), builtIn: true,
}));
const tags = new Map();
for (const [name, ids] of Object.entries(genres)) {
  for (const id of ids.split(' ')) {
    if (!tags.has(id)) tags.set(id, []);
    tags.get(id).push(name);
  }
}
export const categories = id => tags.get(id) || [];
export function localDay(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}
function featureOrder(game) {
  let value = 0;
  for (const char of game.id) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}
function dailyOrder(games, day) {
  const order = [...games].sort((a, b) => featureOrder(a) - featureOrder(b));
  const start = day * 12 % order.length;
  return order.slice(start).concat(order.slice(0, start));
}
const starters = 'terraria beatblock beach-buggy-racing-2 undertale btd6 flowfree retro-bowl raft megabonk stanley granny osu'.split(' ');
export function discover(games, recent, favorites, day = localDay(), seen = new Map(), library = games, plays = new Map()) {
  const catalog = new Map(library.map(game => [game.id, game]));
  const resolve = ids => ids.map(id => catalog.get(id)).filter(Boolean);
  const history = resolve([...recent.keys()]).sort((a, b) => recent.get(b.id) - recent.get(a.id));
  const seeds = [...new Set([...history.slice(0, 12), ...resolve([...favorites])])];
  const rank = (sources, candidates) => {
    const scores = new Map();
    for (const [index, source] of sources.entries()) {
      const weight = (1 + Math.log2(plays.get(source.id) || 1)) * (favorites.has(source.id) ? 1.5 : 1) / (1 + index * .25);
      const similar = new Set(bundles.filter(item => item.games.includes(source.id)).flatMap(item => item.games));
      for (const game of candidates) {
        const matches = categories(game.id).filter(tag => categories(source.id).includes(tag)).length;
        const score = matches + (similar.has(game.id) ? 4 : 0);
        if (score) scores.set(game, (scores.get(game) || 0) + score * weight);
      }
    }
    return [...scores.keys()].sort((a, b) => scores.get(b) - scores.get(a));
  };
  const last = history[0];
  const matches = last ? rank([last], games.filter(game => !recent.has(game.id))) : [];
  const related = matches.filter((game, index) => index === 0 || index % 2 === 1).slice(0, 10);
  const daily = dailyOrder(games, day);
  const fresh = daily.filter(game => !recent.has(game.id) && !related.includes(game));
  const similar = history.slice(0, 4).map(game => rank([game], fresh));
  const played = [...new Set(Array.from({ length: 12 }, (_, index) => similar.map(list => list[index])).flat().filter(Boolean))];
  const featured = played.filter((_, index) => index % 3 !== 2).slice(0, 9);
  const picks = [...new Set([...featured, ...fresh.filter(game => !played.includes(game)), ...daily])].slice(0, 12);
  const used = new Set([...seeds, ...picks, ...history]);
  const pool = games.filter(game => !used.has(game) && !related.includes(game));
  const fallback = [...new Set([...history.slice().reverse(), ...seeds])].filter(game => games.includes(game) && game !== last && !picks.includes(game) && !related.includes(game));
  const ranked = rank(seeds, pool);
  const nearby = rank([...new Set([...ranked, ...featured, ...related])].slice(0, 16), pool);
  const candidates = ranked.length >= 32 ? ranked : [...new Set([...ranked, ...nearby, ...resolve(starters).filter(game => pool.includes(game)), ...pool])];
  if (candidates.length < 16) candidates.push(...fallback);
  candidates.sort((a, b) => (seen.get(a.id) || 0) - (seen.get(b.id) || 0));
  const suggested = candidates.slice(0, Math.min(14, Math.floor(candidates.length / 2) || 1));
  return { picks, last, related, suggested, more: candidates.slice(0, 30) };
}
