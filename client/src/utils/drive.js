export const CATEGORIES = [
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

export const CATEGORY_ACCENTS = {
  Party: { color: '#f472b6', bg: 'rgba(244, 114, 182, 0.14)', border: 'rgba(244, 114, 182, 0.35)' },
  Trip: { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.35)' },
  Wedding: { color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.14)', border: 'rgba(251, 191, 36, 0.35)' },
  Birthday: { color: '#c084fc', bg: 'rgba(192, 132, 252, 0.14)', border: 'rgba(192, 132, 252, 0.35)' },
  Campus: { color: '#34d399', bg: 'rgba(52, 211, 153, 0.14)', border: 'rgba(52, 211, 153, 0.35)' },
  Concert: { color: '#fb7185', bg: 'rgba(251, 113, 133, 0.14)', border: 'rgba(251, 113, 133, 0.35)' },
  Family: { color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.14)', border: 'rgba(96, 165, 250, 0.35)' },
  Work: { color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.14)', border: 'rgba(148, 163, 184, 0.35)' },
  Event: { color: '#818cf8', bg: 'rgba(129, 140, 248, 0.14)', border: 'rgba(129, 140, 248, 0.35)' },
  Other: { color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.14)', border: 'rgba(167, 139, 250, 0.35)' },
};

export function parseGoogleDriveUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, error: 'Please paste a Google Drive link.' };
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
      error: 'Only Google Drive links (drive.google.com) are accepted here.',
    };
  }

  parsed.protocol = 'https:';
  const pathname = parsed.pathname;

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

  const fileMatch = pathname.match(/\/file(?:\/u\/\d+)?\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      driveType: 'file',
      driveId: fileMatch[1],
    };
  }

  const queryId = parsed.searchParams.get('id');
  if ((pathname === '/open' || pathname === '/uc') && queryId) {
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      driveType: 'link',
      driveId: queryId,
    };
  }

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
      'Use a Google Drive folder or file link (e.g. drive.google.com/drive/folders/... or drive.google.com/file/d/...).',
  };
}

export function formatShortUrl(url) {
  try {
    const parsed = new URL(url);
    const clean = `${parsed.hostname}${parsed.pathname}`;
    return clean.length > 44 ? `${clean.slice(0, 41)}...` : clean;
  } catch {
    return url;
  }
}

export function formatEventDate(dateStr) {
  if (!dateStr) return null;
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const GUEST_STORAGE_KEY = 'drivevault_guest_links_v1';

export function loadGuestLinks() {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestLinks(links) {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(links));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearGuestLinks() {
  try {
    localStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
