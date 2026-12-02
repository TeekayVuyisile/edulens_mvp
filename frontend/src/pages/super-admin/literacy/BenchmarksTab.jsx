import { useId, useState } from 'react';
import { Button, Form, Modal, Spinner, Table } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { LuGauge } from 'react-icons/lu';
import { useApi } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { gradeLabel, plural } from '../../../lib/format';
import { TEACHING_LANGUAGES } from '../../../lib/languages';
import { SUBTASK_KEYS, SUBTASKS, TERMS, unitLabel } from '../../../lib/literacy';
import FilterTabs from '../../../components/ui/FilterTabs';
import EmptyState from '../../../components/ui/EmptyState';
import FormAlert from '../../../components/ui/FormAlert';
import StatusBadge from '../../../components/ui/StatusBadge';
import TableSkeleton from '../../../components/ui/TableSkeleton';

const GRADES = ['R', '1', '2', '3'];

/** Sets (or removes) the benchmark for one subtask and term. */
const BenchmarkModal = ({ cell, onClose, onSaved }) => {
  const titleId = useId();
  const save = useMutation();
  const { benchmark, language, grade, subtask, term } = cell;
  const [values, setValues] = useState({
    on_track: String(benchmark?.on_track ?? ''),
    at_risk: String(benchmark?.at_risk ?? ''),
    is_provisional: benchmark?.is_provisional ?? false,
    source: benchmark?.source ?? '',
  });
  const unit = unitLabel(subtask);

  const submit = async (e) => {
    e.preventDefault();
    const result = await save.run('put', '/api/super-admin/literacy/benchmarks', {
      language,
      grade_level: grade,
      subtask,
      term,
      on_track: values.on_track === '' ? null : Number(values.on_track),
      at_risk: values.at_risk === '' ? null : Number(values.at_risk),
      is_provisional: values.is_provisional,
      source: values.source.trim() || null,
    });
    if (result.ok) onSaved(result.message);
  };

  const remove = async () => {
    const result = await save.run('delete', `/api/super-admin/literacy/benchmarks/${benchmark.benchmark_id}`);
    if (result.ok) onSaved(result.message);
  };

  return (
    <Modal aria-labelledby={titleId} show onHide={onClose} centered>
      <Form onSubmit={submit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            {SUBTASKS[subtask].label}, term {term}
            <div className="small fw-normal text-body-secondary mt-1">
              {language} · {gradeLabel(grade)} · measured in {unit}
            </div>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FormAlert variant="danger">{save.error}</FormAlert>
          <div className="row g-3 mb-3">
            <Form.Group className="col-6" controlId="benchmark-on-track">
              <Form.Label>On track from</Form.Label>
              <Form.Control
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={values.on_track}
                onChange={(e) => setValues({ ...values, on_track: e.target.value })}
                isInvalid={Boolean(save.fieldErrors.on_track)}
                autoFocus
              />
              <Form.Control.Feedback type="invalid">{save.fieldErrors.on_track}</Form.Control.Feedback>
            </Form.Group>
            <Form.Group className="col-6" controlId="benchmark-at-risk">
              <Form.Label>At risk below</Form.Label>
              <Form.Control
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={values.at_risk}
                onChange={(e) => setValues({ ...values, at_risk: e.target.value })}
                isInvalid={Boolean(save.fieldErrors.at_risk)}
              />
              <Form.Control.Feedback type="invalid">{save.fieldErrors.at_risk}</Form.Control.Feedback>
            </Form.Group>
          </div>
          <p className="small text-body-secondary">
            Results between the two need support, and below “at risk” need urgent support.
          </p>
          <Form.Group className="mb-3" controlId="benchmark-source">
            <Form.Label>
              Source <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control
              value={values.source}
              onChange={(e) => setValues({ ...values, source: e.target.value })}
              placeholder="e.g. DBE reading benchmarks, 2025"
              isInvalid={Boolean(save.fieldErrors.source)}
            />
            <Form.Control.Feedback type="invalid">{save.fieldErrors.source}</Form.Control.Feedback>
          </Form.Group>
          <Form.Check
            id="benchmark-provisional"
            label="Provisional: not yet confirmed by the client or the teacher committee"
            checked={values.is_provisional}
            onChange={(e) => setValues({ ...values, is_provisional: e.target.checked })}
          />
        </Modal.Body>
        <Modal.Footer>
          {benchmark && (
            <Button variant="outline-danger" className="me-auto" onClick={remove} disabled={save.pending}>
              Remove
            </Button>
          )}
          <Button variant="light" onClick={onClose} disabled={save.pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.pending}>
            {save.pending && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            Save benchmark
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

const BenchmarksTab = () => {
  const [language, setLanguage] = useState('English');
  const [grade, setGrade] = useState('1');
  const { data, loading, error, reload } = useApi('/api/super-admin/literacy/benchmarks', { language, grade });
  const [cell, setCell] = useState(null);
  const benchmarks = data?.benchmarks ?? [];
  const find = (subtask, term) => benchmarks.find((b) => b.subtask === subtask && b.term === term);
  const provisional = benchmarks.filter((b) => b.is_provisional).length;

  return (
    <>
      <div className="el-toolbar">
        <FilterTabs label="Grade" value={grade} onChange={setGrade} options={GRADES.map((g) => ({ value: g, label: gradeLabel(g) }))} />
        <Form.Select aria-label="Language" value={language} onChange={(e) => setLanguage(e.target.value)}>
          {TEACHING_LANGUAGES.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </Form.Select>
      </div>

      {provisional > 0 && (
        <div className="el-callout el-callout--warning m-3">
          <div className="el-callout__text">
            <h3 className="el-callout__title">{plural(provisional, 'benchmark is', 'benchmarks are')} provisional</h3>
            <p className="mb-0 small">
              They are starting points, not published norms. Replace them with the DBE’s reading benchmarks or values the teacher committee agrees,
              and untick “provisional” when you do.
            </p>
          </div>
        </div>
      )}

      {error && !data ? (
        <EmptyState icon={LuGauge} title="Couldn’t load the benchmarks" action={<Button onClick={reload}>Try again</Button>}>
          {error}
        </EmptyState>
      ) : (
        <div className="el-table-wrap el-literacy-benchmarks" tabIndex={0} role="region" aria-label={`${language} ${gradeLabel(grade)} benchmarks`}>
          <Table className="el-table mb-0" hover={false}>
            <caption className="visually-hidden">
              On-track value / at-risk value for each subtask and term. Select a value to change it.
            </caption>
            <thead>
              <tr>
                <th scope="col">Subtask</th>
                {TERMS.map((t) => (
                  <th key={t} scope="col" className="text-center">
                    Term {t}
                  </th>
                ))}
              </tr>
            </thead>
            {loading && !data ? (
              <TableSkeleton rows={7} columns={5} />
            ) : (
              <tbody>
                {SUBTASK_KEYS.map((subtask) => (
                  <tr key={subtask}>
                    <th scope="row">
                      <div className="el-cell-primary">{SUBTASKS[subtask].label}</div>
                      <div className="el-cell-secondary">{unitLabel(subtask, { short: true })}</div>
                    </th>
                    {TERMS.map((term) => {
                      const b = find(subtask, term);
                      const label = b
                        ? `${SUBTASKS[subtask].label}, term ${term}: on track from ${b.on_track}, at risk below ${b.at_risk}${b.is_provisional ? ' (provisional)' : ''}. Change`
                        : `Add a benchmark for ${SUBTASKS[subtask].label}, term ${term}`;
                      return (
                        <td key={term} className="text-center">
                          <button
                            type="button"
                            className={`el-benchmark-cell ${b?.is_provisional ? 'is-provisional' : ''}`}
                            aria-label={label}
                            onClick={() => setCell({ benchmark: b, language, grade, subtask, term })}
                          >
                            {b ? (
                              <>
                                <span className="tabular-nums fw-semibold">{b.on_track}</span>
                                <span className="text-body-secondary tabular-nums"> / {b.at_risk}</span>
                              </>
                            ) : (
                              <span className="text-body-secondary">Add</span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            )}
          </Table>
        </div>
      )}
      <p className="small text-body-secondary px-3 py-2 mb-0 d-flex flex-wrap align-items-center gap-2">
        <span>Each value is “on track from / at risk below”.</span>
        {provisional > 0 && (
          <span className="d-inline-flex align-items-center gap-1">
            <StatusBadge status="provisional" /> values are underlined with dashes.
          </span>
        )}
      </p>

      {cell && (
        <BenchmarkModal
          cell={cell}
          onClose={() => setCell(null)}
          onSaved={(message) => {
            setCell(null);
            toast.success(message);
            reload();
          }}
        />
      )}
    </>
  );
};

export default BenchmarksTab;
