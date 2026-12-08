import { useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Pencil,
  Pin,
  Trash2,
} from 'lucide-react';
import { CATEGORY_ACCENTS, formatEventDate, formatShortUrl } from '../utils/drive';

export default function LinkCard({
  link,
  viewMode,
  onTogglePin,
  onEdit,
  onDelete,
}) {
  const [copied, setCopied] = useState(false);
  const accent = CATEGORY_ACCENTS[link.category] || CATEGORY_ACCENTS.Event;
  const formattedDate = formatEventDate(link.eventDate);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const renderDriveBadge = () => {
    if (link.driveType === 'folder') {
      return (
        <span className="drive-badge">
          <FolderOpen size={13} />
          Photo Folder
        </span>
      );
    }
    if (link.driveType === 'file') {
      return (
        <span className="drive-badge">
          <ImageIcon size={13} />
          Drive File
        </span>
      );
    }
    return (
      <span className="drive-badge">
        <Link2 size={13} />
        Drive Link
      </span>
    );
  };

  return (
    <article className={`link-card ${viewMode === 'list' ? 'list-mode' : ''}`}>
      <div
        className="card-accent-glow"
        style={{ background: accent.color }}
        aria-hidden="true"
      />

      {viewMode === 'grid' ? (
        <>
          <div className="card-top">
            <div className="card-badges">
              {renderDriveBadge()}
              <span
                className="category-badge"
                style={{
                  color: accent.color,
                  background: accent.bg,
                  borderColor: accent.border,
                }}
              >
                {link.category}
              </span>
            </div>
            <button
              type="button"
              className={`icon-btn ${link.isPinned ? 'pinned' : ''}`}
              onClick={() => onTogglePin(link)}
              title={link.isPinned ? 'Unpin album' : 'Pin album to top'}
              aria-label={link.isPinned ? 'Unpin album' : 'Pin album to top'}
            >
              <Pin size={15} />
            </button>
          </div>

          <div className="card-body">
            <h3 className="card-title">{link.title}</h3>
            {formattedDate && (
              <div className="card-date">
                <Calendar size={13} />
                <span>{formattedDate}</span>
              </div>
            )}
            {link.notes && <p className="card-notes">{link.notes}</p>}
          </div>

          <div className="card-url-preview" title={link.url}>
            <Link2 size={13} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {formatShortUrl(link.url)}
            </span>
          </div>

          <div className="card-actions">
            <div className="card-actions-left">
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="open-link-btn"
              >
                Open Drive
                <ExternalLink size={13} />
              </a>
              <button
                type="button"
                className={`copy-btn ${copied ? 'copied' : ''}`}
                onClick={handleCopy}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <div className="card-actions-right">
              <button
                type="button"
                className="icon-btn"
                onClick={() => onEdit(link)}
                title="Edit link"
                aria-label="Edit link"
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                className="icon-btn danger"
                onClick={() => onDelete(link)}
                title="Delete link"
                aria-label="Delete link"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="card-body" style={{ gap: 6 }}>
            <div className="card-badges">
              {renderDriveBadge()}
              <span
                className="category-badge"
                style={{
                  color: accent.color,
                  background: accent.bg,
                  borderColor: accent.border,
                }}
              >
                {link.category}
              </span>
              {formattedDate && (
                <span className="card-date">
                  <Calendar size={13} />
                  {formattedDate}
                </span>
              )}
            </div>
            <h3 className="card-title">{link.title}</h3>
            {link.notes && <p className="card-notes">{link.notes}</p>}
          </div>

          <div className="card-actions" style={{ flexShrink: 0, paddingTop: 0 }}>
            <div className="card-actions-left">
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="open-link-btn"
              >
                Open Drive
                <ExternalLink size={13} />
              </a>
              <button
                type="button"
                className={`copy-btn ${copied ? 'copied' : ''}`}
                onClick={handleCopy}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="card-actions-right">
              <button
                type="button"
                className={`icon-btn ${link.isPinned ? 'pinned' : ''}`}
                onClick={() => onTogglePin(link)}
                title={link.isPinned ? 'Unpin' : 'Pin to top'}
              >
                <Pin size={14} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onEdit(link)}
                title="Edit"
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                className="icon-btn danger"
                onClick={() => onDelete(link)}
                title="Delete"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        </>
      )}
    </article>
  );
}
