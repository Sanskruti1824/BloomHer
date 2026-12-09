import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  headers: { Accept: 'application/json' },
});

export function getApiError(error) {
  if (error.response?.data?.error?.message) return error.response.data.error.message;
  if (error.code === 'ERR_NETWORK') return 'We could not reach BloomHer. Check that the API and database are running, then try again.';
  return 'Something went wrong. Please try again.';
}
