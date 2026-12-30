# NFCConnect upgrade feature tracker

This tracker distinguishes source implementation from verification and from follow-on work. The new source has not been runtime-verified in this packaging environment because dependency installation timed out.

| Area | Source status | Remaining verification / follow-up |
|---|---|---|
| Existing personal cards, leads, QR, vCard, analytics, billing | Preserved | Regression test on installed dependencies and staging DB |
| Premium hybrid design | Partial | Existing landing/dashboard layouts are retained; company, feedback, and platform-owner screens use the upgraded design. A full page-by-page restyle remains. |
| Dark and light theme preference | In source | Browser persistence and contrast review |
| Company workspace | In source | Apply migration and run tenant-isolation tests |
| Business plan access gate | In source | Test active, trialing, canceled-before-end, and expired subscriptions |
| 10 included seats | In source | Concurrent invitation/acceptance tests |
| Additional seat purchases | In source | Configure Stripe monthly/yearly seat Price IDs; test checkout, proration, webhook, cancellation |
| Owner/Admin/Manager/Employee roles | In source | Verify role matrix and department scoping with test accounts |
| Company-owned employee cards | In source | Verify employee removal/account deletion retains card, lead, and analytics history |
| Company leads and analytics | In source | Verify role-scoped results and status changes |
| Company branding | In source | Verify logo URL, colors, templates, and typography on real cards |
| Platform owner dashboard | In source | Promote initial owner and verify forbidden access for normal users |
| Platform user management | In source: role promotion/demotion and account suspension/reactivation with safeguards | Apply `20261229010000_add_user_suspension`; test sign-in and existing-session blocking, self-demotion protection, and last-admin protection |
| Customer ratings/comments workflow | In source | Submit ratings and review status transitions |
| Free watermark / paid no-watermark | In source | Verify all plan/status edge cases |
| AdSense component | Prepared, disabled | Enable only after AdSense approval and valid client/slot IDs |
| Invitation email | Optional Resend integration | Configure sender/domain and verify deliverability; manual token fallback remains |
| Gross MRR estimate | In source (estimate only) | Reconcile invoices, discounts, refunds, failed payments, and net cash revenue from Stripe |
| Company logo upload | Not implemented | Add secure upload flow or approved asset provider integration |
| Seat reduction in app | Not implemented | Current Stripe portal supports subscription management |

## Required validation before production

1. `cd apps/api && npx prisma migrate deploy` against a staging database backup.
2. `npx prisma generate` and API/web production builds.
3. Full API unit suite plus tenant-isolation and authorization tests.
4. Stripe test-mode checkout and webhook tests for base Business subscription and seat add-ons.
5. Manual role matrix testing with owner, admin, manager (with and without department), and employee accounts.
6. Public card tests for Free, Pro, Business, canceled-but-current, and expired subscriptions.
7. Browser review of dark/light theme and mobile layouts.
8. Confirm `.env` secrets are configured in deployment settings and are not included in the source archive.
