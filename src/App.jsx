import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as api from './api';

// ─── Colors & Styles ─────────────────────────────────────────────────────────

const colors = {
  bg: '#f8f9fa',
  card: '#ffffff',
  primary: '#1a1a2e',
  accent: '#e94560',
  text: '#1a1a1a',
  textLight: '#666',
  textMuted: '#999',
  border: '#e0e0e0',
  success: '#2ecc71',
  dropzone: '#f0f4ff',
  dropzoneActive: '#e0e8ff',
};

const s = {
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
    boxSizing: 'border-box',
  },
  card: {
    background: colors.card,
    borderRadius: 12,
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    padding: '32px',
    width: '100%',
    maxWidth: 520,
    margin: '40px 16px',
    boxSizing: 'border-box',
  },
  cardWide: {
    background: colors.card,
    borderRadius: 12,
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    padding: '32px',
    width: '100%',
    maxWidth: 600,
    margin: '40px 16px',
    boxSizing: 'border-box',
  },
  title: { fontSize: 22, fontWeight: 600, color: colors.text, marginBottom: 8, marginTop: 0 },
  subtitle: { fontSize: 14, color: colors.textLight, marginBottom: 24, marginTop: 0 },
  label: { display: 'block', fontSize: 13, fontWeight: 500, color: colors.textLight, marginBottom: 6 },
  input: {
    width: '100%', padding: '10px 14px', fontSize: 15,
    border: `1px solid ${colors.border}`, borderRadius: 8,
    outline: 'none', boxSizing: 'border-box', transition: 'border-color 0.2s',
  },
  otpInput: {
    width: '100%', padding: '14px', fontSize: 24, fontWeight: 700,
    letterSpacing: 8, textAlign: 'center', border: `1px solid ${colors.border}`,
    borderRadius: 8, outline: 'none', boxSizing: 'border-box',
  },
  button: {
    width: '100%', padding: '12px', fontSize: 15, fontWeight: 600, color: '#fff',
    background: colors.accent, border: 'none', borderRadius: 8, cursor: 'pointer',
    transition: 'opacity 0.2s', marginTop: 16, boxSizing: 'border-box', display: 'block',
  },
  buttonDisabled: { opacity: 0.6, cursor: 'not-allowed' },
  buttonSecondary: { background: 'transparent', color: colors.accent, border: `1px solid ${colors.accent}` },
  buttonGhost: { background: 'transparent', color: colors.textLight, border: `1px solid ${colors.border}` },
  buttonSuccess: { background: colors.success },
  error: {
    background: '#fff5f5', color: '#c0392b', padding: '10px 14px',
    borderRadius: 8, fontSize: 13, marginBottom: 16, cursor: 'pointer',
  },
  dropzone: {
    border: `2px dashed ${colors.border}`, borderRadius: 8, padding: '20px 24px',
    textAlign: 'center', cursor: 'pointer', transition: 'all 0.2s', background: colors.dropzone,
  },
  dropzoneActive: { borderColor: colors.accent, background: colors.dropzoneActive },
  fileList: { listStyle: 'none', padding: 0, margin: '0 0 8px 0' },
  fileItem: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '6px 0', borderBottom: `1px solid ${colors.border}`, fontSize: 13,
  },
  fileName: {
    color: colors.text, overflow: 'hidden', textOverflow: 'ellipsis',
    whiteSpace: 'nowrap', flex: 1, marginRight: 8,
  },
  fileSize: { color: colors.textMuted, fontSize: 12, whiteSpace: 'nowrap', marginRight: 8 },
};

