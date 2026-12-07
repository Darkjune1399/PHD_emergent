// Client-side report generators (Excel via exceljs, PDF via jspdf + jspdf-autotable).
// Libraries are dynamically imported so they are only loaded when an admin downloads a report.

const ROLE_NAME = { super_admin: 'Super Admin', admin_pa: 'Admin PA', admin_kua: 'Admin KUA', admin_mudin: 'Admin Mudin' }
const LEVEL_ARGB = { Normal: 'FFD1FAE5', Ambang: 'FFFEF3C7', Abnormal: 'FFFEE2E2' }
const LEVEL_RGB = { Normal: [209, 250, 229], Ambang: [254, 243, 199], Abnormal: [254, 226, 226] }
const TEAL = [13, 148, 136]

export const fmtDT = d => (d ? new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-')
const fmtD = d => (d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : null)

export function periodText(meta) {
  const f = fmtD(meta?.period?.from); const t = fmtD(meta?.period?.to)
  if (!f && !t) return 'Semua waktu'
  if (f && t) return `${f} s.d. ${t}`
  return f ? `Sejak ${f}` : `Hingga ${t}`
}
export function regionText(meta) {
  const r = meta?.region || {}
  const parts = [r.kelurahan && `Kel./Desa ${r.kelurahan}`, r.kecamatan && `Kec. ${r.kecamatan}`, r.kota].filter(Boolean)
  return parts.length ? parts.join(', ') : meta?.scope || 'Seluruh wilayah'
}
function familyText(meta) {
  const f = meta?.family
  if (!f) return 'Semua keluarga'
  return `${f.name || '-'} (@${f.username || '-'})${f.alamat ? ` - ${f.alamat}` : ''}`
}
function otherFilterText(meta) {
  const parts = []
  if (meta?.instrument) parts.push(`Instrumen: ${meta.instrument}`)
  if (meta?.level) parts.push(`Kategori: ${meta.level}`)
  if (meta?.redFlag === 'yes') parts.push('Hanya Red Flag')
  if (meta?.redFlag === 'no') parts.push('Tanpa Red Flag')
  return parts.length ? parts.join('; ') : 'Tidak ada'
}
function metaRows(meta, count) {
  return [
    ['Periode', periodText(meta)],
    ['Wilayah', regionText(meta)],
    ['Keluarga', familyText(meta)],
    ['Filter lain', otherFilterText(meta)],
    ['Jumlah data', `${count} hasil asesmen${meta?.truncated ? ` (dibatasi ${meta.maxRows} data terbaru dari ${meta.totalMatched})` : ''}`],
    ['Dibuat oleh', `${meta?.generatedBy?.name || '-'} (${ROLE_NAME[meta?.generatedBy?.role] || meta?.generatedBy?.role || '-'})`],
    ['Tanggal dibuat', fmtDT(meta?.generatedAt)],
  ]
}
const pct = (n, t) => (t ? `${((n / t) * 100).toFixed(1)}%` : '0%')
const regionOf = x => [x.kelurahan, x.kecamatan, x.kota].filter(Boolean).join(', ') || '-'
const scoreOf = x => (x.score != null ? `${x.score}${x.scoreMax ? ` / ${x.scoreMax}` : ''}` : '-')
function fileStamp() {
  const d = new Date(); const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`
}
function fileBase(meta) {
  const tag = meta?.family ? `Keluarga_${(meta.family.name || meta.family.username || '').replace(/[^A-Za-z0-9]+/g, '_')}` : (meta?.region?.kelurahan || meta?.region?.kecamatan || meta?.region?.kota || (meta?.scope !== 'Seluruh wilayah' ? meta?.scope : '') || 'Semua').replace(/[^A-Za-z0-9]+/g, '_')
  return `Laporan_Asesmen_PHD_${tag}_${fileStamp()}`
}
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// ======================= EXCEL =======================
export async function downloadExcel(report, sections) {
  const mod = await import('exceljs')
  const ExcelJS = mod.default || mod
  const wb = new ExcelJS.Workbook()
  wb.creator = 'PHD - Psychological Health Detector'; wb.created = new Date()
  const items = report.items || []
  const s = report.summary || {}
  const headStyle = row => {
    row.eachCell(c => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D9488' } }
      c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
      c.border = { bottom: { style: 'thin', color: { argb: 'FF0F766E' } } }
    })
    row.height = 22
  }
  const levelFill = (cell, level) => { if (LEVEL_ARGB[level]) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LEVEL_ARGB[level] } } }

  if (sections.summary) {
    const ws = wb.addWorksheet('Ringkasan')
    ws.columns = [{ width: 28 }, { width: 22 }, { width: 22 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 12 }]
    ws.mergeCells('A1:H1'); ws.getCell('A1').value = 'LAPORAN HASIL ASESMEN KESEHATAN PSIKOLOGIS'
    ws.getCell('A1').font = { bold: true, size: 15, color: { argb: 'FF0F766E' } }
    ws.mergeCells('A2:H2'); ws.getCell('A2').value = 'PHD - Psychological Health Detector'; ws.getCell('A2').font = { italic: true, color: { argb: 'FF64748B' } }
    let r = 4
    metaRows(report.meta, items.length).forEach(([k, v]) => { ws.getCell(`A${r}`).value = k; ws.getCell(`A${r}`).font = { bold: true }; ws.mergeCells(`B${r}:H${r}`); ws.getCell(`B${r}`).value = v; r++ })
    r++
    ws.getCell(`A${r}`).value = 'Ringkasan per Kategori'; ws.getCell(`A${r}`).font = { bold: true, size: 12 }; r++
    headStyle(ws.addRow(['Kategori', 'Jumlah', 'Persentase'])); r++
    ;[['Total hasil asesmen', s.total, ''], ['Normal', s.Normal, pct(s.Normal, s.total)], ['Ambang / Ringan-Sedang', s.Ambang, pct(s.Ambang, s.total)], ['Abnormal / Berat', s.Abnormal, pct(s.Abnormal, s.total)], ['Red Flag', s.redFlag, pct(s.redFlag, s.total)], ['Jumlah akun keluarga', s.accounts, ''], ['Jumlah orang diasesmen', s.people, '']].forEach(row => {
      const xr = ws.addRow(row); r++
      const lv = row[0].startsWith('Normal') ? 'Normal' : row[0].startsWith('Ambang') ? 'Ambang' : row[0].startsWith('Abnormal') || row[0] === 'Red Flag' ? 'Abnormal' : null
      if (lv) levelFill(xr.getCell(1), lv)
    })
    ws.addRow([]); r++
    ws.getCell(`A${r + 0}`).value = 'Ringkasan per Instrumen'; ws.getCell(`A${r}`).font = { bold: true, size: 12 }; r++
    headStyle(ws.addRow(['Instrumen', 'Total', 'Normal', 'Ambang', 'Abnormal', 'Red Flag'])); r++
    ;(report.byInstrument || []).forEach(x => { ws.addRow([x.name, x.total, x.Normal, x.Ambang, x.Abnormal, x.redFlag]); r++ })
    ws.addRow([]); r++
    ws.getCell(`A${r}`).value = 'Ringkasan per Wilayah'; ws.getCell(`A${r}`).font = { bold: true, size: 12 }; r++
    headStyle(ws.addRow(['Kota/Kabupaten', 'Kecamatan', 'Kelurahan/Desa', 'Total', 'Normal', 'Ambang', 'Abnormal', 'Red Flag'])); r++
    ;(report.byRegion || []).forEach(x => { ws.addRow([x.kota, x.kecamatan, x.kelurahan, x.total, x.Normal, x.Ambang, x.Abnormal, x.redFlag]); r++ })
    ws.addRow([]); ws.addRow(['Catatan: hasil ini merupakan skrining awal, bukan diagnosis klinis.']).font = { italic: true, color: { argb: 'FF64748B' } }
  }

  if (sections.list) {
    const ws = wb.addWorksheet('Daftar Hasil', { views: [{ state: 'frozen', ySplit: 1 }] })
    ws.columns = [
      { header: 'No', key: 'no', width: 6 }, { header: 'Tanggal Asesmen', key: 'date', width: 20 },
      { header: 'Nama Diasesmen', key: 'member', width: 24 }, { header: 'Usia', key: 'age', width: 7 }, { header: 'Jenis Kelamin', key: 'gender', width: 13 },
      { header: 'Hubungan dengan Pemegang Akun', key: 'rel', width: 18 },
      { header: 'Pemegang Akun', key: 'holder', width: 24 }, { header: 'Username', key: 'username', width: 18 }, { header: 'Alamat', key: 'alamat', width: 28 },
      { header: 'Kota/Kabupaten', key: 'kota', width: 22 }, { header: 'Kecamatan', key: 'kec', width: 16 }, { header: 'Kelurahan/Desa', key: 'kel', width: 18 },
      { header: 'Instrumen', key: 'inst', width: 30 }, { header: 'Skor', key: 'score', width: 8 }, { header: 'Skor Maks', key: 'max', width: 10 },
      { header: 'Kategori', key: 'cat', width: 22 }, { header: 'Red Flag', key: 'rf', width: 10 }, { header: 'Risiko Melukai Diri', key: 'sr', width: 12 }, { header: 'Status Tindak Lanjut', key: 'alert', width: 18 },
      { header: 'Rekomendasi', key: 'rec', width: 60 },
    ]
    headStyle(ws.getRow(1))
    items.forEach(x => {
      const row = ws.addRow({
        no: x.no, date: fmtDT(x.createdAt), member: x.memberName, age: x.memberAge, gender: x.memberGender || '-', rel: x.relationship || '-',
        holder: x.account?.name || '-', username: x.account?.username || '-', alamat: x.account?.alamat || '-',
        kota: x.kota || '-', kec: x.kecamatan || '-', kel: x.kelurahan || '-', inst: x.instrumentName, score: x.score, max: x.scoreMax,
        cat: x.overallCategory || '-', rf: x.redFlag ? 'Ya' : 'Tidak', sr: x.suicideRisk ? 'Ya' : 'Tidak', alert: x.alert?.status || (x.redFlag ? '-' : ''),
        rec: (x.recommendations || []).join('\n'),
      })
      levelFill(row.getCell('cat'), x.level)
      if (x.redFlag) row.getCell('rf').font = { bold: true, color: { argb: 'FFDC2626' } }
      row.getCell('rec').alignment = { wrapText: true, vertical: 'top' }
      row.alignment = { vertical: 'top' }
    })
    ws.autoFilter = { from: 'A1', to: 'T1' }
  }

  if (sections.aspects) {
    const ws = wb.addWorksheet('Rincian Skor', { views: [{ state: 'frozen', ySplit: 1 }] })
    ws.columns = [
      { header: 'No Asesmen', key: 'no', width: 11 }, { header: 'Tanggal', key: 'date', width: 20 }, { header: 'Nama Diasesmen', key: 'member', width: 24 },
      { header: 'Hubungan', key: 'rel', width: 15 }, { header: 'Pemegang Akun', key: 'holder', width: 22 }, { header: 'Instrumen', key: 'inst', width: 30 },
      { header: 'Aspek', key: 'aspect', width: 32 }, { header: 'Skor', key: 'score', width: 8 }, { header: 'Skor Maks', key: 'max', width: 10 }, { header: 'Kategori', key: 'cat', width: 20 },
    ]
    headStyle(ws.getRow(1))
    items.forEach(x => (x.aspects || []).forEach(a => {
      const row = ws.addRow({ no: x.no, date: fmtDT(x.createdAt), member: x.memberName, rel: x.relationship || '-', holder: x.account?.name || '-', inst: x.instrumentName, aspect: a.aspect, score: a.score, max: a.max, cat: a.category || '-' })
      const c = (a.category || '').toLowerCase()
      levelFill(row.getCell('cat'), ['normal', 'minimal', 'aman'].includes(c) ? 'Normal' : ['ambang', 'ringan', 'sedang'].includes(c) ? 'Ambang' : a.category ? 'Abnormal' : null)
    }))
    ws.autoFilter = { from: 'A1', to: 'J1' }
  }

  if (sections.answers) {
    const ws = wb.addWorksheet('Jawaban Kuesioner', { views: [{ state: 'frozen', ySplit: 1 }] })
    ws.columns = [
      { header: 'No Asesmen', key: 'no', width: 11 }, { header: 'Tanggal', key: 'date', width: 20 }, { header: 'Nama Diasesmen', key: 'member', width: 24 },
      { header: 'Instrumen', key: 'inst', width: 30 }, { header: 'No Butir', key: 'item', width: 9 }, { header: 'Pertanyaan', key: 'q', width: 70 },
      { header: 'Jawaban', key: 'ans', width: 28 }, { header: 'Nilai', key: 'val', width: 8 },
    ]
    headStyle(ws.getRow(1))
    items.forEach(x => (x.answers || []).forEach(a => {
      const row = ws.addRow({ no: x.no, date: fmtDT(x.createdAt), member: x.memberName, inst: x.instrumentName, item: a.no, q: a.text, ans: a.label || '-', val: a.value })
      row.getCell('q').alignment = { wrapText: true, vertical: 'top' }
    }))
    ws.autoFilter = { from: 'A1', to: 'H1' }
  }

  const buf = await wb.xlsx.writeBuffer()
  triggerDownload(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${fileBase(report.meta)}.xlsx`)
}

