export function formatMessage(message, values = {}) {
  return message.replace(/\{([a-zA-Z][\w]*)\}/g, (token, key) => Object.hasOwn(values, key) ? String(values[key]) : token);
}

// keep names as they are
export function createTranslator(messages = {}) {
  const templates = Object.entries(messages).filter(([source]) => /\{[a-zA-Z][\w]*\}/.test(source)).map(([source, target]) => {
    const keys = [];
    const pattern = source.split(/(\{[a-zA-Z][\w]*\})/).map(part => {
      if (/^\{[a-zA-Z][\w]*\}$/.test(part)) { keys.push(part.slice(1, -1)); return '([\\s\\S]+?)'; }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');
    return { expression: new RegExp(`^${pattern}$`), keys, target };
  });
  return (source, values) => {
    if (Object.hasOwn(messages, source)) return formatMessage(messages[source], values);
    if (values) return formatMessage(source, values);
    for (const { expression, keys, target } of templates) {
      const match = source.match(expression);
      if (match) return formatMessage(target, Object.fromEntries(keys.map((key, index) => [key, match[index + 1]])));
    }
    return source;
  };
}

export function validateMessages(data, source) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid translation file');
  for (const key of Object.keys(source)) {
    if (typeof data[key] !== 'string' || !data[key].trim()) throw new Error(`Missing translation: ${key}`);
    const tokens = value => [...value.matchAll(/\{[a-zA-Z][\w]*\}/g)].map(match => match[0]).sort().join('|');
    if (tokens(key) !== tokens(data[key])) throw new Error(`Invalid translation placeholders: ${key}`);
  }
  return data;
}
