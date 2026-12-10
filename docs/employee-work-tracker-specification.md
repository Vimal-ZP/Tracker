# WorkSphere

## Employee Daily Work Tracker — Software Requirements Specification and Technical Design

**Document status:** Baseline specification\
**Prepared:** 10 December 2026\
**Application type:** Internal web application\
**Architecture:** Independent React frontend and Node.js REST API
backend\
**Primary purpose:** Replace employee-specific Excel workbooks with a
centralized daily work-tracking system.

------------------------------------------------------------------------

## 1. Executive Summary

### Product Name and Identity

- **Application name:** WorkSphere
- **Application description:** Employee Daily Work Tracker
- **Suggested tagline:** Every Task. Every Day. One Workspace.


WorkSphere is an internal employee daily work-tracking application. It will provide a simple, user-friendly web application for employees to record their daily work, while enabling authorized users to view team activity and generate reports.

The current process uses an Excel workbook with separate worksheets for
individual employees. The inspected workbook contains 13 employee
worksheets and a common set of eight columns:

-   Date
-   Ticket Number
-   Type
-   ETA
-   Effort
-   Status
-   Release Date
-   Comments

The application will retain the familiar work-log concept while adding
separate Estimated Effort and Actual Effort fields, Microsoft Entra ID
authentication, role-based access, Azure DevOps work item integration,
weekly/monthly reporting, and Excel export.

A submitted work-log entry is immutable: employees cannot edit or delete
it, and they cannot submit entries for a previous date. The backend must
enforce these rules; hiding controls in the frontend is not sufficient.

## 2. Goals and Non-Goals

### 2.1 Goals

1.  Replace the Excel-based daily employee work-tracking process.
2.  Provide one centralized source of work-log data.
3.  Authenticate employees using their existing Microsoft company
    accounts through Microsoft Entra ID.
4.  Support Super Admin, Admin, and Basic roles.
5.  Allow all authenticated users to view employee work entries, subject
    to the visibility rules in this document.
6.  Allow employees to submit multiple work entries for the current
    date.
7.  Capture estimated and actual effort separately.
8.  Integrate with Azure DevOps to look up and associate work items.
9.  Provide daily, weekly, and monthly reports with Excel export.
10. Keep the user experience straightforward and responsive.

### 2.2 Non-Goals for the Initial Release

Unless separately approved, the first release will not include:

-   Sprint planning or backlog management.
-   Replacing Azure DevOps Boards.
-   Creating, editing, or closing Azure DevOps work items from this
    application.
-   Task assignment and resource capacity planning.
-   Timesheet approval or payroll processing.
-   Employee performance scoring or automated productivity rankings.
-   Mobile native applications.

## 3. Users, Roles, and Permissions

### 3.1 Roles

**Super Admin** - Full application administration. - Manage users and
assign roles. - Configure task types and task statuses. - Configure
application-wide settings and Azure DevOps integration. - View all
employee work logs and reports. - Export reports.

**Admin** - View all employees and their work logs. - View and export
daily, weekly, and monthly reports. - Manage employee
availability/profile details where permitted. - No access to Super
Admin-only configuration or role assignment unless explicitly granted.

**Basic** - View all employees' submitted work logs. - Submit their own
work logs for the current date. - View their own work history and
reports. - Cannot edit or delete submitted entries. - Cannot submit
entries for a past date. - Cannot manage users or dropdown
configuration.

### 3.2 Permission Matrix

  -------------------------------------------------------------------------------
  Capability                    Super Admin              Admin              Basic
  ---------------------- ------------------ ------------------ ------------------
  Sign in with Microsoft                Yes                Yes                Yes
  Entra ID                                                     

  View all employees                    Yes                Yes                Yes

  View all submitted                    Yes                Yes                Yes
  work logs                                                    

  Create own current-day                Yes                Yes                Yes
  entry                                                        

  Create an entry for         No by default      No by default                 No
  another employee                                             

  Edit a submitted entry      No by default      No by default                 No

  Delete a submitted          No by default      No by default                 No
  entry                                                        

  View                                  Yes                Yes     Yes, read-only
  daily/weekly/monthly                                         
  reports                                                      

  Export reports to                     Yes                Yes    Yes, subject to
  Excel                                                         report visibility

  Manage employee                       Yes            Limited                 No
  accounts                                                     

  Assign application                    Yes                 No                 No
  roles                                                        

  Manage task types                     Yes                 No                 No

  Manage task statuses                  Yes                 No                 No

  Configure Azure DevOps                Yes                 No                 No
  integration                                                  

  Configure application                 Yes                 No                 No
  settings                                                     
  -------------------------------------------------------------------------------

