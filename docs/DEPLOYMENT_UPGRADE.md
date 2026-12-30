# NFCConnect upgrade deployment guide

## Before deployment

- Take a Neon PostgreSQL backup or create a restore point.
- Use Node.js 22.22.3 or newer (`nvm use` reads `.nvmrc`).
- Configure the API and web environment variables from `apps/api/.env.example` and `apps/web/.env.example`.
- Add the recurring Stripe seat add-on prices before offering additional seats:
  - `STRIPE_PRICE_BUSINESS_SEAT_MONTH`
  - `STRIPE_PRICE_BUSINESS_SEAT_YEAR`
- For automatic invitations, configure a verified Resend sender using `RESEND_API_KEY` and `EMAIL_FROM`. Manual token delivery remains available if email is not configured.
- Keep AdSense disabled until the site/account is approved and valid client/slot IDs and consent requirements are handled.

## Render API

Set these server-side variables in the Render service:

- `DATABASE_URL` — Neon connection string with SSL.
- `JWT_SECRET` — unique random value, at least 32 characters.
- `FRONTEND_URL` — the production Vercel app origin.
- Stripe secret, webhook secret, Pro/Business price IDs, and optional Business seat price IDs.
- Cloudinary credentials if card images are enabled.
- Resend key and sender if email invitations are enabled.
- `ADS_ENABLED=false` unless the web ad flag and approved AdSense IDs are intentionally enabled.

Do not put Stripe secret keys, database credentials, or Cloudinary API secrets in Vercel `NEXT_PUBLIC_*` variables.

## Vercel web app

Set:

- `API_INTERNAL_URL` — the deployed Render API origin, without a trailing path.
- `NEXT_PUBLIC_ADS_ENABLED=false` by default.
- `NEXT_PUBLIC_ADSENSE_CLIENT_ID` and `NEXT_PUBLIC_ADSENSE_PUBLIC_CARD_SLOT` only after approval.

## Database migration and deployment order

Run once against the production database before sending traffic to the upgraded API:

```bash
npm run migrate:deploy
npm run build:api
npm run build:web
npm test
```

The migrations are additive. The latest user-management migration adds `User.isSuspended` with a default of `false`; existing accounts remain active. Platform user controls can change a user role and suspend/reactivate a regular account. Suspended users are blocked at sign-in and on every authenticated API request. Platform administrator accounts cannot be suspended, an administrator cannot remove their own administrator access, and at least one platform administrator must remain. Existing personal cards, leads, analytics, and subscriptions are not dropped.

After deployment, promote the initial platform owner using `PLATFORM_OWNER_SETUP.md`. Then test a Business owner, Admin, Department Manager, and Employee account. Verify the seat add-on with Stripe test mode and confirm webhook events update the company allocation.
