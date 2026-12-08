import { useEffect, useState } from 'react';
import { FolderOpen, Image as ImageIcon, Link2, Pin, X } from 'lucide-react';
import { CATEGORIES, parseGoogleDriveUrl } from '../utils/drive';

export default function LinkModal({ isOpen, onClose, onSave, initialLink }) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState('Party');
  const [eventDate, setEventDate] = useState('');
  const [notes, setNotes] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialLink) {
      setTitle(initialLink.title || '');
      setUrl(initialLink.url || '');
      setCategory(initialLink.category || 'Party');
      setEventDate(initialLink.eventDate || '');
      setNotes(initialLink.notes || '');
      setIsPinned(Boolean(initialLink.isPinned));
    } else {
      setTitle('');
      setUrl('');
      setCategory('Party');
      setEventDate('');
      setNotes('');
      setIsPinned(false);
    }
    setError('');
  }, [isOpen, initialLink]);

  if (!isOpen) return null;

  const parsedPreview = url.trim() ? parseGoogleDriveUrl(url) : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Please enter an event or album title.');
      return;
    }

    const parsed = parseGoogleDriveUrl(url);
    if (!parsed.valid) {
      setError(parsed.error);
      return;
    }

    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        url: parsed.normalizedUrl,
        driveType: parsed.driveType,
        driveId: parsed.driveId,
        category,
        eventDate: eventDate || null,
        notes: notes.trim(),
        isPinned,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save link.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{initialLink ? 'Edit Event Drive Link' : 'Add Event Drive Link'}</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 3 }}>
              Store Google Drive folders or photo links from any event.
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="alert-box alert-error" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="link-title">
              Event / Album Name
            </label>
            <input
              id="link-title"
              className="field-input"
              type="text"
              maxLength={120}
              placeholder="e.g. Goa Beach Trip 2026"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="link-url">
              <span>Google Drive URL</span>
              {parsedPreview?.valid && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: '#7dd3fc',
                    fontSize: '0.75rem',
                  }}
                >
                  {parsedPreview.driveType === 'folder' ? (
                    <>
                      <FolderOpen size={13} /> Drive Folder
                    </>
                  ) : parsedPreview.driveType === 'file' ? (
                    <>
                      <ImageIcon size={13} /> Drive Photo / File
                    </>
                  ) : (
                    <>
                      <Link2 size={13} /> Drive Link
                    </>
                  )}
                </span>
              )}
            </label>
            <input
              id="link-url"
              className="field-input"
              type="text"
              placeholder="https://drive.google.com/drive/folders/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
            {parsedPreview && (
              <span className={`field-hint ${parsedPreview.valid ? 'valid' : 'error'}`}>
                {parsedPreview.valid
                  ? 'Valid Google Drive link detected.'
                  : parsedPreview.error}
              </span>
            )}
          </div>

          <div className="field-group">
            <span className="field-label">Event Category</span>
            <div className="category-grid">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cat-chip ${category === cat ? 'selected' : ''}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'end' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="link-date">
                Event Date (optional)
              </label>
              <input
                id="link-date"
                className="field-input"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>

            <button
              type="button"
              className={`btn ${isPinned ? 'btn-primary' : 'btn-glass'}`}
              style={{ height: 41 }}
              onClick={() => setIsPinned((prev) => !prev)}
            >
              <Pin size={15} />
              {isPinned ? 'Pinned' : 'Pin'}
            </button>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="link-notes">
              Notes (optional)
            </label>
            <textarea
              id="link-notes"
              className="field-textarea"
              maxLength={500}
              placeholder="e.g. Everyone's camera roll + DSLR shots uploaded after the party"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-glass" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : initialLink ? 'Save Changes' : 'Save to Vault'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
