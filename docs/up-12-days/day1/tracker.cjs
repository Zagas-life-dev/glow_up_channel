// Day 1 Application Tracker (Excel), free or paid tier.
//   node tracker.cjs <free|paid> "<out>.xlsx"
const path = require('path');
const { createRequire } = require('module');
const repo = path.resolve(__dirname, '..', '..', '..');
const ExcelJS = createRequire(path.join(repo, 'latest-glowup-channel', 'package.json'))('exceljs');
const config = require(path.join(__dirname, '..', 'build', 'config.json'));

const [tier, out] = process.argv.slice(2);
const PAID = tier === 'paid';
const NAVY = 'FF0B1233';
const ORANGE = 'FFFF6A00';
const TINT = 'FFFFF3EA';
const ROWS = 150;
const actionFormula = (r) =>
  `IF(OR(E${r}="",F${r}=""),"",IF(AND(OR(F${r}="Applied",F${r}="Interview"),TODAY()>=G${r}),"Follow up now",IF(F${r}="Offer","Reply to offer","")))`;

const wb = new ExcelJS.Workbook();
wb.creator = 'UP';

function header(ws, row) {
  ws.getRow(row).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Calibri', size: 11 };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    c.alignment = { vertical: 'middle', wrapText: true };
  });
  ws.getRow(row).height = 30;
}

function title(ws, text, sub, span = 10) {
  // Navy UP banner (row 1) over a tint sub-line (row 2), across the sheet's columns.
  ws.properties.tabColor = { argb: ORANGE };
  for (let c = 1; c <= span; c++) {
    ws.getCell(1, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    ws.getCell(2, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TINT } };
    ws.getCell(2, c).border = { bottom: { style: 'medium', color: { argb: ORANGE } } };
  }
  ws.getCell('A1').value = { richText: [
    { text: 'UP  ', font: { bold: true, size: 18, color: { argb: ORANGE }, name: 'Calibri' } },
    { text: text, font: { bold: true, size: 16, color: { argb: 'FFFFFFFF' }, name: 'Calibri' } },
  ] };
  ws.getCell('A1').alignment = { vertical: 'middle', indent: 1 };
  ws.getRow(1).height = 36;
  ws.getCell('A2').value = sub;
  ws.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF5B6280' } };
  ws.getCell('A2').alignment = { vertical: 'middle', indent: 1 };
  ws.getRow(2).height = 20;
}

// ---------------------------------------------------------- How to use -----
const help = wb.addWorksheet('How to use');
help.getColumn(1).width = 110;
title(help, 'Application Tracker · 12 Days, Day 1', (PAID ? 'Full version' : 'Free version') + ' · UP, a product by Outsidee Solutions', 1);
const helpLines = [
  'Why track? Most people forget where they applied and never follow up. A follow-up alone can move you up the pile.',
  '',
  '1. Applications tab: add a row the moment you apply. Pick the Status from the drop-down.',
  '2. Follow-up date fills in by itself (7 days after you applied). Change it if the advert gives a date.',
  '3. The "Action" column tells you when to follow up. Use the follow-up email template in file 03.',
  '4. Update the Status as things move: Applied → Test → Interview → Offer (or Rejected / No reply).',
  '5. Aim for 5 strong applications a week, not 50 rushed ones.',
  ...(PAID ? [
    '6. 30-Day Plan tab: tick each task as you finish it.',
    '7. Weekly Scoreboard tab: counts your applications, interviews and offers by week, automatically.',
    '8. Contacts tab: everyone who could refer you or give advice. Note when you last spoke.',
  ] : [
    '',
    'Full version: adds a 30-day plan, a weekly scoreboard that counts your results automatically, and a contacts/referrals sheet. Get it on Selar: ' + config.selarUrl,
  ]),
  '',
  'Find new jobs, graduate programmes and internships on UP: ' + config.upUrl,
];
helpLines.forEach((t, i) => {
  const c = help.getCell(`A${4 + i}`);
  c.value = t;
  c.alignment = { wrapText: true };
});