**Permission decision:** The confirmed requirement is that Basic users
can see other employees' tasks. The Admin permissions above are a
proposed baseline where the exact scope was not separately specified.
Confirm whether Admin should be restricted to selected teams/departments
before implementation.

### 3.3 User Provisioning

-   The user signs in using their Microsoft Entra ID account.
-   The backend identifies the user using stable Entra claims,
    preferably tenant ID plus object ID (`tid` + `oid`).
-   Display name and email are populated from trusted identity claims or
    Microsoft Graph where needed.
-   The employee name is never manually selected when creating a work
    log.
-   A newly authenticated user should be created as `Basic` or remain
    pending until an administrator provisions the account. The
    implementation must not automatically grant elevated roles.
-   Super Admin assigns or changes roles.
-   Deactivated users cannot create new entries or access protected
    application data.

## 4. Authentication and Security Architecture

### 4.1 Microsoft Entra ID Login

Use Microsoft Entra ID (formerly Azure Active Directory) with the
Microsoft identity platform.

Recommended flow:

1.  React uses `@azure/msal-browser` and `@azure/msal-react` to sign the
    user in.
2.  The frontend obtains an access token intended for the application
    backend API.
3.  The frontend sends the token in the `Authorization: Bearer <token>`
    header.
4.  The Express API validates token signature, issuer, audience, tenant,
    expiry, and relevant claims using Microsoft identity
    platform-compatible validation.
5.  The backend resolves the application user and role from MongoDB.
6.  API authorization is enforced using backend middleware.

The backend must not trust a role, employee ID, email, or display name
supplied by the browser as proof of identity or permission.

### 4.2 Security Requirements

-   Enforce HTTPS in all deployed environments.
-   Validate issuer, audience, tenant, expiry, and signature for access
    tokens.
-   Use least-privilege API permissions.
-   Store secrets in a secure secret manager or deployment environment,
    never in source control.
-   Do not store access tokens or client secrets in MongoDB.
-   Apply CORS allowlists, request validation, rate limiting, and secure
    HTTP headers.
-   Sanitize and validate all user input.
-   Use structured logs without access tokens, secrets, or unnecessary
    personal data.
-   Maintain audit events for role changes, configuration changes, and
    privileged actions.
-   Use a restrictive Content Security Policy where practical.
-   Protect Excel export endpoints with the same authorization as report
    endpoints.

## 5. Functional Requirements

### 5.1 Login and User Profile

-   Provide a clear "Sign in with Microsoft" action.
-   Support company tenant sign-in.
-   Automatically identify the signed-in employee.
-   Show the employee's display name and role.
-   Provide sign-out.
-   Reject unauthorized tenants or accounts according to configuration.

### 5.2 Daily Work Entry

The work-entry page should provide a compact form and a list of entries
already submitted for the current day.

Each employee may submit multiple entries on the current date.

#### Work Entry Fields

  -----------------------------------------------------------------------
  Field                   Required                Description
  ----------------------- ----------------------- -----------------------
  Work Date               Yes                     Automatically set to
                                                  the current date; not
                                                  backdatable

  Employee                Yes                     Derived from the
                                                  authenticated user;
                                                  read-only

  Azure DevOps Work Item  Conditional             Select/search an ADO
                                                  work item or enter a
                                                  non-ADO work
                                                  description for
                                                  non-ticket activities

  Ticket Number           Conditional             ADO work item ID where
                                                  applicable

  Work Item Title         Read-only when linked   Retrieved from Azure
                                                  DevOps

  Type                    Yes                     Super Admin-managed
                                                  dropdown

  Description / Comments  Recommended             What was worked on,
                                                  progress, or context

  ETA                     Optional                Expected completion
                                                  date

  Estimated Effort        Yes                     Planned effort for this
  (hours)                                         daily entry

  Actual Effort (hours)   Yes                     Actual effort spent for
                                                  this daily entry

  Status                  Yes                     Super Admin-managed
                                                  dropdown

  Release Date            Optional                Expected or relevant
                                                  release date
  -----------------------------------------------------------------------

Effort values should support decimal hours (for example, 0.5, 1.5,
2.25). The UI should label the unit clearly as hours.

