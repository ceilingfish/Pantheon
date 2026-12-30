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

## Monsters

The home page lists the monsters. `/create` starts a new one, and `/create?monster=<id>` edits one. Each message goes to a text model, which updates the name, biography and stats and decides whether a new picture is needed. Pictures are painted in the background and stored in the database, and can be deleted from the slideshow. The name, biography and stats can also be edited by hand. Up to three pictures can be attached to a message for the monster to look like; they are sent to both models.

Both models run through [OpenRouter](https://openrouter.ai), so set `OPENROUTER_API_KEY` in `.env.local`. `OPENROUTER_TEXT_MODEL` and `OPENROUTER_IMAGE_MODEL` override the default models.

## Database

Postgres runs in Docker, and [Drizzle](https://orm.drizzle.team) manages its schema. For first-time setup, copy `.env.example` to `.env.local`, then start the database with `pnpm db:up`.

To change the schema:

1. Edit `src/lib/db/schema.ts`.
2. Run `pnpm db:generate --name <what_changed>` to write a SQL migration to `drizzle/`.
3. Review the SQL, then apply it with `pnpm db:migrate`.
4. Commit the schema and everything generated in `drizzle/` together.

Don't edit a migration once it has been applied elsewhere; generate a new one instead. After pulling changes, run `pnpm db:migrate` to catch up.

`pnpm db:check` looks for conflicting migrations, and `pnpm db:studio` opens a database browser. Commands connect using `DATABASE_URL`, and a value set in the shell overrides `.env.local`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