// -------------------------------------------------------- Applications -----
const apps = wb.addWorksheet('Applications', { views: [{ state: 'frozen', ySplit: 3 }] });
title(apps, 'My applications', 'One row per application. Status is a drop-down.');
const cols = [
  ['Company', 24], ['Job title', 24], ['Where I found it', 16], ['Link', 22], ['Date applied', 13],
  ['Status', 14], ['Follow-up date', 14], ['Action', 18], ['Contact person', 18], ['Notes', 34],
];
apps.getRow(3).values = cols.map((c) => c[0]);
cols.forEach(([, w], i) => { apps.getColumn(i + 1).width = w; });
header(apps, 3);
const STATUSES = ['Applied', 'Test', 'Interview', 'Offer', 'Accepted', 'Rejected', 'No reply'];
for (let r = 4; r < 4 + ROWS; r++) {
  apps.getCell(`E${r}`).numFmt = 'dd mmm yyyy';
  apps.getCell(`G${r}`).numFmt = 'dd mmm yyyy';
  apps.getCell(`F${r}`).dataValidation = {
    type: 'list', allowBlank: true, formulae: [`"${STATUSES.join(',')}"`],
  };
  apps.getCell(`E${r}`).dataValidation = { type: 'date', operator: 'greaterThan', allowBlank: true, formulae: [new Date(Date.UTC(2020, 0, 1))] };
  apps.getCell(`G${r}`).value = { formula: `IF(E${r}="","",E${r}+7)` };
  apps.getCell(`H${r}`).value = { formula: actionFormula(r) };
}
// Example row so people see how it works.
apps.getRow(4).values = ['Example Bank Plc', 'Graduate Trainee', 'UP', 'glowupchannel.com/…', new Date(Date.UTC(2026, 11, 1)), 'Applied', undefined, undefined, 'HR team', 'Example row: delete it when you add your own'];
apps.getCell('G4').value = { formula: 'IF(E4="","",E4+7)' };
apps.getCell('H4').value = { formula: actionFormula(4) };

const statusFill = { Offer: 'FFD7F5DD', Accepted: 'FFB9EBC4', Interview: 'FFFFE7C2', Test: 'FFFFF3D6', Rejected: 'FFF4D6D6', 'No reply': 'FFEDEDED' };
apps.addConditionalFormatting({
  ref: `A4:J${3 + ROWS}`,
  rules: [
    ...Object.entries(statusFill).map(([s, color], i) => ({
      type: 'expression', priority: i + 2, formulae: [`$F4="${s}"`],
      style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: color } } },
    })),
  ],
});
apps.addConditionalFormatting({
  ref: `H4:H${3 + ROWS}`,
  rules: [{
    type: 'containsText', operator: 'containsText', text: 'Follow up', priority: 1,
    style: { font: { bold: true, color: { argb: ORANGE } } },
  }],
});

