# APImetrics Deployment Guide

This guide will help you deploy your APImetrics SaaS application to production.

## Prerequisites

Before you begin, make sure you have:
- A domain name
- A Stripe account
- A database hosting service account (Railway, Supabase, or similar)
- A Vercel account (for hosting)
- A Resend account (for emails)

## Step 1: Database Setup (15 minutes)

### Option A: Railway (Recommended)

1. Go to [Railway.app](https://railway.app) and sign up
2. Create a new project
3. Click "New" → "Database" → "PostgreSQL"
4. Once created, go to the "Connect" tab
5. Copy the "PostgreSQL Connection URL" (looks like: `postgresql://user:pass@host:port/db`)

### Option B: Supabase

1. Go to [Supabase.com](https://supabase.com) and sign up
2. Create a new project
3. Go to Project Settings → Database
4. Copy the "Connection string" (choose "URI" format)

**Save this database URL - you'll need it in Step 3**

## Step 2: Stripe Setup (20 minutes)

1. Go to [Stripe Dashboard](https://dashboard.stripe.com)
2. Create or log into your account
3. Switch to "Test mode" (toggle in top right) for testing

### Create Products and Prices

1. Go to Products → Add Product
2. Create two products:
   - **Pro Plan**: $29/month
   - **Business Plan**: $99/month
3. For each product, click on it and copy the **Price ID** (starts with `price_`)

### Get API Keys

1. Go to Developers → API Keys
2. Copy your "Secret key" (starts with `sk_test_` or `sk_live_`)
3. Copy your "Publishable key" (starts with `pk_test_` or `pk_live_`)

### Set up Webhooks (You'll do this after deployment in Step 6)

**Save these values - you'll need them in Step 3**

## Step 3: Deploy to Vercel (15 minutes)

1. Push your code to GitHub:
   ```bash
   git add .
   git commit -m "Initial commit"
   git push
   ```

2. Go to [Vercel.com](https://vercel.com) and sign up
3. Click "New Project"
4. Import your GitHub repository
5. In the deployment settings, add these Environment Variables:

   ```
   DATABASE_URL=postgresql://... (from Step 1)

   NEXTAUTH_URL=https://your-domain.vercel.app
   NEXTAUTH_SECRET=generate-random-32-char-string

   STRIPE_SECRET_KEY=sk_test_... (from Step 2)
   STRIPE_PUBLISHABLE_KEY=pk_test_...
   STRIPE_PRICE_ID_PRO=price_... (Pro plan price ID)
   STRIPE_PRICE_ID_BUSINESS=price_... (Business plan price ID)

   CRON_SECRET=generate-random-string-here

   NEXT_PUBLIC_APP_URL=https://your-domain.vercel.app
   ```

   **To generate NEXTAUTH_SECRET:**
   ```bash
   openssl rand -base64 32
   ```

6. Click "Deploy"

7. Once deployed, go to your project settings in Vercel
8. Go to "Domains" and add your custom domain (if you have one)

## Step 4: Initialize Database (5 minutes)

1. Install dependencies locally:
   ```bash
   npm install
   ```

2. Create a `.env` file with your environment variables (same as Step 3)

3. Generate Prisma client and run migrations:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

## Step 5: Email Setup with Resend (10 minutes)

1. Go to [Resend.com](https://resend.com) and sign up
2. Verify your domain:
   - Go to Domains
   - Add your domain
   - Add the DNS records to your domain provider
3. Create an API key:
   - Go to API Keys
   - Create new API key
   - Copy it (starts with `re_`)

4. Add to Vercel Environment Variables:
   ```
   RESEND_API_KEY=re_...
   FROM_EMAIL=alerts@yourdomain.com
   ```

5. Redeploy your Vercel app (it will use the new environment variables)

## Step 6: Complete Stripe Webhook Setup (5 minutes)

1. Go to Stripe Dashboard → Developers → Webhooks
2. Click "Add endpoint"
3. Enter your webhook URL:
   ```
   https://your-domain.vercel.app/api/stripe/webhook
   ```
4. Select these events to listen to:
   - `checkout.session.completed`
   - `invoice.payment_succeeded`
5. Click "Add endpoint"
6. Copy the "Signing secret" (starts with `whsec_`)

7. Add to Vercel Environment Variables:
   ```
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```

8. Redeploy your Vercel app

## Step 7: Configure Vercel Cron Jobs (5 minutes)

The cron jobs are already configured in `vercel.json`. They will:
- Run cleanup daily at 2 AM UTC
- Run aggregation every hour

To secure them, make sure `CRON_SECRET` is set in your environment variables.

## Step 8: Test Your Application (10 minutes)

1. Visit your deployed URL
2. Create an account
3. Create a project
4. Generate an API key
5. Test the SDK integration (see SDK README)
6. Try subscribing to a plan
7. Check that analytics are being tracked

## Step 9: Go Live

Once testing is complete:

1. Switch Stripe to "Live mode"
2. Get your live API keys from Stripe
3. Update environment variables in Vercel with live keys
4. Update webhook endpoint in Stripe (live mode)
5. Update `NEXT_PUBLIC_STRIPE_PRICE_ID_PRO` and `NEXT_PUBLIC_STRIPE_PRICE_ID_BUSINESS` in Vercel

## Estimated Costs

- **Vercel**: Free tier (sufficient for starting)
- **Railway/Supabase**: $5-10/month for database
- **Stripe**: 2.9% + $0.30 per transaction
- **Resend**: Free tier (3,000 emails/month)
- **Domain**: $10-15/year

**Total: ~$10-20/month to start**

## Monitoring and Maintenance

### Daily Tasks (Automated)
- Data cleanup runs automatically
- Hourly aggregation runs automatically
- Email alerts sent automatically

### Weekly Tasks (5 minutes)
- Check Stripe dashboard for new subscriptions
- Review error logs in Vercel
- Check database size in Railway/Supabase

### Monthly Tasks (10 minutes)
- Review analytics and usage
- Check for any customer support emails
- Update pricing or features if needed

## Scaling

As you grow:
1. Upgrade Railway/Supabase plan for more database resources
2. Consider Redis for caching (optional)
3. Add more cron jobs for detailed analytics
4. Implement customer support chat (optional)

## Support

If you run into issues:
1. Check Vercel logs (Runtime Logs)
2. Check database connection
3. Verify all environment variables are set
4. Check Stripe webhook is receiving events

## Security Checklist

- [ ] All environment variables are set
- [ ] NEXTAUTH_SECRET is random and secure
- [ ] CRON_SECRET is set and random
- [ ] Stripe webhook secret is configured
- [ ] Database uses SSL connection
- [ ] Domain has HTTPS enabled (automatic on Vercel)

## Next Steps

After deployment:
1. Set up Google Analytics (optional)
2. Create a privacy policy and terms of service
3. Add customer support email
4. Market your SaaS!

You're now running a fully automated SaaS business that generates passive income!
