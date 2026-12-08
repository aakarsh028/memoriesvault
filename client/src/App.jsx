import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  FolderHeart,
  LayoutGrid,
  List,
  LogIn,
  LogOut,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import AuthModal from './components/AuthModal';
import LinkCard from './components/LinkCard';
import LinkModal from './components/LinkModal';
import { api, getAuthToken, setAuthToken } from './utils/api';
import {
  clearGuestLinks,
  loadGuestLinks,
  saveGuestLinks,
} from './utils/drive';

export default function App() {
  const [user, setUser] = useState(null);
  const [authConfig, setAuthConfig] = useState({ googleEnabled: false, googleClientId: null });
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [viewMode, setViewMode] = useState('grid');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState(null);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const cfg = await api.getAuthConfig().catch(() => ({
          googleEnabled: false,
          googleClientId: null,
        }));
        if (active) setAuthConfig(cfg);

        const token = getAuthToken();
        if (token) {
          try {
            const [meData, linksData] = await Promise.all([api.getMe(), api.getLinks()]);
            if (active) {
              setUser(meData.user);
              setLinks(linksData.links || []);
            }
            return;
          } catch {
            setAuthToken(null);
          }
        }

        if (active) {
          setLinks(loadGuestLinks());
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const guestLinks = useMemo(() => (user ? [] : links), [user, links]);

  const handleAuthenticated = useCallback(
    (data) => {
      setAuthToken(data.token);
      setUser(data.user);
      setLinks(data.links || []);
      clearGuestLinks();
      setAuthModalOpen(false);

      if (data.syncedCount > 0) {
        addToast(
          `Signed in! Backed up ${data.syncedCount} local ${
            data.syncedCount === 1 ? 'link' : 'links'
          } to your vault.`,
          'success'
        );
      } else {
        addToast(`Welcome back, ${data.user.name}! Your vault is synced.`, 'success');
      }
    },
    [addToast]
  );

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    clearGuestLinks();
    setLinks([]);
    setSelectedCategory('All');
    addToast('Logged out. Your backed-up links remain safe in your account.', 'info');
  };

  const handleSaveLink = async (payload) => {
    if (user) {
      if (editingLink) {
        const { link } = await api.updateLink(editingLink.id, payload);
        setLinks((prev) => prev.map((item) => (item.id === link.id ? link : item)));
        addToast('Event Drive link updated.', 'success');
      } else {
        const { link } = await api.createLink(payload);
        setLinks((prev) => [link, ...prev]);
        addToast('Saved to your cloud vault!', 'success');
      }
      return;
    }

    const now = new Date().toISOString();
    let nextLinks;
    if (editingLink) {
      nextLinks = links.map((item) =>
        item.id === editingLink.id ? { ...item, ...payload, updatedAt: now } : item
      );
      addToast('Updated local link (sign in to back up forever).', 'info');
    } else {
      const localItem = {
        id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        ...payload,
        createdAt: now,
        updatedAt: now,
      };
      nextLinks = [localItem, ...links];
      addToast('Saved locally! Log in anytime to back it up forever.', 'info');
    }

    setLinks(nextLinks);
    saveGuestLinks(nextLinks);
  };

  const handleTogglePin = async (link) => {
    const nextPinned = !link.isPinned;
    if (user) {
      try {
        const { link: updated } = await api.updateLink(link.id, { isPinned: nextPinned });
        setLinks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      } catch (err) {
        addToast(err.message || 'Could not update pin.', 'error');
      }
      return;
    }

    const nextLinks = links.map((item) =>
      item.id === link.id
        ? { ...item, isPinned: nextPinned, updatedAt: new Date().toISOString() }
        : item
    );
    setLinks(nextLinks);
    saveGuestLinks(nextLinks);
  };

  const handleDeleteLink = async (link) => {
    if (user) {
      try {
        await api.deleteLink(link.id);
        setLinks((prev) => prev.filter((item) => item.id !== link.id));
        addToast('Removed link from vault.', 'info');
      } catch (err) {
        addToast(err.message || 'Could not delete link.', 'error');
      }
      return;
    }

    const nextLinks = links.filter((item) => item.id !== link.id);
    setLinks(nextLinks);
    saveGuestLinks(nextLinks);
    addToast('Removed link.', 'info');
  };

  const handleAddDemoLink = async () => {
    await handleSaveLink({
      title: 'College Fest Afterparty Photos',
      url: 'https://drive.google.com/drive/folders/1ExampleEventPhotos2026',
      driveType: 'folder',
      driveId: '1ExampleEventPhotos2026',
      category: 'Party',
      eventDate: new Date().toISOString().slice(0, 10),
      notes: 'Shared folder where everyone uploaded event pictures & candid shots.',
      isPinned: true,
    });
  };

  const availableCategories = useMemo(() => {
    const cats = new Set(links.map((l) => l.category).filter(Boolean));
    return ['All', 'Pinned', ...Array.from(cats)];
  }, [links]);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...links]
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)))
      .filter((item) => {
        if (selectedCategory === 'Pinned' && !item.isPinned) return false;
        if (
          selectedCategory !== 'All' &&
          selectedCategory !== 'Pinned' &&
          item.category !== selectedCategory
        ) {
          return false;
        }
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.notes || '').toLowerCase().includes(q) ||
          item.url.toLowerCase().includes(q)
        );
      });
  }, [links, searchQuery, selectedCategory]);

  const pinnedCount = useMemo(() => links.filter((l) => l.isPinned).length, [links]);

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'G';

  return (
    <div className="app-shell">
      <div className="ambient-bg" aria-hidden="true">
        <div className="glow-orb glow-orb-1" />
        <div className="glow-orb glow-orb-2" />
        <div className="glow-orb glow-orb-3" />
      </div>
      <div className="grid-overlay" aria-hidden="true" />

      <div className="topbar-wrap">
        <header className="topbar">
          <div className="brand">
            <div className="brand-icon">
              <FolderHeart size={20} />
            </div>
            <div>
              <div className="brand-title">DriveVault</div>
              <div className="brand-sub">Event Photo Drive Links</div>
            </div>
          </div>

          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search events, notes, or Drive links..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="auth-area">
            {user ? (
              <>
                <span className="status-pill synced" title="Saved permanently in your account">
                  <span className="status-dot" />
                  Cloud Synced
                </span>
                <div className="user-chip" title={user.email}>
                  <div className="user-avatar">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.name} />
                    ) : (
                      initials
                    )}
                  </div>
                  <span className="user-name">{user.name}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-glass"
                  onClick={handleLogout}
                  title="Log out"
                >
                  <LogOut size={15} />
                  Log Out
                </button>
              </>
            ) : (
              <>
                <span className="status-pill guest" title="Stored locally in this browser only">
                  <span className="status-dot" />
                  Guest Mode
                </span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setAuthModalOpen(true)}
                >
                  <LogIn size={15} />
                  Log In / Back Up
                </button>
              </>
            )}
          </div>
        </header>
      </div>

      <main className="container">
        <section className="hero-section">
          <div className="hero-card">
            <div className="hero-copy">
              <h1>
                Keep every event&apos;s{' '}
                <span className="gradient-text">Google Drive photo album</span> in one vault.
              </h1>
              <p>
                Save shared Google Drive folders and photo links from trips, parties, weddings,
                and campus events so you never lose them in old group chats again.
              </p>

              <div className="hero-stats">
                <div className="stat-chip">
                  <FolderHeart size={14} style={{ color: '#818cf8' }} />
                  <span>
                    <strong>{links.length}</strong> saved{' '}
                    {links.length === 1 ? 'album' : 'albums'}
                  </span>
                </div>
                <div className="stat-chip">
                  <Sparkles size={14} style={{ color: '#fbbf24' }} />
                  <span>
                    <strong>{pinnedCount}</strong> pinned
                  </span>
                </div>
                <div className="stat-chip">
                  <Cloud size={14} style={{ color: user ? '#34d399' : '#fbbf24' }} />
                  <span>
                    Storage:{' '}
                    <strong>{user ? 'Permanent Account Backup' : 'Temporary Browser Storage'}</strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '12px 20px', fontSize: '0.94rem' }}
                onClick={() => {
                  setEditingLink(null);
                  setLinkModalOpen(true);
                }}
              >
                <Plus size={18} />
                Add Drive Link
              </button>
            </div>
          </div>

          {!user && (
            <div className="guest-banner">
              <div className="guest-banner-info">
                <div className="guest-banner-icon">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <strong>You&apos;re in Guest Mode.</strong> You can store Google Drive links
                  right away, but they live only in this browser session.{' '}
                  <span style={{ color: '#cbd5e1' }}>
                    Sign in with Email or Google to back up your collection permanently.
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-glass"
                style={{ flexShrink: 0 }}
                onClick={() => setAuthModalOpen(true)}
              >
                Back Up Progress
              </button>
            </div>
          )}
        </section>

        <section className="controls-bar">
          <div className="filter-pills">
            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="view-toggle" role="group" aria-label="View mode">
            <button
              type="button"
              className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={14} />
              Grid
            </button>
            <button
              type="button"
              className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <List size={14} />
              List
            </button>
          </div>
        </section>

        {loading ? (
          <div className="empty-state glass">
            <p>Loading your DriveVault...</p>
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="empty-state glass">
            <div className="empty-icon">
              <FolderHeart size={28} />
            </div>
            <h3>
              {links.length === 0
                ? 'No event Drive links saved yet'
                : 'No matching Drive links found'}
            </h3>
            <p>
              {links.length === 0
                ? 'Paste a Google Drive folder or photo link from a recent event to keep it organized and easy to share.'
                : 'Try clearing your search or switching category filters.'}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditingLink(null);
                  setLinkModalOpen(true);
                }}
              >
                <Plus size={16} />
                Add Event Drive Link
              </button>
              {links.length === 0 && (
                <button type="button" className="btn btn-glass" onClick={handleAddDemoLink}>
                  <Sparkles size={15} />
                  Try Sample Event Link
                </button>
              )}
            </div>
          </div>
        ) : (
          <section className={viewMode === 'grid' ? 'links-grid' : 'links-list'}>
            {filteredLinks.map((link) => (
              <LinkCard
                key={link.id}
                link={link}
                viewMode={viewMode}
                onTogglePin={handleTogglePin}
                onEdit={(item) => {
                  setEditingLink(item);
                  setLinkModalOpen(true);
                }}
                onDelete={handleDeleteLink}
              />
            ))}
          </section>
        )}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
        guestLinks={guestLinks}
        authConfig={authConfig}
      />

      <LinkModal
        isOpen={linkModalOpen}
        onClose={() => {
          setLinkModalOpen(false);
          setEditingLink(null);
        }}
        onSave={handleSaveLink}
        initialLink={editingLink}
      />

      {toasts.length > 0 && (
        <div className="toast-container" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="toast">
              <CheckCircle2
                size={16}
                style={{
                  color: t.type === 'error' ? '#fb7185' : '#34d399',
                  flexShrink: 0,
                }}
              />
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
