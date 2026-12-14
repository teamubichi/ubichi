function readIni(text) {
  const sections = [];
  let section;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = line.match(/^\[(.+)\]$/);
    if (heading) {
      section = { name: heading[1], values: new Map() };
      sections.push(section);
      continue;
    }
    const equals = line.indexOf('=');
    if (!section || equals < 1) continue;
    let value = line.slice(equals + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    section.values.set(line.slice(0, equals).trim(), value);
  }
  return sections;
}

function writeIni(sections) {
  return sections
    .map(({ name, values }) => {
      const lines = [...values].map(([key, value]) => {
        const text = String(value);
        if (text.includes('"') && text.includes("'")) return `${key}=${text}`;
        const quote = text.includes('"') ? "'" : '"';
        return `${key}=${quote}${text}${quote}`;
      });
      return `[${name}]\r\n${lines.join('\r\n')}\r\n`;
    })
    .join('');
}

export function decodePlayer(text) {
  if (text.startsWith('{')) return JSON.parse(text);
  if (!/^(?:[a-f\d]{2})+$/i.test(text)) throw new Error('This player could not be read');
  const bytes = Uint8Array.from(text.match(/../g), (hex) => parseInt(hex, 16));
  const view = new DataView(bytes.buffer);
  let offset = 0;
  const integer = () => {
    const value = view.getUint32(offset, true);
    offset += 4;
    return value;
  };
  const number = () => {
    const value = view.getFloat64(offset, true);
    offset += 8;
    return value;
  };
  const read = () => {
    const type = integer();
    if (type === 0) return number();
    if (type === 13) return Boolean(number());
    if (type === 5) return undefined;
    if (type === 1) {
      const length = integer();
      if (offset + length > bytes.length) throw new Error('Incomplete player data');
      const value = new TextDecoder().decode(bytes.subarray(offset, offset + length));
      offset += length;
      return value;
    }
    if (type === 2) {
      const length = integer();
      if (length > bytes.length) throw new Error('Invalid player data');
      return Array.from({ length }, read);
    }
    throw new Error('Unsupported player data');
  };
  if (integer() !== 403) throw new Error('Unsupported player format');
  const count = integer();
  if (count > bytes.length) throw new Error('Invalid player data');
  const player = Object.create(null);
  for (let index = 0; index < count; index++) player[read()] = read();
  return player;
}

export function encodePlayer(player) {
  const bytes = [];
  const integer = (value) => {
    const part = new Uint8Array(4);
    new DataView(part.buffer).setUint32(0, value, true);
    bytes.push(...part);
  };
  const number = (value) => {
    const part = new Uint8Array(8);
    new DataView(part.buffer).setFloat64(0, value, true);
    bytes.push(...part);
  };
  const write = (value) => {
    if (typeof value === 'number') {
      integer(0);
      number(value);
    } else if (typeof value === 'boolean') {
      integer(13);
      number(value ? 1 : 0);
    } else if (typeof value === 'string') {
      const part = new TextEncoder().encode(value);
      integer(1);
      integer(part.length);
      bytes.push(...part);
    } else if (Array.isArray(value)) {
      integer(2);
      integer(value.length);
      value.forEach(write);
    } else integer(5);
  };
  const entries = Object.entries(player);
  integer(403);
  integer(entries.length);
  for (const [key, value] of entries) {
    write(key);
    write(value);
  }
  return bytes
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function normalizeCode(value) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function applyPromo(text, promo, college) {
  const sections = readIni(text);
  const game = sections.find((section) => section.name === 'savegame');
  if (!game) throw new Error('Start and save a career first');
  let claims = sections.find((section) => section.name === 'ubichi');
  const code = normalizeCode(promo.code);
  if (claims?.values.has(code)) throw new Error('Already used on this save');
  let message;
  if (promo.credits) {
    const current = Number(game.values.get('coach_credit'));
    if (!game.values.has('coach_credit') || !Number.isFinite(current)) {
      throw new Error('This save has no coach credits');
    }
    if (
      !Number.isSafeInteger(promo.credits) ||
      promo.credits < 1 ||
      !Number.isSafeInteger(current + promo.credits)
    ) {
      throw new Error('Invalid credit reward');
    }
    game.values.set('coach_credit', String(current + promo.credits));
    message = `Added ${promo.credits.toLocaleString()} coach credits`;
  } else if (promo.player) {
    const count = Number(game.values.get('roster'));
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      throw new Error('Save a career with a roster first');
    }
    const roster = Array.from({ length: count }, (_, index) =>
      decodePlayer(game.values.get(`roster_${index}`) || ''),
    );
    const spec = promo.player;
    if (
      roster.some((player) => normalizeCode(`${player.fname} ${player.lname}`) === code)
    ) {
      throw new Error(`${spec.name} is already on this team`);
    }
    const template =
      roster.find((player) => player.position === spec.position) || roster[0];
    const player = structuredClone(template);
    const [fname, ...last] = spec.name.split(' ');
    Object.assign(player, spec.look, {
      fname,
      lname: last.join(' '),
      position: spec.position,
      age: college ? 18 : spec.age,
      attitude: 100,
      injury_week: 0,
      resting: 0,
      xp: 0,
      xp_gain: 0,
    });
    if (typeof player.condition === 'number') player.condition = 100;
    for (const stat of ['skill', 'speed', 'strength', 'stamina']) {
      player[stat] = 10;
      player[`max_${stat}`] = 10;
    }
    for (const key of Object.keys(player)) {
      if (/^(stat|season|career)_/.test(key) && typeof player[key] === 'number')
        player[key] = 0;
    }
    if (typeof player.uid === 'number')
      player.uid = Math.max(...roster.map((entry) => Number(entry.uid) || 0)) + 1;
    game.values.set(`roster_${count}`, encodePlayer(player));
    game.values.set('roster', String(count + 1));
    message = `${spec.name} joined with all stats at 10`;
  } else {
    throw new Error('This code has no reward');
  }
  if (!claims) {
    claims = { name: 'ubichi', values: new Map() };
    sections.push(claims);
  }
  claims.values.set(code, '1');
  return { text: writeIni(sections), message };
}
