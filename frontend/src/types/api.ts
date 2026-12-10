export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'BASIC';

export type UserProfile = {
  id: string;
  displayName: string;
  email: string;
  role: Role;
  isActive: boolean;
  businessDate: string;
  businessTimezone: string;
  authMode: 'dev' | 'entra';
};

export type WorkType = {
  _id: string;
  name: string;
  description?: string;
  isActive: boolean;
  displayOrder: number;
};

export type WorkStatus = {
  _id: string;
  name: string;
  description?: string;
  isActive: boolean;
  displayOrder: number;
};

export type Employee = {
  _id: string;
  displayName: string;
  email: string;
  role: Role;
  isActive: boolean;
};

export type WorkLog = {
  _id: string;
  workDate: string;
  description: string;
  estimatedEffortHours: number;
  actualEffortHours: number;
  eta?: string;
  releaseDate?: string;
  submittedAt: string;
  employeeId: Employee | string;
  workTypeId: WorkType | string;
  statusId: WorkStatus | string;
  ado?: {
    workItemId?: number;
    title?: string;
    state?: string;
    url?: string;
    workItemType?: string;
  };
};

export type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  meta?: Record<string, unknown>;
  error?: { code: string; message: string; details?: unknown[] };
};
