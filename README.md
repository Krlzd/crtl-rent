# CTRL + RENT

A frontend-only campus equipment rental prototype for student registration, peer-owned listings, booking and payment demonstrations, and campus-booth operations.

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## Demo walkthrough

- **Student registration:** `/register`. The approved domains are configured in `src/data/demoState.js` as `student.example.edu.ph` and `example.edu.ph`. Verification uses the displayed demo code `123456`.
- **Marketplace:** Browse an item, choose non-overlapping dates, complete the laptop privacy checklist when applicable, select a simulated payment method, and submit the rental agreement.
- **Student, lender, and staff dashboard:** `/dashboard`. Use the demo-account selector to switch between the sample renter, lenders, and staff member Alex Rivera (`staff-demo`). Staff can list personal equipment, review reservations, and see staff earnings and payout status.
- **Admin console:** `/admin/login`. Demo credentials are `admin` / `CTRLrent2026!`. Review the business overview, booth operations, reservations, inventory, payments, deposits, transactions, reports, incidents, and demo controls.
- **Create a staff account:** Sign in as the demo administrator and open **Staff Accounts** in the admin sidebar. Add a name and email; the account is saved to this browser and appears in the dashboard account selector. This is a demo role only—no password or real authentication is created.
- **Ownership and earnings:** Peer-owned rentals use a configurable 30% platform commission by default; the peer owner receives the remaining 70%. Staff-owned rentals pay 100% of the rental fee to the staff owner with 0% commission. CTRL + RENT-owned rentals contribute the full rental fee to company revenue and have no owner payout. The refundable security deposit is excluded from all rental earnings and revenue.
- **Financial examples:** The initial demo data includes completed ₱500 peer-, staff-, and CTRL + RENT-owned rentals. The dashboard separates total rental volume, platform commission, staff earnings, company-owned revenue, peer/staff payouts, operating expenses, and net company profit. These are simulated records.
- **Booth operations:** Admin sign-in is required. Review payments, propose backup equipment for renter approval, simulate pickup and return scans, document inspections, and create incident reports.
- **QR codes:** Generated in-browser from fictional equipment IDs. The booth scanner uses manual ID entry as a fallback; no camera or remote scanning service is required.
- **Reset:** Use **Reset demo data** on the booth operations page to restore the initial sample inventory, accounts, reservation, and transaction.

## Important demo limitations

All data is stored in this browser's `localStorage`; it does not synchronize between browsers or devices. The admin login and role checks are frontend-only, and the demonstration credentials and authorization logic can be inspected in the source. They are not production security. Email-domain checks, verification codes, accounts, payments, refunds, owner payouts, QR scans, custody history, condition checks, expenses, and university referrals are simulations. The application does not verify active enrollment or email ownership, process or hold money, enforce laptop OS restrictions, or create tamper-proof records. Do not enter real passwords or sensitive information.

The sample email domains and verification code are for demonstration only. Real student verification, authentication, payment processing, custody documentation, and dispute procedures require appropriate production services and university policies.

## GitHub Pages

The project uses `HashRouter` and a relative Vite base path for repository-subpath hosting. The GitHub Actions workflow deploys on pushes to `main` or can be run manually with `workflow_dispatch`. In **Settings → Pages**, select **GitHub Actions** as the deployment source.
