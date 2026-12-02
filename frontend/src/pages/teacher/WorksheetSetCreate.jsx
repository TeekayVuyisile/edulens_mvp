import { useState } from 'react';
import { Alert, Button, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuSave, LuSparkles } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { gradeLabel } from '../../lib/format';
import { SUBTASK_KEYS, SUBTASKS } from '../../lib/literacy';
import { newDeviceId } from '../../lib/messaging';
import { LEVEL_LABELS, levelForGroup, WORKSHEET_LEVELS } from '../../lib/worksheetLevels';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FormAlert from '../../components/ui/FormAlert';
import FilterTabs from '../../components/ui/FilterTabs';
import WorksheetDocument from '../../components/worksheets/WorksheetDocument';

const WORKSHEET_LANGUAGES = ['English', 'Afrikaans', 'isiZulu', 'isiXhosa', 'Sepedi', 'Setswana', 'Sesotho'];
const GENERATION_TIMEOUT = 120_000;

const WorksheetSetCreate = () => {
  useDocumentTitle('New worksheet set');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestId = searchParams.get('request');
  const classesQuery = useApi('/api/teacher/classes');
  const options = useApi('/api/teacher/worksheets/options');
  const opened = useApi(requestId ? `/api/teacher/worksheets/requests/${requestId}` : null);

  const [form, setForm] = useState(null);
  const [level, setLevel] = useState('support');
  const [drafts, setDrafts] = useState(null);
  const [syncedRequest, setSyncedRequest] = useState(null);
  const [assignments, setAssignments] = useState(null);
  const [saveProblem, setSaveProblem] = useState(null);
  const generate = useMutation();
  const save = useMutation();

  const classes = classesQuery.data?.classes ?? [];
  if (classes.length && options.data && !form) {
    const linked = classes.find((klass) => klass.class_id === searchParams.get('class'));
    const chosen = linked ?? classes[0];
    const teaching = WORKSHEET_LANGUAGES.includes(chosen.language_of_teaching) ? chosen.language_of_teaching : 'English';
    const asked = searchParams.get('language');
    const skill = searchParams.get('skill');
    setForm({
      class_id: chosen.class_id,
      grade_level: chosen.grade_level,
      language: asked && WORKSHEET_LANGUAGES.includes(asked) ? asked : teaching,
      skill: skill && SUBTASKS[skill] ? skill : '',
      concept: '',
    });
  }

  const request = opened.data?.request ?? null;
  if (request !== syncedRequest) {
    setSyncedRequest(request);
    setDrafts(request?.content?.kind === 'set' ? request.content.levels : null);
    setLevel('support');
    setAssignments(null);
  }

  const groupsQuery = useApi(form?.class_id ? `/api/teacher/classes/${form.class_id}/reading-groups` : null);
  const groups = groupsQuery.data?.groups ?? [];
  if (drafts && groupsQuery.data && !assignments) {
    setAssignments(groups.map((group) => ({
      group_id: group.group_id,
      name: group.name,
      level: levelForGroup(group.members),
    })));
  }

  if (!classesQuery.data && !classesQuery.error) {
    return (
      <div className="text-center text-body-secondary py-5">
        <Spinner size="sm" className="me-2" aria-hidden="true" /> Loading…
      </div>
    );
  }
  if (classesQuery.error) {
    return (
      <EmptyState icon={LuSparkles} title="Couldn’t load your classes" action={<Button onClick={classesQuery.reload}>Try again</Button>}>
        {classesQuery.error}
      </EmptyState>
    );
  }
  if (classes.length === 0) {
    return (
      <EmptyState icon={LuSparkles} title="You need a class first">
        Worksheet sets are made for one of your classes. Ask your school admin to assign you to a class.
      </EmptyState>
    );
  }
  if (!form || !options.data) {
    return options.error ? (
      <EmptyState icon={LuSparkles} title="Couldn’t load the worksheet maker" action={<Button onClick={options.reload}>Try again</Button>}>
        {options.error}
      </EmptyState>
    ) : (
      <div className="text-center text-body-secondary py-5">
        <Spinner size="sm" className="me-2" aria-hidden="true" /> Loading…
      </div>
    );
  }

  const ai = options.data.ai;
  const limitReached = ai.usedToday >= ai.dailyLimit;
  const chosenClass = classes.find((klass) => klass.class_id === form.class_id);
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const fieldError = (name) => generate.fieldErrors[name] && <Form.Text className="text-danger d-block">{generate.fieldErrors[name]}</Form.Text>;

  const onClass = (classId) => {
    const klass = classes.find((item) => item.class_id === classId);
    const teaching = WORKSHEET_LANGUAGES.includes(klass.language_of_teaching) ? klass.language_of_teaching : form.language;
    set({ class_id: classId, grade_level: klass.grade_level, language: teaching });
    setAssignments(null);
  };

  const runGenerate = async (e) => {
    e.preventDefault();
    const result = await generate.run(
      'post',
      '/api/teacher/worksheets/sets/generate',
      { ...form, concept: form.concept.trim(), skill: form.skill || null },
      { timeout: GENERATION_TIMEOUT }
    );
    if (result.ok) {
      setSearchParams({ request: result.data.request.request_id }, { replace: true });
      options.reload();
    }
  };

  const saveSet = async () => {
    setSaveProblem(null);
    const result = await save.run('post', '/api/teacher/worksheets/sets', {
      id: newDeviceId(),
      request_id: request.request_id,
      class_id: form.class_id,
      worksheets: drafts,
      assignments: (assignments ?? []).map(({ group_id, level: groupLevel }) => ({ group_id, level: groupLevel })),
    });
    if (!result.ok) setSaveProblem(result.response?.data?.problems?.join(' · ') ?? result.message);
    if (result.ok) {
      toast.success(result.message || 'Saved');
      navigate(`/teacher/worksheets/sets/${result.data.set.set_id}`);
    } else if (result.response?.data?.set_id) {
      navigate(`/teacher/worksheets/sets/${result.response.data.set_id}`);
    }
  };

  return (
    <>
      <PageHeader
        back={{ to: '/teacher/worksheets', label: 'Worksheets' }}
        title="New worksheet set"
        description="One idea, three versions. Each reading group gets the version closest to its level. Nothing about a child is sent to the AI."
      />
      <Row className="g-4">
        <Col xl={5}>
          <section className="el-panel" aria-labelledby="set-form-heading">
            <div className="el-panel__header">
              <h2 id="set-form-heading" className="el-panel__title">The idea</h2>
            </div>
            <Form onSubmit={runGenerate}>
              <FormAlert variant="danger">{generate.error}</FormAlert>
              {!ai.configured && (
                <Alert variant="warning">AI worksheets aren’t set up on this server yet. Ask your administrator to add a Groq or OpenAI API key.</Alert>
              )}
              <Form.Group controlId="set-class" className="mb-3">
                <Form.Label>Class</Form.Label>
                <Form.Select value={form.class_id} onChange={(e) => onClass(e.target.value)} disabled={Boolean(drafts)}>
                  {classes.map((klass) => (
                    <option key={klass.class_id} value={klass.class_id}>
                      {klass.class_name} · {gradeLabel(klass.grade_level)}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group controlId="set-concept" className="mb-3">
                <Form.Label>What are you teaching?</Form.Label>
                <Form.Control
                  value={form.concept}
                  maxLength={200}
                  placeholder="For example, the b sound"
                  onChange={(e) => set({ concept: e.target.value })}
                  disabled={Boolean(drafts)}
                />
                {fieldError('concept')}
              </Form.Group>
              <Form.Group controlId="set-skill" className="mb-3">
                <Form.Label>Reading skill</Form.Label>
                <Form.Select value={form.skill} onChange={(e) => set({ skill: e.target.value })} disabled={Boolean(drafts)}>
                  <option value="">No particular skill</option>
                  {SUBTASK_KEYS.map((key) => (
                    <option key={key} value={key}>{SUBTASKS[key].label}</option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group controlId="set-language" className="mb-3">
                <Form.Label>Language</Form.Label>
                <Form.Select value={form.language} onChange={(e) => set({ language: e.target.value })} disabled={Boolean(drafts)}>
                  {WORKSHEET_LANGUAGES.map((language) => (
                    <option key={language} value={language}>{language}</option>
                  ))}
                </Form.Select>
              </Form.Group>
              <p className="el-cell-secondary">For {chosenClass?.class_name}, {gradeLabel(form.grade_level)}. Today: {ai.usedToday} of {ai.dailyLimit} (a set counts as one).</p>
              <Button
                type="submit"
                className="w-100 d-inline-flex align-items-center justify-content-center gap-2"
                disabled={generate.pending || !ai.configured || limitReached || form.concept.trim().length < 3 || Boolean(drafts)}
              >
                {generate.pending ? <Spinner size="sm" aria-hidden="true" /> : <LuSparkles aria-hidden="true" />}
                {generate.pending ? 'Writing three worksheets…' : 'Create the set'}
              </Button>
              {limitReached && <p className="el-cell-secondary text-center mt-2 mb-0">You’ve reached today’s limit.</p>}
            </Form>
          </section>
        </Col>
        <Col xl={7}>
          {!drafts ? (
            <section className="el-panel">
              <EmptyState icon={LuSparkles} title="The three versions will show here">
                Support is shorter, with familiar words. Core is the main practice. Extend is a little longer. Printed pages use the group’s name, not these words.
              </EmptyState>
            </section>
          ) : (
            <section className="el-panel" aria-labelledby="set-preview-heading">
              <div className="el-panel__header">
                <h2 id="set-preview-heading" className="el-panel__title">{request.content.concept}</h2>
              </div>
              <FilterTabs
                label="Worksheet level"
                value={level}
                onChange={setLevel}
                options={WORKSHEET_LEVELS.map((key) => ({ value: key, label: LEVEL_LABELS[key], count: drafts[key]?.questions.length }))}
              />
              <p className="el-cell-secondary mt-3">These words are for you. Learners see the group name when you print.</p>
              <WorksheetDocument
                worksheet={drafts[level]}
                meta={{ grade_level: form.grade_level, subject_name: chosenClass?.class_name }}
                onChange={(next) => setDrafts((current) => ({ ...current, [level]: next }))}
              />
              <h3 className="h6 mt-4">Which group uses which version</h3>
              {groups.length === 0 ? (
                <p className="el-cell-secondary">This class has no reading groups yet. You can save the set and assign groups later.</p>
              ) : (
                assignments?.map((assignment) => (
                  <Form.Group key={assignment.group_id} controlId={`assign-${assignment.group_id}`} className="mb-2">
                    <Form.Label>Worksheet for {assignment.name}</Form.Label>
                    <Form.Select
                      value={assignment.level}
                      onChange={(e) => setAssignments((current) => current.map((item) => (
                        item.group_id === assignment.group_id ? { ...item, level: e.target.value } : item
                      )))}
                    >
                      {WORKSHEET_LEVELS.map((key) => (
                        <option key={key} value={key}>{LEVEL_LABELS[key]}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                ))
              )}
              <FormAlert variant="danger">{saveProblem}</FormAlert>
              <Button onClick={saveSet} disabled={save.pending} className="mt-3 d-inline-flex align-items-center gap-2">
                {save.pending ? <Spinner size="sm" aria-hidden="true" /> : <LuSave aria-hidden="true" />}
                Save to the library
              </Button>
              {request.saved_worksheet_id && (
                <p className="mt-2 mb-0"><Link to="/teacher/worksheets">This set is already saved.</Link></p>
              )}
            </section>
          )}
        </Col>
      </Row>
    </>
  );
};

export default WorksheetSetCreate;
