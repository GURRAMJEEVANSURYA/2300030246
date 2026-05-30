import axios from 'axios';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';

const apiClient = axios.create({
  baseURL: BACKEND_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const normalizeType = (type) => {
  if (!type) return 'Event';
  const normalized = String(type).trim();
  if (/^placement$/i.test(normalized)) return 'Placement';
  if (/^result$/i.test(normalized)) return 'Result';
  if (/^event$/i.test(normalized)) return 'Event';
  return normalized;
};

export const normalizeNotification = (raw) => ({
  id: String(raw.id || raw.ID || raw._id || ''),
  message: raw.message || raw.Message || '',
  type: normalizeType(raw.type || raw.Type),
  timestamp: raw.timestamp || raw.Timestamp || new Date().toISOString(),
  isRead: raw.isRead === true || raw.isRead === 1 || false,
  studentId: raw.studentId || raw.StudentID || 'External'
});

// REST API calls to our Express backend
export const fetchAllNotifications = async ({ page = 1, limit = 10 } = {}) => {
  const response = await apiClient.get(`/api/notifications/all`, {
    params: { page, limit }
  });
  
  return {
    notifications: (response.data.notifications || []).map(normalizeNotification),
    pagination: response.data.pagination || { page, limit, total: 0, totalPages: 0 },
    cached: response.data.cached || false
  };
};

export const fetchStudentNotifications = async (studentId, { page = 1, limit = 10 } = {}) => {
  const response = await apiClient.get(`/api/notifications/${studentId}`, {
    params: { page, limit }
  });
  
  return {
    notifications: (response.data.notifications || []).map(normalizeNotification),
    pagination: response.data.pagination || { page, limit, total: 0, totalPages: 0 },
    cached: response.data.cached || false
  };
};

export const fetchPriorityInbox = async () => {
  const response = await apiClient.get('/api/notifications/external/priority');
  return {
    notifications: (response.data.notifications || []).map(normalizeNotification),
    totalFetched: response.data.totalFetched || 0,
    error: response.data.error || false,
    message: response.data.message || ''
  };
};

export const sendNotification = async ({ studentId, type, message }) => {
  const response = await apiClient.post('/api/notifications/send', {
    studentId,
    type,
    message
  });
  return normalizeNotification(response.data);
};

export const triggerBulkNotification = async ({ type, message }) => {
  const response = await apiClient.post('/api/notifications/notify-all', {
    type,
    message
  });
  return response.data; // Returns jobId and statusUrl
};

export const fetchBulkJobStatus = async (jobId) => {
  const response = await apiClient.get(`/api/notifications/bulk-status/${jobId}`);
  return response.data;
};

export const fetchRecentPlacements = async () => {
  const response = await apiClient.get('/api/notifications/filter/recent-placements');
  return response.data;
};

export default apiClient;
