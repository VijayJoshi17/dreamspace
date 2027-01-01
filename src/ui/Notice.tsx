import { X } from 'lucide-react';
import { useProjects } from '../store/projects';

/** A message that stays until it is dismissed. */
export function Notice() {
  // The dialog shows it itself.
  const notice = useProjects((s) => (s.dialog ? null : s.notice));
  const setNotice = useProjects((s) => s.setNotice);
  return (
    <div role="alert" className="notice-area">
      {notice && (
        <div className="notice">
          {notice}
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss"
            onClick={() => setNotice(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
