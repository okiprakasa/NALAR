// =====================================================================
// ND Laporan Rapat: susun dari data, pratinjau HTML, dan ekspor .docx
// Format mengikuti contoh "ND Laporan Rapat" (A4, margin 2/2/2/2,5 cm,
// penomoran 1. / a. / 1), placeholder Nadine [@NomorND] & [@TanggalND]).
// =====================================================================
import { loadScript, tanggalToISO } from './docparse.js';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const tglPanjang = (iso) => {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return `${HARI[d.getDay()]}, ${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`;
};
const jam = (t) => (t ? String(t).slice(0, 5).replace(':', '.') : '');
const listJoin = (arr) => arr.length <= 1 ? arr.join('') : arr.length === 2 ? arr.join(' dan ') : arr.slice(0, -1).join(', ') + ', dan ' + arr.at(-1);
const lc = (s) => (s && /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s || '');

/** Susun laporan otomatis dari data rapat yang sudah dicatat (tanpa AI). */
export function reportFromData(D, settings = {}) {
  const { m, parts, agenda, props, pos, decs, acts, atts } = D;
  const inv = atts.find((a) => a.kind === 'undangan' && a.parsed)?.parsed || {};
  const pName = (id) => { const p = parts.find((x) => x.id === id); return p ? p.name + (p.position ? ` (${p.position})` : '') : ''; };
  const hadir = parts.filter((p) => ['hadir', 'daring', 'diwakilkan'].includes(p.attendance));
  const units = [...new Set(hadir.map((p) => p.organization).filter(Boolean))];
  const mode = m.mode === 'daring' ? 'secara daring melalui' : m.mode === 'hybrid' ? 'secara hibrida, bertempat di' : 'bertempat di';
  const butir = [];
  butir.push({ teks: `Telah dilaksanakan ${m.title} pada hari ${tglPanjang(m.meeting_date)} pukul ${jam(m.start_time) || '…'} WIB s.d. ${m.end_time ? jam(m.end_time) + ' WIB' : 'selesai'} ${mode} ${m.location || '…'}.`, sub: [] });
  butir.push({ teks: `Rapat dipimpin oleh ${m.chair || '…'}${units.length ? ` dan dihadiri oleh perwakilan ${listJoin(units)}` : hadir.length ? ` dan dihadiri oleh ${hadir.length} peserta` : ''}.`, sub: [] });
  if (m.objective || m.topic?.background) butir.push({ teks: m.objective || m.topic.background, sub: [] });
  if (agenda.length) {
    butir.push({
      teks: 'Pokok-pokok pembahasan dalam rapat yang dapat kami laporkan sebagai berikut:',
      sub: agenda.map((a) => ({
        judul: a.title, teks: '',
        poin: [
          ...(a.discussion ? a.discussion.split(/\n+/).map((s) => s.replace(/^[-•*]\s*/, '').trim()).filter(Boolean) : []),
          ...props.filter((p) => p.agenda_item_id === a.id).map((p) => {
            const ps = pos.filter((x) => x.proposal_id === p.id);
            const by = (k) => ps.filter((x) => x.position === k).map((x) => pName(x.participant_id));
            const parts2 = [by('setuju').length && `disetujui oleh ${listJoin(by('setuju'))}`, by('setuju_bersyarat').length && `disetujui bersyarat oleh ${listJoin(by('setuju_bersyarat'))}`, by('tidak_setuju').length && `tidak disetujui oleh ${listJoin(by('tidak_setuju'))}`].filter(Boolean);
            return `${pName(p.proposed_by)} mengusulkan ${lc(p.content.replace(/\.$/, ''))}${p.rationale ? ` dengan pertimbangan ${lc(p.rationale.replace(/\.$/, ''))}` : ''}${parts2.length ? `; usulan tersebut ${parts2.join(', ')}` : ''}.`;
          }),
        ],
      })),
    });
  }
  if (decs.length) {
    butir.push({
      teks: 'Kesimpulan rapat yang dapat kami sampaikan sebagai berikut:',
      sub: decs.map((d) => ({ judul: '', teks: `${d.content.replace(/\.$/, '')}${d.decided_by ? ` (diputuskan oleh ${pName(d.decided_by)})` : d.concluded_by ? ` (disimpulkan oleh ${pName(d.concluded_by)})` : ''}.`, poin: [] })),
    });
  }
  if (acts.length) {
    butir.push({
      teks: 'Terhadap hasil rapat tersebut, dapat kami sampaikan usulan tindak lanjut sebagai berikut:',
      sub: acts.map((a) => ({ judul: '', teks: `${a.task.replace(/\.$/, '')}${a.pic ? ` (PIC: ${a.pic}` : ''}${a.due_date ? `${a.pic ? ', ' : ' ('}tenggat ${new Date(a.due_date + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}${a.pic || a.due_date ? ')' : ''}.`, poin: [] })),
    });
  }
  const ref = inv.referensi || m.invitation_ref;
  const yth = settings.nd_yth || '';
  return {
    nd_nomor: '[@NomorND]', nd_tanggal: '[@TanggalND]',
    yth, dari: settings.nd_dari || inv.pengirim_jabatan || '',
    sifat: 'Segera', lampiran: '-',
    hal: `Laporan ${m.title}`,
    pembuka: ref ? `Sehubungan dengan ${ref}, dengan hormat kami laporkan hal-hal sebagai berikut:` : 'Dengan hormat kami laporkan hal-hal sebagai berikut:',
    butir,
    penutup: `Demikian disampaikan sebagai laporan. Mohon arahan ${yth ? 'Bapak/Ibu ' + yth.replace(/^Yth\.?\s*/i, '') : 'Bapak/Ibu'} lebih lanjut.`,
    ttd_jabatan: settings.nd_ttd_jabatan || '', ttd_nama: settings.nd_ttd_nama || '',
    lampiran_tabel: 'none', generated_by: 'data',
  };
}

// ---------------------------------------------------------------------
// Pratinjau HTML
// ---------------------------------------------------------------------
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => v != null && (k === 'class' ? (e.className = v) : e.setAttribute(k, v)));
  kids.flat(Infinity).forEach((k) => k != null && k !== false && e.append(k instanceof Node ? k : String(k)));
  return e;
};
const letter = (i) => String.fromCharCode(97 + (i % 26));

export function reportPreview(r, extras = {}) {
  const rows = [['Yth.', r.yth], ['Dari', r.dari], ['Sifat', r.sifat], ['Lampiran', r.lampiran], ['Hal', r.hal], ['Tanggal', r.nd_tanggal]];
  return el('div', { class: 'nd-doc' },
    el('div', { class: 'nd-title' }, 'NOTA DINAS'),
    el('div', { class: 'nd-center' }, `NOMOR ${r.nd_nomor || ''}`),
    el('table', { class: 'nd-head' }, rows.map(([k, v]) => el('tr', {}, el('td', {}, k), el('td', {}, ':'), el('td', {}, v || '')))),
    el('p', { class: 'nd-p' }, r.pembuka || ''),
    el('ol', { class: 'nd-l1' }, (r.butir || []).map((b) => el('li', {}, b.teks ? el('div', {}, b.teks) : null,
      b.sub?.length ? el('ol', { class: 'nd-l2' }, b.sub.map((s, i) => el('li', { 'data-n': letter(i) },
        s.judul ? el('div', {}, s.judul) : null, s.teks ? el('div', {}, s.teks) : null,
        s.poin?.length ? el('ol', { class: 'nd-l3' }, s.poin.map((p) => el('li', {}, p))) : null))) : null))),
    el('p', { class: 'nd-p' }, r.penutup || ''),
    el('div', { class: 'nd-sign' }, r.ttd_jabatan ? el('div', {}, r.ttd_jabatan) : null, el('div', { class: 'nd-gap' }), el('div', {}, 'Ditandatangani secara elektronik'), el('div', {}, r.ttd_nama || '')),
    extras.lampiran ? el('div', { class: 'nd-lamp' },
      el('div', { class: 'nd-center' }, 'LAMPIRAN'),
      el('div', { class: 'nd-center' }, `NOTA DINAS ${(r.ttd_jabatan || r.dari || '').toUpperCase()}`),
      el('div', { class: 'nd-center' }, `NOMOR ${r.nd_nomor}`), el('div', { class: 'nd-center' }, `TANGGAL ${r.nd_tanggal}`),
      el('div', { class: 'nd-center', style: 'font-weight:700;margin:8px 0' }, extras.lampiran.title.toUpperCase()),
      el('table', { class: 'nd-tbl' }, el('tr', {}, extras.lampiran.headers.map((h) => el('th', {}, h))),
        extras.lampiran.rows.map((row) => el('tr', {}, row.map((c) => el('td', {}, c)))))) : null);
}

// ---------------------------------------------------------------------
// Ekspor .docx (WordprocessingML via JSZip)
// ---------------------------------------------------------------------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const runs = (text, rPr = '') => String(text ?? '').split('\n').map((line, i) =>
  `${i ? '<w:r><w:br/></w:r>' : ''}<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(line)}</w:t></w:r>`).join('');
const para = (text, { jc = 'both', ind = '', num = null, before = 0, after = 60, bold = false, keep = false, pageBreak = false } = {}) =>
  `<w:p><w:pPr>${keep ? '<w:keepNext/>' : ''}${pageBreak ? '<w:pageBreakBefore/>' : ''}${num ? `<w:numPr><w:ilvl w:val="${num.lvl}"/><w:numId w:val="${num.id}"/></w:numPr>` : ''}<w:spacing w:before="${before}" w:after="${after}" w:line="276" w:lineRule="auto"/>${ind}<w:jc w:val="${jc}"/></w:pPr>${runs(text, bold ? '<w:b/>' : '')}</w:p>`;
const cell = (w, content, borders = '') => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${borders}</w:tcPr>${content}</w:tc>`;
const noBorders = '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders>';
const bottomBorder = '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="single" w:sz="8" w:space="0" w:color="000000"/><w:right w:val="nil"/></w:tcBorders>';

export async function reportDocx(r, extras = {}) {
  const JSZip = await loadScript('jszip', 'JSZip');
  const W = 9354; // lebar area tulis (A4 - margin)
  const body = [];
  body.push(para('NOTA DINAS', { jc: 'center', bold: true, after: 0 }));
  body.push(para(`NOMOR ${r.nd_nomor || ''}`, { jc: 'center', after: 240 }));
  const rows = [['Yth.', r.yth], ['Dari', r.dari], ['Sifat', r.sifat], ['Lampiran', r.lampiran], ['Hal', r.hal], ['Tanggal', r.nd_tanggal]];
  body.push(`<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="1203"/><w:gridCol w:w="364"/><w:gridCol w:w="${W - 1567}"/></w:tblGrid>` +
    rows.map(([k, v], i) => {
      const b = i === rows.length - 1 ? bottomBorder : noBorders;
      const p = (t) => para(t, { jc: 'left', after: i === rows.length - 1 ? 120 : 0 });
      return `<w:tr>${cell(1203, p(k), b)}${cell(364, p(':'), b)}${cell(W - 1567, para(v || '', { jc: 'both', after: i === rows.length - 1 ? 120 : 0 }), b)}</w:tr>`;
    }).join('') + '</w:tbl>');
  body.push(para(r.pembuka || '', { before: 240, ind: '<w:ind w:firstLine="567"/>' }));
  for (const b of r.butir || []) {
    body.push(para(b.teks || '', { num: { id: 1, lvl: 0 }, before: 60 }));
    for (const s of b.sub || []) {
      const head = [s.judul, s.judul && s.teks ? null : s.teks].filter(Boolean)[0] || '';
      body.push(para(head, { num: { id: 1, lvl: 1 } }));
      if (s.judul && s.teks) body.push(para(s.teks, { ind: '<w:ind w:left="720"/>' }));
      for (const p of s.poin || []) body.push(para(p, { num: { id: 1, lvl: 2 } }));
    }
  }
  body.push(para(r.penutup || '', { before: 120, ind: '<w:ind w:firstLine="567"/>' }));
  const signInd = '<w:ind w:left="5103"/>';
  body.push(para('', { after: 0 }));
  if (r.ttd_jabatan) body.push(para(r.ttd_jabatan, { jc: 'left', ind: signInd, after: 0, keep: true }));
  body.push(para('', { after: 0, keep: true })); body.push(para('', { after: 0, keep: true }));
  body.push(para('Ditandatangani secara elektronik', { jc: 'left', ind: signInd, after: 0, keep: true }));
  body.push(para('', { after: 0, keep: true }));
  body.push(para(r.ttd_nama || '', { jc: 'left', ind: signInd, after: 0 }));

  if (extras.lampiran) {
    const L = extras.lampiran;
    body.push(para('LAMPIRAN', { jc: 'left', pageBreak: true, after: 0, ind: '<w:ind w:left="4536"/>' }));
    body.push(para(`NOTA DINAS ${(r.ttd_jabatan || r.dari || '').toUpperCase()}`, { jc: 'left', after: 0, ind: '<w:ind w:left="4536"/>' }));
    body.push(para(`NOMOR ${r.nd_nomor}`, { jc: 'left', after: 0, ind: '<w:ind w:left="4536"/>' }));
    body.push(para(`TANGGAL ${r.nd_tanggal}`, { jc: 'left', after: 240, ind: '<w:ind w:left="4536"/>' }));
    body.push(para(L.title.toUpperCase(), { jc: 'center', bold: true, after: 200 }));
    const widths = L.widths || L.headers.map(() => Math.floor(W / L.headers.length));
    const tblBorders = '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="000000"/><w:left w:val="single" w:sz="4" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:color="000000"/><w:right w:val="single" w:sz="4" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:color="000000"/></w:tblBorders>';
    const small = (t, bold) => `<w:p><w:pPr><w:spacing w:before="20" w:after="20"/><w:jc w:val="${bold ? 'center' : 'left'}"/></w:pPr>${runs(t, `${bold ? '<w:b/>' : ''}<w:sz w:val="20"/>`)}</w:p>`;
    body.push(`<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/>${tblBorders}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>` +
      `<w:tr><w:trPr><w:tblHeader/></w:trPr>${L.headers.map((h, i) => `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="D9E2F3"/></w:tcPr>${small(h, true)}</w:tc>`).join('')}</w:tr>` +
      L.rows.map((row) => `<w:tr>${row.map((c, i) => `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/></w:tcPr>${small(c)}</w:tc>`).join('')}</w:tr>`).join('') + '</w:tbl>');
    body.push(para('', {}));
  }

  const sect = `<w:sectPr><w:headerReference w:type="default" r:id="rIdHdr"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1418" w:header="720" w:footer="720" w:gutter="0"/><w:titlePg/></w:sectPr>`;
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body.join('')}${sect}</w:body></w:document>`;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`;
  const lvl = (i, fmt, text, left) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${left}" w:hanging="360"/></w:pPr></w:lvl>`;
  const numberingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="multilevel"/>${lvl(0, 'decimal', '%1.', 360)}${lvl(1, 'lowerLetter', '%2.', 720)}${lvl(2, 'decimal', '%3)', 1080)}${lvl(3, 'lowerLetter', '%4)', 1440)}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
  const headerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t xml:space="preserve">- </w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>2</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r><w:r><w:t xml:space="preserve"> -</w:t></w:r></w:p></w:hdr>`;
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/></Relationships>`);
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(r.hal)}</dc:title><dc:creator>Meeting Journey</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`);
  zip.file('word/document.xml', documentXml);
  zip.file('word/styles.xml', stylesXml);
  zip.file('word/numbering.xml', numberingXml);
  zip.file('word/header1.xml', headerXml);
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

/** Tabel lampiran opsional */
export function lampiranTable(kind, D) {
  const pName = (id) => D.parts.find((x) => x.id === id)?.name || '-';
  if (kind === 'keputusan') return { title: `Rekapitulasi Keputusan ${D.m.title}`, headers: ['No.', 'Agenda', 'Keputusan / Kesimpulan', 'Diputuskan oleh'], widths: [600, 2300, 4554, 1900],
    rows: D.decs.map((d, i) => [String(i + 1), D.agenda.find((a) => a.id === d.agenda_item_id)?.title || '-', d.content, pName(d.decided_by || d.concluded_by)]) };
  if (kind === 'tindak_lanjut') return { title: `Daftar Tindak Lanjut ${D.m.title}`, headers: ['No.', 'Tindak Lanjut', 'PIC', 'Tenggat'], widths: [600, 5354, 2000, 1400],
    rows: D.acts.map((a, i) => [String(i + 1), a.task, a.pic || '-', a.due_date || '-']) };
  if (kind === 'peserta') return { title: `Daftar Peserta ${D.m.title}`, headers: ['No.', 'Nama', 'Jabatan', 'Unit / Instansi', 'Kehadiran'], widths: [600, 2600, 2400, 2354, 1400],
    rows: D.parts.map((p, i) => [String(i + 1), p.name, p.position || '-', p.organization || '-', p.attendance]) };
  return null;
}
export { tanggalToISO };
