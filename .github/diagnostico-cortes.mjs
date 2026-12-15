import { readdirSync, readFileSync, statSync } from 'node:fs';
const p = 'packages/renderer/.cache/locutor';
const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const falhas = readdirSync(`${p}/falhas`).sort();
let bytes = 0;
for (const f of falhas) bytes += statSync(`${p}/falhas/${f}`).size;
console.log(`FALHAS ${falhas.length} arquivos ${(bytes / 1e6).toFixed(0)} MB`);
for (const f of falhas.filter((x) => x.startsWith('2026-12-15'))) {
  const b = readFileSync(`${p}/falhas/${f}`);
  const canais = b.readUInt16LE(22), taxa = b.readUInt32LE(24);
  let o = 12; while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  o += 8;
  const q = Math.floor(taxa * 0.02), n = Math.floor((b.length - o) / (2 * canais * q));
  const e = []; let pico = 0;
  for (let k = 0; k < n; k++) {
    let s = 0;
    for (let i = 0; i < q; i++) { const v = b.readInt16LE(o + (k * q + i) * 2 * canais) / 32768; s += v * v; }
    e.push(Math.sqrt(s / q)); pico = Math.max(pico, e[k]);
  }
  // 1 dB por letra: A = -63 dB do pico ou menos, / = pico.
  console.log(`ENV ${f} ${e.map((x) => abc[Math.max(0, Math.min(63, Math.round(63 + 20 * Math.log10(Math.max(x, 1e-9) / pico))))]).join('')}`);
}
for (const f of readdirSync(p).filter((x) => x.endsWith('.wav'))) {
  const s = statSync(`${p}/${f}`);
  if (s.mtime.toISOString().startsWith('2026-12-15')) console.log(`OK ${s.mtime.toISOString()} ${f} ${((s.size - 44) / 4 / 48000).toFixed(2)}`);
}