// ─── Utilities ────────────────────────────────────────────────────────────────

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extractProjectCode(pathname) {
  const match = pathname.match(/\/p\/(\d{5})/);
  return match ? match[1] : null;
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

// Load Google Maps using the new Places API (v3.56+)
// Uses the importLibrary bootstrap pattern to avoid legacy warnings
function loadGoogleMaps() {
  return new Promise((resolve, reject) => {
    if (window.google?.maps?.importLibrary) { resolve(); return; }
    if (document.querySelector('[data-gm-loader]')) {
      const t = setInterval(() => {
        if (window.google?.maps?.importLibrary) { clearInterval(t); resolve(); }
      }, 100);
      setTimeout(() => { clearInterval(t); reject(new Error('Timeout loading Google Maps')); }, 12000);
      return;
    }
    // Bootstrap loader — recommended by Google for new apps
    window.__googleMapsCallback = resolve;
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${MAPS_API_KEY}&callback=__googleMapsCallback&loading=async&libraries=places`;
    script.async = true;
    script.defer = true;
    script.dataset.gmLoader = 'true';
    script.onerror = () => reject(new Error('Failed to load Google Maps'));
    document.head.appendChild(script);
  });
}

// Fetch place details (lat/lng/formatted address) from a place prediction
async function fetchPlaceDetails(placePrediction) {
  const place = placePrediction.toPlace();
  await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location', 'id'] });
  return {
    formatted: place.formattedAddress,
    name: place.displayName,
    lat: place.location.lat(),
    lng: place.location.lng(),
    placeId: place.id,
  };
}

// ─── Shared Components ────────────────────────────────────────────────────────

function Header() {
  return (
    <div style={s.header}>
      <img src="/logo.svg" alt="Ubiqisense" style={{ height: 24 }} />
    </div>
  );
}

function Footer() {
  return (
    <div style={{ padding: 24, fontSize: 12, color: colors.textMuted }}>
      © {new Date().getFullYear()} Ubiqisense
    </div>
  );
}

function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return <div style={s.error} onClick={onDismiss} role="alert">{message}</div>;
}

function StepIndicator({ step }) {
  const steps = ['Address', 'Structure', 'Upload'];
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 28 }}>
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const active = n === step;
        return (
          <React.Fragment key={label}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: done ? colors.success : active ? colors.accent : colors.border,
                color: (done || active) ? '#fff' : colors.textMuted,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: done ? 13 : 12, fontWeight: 700, flexShrink: 0,
              }}>
                {done ? '✓' : n}
              </div>
              <span style={{
                fontSize: 11, marginTop: 4,
                color: active ? colors.text : colors.textMuted,
                fontWeight: active ? 600 : 400,
                whiteSpace: 'nowrap',
              }}>
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div style={{
                flex: 1, height: 2,
                background: done ? colors.success : colors.border,
                margin: '14px 6px 0',
              }} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ─── Auth Screen ──────────────────────────────────────────────────────────────

function AuthScreen({ projectCode, onAuth }) {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleRequestOTP(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true); setError('');
    try {
      await api.requestOTP(email.trim(), projectCode);
      setStep('otp');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function handleVerifyOTP(e) {
    e.preventDefault();
    if (!otp.trim()) return;
    setLoading(true); setError('');
    try {
      const result = await api.verifyOTP(email.trim(), otp.trim(), projectCode);
      onAuth(result.email);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <div style={s.card}>
      <h2 style={s.title}>Upload Floor Plans</h2>
      <p style={s.subtitle}>Project <strong>{projectCode}</strong> — verify your email to begin.</p>
      <ErrorBanner message={error} onDismiss={() => setError('')} />
      {step === 'email' ? (
        <form onSubmit={handleRequestOTP}>
          <label style={s.label}>Email address</label>
          <input style={s.input} type="email" placeholder="you@company.com"
            value={email} onChange={e => setEmail(e.target.value)} autoFocus required />
          <button type="submit"
            style={{ ...s.button, ...(loading ? s.buttonDisabled : {}) }}
            disabled={loading}>
            {loading ? 'Sending…' : 'Send verification code'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOTP}>
          <p style={{ fontSize: 14, color: colors.textLight, marginBottom: 16 }}>
            A 6-digit code was sent to <strong>{email}</strong>
          </p>
          <input style={s.otpInput} type="text" inputMode="numeric" maxLength={6}
            placeholder="000000" value={otp}
            onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} autoFocus required />
          <button type="submit"
            style={{ ...s.button, ...(loading ? s.buttonDisabled : {}) }}
            disabled={loading}>
            {loading ? 'Verifying…' : 'Verify & continue'}
          </button>
          <button type="button"
            style={{ ...s.button, ...s.buttonSecondary, marginTop: 8 }}
            onClick={() => { setStep('email'); setOtp(''); setError(''); }}>
            Use a different email
          </button>
        </form>
      )}
    </div>
  );
}

// ─── Address Screen ───────────────────────────────────────────────────────────

function AddressScreen({ projectCode, onAddressSaved }) {
  const inputRef = useRef(null);
  const sessionTokenRef = useRef(null);
  const debounceRef = useRef(null);

  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState('');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    if (!MAPS_API_KEY) {
      setMapsError('Google Maps API key is not configured. Please contact your project manager.');
      return;
    }
    loadGoogleMaps()
      .then(() => {
        setMapsReady(true);
      })
      .catch(() => setMapsError('Failed to load Google Maps. Please refresh the page.'));
  }, []);

  // Create a new AutocompleteSessionToken when maps is ready
  useEffect(() => {
    if (!mapsReady) return;
    window.google.maps.importLibrary('places').then(({ AutocompleteSessionToken }) => {
      sessionTokenRef.current = new AutocompleteSessionToken();
    });
  }, [mapsReady]);

  const fetchSuggestions = useCallback(async (input) => {
    if (!input || input.length < 3 || !mapsReady) {
      setSuggestions([]);
      return;
    }
    setLoadingSuggestions(true);
    try {
      const { AutocompleteSuggestion } = await window.google.maps.importLibrary('places');
      const { suggestions: results } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input,
        sessionToken: sessionTokenRef.current,
      });
      setSuggestions(results || []);
      setShowSuggestions(true);
    } catch (err) {
      console.error('Autocomplete error:', err);
      setSuggestions([]);
    } finally {
      setLoadingSuggestions(false);
    }
  }, [mapsReady]);

  function handleInputChange(e) {
    const val = e.target.value;
    setQuery(val);
    setSelectedPlace(null);
    setSuggestions([]);

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(val), 300);
  }

  async function handleSelectSuggestion(suggestion) {
    setShowSuggestions(false);
    setSuggestions([]);
    const label = suggestion.placePrediction?.text?.toString() || '';
    setQuery(label);
    try {
      const place = await fetchPlaceDetails(suggestion.placePrediction);
      setSelectedPlace(place);
      // Refresh session token after selection
      const { AutocompleteSessionToken } = await window.google.maps.importLibrary('places');
      sessionTokenRef.current = new AutocompleteSessionToken();
    } catch (err) {
      setError('Could not retrieve place details. Please try again.');
    }
  }

  async function handleConfirm() {
    if (!selectedPlace) return;
    setSaving(true); setError('');
    try {
      await api.saveAddress(projectCode, selectedPlace);
      onAddressSaved();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  const mapUrl = selectedPlace
    ? `https://maps.googleapis.com/maps/api/staticmap?center=${selectedPlace.lat},${selectedPlace.lng}&zoom=16&size=460x160&markers=color:red%7C${selectedPlace.lat},${selectedPlace.lng}&key=${MAPS_API_KEY}&scale=2`
    : null;

  return (
    <div style={s.card}>
      <StepIndicator step={1} />
      <h2 style={s.title}>Site Address</h2>
      <p style={s.subtitle}>
        Search for the address of the site we'll be mapping. This helps our team locate the building.
      </p>
      <ErrorBanner message={error || mapsError} onDismiss={() => setError('')} />

      <label style={s.label}>Search address</label>
      <div style={{ position: 'relative' }}>
        <input
          ref={inputRef}
          style={{ ...s.input, color: mapsReady ? undefined : colors.textMuted }}
          type="text"
          placeholder={mapsReady ? 'Start typing an address…' : 'Loading Google Maps…'}
          disabled={!mapsReady}
          autoFocus={mapsReady}
          value={query}
          onChange={handleInputChange}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
          autoComplete="off"
        />
        {showSuggestions && suggestions.length > 0 && (
          <ul style={{
            position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
            background: '#fff', border: `1px solid ${colors.border}`, borderRadius: 8,
            boxShadow: '0 4px 16px rgba(0,0,0,0.12)', margin: '4px 0 0', padding: 0,
            listStyle: 'none', maxHeight: 240, overflowY: 'auto',
          }}>
            {suggestions.map((s, i) => {
              const text = s.placePrediction?.text?.toString() || '';
              return (
                <li
                  key={i}
                  onMouseDown={() => handleSelectSuggestion(s)}
                  style={{
                    padding: '10px 14px', cursor: 'pointer', fontSize: 14,
                    borderBottom: i < suggestions.length - 1 ? `1px solid ${colors.border}` : 'none',
                    display: 'flex', gap: 8, alignItems: 'flex-start',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = colors.dropzone}
                  onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                >
                  <span style={{ flexShrink: 0, marginTop: 1 }}>📍</span>
                  <span>{text}</span>
                </li>
              );
            })}
          </ul>
        )}
        {loadingSuggestions && (
          <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 12, color: colors.textMuted }}>
            …
          </div>
        )}
      </div>

      {selectedPlace && (
        <>
          {mapUrl && (
            <div style={{ marginTop: 12, borderRadius: 8, overflow: 'hidden', lineHeight: 0 }}>
              <img
                src={mapUrl}
                alt="Map preview"
                style={{ width: '100%', display: 'block' }}
                onError={e => { e.target.style.display = 'none'; }}
              />
            </div>
          )}
          <div style={{
            padding: '12px 14px', background: colors.dropzone, borderRadius: 8,
            marginTop: 8, fontSize: 14, color: colors.text,
            display: 'flex', gap: 8, alignItems: 'flex-start',
          }}>
            <span>📍</span>
            <span>{selectedPlace.formatted}</span>
          </div>
          <button
            style={{ ...s.button, ...(saving ? s.buttonDisabled : {}) }}
            onClick={handleConfirm}
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Confirm address →'}
          </button>
        </>
      )}
    </div>
  );
}

// ─── Structure Screen ─────────────────────────────────────────────────────────

function BuildingCard({ building, canRemove, onNameChange, onRemove, onAddFloor, onRemoveFloor, onFloorNameChange }) {
  return (
    <div style={{ border: `1px solid ${colors.border}`, borderRadius: 8, marginBottom: 16 }}>
      <div style={{
        padding: '10px 16px', background: '#f9f9f9',
        borderRadius: '8px 8px 0 0', borderBottom: `1px solid ${colors.border}`,
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <span style={{ fontSize: 16 }}>🏢</span>
        <input
          style={{ ...s.input, flex: 1, fontSize: 14, fontWeight: 600, marginBottom: 0 }}
          type="text"
          placeholder="Building name (e.g. Main Building, Block A)"
          value={building.name}
          onChange={e => onNameChange(e.target.value)}
        />
        {canRemove && (
          <button onClick={onRemove} title="Remove building"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted, fontSize: 18, padding: '0 4px', flexShrink: 0 }}>
            ✕
          </button>
        )}
      </div>

      <div style={{ padding: '12px 16px' }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: colors.textMuted, margin: '0 0 10px', letterSpacing: 0.5, textTransform: 'uppercase' }}>
          Floors
        </p>
        {building.floors.map((floor, i) => (
          <div key={floor.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 13, color: colors.textMuted, width: 20, textAlign: 'right', flexShrink: 0 }}>
              {i + 1}.
            </span>
            <input
              style={{ ...s.input, flex: 1, fontSize: 13, padding: '8px 12px' }}
              type="text"
              placeholder={`Floor name (e.g. Ground Floor, Floor ${i + 1})`}
              value={floor.name}
              onChange={e => onFloorNameChange(floor.id, e.target.value)}
            />
            {building.floors.length > 1 && (
              <button onClick={() => onRemoveFloor(floor.id)} title="Remove floor"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted, fontSize: 16, padding: '0 4px', flexShrink: 0 }}>
                ✕
              </button>
            )}
          </div>
        ))}
        <button
          onClick={onAddFloor}
          style={{
            background: 'none', border: `1px dashed ${colors.border}`, borderRadius: 6,
            color: colors.textLight, cursor: 'pointer', fontSize: 13,
            padding: '7px 12px', width: '100%', marginTop: 4,
          }}
        >
          + Add floor
        </button>
      </div>
    </div>
  );
}

