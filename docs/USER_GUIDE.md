# NFCConnect User Guide

## 1. Introduction

NFCConnect allows professionals to create digital business cards, share contact information, capture visitor leads, and manage business connections.

Live application:
https://nfc-digital-business-card-platform-teal.vercel.app

## 2. Account access

1. Open the NFCConnect website.
2. Register an account or log in using your existing credentials.
3. After successful authentication, access the dashboard.

Keep your account credentials private.

## 3. Managing digital business cards

From the dashboard, you can:

- Create a business card.
- Edit existing card information.
- Deactivate a card.
- View your public card profile.

Card information can include:

- Full name
- Job title
- Company
- Biography
- Email address
- Phone number
- Website

The card slug must use lowercase letters, numbers, and hyphens.

Example:
`sol-end`

## 4. Sharing your card

Each public card has a URL using this structure:

`https://nfc-digital-business-card-platform-teal.vercel.app/c/your-slug`

You can share the URL directly or use the generated QR code.

For NFC sharing, write your public card URL to a compatible NFC tag using an NFC-enabled device.

## 5. Downloading contact information

Visitors can use the vCard download feature to save available contact information to their devices or contact applications.

## 6. Capturing leads

Visitors can submit the lead form on a public business card.

The form collects the visitor's available contact details and message.

Captured leads are available to the card owner through the lead management dashboard.

## 7. Managing leads

The lead management feature supports these statuses:

| Status | Meaning |
|---|---|
| NEW | Newly received lead |
| CONTACTED | Contact has been initiated |
| QUALIFIED | Potential opportunity identified |
| CONVERTED | Lead became a customer or successful connection |
| LOST | Opportunity was not successful |

Update a lead's status as you follow up.

## 8. Analytics

The dashboard provides information about card activity, including:

- Profile views
- Captured leads
- Traffic sources

Supported traffic sources:

- NFC
- QR
- DIRECT

Tracked interaction types include profile views, email clicks, phone clicks, website clicks, social clicks, and lead creation.

Card owners' own profile views are excluded from profile-view analytics.

## 9. Troubleshooting

### Public card does not open

Check that the URL contains `/c/` followed by the correct card slug.

### QR code does not open the expected card

Scan the QR code again and verify that the encoded URL is correct.

### A lead is not visible

Refresh the lead management page and verify that the visitor successfully submitted the form.

### Login does not work

Verify your email address and password. Contact the application administrator if the issue continues.

## 10. Security recommendations

- Use a strong, unique password.
- Do not share your login credentials.
- Review captured leads responsibly.
- Avoid publishing confidential information on public card profiles.

## 11. Company workspaces (Business plan)

A current Business subscription is required to create a company workspace. Each workspace includes 10 employee seats; the owner is not counted as an employee seat.

- Invite team members by email and choose Employee, Manager, or Admin. Invitation emails are sent when Resend is configured; otherwise the owner/admin receives a one-time token to share privately.
- Only the company owner can assign Admin access or purchase additional seats.
- Owners and Admins can manage all company cards, members, leads, and branding.
- Managers can access cards and leads assigned within their department.
- Employees can manage their own assigned company card and related leads.
- Removing a member releases the seat and unassigns their company card. The company card, leads, and analytics remain in the company workspace.
- Company cards can be assigned or reassigned by an Owner/Admin. A team member can have one active company card at a time.

### Additional seats

The owner can purchase extra seat allocations from the Company workspace. The amount is displayed by Stripe Checkout using the configured monthly or yearly seat price. Existing seat subscriptions are increased with Stripe proration. Use the Stripe billing portal to manage or cancel recurring seat subscriptions.

### Company branding

Owners/Admins can set the company display name, HTTPS logo URL, accent color, card background, template, and typography. These settings are applied to company-owned public cards. Owners/Admins can also choose which profile fields employees may edit; the API enforces this allowlist.

## 12. Theme and feedback

Use the theme control to switch between dark and light appearance. Your selection is saved in the browser.

Use Feedback in the dashboard to submit a 1–5 star rating, select a feedback category, and leave a comment.

## 13. Platform owner dashboard

The `/platform` dashboard is available only to accounts provisioned with the platform-admin role. It includes product usage, company and subscription counts, estimated gross MRR from active Stripe subscription prices, system configuration checks, and customer feedback moderation. It does not treat gross MRR as net collected revenue.
