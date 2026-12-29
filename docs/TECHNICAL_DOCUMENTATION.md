# NFCConnect Technical Documentation

## 1. System Overview

NFCConnect is a full-stack digital business card and lead management application.

Technology stack:

- Next.js and React frontend
- NestJS backend API
- PostgreSQL database
- Prisma ORM
- Vercel frontend hosting
- Render backend hosting
- Neon PostgreSQL hosting

## 2. System Architecture

The application follows this request flow:

    User Browser
        |
        v
    Next.js Frontend (Vercel)
        |
        v
    Next.js API Routes / Proxy
        |
        v
    NestJS Backend (Render)
        |
        v
    Prisma ORM
        |
        v
    PostgreSQL Database (Neon)

The frontend communicates with the backend through API routes. The backend uses Prisma to access PostgreSQL.

## 3. Repository Structure

- `apps/api` — NestJS backend application
- `apps/api/prisma` — Prisma schema and migrations
- `apps/api/src` — Backend modules and services
- `apps/web` — Next.js frontend application
- `apps/web/app` — Frontend routes and API routes
- `packages` — Shared project packages
- `docs` — Project documentation

## 4. Database Model

The application uses PostgreSQL with Prisma.

### User

Stores account information:

- id
- email
- passwordHash
- name
- createdAt
- updatedAt

### BusinessCard

Stores digital business card information:

- id
- ownerId
- slug
- fullName
- jobTitle
- company
- bio
- email
- phone
- website
- isActive
- createdAt
- updatedAt

Each card belongs to an owner.

### Lead

Stores visitor submissions:

- id
- cardId
- name
- email
- phone
- message
- status
- source
- createdAt
- updatedAt

### AnalyticsEvent

Stores card activity:

- id
- cardId
- eventType
- source
- metadata
- createdAt

### Enumerations

LeadStatus:

- NEW
- CONTACTED
- QUALIFIED
- CONVERTED
- LOST

LeadSource:

- NFC
- QR
- DIRECT

AnalyticsEventType:

- PROFILE_VIEW
- EMAIL_CLICK
- PHONE_CLICK
- WEBSITE_CLICK
- SOCIAL_CLICK
- LEAD_CREATED

## 5. Backend Modules

The NestJS backend includes:

- Authentication module
- Cards module
- Leads module
- Database module

Authentication protects dashboard operations. Card services manage business cards, public profiles, and analytics. Lead services manage visitor submissions, owner-scoped lead retrieval, and status updates.

## 6. API Functionality

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /auth/register | Register an account |
| POST | /auth/login | Authenticate an account |
| GET | /cards/public/:slug | Retrieve a public card |
| GET | /cards/:id | Retrieve an authenticated card |
| GET | /leads | Retrieve the owner's leads |
| POST | /leads/public/:slug | Submit a public lead |
| PATCH | /leads/:id/status | Update a lead status |

Additional card management endpoints support dashboard operations.

## 7. Frontend Routes

| Route | Purpose |
|---|---|
| / | Landing page and authentication |
| /dashboard | Card management and analytics |
| /c/[slug] | Public digital business card |
| /leads | Lead management interface |

The frontend also uses API routes to communicate with the backend.

## 8. Authentication and Security

Implemented security measures include:

- Password hashing using bcryptjs.
- JWT-based authentication.
- JWT expiration after 15 minutes.
- HTTP-only session cookie named nfc_session.
- Secure cookies in production.
- Helmet security headers.
- Request validation using NestJS ValidationPipe.
- Rate limiting.
- Authenticated and owner-scoped operations.
- Public lead form validation and honeypot protection.
- Duplicate lead submission suppression.

JWT configuration uses issuer nfc-business-card-api and audience nfc-business-card-web.

The JWT secret must contain at least 32 characters.

## 9. Environment Configuration

Important environment variables:

| Variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL connection |
| JWT_SECRET | JWT signing secret |
| API_INTERNAL_URL | Backend API URL |
| NODE_ENV | Runtime environment |

Configure actual values in the deployment environment or local environment files. Never commit credentials or secret values.

## 10. Build and Testing

Run production builds from the repository root:

    npm run build:api
    npm run build:web

Run API tests using the scripts configured in the API package:

    cd apps/api
    npm test

Run relevant tests before deploying changes.

## 11. Deployment

### Frontend

Hosting provider: Vercel

Production URL:
https://nfc-digital-business-card-platform-teal.vercel.app

### Backend

Hosting provider: Render

Production API:
https://nfc-business-card-api1.onrender.com

### Database

Hosting provider: Neon

The deployment must use the correct PostgreSQL connection and authentication configuration.

## 12. Production Checklist

Before deployment:

1. Verify environment variables.
2. Verify database connectivity.
3. Run API and frontend production builds.
4. Run automated tests.
5. Verify authentication.
6. Verify dashboard access.
7. Verify public card profiles.
8. Verify QR code and vCard functionality.
9. Submit a test lead.
10. Verify lead management and analytics.
11. Confirm that secrets are not committed to Git.

## 13. Product Scope

The documented platform includes digital business cards, public sharing, QR codes, vCard downloads, lead capture, lead management, and analytics.

NFC tag hardware is not provided by the application. NFC sharing uses compatible devices and tags configured with a public card URL.

## Company workspaces and platform administration (upgrade)

The company layer is tenant-scoped by `Company.id`. `CompanyMembership` joins users to a workspace and assigns `OWNER`, `ADMIN`, `MANAGER`, or `EMPLOYEE`. `CompanyInvitation` stores a SHA-256 hash of a random one-time token; raw tokens are sent through Resend when configured or returned once for manual delivery. Invitations expire after seven days and reserve seat capacity.

Company workspaces require a current Business subscription belonging to the company owner. Ten non-owner seats are included. Additional seats use the separate recurring Stripe prices `STRIPE_PRICE_BUSINESS_SEAT_MONTH` and `STRIPE_PRICE_BUSINESS_SEAT_YEAR`; the Stripe subscription metadata identifies the company seat add-on. The webhook synchronizes purchased quantity into `Company.additionalSeats` and uses event timestamps to reject stale updates.

Company-owned cards set `companyId` and are anchored to the company owner for data retention. `assignedToUserId` identifies the employee using the card. Removing a membership clears the assignee but does not delete the card, leads, or analytics. Personal card CRUD and personal lead queries explicitly exclude company-owned cards.

Role enforcement is performed in `CompaniesService`, not only in React. Owners and admins manage the full workspace. Only owners can assign Admin. Managers see and manage cards/leads assigned within their department; employees see and manage their own assigned card. Company branding is a validated JSON object with a restricted set of fields (accent/background colors, HTTPS logo URL, template, font family, and an employee-editable-field allowlist enforced by the API).

`ProductFeedback` stores 1–5 star feedback, category, comment, and review status. `/platform/*` is protected by `PlatformAdminGuard`, which reads `User.platformRole` from PostgreSQL. A platform owner is provisioned manually; see `PLATFORM_OWNER_SETUP.md`.
