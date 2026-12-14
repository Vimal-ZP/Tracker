export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'WorkSphere API',
    version: '1.0.0',
    description: 'Employee Daily Work Tracker REST API',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Entra access token, or Bearer DEV when DEV auth is enabled',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        security: [],
        summary: 'Liveness',
        responses: { '200': { description: 'OK' } },
      },
    },
    '/ready': {
      get: {
        security: [],
        summary: 'Readiness',
        responses: { '200': { description: 'Ready' }, '503': { description: 'Not ready' } },
      },
    },
    '/me': {
      get: { summary: 'Current user profile', responses: { '200': { description: 'Profile' } } },
    },
    '/work-logs': {
      get: { summary: 'List work logs', responses: { '200': { description: 'List' } } },
      post: { summary: 'Create immutable current-day work log', responses: { '201': { description: 'Created' } } },
    },
    '/work-logs/{id}': {
      get: { summary: 'Get work log', responses: { '200': { description: 'Detail' } } },
      put: { summary: 'Rejected — immutable', responses: { '405': { description: 'Immutable' } } },
      patch: { summary: 'Rejected — immutable', responses: { '405': { description: 'Immutable' } } },
      delete: { summary: 'Rejected — immutable', responses: { '405': { description: 'Immutable' } } },
    },
    '/employees': {
      get: { summary: 'List employees', responses: { '200': { description: 'List' } } },
    },
    '/work-types': {
      get: { summary: 'List work types', responses: { '200': { description: 'List' } } },
      post: { summary: 'Create work type (Super Admin)', responses: { '201': { description: 'Created' } } },
    },
    '/work-statuses': {
      get: { summary: 'List work statuses', responses: { '200': { description: 'List' } } },
      post: { summary: 'Create work status (Super Admin)', responses: { '201': { description: 'Created' } } },
    },
    '/reports/daily': {
      get: { summary: 'Daily report', responses: { '200': { description: 'Report' } } },
    },
    '/reports/weekly': {
      get: { summary: 'Weekly report', responses: { '200': { description: 'Report' } } },
    },
    '/reports/monthly': {
      get: { summary: 'Monthly report', responses: { '200': { description: 'Report' } } },
    },
    '/reports/export': {
      get: { summary: 'Excel export', responses: { '200': { description: 'xlsx' } } },
    },
    '/dashboard': {
      get: { summary: 'Dashboard metrics', responses: { '200': { description: 'Metrics' } } },
    },
    '/integrations/azure-devops/work-items/search': {
      get: { summary: 'Search ADO work items', responses: { '200': { description: 'Results' } } },
    },
    '/performance/entries': {
      get: { summary: 'List performance point entries in scope', responses: { '200': { description: 'List' } } },
      post: { summary: 'Record a performance point entry', responses: { '201': { description: 'Created' } } },
    },
    '/performance/summary': {
      get: { summary: 'Monthly or quarterly appraisal summary', responses: { '200': { description: 'Summary' } } },
    },
    '/performance/export': {
      get: { summary: 'Excel export of an appraisal summary', responses: { '200': { description: 'xlsx' } } },
    },
    '/settings': {
      get: { summary: 'App settings (Super Admin)', responses: { '200': { description: 'Settings' } } },
      patch: { summary: 'Update settings (Super Admin)', responses: { '200': { description: 'Updated' } } },
    },
  },
} as const;
