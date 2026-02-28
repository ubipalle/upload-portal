import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as api from './api';

// ─── Styles ──────────────────────────────────────────────

const colors = {
  bg: '#f8f9fa',
  card: '#ffffff',
  primary: '#1a1a2e',
  accent: '#e94560',
  accentHover: '#d63851',
  text: '#1a1a1a',
  textLight: '#666',
  textMuted: '#999',
  border: '#e0e0e0',
  success: '#2ecc71',
  dropzone: '#f0f4ff',
  dropzoneActive: '#e0e8ff',
};

const baseStyles = {
  container: {
    minHeight: '100vh',
    background: colors.bg,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  header: {
    width: '100%',
    background: colors.primary,
    padding: '16px 24px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 700,
    letterSpacing: 0.5,
  },
  logoAccent: {
    color: colors.accent,
  },
  card: {
    background: colors.card,
    borderRadius: 12,
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    padding: '32px',
    width: '100%',
    maxWidth: 520,
    margin: '40px 16px',
  },
  title: {
    fontSize: 22,
    fontWeight: 600,
    color: colors.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 24,
  },
  label: {
    display: 'block',
    fontSize: 13,
    fontWeight: 500,
    color: colors.textLight,
    marginBottom: 6,
  },
  input: {
    width: '100%',
    padding: '10px 14px',
    fontSize: 15,
    border: `1px solid ${colors.border}`,
    borderRadius: 8,
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  },
  otpInput: {
    width: '100%',
    padding: '14px',
    fontSize: 24,
    fontWeight: 700,
    letterSpacing: 8,
    textAlign: 'center',
    border: `1px solid ${colors.border}`,
    borderRadius: 8,
    outline: 'none',
    boxSizing: 'border-box',
  },
  button: {
    width: '100%',
    padding: '12px',
    fontSize: 15,
    fontWeight: 600,
    color: '#fff',
    background: colors.accent,
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
    transition: 'background 0.2s, opacity 0.2s',
    marginTop: 16,
  },
  buttonDisabled: {
    opacity: 0.6,
    cursor: 'not-allowed',
  },
  buttonSecondary: {
    background: 'transparent',
    color: colors.accent,
    border: `1px solid ${colors.accent}`,
  },
  error: {
    background: '#fff5f5',
    color: '#c0392b',
    padding: '10px 14px',
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 16,
  },
  dropzone: {
    border: `2px dashed ${colors.border}`,
    borderRadius: 12,
    padding: '40px 24px',
    textAlign: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s',
    background: colors.dropzone,
  },
  dropzoneActive: {
    borderColor: colors.accent,
    background: colors.dropzoneActive,
  },
  fileList: {
    listStyle: 'none',
    padding: 0,
    margin: '16px 0',
  },
  fileItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 12px',
    borderBottom: `1px solid ${colors.border}`,
    fontSize: 14,
  },
  fileName: {
    color: colors.text,
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    flex: 1,
    marginRight: 12,
  },
  fileSize: {
    color: colors.textMuted,
    fontSize: 12,
    whiteSpace: 'nowrap',
  },
  fileStatus: {
    fontSize: 16,
    marginLeft: 8,
  },
  progressBar: {
    width: '100%',
    height: 4,
    background: colors.border,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 8,
  },
  progressFill: {
    height: '100%',
    background: colors.accent,
    transition: 'width 0.3s',
  },
  successIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
};

// ─── Utility ─────────────────────────────────────────────

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extractProjectCode(pathname) {
  const match = pathname.match(/\/p\/(\d{5})/);
  return match ? match[1] : null;
}

// ─── Components ──────────────────────────────────────────

function Header() {
  return (
    <div style={baseStyles.header}>
      <span style={baseStyles.logo}>
        <span style={baseStyles.logoAccent}>Ubiq</span>isense
      </span>
    </div>
  );
}

function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div style={baseStyles.error} onClick={onDismiss}>
      {message}
    </div>
  );
}

// ─── Auth Screen ─────────────────────────────────────────

