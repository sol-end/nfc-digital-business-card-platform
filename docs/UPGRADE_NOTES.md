# NFCConnect upgrade notes

## New capabilities in this source update

### Company workspaces

- Business subscribers can create one company workspace.
- Each workspace starts with 10 included team seats; the owner is not counted against the employee seat pool.
- Company roles: Owner, Admin, Manager, Employee.
- Invitations use random one-time tokens. Only a SHA-256 token hash is stored, tokens expire after seven days, and the invited account email must match. If `RESEND_API_KEY` and `EMAIL_FROM` are configured, invitations are emailed through Resend; otherwise the one-time token is shown for secure manual sharing.
- Pending invitations reserve seats. Seat checks run in serializable transactions to reduce over-allocation under concurrent invitations.
- Company cards belong to the company workspace and can be assigned to a member. A member can have one active company card per workspace.
- Removing a member unassigns their card; it does not delete the company card, leads, or analytics.
- Company branding stores an editable company name, HTTPS logo URL, accent/background colors, card template, font choice, and an API-enforced allowlist of employee-editable profile fields.
- Company owners/admins can view company analytics and manage all company leads. Managers can access cards/leads assigned to their department; employees are scoped to their own assigned card.

### Additional employee seats

The Business plan includes 10 seats. Additional seats use separate recurring Stripe prices:

- `STRIPE_PRICE_BUSINESS_SEAT_MONTH`
- `STRIPE_PRICE_BUSINESS_SEAT_YEAR`

Set both to Stripe Price IDs for recurring per-seat prices. The company owner can purchase a quantity through the company workspace. Existing seat subscriptions are increased with Stripe proration; a first purchase opens Stripe Checkout. Stripe subscription webhooks update the company's additional-seat allocation. The UI does not invent or hardcode a price; Stripe displays the configured amount.

### Platform owner and customer feedback

- Users can submit a 1–5 star rating, category, and comment from `/dashboard/feedback`.
- The `/platform` dashboard is protected by an API-side platform-admin role guard.
- Promote the initial owner using the SQL in `PLATFORM_OWNER_SETUP.md`.

### Themes, watermark, and ad preparation

- A saved dark/light theme switch is available throughout the app.
- Free public cards display a Powered by NFCConnect watermark; active paid Pro/Business cards do not.
- AdSense placement is prepared through a reusable ad component, but ads are disabled by default. Do not enable it until the site/account is approved and valid client/slot IDs are configured.

## Required environment additions

```env
STRIPE_PRICE_BUSINESS_SEAT_MONTH=
STRIPE_PRICE_BUSINESS_SEAT_YEAR=
ADS_ENABLED=false
NEXT_PUBLIC_ADS_ENABLED=false
NEXT_PUBLIC_ADSENSE_CLIENT_ID=
NEXT_PUBLIC_ADSENSE_PUBLIC_CARD_SLOT=
RESEND_API_KEY=
EMAIL_FROM=
```

## Database deployment

From the repository root:

```bash
cd apps/api
npx prisma migrate deploy
npx prisma generate
cd ../..
npm run build:api
npm run build:web
npm test
```

The new migration is additive. It does not delete existing users, cards, leads, analytics, or subscriptions. Take a database backup before applying any production migration.

## Current implementation boundaries

- Invitation email is sent through Resend when `RESEND_API_KEY` and `EMAIL_FROM` are configured. Without those settings, the API returns a one-time token once for manual sharing.
- Company branding supports an HTTPS logo URL, colors, templates, and typography. A managed logo upload workflow and richer employee field-level locks remain follow-up work.
- Managers are scoped to cards/leads assigned to their department; employees are scoped to their own assigned card. Owners/admins can set member departments and change roles.
- Seat reductions/cancellation are managed in the Stripe billing portal; the in-app flow currently adds seats.
- The platform dashboard shows estimated gross MRR from active Stripe subscription price items. Invoice cash collection, discounts, refunds, failed payments, and net revenue reconciliation remain follow-up work.
- AdSense remains off by default and is not loaded unless the feature flag and valid IDs are supplied.
