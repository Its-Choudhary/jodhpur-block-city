// The server master: one person, the owner of this server. He proves it with a long random key that only he has.
// The server knows just a fingerprint of the key (MASTER in wrangler.toml). The key cannot be worked out from it, so the fingerprint may be public.
// npm run master-key makes both.
export const SHAPE = /[A-Z0-9]{4,6}(?:-[A-Z0-9]{3,6}){3,}|[A-Z0-9]{5}(?:[ -]?[A-Z0-9]{5}){4}/i; // looks like a key, also with a typing mistake. A key has 25 letters and digits (125 bits)
export const plainKey = (s) => String(s || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
export async function fingerprint(key, what = 'master') { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('jodhpur-block-city ' + what + ' ' + (what === 'master' ? plainKey(key) : key))); return [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join(''); }
