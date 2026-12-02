import { Button } from 'react-bootstrap';
import { useParams } from 'react-router-dom';
import { LuBookOpenCheck, LuPrinter } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { itemsOf, ON_LEARNER_SHEET, SUBTASKS } from '../../../lib/literacy';
import PageHeader from '../../../components/ui/PageHeader';
import EmptyState from '../../../components/ui/EmptyState';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import '../../../styles/literacy.css';

const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

/**
 * What the learner reads from: the letter and word grids and the story, in large print,
 * one task per page, in the same rows as the teacher's screen. Print once and reuse it
 * (laminated, ideally); the teacher marks on their phone, never on this sheet.
 */
const LearnerSheet = () => {
  const { formId } = useParams();
  const { data, loading, error, reload } = useApi(`/api/teacher/literacy/forms/${formId}`);
  const form = data?.form;
  useDocumentTitle(form ? `Learner sheet · ${form.title}` : 'Learner sheet');

  if (loading && !data) return <FullPageLoader label="Loading the sheet…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuBookOpenCheck} title="Couldn’t load this form" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const tasks = form.subtasks.filter((s) => ON_LEARNER_SHEET.includes(s.subtask));

  return (
    <>
      <PageHeader
        eyebrow="Learner sheet"
        title={form.title}
        description="Print this once for the learner to read from. You mark on your phone, not on the sheet."
        actions={
          <Button onClick={() => window.print()} className="d-inline-flex align-items-center gap-2">
            <LuPrinter aria-hidden="true" /> Print
          </Button>
        }
      />
      {tasks.length === 0 ? (
        <EmptyState icon={LuBookOpenCheck} title="Nothing to print">
          This form only has tasks the teacher says aloud.
        </EmptyState>
      ) : (
        <div className="el-sheet">
          {tasks.map((task) => {
            const def = SUBTASKS[task.subtask];
            return (
              <section key={task.subtask} className="el-sheet__page" aria-labelledby={`sheet-${task.subtask}`}>
                <h2 id={`sheet-${task.subtask}`} className="el-sheet__title">
                  {def.label}
                </h2>
                {def.kind === 'passage' ? (
                  <p className="el-sheet__story">{task.passage}</p>
                ) : (
                  <table className={`el-sheet__grid el-sheet__grid--${def.columns}`}>
                    <caption className="visually-hidden">{def.label}, read across each row</caption>
                    <tbody>
                      {chunk(itemsOf(task), def.columns).map((row, r) => (
                        <tr key={r}>
                          {row.map((item, i) => (
                            <td key={i}>{item}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
};

export default LearnerSheet;
