# Local membership checks

Use a clean checkout with no copied environment files, no Resend key and a disposable PostgreSQL database. Never use the shared Stripe test account for this exercise. Its notification destination is managed outside this repository.

Start PostgreSQL on loopback port 54833 with a disposable pccqa user and postgres database. Set these variables only in the local test shell.

```sh
export DATABASE_URL=postgresql://pccqa@127.0.0.1:54833/postgres
export DIRECT_URL="$DATABASE_URL"
export SESSION_SECRET="$(openssl rand -hex 32)"
export NEXT_PUBLIC_APP_URL=http://127.0.0.1:3491
export PUBLIC_LAUNCH=true PCC_LOCAL_STRIPE=true
export STRIPE_SECRET_KEY=sk_test_local_only STRIPE_WEBHOOK_SECRET=whsec_local_only
export STRIPE_PRICE_MONTHLY=price_monthly STRIPE_PRICE_ANNUAL=price_annual
pnpm exec prisma generate
pnpm exec prisma migrate deploy
node scripts/local-billing.mjs &
fixture_pid=$!
pnpm exec next dev --webpack -H 127.0.0.1 -p 3491
```

Create a disposable login and open /subscribe. Check the $6.99 monthly and $70 annual plans. Cancel should keep free access. Unpaid should show “Subscription not confirmed”. Paid should grant access only to the purchasing account. Use a second disposable login to check the other plan. This fixture simulates checkout only. It never contacts Stripe or collects card details.

Stop Next with Control-C, run `kill "$fixture_pid"`, and stop and discard the disposable database.

## Before opening paid subscriptions

Verify the active live recurring prices in Stripe and the matching Vercel price IDs. Monthly must be 699 US cents every month and annual must be 7000 US cents every year. The app blocks other amounts and intervals. Confirm live webhook delivery uses the live signing secret. Keep test notifications in a separate Stripe sandbox connected only to a test deployment and test database. Never set PCC_LOCAL_STRIPE on a deployment.
