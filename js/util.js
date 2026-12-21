// Small helpers. The hashes are real: what you crack in the game is a genuine MD5 or SHA-256.
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
const utf8 = s => unescape(encodeURIComponent(s));
const b64e = s => btoa(utf8(s));
const b64d = s => { const r = atob(s.replace(/\s/g, '')); try { return decodeURIComponent(escape(r)); } catch { return r; } };
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function md5(str) {
  const s = utf8(str), n = s.length, w = new Array(((n + 8 >> 6) + 1) * 16).fill(0);
  for (let i = 0; i < n; i++) w[i >> 2] |= s.charCodeAt(i) << (i % 4 * 8);
  w[n >> 2] |= 0x80 << (n % 4 * 8); w[w.length - 2] = n * 8;
  const S = [7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21], K = md5.K ||= Array.from({length:64}, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0);
  let a = 0x67452301, b = 0xefcdab89 | 0, c = 0x98badcfe | 0, d = 0x10325476;
  for (let o = 0; o < w.length; o += 16) {
    const A = a, B = b, C = c, D = d;
    for (let i = 0; i < 64; i++) {
      const r = i >> 4; let f, g;
      if (r === 0) { f = b & c | ~b & d; g = i; }
      else if (r === 1) { f = d & b | ~d & c; g = (5 * i + 1) % 16; }
      else if (r === 2) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = 7 * i % 16; }
      const x = a + f + K[i] + w[o + g] | 0, k = S[r * 4 + i % 4];
      a = d; d = c; c = b; b = b + (x << k | x >>> 32 - k) | 0;
    }
    a = a + A | 0; b = b + B | 0; c = c + C | 0; d = d + D | 0;
  }
  return [a, b, c, d].map(v => [0, 8, 16, 24].map(k => (v >>> k & 255).toString(16).padStart(2, '0')).join('')).join('');
}

function sha256(str) {
  const s = utf8(str), n = s.length, w = new Array(((n + 8 >> 6) + 1) * 16).fill(0);
  for (let i = 0; i < n; i++) w[i >> 2] |= s.charCodeAt(i) << (24 - i % 4 * 8);
  w[n >> 2] |= 0x80 << (24 - n % 4 * 8); w[w.length - 1] = n * 8;
  const P = []; for (let c = 2; P.length < 64; c++) if (P.every(p => c % p)) P.push(c);
  const fr = x => (x - Math.floor(x)) * 4294967296 | 0, K = P.map(p => fr(Math.cbrt(p)));
  let H = P.slice(0, 8).map(p => fr(Math.sqrt(p))); const R = (x, k) => x >>> k | x << 32 - k;
  for (let o = 0; o < w.length; o += 16) {
    const m = w.slice(o, o + 16); let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      if (i > 15) { const x = m[i - 15], y = m[i - 2]; m[i] = m[i - 16] + (R(x, 7) ^ R(x, 18) ^ x >>> 3) + m[i - 7] + (R(y, 17) ^ R(y, 19) ^ y >>> 10) | 0; }
      const t1 = h + (R(e, 6) ^ R(e, 11) ^ R(e, 25)) + (e & f ^ ~e & g) + K[i] + m[i] | 0;
      const t2 = (R(a, 2) ^ R(a, 13) ^ R(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
      h = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0;
    }
    H = H.map((v, i) => v + [a, b, c, d, e, f, g, h][i] | 0);
  }
  return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
