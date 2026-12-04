import { useId, useRef, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { LuFileText, LuImage, LuLink, LuPaperclip, LuVideo, LuX } from 'react-icons/lu';
import { videoProvider } from '../../lib/videoLinks';

// Files and links chosen while creating an assessment (R1). Nothing is uploaded here:
// the form saves the assessment first, then sends each item (AssessmentFormModal).
// The same rules as the server (middleware/uploadMiddleware.js) are checked up front,
// so a teacher hears about a wrong file before pressing Save.

const RESOURCE_EXTENSIONS = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt', '.jpg', '.jpeg', '.png', '.gif', '.webp'];
const RESOURCE_MAX_MB = 5;
const IMAGE = /\.(jpe?g|png|gif|webp)$/i;

const extension = (name) => (name.match(/\.[^.]+$/)?.[0] ?? '').toLowerCase();
const fileSize = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
let nextKey = 0;

/**
 * items: [{ key, kind: 'file', file } | { key, kind: 'link', url, name }]; onChange(items).
 */
const ResourcePicker = ({ items, onChange, disabled }) => {
  const fileInput = useRef(null);
  const ids = useId();
  const [link, setLink] = useState(null); // null, or { url, name } while adding one
  const [problems, setProblems] = useState([]);
  const [linkError, setLinkError] = useState(null);

  const addFiles = (fileList) => {
    const rejected = [];
    const accepted = [];
    for (const file of fileList) {
      if (!RESOURCE_EXTENSIONS.includes(extension(file.name))) rejected.push(`${file.name}: not a PDF, Word, PowerPoint, text file or image`);
      else if (file.size > RESOURCE_MAX_MB * 1024 * 1024) rejected.push(`${file.name}: larger than ${RESOURCE_MAX_MB} MB`);
      else accepted.push({ key: `f${(nextKey += 1)}`, kind: 'file', file });
    }
    setProblems(rejected);
    if (accepted.length) onChange([...items, ...accepted]);
    if (fileInput.current) fileInput.current.value = '';
  };

  const addLink = () => {
    const url = link.url.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setLinkError('Enter a link starting with https://');
      return;
    }
    const provider = videoProvider(url);
    onChange([...items, { key: `l${(nextKey += 1)}`, kind: 'link', url, name: link.name.trim(), provider }]);
    setLink(null);
    setLinkError(null);
  };

  return (
    <fieldset className="el-resource-picker" disabled={disabled}>
      <legend className="form-label mb-1">
        Resources <span className="text-body-secondary fw-normal">(optional)</span>
      </legend>
      <p className="el-cell-secondary small mb-2">
        The worksheet, memo or a video for this assessment. PDF, Word, PowerPoint or images up to {RESOURCE_MAX_MB} MB, or a
        link. YouTube, Vimeo and Google Drive videos play inside Edulens.
      </p>

      {items.length > 0 && (
        <ul className="el-resource-picker__list" aria-label="Resources to add">
          {items.map((item) => {
            const Icon = item.kind === 'link' ? (item.provider ? LuVideo : LuLink) : IMAGE.test(item.file.name) ? LuImage : LuFileText;
            const label = item.kind === 'link' ? item.name || item.url : item.file.name;
            return (
              <li key={item.key}>
                <span className="el-resource-icon" aria-hidden="true">
                  <Icon />
                </span>
                <span className="el-resource-picker__text">
                  <span className="el-cell-primary text-truncate">{label}</span>
                  <span className="el-cell-secondary">
                    {item.kind === 'file' ? fileSize(item.file.size) : item.provider ? `${item.provider} video` : 'Link'}
                  </span>
                </span>
                <button
                  type="button"
                  className="el-icon-btn el-icon-btn--sm"
                  onClick={() => onChange(items.filter((i) => i.key !== item.key))}
                  aria-label={`Remove ${label}`}
                >
                  <LuX aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {problems.length > 0 && (
        <div role="alert">
          <ul className="el-resource-picker__problems">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {link ? (
        <div className="el-resource-picker__link">
          <Form.Group controlId={`${ids}-url`}>
            <Form.Label className="small">Link</Form.Label>
            <Form.Control
              type="url"
              inputMode="url"
              placeholder="https://"
              value={link.url}
              onChange={(e) => {
                setLink({ ...link, url: e.target.value });
                setLinkError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addLink();
                }
              }}
              isInvalid={Boolean(linkError)}
              autoFocus
            />
            <Form.Control.Feedback type="invalid">{linkError}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group controlId={`${ids}-name`}>
            <Form.Label className="small">
              Name <span className="text-body-secondary fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control value={link.name} onChange={(e) => setLink({ ...link, name: e.target.value })} placeholder="e.g. Counting song" />
          </Form.Group>
          {videoProvider(link.url) && (
            <p className="el-cell-secondary small mb-0 d-flex align-items-center gap-2">
              <LuVideo aria-hidden="true" /> A {videoProvider(link.url)} video: it will play inside Edulens.
            </p>
          )}
          <div className="d-flex gap-2">
            <Button size="sm" onClick={addLink}>
              Add link
            </Button>
            <Button size="sm" variant="light" onClick={() => setLink(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-wrap gap-2">
          <Button size="sm" variant="light" onClick={() => fileInput.current?.click()} className="d-inline-flex align-items-center gap-2">
            <LuPaperclip aria-hidden="true" /> Attach files
          </Button>
          <Button size="sm" variant="light" onClick={() => setLink({ url: '', name: '' })} className="d-inline-flex align-items-center gap-2">
            <LuLink aria-hidden="true" /> Add a link or video
          </Button>
          <input
            ref={fileInput}
            type="file"
            multiple
            className="visually-hidden"
            accept={RESOURCE_EXTENSIONS.join(',')}
            onChange={(e) => addFiles([...e.target.files])}
            aria-label="Attach files"
            tabIndex={-1}
          />
        </div>
      )}
    </fieldset>
  );
};

export default ResourcePicker;
