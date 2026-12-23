export const ROLES = {
  SUPERADMIN: 'SUPERADMIN',
  ADMIN: 'ADMIN',
  VIEWER: 'VIEWER',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];
