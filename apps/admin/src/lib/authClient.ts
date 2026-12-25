import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(
  /\/$/,
  '',
);

export const authClient = createAuthClient({
  baseURL: `${API_BASE_URL}/api/auth`,
  plugins: [emailOTPClient()],
  fetchOptions: {
    credentials: 'include',
  },
});
