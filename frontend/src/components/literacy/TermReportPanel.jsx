import { useRef, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { LuDownload, LuFileText } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { capsLevel, TERMS } from '../../lib/format';
import { downloadFile } from '../../lib/download';
import { formatScore, LEVELS } from '../../lib/literacy';
import '../../styles/literacy.css';
import { newDeviceId } from '../../lib/messaging';
import EmptyState from '../ui/EmptyState';
import InfoButton from '../ui/InfoButton';

const PARENT_LEVEL = { on_track: 'On track', extra_help: 'Getting extra help' };

const baseFor = (role, learnerId) =>
  role === 'parent' ? `/api/parent/children/${learnerId}/term-report` : `/api/${role}/learners/${learnerId}/term-report`;

/** The term report: marks, reading, the teacher's comment, and a PDF made on the server. */
const TermReportPanel = ({ learner, role = 'teacher', canEdit = false }) => {
  const [term, setTerm] = useState('');
  const [draft, setDraft] = useState(null);
  const deviceId = useRef(newDeviceId());
  const base = baseFor(role, learner.learner_id);
  const { data, error, loading, reload } = useApi(base, { term: term || undefined, year: learner.academic_year });
  const save = useMutation();
  const report = data?.report;

  const download = async () => {
    const result = await downloadFile(`${base}.pdf`, { term: report?.term, year: report?.year });
    if (!result.ok) toast.error(result.message);
  };

  const onSave = async (event) => {
    event.preventDefault();
    const body = {
      year: report.year,
      term: report.term,
      comment: draft ?? report.comment ?? '',
    };
    if (report.updated_at) body.updated_at = report.updated_at;
    if (!report.comment_id) body.id = deviceId.current;
    const result = await save.run('put', base, body);
    if (result.ok) {
      toast.success(result.message || 'Comment saved');
      deviceId.current = newDeviceId();
      setDraft(null);
      reload();
    } else if (result.response?.comment) {
      toast.error(result.message);
      reload();
    }
  };

  return (
    <section className="el-panel" aria-labelledby="term-report-heading">
      <div className="el-panel__header">
        <div>
          <div className="el-title-row">
            <h2 id="term-report-heading" className="el-panel__title">
              Term report
            </h2>
            {role === 'parent' && (
              <InfoButton label="About the term report" title="Term report">
                <p>
                  Marks, reading scores and the teacher’s comment for {learner.first_name}, for one term. Download the
                  PDF if you want a copy to keep.
                </p>
                {report?.levels_pending && (
                  <p>Reading levels for this term are still being confirmed. The scores are shown on the page.</p>
                )}
              </InfoButton>
            )}
          </div>
          {role !== 'parent' && (
            <p className="el-panel__subtitle">Download a PDF, and write the comment that goes on it.</p>
          )}
        </div>
        {report && (
          <Button variant="light" size="sm" onClick={download} className="d-inline-flex align-items-center gap-2">
            <LuDownload aria-hidden="true" /> Download PDF
          </Button>
        )}
      </div>

      {error && !data ? (
        <EmptyState compact icon={LuFileText} title="Couldn’t load the term report" action={<Button onClick={reload}>Try again</Button>}>
          {error}
        </EmptyState>
      ) : loading && !report ? (
        <div className="el-panel__body text-body-secondary">Loading the term report…</div>
      ) : (
        report && (
          <>
            <div className="el-toolbar">
              <Form.Select aria-label="Term" value={term || String(report.term)} onChange={(e) => { setTerm(e.target.value); setDraft(null); }}>
                {TERMS.map((item) => (
                  <option key={item} value={item}>
                    Term {item}, {report.year}
                  </option>
                ))}
              </Form.Select>
            </div>
            <div className="el-panel__body d-grid gap-3">
              {report.subjects.length === 0 ? (
                <p className="el-cell-secondary mb-0">No marks recorded for this term.</p>
              ) : (
                <ul className="el-list">
                  {report.subjects.map((subject) => (
                    <li key={subject.subject_name}>
                      <span className="el-cell-primary">{subject.subject_name}</span>
                      <span className="tabular-nums">
                        {subject.average}% · L{capsLevel(subject.average)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {report.reading.length === 0 ? (
                <p className="el-cell-secondary mb-0">No reading assessment for this term.</p>
              ) : (
                <ul className="el-list">
                  {report.reading.map((row) => (
                    <li key={row.subtask}>
                      <div>
                        <div className="el-cell-primary">{row.label}</div>
                        {row.previous_score != null && (
                          <div className="el-cell-secondary">was {formatScore(row.subtask, row.previous_score)}</div>
                        )}
                      </div>
                      <span className="text-end">
                        <span className="tabular-nums fw-semibold">{formatScore(row.subtask, row.score)}</span>
                        {role === 'parent'
                          ? row.level && <div className="el-cell-secondary">{PARENT_LEVEL[row.level]}</div>
                          : row.level && <div className="el-cell-secondary">{LEVELS[row.level]?.label}</div>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {role !== 'parent' && report.provisional && (
                <p className="el-reading-note mb-0">These benchmarks are provisional until they are confirmed, so treat the levels as a guide.</p>
              )}
              {role !== 'parent' && report.pathway && (
                <p className="mb-0 el-cell-secondary">
                  Pathway: {report.pathway.done} of {report.pathway.total} done
                  {report.pathway.focus.length > 0 && ` · next: ${report.pathway.focus.join(', ')}`}
                </p>
              )}
              {canEdit ? (
                <Form onSubmit={onSave} className="d-grid gap-2">
                  <Form.Group controlId="term-report-comment">
                    <Form.Label>Comment for the report</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={3}
                      maxLength={2000}
                      value={draft ?? report.comment ?? ''}
                      onChange={(e) => setDraft(e.target.value)}
                    />
                  </Form.Group>
                  {save.error && <p className="text-danger mb-0">{save.error}</p>}
                  <div>
                    <Button type="submit" size="sm" disabled={save.pending}>
                      {save.pending ? 'Saving…' : 'Save comment'}
                    </Button>
                  </div>
                </Form>
              ) : (
                report.comment && <p className="el-parent-comment mb-0">{report.comment}</p>
              )}
            </div>
          </>
        )
      )}
    </section>
  );
};

export default TermReportPanel;
