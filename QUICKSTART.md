# Quick Start Guide

Get APImetrics running in under 2 hours!

## What You Need (Total Cost: ~$10-20/month)

1. **Domain name** - $10-15/year (Namecheap, Google Domains)
2. **Stripe account** - Free (2.9% + $0.30 per transaction)
3. **Railway account** - $5-10/month for database
4. **Vercel account** - Free tier
5. **Resend account** - Free tier (3,000 emails/month)

## 5-Step Deployment

### 1. Database (15 min) ✅

**Railway (Easiest):**
1. Go to [railway.app](https://railway.app)
2. Create new project → PostgreSQL
3. Copy connection URL

### 2. Stripe (20 min) ✅

1. [dashboard.stripe.com](https://dashboard.stripe.com)
2. Create products:
   - Pro: $29/month → Copy Price ID
   - Business: $99/month → Copy Price ID
3. Get API keys from Developers → API Keys

### 3. Deploy to Vercel (15 min) ✅

1. Push code to GitHub
2. Import to Vercel
3. Add environment variables:

```bash
# Required Variables
DATABASE_URL=postgresql://...
NEXTAUTH_URL=https://your-app.vercel.app
NEXTAUTH_SECRET=$(openssl rand -base64 32)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_PRICE_ID_PRO=price_...
STRIPE_PRICE_ID_BUSINESS=price_...
CRON_SECRET=$(openssl rand -base64 32)
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app
```

4. Deploy!

### 4. Initialize Database (5 min) ✅

Locally:
```bash
npm install
npx prisma generate
npx prisma db push
```

### 5. Complete Setup (15 min) ✅

**Resend:**
1. [resend.com](https://resend.com) → Get API key
2. Add to Vercel:
   ```
   RESEND_API_KEY=re_...
   FROM_EMAIL=alerts@yourdomain.com
   ```

**Stripe Webhook:**
1. Stripe → Webhooks → Add endpoint
2. URL: `https://your-app.vercel.app/api/stripe/webhook`
3. Events: `checkout.session.completed`, `invoice.payment_succeeded`
4. Add secret to Vercel:
   ```
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```

Redeploy Vercel → Done! 🎉

## Test It

1. Visit your app
2. Create account
3. Create project
4. Generate API key
5. Test with SDK:

```javascript
const APImetrics = require('./sdk/apimetrics')
const metrics = new APImetrics('your-api-key', {
  endpoint: 'https://your-app.vercel.app/api/ingest'
})

// Express
app.use(metrics.middleware())
```

## Go Live

When ready for production:
1. Switch Stripe to live mode
2. Update Vercel with live keys
3. Update webhook URL in Stripe live mode
4. Done!

## Maintenance

**Automated:**
- Daily data cleanup (automatic)
- Hourly aggregation (automatic)
- Email alerts (automatic)
- Billing (automatic)

**Manual (~1-2 hours/month):**
- Check for issues (5 min/week)
- Customer support (occasional)
- Review metrics (5 min/week)

## Getting to $2K/month

**Math:**
- 69 Pro subscribers ($29) = $2,001/month
- OR 20 Business subscribers ($99) = $1,980/month
- OR mix of both

**Timeline:**
- Month 1-2: Deploy + test
- Month 3-6: Launch + market
- Month 6-12: Scale to $2K

**Marketing:**
- Dev.to blog posts
- Reddit (r/webdev, r/SideProject)
- Twitter/X
- Product Hunt
- Indie Hackers

## Support

Issues? Check:
1. Vercel logs
2. Database connection
3. Environment variables
4. [Full deployment guide](./DEPLOYMENT.md)

You're all set! 🚀
