# Lahore Home Tutor Hub

Next.js 16 + Supabase. Phase 1 (public site), Phase 2 (database + authentication), Phase 3 (teacher onboarding + verification), Phase 4 (parent portal, requests, matching) and Phase 5 (admin dashboard) are in this repo.

**Setting up Phase 2: read [`supabase/SETUP.md`](supabase/SETUP.md). Phase 3: [`supabase/SETUP-PHASE3.md`](supabase/SETUP-PHASE3.md). Phase 4: [`supabase/SETUP-PHASE4.md`](supabase/SETUP-PHASE4.md). Phase 5: [`supabase/SETUP-PHASE5.md`](supabase/SETUP-PHASE5.md) (two SQL files).**

Note: `supabase/setup-all.sql` covers Phase 2 only. For Phases 3 to 5 run the files in `supabase/migrations/` in name order, as each SETUP file explains.
Env variable names are in `.env.example`. Never commit `.env.local`.

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