**Submission behaviour** - Work Date is generated by the server using
the configured business timezone. - The user cannot choose a past
date. - The API rejects a date that is not the current business date. -
A successful submission is saved as a permanent work-log record. - The
user receives a clear success or validation message. - After successful
submission, the form resets for the next entry. - The user can see all
entries submitted for the current day. - There is no edit or delete
action for submitted entries. - If a submission fails, the user can
correct the unsaved form and retry. - Prevent accidental duplicate
submissions where practical, for example with an idempotency key.

**Important distinction:** Multiple entries may refer to the same Azure
DevOps work item on different dates. Each entry represents work
performed on that particular day, not the lifetime state of the ADO
item.

### 5.3 Immutable Work Logs

-   Submitted entries are append-only.
-   Employees cannot edit or delete submitted entries.
-   Employees cannot create backdated entries.
-   The backend must enforce immutability for every API route, not only
    the UI.
-   If a correction process is required later, implement a separate
    audited correction/void workflow rather than silently changing the
    original record.
-   Do not allow an administrator to silently overwrite an employee's
    original entry. Any future privileged correction must preserve the
    original and record who made the correction, when, and why.

### 5.4 Work Type Management

Super Admin can create, rename, activate, deactivate, and order the
available work types.

Initial values should be seeded from the workbook as a starting point,
then reviewed and normalized by Super Admin. The workbook contains
inconsistent capitalization and naming, so do not assume every
historical text value is a distinct canonical type.

Examples observed in the workbook include: - Task - Bug - Meeting -
Discussion - UI Review - User Story - Epic - API Integration - Unit
Testing - Data Setup

Only active types are available for new entries. Historical records
retain the original selected type label/reference.

### 5.5 Work Status Management

Super Admin manages the available statuses, including display label,
active/inactive state, and display order.

Examples observed in the workbook include: - Not Started - In Progress -
Blocked - PR Raised - Ready for Testing - Completed - Closed - Pending -
Reassigned - Fixed

The workbook contains inconsistent variants such as `Done`, `Completed`,
`closed`, `Inprogress`, and `In Progress`. The application should use
centrally managed canonical values for new entries. Do not silently
rewrite historical imported values without an approved data-migration
mapping.

### 5.6 Employee Directory

-   Display employee name, email, role, and active/inactive state.
-   Search employees by name or email.
-   Super Admin can assign roles.
-   Admin may manage permitted employee profile fields if enabled.
-   Employee identity fields sourced from Entra ID should not be freely
    editable by users.

### 5.7 Team Work Log View

All authenticated roles can view all submitted employee work logs.

The page should support: - Date filter. - Employee filter. - Type
filter. - Status filter. - Azure DevOps work item/ticket search. -
Pagination. - Sorting by date, employee, status, or effort. - A clear
indication of the employee who submitted each entry.

Basic users have read-only access to other employees' entries.

### 5.8 Dashboard

**Common dashboard** - Total entries for the selected period. - Total
estimated effort. - Total actual effort. - Work logs by status. - Work
logs by type. - Recent submissions.

**Admin and Super Admin dashboard** - Employee-wise work-log summary. -
Employee-wise estimated and actual effort. - Daily activity overview. -
Weekly and monthly summaries. - Filters by employee, date range, type,
and status.

**Basic dashboard** - The employee can see their own summary and recent
entries. - The employee can also navigate to the shared read-only team
work-log view. - Do not expose management-only configuration actions.

Dashboard metrics are descriptive reporting, not an automatic employee
performance score.

### 5.9 Reports and Excel Export

Provide the following report periods:

-   Daily: one selected business date.
-   Weekly: selected week, with configurable week start (default
    Monday).
-   Monthly: selected calendar month.

Report filters: - Date or date range. - Employee. - Type. - Status. -
Azure DevOps work item ID.

Report columns: - Work Date - Employee Name - Employee Email - Ticket /
Work Item ID - Work Item Title - Type - ETA - Estimated Effort - Actual
Effort - Status - Release Date - Comments

Summary metrics: - Number of entries. - Total estimated effort. - Total
actual effort. - Difference between actual and estimated effort. -
Totals grouped by employee, type, and status.

Excel export requirements: - Generate `.xlsx` files on the backend. -
Apply the same filters and authorization as the report view. - Include a
detail worksheet and a summary worksheet where applicable. - Include
report period and generation timestamp. - Use clear column headings,
date formats, and numeric hour formats. - Protect against spreadsheet
formula injection by treating user-controlled text as text. - Use a
predictable filename, such as `work-tracker-weekly-2026-W50.xlsx`.

### 5.10 Azure DevOps Integration

The application must integrate with Azure DevOps REST APIs.

