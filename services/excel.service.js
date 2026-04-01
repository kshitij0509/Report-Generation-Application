const ExcelJS = require('exceljs');
const path = require('path');
const _ = require('lodash');

async function exportToExcel(data, startTime, endTime, operations, displayOperations, metricsToDisplay, isDetailed = false) {
  const workbook = new ExcelJS.Workbook();
  const rangeStr = `${startTime.substring(0, 10)} to ${endTime.substring(0, 10)} (UTC)`;

  const grouped = isDetailed ? _.groupBy(data, 'device') : { 'Report': data };

  for (const [name, rows] of Object.entries(grouped)) {
    const ws = workbook.addWorksheet(name.substring(0, 31));
    ws.addRow(['Report Range:', rangeStr]).font = { bold: true };
    ws.addRow([]);

    // 1. Build columns
    const columns = [
      { myHeader: 'Device', key: 'device', width: 15 },
      { myHeader: 'Time', key: 'time', width: 25 }
    ];

    metricsToDisplay.forEach(m => {
      displayOperations.forEach(op => {
        if ((op === 'first' || op === 'last') && m !== 'Water Reading') return;
        columns.push({
          myHeader: `${m} ${op.toUpperCase()}`,
          key: `${m}_${op}`,
          width: 15
        });
      });
    });

    if (operations.includes('first') && operations.includes('last')) {
      columns.push({ myHeader: 'Consumption', key: 'consumption', width: 15 });
    }
    ws.columns = columns;

    // 2. Style header (Row 3)
    const header = ws.getRow(3);
    header.values = columns.map(c => c.myHeader);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };

    // 3. Add data
    rows.forEach(r => {
      const time = isDetailed ? r.time.substring(0, 19).replace('T', ' ') : 'Total Summary';
      ws.addRow({ ...r, time });
    });
  }

  const filePath = path.join(__dirname, '..', 'water-meter-report.xlsx');
  await workbook.xlsx.writeFile(filePath);
  return filePath;
}

module.exports = { exportToExcel };