// ======================= PDF =======================
export async function downloadPdf(report, sections) {
  const { jsPDF } = await import('jspdf')
  const atMod = await import('jspdf-autotable')
  const autoTable = atMod.autoTable || atMod.default
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight()
  const items = report.items || []; const s = report.summary || {}
  const M = 12
  let y = 0
  const after = () => { y = doc.lastAutoTable.finalY + 7 }
  const ensure = need => { if (y + need > H - 16) { doc.addPage(); y = 16 } }
  const heading = (text, size = 12) => {
    ensure(14)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(size); doc.setTextColor(15, 118, 110); doc.text(text, M, y)
    doc.setTextColor(30, 41, 59); y += 3
  }
  const levelStyle = (data, level) => { if (LEVEL_RGB[level]) data.cell.styles.fillColor = LEVEL_RGB[level] }
  const catLevelOf = c => { const v = (c || '').toLowerCase(); if (!v) return null; return ['normal', 'minimal', 'aman'].includes(v) ? 'Normal' : ['ambang', 'ringan', 'sedang'].includes(v) ? 'Ambang' : 'Abnormal' }
  const base = { margin: { left: M, right: M, top: 16 }, styles: { fontSize: 8, cellPadding: 1.6, valign: 'top' }, headStyles: { fillColor: TEAL, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [248, 250, 252] } }

  // Header band
  doc.setFillColor(...TEAL); doc.rect(0, 0, W, 24, 'F')
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16)
  doc.text('LAPORAN HASIL ASESMEN KESEHATAN PSIKOLOGIS', M, 11)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5)
  doc.text('PHD - Psychological Health Detector', M, 18)
  doc.text(`Dibuat: ${fmtDT(report.meta?.generatedAt)}`, W - M, 18, { align: 'right' })
  y = 31
  autoTable(doc, { ...base, startY: y, theme: 'plain', body: metaRows(report.meta, items.length), styles: { fontSize: 9, cellPadding: 1.2 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 34 } } })
  after()

  if (sections.summary) {
    heading('Ringkasan per Kategori')
    autoTable(doc, {
      ...base, startY: y + 1, tableWidth: 150,
      head: [['Kategori', 'Jumlah', 'Persentase']],
      body: [['Total hasil asesmen', s.total, ''], ['Normal', s.Normal, pct(s.Normal, s.total)], ['Ambang / Ringan-Sedang', s.Ambang, pct(s.Ambang, s.total)], ['Abnormal / Berat', s.Abnormal, pct(s.Abnormal, s.total)], ['Red Flag', s.redFlag, pct(s.redFlag, s.total)], ['Jumlah akun keluarga', s.accounts, ''], ['Jumlah orang diasesmen', s.people, '']],
      didParseCell: d => { if (d.section === 'body' && d.column.index === 0) { const t = String(d.cell.raw); levelStyle(d, t.startsWith('Normal') ? 'Normal' : t.startsWith('Ambang') ? 'Ambang' : t.startsWith('Abnormal') || t === 'Red Flag' ? 'Abnormal' : null) } },
    })
    after()
    if ((report.byInstrument || []).length) {
      heading('Ringkasan per Instrumen')
      autoTable(doc, { ...base, startY: y + 1, head: [['Instrumen', 'Total', 'Normal', 'Ambang', 'Abnormal', 'Red Flag']], body: report.byInstrument.map(x => [x.name, x.total, x.Normal, x.Ambang, x.Abnormal, x.redFlag]) })
      after()
    }
    if ((report.byRegion || []).length) {
      heading('Ringkasan per Wilayah')
      autoTable(doc, { ...base, startY: y + 1, head: [['Kota/Kabupaten', 'Kecamatan', 'Kelurahan/Desa', 'Total', 'Normal', 'Ambang', 'Abnormal', 'Red Flag']], body: report.byRegion.map(x => [x.kota, x.kecamatan, x.kelurahan, x.total, x.Normal, x.Ambang, x.Abnormal, x.redFlag]) })
      after()
    }
  }

  if (sections.list) {
    heading('Daftar Hasil Asesmen')
    autoTable(doc, {
      ...base, startY: y + 1,
      head: [['No', 'Tanggal', 'Nama Diasesmen', 'Hubungan', 'Pemegang Akun', 'Wilayah', 'Instrumen', 'Skor', 'Kategori', 'Red Flag', 'Tindak Lanjut']],
      body: items.map(x => [x.no, fmtDT(x.createdAt), `${x.memberName}\n${x.memberAge} th, ${x.memberGender || '-'}`, x.relationship || '-', `${x.account?.name || '-'}\n@${x.account?.username || '-'}`, regionOf(x), x.instrumentName, scoreOf(x), x.overallCategory || '-', x.redFlag ? 'Ya' : 'Tidak', x.alert?.status || '-']),
      columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 26 }, 7: { cellWidth: 14 }, 9: { cellWidth: 14 } },
      didParseCell: d => {
        if (d.section !== 'body') return
        const x = items[d.row.index]
        if (d.column.index === 8) levelStyle(d, x?.level)
        if (d.column.index === 9 && x?.redFlag) { d.cell.styles.textColor = [220, 38, 38]; d.cell.styles.fontStyle = 'bold' }
      },
    })
    after()
  }

  if ((sections.aspects || sections.answers) && items.length) {
    doc.addPage(); y = 16
    heading('Rincian per Asesmen', 13); y += 3
    items.forEach(x => {
      ensure(30)
      doc.setFillColor(240, 253, 250); doc.setDrawColor(153, 246, 228); doc.roundedRect(M, y - 4, W - 2 * M, 13, 1.5, 1.5, 'FD')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(15, 23, 42)
      doc.text(`#${x.no}  ${x.memberName} (${x.memberAge} th, ${x.memberGender || '-'})  |  ${x.instrumentName}`, M + 3, y + 1)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(71, 85, 105)
      const relLine = x.relationship === 'Diri Sendiri' ? 'Pemegang akun sendiri' : `${x.relationship || 'Hubungan tidak tercatat'} dari pemegang akun`
      doc.text(`${fmtDT(x.createdAt)}  |  Pemegang akun: ${x.account?.name || '-'} (@${x.account?.username || '-'}) - ${relLine}  |  ${regionOf(x)}`, M + 3, y + 6)
      const catTxt = `${x.overallCategory || '-'}${x.redFlag ? '  |  RED FLAG' : ''}`
      doc.setFont('helvetica', 'bold'); doc.setTextColor(x.redFlag ? 220 : 15, x.redFlag ? 38 : 118, x.redFlag ? 38 : 110)
      doc.text(catTxt, W - M - 3, y + 1, { align: 'right' })
      doc.setTextColor(30, 41, 59)
      y += 12
      if (sections.aspects && (x.aspects || []).length) {
        autoTable(doc, {
          ...base, startY: y, tableWidth: 160,
          head: [['Aspek', 'Skor', 'Maks', 'Kategori']],
          body: x.aspects.map(a => [a.aspect, a.score ?? '-', a.max ?? '-', a.category || '-']),
          didParseCell: d => { if (d.section === 'body' && d.column.index === 3) levelStyle(d, catLevelOf(x.aspects[d.row.index]?.category)) },
        })
        after()
        if ((x.recommendations || []).length) {
          const lines = doc.splitTextToSize(`Rekomendasi: ${x.recommendations.join(' ')}`, W - 2 * M)
          ensure(lines.length * 3.6 + 2)
          doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor(71, 85, 105)
          doc.text(lines, M, y - 2); y += lines.length * 3.6 + 2
          doc.setTextColor(30, 41, 59)
        }
      }
      if (sections.answers && (x.answers || []).length) {
        autoTable(doc, {
          ...base, startY: y, styles: { ...base.styles, fontSize: 7.5, cellPadding: 1.2 },
          head: [['No', 'Pertanyaan', 'Jawaban', 'Nilai']],
          body: x.answers.map(a => [a.no, a.text, a.label || '-', a.value ?? '-']),
          columnStyles: { 0: { cellWidth: 10 }, 2: { cellWidth: 40 }, 3: { cellWidth: 14 } },
        })
        after()
      }
      y += 2
    })
  }

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'italic'); doc.setFontSize(7.5); doc.setTextColor(100, 116, 139)
    doc.text('Hasil ini merupakan skrining awal, bukan diagnosis klinis. Dokumen bersifat rahasia.', M, H - 7)
    doc.text(`Halaman ${i} dari ${pages}`, W - M, H - 7, { align: 'right' })
  }
  doc.save(`${fileBase(report.meta)}.pdf`)
}
