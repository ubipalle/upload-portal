const API_BASE = import.meta.env.VITE_API_URL || 'https://upload-api-y32frbh4nq-ew.a.run.app';

let token = null;

export function setToken(t) { token = t; }
export function getToken() { return token; }

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export async function requestOTP(email, projectCode) {
  return request('/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify({ email, projectCode }),
  });
}

export async function verifyOTP(email, otp, projectCode) {
  const data = await request('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ email, otp, projectCode }),
  });
  if (data.token) setToken(data.token);
  return data;
}

export async function getProjectConfig(projectCode) {
  return request(`/project/${projectCode}`);
}

/**
 * Save a Google Maps-verified address for this project.
 * @param {string} projectCode
 * @param {{ formatted: string, lat: number, lng: number, placeId: string, name: string }} address
 */
export async function saveAddress(projectCode, address) {
  return request(`/project/${projectCode}/address`, {
    method: 'POST',
    body: JSON.stringify({ address }),
  });
}

/**
 * Save building/floor structure. Backend creates GDrive subfolders.
 * @param {string} projectCode
 * @param {{ id: string, name: string, floors: { id: string, name: string }[] }[]} buildings
 */
export async function saveStructure(projectCode, buildings) {
  return request(`/project/${projectCode}/structure`, {
    method: 'POST',
    body: JSON.stringify({ buildings }),
  });
}

/**
 * Upload a floor plan file to a specific building/floor.
 */
export async function uploadFile(projectCode, file, buildingId, floorId) {
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  return request(`/project/${projectCode}/upload`, {
    method: 'POST',
    body: JSON.stringify({
      file: base64,
      filename: file.name,
      contentType: file.type || 'application/octet-stream',
      buildingId,
      floorId,
    }),
  });
}

export async function completeUpload(projectCode) {
  return request(`/project/${projectCode}/complete`, { method: 'POST' });
}
