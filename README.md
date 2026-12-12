# resturent-Saas

Monorepo for the restaurant SaaS — the Next.js client and the Express/Prisma API live side by side.

| Folder | Stack |
| --- | --- |
| [`resto-client/`](./resto-client) | Next.js (App Router), React, Tailwind, shadcn/ui |
| [`resto-server/`](./resto-server) | Express, Prisma, better-auth, Vitest |

Each project is self-contained with its own `package.json` and environment files, so run commands from inside the relevant folder:

```sh
cd resto-client && pnpm dev
cd resto-server && pnpm dev
```

Copy `.env.example` to `.env` in each project before running it locally.
