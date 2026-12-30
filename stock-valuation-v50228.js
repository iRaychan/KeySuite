(() => {
  'use strict';

  const moneyFormat = new Intl.NumberFormat('en-MY', {
    style: 'currency', currency: 'MYR', minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const timestampFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  function timestamp(date) {
    const {year, month, day, hour, minute} = Object.fromEntries(
      timestampFormat.formatToParts(date).map(part => [part.type, part.value]));
    return {filename: year.slice(-2) + month + day + ' ' + hour + minute + '.xlsx',
      label: day + '/' + month + '/' + year + ' ' + hour + ':' + minute + ' MYT'};
  }

  // The database returns exact decimals as text. Round only at the same series boundary
  // as Stock Summary, or at each displayed supplier subtotal.
  function cents(values) {
    const parts = values.filter(value => value != null).map(value => {
      const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(value));
      if (!match) throw new Error('Invalid valuation decimal.');
      const decimals = match[3] || '';
      return [BigInt(match[1] + match[2] + decimals), decimals.length];
    });
    const scale = parts.reduce((n, part) => Math.max(n, part[1]), 2);
    const total = parts.reduce((n, [value, places]) => n + value * 10n ** BigInt(scale - places), 0n);
    const divisor = 10n ** BigInt(scale - 2);
    const absolute = total < 0n ? -total : total;
    return Number((absolute + divisor / 2n) / divisor) * (total < 0n ? -1 : 1);
  }

  function report(data, mode, selection, seriesLabel) {
    if (!data.can_cost || data.detail_limit) throw new Error('Inventory valuation details are unavailable.');
    const suppliers = new Map(data.suppliers.map(row => [row.id, row.label]));
    const grouping = mode === 'Supplier' ? row => row.supplier : row => row.family;
    const items = data.details.filter(row => mode === 'All' || selection.has(grouping(row)));
    if (!items.length) throw new Error('No inventory matches the selected groups.');
    const groups = new Map();
    const bySeries = new Map();
    for (const row of items) {
      const id = grouping(row);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(row);
      if (!bySeries.has(row.family)) bySeries.set(row.family, []);
      bySeries.get(row.family).push(row.value);
    }
    const order = new Intl.Collator('en-MY', {numeric:true});
    const qty = rows => rows.reduce((sum, row) => sum + Number(row.quantity), 0);
    const summaries = Array.from(groups, ([id, rows]) => ({
      id, label: mode === 'Supplier' ? suppliers.get(id) : seriesLabel(id),
      rows: rows.sort((a,b) => order.compare(a.model,b.model)), quantity:qty(rows),
      value:cents(rows.map(row => row.value))
    })).sort((a,b) => order.compare(a.label,b.label)||order.compare(a.id,b.id));
    const grandValue = Array.from(bySeries.values()).reduce((sum, values) => sum + cents(values), 0);
    return {mode, groups:summaries, quantity:qty(items), value:grandValue,
      rounding:grandValue-summaries.reduce((sum, group) => sum+group.value,0),
      unvalued:qty(items.filter(row => row.cost == null))};
  }

  const xml = value => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')
    .replace(/[&<>"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[char]);
  const spreadsheetNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const relationshipNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const relationshipFile = (type, target) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="' + relationshipNs + '/' + type + '" Target="' + target + '"/></Relationships>';
  const encoder = new TextEncoder();
  const crcTable = Array.from({length:256}, (_, i) => {
    for (let bit = 0; bit < 8; bit++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
    return i;
  });

  // ZIP with stored entries. This keeps browser export independent of network or CDN assets.
  function zip(files) {
    const chunks = [], directory = [];
    let offset = 0, directorySize = 0;
    const write = (size, fields) => {
      const data = new Uint8Array(size), view = new DataView(data.buffer);
      for (const [index,width,value] of fields) {
        if (width === 2) view.setUint16(index,value,true);
        else view.setUint32(index,value,true);
      }
      return data;
    };
    for (const [filename, contents] of Object.entries(files)) {
      const name = encoder.encode(filename), data = encoder.encode('<?xml version="1.0" encoding="UTF-8"?>' + contents);
      let crc = 0xffffffff;
      for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
      crc = (crc ^ 0xffffffff) >>> 0;
      const local = write(30, [[0,4,0x04034b50],[4,2,20],[12,2,33],[14,4,crc],[18,4,data.length],
        [22,4,data.length],[26,2,name.length]]);
      const entry = write(46, [[0,4,0x02014b50],[4,2,20],[6,2,20],[14,2,33],[16,4,crc],
        [20,4,data.length],[24,4,data.length],[28,2,name.length],[42,4,offset]]);
      chunks.push(local,name,data);
      directory.push(entry,name);
      offset += local.length + name.length + data.length;
      directorySize += entry.length + name.length;
    }
    const count = directory.length/2;
    const end = write(22, [[0,4,0x06054b50],[8,2,count],[10,2,count],[12,4,directorySize],[16,4,offset]]);
    return new Blob([...chunks,...directory,end], {
      type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  const styles = '<styleSheet xmlns="' + spreadsheetNs + '">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;RM &quot;#,##0.00"/></numFmts>' +
    '<fonts count="4">' +
    '<font><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="18"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FF17365D"/><name val="Calibri"/></font></fonts>' +
    '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    ['17365D','EAF0F8','E4F1E3','FFE7A3'].map(color =>
      '<fill><patternFill patternType="solid"><fgColor rgb="FF' + color + '"/><bgColor indexed="64"/></patternFill></fill>').join('') +
    '</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="9">' +
    [[0,0,0],[1,2,0],[2,2,0],[3,3,0],[0,0,164],[3,4,0],[3,4,164],[3,5,0],[3,5,164]].map(([font,fill,format]) =>
      '<xf fontId="' + font + '" fillId="' + fill + '" numFmtId="' + format +
      '" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>').join('') +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  function workbook(model, date = new Date()) {
    const when = timestamp(date), rows = [], merges = [];
    const amount = value => value == null ? null : {decimal:String(value)};
    const add = (values, styles = [], merged = false, height = 16) => {
      const number = rows.length + 1;
      const cells = values.map((value, index) => {
        const r = 'ABCD'[index] + number;
        const style = styles[index] ?? 0;
        if (value == null) return '<c r="' + r + '" s="' + style + '"/>';
        if (typeof value === 'object') {
          if (!/^-?\d+(?:\.\d+)?$/.test(value.decimal)) throw new Error('Invalid workbook amount.');
          return '<c r="' + r + '" s="' + style + '"><v>' + value.decimal + '</v></c>';
        }
        if (typeof value !== 'string') return '<c r="' + r + '" s="' + style + '"><v>' + value + '</v></c>';
        return '<c r="' + r + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + xml(value) + '</t></is></c>';
      });
      if (merged) merges.push('<mergeCell ref="A' + number + ':D' + number + '"/>');
      rows.push('<row r="' + number + '" ht="' + height + '" customHeight="1">' + cells.join('') + '</row>');
    };
    add(['KEYSTOCK — STOCK VALUATION REPORT',null,null,null],[1,1,1,1],true,28);
    add(['Export mode: ' + model.mode,null,null,null],[],true);
    add(['Generated: ' + when.label,null,null,null],[],true);
    const subtotal = (label, quantity, value, grand = false) =>
      add([label,quantity,null,value/100],grand ? [7,7,7,8] : [5,5,5,6],false,20);
    for (const group of model.groups) {
      add([],[],false,8);
      add([group.label,null,null,null],[2,2,2,2],true,21);
      add(['Model','Qty','Unit Value (RM)','Total Value (RM)'],[3,3,3,3],false,19);
      for (const row of group.rows) add([
        row.export_model ?? row.model, Number(row.quantity), amount(row.cost), amount(row.value)
      ],[0,0,4,4]);
      subtotal('Subtotal',group.quantity,group.value);
    }
    if (model.rounding) subtotal('Series valuation rounding adjustment',null,model.rounding);
    subtotal('Grand total',model.quantity,model.value,true);
    if (model.unvalued) add([
      model.unvalued + ' units have no reliable acquisition cost. The units are counted and their values are excluded.',
      null,null,null
    ],[],true,21);

    const sheet = '<worksheet xmlns="' + spreadsheetNs + '">' +
      '<sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews>' +
      '<cols><col min="1" max="1" width="84" customWidth="1"/><col min="2" max="2" width="13" customWidth="1"/>' +
      '<col min="3" max="4" width="23" customWidth="1"/></cols><sheetData>' + rows.join('') +
      '</sheetData><mergeCells count="' + merges.length + '">' + merges.join('') + '</mergeCells></worksheet>';
    return {filename:when.filename,blob:zip({
      '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      '_rels/.rels':relationshipFile('officeDocument','xl/workbook.xml'),
      'xl/workbook.xml':'<workbook xmlns="' + spreadsheetNs + '" xmlns:r="' + relationshipNs + '">' +
        '<bookViews><workbookView/></bookViews><sheets><sheet name="Stock Valuation" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels':relationshipFile('worksheet','worksheets/sheet1.xml').replace('</Relationships>',
        '<Relationship Id="rId2" Type="' + relationshipNs + '/styles" Target="styles.xml"/></Relationships>'),
      'xl/styles.xml':styles,
      'xl/worksheets/sheet1.xml':sheet
    })};
  }

  window.KeyStockValuation = Object.freeze({report,timestamp,workbook,moneyFormat});
})();
