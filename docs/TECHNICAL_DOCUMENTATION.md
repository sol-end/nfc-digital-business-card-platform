# NFCConnect Technical Documentation

## 1. System Overview

NFCConnect is a full-stack digital business card and lead management application.

The system consists of:

- Next.js frontend
- NestJS backend API
- PostgreSQL database
- Prisma ORM
- Vercel frontend hosting
- Render backend hosting
- Neon PostgreSQL hosting

## 2. Architecture

```text
User / Browser
      |
      v
Next.js Frontend (Vercel)
      |
      v
Web API Routes / Proxy
      |
      v
NestJS Backend (Render)
      |
      v
Prisma ORM
      |
      v
PostgreSQL (Neon)
