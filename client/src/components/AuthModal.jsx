import { useEffect, useRef, useState } from 'react';
import { CloudUpload, Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react';
import { api } from '../utils/api';

export default function AuthModal({
  isOpen,
  onClose,
  onAuthenticated,
  guestLinks,
  authConfig,
}) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showGoogleHint, setShowGoogleHint] = useState(false);
  const googleBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setError('');
      setShowGoogleHint(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !authConfig?.googleEnabled || !authConfig?.googleClientId) {
      return;
    }

    let cancelled = false;

    const initGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) {
        return false;
      }

      window.google.accounts.id.initialize({
        client_id: authConfig.googleClientId,
        callback: async (response) => {
          if (!response?.credential) return;
          setError('');
          setLoading(true);
          try {
            const data = await api.googleLogin({
              credential: response.credential,
              guestLinks,
            });
            onAuthenticated(data);
          } catch (err) {
            setError(err.message || 'Google Sign-In failed.');
          } finally {
            setLoading(false);
          }
        },
      });

      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        width: 340,
        text: mode === 'register' ? 'signup_with' : 'signin_with',
      });
      return true;
    };

    if (!initGoogleButton()) {
      const timer = setInterval(() => {
        if (initGoogleButton()) {
          clearInterval(timer);
        }
      }, 250);
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, authConfig, mode, guestLinks, onAuthenticated]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload =
        mode === 'register'
          ? { name: name.trim(), email: email.trim(), password, guestLinks }
          : { email: email.trim(), password, guestLinks };

      const data =
        mode === 'register' ? await api.register(payload) : await api.login(payload);
      onAuthenticated(data);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{mode === 'login' ? 'Sign in to DriveVault' : 'Create your Vault'}</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 3 }}>
              Back up your event Drive links permanently in your account.
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Log In
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Create Account
          </button>
        </div>

        {guestLinks.length > 0 && (
          <div
            className="alert-box alert-info"
            style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}
          >
            <CloudUpload size={18} style={{ flexShrink: 0 }} />
            <span>
              <strong>{guestLinks.length}</strong> local{' '}
              {guestLinks.length === 1 ? 'link' : 'links'} from your guest session will be
              backed up automatically when you sign in.
            </span>
          </div>
        )}

        {error && (
          <div className="alert-box alert-error" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field-group">
              <label className="field-label" htmlFor="auth-name">
                Display Name
              </label>
              <div style={{ position: 'relative' }}>
                <User
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  id="auth-name"
                  className="field-input"
                  style={{ paddingLeft: 36 }}
                  type="text"
                  placeholder="Alex"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="auth-email">
              Email Address
            </label>
            <div style={{ position: 'relative' }}>
              <Mail
                size={16}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                id="auth-email"
                className="field-input"
                style={{ paddingLeft: 36 }}
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="auth-password">
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={16}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                id="auth-password"
                className="field-input"
                style={{ paddingLeft: 36, paddingRight: 40 }}
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'register'
              ? 'Create Account & Back Up'
              : 'Log In & Sync'}
          </button>
        </form>

        <div className="divider">or</div>

        <div className="google-btn-wrap">
          {authConfig?.googleEnabled ? (
            <div ref={googleBtnRef} />
          ) : (
            <>
              <button
                type="button"
                className="btn btn-glass"
                style={{ width: '100%' }}
                onClick={() => setShowGoogleHint((v) => !v)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.2-.9 2.3-2 3l3.2 2.5c1.9-1.7 3-4.3 3-7.3 0-.7-.1-1.4-.2-2.1H12z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 21c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.8-5.6-4.2H3.1v2.6C4.7 18.7 8.1 21 12 21z"
                  />
                  <path
                    fill="#4A90E2"
                    d="M6.4 12.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V6.6H3.1C2.4 8 2 9.5 2 11s.4 3 1.1 4.4l3.3-2.6z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M12 5c1.5 0 2.8.5 3.8 1.5l2.8-2.8C17 2.1 14.7 1.2 12 1.2 8.1 1.2 4.7 3.5 3.1 6.8l3.3 2.6C7.2 6.8 9.4 5 12 5z"
                  />
                </svg>
                Continue with Google
              </button>
              {showGoogleHint && (
                <div className="google-setup-note">
                  To activate Google Sign-In, add your Google OAuth Web Client ID as{' '}
                  <code>GOOGLE_CLIENT_ID=...</code> inside <code>server/.env</code> and restart
                  the server. Email &amp; password sign-in is already active!
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
