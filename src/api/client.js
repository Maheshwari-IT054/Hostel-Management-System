const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = new Error(
      payload?.message ||
        payload?.error ||
        `Request failed with status ${response.status}`
    );
    error.status = response.status;
    error.errors = payload?.errors || {};
    throw error;
  }

  return payload;
}

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  getHealth: () => request('/health'),
  getDashboard: () => request('/dashboard'),

  getBuildings: () => request('/buildings'),
  getBuildingFloors: (buildingId) => request(`/buildings/${buildingId}/floors`),
  updateBuilding: (buildingId, data) =>
    request(`/buildings/${buildingId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  updateFloor: (floorId, data) =>
    request(`/floors/${floorId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getRooms: (filters = {}) => request(`/rooms${buildQuery(filters)}`),
  updateRoom: (roomId, data) =>
    request(`/rooms/${roomId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getStudents: (search = '') => {
    const query = search.trim()
      ? `?search=${encodeURIComponent(search.trim())}`
      : '';
    return request(`/students${query}`);
  },
  getStudentById: (id) => request(`/students/${id}`),
  createStudent: (data) =>
    request('/students', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateStudent: (id, data) =>
    request(`/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteStudent: (id) =>
    request(`/students/${id}`, {
      method: 'DELETE',
    }),

  getAllocations: (status = 'Active') =>
    request(`/allocations${buildQuery({ status })}`),
  allocateStudent: (data) =>
    request('/allocations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  vacateAllocation: (allocationId) =>
    request(`/allocations/${allocationId}/vacate`, {
      method: 'POST',
    }),
};
