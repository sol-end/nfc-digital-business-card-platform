# NFCConnect

**Make every connection count.**

NFCConnect is a digital business card and lead management platform. It enables professionals to share their contact information and capture, organize, and manage leads from their digital business cards.

## Live application

https://nfc-digital-business-card-platform-teal.vercel.app

## Features

- Create, edit, and deactivate digital business cards.
- Share public card profiles through unique URLs.
- Generate QR codes for sharing.
- Download contact details as vCards.
- Capture visitor information through public lead forms.
- View and manage captured leads.
- Update lead statuses: NEW, CONTACTED, QUALIFIED, CONVERTED, and LOST.
- Track profile views and contact interactions.
- Analyze traffic sources: NFC, QR, and DIRECT.
- Responsive dashboard and public card pages.

## Technology

- Frontend: Next.js, React, TypeScript
- Backend: NestJS
- Database: PostgreSQL
- ORM: Prisma
- Frontend hosting: Vercel
- Backend hosting: Render
- Database hosting: Neon

## Repository structure

```text
apps/
  api/       NestJS backend
  web/       Next.js frontend
docs/
  USER_GUIDE.md
  TECHNICAL_DOCUMENTATION.md
packages/
README.md
