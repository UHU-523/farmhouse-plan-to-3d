// CSV is generated locally from the same bound records as the dimension overlay.
function field(value) {
  const s = String(value ?? '').replace(/[\r\n\t]+/g, ' ');
  const safe = /^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(s) ? "'" + s : s;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function roomCsv(records) {
  const table = [['楼层','空间编号','名称','类型','宽 (mm)','进深 (mm)','面积 (m²)','量测口径','平面图','详图']];
  for (const r of records) {
    const known = ['rect','chord'].includes(r.kind);
    const kind = !known ? '待复核' : r.kind === 'chord' ? '局部截线，轮廓面积' : '矩形净尺寸';
    // Prefix preserves 1-01 etc. when opened in spreadsheet software.
    table.push([r.floor + 1, 'R' + r.id, r.name, r.auxiliary ? '附属区' : '房间',
      known ? r.width_mm : '', known ? r.depth_mm : '', known ? r.area_m2 : '',
      kind, r.plan, r.sheet]);
  }
  return '\uFEFF' + table.map(row => row.map(field).join(',')).join('\r\n') + '\r\n';
}

export function downloadRooms(records, level) {
  if (!records.length) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([roomCsv(records)], {type:'text/csv;charset=utf-8'}));
  a.download = '房间尺寸表-' + (level === 'all' ? '全楼' : (Number(level)+1)+'层') + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
