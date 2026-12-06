import { useState } from 'react';
import { Button, Table } from 'react-bootstrap';
import { Link, useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArchiveX, LuShieldCheck } from 'react-icons/lu';
import { useMutation } from '../../../hooks/useMutation';
import { capitalize, formatDate, plural } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';

/** Privacy › Keeping records: learners gone longer than the retention period, to anonymise. */
const PrivacyRecords = () => {
  const { data, reload } = useOutletContext();
  const [confirming, setConfirming] = useState(false);
  const anonymise = useMutation();
  const due = data.due_for_anonymisation;

  return (
    <section className="el-panel" aria-labelledby="retention-heading">
      <header className="el-panel__header">
        <div>
          <h2 id="retention-heading" className="el-panel__title">
            Keeping records
          </h2>
          <p className="el-panel__subtitle">Records are kept for {data.retention_years} years after a learner leaves, then anonymised.</p>
        </div>
        {due.length > 0 && (
          <Button variant="outline-danger" onClick={() => setConfirming(true)} className="d-inline-flex align-items-center gap-2">
            <LuArchiveX aria-hidden="true" /> Anonymise {plural(due.length, 'record')}
          </Button>
        )}
      </header>
      {due.length === 0 ? (
        <EmptyState icon={LuShieldCheck} title="Nothing to anonymise" compact>
          No learner has been gone for more than {data.retention_years} years.
        </EmptyState>
      ) : (
        <div className="el-table-wrap" tabIndex={0} role="region" aria-label="Records due to be anonymised">
          <Table className="el-table mb-0">
            <thead>
              <tr>
                <th scope="col">Learner</th>
                <th scope="col">Status</th>
                <th scope="col">Left</th>
              </tr>
            </thead>
            <tbody>
              {due.map((l) => (
                <tr key={l.learner_id}>
                  <td>
                    <Link to={`/school-admin/learners/${l.learner_id}`} className="el-cell-primary">
                      {l.first_name} {l.last_name}
                    </Link>
                  </td>
                  <td>{capitalize(l.academic_status)}</td>
                  <td className="tabular-nums">{formatDate(l.left_at)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        show={confirming}
        title={`Anonymise ${plural(due.length, 'record')}?`}
        confirmLabel="Anonymise"
        onClose={() => setConfirming(false)}
        onConfirm={async () => {
          const result = await anonymise.run('post', '/api/school-admin/privacy/anonymise', {
            learner_ids: due.map((l) => l.learner_id),
          });
          if (result.ok) {
            toast.success(result.message);
            reload();
          }
          return result;
        }}
      >
        Names, birthdays, admission numbers, parent details and links, notes, teachers’ comments, conversations and consent
        records are removed for good. Marks stay, as “Former learner”, for the school’s reports. This can’t be undone. Export a
        record first if anyone has asked for it.
      </ConfirmDialog>
    </section>
  );
};

export default PrivacyRecords;
