export const ADMIN_ROLES = ['SUPER_ADMIN', 'EDITOR', 'RATE_MANAGER', 'SUPPORT'] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface AuthUser {
  adminId: number;
  role: AdminRole;
  email: string;
  fullName: string;
}
