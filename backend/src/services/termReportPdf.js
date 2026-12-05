// Turns a term report into a printable A4 PDF: a letterhead with the school's details,
// the learner's details, marks per subject (with the CAPS level in words), reading skills
// with their level and progress, the learning pathway (staff only), the teacher's
// comment, signature lines, and a footer with the issue date and page numbers.
//
// Only the PDF standard fonts are used (no font files to ship), so text is limited to
// the Windows-1252 characters those fonts draw; `tidy` maps anything else to the
// nearest plain letter (ḓ → d) rather than dropping it.
// Parents get the parent shape of the report (analytics.js `termReportFor`): no
// at-risk wording, no bands, no pathway. Keep it that way here.

import PDFDocument from 'pdfkit';
import { SUBTASKS } from './literacy/subtasks.js';

// Edulens colours (frontend/src/styles/theme.scss).
const C = {
  brand: '#4f46e5',
  brandDeep: '#312e81',
  brandSoft: '#eef2ff',
  brandTint: '#c7d2fe',
  text: '#0f172a',
  body: '#1e293b',
  muted: '#475569',
  subtle: '#64748b',
  border: '#e2e8f0',
  surface: '#f8fafc',
  track: '#e2e8f0',
  amber: '#b45309',
  amberBar: '#d97706',
  green: '#15803d',
};

const LEVELS = {
  on_track: { label: 'On track', bg: '#dcfce7', fg: '#166534' },
  needs_support: { label: 'Needs support', bg: '#fef3c7', fg: '#92400e' },
  urgent: { label: 'Needs urgent support', bg: '#fee2e2', fg: '#991b1b' },
  extra_help: { label: 'Getting extra help', bg: '#e0f2fe', fg: '#075985' },
};

// CAPS rating codes (Foundation Phase).
const CAPS = {
  7: { name: 'Outstanding', range: '80–100%' },
  6: { name: 'Meritorious', range: '70–79%' },
  5: { name: 'Substantial', range: '60–69%' },
  4: { name: 'Adequate', range: '50–59%' },
  3: { name: 'Moderate', range: '40–49%' },
  2: { name: 'Elementary', range: '30–39%' },
  1: { name: 'Not achieved', range: '0–29%' },
};

// Characters the standard fonts can draw: Latin-1 plus the Windows-1252 extras.
const WIN_ANSI_EXTRAS = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');
const drawable = (ch) => {
  const code = ch.codePointAt(0);
  return ch === '\n' || ch === '\t' || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRAS.has(ch);
};
export const tidy = (value) => Array.from(String(value ?? ''))
  .map((ch) => {
    if (drawable(ch)) return ch;
    const plain = ch.normalize('NFD').replace(/\p{M}/gu, '');
    return Array.from(plain).every(drawable) ? plain : '';
  })
  .join('');

const number = (n) => String(Math.round(Number(n) * 10) / 10);
const scoreText = (subtask, score) => (SUBTASKS[subtask]?.unit === 'per_minute' ? `${number(score)} per minute` : `${number(score)}%`);
const issuedOn = (date = new Date()) => new Intl.DateTimeFormat('en-ZA', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Johannesburg',
}).format(date);

const PAGE = { margin: 48, footer: 26 };

/**
 * @param {object} report the term report (staff or parent shape)
 * @param {'staff'|'parent'} audience
 * @param {{ now?: Date }} [options]
 * @returns {Promise<Buffer>}
 */
