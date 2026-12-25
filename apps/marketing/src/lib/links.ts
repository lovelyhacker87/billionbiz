export const ADMIN_URL = (process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:5173').replace(
  /\/$/,
  '',
);

export const LOGIN_URL = `${ADMIN_URL}/login`;
export const REGISTER_URL = `${ADMIN_URL}/register`;