**Initial integration scope** - Search work items by ID. - Retrieve work
item details. - Display work item ID, title, state, assigned-to,
project, and work item type where available and authorized. - Allow an
employee to associate a daily work log with an Azure DevOps work item. -
Store the ADO organization/project/work-item identifiers and a small
snapshot of useful display fields with the work log. - Provide a link to
open the work item in Azure DevOps. - Handle deleted, inaccessible, or
unavailable work items gracefully.

**Out of scope for the first release** - Creating or updating work items
in Azure DevOps. - Changing ADO state from this application. -
Automatically synchronizing comments or time tracking back to Azure
DevOps.

**Integration architecture** - All Azure DevOps API calls must be made
by the backend, not directly from the browser with a PAT. - Use an
approved Microsoft Entra ID authentication approach for Azure DevOps and
the required delegated/application permissions supported by the
organization's tenant and Azure DevOps configuration. - Confirm the
tenant's preferred authorization model before implementation. Do not
assume an arbitrary Entra access token is valid for Azure DevOps. - Do
not use a long-lived Personal Access Token (PAT) as the default
production credential. If a PAT is temporarily approved for a
development prototype, scope it narrowly, store it securely, and define
rotation/expiry. - Keep organization URL, project configuration, scopes,
and credential references in environment/secret configuration. - Use API
timeouts, retry with backoff for transient errors, and respect Azure
DevOps throttling. - Cache work item lookup results for a short
configurable period where appropriate. - Never expose ADO credentials or
tokens to the frontend.

## 6. User Interface and Navigation

The UI should be simple, responsive, and usable on desktop, tablet, and
mobile browsers.

### 6.1 Main Navigation

1.  Dashboard
2.  Add Daily Work
3.  Team Work Logs
4.  Reports
5.  Employees (Admin/Super Admin)
6.  Settings (Super Admin)
7.  Profile / Sign Out

### 6.2 Suggested Screens

**Login** - Microsoft sign-in button. - Application name and brief
description.

**Dashboard** - Summary cards. - Simple charts. - Recent work entries. -
Date period selector.

**Add Daily Work** - Compact form. - ADO work item search/selection. -
Estimated and actual effort inputs. - Today's submitted entries shown
below the form. - No edit/delete actions.

**Team Work Logs** - Search and filters. - Read-only table. - Employee
and work item details.

**Reports** - Daily, weekly, monthly tabs or period selector. - Filter
panel. - Summary and detail table. - Export to Excel action.

**Employee Management** - Employee directory. - Role and active state
management according to permission.

**Settings** - Work types. - Work statuses. - Azure DevOps integration
settings. - Business timezone and week-start settings.

### 6.3 UX Guidelines

-   Prefer clear labels over technical terminology.
-   Keep the daily-entry form short.
-   Use sensible defaults.
-   Show validation beside the relevant field.
-   Clearly distinguish estimated effort from actual effort.
-   Use readable status labels and consistent visual indicators.
-   Provide loading, empty, error, and success states.
-   Make tables searchable and paginated.
-   Avoid unnecessary modal dialogs and multi-step flows.

## 7. Technical Architecture

### 7.1 Independent Projects

The frontend and backend must be separate projects and independently
buildable/deployable. They may live in one repository or separate
repositories.

``` text
employee-work-tracker/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── work-logs/
│   │   │   ├── reports/
│   │   │   ├── employees/
│   │   │   └── settings/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── theme/
│   │   ├── types/
│   │   └── utils/
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   │   ├── auth/
│   │   │   ├── azure-devops/
│   │   │   ├── reports/
│   │   │   └── exports/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── docs/
│   └── employee-work-tracker-specification.md
└── README.md
```

The backend is an API-only service. It must not serve React pages,
render templates, or perform server-side rendering.

### 7.2 Recommended Technology Stack

Versions below reflect the official release information checked on 10
December 2026. Pin exact patch versions in lockfiles when creating the
projects and re-check compatibility before implementation.

  -----------------------------------------------------------------------
  Layer                               Recommended technology
  ----------------------------------- -----------------------------------
  Runtime                             Node.js 26 LTS

  Frontend                            React 19.3

  Language                            TypeScript

  Frontend build tool                 Vite 8.x

  UI library                          Material UI (MUI)

  Routing                             React Router

  Server state / API caching          TanStack Query

  Authentication frontend             MSAL React and MSAL Browser

  Backend                             Express 5.x

  Database                            MongoDB 9.0.x or supported managed
                                      MongoDB service

  ODM                                 Mongoose 9.x

  Authentication validation           Microsoft identity
                                      platform-compatible JWT validation

  Excel generation                    ExcelJS or an equivalent maintained
                                      `.xlsx` library

  API documentation                   OpenAPI 3.x / Swagger UI

  Testing                             Vitest, React Testing Library,
                                      Supertest, and Playwright

  Code quality                        ESLint and Prettier
  -----------------------------------------------------------------------

