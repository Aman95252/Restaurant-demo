# Ember & Leaf

The original GitHub Pages site is in the repository root. Vercel builds this Next.js application from fullstack/. The restaurant, events and chef biographies are illustrative.

## Development

Use Node 24 and run `npm ci` inside fullstack/. Copy .env.example to .env.local and supply the public Supabase URL and publishable key. Run `npm run dev`. Use `node --test tests/business.test.mjs` and `npm run build` before deploying. For the isolated SQL checks install `npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3` and run `node tests/database.mjs`. Never run tests/database.sql against a hosted instance.

Set the Vercel project root to fullstack/ when connecting GitHub. Configure Supabase Auth to allow the production site URL https://ember-leaf-rust.vercel.app/ for email confirmation redirects. Verify registration and login with a consenting tester. Confirm the user's UUID in Supabase Auth before granting staff access.

## Trust boundaries

- Browser code can see NEXT_PUBLIC variables. Only the publishable key belongs there. Row level security limits each customer to their own records. A missing policy should never be worked around by sending a server key to the browser.
- The server validates the Supabase access token and checks staff UUIDs against ADMIN_USER_IDS (comma-separated). Set SUPABASE_SERVICE_ROLE_KEY as a sensitive server variable. It bypasses row policies. Keep it out of source control, client code, and support messages.
- The published migrations enable row policies for all nine tables. Anonymous users can read available dishes, category names and active tables. Booking functions fix their search path and enforce identity, table capacity, timing and overlap rules. The availability and history views poll. The database exclusion constraint is the final double-booking check.
- Price calculations use integer paise. The server reloads prices from the database. EMBER10 is a sample 10% offer. Saved dishes and bag are browser-local. Points are calculated from completed paid orders, with no redemption ledger.
- Set RAZORPAY_KEY_ID (test prefix only), RAZORPAY_KEY_SECRET and a separate RAZORPAY_WEBHOOK_SECRET. Enable automatic capture and register https://ember-leaf-rust.vercel.app/api/webhook for payment.captured in the test dashboard. Checkout and webhook signatures use different inputs and secrets. Replayed captures do not deduct stock twice. A paid stock conflict remains pending for manual reconciliation. Orders abandoned at checkout may stay pending.
- Set RESEND_API_KEY and a verified EMAIL_FROM for email, plus WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, META_GRAPH_VERSION and WHATSAPP_TEMPLATE for opted-in delivery messages. The approved English template needs one body parameter. Use free test recipients and verify provider limits before enabling. Notifications are best effort without retries. NEXT_PUBLIC_CONTACT_EMAIL is optional.
- Redeploy after changing environment variables. Test an order in each mode, a duplicate webhook, stock exhaustion, staff denial and customer isolation before accepting users.

## Launch limits

This is a test deployment. Confirm ingredients, dietary classifications, allergies, pricing, hours, contact details, floor layout and delivery areas with the venue. Replace sample content and verify photography. Test customer consent and phone ownership, implement provider retries, rate limiting, pending order cleanup, refunds, tax and receipt handling, and resolve paid stock conflicts before real payments. Review the hosting plan's commercial eligibility before a business launch. No live payment key is accepted.