function AuthScreen({ projectCode, onAuth }) {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('email'); // email | otp
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleRequestOTP(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError('');
    try {
      await api.requestOTP(email.trim(), projectCode);
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOTP(e) {
    e.preventDefault();
    if (!otp.trim()) return;
    setLoading(true);
    setError('');
    try {
      const result = await api.verifyOTP(email.trim(), otp.trim(), projectCode);
      onAuth(result.email);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={baseStyles.card}>
      <h2 style={baseStyles.title}>Upload Floor Plans</h2>
      <p style={baseStyles.subtitle}>
        Project <strong>{projectCode}</strong> — Verify your email to start uploading.
      </p>
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {step === 'email' ? (
        <form onSubmit={handleRequestOTP}>
          <label style={baseStyles.label}>Email address</label>
          <input
            style={baseStyles.input}
            type="email"
            placeholder="you@company.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoFocus
            required
          />
          <button
            type="submit"
            style={{ ...baseStyles.button, ...(loading ? baseStyles.buttonDisabled : {}) }}
            disabled={loading}
          >
            {loading ? 'Sending...' : 'Send verification code'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOTP}>
          <p style={{ fontSize: 14, color: colors.textLight, marginBottom: 16 }}>
            A 6-digit code was sent to <strong>{email}</strong>
          </p>
          <input
            style={baseStyles.otpInput}
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={otp}
            onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
            autoFocus
            required
          />
          <button
            type="submit"
            style={{ ...baseStyles.button, ...(loading ? baseStyles.buttonDisabled : {}) }}
            disabled={loading}
          >
            {loading ? 'Verifying...' : 'Verify & continue'}
          </button>
          <button
            type="button"
            style={{ ...baseStyles.button, ...baseStyles.buttonSecondary, marginTop: 8 }}
            onClick={() => { setStep('email'); setOtp(''); setError(''); }}
          >
            Use a different email
          </button>
        </form>
      )}
    </div>
  );
}

// ─── Upload Screen ───────────────────────────────────────

function UploadScreen({ projectCode, siteName, userEmail, onComplete }) {
  const [files, setFiles] = useState([]); // { file, status: 'pending'|'uploading'|'done'|'error', error? }
  const [existingFiles, setExistingFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  // Load existing files on mount
  useEffect(() => {
    api.listFiles(projectCode)
      .then(data => setExistingFiles(data.files || []))
      .catch(() => {});
  }, [projectCode]);

  const totalFiles = existingFiles.length + files.filter(f => f.status === 'done').length;

  function addFiles(newFiles) {
    const entries = Array.from(newFiles).map(file => ({
      file,
      status: 'pending',
      id: `${file.name}-${Date.now()}-${Math.random()}`,
    }));
    setFiles(prev => [...prev, ...entries]);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  }

  function removeFile(id) {
    setFiles(prev => prev.filter(f => f.id !== id));
  }

  async function uploadAll() {
    const pending = files.filter(f => f.status === 'pending');
    if (pending.length === 0) return;

    setUploading(true);
    setError('');

    for (const entry of pending) {
      setFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: 'uploading' } : f));
      try {
        await api.uploadFile(projectCode, entry.file);
        setFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: 'done' } : f));
      } catch (err) {
        setFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: 'error', error: err.message } : f));
      }
    }

    // Refresh existing files list
    try {
      const data = await api.listFiles(projectCode);
      setExistingFiles(data.files || []);
    } catch (e) {}

    setUploading(false);
  }

  async function handleComplete() {
    if (totalFiles === 0) {
      setError('Please upload at least one floor plan before submitting.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const result = await api.completeUpload(projectCode);
      onComplete(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const pendingCount = files.filter(f => f.status === 'pending').length;
  const hasUploaded = totalFiles > 0;

  return (
    <div style={baseStyles.card}>
      <h2 style={baseStyles.title}>{siteName || `Project ${projectCode}`}</h2>
      <p style={baseStyles.subtitle}>
        Upload your floor plans as PDF or image files. When you're done, click "Submit".
      </p>
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Dropzone */}
      <div
        style={{
          ...baseStyles.dropzone,
          ...(dragOver ? baseStyles.dropzoneActive : {}),
        }}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <div style={{ fontSize: 36, marginBottom: 8 }}>📁</div>
        <p style={{ color: colors.textLight, fontSize: 14, margin: 0 }}>
          <strong>Drop files here</strong> or click to browse
        </p>
        <p style={{ color: colors.textMuted, fontSize: 12, marginTop: 6 }}>
          PDF, PNG, JPG, DWG, DXF — up to 50MB each
        </p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf,.tiff,.tif"
          style={{ display: 'none' }}
          onChange={e => { if (e.target.files.length) addFiles(e.target.files); e.target.value = ''; }}
        />
      </div>

      {/* Queued files */}
      {files.length > 0 && (
        <ul style={baseStyles.fileList}>
          {files.map(entry => (
            <li key={entry.id} style={baseStyles.fileItem}>
              <span style={baseStyles.fileName}>{entry.file.name}</span>
              <span style={baseStyles.fileSize}>{formatSize(entry.file.size)}</span>
              <span style={baseStyles.fileStatus}>
                {entry.status === 'pending' && (
                  <span
                    style={{ cursor: 'pointer', color: colors.textMuted, fontSize: 14 }}
                    onClick={() => removeFile(entry.id)}
                    title="Remove"
                  >✕</span>
                )}
                {entry.status === 'uploading' && '⏳'}
                {entry.status === 'done' && '✅'}
                {entry.status === 'error' && (
                  <span title={entry.error} style={{ cursor: 'help' }}>❌</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Upload button */}
      {pendingCount > 0 && (
        <button
          style={{ ...baseStyles.button, ...(uploading ? baseStyles.buttonDisabled : {}) }}
          onClick={uploadAll}
          disabled={uploading}
        >
          {uploading ? 'Uploading...' : `Upload ${pendingCount} file${pendingCount > 1 ? 's' : ''}`}
        </button>
      )}

      {/* Previously uploaded files */}
      {existingFiles.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <p style={{ fontSize: 13, fontWeight: 500, color: colors.textLight, marginBottom: 8 }}>
            Previously uploaded ({existingFiles.length})
          </p>
          <ul style={{ ...baseStyles.fileList, marginTop: 0 }}>
            {existingFiles.map(f => (
              <li key={f.id} style={baseStyles.fileItem}>
                <span style={baseStyles.fileName}>{f.name}</span>
                <span style={baseStyles.fileStatus}>✅</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Done / submit button */}
      {pendingCount === 0 && (
        <button
          style={{
            ...baseStyles.button,
            background: hasUploaded ? colors.success : colors.border,
            marginTop: 24,
            ...(submitting ? baseStyles.buttonDisabled : {}),
          }}
          onClick={handleComplete}
          disabled={submitting || !hasUploaded}
        >
          {submitting ? 'Submitting...' : hasUploaded ? `Submit ${totalFiles} floor plan${totalFiles > 1 ? 's' : ''}` : 'Upload files first'}
        </button>
      )}

      <p style={{ fontSize: 12, color: colors.textMuted, marginTop: 16, textAlign: 'center' }}>
        Signed in as {userEmail}
      </p>
    </div>
  );
}

// ─── Success Screen ──────────────────────────────────────

function SuccessScreen({ result, siteName }) {
  return (
    <div style={{ ...baseStyles.card, textAlign: 'center' }}>
      <div style={baseStyles.successIcon}>✅</div>
      <h2 style={baseStyles.title}>Floor Plans Submitted</h2>
      <p style={{ ...baseStyles.subtitle, marginBottom: 16 }}>
        {result.message || `${result.fileCount} floor plan(s) have been submitted for ${siteName}.`}
      </p>
      <div style={{
        background: colors.dropzone,
        borderRadius: 8,
        padding: '16px 20px',
        textAlign: 'left',
        fontSize: 14,
        color: colors.textLight,
      }}>
        <p style={{ margin: '0 0 8px', fontWeight: 500, color: colors.text }}>What happens next?</p>
        <p style={{ margin: 0 }}>
          Our team will create a digital map from your floor plans. 
          We'll be in touch when we need any additional information.
        </p>
      </div>
      <p style={{ fontSize: 13, color: colors.textMuted, marginTop: 24 }}>
        You can close this page.
      </p>
    </div>
  );
}

// ─── Not Found Screen ────────────────────────────────────

function NotFoundScreen() {
  return (
    <div style={{ ...baseStyles.card, textAlign: 'center' }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
      <h2 style={baseStyles.title}>Project Not Found</h2>
      <p style={baseStyles.subtitle}>
        This upload link doesn't appear to be valid. Please check the link you received or contact your project manager.
      </p>
    </div>
  );
}

// ─── App ─────────────────────────────────────────────────

export default function App() {
  const [screen, setScreen] = useState('loading'); // loading | notfound | auth | upload | success
  const [projectCode, setProjectCode] = useState(null);
  const [siteName, setSiteName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    const code = extractProjectCode(window.location.pathname);
    if (!code) {
      setScreen('notfound');
      return;
    }
    setProjectCode(code);
    setScreen('auth');
  }, []);

  function handleAuth(email) {
    setUserEmail(email);
    // Fetch project config
    api.getProjectConfig(projectCode)
      .then(config => {
        setSiteName(config.siteName);
        if (config.status === 'submitted') {
          setResult({ message: 'Floor plans have already been submitted for this project.' });
          setScreen('success');
        } else {
          setScreen('upload');
        }
      })
      .catch(() => {
        setScreen('upload'); // Proceed even if config fetch fails
      });
  }

  function handleComplete(resultData) {
    setResult(resultData);
    setScreen('success');
  }

  return (
    <div style={baseStyles.container}>
      <Header />
      {screen === 'loading' && (
        <div style={{ ...baseStyles.card, textAlign: 'center' }}>
          <p style={baseStyles.subtitle}>Loading...</p>
        </div>
      )}
      {screen === 'notfound' && <NotFoundScreen />}
      {screen === 'auth' && <AuthScreen projectCode={projectCode} onAuth={handleAuth} />}
      {screen === 'upload' && (
        <UploadScreen
          projectCode={projectCode}
          siteName={siteName}
          userEmail={userEmail}
          onComplete={handleComplete}
        />
      )}
      {screen === 'success' && <SuccessScreen result={result} siteName={siteName} />}
      <div style={{ padding: 24, fontSize: 12, color: colors.textMuted }}>
        © {new Date().getFullYear()} Ubiqisense
      </div>
    </div>
  );
}
