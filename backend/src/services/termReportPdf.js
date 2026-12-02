// Turns a term report into a PDF. Standard fonts only cover Latin text, so
// punctuation that those fonts cannot draw is rewritten first.

import PDFDocument from 'pdfkit';

const tidy = (value) => String(value ?? '')
  .replace(/[\u2018\u2019\u2032]/g, "'")
  .replace(/[\u201c\u201d]/g, '"')
  .replace(/[\u2013\u2014]/g, '-')
  .replace(/[^\t\n\r\x20-\xff]/g, '');

const LEVEL = {
  on_track: 'On track',
  needs_support: 'Needs support',
  urgent: 'Needs urgent support',
  extra_help: 'Getting extra help',
};

const heading = (doc, text) => {
  doc.moveDown(0.8);
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#1e1b4b').text(tidy(text));
  doc.moveDown(0.3);
  doc.font('Helvetica').fontSize(11).fillColor('#0f172a');
};

/**
 * @param {object} report the term report (staff or parent shape)
 * @param {'staff'|'parent'} audience
 * @returns {Promise<Buffer>}
 */
export const renderTermReport = (report, audience) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({ size: 'A4', margin: 54, compress: false });
  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));
  doc.on('end', () => resolve(Buffer.concat(chunks)));
  doc.on('error', reject);

  const learner = `${report.learner.first_name} ${report.learner.last_name}`;
  doc.font('Helvetica').fontSize(11).fillColor('#475569').text(tidy(report.school_name));
  doc.moveDown(0.2);
  doc.font('Helvetica-Bold').fontSize(20).fillColor('#1e1b4b').text(`Term ${report.term} report`);
  doc.moveDown(0.2);
  doc.font('Helvetica').fontSize(12).fillColor('#0f172a').text(tidy(`${learner} · ${report.class_name} · Grade ${report.grade_level} · ${report.year}`));

  heading(doc, 'Marks');
  if (report.subjects.length === 0) {
    doc.text('No marks recorded for this term.');
  } else {
    for (const subject of report.subjects) {
      doc.text(tidy(`${subject.subject_name}: ${subject.average}% · CAPS level ${subject.caps_level}`));
    }
  }

  heading(doc, 'Reading');
  if (report.reading.length === 0) {
    doc.text('No reading assessment recorded for this term.');
  } else {
    for (const skill of report.reading) {
      const change = skill.previous_score == null ? '' : ` (was ${skill.previous_score})`;
      const level = skill.level ? ` · ${LEVEL[skill.level]}` : '';
      doc.text(tidy(`${skill.label}: ${skill.score}${change}${level}`));
    }
  }
  if (report.provisional && audience === 'staff') {
    doc.moveDown(0.4);
    doc.fillColor('#475569').fontSize(10).text('These levels use provisional benchmarks. Treat them as a guide until the benchmarks are confirmed.');
    doc.fillColor('#0f172a').fontSize(11);
  }
  if (report.levels_pending && audience === 'parent') {
    doc.moveDown(0.4);
    doc.fillColor('#475569').fontSize(10).text('Some scores are shown without a level until the benchmarks for them are confirmed.');
    doc.fillColor('#0f172a').fontSize(11);
  }

  if (audience === 'staff' && report.pathway) {
    heading(doc, 'Learning pathway');
    doc.text(report.pathway.total
      ? `${report.pathway.done} of ${report.pathway.total} activities done.`
      : 'No pathway open for this class.');
    if (report.pathway.focus.length) doc.text(tidy(`Working on: ${report.pathway.focus.join(', ')}`));
  }

  if (report.comment) {
    heading(doc, "Teacher's comment");
    doc.text(tidy(report.comment));
  }

  doc.end();
});
