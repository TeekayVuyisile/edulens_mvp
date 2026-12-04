import { useId } from 'react';
import { Modal } from 'react-bootstrap';
import { LuExternalLink } from 'react-icons/lu';

/**
 * Plays a video resource inside Edulens. `resource` has `video` ({ provider_name,
 * embed_url }) from the server. The player only loads when opened, so a list of
 * videos uses no data until someone presses Play.
 */
const VideoPlayerModal = ({ resource, onClose }) => {
  const titleId = useId();
  const video = resource?.video;
  return (
    <Modal show={Boolean(video)} onHide={onClose} centered size="lg" aria-labelledby={titleId} dialogClassName="el-video-modal">
      <Modal.Header closeButton>
        <Modal.Title id={titleId} as="h2" className="h5 mb-0 text-truncate">
          {resource?.resource_name}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="p-0">
        {video && (
          <div className="el-video-frame">
            <iframe
              src={video.embed_url}
              title={`${resource.resource_name} (${video.provider_name} video)`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
            />
          </div>
        )}
      </Modal.Body>
      <Modal.Footer className="justify-content-between">
        <span className="small text-body-secondary">Streams from {video?.provider_name}, which uses mobile data.</span>
        {/* A real link (Button as="a" would announce itself as a button). */}
        <a
          href={resource?.resource_url}
          target="_blank"
          rel="noreferrer noopener"
          className="btn btn-light btn-sm d-inline-flex align-items-center gap-2"
        >
          <LuExternalLink aria-hidden="true" /> Open on {video?.provider_name}
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      </Modal.Footer>
    </Modal>
  );
};

export default VideoPlayerModal;
