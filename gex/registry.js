export function mergeWineRegistry(source, edits) {
  if (!source.startsWith('WINE REGISTRY Version 2\n') && !source.startsWith('WINE REGISTRY Version 2\r\n'))
    throw new Error('Unsupported Wine registry format');
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const pending = new Map(edits.map(([key, values]) => [key.replaceAll('\\', '\\\\').toLowerCase(), { key, values }]));
  const headers = [...source.matchAll(/^\[([^\r\n]*)\][^\r\n]*(?:\r?\n|$)/gm)];
  let result = source.slice(0, headers[0]?.index ?? source.length);
  for (let i = 0; i < headers.length; i++) {
    const section = source.slice(headers[i].index, headers[i + 1]?.index ?? source.length);
    const edit = pending.get(headers[i][1].toLowerCase());
    if (!edit) { result += section; continue; }
    pending.delete(headers[i][1].toLowerCase());
    const values = new Map(edit.values.map(line => [valueName(line), line]));
    const lines = section.split(/\r?\n/), changed = [];
    for (let at = 0; at < lines.length; at++) {
      const name = valueName(lines[at]);
      if (!values.has(name)) { changed.push(lines[at]); continue; }
      while (lines[at].trimEnd().endsWith('\\') && at + 1 < lines.length) at++;
      if (!/=\s*-$/.test(values.get(name))) changed.push(values.get(name));
      values.delete(name);
    }
    let end = changed.length;
    while (end > 0 && changed[end - 1] === '') end--;
    changed.splice(end, 0, ...[...values.values()].filter(line => !/=\s*-$/.test(line)));
    result += changed.join(newline);
  }
  for (const { key, values } of pending.values()) {
    if (!result.endsWith(newline)) result += newline;
    if (!result.endsWith(newline + newline)) result += newline;
    result += `[${key.replaceAll('\\', '\\\\')}] 0\n${values.filter(line => !/=\s*-$/.test(line)).join('\n')}\n\n`.replaceAll('\n', newline);
  }
  return result;
}
function valueName(line) {
  return /^("(?:\\.|[^"\\])*")=/.exec(line)?.[1].toLowerCase();
}
export function wineRegistryEdits(registry) {
  const hives = { '/pfx/system.reg': [], '/pfx/user.reg': [] };
  let values;
  for (let line of registry.replace(/^\ufeff/, '').split(/\r?\n/)) {
    const key = /^\[HKEY_(LOCAL_MACHINE|CURRENT_USER)\\(.+)\]$/.exec(line);
    if (key) {
      values = [];
      hives[key[1] === 'LOCAL_MACHINE' ? '/pfx/system.reg' : '/pfx/user.reg'].push([key[2], values]);
    } else if (values && valueName(line)) {
      if (line.includes('=hex(7):')) {
        const [name, data] = line.split('=hex(7):');
        const text = new TextDecoder('utf-16le').decode(Uint8Array.from(data.split(','), byte => parseInt(byte, 16))).replace(/\0$/, '');
        line = `${name}=str(7):"${text.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\0', '\\0')}"`;
      }
      values.push(line);
    }
  }
  return hives;
}