if (PAID) {
  // ----------------------------------------------------------- 30-day plan --
  const plan = wb.addWorksheet('30-Day Plan');
  title(plan, '30-day plan', 'Type "x" in Done when you finish a task.', 3);
  plan.getRow(3).values = ['Day', 'Task', 'Done'];
  plan.getColumn(1).width = 8; plan.getColumn(2).width = 90; plan.getColumn(3).width = 8;
  header(plan, 3);
  const tasks = [
    'Pick 1 or 2 target job titles. Read 5 adverts for each and list repeated skills.',
    'Fill Worksheet A (proof inventory) in the Workbook.',
    'Choose a weekend proof project that fills your biggest skill gap.',
    'Write your CV using the skills-first template.',
    'Write your master cover letter.',
    'Practise 5 interview answers out loud and record yourself.',
    'Send 5 strong applications and log them here.',
    'Work on your proof project (part 1).',
    'Work on your proof project (part 2) and finish it.',
    'Write the one-page case study for your project.',
    'Update LinkedIn: photo, headline, About, experience.',
    'Post about your project on LinkedIn.',
    'Make a list of 20 target companies and check their careers pages.',
    'Send 7 more applications.',
    'List 10 people who could advise or refer you (Contacts tab).',
    'Message 3 alumni or people in your target role.',
    'Ask your NYSC/SIWES supervisor or a lecturer to be a referee.',
    'Send 2 cold emails to companies without adverts.',
    'Follow up on every application older than 7 days.',
    'Message 3 more people; ask one specific question each.',
    'Send 7 more applications.',
    'Do one timed numerical reasoning practice test.',
    'Do one timed verbal reasoning practice test.',
    'Do a mock interview with a friend (use 10 questions from the kit).',
    'Review your Weekly Scoreboard. Which roles get replies?',
    'Tune your CV to the role that gets the most replies.',
    'Start a second small proof project or course.',
    'Send 5 more applications.',
    'Follow up on all open applications.',
    'Plan next month: new proof, new targets, 5 applications a week.',
  ];
  tasks.forEach((t, i) => {
    plan.getRow(4 + i).values = [i + 1, t, ''];
    plan.getCell(`B${4 + i}`).alignment = { wrapText: true };
  });
  plan.getCell(`B${4 + tasks.length + 1}`).value = 'Progress';
  plan.getCell(`B${4 + tasks.length + 1}`).font = { bold: true };
  plan.getCell(`C${4 + tasks.length + 1}`).value = { formula: `COUNTA(C4:C${3 + tasks.length})/${tasks.length}` };
  plan.getCell(`C${4 + tasks.length + 1}`).numFmt = '0%';
  plan.addConditionalFormatting({
    ref: `A4:C${3 + tasks.length}`,
    rules: [{ type: 'expression', priority: 1, formulae: ['$C4<>""'], style: { font: { strike: true, color: { argb: 'FF9AA0B5' } } } }],
  });

  // ------------------------------------------------------- Scoreboard -------
  const sb = wb.addWorksheet('Weekly Scoreboard');
  title(sb, 'Weekly scoreboard', 'Fills in from the Applications tab. Set the first Monday in B3.', 7);
  sb.getCell('A3').value = 'First Monday:';
  sb.getCell('A3').font = { bold: true };
  sb.getCell('B3').value = new Date(Date.UTC(2026, 11, 14));
  sb.getCell('B3').numFmt = 'dd mmm yyyy';
  sb.getCell('B3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TINT } };
  sb.getRow(5).values = ['Week', 'Starts', 'Applications', 'Tests', 'Interviews', 'Offers', 'Reply rate'];
  [8, 14, 14, 10, 12, 10, 12].forEach((w, i) => { sb.getColumn(i + 1).width = w; });
  header(sb, 5);
  const A = `Applications!$E$4:$E$${3 + ROWS}`;
  const S = `Applications!$F$4:$F$${3 + ROWS}`;
  for (let w = 0; w < 12; w++) {
    const r = 6 + w;
    sb.getCell(`A${r}`).value = w + 1;
    sb.getCell(`B${r}`).value = { formula: `$B$3+${w * 7}` };
    sb.getCell(`B${r}`).numFmt = 'dd mmm';
    const inWeek = `${A},">="&B${r},${A},"<"&B${r}+7`;
    sb.getCell(`C${r}`).value = { formula: `COUNTIFS(${inWeek})` };
    sb.getCell(`D${r}`).value = { formula: `COUNTIFS(${inWeek},${S},"Test")` };
    sb.getCell(`E${r}`).value = { formula: `COUNTIFS(${inWeek},${S},"Interview")` };
    sb.getCell(`F${r}`).value = { formula: `COUNTIFS(${inWeek},${S},"Offer")+COUNTIFS(${inWeek},${S},"Accepted")` };
    sb.getCell(`G${r}`).value = { formula: `IF(C${r}=0,"",(C${r}-COUNTIFS(${inWeek},${S},"Applied")-COUNTIFS(${inWeek},${S},"No reply")-COUNTIFS(${inWeek},${S},""))/C${r})` };
    sb.getCell(`G${r}`).numFmt = '0%';
  }
  sb.getCell('A19').value = 'Total';
  sb.getCell('A19').font = { bold: true };
  ['C', 'D', 'E', 'F'].forEach((c) => {
    sb.getCell(`${c}19`).value = { formula: `SUM(${c}6:${c}17)` };
    sb.getCell(`${c}19`).font = { bold: true };
  });
  sb.getCell('A22').value = 'Reply rate counts every application that got any answer, a rejection included. Tests, Interviews and Offers show where each application is now.';
  sb.getCell('A22').font = { italic: true, color: { argb: 'FF5B6280' } };
  sb.getCell('A21').value = 'Tip: if your reply rate stays under 10% after 20 applications, change your CV and profile before sending more.';
  sb.getCell('A21').font = { italic: true, color: { argb: 'FF5B6280' } };

  // ---------------------------------------------------------- Contacts ------
  const ct = wb.addWorksheet('Contacts', { views: [{ state: 'frozen', ySplit: 3 }] });
  title(ct, 'Contacts & referrals', 'People who can advise you, refer you or tell you about openings.', 7);
  const ccols = [['Name', 22], ['Company / role', 26], ['How I know them', 20], ['Phone / email / LinkedIn', 28], ['Last contact', 13], ['Next step', 30], ['Can refer me?', 13]];
  ct.getRow(3).values = ccols.map((c) => c[0]);
  ccols.forEach(([, w], i) => { ct.getColumn(i + 1).width = w; });
  header(ct, 3);
  for (let r = 4; r < 4 + 80; r++) {
    ct.getCell(`E${r}`).numFmt = 'dd mmm yyyy';
    ct.getCell(`G${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Yes,Maybe,No,Asked"'] };
  }
}

wb.xlsx.writeFile(out).then(() => {});
