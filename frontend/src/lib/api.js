import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_BASE_URL,
});

export const uploadConfig = async (file, vendor) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('vendor', vendor);

  const response = await api.post('/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const generateConfig = async (sessionId, targetVendor, applyProfiles = false) => {
  // applyProfiles can be a boolean (legacy) or an object { enabled: bool, av: bool, ips: bool, url: bool, ssl: bool }
  const params = {};

  if (typeof applyProfiles === 'object') {
    params.security_profiles = applyProfiles.enabled;
    if (applyProfiles.enabled) {
      params.enable_av = applyProfiles.av;
      params.enable_ips = applyProfiles.ips;
      params.enable_url = applyProfiles.url;
      params.enable_ssl = applyProfiles.ssl;
    }
  } else {
    // Legacy boolean support
    params.security_profiles = applyProfiles;
  }

  const response = await api.get(`/generate/${targetVendor}/${sessionId}`, { params });
  return response.data;
};