function StructureScreen({ projectCode, onStructureSaved }) {
  const [buildings, setBuildings] = useState([{
    id: uid('b'),
    name: 'Main Building',
    floors: [
      { id: uid('f'), name: 'Ground Floor' },
      { id: uid('f'), name: 'Floor 1' },
    ],
  }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const addBuilding = () => setBuildings(prev => [...prev, {
    id: uid('b'),
    name: `Building ${prev.length + 1}`,
    floors: [{ id: uid('f'), name: 'Ground Floor' }, { id: uid('f'), name: 'Floor 1' }],
  }]);

  const removeBuilding = id => setBuildings(prev => prev.filter(b => b.id !== id));
  const updateBuildingName = (id, name) => setBuildings(prev => prev.map(b => b.id === id ? { ...b, name } : b));
  const addFloor = buildingId => setBuildings(prev => prev.map(b =>
    b.id !== buildingId ? b : { ...b, floors: [...b.floors, { id: uid('f'), name: `Floor ${b.floors.length}` }] }
  ));
  const removeFloor = (buildingId, floorId) => setBuildings(prev => prev.map(b =>
    b.id !== buildingId ? b : { ...b, floors: b.floors.filter(f => f.id !== floorId) }
  ));
  const updateFloorName = (buildingId, floorId, name) => setBuildings(prev => prev.map(b =>
    b.id !== buildingId ? b : { ...b, floors: b.floors.map(f => f.id === floorId ? { ...f, name } : f) }
  ));

  async function handleSave() {
    for (const b of buildings) {
      if (!b.name.trim()) { setError('Please enter a name for every building.'); return; }
      if (b.floors.length === 0) { setError(`"${b.name}" must have at least one floor.`); return; }
      for (const f of b.floors) {
        if (!f.name.trim()) { setError('Please enter a name for every floor.'); return; }
      }
    }
    setSaving(true); setError('');
    try {
      const result = await api.saveStructure(projectCode, buildings);
      onStructureSaved(result.buildings);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  const totalFloors = buildings.reduce((sum, b) => sum + b.floors.length, 0);

  return (
    <div style={s.cardWide}>
      <StepIndicator step={2} />
      <h2 style={s.title}>Building Structure</h2>
      <p style={s.subtitle}>
        Define the buildings and floors we'll be mapping. A separate folder will be created
        for each floor so you can upload plans individually.
      </p>
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {buildings.map(b => (
        <BuildingCard
          key={b.id} building={b} canRemove={buildings.length > 1}
          onNameChange={name => updateBuildingName(b.id, name)}
          onRemove={() => removeBuilding(b.id)}
          onAddFloor={() => addFloor(b.id)}
          onRemoveFloor={fid => removeFloor(b.id, fid)}
          onFloorNameChange={(fid, name) => updateFloorName(b.id, fid, name)}
        />
      ))}

      <button style={{ ...s.button, ...s.buttonGhost, marginTop: 0 }} onClick={addBuilding}>
        + Add another building
      </button>

      <button
        style={{ ...s.button, ...(saving ? s.buttonDisabled : {}), marginTop: 8 }}
        onClick={handleSave}
        disabled={saving}
      >
        {saving
          ? `Creating ${totalFloors} folder${totalFloors !== 1 ? 's' : ''}…`
          : 'Save structure & continue →'}
      </button>
    </div>
  );
}

// ─── Upload Screen ────────────────────────────────────────────────────────────

function FloorSection({ floor, projectCode, buildingId, onUploaded }) {
  const [queue, setQueue] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const uploadedFiles = floor.files || [];
  const pendingCount = queue.filter(f => f.status === 'pending').length;
  const totalCount = uploadedFiles.length;

  function addToQueue(fileList) {
    setQueue(prev => [...prev, ...Array.from(fileList).map(file => ({
      file, id: uid('file'), status: 'pending',
    }))]);
  }

  async function uploadAll() {
    const pending = queue.filter(f => f.status === 'pending');
    if (!pending.length) return;
    setUploading(true);
    for (const entry of pending) {
      setQueue(prev => prev.map(f => f.id === entry.id ? { ...f, status: 'uploading' } : f));
      try {
        await api.uploadFile(projectCode, entry.file, buildingId, floor.id);
        setQueue(prev => prev.map(f => f.id === entry.id ? { ...f, status: 'done' } : f));
      } catch (err) {
        setQueue(prev => prev.map(f => f.id === entry.id ? { ...f, status: 'error', error: err.message } : f));
      }
    }
    setQueue(prev => prev.filter(f => f.status !== 'done'));
    onUploaded();
    setUploading(false);
  }

  return (
    <div style={{ border: `1px solid ${colors.border}`, borderRadius: 8, marginBottom: 10 }}>
      <div style={{
        padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: '#fafafa', borderRadius: '8px 8px 0 0',
        borderBottom: (uploadedFiles.length > 0 || queue.length > 0) ? `1px solid ${colors.border}` : 'none',
      }}>
        <span style={{ fontWeight: 500, fontSize: 14, color: colors.text }}>{floor.name}</span>
        <span style={{ fontSize: 12, fontWeight: 500, color: totalCount > 0 ? colors.success : colors.textMuted }}>
          {totalCount > 0 ? `${totalCount} file${totalCount !== 1 ? 's' : ''} ✓` : 'No files yet'}
        </span>
      </div>

      <div style={{ padding: '12px 16px' }}>
        {uploadedFiles.length > 0 && (
          <ul style={s.fileList}>
            {uploadedFiles.map(f => (
              <li key={f.fileId} style={s.fileItem}>
                <span style={s.fileName}>{f.name}</span>
                <span>✅</span>
              </li>
            ))}
          </ul>
        )}
        {queue.length > 0 && (
          <ul style={s.fileList}>
            {queue.map(entry => (
              <li key={entry.id} style={s.fileItem}>
                <span style={s.fileName}>{entry.file.name}</span>
                <span style={s.fileSize}>{formatSize(entry.file.size)}</span>
                <span style={{ marginLeft: 4 }}>
                  {entry.status === 'pending' && (
                    <span title="Remove" style={{ cursor: 'pointer', color: colors.textMuted }}
                      onClick={() => setQueue(prev => prev.filter(f => f.id !== entry.id))}>✕</span>
                  )}
                  {entry.status === 'uploading' && '⏳'}
                  {entry.status === 'done' && '✅'}
                  {entry.status === 'error' && <span title={entry.error} style={{ cursor: 'help' }}>❌</span>}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div
          style={{ ...s.dropzone, ...(dragOver ? s.dropzoneActive : {}), padding: '14px 20px' }}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files.length) addToQueue(e.dataTransfer.files); }}
          onClick={() => fileInputRef.current?.click()}
        >
          <p style={{ color: colors.textLight, fontSize: 13, margin: 0 }}>
            📁 Drop files or <strong>click to browse</strong>
          </p>
          <p style={{ color: colors.textMuted, fontSize: 11, margin: '3px 0 0' }}>
            PDF, PNG, JPG, DWG, DXF — up to 50 MB each
          </p>
          <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }}
            accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf,.tiff,.tif"
            onChange={e => { if (e.target.files.length) addToQueue(e.target.files); e.target.value = ''; }} />
        </div>

        {pendingCount > 0 && (
          <button
            style={{ ...s.button, marginTop: 10, ...(uploading ? s.buttonDisabled : {}) }}
            onClick={uploadAll}
            disabled={uploading}
          >
            {uploading ? 'Uploading…' : `Upload ${pendingCount} file${pendingCount !== 1 ? 's' : ''}`}
          </button>
        )}
      </div>
    </div>
  );
}

function UploadScreen({ projectCode, siteName, userEmail, projectConfig, onComplete }) {
  const [buildings, setBuildings] = useState(projectConfig.buildings || []);
  const [activeBuilding, setActiveBuilding] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const totalFiles = buildings.reduce(
    (sum, b) => sum + b.floors.reduce((s, f) => s + (f.files?.length || 0), 0), 0
  );

  async function refreshBuildings() {
    try {
      const config = await api.getProjectConfig(projectCode);
      setBuildings(config.buildings || []);
    } catch (e) {}
  }

  async function handleSubmit() {
    if (totalFiles === 0) {
      setError('Please upload at least one floor plan before submitting.');
      return;
    }
    setSubmitting(true); setError('');
    try {
      const result = await api.completeUpload(projectCode);
      onComplete(result);
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  const activeB = buildings[activeBuilding] || buildings[0];

  return (
    <div style={s.cardWide}>
      <StepIndicator step={3} />
      <h2 style={s.title}>{siteName || `Project ${projectCode}`}</h2>
      <p style={{ ...s.subtitle, marginBottom: projectConfig.address ? 8 : 24 }}>
        Upload floor plans for each floor, then click Submit.
      </p>
      {projectConfig.address && (
        <p style={{ ...s.subtitle, marginBottom: 24, display: 'flex', gap: 6, alignItems: 'flex-start' }}>
          <span>📍</span>
          <span>{projectConfig.address.formatted}</span>
        </p>
      )}
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {buildings.length > 1 && (
        <div style={{ display: 'flex', borderBottom: `1px solid ${colors.border}`, marginBottom: 16 }}>
          {buildings.map((b, i) => (
            <button key={b.id} onClick={() => setActiveBuilding(i)}
              style={{
                padding: '8px 16px', background: 'none', border: 'none', cursor: 'pointer',
                fontSize: 13, fontWeight: 500,
                borderBottom: i === activeBuilding ? `2px solid ${colors.accent}` : '2px solid transparent',
                color: i === activeBuilding ? colors.accent : colors.textLight,
                marginBottom: -1,
              }}
            >
              🏢 {b.name}
            </button>
          ))}
        </div>
      )}

      {buildings.length === 1 && buildings[0] && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <span style={{ fontSize: 16 }}>🏢</span>
          <span style={{ fontSize: 15, fontWeight: 600, color: colors.text }}>{buildings[0].name}</span>
        </div>
      )}

      {activeB?.floors.map(floor => (
        <FloorSection
          key={floor.id}
          floor={floor}
          projectCode={projectCode}
          buildingId={activeB.id}
          onUploaded={refreshBuildings}
        />
      ))}

      <button
        style={{
          ...s.button,
          marginTop: 16,
          ...(totalFiles > 0
            ? s.buttonSuccess
            : { background: colors.border, color: colors.textMuted, cursor: 'not-allowed' }),
          ...(submitting ? s.buttonDisabled : {}),
        }}
        onClick={handleSubmit}
        disabled={submitting || totalFiles === 0}
      >
        {submitting ? 'Submitting…'
          : totalFiles > 0
            ? `Submit ${totalFiles} floor plan${totalFiles !== 1 ? 's' : ''} →`
            : 'Upload files first'}
      </button>

      <p style={{ fontSize: 12, color: colors.textMuted, marginTop: 12, textAlign: 'center' }}>
        Signed in as {userEmail}
      </p>
    </div>
  );
}

// ─── Success & Not Found ──────────────────────────────────────────────────────

function SuccessScreen({ result, siteName }) {
  return (
    <div style={{ ...s.card, textAlign: 'center' }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
      <h2 style={s.title}>Floor Plans Submitted</h2>
      <p style={{ ...s.subtitle, marginBottom: 16 }}>
        {result?.message || `Floor plans have been submitted for ${siteName}.`}
      </p>
      <div style={{ background: colors.dropzone, borderRadius: 8, padding: '16px 20px', textAlign: 'left', fontSize: 14, color: colors.textLight }}>
        <p style={{ margin: '0 0 8px', fontWeight: 500, color: colors.text }}>What happens next?</p>
        <p style={{ margin: 0 }}>Our team will create a digital map from your floor plans. We'll be in touch if we need anything else.</p>
      </div>
      <p style={{ fontSize: 13, color: colors.textMuted, marginTop: 24 }}>You can close this page.</p>
    </div>
  );
}

function NotFoundScreen() {
  return (
    <div style={{ ...s.card, textAlign: 'center' }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
      <h2 style={s.title}>Project Not Found</h2>
      <p style={s.subtitle}>
        This upload link doesn't appear to be valid. Please check the link you received or contact your project manager.
      </p>
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [screen, setScreen] = useState('loading');
  const [projectCode, setProjectCode] = useState(null);
  const [siteName, setSiteName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [projectConfig, setProjectConfig] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const code = extractProjectCode(window.location.pathname);
    if (!code) { setScreen('notfound'); return; }
    setProjectCode(code);
    setScreen('auth');
  }, []);

  async function handleAuth(email) {
    setUserEmail(email);
    try {
      const config = await api.getProjectConfig(projectCode);
      setProjectConfig(config);
      setSiteName(config.siteName);
      if (config.status === 'submitted') {
        setResult({ message: 'Floor plans have already been submitted for this project.' });
        setScreen('success');
      } else if (!config.address) {
        setScreen('address');
      } else if (!config.buildings || config.buildings.length === 0) {
        setScreen('structure');
      } else {
        setScreen('upload');
      }
    } catch (err) {
      setScreen('address');
    }
  }

  async function handleAddressSaved() {
    try {
      const config = await api.getProjectConfig(projectCode);
      setProjectConfig(config);
    } catch (e) {}
    setScreen('structure');
  }

  function handleStructureSaved(updatedBuildings) {
    setProjectConfig(prev => ({ ...prev, buildings: updatedBuildings }));
    setScreen('upload');
  }

  function handleComplete(resultData) {
    setResult(resultData);
    setScreen('success');
  }

  return (
    <div style={s.container}>
      <Header />
      {screen === 'loading' && (
        <div style={{ ...s.card, textAlign: 'center' }}>
          <p style={s.subtitle}>Loading…</p>
        </div>
      )}
      {screen === 'notfound' && <NotFoundScreen />}
      {screen === 'auth' && <AuthScreen projectCode={projectCode} onAuth={handleAuth} />}
      {screen === 'address' && (
        <AddressScreen projectCode={projectCode} onAddressSaved={handleAddressSaved} />
      )}
      {screen === 'structure' && (
        <StructureScreen projectCode={projectCode} onStructureSaved={handleStructureSaved} />
      )}
      {screen === 'upload' && projectConfig && (
        <UploadScreen
          projectCode={projectCode}
          siteName={siteName}
          userEmail={userEmail}
          projectConfig={projectConfig}
          onComplete={handleComplete}
        />
      )}
      {screen === 'success' && <SuccessScreen result={result} siteName={siteName} />}
      <Footer />
    </div>
  );
}
