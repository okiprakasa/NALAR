// Pemeriksa kebocoran rahasia. Hanya menampilkan lokasi, tidak pernah menampilkan nilai kunci.
//   node alat/cek-rahasia.mjs            berkas, hasil build, dan seluruh riwayat git
//   node alat/cek-rahasia.mjs --staged   hanya yang akan di-commit (dipakai hook)
// Kode keluar: 0 bersih, 1 ada rahasia, 2 pemeriksaan belum lengkap.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';

process.env.GIT_TERMINAL_PROMPT = '0';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 2 ** 30, timeout: a[0] === 'ls-remote' ? 20000 : 0, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const coba = (f, gagal) => { try { return f(); } catch { return gagal; } };
process.chdir(coba(() => git('rev-parse', '--show-toplevel'), '.'));

const R = 'RAHASIA', T = 'TINJAU';
const PUBLIK = '(?:VITE|NEXT_PUBLIC|REACT_APP|EXPO_PUBLIC|NUXT_PUBLIC|VUE_APP|GATSBY)_', GAWAT = 'SECRET|PRIVATE|PASSWORD|SANDI|SERVICE_ROLE|OPENAI|ANTHROPIC|CLAUDE|GEMINI|GROQ|RESEND';
const jwt = (m) => { const r = coba(() => JSON.parse(Buffer.from(m[0].split('.')[1], 'base64url')).role); return r === 'service_role' ? R : r === 'anon' ? null : T; };
const acak = (s) => { const n = {}; for (const c of s) n[c] = (n[c] || 0) + 1; return -Object.values(n).reduce((j, x) => j + (x / s.length) * Math.log2(x / s.length), 0); };
const POLA = [ // [jenis, pola, penilai opsional (cocok, isi, berkas) => RAHASIA | TINJAU | null]
  ['Kunci AI', /\b(?:sk-(?:(?:ant|proj|svcacct|admin|or)-[\w-]{20,}|[A-Za-z0-9]{32,})|gsk_[A-Za-z0-9]{40,}|hf_[A-Za-z0-9]{30,}|xai-[A-Za-z0-9]{40,}|r8_[A-Za-z0-9]{30,}|AQ\.[\w-]{40,})/g],
  ['Kunci Google AIza (boleh publik hanya bila khusus Firebase atau Maps)', /\bAIza[\w-]{35}/g, (m, t) => (/authDomain|firebase|maps\.googleapis/i.test(t) ? T : R)],
  ['Kunci pembayaran', /\b(?:[rs]k_(?:live|test)_[A-Za-z0-9]{16,}|whsec_[\w+/=]{20,}|(?:SB-)?Mid-server-[\w-]{10,}|xnd_(?:production|development)_[A-Za-z0-9]{20,})/g],
  ['Kunci rahasia Supabase', /\b(?:sb_secret_[\w-]{20,}|sbp_[a-f0-9]{40})/g],
  ['Token JWT (service_role atau tidak dikenal)', /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/g, jwt],
  ['Token GitHub, GitLab, npm, AWS, atau OAuth', /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{40,}|glpat-[\w-]{20,}|npm_[A-Za-z0-9]{36}|(?:AKIA|ASIA)[0-9A-Z]{16}\b|GOCSPX-[\w-]{20,})/g],
  ['Kunci email, bot, atau webhook', /\b(?:re_[A-Za-z0-9]{6,10}_[A-Za-z0-9]{18,}|SG\.[\w-]{20,}\.[\w-]{30,}|\d{8,10}:AA[\w-]{33}|xox[abeoprs]-[\w-]{10,}|hooks\.slack\.com\/services\/[\w/]{20,}|discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]{30,})/g],
  ['Kunci privat', /-----BEGIN [A-Z ]*PRIVATE KEY-----(?:\\n|\s)*[A-Za-z0-9+/=]{40,}/g],
  ['Alamat database berisi sandi', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?|amqps?|smtps?):\/\/[^\s:@/"'`]*:([^\s@/"'`$<{]{6,})@([^\s/"'`:?]+)/g, (m) => (/^127\./.test(m[2]) || !m[2].includes('.') || /contoh|example|password|sandi/i.test(m[1] + m[2]) ? null : R)],
  ['Variabel publik dipakai untuk rahasia', new RegExp(`\\b${PUBLIK}\\w*(?:${GAWAT})\\w*`, 'g'), (m, t, f) => (/\.(md|txt)$/i.test(f) || /_(URL|HOST|ENDPOINT|MODEL|ENABLED)$/.test(m[0]) ? null : R)],
  ['SDK AI dipanggil dari browser', /dangerouslyAllowBrowser["']?\s*[:=]\s*(?:true|!0)/g],
  ['Nilai mirip rahasia', /(?:passw(?:or)?d|sandi|secret|api[_-]?key|token)["']?\s*[:=]\s*["'`]([^"'`\s$<{]{16,})["'`]/gi, (m) => (/\d/.test(m[1]) && acak(m[1]) >= 3.6 && !/^(AIza|sb_publishable_|pk_|eyJ|https?:)/.test(m[1]) ? T : null)],
];
const BINER = /\.(png|jpe?g|gif|webp|avif|ico|pdf|mp[34]|m4a|wav|ogg|webm|mov|woff2?|ttf|otf|eot|zip|gz|tgz|br|wasm|glb|ktx2|docx|xlsx|pptx|sqlite|db)$/i;
const contohEnv = (f) => /(^|\/)\.env\.(example|sample|template|contoh)$/.test(f), berkasEnv = (f) => /(^|\/)\.env(\.|$)/.test(f) && !contohEnv(f);
const MAKS = 8e6, DAFTAR = 'alat/cek-rahasia.abaikan';
// Isi daftar: "<sidik> dicabut <tanggal>" hanya mengabaikan riwayat git; "<sidik> contoh <alasan>" mengabaikan di mana pun.
const abaikan = new Map(coba(() => readFileSync(DAFTAR, 'utf8'), '').split('\n').map((l) => l.trim().split(/\s+/).slice(0, 2)));
const sidik = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);
const temuan = new Map(), nilaiEnv = new Map(), besar = new Set(), kurang = [];

