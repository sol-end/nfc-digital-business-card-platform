# NFCConnect

**Make every connection count.**

NFCConnect is a full-stack digital business card and lead management platform. It helps professionals share contact information, capture visitor leads, and manage business connections.

## Live application

https://nfc-digital-business-card-platform-teal.vercel.app

## Features

- Create, edit, and deactivate digital business cards.
- Share public card profiles using unique URLs.
- Generate QR codes.
- Download contact details as vCards.
- Capture visitor leads through public forms.
- Manage leads and update their statuses.
- Track profile views and contact interactions.
- Analyze NFC, QR, and direct traffic sources.
- Use a responsive dashboard on desktop and mobile.
- Manage company workspaces, team roles, invitations, employee cards, and company leads (Business plan).
- Start with 10 included employee seats and purchase additional recurring seat allocations through Stripe.
- Collect 1–5 star customer feedback and manage the review queue from the protected platform-owner dashboard.
- Switch between dark and light themes; free cards show NFCConnect branding while paid cards are watermark-free.
- Optional AdSense slot preparation is included and disabled by default.

## Technology

- Frontend: Next.js, React, TypeScript
- Backend: NestJS
- Database: PostgreSQL
- ORM: Prisma
- Frontend hosting: Vercel
- Backend hosting: Render
- Database hosting: Neon

## Repository structure

- `apps/api` — NestJS backend
- `apps/web` — Next.js frontend
- `docs` — User and technical documentation
- `packages` — Shared project packages

## Documentation

- [User Guide](docs/USER_GUIDE.md)
- [Technical Documentation](docs/TECHNICAL_DOCUMENTATION.md)
- [Upgrade Notes](docs/UPGRADE_NOTES.md)
- [Platform Owner Setup](docs/PLATFORM_OWNER_SETUP.md)
- [Feature Tracker](docs/FEATURE_TRACKER.md)
- [Deployment Upgrade Guide](docs/DEPLOYMENT_UPGRADE.md)

## Installation

Use Node.js 22.22.3 or newer (see `.nvmrc`). Install project dependencies from the repository root:

    npm install

Copy `apps/api/.env.example` to `apps/api/.env` and `apps/web/.env.example` to `apps/web/.env.local`, then set the required variables. The root `.env.example` is a consolidated reference. Stripe seat price IDs are required only when enabling additional company seats. AdSense is disabled by default. Never commit credentials or secrets.

## Production builds

    npm run build:api
    npm run build:web

## Security

The application includes authenticated dashboard access, password hashing, JWT authentication, request validation, and rate limiting.

## Project status

The platform includes digital business cards, public sharing, QR codes, vCard downloads, visitor lead capture, lead management, dashboard analytics, and production deployment.

## License

No open-source license has been specified. All rights remain with the repository owner unless a license is added.