Use current supported stable releases, not alpha, beta, or
release-candidate packages. Confirm that the selected Node.js, MongoDB,
Mongoose, and dependency versions are mutually compatible. Use the
latest security patch within the selected supported major line.

### 7.3 Backend API-Only Requirements

-   JSON REST API.
-   Versioned routes under `/api/v1`.
-   No server-side rendering.
-   No frontend build artifacts served by Express.
-   Centralized error middleware.
-   Request schema validation.
-   Authentication and role middleware.
-   Consistent response envelope.
-   OpenAPI documentation.
-   Health and readiness endpoints.

Example response:

``` json
{
  "success": true,
  "data": {},
  "meta": {
    "requestId": "request-id"
  }
}
```

Example error:

``` json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request contains invalid fields.",
    "details": []
  },
  "meta": {
    "requestId": "request-id"
  }
}
```

## 8. MongoDB Data Model

Use MongoDB collections with Mongoose schemas, validation, indexes, and
timestamps.

### 8.1 User

``` ts
User {
  _id: ObjectId;
  entraTenantId: string;
  entraObjectId: string;
  displayName: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "BASIC";
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

Unique index: `{ entraTenantId: 1, entraObjectId: 1 }`.

### 8.2 WorkLog

``` ts
WorkLog {
  _id: ObjectId;
  employeeId: ObjectId;       // reference to User
  workDate: Date;             // business date, normalized
  workTypeId: ObjectId;
  statusId: ObjectId;

  ado: {
    organization: string;
    projectId?: string;
    projectName?: string;
    workItemId?: number;
    title?: string;
    workItemType?: string;
    state?: string;
    url?: string;
    snapshotFetchedAt?: Date;
  };

  description: string;
  eta?: Date;
  estimatedEffortHours: number;
  actualEffortHours: number;
  releaseDate?: Date;

  submittedAt: Date;
  createdAt: Date;
}
```

There should be no ordinary update or delete API for this collection. Do
not rely on Mongoose immutability alone; enforce append-only behaviour
through service design, database permissions, and tests.

Indexes to consider: - `{ workDate: -1, employeeId: 1 }` -
`{ employeeId: 1, workDate: -1 }` - `{ statusId: 1, workDate: -1 }` -
`{ workTypeId: 1, workDate: -1 }` - `{ "ado.workItemId": 1 }`

### 8.3 WorkType

``` ts
WorkType {
  _id: ObjectId;
  name: string;
  description?: string;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: ObjectId;
}
```

### 8.4 WorkStatus

``` ts
WorkStatus {
  _id: ObjectId;
  name: string;
  description?: string;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: ObjectId;
}
```

### 8.5 AuditEvent

``` ts
AuditEvent {
  _id: ObjectId;
  actorUserId: ObjectId;
  action: string;
  entityType: string;
  entityId?: ObjectId;
  occurredAt: Date;
  metadata?: Record<string, unknown>;
}
```

Audit events should cover role changes, account activation/deactivation,
dropdown configuration, integration configuration, and any future
correction/void action.

### 8.6 Data Model Notes

-   Use stable Entra identifiers, not email alone, to identify users.
-   Store effort as a decimal number of hours.
-   Store business dates consistently and define the business timezone
    centrally.
-   Retain ADO identifiers and a snapshot so reports remain
    understandable if the work item title or state later changes.
-   Use references for user, type, and status.
-   Deactivation of a type/status must not invalidate historical work
    logs.
-   Avoid hard deletion of users who have submitted work logs;
    deactivate accounts instead.

## 9. REST API Specification

All endpoints are under `/api/v1`. All protected endpoints require a
valid application access token.

### 9.1 Authentication / Current User

  Method   Endpoint   Purpose
  -------- ---------- --------------------------------------------------
  GET      `/me`      Return current user profile and application role

The frontend performs the Microsoft sign-in. The backend validates the
bearer token and resolves the application user.

### 9.2 Work Logs

  -----------------------------------------------------------------------
  Method                  Endpoint                Purpose
  ----------------------- ----------------------- -----------------------
  POST                    `/work-logs`            Submit a work log for
                                                  the current business
                                                  date

  GET                     `/work-logs`            Search/list work logs
                                                  with filters and
                                                  pagination

  GET                     `/work-logs/:id`        Retrieve a work-log
                                                  detail
  -----------------------------------------------------------------------

No `PUT`, `PATCH`, or `DELETE` endpoint should be exposed for normal
work-log editing/deletion.

Example create request:

``` json
{
  "workTypeId": "work-type-id",
  "statusId": "status-id",
  "description": "Implemented and tested the API integration.",
  "eta": "2026-12-11",
  "estimatedEffortHours": 3,
  "actualEffortHours": 2.5,
  "releaseDate": "2026-12-16",
  "ado": {
    "workItemId": 185019
  }
}
```

The backend derives `employeeId` from the authenticated identity and
derives `workDate` from the server's current business date. The client
must not be allowed to override either value.

Example list query:

``` text
GET /api/v1/work-logs?from=2026-12-01&to=2026-12-10&employeeId=...&statusId=...&page=1&limit=25
```

### 9.3 Employees

  -------------------------------------------------------------------------
  Method                  Endpoint                  Purpose
  ----------------------- ------------------------- -----------------------
  GET                     `/employees`              List/search employees

  GET                     `/employees/:id`          Get employee details

  PATCH                   `/employees/:id/status`   Activate/deactivate
                                                    employee (Admin/Super
                                                    Admin policy)

  PATCH                   `/employees/:id/role`     Change role (Super
                                                    Admin only)
  -------------------------------------------------------------------------

### 9.4 Work Types and Statuses

  -----------------------------------------------------------------------
  Method                  Endpoint                Purpose
  ----------------------- ----------------------- -----------------------
  GET                     `/work-types`           List active work types

  POST                    `/work-types`           Create work type (Super
                                                  Admin)

  PATCH                   `/work-types/:id`       Update/deactivate work
                                                  type (Super Admin)

  GET                     `/work-statuses`        List active statuses

  POST                    `/work-statuses`        Create status (Super
                                                  Admin)

  PATCH                   `/work-statuses/:id`    Update/deactivate
                                                  status (Super Admin)
  -----------------------------------------------------------------------

### 9.5 Reports and Exports

  -----------------------------------------------------------------------
  Method                  Endpoint                Purpose
  ----------------------- ----------------------- -----------------------
  GET                     `/reports/daily`        Daily summary/detail

  GET                     `/reports/weekly`       Weekly summary/detail

  GET                     `/reports/monthly`      Monthly summary/detail

  GET                     `/reports/export`       Generate Excel report
                                                  using supplied filters
  -----------------------------------------------------------------------

The report endpoints must use the same visibility rules as the work-log
listing endpoint.

### 9.6 Azure DevOps

  ------------------------------------------------------------------------------------------------
  Method                  Endpoint                                         Purpose
  ----------------------- ------------------------------------------------ -----------------------
  GET                     `/integrations/azure-devops/work-items/:id`      Retrieve a work item

  GET                     `/integrations/azure-devops/work-items/search`   Search work items

  GET                     `/integrations/azure-devops/projects`            List
                                                                           configured/authorized
                                                                           projects

  GET                     `/integrations/azure-devops/health`              Check integration
                                                                           connectivity (Admin
                                                                           access as configured)
  ------------------------------------------------------------------------------------------------

The backend calls Azure DevOps REST APIs and maps the response to a
stable application response model. Do not expose raw tokens or secrets.

### 9.7 System

  Method   Endpoint    Purpose
  -------- ----------- -------------------------------------------------
  GET      `/health`   Liveness check
  GET      `/ready`    Readiness check including required dependencies

## 10. Validation and Business Rules

1.  Work date must equal the current date in the configured business
    timezone.
2.  Employee identity must come from the validated access token and
    database mapping.
3.  The API must reject attempts to supply another employee's ID.
4.  Multiple entries for the same employee and date are allowed.
5.  Estimated and actual effort must be numeric and greater than or
    equal to zero.
6.  Set a configurable maximum per-entry effort to prevent accidental
    invalid values; the initial suggested limit is 24 hours.
7.  Type and status must refer to active configured values at submission
    time.
8.  ADO work item IDs must be positive integers when supplied.
9.  ADO lookup failures must not silently create a false work item
    association.
10. Work logs cannot be edited or deleted through ordinary application
    APIs.
11. Report date ranges and filters must be validated.
12. The backend must apply authorization to every list, detail, report,
    and export endpoint.
13. All date calculations must use one configured business timezone. The
    default must be confirmed during deployment.
14. Submitted work logs retain the type/status references and display
    snapshots needed for historical reporting.

## 11. Reporting Calculations

For a selected period:

-   **Total estimated effort** = sum of `estimatedEffortHours`.
-   **Total actual effort** = sum of `actualEffortHours`.
-   **Effort variance** = actual effort minus estimated effort.
-   **Entry count** = number of submitted work-log records.

The application should not interpret variance as an employee performance
rating. Work logs may represent different types of activities and
complexity.

## 12. Excel Migration

The existing workbook should be treated as a source for a one-time
historical import, if historical data is required.

Migration considerations: - Each worksheet represents an employee. - The
inspected workbook has 13 worksheets. - The common columns are Date,
Ticket Number, Type, ETA, Effort, Status, Release Date, and Comments. -
Some rows use blank Date cells to visually continue the previous date
grouping. The import process must confirm whether those rows inherit the
preceding date. - The workbook contains inconsistent formats and values,
including numeric and text ticket numbers, mixed date formats, blank
values, and inconsistent status/type spellings. - Some rows contain `NA`
or `Done` in columns that otherwise hold dates. These must be reviewed
and mapped explicitly; do not silently coerce them. - The existing
Effort column does not clearly distinguish estimated from actual effort.
Do not populate both new effort fields with the old value without an
explicit migration decision. - Employee worksheet names must be mapped
to verified Entra user identities. - Imported historical records should
be marked as imported and remain immutable. - Validate row counts, date
ranges, and effort totals after migration. - Retain a backup of the
original workbook.

Historical records may have to be stored with a legacy/imported flag and
optional original row values where the original data cannot be mapped
safely to the new schema.

## 13. Error Handling and Observability

-   Use consistent error codes and HTTP status codes.
-   Return field-level validation details where safe.
-   Do not return stack traces or secrets to clients.
-   Log request IDs, route, response status, duration, and sanitized
    error information.
-   Track authentication failures, ADO failures, export failures, and
    database connectivity.
-   Add monitoring for API availability and dependency health.
-   Provide useful user-facing messages for expired sessions,
    inaccessible ADO items, and temporary service errors.

## 14. Testing Requirements

### 14.1 Unit Tests

-   Effort and date validation.
-   Role permission checks.
-   Work-log creation rules.
-   Report aggregation calculations.
-   ADO response mapping.
-   Excel export formatting and formula-injection handling.

### 14.2 API Integration Tests

-   Valid and invalid Microsoft access tokens.
-   Basic user can view all work logs.
-   Basic user can submit their own current-day work log.
-   User cannot submit for another employee.
-   User cannot submit a previous date.
-   Multiple entries for the same day are accepted.
-   No edit/delete endpoint is available for work logs.
-   Inactive users are denied.
-   Super Admin-only configuration endpoints reject other roles.
-   Report and export filters are enforced.
-   ADO API failures are handled safely.

### 14.3 End-to-End Tests

-   Sign in using a test Entra tenant/account.
-   Submit multiple entries for today.
-   Search and view team work logs.
-   View daily, weekly, and monthly reports.
-   Export Excel and verify contents.
-   Manage dropdown values as Super Admin.
-   Search and attach an ADO work item.

## 15. Deployment and Environments

Frontend and backend are deployed independently.

Suggested environments: - Development - Test / UAT - Production

Suggested deployment arrangement: - Frontend: static hosting/CDN or an
approved web hosting platform. - Backend: container or managed Node.js
application hosting. - Database: managed MongoDB deployment or approved
MongoDB infrastructure. - Secrets: managed secret store. -
Authentication: Microsoft Entra app registrations configured for the
relevant environments.

Each environment must have separate configuration and credentials.
Production ADO access must not be used by development or test
environments unless explicitly approved.

Example frontend environment variables:

``` dotenv
VITE_API_BASE_URL=https://api.example.com/api/v1
VITE_ENTRA_CLIENT_ID=
VITE_ENTRA_TENANT_ID=
VITE_ENTRA_AUTHORITY=
VITE_ENTRA_API_SCOPE=
```

Example backend environment variables:

``` dotenv
NODE_ENV=production
PORT=5000
MONGODB_URI=
ENTRA_TENANT_ID=
ENTRA_API_AUDIENCE=
ENTRA_ISSUER=
FRONTEND_ORIGIN=
BUSINESS_TIMEZONE=
AZDO_ORGANIZATION_URL=
AZDO_PROJECTS=
AZDO_AUTH_MODE=
AZDO_SECRET_REFERENCE=
```

Do not commit real values to `.env.example` or source control.

## 16. Suggested Delivery Phases

### Phase 1 -- Foundation

-   Create independent frontend and backend projects.
-   Configure TypeScript, linting, formatting, test framework, and
    environments.
-   Set up MongoDB and API health checks.
-   Implement Microsoft Entra ID sign-in and backend token validation.

### Phase 2 -- Users and Permissions

-   User provisioning and profile.
-   Super Admin role management.
-   Backend authorization middleware.
-   Work type and status configuration.

### Phase 3 -- Daily Work Tracking

-   Daily work-entry form.
-   Multiple entries per day.
-   Estimated and actual effort.
-   Immutable submission rules.
-   Team work-log list and filters.

### Phase 4 -- Azure DevOps Integration

-   Secure backend integration.
-   Work item search and detail retrieval.
-   Work item association and deep link.

### Phase 5 -- Dashboard and Reports

-   Dashboard metrics.
-   Daily, weekly, monthly reports.
-   Excel export.

### Phase 6 -- Hardening and Release

-   Security review.
-   Automated tests.
-   Performance and usability checks.
-   UAT.
-   Deployment and operational documentation.
-   Optional historical Excel import after data mapping approval.

## 17. Acceptance Criteria

The first release is acceptable when:

1.  Employees can sign in using their company Microsoft Entra ID
    accounts.
2.  Application roles are resolved and enforced by the backend.
3.  Super Admin can manage users, roles, task types, and statuses.
4.  Basic users can view work logs submitted by all employees.
5.  An employee can submit multiple entries for the current business
    date.
6.  Employee name and identity are derived from the signed-in account.
7.  The system rejects backdated submissions.
8.  Submitted entries cannot be edited or deleted through the
    application.
9.  Estimated and actual effort are stored separately.
10. Azure DevOps work items can be searched and associated with entries.
11. Daily, weekly, and monthly reports are available.
12. Authorized users can export report data to a valid Excel workbook.
13. Frontend and backend can be built and deployed independently.
14. Backend exposes REST APIs only and does not perform server-side
    rendering.
15. The application works on supported desktop and mobile browsers.
16. Automated tests cover critical permissions and immutable-entry
    rules.

## 18. Decisions to Confirm Before Development

The following items are implementation decisions that were not fully
specified and should be confirmed during project kickoff:

1.  **Admin scope:** Should Admin see/manage all employees, or only
    employees within assigned teams/departments?
2.  **Basic report/export access:** The current baseline allows Basic
    users to view all work logs and reports. Confirm whether they may
    also export all employees' data.
3.  **Correction process:** Since submitted entries are immutable,
    should Super Admin have an audited correction/void facility, or
    should incorrect entries remain as submitted?
4.  **Business timezone:** Confirm the timezone used to determine the
    current work date. The application should use one centrally
    configured timezone.
5.  **Daily submission cutoff:** Can employees submit entries at any
    time on the current date, or should there be a daily cutoff time?
6.  **Non-ADO activities:** Meetings, discussions, training, and other
    non-ticket activities need to be supported without an Azure DevOps
    work item.
7.  **ADO access model:** Confirm the Azure DevOps organization,
    projects, tenant configuration, and approved Entra authorization
    model.
8.  **Historical migration:** Decide whether the existing workbook
    should be imported, and how the old single Effort value should map
    to the new estimated/actual fields.
9.  **Work-entry description:** Confirm whether Comments is sufficient
    or whether a separate required Description field is preferred.

These decisions can be finalized without changing the independent
frontend/backend architecture.

## 19. Official References

Version and integration decisions should be checked against official
documentation at implementation time:

-   Node.js releases: https://nodejs.org/en/about/previous-releases
-   React versions: https://react.dev/versions
-   Vite releases: https://vite.dev/releases
-   Express documentation: https://expressjs.com/
-   MongoDB release notes:
    https://www.mongodb.com/docs/manual/release-notes/
-   Mongoose version support:
    https://mongoosejs.com/docs/version-support.html
-   Microsoft identity platform:
    https://learn.microsoft.com/en-us/entra/identity-platform/
-   MSAL for JavaScript:
    https://learn.microsoft.com/en-us/entra/identity-platform/msal-overview
-   Azure DevOps REST API:
    https://learn.microsoft.com/en-us/rest/api/azure/devops/
-   Material UI: https://mui.com/
-   OpenAPI specification: https://spec.openapis.org/oas/latest.html

------------------------------------------------------------------------

**End of document**
