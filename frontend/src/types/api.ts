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

export type PointDirection = 'POSITIVE' | 'NEGATIVE';

export type PointCategory = {
  _id: string;
  name: string;
  isActive: boolean;
  displayOrder: number;
};

export type PointEntry = {
  id: string;
  publicId: string;
  employee: { id: string; displayName: string; email: string; role?: Role };
  direction: PointDirection;
  points: number;
  pointsLabel: string;
  originalPoints: number;
  originalPointsLabel: string;
  category: { id: string; name: string };
  originalCategoryName: string;
  effectiveDate: string;
  reason: string;
  supportingComments: string;
  recordedBy: { id: string; displayName: string };
  recordedAt: string;
  recordedLabel: string;
  late: boolean;
  corrected: boolean;
  reversed: boolean;
  corrections: Array<{
    id: string;
    type: 'adjust' | 'reverse';
    previousPointsLabel: string;
    newPointsLabel: string;
    previousCategoryName: string;
    newCategoryName: string;
    reason: string;
    correctedLabel: string;
    correctedBy: { id: string; displayName: string };
  }>;
};

export type AppraisalSummary = {
  employee: Employee & { id: string };
  period: {
    kind: 'month' | 'quarter';
    label: string;
    from: string;
    to: string;
    year: number;
    month?: number;
    quarter?: number;
  };
  positivePoints: number;
  negativePoints: number;
  netPoints: number;
  positiveLabel: string;
  negativeLabel: string;
  netLabel: string;
  positiveCount: number;
  negativeCount: number;
  byCategory: Array<{ name: string; points: number; label: string; direction: PointDirection }>;
  entries: PointEntry[];
  quarterMode: 'calendar';
};

export type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  meta?: Record<string, unknown>;
  error?: { code: string; message: string; details?: unknown[] };
};
