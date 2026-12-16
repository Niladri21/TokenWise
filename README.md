# TokenWise

**Stop overpaying for AI.**

TokenWise is a free AI Cost Intelligence Platform built for Meterline. It helps developers, founders, and engineering teams understand, compare, and optimize their monthly LLM API spending.

> **Current status:** Technical foundation & design system initialized. Core product modules (AI intake, cost modeling engine, Supabase persistence, and email delivery) will be built in subsequent phases.

## Tech Stack

- **Framework:** Next.js (App Router) + React
- **Language:** TypeScript (`strict: true`)
- **Styling:** Tailwind CSS v4 + custom CSS variable design system
- **Validation:** Zod
- **Data Visualization:** Recharts
- **Testing:** Vitest + React Testing Library + jsdom
- **Linting:** ESLint (`eslint-config-next`)
- **Planned Services:** Supabase, Google Gemini API (server-side), Resend, Vercel

## Project Structure

```text
├── public/                 # Static assets (favicon, icons)
├── src/
│   ├── app/                # Next.js App Router pages, layout, global styles, and API routes
│   │   └── api/health/     # Health check route handler
│   ├── components/         # Reusable UI primitives, layout, and landing sections
│   ├── config/             # Site metadata and Zod environment validation
│   ├── features/           # Reserved for upcoming domain modules (intake, cost-engine, reports)
│   ├── lib/                # Shared utilities
│   ├── test/               # Vitest setup
│   └── types/              # Shared TypeScript interfaces
├── .env.example            # Placeholder environment variable names
├── eslint.config.mjs       # ESLint flat config
├── next.config.ts          # Next.js configuration
├── postcss.config.mjs      # Tailwind CSS PostCSS config
├── tsconfig.json           # Strict TypeScript config
└── vitest.config.ts        # Vitest test runner config
```

## Local Setup

### Prerequisites

- Node.js 20+ (tested on Node.js 24)
- npm 10+

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables (optional for foundation phase)

Copy `.env.example` to `.env.local` and fill in values when backend integrations are enabled:

```bash
cp .env.example .env.local
```

Never commit `.env.local` or real API keys to source control.

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create an optimized production build |
| `npm run start` | Run the production server |
| `npm run lint` | Run ESLint across the repository |
| `npm run typecheck` | Run strict TypeScript type-checking (`tsc --noEmit`) |
| `npm run test` | Run unit tests once with Vitest |
| `npm run test:watch` | Run Vitest in interactive watch mode |