export const renderTermReport = (report, audience, { now = new Date() } = {}) => new Promise((resolve, reject) => {
  const learnerName = tidy(`${report.learner.first_name} ${report.learner.last_name}`);
  const doc = new PDFDocument({
    size: 'A4',
    margin: PAGE.margin,
    compress: false,
    bufferPages: true,
    lang: 'en-ZA',
    displayTitle: true,
    info: {
      Title: `Term ${report.term} report ${report.year}: ${learnerName}`,
      Author: tidy(report.school_name),
      Creator: 'Edulens',
    },
  });
  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));
  doc.on('end', () => resolve(Buffer.concat(chunks)));
  doc.on('error', reject);

  const left = PAGE.margin;
  const width = doc.page.width - PAGE.margin * 2;
  const right = left + width;
  const bottom = () => doc.page.height - PAGE.margin - PAGE.footer;
  let y = PAGE.margin;

  const font = (weight, size, color = C.text) => doc.font(weight === 'bold' ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color);
  const write = (text, x, top, options = {}) => doc.text(tidy(text), x, top, { lineBreak: false, ...options });
  const label = (text, x, top, color = C.subtle) => {
    font('bold', 7.5, color);
    write(text.toUpperCase(), x, top, { characterSpacing: 0.8 });
  };

  /** Later pages start with a slim running head. */
  const newPage = () => {
    doc.addPage();
    y = PAGE.margin;
    font('bold', 9, C.brandDeep);
    write(learnerName, left, y);
    font('normal', 9, C.subtle);
    write(`Term ${report.term} report · ${report.year}`, left, y, { width, align: 'right' });
    y += 16;
    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.75).strokeColor(C.border).stroke();
    y += 18;
  };
  const ensure = (height) => {
    if (y + height > bottom()) newPage();
  };

  // ---- Letterhead -------------------------------------------------------------
  const bandHeight = 96;
  doc.rect(0, 0, doc.page.width, bandHeight).fill(C.brandDeep);
  doc.rect(0, bandHeight, doc.page.width, 4).fill(C.brand);
  label('Foundation Phase progress report', left, 26, C.brandTint);
  font('bold', 21, '#ffffff');
  doc.text(tidy(report.school_name), left, 39, { width: width - 130, height: 50, ellipsis: true, lineBreak: false });
  const where = [report.school?.city, report.school?.province].filter(Boolean).join(', ');
  const contact = [where, report.school?.contact_phone, report.school?.contact_email].filter(Boolean).join('   ·   ');
  if (contact) {
    font('normal', 9, C.brandTint);
    write(contact, left, 67, { width: width - 130, ellipsis: true });
  }
  font('bold', 24, '#ffffff');
  write(`Term ${report.term}`, right - 130, 27, { width: 130, align: 'right' });
  font('normal', 12, C.brandTint);
  write(String(report.year), right - 130, 55, { width: 130, align: 'right' });
  if (audience === 'staff') {
    font('bold', 7.5);
    const tag = 'STAFF COPY';
    const tagWidth = doc.widthOfString(tag, { characterSpacing: 0.8 }) + 14;
    doc.roundedRect(right - tagWidth, 72, tagWidth, 15, 7.5).fill('#ffffff');
    font('bold', 7.5, C.brandDeep);
    write(tag, right - tagWidth + 7, 76.5, { characterSpacing: 0.8 });
  }
  y = bandHeight + 4 + 18;

  // ---- Learner details ----------------------------------------------------------
  const fields = [
    ['Class', report.class_name],
    ['Grade', report.grade_level ? `Grade ${report.grade_level}` : ''],
    ['Class teacher', report.class_teacher],
    ['Admission no.', report.admission_number],
  ].filter(([, value]) => value);
  const panelHeight = 58;
  doc.roundedRect(left, y, width, panelHeight, 8).fillAndStroke(C.surface, C.border);
  label('Learner', left + 16, y + 13);
  font('bold', 16, C.text);
  write(learnerName, left + 16, y + 26, { width: width * 0.4 - 24, ellipsis: true });
  const fieldsLeft = left + width * 0.4;
  const fieldWidth = (right - 16 - fieldsLeft) / 2;
  fields.forEach(([name, value], i) => {
    const fx = fieldsLeft + (i % 2) * fieldWidth;
    const fy = y + 10 + Math.floor(i / 2) * 21;
    font('normal', 8, C.subtle);
    write(name, fx, fy);
    font('bold', 9.5, C.body);
    write(value, fx, fy + 9.5, { width: fieldWidth - 8, ellipsis: true });
  });
  y += panelHeight + 20;

  // ---- Section heading ------------------------------------------------------------
  const section = (title, note) => {
    ensure(70);
    doc.rect(left, y + 1, 3.5, 14).fill(C.brand);
    font('bold', 13, C.brandDeep);
    write(title, left + 11, y + 2);
    if (note) {
      font('normal', 8.5, C.subtle);
      write(note, left, y + 5, { width, align: 'right' });
    }
    y += 22;
  };
  const emptyLine = (text) => {
    font('normal', 10, C.muted);
    write(text, left, y);
    y += 32;
  };
  const tableHead = (columns) => {
    columns.forEach(([text, x]) => label(text, x, y));
    y += 13;
    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.75).strokeColor(C.border).stroke();
  };

  // ---- Marks ------------------------------------------------------------------------
  section('Marks by subject', `Term ${report.term} averages`);
  if (report.subjects.length === 0) {
    emptyLine('No marks were recorded for this term.');
  } else {
    const col = { subject: left + 8, average: left + 200, bar: left + 262, level: left + 384 };
    const head = () => tableHead([['Subject', col.subject], ['Average', col.average], ['', col.bar], ['CAPS level', col.level]]);
    ensure(40);
    head();
    report.subjects.forEach((subject, i) => {
      font('normal', 10);
      const nameHeight = doc.heightOfString(tidy(subject.subject_name), { width: 184 });
      const rowHeight = Math.max(24, nameHeight + 10);
      if (y + rowHeight > bottom()) {
        newPage();
        head();
      }
      if (i % 2 === 1) doc.rect(left, y, width, rowHeight).fill(C.surface);
      const mid = y + rowHeight / 2;
      font('normal', 10, C.text);
      doc.text(tidy(subject.subject_name), col.subject, mid - nameHeight / 2 + 1, { width: 184 });
      const low = Number(subject.average) < 50;
      font('bold', 10.5, low ? C.amber : C.text);
      write(`${number(subject.average)}%`, col.average, mid - 5);
      doc.roundedRect(col.bar, mid - 3, 108, 6, 3).fill(C.track);
      const filled = Math.max(3, Math.min(108, (Number(subject.average) / 100) * 108));
      doc.roundedRect(col.bar, mid - 3, filled, 6, 3).fill(low ? C.amberBar : C.brand);
      const caps = CAPS[subject.caps_level];
      font('bold', 10, C.text);
      write(String(subject.caps_level), col.level, mid - 5);
      if (caps) {
        font('normal', 9.5, C.muted);
        write(caps.name, col.level + 12, mid - 4.5, { width: right - col.level - 16, ellipsis: true });
      }
      y += rowHeight;
      doc.moveTo(left, y).lineTo(right, y).lineWidth(0.5).strokeColor(C.border).stroke();
    });
    y += 8;
    // Non-breaking spaces keep each level on one line.
    const key = Object.entries(CAPS).sort(([a], [b]) => b - a).map(([level, { name, range }]) => `${level} ${name} (${range})`.replace(/ /g, ' ')).join('   ');
    font('normal', 7.5, C.subtle);
    const keyText = tidy(`CAPS levels: ${key}`);
    ensure(doc.heightOfString(keyText, { width }) + 4);
    doc.text(keyText, left, y, { width, lineGap: 1.5 });
    y = doc.y + 12;
  }

  // ---- Reading ----------------------------------------------------------------------
  section('Reading', 'Latest check this term');
  if (report.reading.length === 0) {
    emptyLine('No reading check was recorded for this term.');
  } else {
    const col = { skill: left + 8, score: left + 178, change: left + 288, level: left + 372 };
    const head = () => tableHead([['Skill', col.skill], ['Score', col.score], ['Progress', col.change], ['Level', col.level]]);
    ensure(40);
    head();
    report.reading.forEach((skill, i) => {
      const rowHeight = 24;
      if (y + rowHeight > bottom()) {
        newPage();
        head();
      }
      if (i % 2 === 1) doc.rect(left, y, width, rowHeight).fill(C.surface);
      const mid = y + rowHeight / 2;
      font('normal', 10, C.text);
      write(skill.label, col.skill, mid - 5, { width: 164, ellipsis: true });
      font('bold', 10, C.text);
      write(scoreText(skill.subtask, skill.score), col.score, mid - 5);

      if (skill.previous_score == null) {
        font('normal', 9.5, C.subtle);
        write('First check', col.change, mid - 4.5);
      } else {
        const diff = Number(skill.score) - Number(skill.previous_score);
        const from = ` from ${number(skill.previous_score)}`;
        if (diff === 0) {
          font('normal', 9.5, C.muted);
          write(`Same as before`, col.change, mid - 4.5);
        } else {
          const up = diff > 0;
          const color = up ? C.green : C.amber;
          const tx = col.change;
          if (up) doc.polygon([tx, mid + 3], [tx + 7, mid + 3], [tx + 3.5, mid - 3]).fill(color);
          else doc.polygon([tx, mid - 3], [tx + 7, mid - 3], [tx + 3.5, mid + 3]).fill(color);
          font('bold', 9.5, color);
          const amount = number(Math.abs(diff));
          write(amount, tx + 11, mid - 4.5);
          const amountWidth = doc.widthOfString(amount);
          font('normal', 9.5, C.subtle);
          write(from, tx + 11 + amountWidth, mid - 4.5);
        }
      }

      const level = LEVELS[skill.level];
      if (level) {
        const text = `${level.label}${audience === 'staff' && skill.provisional ? ' *' : ''}`;
        font('bold', 8.5);
        const pillWidth = doc.widthOfString(text) + 16;
        doc.roundedRect(col.level, mid - 8, pillWidth, 16, 8).fill(level.bg);
        font('bold', 8.5, level.fg);
        write(text, col.level + 8, mid - 4);
      } else {
        font('normal', 9.5, C.subtle);
        write(audience === 'staff' ? 'No benchmark' : '–', col.level, mid - 4.5);
      }
      y += rowHeight;
      doc.moveTo(left, y).lineTo(right, y).lineWidth(0.5).strokeColor(C.border).stroke();
    });
    y += 8;
    const notes = ['Per-minute scores count the correct answers read in one minute; the others are a percentage of the questions.'];
    if (report.provisional && audience === 'staff') {
      notes.push('* Provisional benchmark: treat this level as a guide until the benchmarks are confirmed.');
    }
    if (report.levels_pending && audience === 'parent') {
      notes.push('Some scores are shown without a level until the benchmarks for them are confirmed.');
    }
    font('normal', 7.5, C.subtle);
    for (const note of notes) {
      ensure(12);
      doc.text(tidy(note), left, y, { width, lineGap: 1.5 });
      y = doc.y + 2;
    }
    y += 10;
  }

  // ---- Learning pathway (staff only) --------------------------------------------------
  if (audience === 'staff' && report.pathway) {
    section('Learning pathway');
    if (!report.pathway.total) {
      emptyLine('No pathway is open for this class.');
    } else {
      ensure(40);
      const { done, total } = report.pathway;
      font('bold', 10, C.text);
      write(`${done} of ${total} activities done`, left, y);
      const barLeft = left + 150;
      const barWidth = width - 150;
      doc.roundedRect(barLeft, y + 2, barWidth, 7, 3.5).fill(C.track);
      if (done) doc.roundedRect(barLeft, y + 2, Math.max(7, (done / total) * barWidth), 7, 3.5).fill(C.brand);
      y += 18;
      if (report.pathway.focus.length) {
        const next = tidy(report.pathway.focus.join('   ·   '));
        font('bold', 9.5, C.muted);
        const lead = 'Next: ';
        font('normal', 9.5);
        const height = doc.heightOfString(lead + next, { width });
        ensure(height + 4);
        font('bold', 9.5, C.muted);
        doc.text(lead, left, y, { continued: true, width });
        font('normal', 9.5, C.body);
        doc.text(next, { width });
        y = doc.y;
      }
      y += 12;
    }
  }

  // ---- Teacher's comment -----------------------------------------------------------
  if (report.comment) {
    font('normal', 10.5);
    const textHeight = doc.heightOfString(tidy(report.comment), { width: width - 40, lineGap: 3 });
    const signed = report.class_teacher ? `${report.class_teacher}, class teacher` : null;
    const boxHeight = textHeight + 22 + (signed ? 16 : 0);
    if (y + 26 + boxHeight > bottom()) newPage();
    section("Teacher's comment");
    doc.roundedRect(left, y, width, boxHeight, 8).fill(C.brandSoft);
    doc.rect(left, y, 4, boxHeight).fill(C.brand);
    font('normal', 10.5, C.body);
    doc.text(tidy(report.comment), left + 22, y + 13, { width: width - 40, lineGap: 3 });
    if (signed) {
      font('bold', 9, C.brandDeep);
      write(`– ${signed}`, left + 22, doc.y + 3, { width: width - 40, align: 'right' });
    }
    y += boxHeight + 10;
  }

  // ---- Signatures --------------------------------------------------------------------
  ensure(40);
  const half = (width - 32) / 2;
  [['Class teacher', left], ['Parent or guardian', left + half + 32]].forEach(([who, x]) => {
    doc.moveTo(x, y + 24).lineTo(x + half * 0.62, y + 24).lineWidth(0.75).strokeColor(C.muted).stroke();
    doc.moveTo(x + half * 0.7, y + 24).lineTo(x + half, y + 24).stroke();
    font('normal', 8.5, C.subtle);
    write(`${who} signature`, x, y + 29);
    write('Date', x + half * 0.7, y + 29);
  });

  // ---- Footer on every page -----------------------------------------------------------
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i += 1) {
    doc.switchToPage(pages.start + i);
    const savedBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0; // writing in the margin must not start a new page
    const fy = doc.page.height - PAGE.margin - 14;
    doc.moveTo(left, fy - 8).lineTo(right, fy - 8).lineWidth(0.5).strokeColor(C.border).stroke();
    font('normal', 8, C.subtle);
    write(`Issued ${issuedOn(now)} · Edulens`, left, fy);
    if (audience === 'staff') {
      write('Staff copy: includes support levels', left, fy, { width, align: 'center' });
    }
    write(`Page ${i + 1} of ${pages.count}`, left, fy, { width, align: 'right' });
    doc.page.margins.bottom = savedBottom;
  }

  doc.end();
});
