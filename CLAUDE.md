# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## CRITICAL: Package Manager

**This project exclusively uses pnpm. Never use npm or yarn.**

```bash
pnpm install          # Install dependencies
pnpm add package-name # Add dependency
pnpm add -D package   # Add dev dependency
```

---

## Development Commands

```bash
pnpm run dev          # Dev server (http://localhost:4321)
pnpm run build        # Production build (output: dist/)
pnpm run dev:zh       # Chinese dev server (http://localhost:4322)
pnpm run build:zh     # Chinese build (output: sites/zh/dist/)
pnpm run preview      # Preview production build
pnpm run lint         # Run ESLint
pnpm run lint:fix     # Fix ESLint issues
pnpm run format       # Format with Prettier
pnpm run format:check # Check formatting
pnpm run test         # Run tests (Vitest)
pnpm run test:watch   # Run tests in watch mode
pnpm run test:ui      # Run tests with UI
pnpm run typecheck    # TypeScript + Astro check
pnpm run ci           # Full CI pipeline (lint + format + typecheck + test + build)
```

### Deployment (SST to AWS)

```bash
sst dev               # Local dev with live AWS resources
sst deploy --stage dev
sst deploy --stage production
```

---

## Technology Stack

- **Framework:** Astro 5.x with React 18.3 (Islands Architecture)
- **Styling:** Tailwind CSS v4
- **Components:** Radix UI + shadcn/ui
- **Animation:** Motion or GSAP (choose per use case)
- **Deployment:** SST to AWS (CloudFront + Lambda + S3)
- **Backend:** DynamoDB, S3, Cognito (admin auth)
- **Testing:** Vitest + Testing Library

---

## Project Architecture

### File-Based Routing

Astro pages in `src/pages/` auto-route:

```
src/pages/index.astro        → /
src/pages/events.astro       → /events
src/pages/blog.astro         → /blog
src/pages/post/[slug].astro  → /post/:slug (dynamic)
src/pages/admin/dashboard.astro → /admin/dashboard
```

### Project Structure

```
src/
├── pages/           # Astro routes (auto-routing)
├── layouts/         # BaseLayout, AdminLayout, BlogLayout
├── components/      # React components (.tsx)
│   └── ui/          # shadcn/ui components
├── functions/       # Lambda handlers
│   ├── api/handler.ts  # Main API (blogs, media CRUD)
│   ├── blogs/       # Blog operation modules
│   └── media/       # Media operation modules
├── lib/             # Utilities
│   ├── admin-api.ts    # Client-side admin API calls
│   ├── server-blog-api.ts  # Server-side blog fetching
│   ├── amplify-config.ts   # Cognito configuration
│   └── env.ts       # Environment variable access
├── assets/          # Images, fonts (processed by Astro)
└── styles/          # Global styles

sst.config.ts        # AWS infrastructure definition
astro.config.mjs     # Astro configuration
```

### Notice Board Posters

Put a poster file in `src/assets/posters/`, not in `public/assets/`, and add it to the
list in `src/components/Posters.tsx`. The build makes the small WebP copies.

### Images

Put page images in `src/assets/` and use `responsiveImage()` from
`src/lib/responsive-image.ts`: `<img {...image} sizes="..." alt="..." />`. It makes WebP
copies in some widths. It works on the server only. For a component with a `client:`
directive, call it in the Astro page and give the result as a prop.

### English and Chinese Sites

The same pages make two sites. `src/i18n/en.ts` and `src/i18n/zh.ts` hold the text
(use `t` from `src/i18n`). The Chinese build sets `PUBLIC_SITE_LOCALE=zh` in
`sites/zh/astro.config.mjs`. Do not load Google, YouTube or other services that
mainland China blocks on the Chinese site. The live Chinese site is
`cn.gcdr.org.au`, and the language switch of each site opens the other one. The staging
sites have a `noindex` tag. `www.gcdr.org.au` goes to `gcdr.org.au`.
The dashboard is only on the English site: `src/middleware.ts` sends all `/admin`
addresses of the Chinese site there.

Posts of both sites are in the BlogPosts table. The field `locale` is `zh` or `en`;
a post without it is English. `/all-posts` (文章匯總) and `/about-gcdr` (關於金岸) are
only on the Chinese site. `src/pages/[...old].astro` sends old WordPress addresses to
the new pages.

`pnpm run import:posts` reads the posts of gcdrchinese.com and shows what it would do.
To write, use the GitHub workflow "Import Chinese posts". It can run many times. It
does not change a post that was edited in the dashboard. The old server is weak: one
request at a time, with long pauses. `scripts/wordpress/saved/posts.json.gz` holds all
posts of 2026-12-28, so a run reads only the later changes. Import to staging first:
production takes the media files from the staging bucket, not from the old server.

