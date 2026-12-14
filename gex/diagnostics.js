export function isTranslationStatistics(message) {
  return /^\[gex\] (?:fjit: \d+ modules,|fjit so far:|dispatch slots: \d+% of the runtime space spent)/.test(message);
}
export function logMesaMessage(message) {
  const text = String(message);
  const informational = /^(?:gex-wgpu: (?:device limits|compute limits|fragment texture units|optional features|context requested|render target refused|negotiated desktop GL|context is|to \d|at or above|buffers written whole|shader compiled|depth cleared)|gexgl: context strings|gex-gl: glBufferData)/.test(text);
  (informational ? console.info : console.warn)('[mesa-gl]', text);
}
