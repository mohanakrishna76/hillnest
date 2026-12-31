import axios from 'axios';
import { auth } from './firebase.ts';

// Held strictly in JS memory (never localStorage or sessionStorage)
let inMemoryAdminToken: string | null = null;

export function setAdminSessionToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function getAdminSessionToken(): string | null {
  return inMemoryAdminToken;
}

export const publicApi = axios.create({
  baseURL: '/api',
  timeout: 60000,
});

export const ownerApi = axios.create({
  baseURL: '/api/owner',
  timeout: 60000,
});

ownerApi.interceptors.request.use(async (config) => {
  if (inMemoryAdminToken) {
    config.headers.Authorization = `Bearer ${inMemoryAdminToken}`;
    return config;
  }
  await auth.authStateReady();
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message)) {
      return 'The request took too long to finish. Please check your internet connection and try again.';
    }
    const data = error.response?.data as { error?: string } | undefined;
    if (data?.error && typeof data.error === 'string') {
      return data.error;
    }
    if (error.message === 'Network Error') {
      return 'Unable to reach the server. Please check your connection.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
