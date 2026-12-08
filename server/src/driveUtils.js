export const ALLOWED_CATEGORIES = [
  'Party',
  'Trip',
  'Wedding',
  'Birthday',
  'Campus',
  'Concert',
  'Family',
  'Work',
  'Event',
  'Other',
];

/**
 * Validates and normalizes a Google Drive URL intended for storing event photos/folders/files.
 * Rejects non-Google Drive URLs so the vault stays dedicated to Google Drive links.
 */
export function parseGoogleDriveUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, error: 'Please enter a Google Drive link.' };
  }

  let candidate = rawUrl.trim();
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, error: 'That does not look like a valid URL.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== 'drive.google.com') {
    return {
      valid: false,
      error: 'Only Google Drive links (drive.google.com) are allowed.',
    };
  }

  parsed.protocol = 'https:';
  const pathname = parsed.pathname;

  // Detect folder links: /drive/folders/<id> or /drive/u/0/folders/<id> or /folderview?id=<id>
  const folderMatch = pathname.match(/\/drive(?:\/u\/\d+)?\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      driveType: 'folder',
      driveId: folderMatch[1],
    };
  }

  if (pathname === '/folderview' && parsed.searchParams.get('id')) {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      driveType: 'folder',
      driveId: parsed.searchParams.get('id'),
    };
  }

  // Detect individual file/photo links: /file/d/<id>/...
  const fileMatch = pathname.match(/\/file(?:\/u\/\d+)?\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      driveType: 'file',
      driveId: fileMatch[1],
    };
  }

  // Detect open?id=<id> or uc?id=<id>
  const queryId = parsed.searchParams.get('id');
  if ((pathname === '/open' || pathname === '/uc') && queryId) {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      driveType: 'link',
      driveId: queryId,
    };
  }

  // Detect shared drives: /drive/shared-drives or /drive/u/0/shared-drives
  if (/^\/drive(?:\/u\/\d+)?\/(?:shared-drives|my-drive|folders)/.test(pathname)) {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      driveType: 'folder',
      driveId: null,
    };
  }

  return {
    valid: false,
    error:
      'Please paste a valid Google Drive folder or file link (e.g. drive.google.com/drive/folders/... or drive.google.com/file/d/...).',
  };
}

export function sanitizeLinkPayload(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  if (!title) {
    return { valid: false, error: 'Event or album title is required.' };
  }
  if (title.length > 120) {
    return { valid: false, error: 'Title must be 120 characters or fewer.' };
  }

  const parsedUrl = parseGoogleDriveUrl(body?.url);
  if (!parsedUrl.valid) {
    return { valid: false, error: parsedUrl.error };
  }

  const rawCategory = typeof body?.category === 'string' ? body.category.trim() : 'Event';
  const category = ALLOWED_CATEGORIES.includes(rawCategory) ? rawCategory : 'Event';

  const eventDate =
    typeof body?.eventDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.eventDate.trim())
      ? body.eventDate.trim()
      : null;

  const notes =
    typeof body?.notes === 'string' ? body.notes.trim().slice(0, 500) : '';

  const isPinned = body?.isPinned ? 1 : 0;

  return {
    valid: true,
    data: {
      title,
      url: parsedUrl.normalizedUrl,
      driveType: parsedUrl.driveType,
      driveId: parsedUrl.driveId,
      eventDate,
      category,
      notes,
      isPinned,
    },
  };
}