/** Nilai asli dari .env (atau dari lingkungan CI untuk nama di .env.example), untuk mencari salinannya. Tidak pernah ditampilkan. */
function bacaEnv(f, contoh) {
  for (const l of readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*?)\s*$/); if (!m) continue;
    const n = m[1], v = contoh ? process.env[n] || '' : m[2].replace(/^(["'])(.*)\1$/, '$2'), rahasia = /PASS|SANDI|SECRET|TOKEN|PRIVATE|KEY/i.test(n);
    if (v.length < (rahasia ? 8 : 16) || (new RegExp(`^${PUBLIK}`).test(n) && !rahasia)) continue;
    if (/^(https?:\/\/[^@]*|true|false|\d+)$/.test(v) || (/PUBLISHABLE|ANON|PUBLIC_KEY|SITE_KEY|FIREBASE|PROJECT|DOMAIN|_ID$|EMAIL|FROM|HOST/i.test(n) && !v.includes('@'))) continue;
    nilaiEnv.set(v, n);
  }
}
function catat(tingkat, jenis, nilai, tempat) {
  const s = sidik(nilai), x = temuan.get(s) || { tingkat, jenis: new Set(), s, di: new Set() };
  if (tingkat === R) x.tingkat = R; x.jenis.add(jenis); x.di.add(tempat); temuan.set(s, x);
}
function pindai(t, f, tempat) {
  const di = (i) => tempat(t.slice(0, i).split('\n').length);
  for (const [jenis, pola, nilai] of POLA) for (const m of t.matchAll(pola)) { const g = nilai ? nilai(m, t, f) : R; if (g) catat(g, jenis, m[1] || m[0], di(m.index)); }
  for (const [v, n] of nilaiEnv) { const i = t.indexOf(v); if (i !== -1) catat(R, `isi variabel ${n}`, v, di(i)); }
}
const teks = (b) => (b.subarray(0, 8000).includes(0) ? null : b.toString('utf8'));
function telusuri(d, hasil) {
  for (const e of readdirSync(d || '.', { withFileTypes: true })) {
    const p = d ? `${d}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!['.git', 'node_modules', '.venv'].includes(e.name) && !p.endsWith('.next/cache')) telusuri(p, hasil); } else if (e.isFile()) hasil.push(p);
  } return hasil;
}

const staged = process.argv.includes('--staged'), berkas = telusuri('', []), env = berkas.filter(berkasEnv);
let jumlah = 0, versi = 0, catatan = ''; env.forEach((f) => bacaEnv(f)); berkas.filter(contohEnv).forEach((f) => bacaEnv(f, true));
if (staged) {
  for (const f of git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z').split('\0').filter(Boolean)) {
    if (berkasEnv(f)) catat(R, 'Berkas .env ikut di-commit', f, f);
    const t = BINER.test(f) ? null : teks(execFileSync('git', ['show', `:${f}`], { maxBuffer: 2 ** 30 })); if (t !== null) pindai(t, f, (n) => `${f}:${n}`);
  }
} else {
  for (const f of berkas) {
    if (BINER.test(f) || berkasEnv(f)) continue; if (statSync(f).size > MAKS) { besar.add(f); continue; }
    const t = teks(readFileSync(f)); if (t !== null) { jumlah++; pindai(t, f, (n) => `${f}:${n}`); }
  }
  if (!coba(() => git('rev-parse', 'HEAD'))) kurang.push('belum ada riwayat git di folder ini.');
  else {
    if (git('rev-parse', '--is-shallow-repository') === 'true') kurang.push('riwayat git di sini terpotong. Jalankan: git fetch --unshallow origin "+refs/heads/*:refs/remotes/origin/*"');
    const ada = new Set(git('for-each-ref', '--format=%(refname)').split('\n').map((r) => r.replace(/^refs\/(heads|remotes\/origin)\//, '')));
    const jauh = coba(() => git('ls-remote', '--heads', 'origin').split('\n').filter(Boolean).map((l) => l.split('refs/heads/')[1]), null)?.filter((n) => !ada.has(n));
    if (!jauh) catatan = 'Catatan: daftar cabang di server tidak bisa dibaca, jadi cabang yang belum diunduh tidak ikut diperiksa.';
    else if (jauh.length) kurang.push(`cabang belum diunduh: ${jauh.join(', ')}. Jalankan: git fetch origin "+refs/heads/*:refs/remotes/origin/*"`);
    const jalur = new Map(git('rev-list', '--objects', '--all', '--reflog').split('\n').map((l) => [l.slice(0, 40), l.slice(41)]).filter(([, f]) => f));
    for (const [o, f] of jalur) if (berkasEnv(f)) catat(R, 'Berkas .env pernah masuk git', f, `${o} ${f}`);
    const calon = [...jalur.keys()].filter((o) => !BINER.test(jalur.get(o)));
    const blob = spawnSync('git', ['cat-file', '--batch-check'], { input: calon.join('\n'), encoding: 'utf8', maxBuffer: 2 ** 30 }).stdout.split('\n').map((l) => l.split(' ')).filter(([o, jenis, u]) => jenis === 'blob' && (+u <= MAKS || !besar.add(`${jalur.get(o)} (riwayat)`)));
    while (blob.length) { // bertahap, sekitar 64 MB sekali baca
      const grup = []; for (let b = 0; blob.length && b < 64e6 && grup.length < 1000;) { const [o, , u] = blob.pop(); grup.push(o); b += +u; }
      const k = spawnSync('git', ['cat-file', '--batch'], { input: grup.join('\n') + '\n', maxBuffer: 2 ** 30 }).stdout;
      for (let p = 0; p < k.length;) { const n = k.indexOf(10, p), [o, , u] = k.toString('utf8', p, n).split(' '), t = teks(k.subarray(n + 1, n + 1 + +u)); p = n + 2 + +u; if (t !== null) { versi++; pindai(t, jalur.get(o), () => `${o} ${jalur.get(o)}`); } }
    }
  }
  for (const f of env) if (spawnSync('git', ['check-ignore', '-q', f]).status === 1) catat(R, '.env belum diabaikan git', f, f);
}

const riwayat = (d) => /^[0-9a-f]{40} /.test(d);
function sebut(d) {
  if (!riwayat(d)) return d;
  const c = coba(() => git('log', '--all', '--reflog', '-m', '--topo-order', '--reverse', '--format=%h %as', `--find-object=${d.slice(0, 40)}`).split('\n')[0], ''), h = c.split(' ')[0];
  const b = h ? coba(() => git('for-each-ref', '--contains', h, '--format=%(refname:short)', 'refs/heads', 'refs/remotes'), '').split('\n').filter((x) => x && !/^origin(\/HEAD)?$/.test(x)) : [];
  return `riwayat git: ${d.slice(41)} (commit ${c || 'tidak dikenal'}; cabang ${b.slice(0, 3).join(', ') || '-'}${b.length > 3 ? ', dll.' : ''})`;
}
const lapor = [...temuan.values()].filter((x) => { const a = abaikan.get(x.s); if (a === 'dicabut') x.di.forEach((d) => riwayat(d) && x.di.delete(d)); return a !== 'contoh' && x.di.size; }).sort((a, b) => a.tingkat.localeCompare(b.tingkat)), n = lapor.filter((x) => x.tingkat === R).length;
const diam = !!process.env.GITHUB_ACTIONS; // log repo publik bisa dibaca siapa saja
if (diam && lapor.length) console.log('Rincian tidak ditampilkan di GitHub Actions. Jalankan pemeriksa ini di komputer atau Claude Code.');
for (const x of diam ? [] : lapor) {
  console.log(`${x.tingkat}  ${[...x.jenis].join('; ')}  [sidik ${x.s}]`);
  const di = [...x.di].sort((a, b) => riwayat(a) - riwayat(b)); di.slice(0, 6).forEach((d) => console.log(`    ${sebut(d)}`)); if (di.length > 6) console.log(`    dan ${di.length - 6} tempat lain`);
}
if (staged) { if (n) console.log(`\nCommit dibatalkan: ${n} rahasia ditemukan.`); process.exit(n ? 1 : 0); }
console.log(`\nDiperiksa: ${jumlah} berkas, ${versi} versi berkas di riwayat git, ${nilaiEnv.size} nilai dari .env.`);
if (besar.size) console.log(`Tidak diperiksa karena terlalu besar: ${[...besar].join(', ')}`);
if (catatan) console.log(catatan);
kurang.forEach((k) => console.log(`BELUM LENGKAP: ${k}`));
const lama = temuan.size - lapor.length;
console.log((n ? `HASIL: ${n} rahasia ditemukan.` : kurang.length ? 'HASIL: belum bisa dipastikan.' : `HASIL: tidak ada rahasia${lapor.length ? `, ${lapor.length} perlu ditinjau` : ''}.`) + (lama ? ` ${lama} temuan lama diabaikan sesuai ${DAFTAR}.` : ''));
process.exit(n ? 1 : kurang.length ? 2 : 0);
