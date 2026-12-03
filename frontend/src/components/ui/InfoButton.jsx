import { useId, useState } from 'react';
import { Button, Modal } from 'react-bootstrap';
import { LuInfo } from 'react-icons/lu';

/**
 * A large info icon. The explanation lives in a modal so the page itself stays short.
 * `label` is the button name for screen readers; `title` is the modal heading.
 */
const InfoButton = ({ label, title, children }) => {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const close = () => setOpen(false);

  return (
    <>
      <button type="button" className="el-info-btn" aria-label={label} onClick={() => setOpen(true)}>
        <LuInfo aria-hidden="true" />
      </button>
      <Modal show={open} onHide={close} centered scrollable aria-labelledby={titleId} dialogClassName="el-info-modal">
        <Modal.Header closeButton>
          <Modal.Title id={titleId} as="h2" className="h5 mb-0">
            {title}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="el-info-copy">{children}</Modal.Body>
        <Modal.Footer>
          <Button variant="primary" onClick={close}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default InfoButton;
