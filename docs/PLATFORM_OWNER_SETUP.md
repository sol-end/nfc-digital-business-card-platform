# NFCConnect platform-owner access

The platform-owner dashboard is protected by the API, not by a hidden frontend link. Normal users receive `platformRole = USER` and cannot promote themselves.

## Promote the initial platform owner

1. Register the intended owner account through the normal NFCConnect registration flow.
2. Connect to the production PostgreSQL database using an administrator account.
3. Run this one-time statement, replacing the email with the exact account email:

```sql
UPDATE "User"
SET "platformRole" = 'PLATFORM_ADMIN'
WHERE lower("email") = lower('owner@example.com');
```

4. Confirm exactly one row was updated. Sign out and sign in again, then open `/platform` or use the Platform owner link on the dashboard.
5. Keep database administrator credentials private. Do not expose an endpoint that lets users set their own `platformRole`.

To revoke access, set the role back to `USER` with the same email predicate.

## What the dashboard currently reports

- Registered users, company workspaces, total/active cards, and captured leads.
- Subscription counts grouped by plan and status.
- Feedback volume, new feedback, average star rating, and the latest 250 comments.
- Feedback workflow states: New, Reviewed, Planned, and Resolved.

The dashboard estimates gross MRR from active recurring Stripe price items, normalized to a monthly run rate and grouped by currency. It excludes tax, discounts, refunds, one-time invoices, and actual cash settlement. A future Stripe invoice/payment reporting layer should reconcile paid invoices, refunds, failed payments, and net revenue.