### Members

`src/lib/members/` holds the registration and login of members of both sites: by email (link and
code), or with a password. Members are in the `Members` table, never in Cognito,
which holds dashboard users only. Pages: `/login`, `/signup`, `/account`; API:
`/api/member/*`. A page for members calls `currentMember(Astro)` and checks that
`status` is `active`. The login is closed until the SST secret `ResendApiKey` is set: the CI
takes it from the GitHub secret `RESEND_API_KEY`. Resend sends the emails. In production,
Amazon SES takes over at its limit (`mailer.ts`).
New members are approved automatically after the email check. `approval.ts` has the rules for the
exceptions, which wait for an admin, and the separate email limit for registrations. The part of an
address before the "@" never counts, because addresses such as 123456789@qq.com are normal in China.
An admin selects in the section "Admins" who gets the email about waiting members.
`pnpm run dev:zh` keeps members in memory and prints the emails in the terminal.

`/guan-yin-mantra` (大悲咒共修) counts recitations; both sites show the same records. `mantra.ts` has the rules, and
`mantra-service.ts` saves the numbers. An automatic daily number is calculated from the
dates when someone reads it: there is no daily job.

### Admins

An admin invites other admins in the dashboard section "Admins" (`src/lib/admins/`). The email
has an initial password that works for 24 hours. At the first login, the person sets an own
password and an authenticator app. The accounts are in Cognito; the `Members` table only
keeps who invited whom (`admin#<id>`). The API reads that item on each request, so that a
removed admin loses the access at once.

### SST Infrastructure (sst.config.ts)

Resources created:

- **DynamoDB:** BlogPosts, MediaAssets, Members tables
- **S3:** BlogStorage (private), MediaStorage (public)
- **Cognito:** AdminUserPool + client (users come by invitation). Only for dashboard users;
  each one needs an authenticator app (MFA is "on")
- **Lambda:** AdminAPI function (all endpoints)
- **Astro:** Static site deployed to CloudFront

### API Endpoints

Defined in `src/functions/api/handler.ts`:

```
# Public (no auth)
GET  /api/public/blogs        # List published blogs
GET  /api/public/blogs/:id    # Get single published blog

# Admin (Cognito JWT required)
GET/POST         /api/admin/blogs
GET/PUT/DELETE   /api/admin/blogs/:id
GET/POST         /api/admin/media
DELETE           /api/admin/media/:id
GET/POST         /api/admin/admins
PUT/DELETE       /api/admin/admins/:id
PUT              /api/admin/admins/reviewer
GET/POST         /api/admin/members
GET              /api/admin/members/activity
POST             /api/admin/members/import
PUT/DELETE       /api/admin/members/:id
GET/POST         /api/admin/mantra
GET              /api/admin/mantra/history
PUT              /api/admin/mantra/:id
```

---

## React Components in Astro

Interactive components need client directives:

```astro
---
import Navigation from '../components/Navigation.tsx';
import Footer from '../components/Footer.tsx';
---

<Navigation client:load />   <!-- Interactive: loads immediately -->
<Footer />                    <!-- Static: server-rendered only -->
```

**Client directives:**

- `client:load` - Load immediately
- `client:idle` - Load when browser is idle
- `client:visible` - Load when visible in viewport
- `client:only="react"` - Client-only (no SSR)

---

## Styling

- **Tailwind CSS v4** with stone palette theme
- `cn()` utility in `src/components/ui/utils.ts` (clsx + tailwind-merge)
- Path alias: `@` → `src/` directory

---

## Animation Libraries

Choose based on need - both installed:

### Motion (Recommended for React)

```jsx
import { motion } from "motion/react";
<motion.div animate={{ opacity: 1 }} whileHover={{ scale: 1.1 }} />;
```

### GSAP (For complex timelines/scroll effects)

```javascript
import { gsap } from "gsap";
gsap.to(".element", { x: 100, duration: 1 });
```

---

## Claude Code Skills

### frontend-design

UI/UX design consultant for creating distinctive, production-grade interfaces.

**When to use:**

- Building web components, pages, or applications
- Creating landing pages, dashboards, layouts
- Styling or beautifying web UI
- Need creative design that avoids generic aesthetics

**How to invoke:**

```
Use the frontend-design skill
```

---

## Context7 Reference

For library documentation, use context7:

| Library | ID                          |
| ------- | --------------------------- |
| Astro   | `/withastro/docs`           |
| SST     | `/websites/sst_dev`         |
| Motion  | `/websites/motion-dev-docs` |
| GSAP    | `/websites/gsap_v3`         |
