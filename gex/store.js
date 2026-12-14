export async function memory64StoreName(id) {
  const bytes = new TextEncoder().encode(String(id));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const key = Array.from(digest.subarray(0, 16), byte => byte.toString(16).padStart(2, '0')).join('');
  // The runtime accepts at most 64 ASCII letters, digits, dots, _ and -.
  return `ubichi-m64-7d49f9e1-${key}`;
}
