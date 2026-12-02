import { Button, Modal } from 'react-bootstrap';

const markText = (value) => (value == null || value === '' ? 'no mark' : value);

/** Both versions of a mark, so the teacher can choose. */
const MarkConflictDialog = ({ conflicts, onKeepMine, onKeepSaved }) => (
  <Modal show={Boolean(conflicts?.length)} onHide={onKeepSaved} aria-labelledby="mark-conflict-title">
    <Modal.Header closeButton>
      <Modal.Title id="mark-conflict-title">These marks were changed on another device</Modal.Title>
    </Modal.Header>
    <Modal.Body>
      <ul className="el-list">
        {(conflicts ?? []).map((row) => (
          <li key={row.learner_id}>
            <div>
              <div className="el-cell-primary">
                {row.first_name} {row.last_name}
              </div>
              <div className="el-cell-secondary">
                Yours: {markText(row.yours?.marks_obtained)} · Saved: {markText(row.saved?.marks_obtained)}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Modal.Body>
    <Modal.Footer>
      <Button variant="light" onClick={onKeepSaved}>
        Keep the saved marks
      </Button>
      <Button onClick={onKeepMine}>Keep my marks</Button>
    </Modal.Footer>
  </Modal>
);

export default MarkConflictDialog;
