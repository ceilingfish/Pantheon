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

## Creations

The home page lists the monsters, weapons, spells and dungeons. `/create`, `/create/weapon`, `/create/spell` and `/create/dungeon` start a new one, and adding `?monster=<id>`, `?weapon=<id>`, `?spell=<id>` or `?dungeon=<id>` edits one. They all share the `monsters` tables, told apart by `kind`. Each message goes to a text model, which updates the name, biography and stats and decides whether a new picture is needed. A dungeon's stats are its rooms and how they connect; `src/lib/creations/dungeon-layout.ts` works out where they go on the map. Pictures are painted in the background and stored in the database, and can be deleted from the slideshow. One picture is the default: the newest, unless another is chosen in the slideshow. It is shown on the home page, and is used to draw a small icon of each monster, weapon and spell for dungeon maps, which is redrawn when the default changes. `pnpm icons:generate` draws any that are missing; each one is an image paid for through OpenRouter. The name, biography and stats can also be edited by hand. Up to three pictures can be attached to a message for the monster to look like; they are sent to both models, along with the newest finished picture so that changes are based on what it really looks like.

Both models run through [OpenRouter](https://openrouter.ai), so set `OPENROUTER_API_KEY` in `.env.local`. `OPENROUTER_TEXT_MODEL` and `OPENROUTER_IMAGE_MODEL` override the default models.

## Passcode

The site is only open to people who know the passcode, set as `PASSCODE` in `.env.local`. Without it, nobody gets in. `src/proxy.ts` checks every request except `/login` and `/health`: somebody opening a page is sent to `/login` and back again afterwards, and anything else gets a 403. Entering the passcode sets a signed cookie that lasts 30 days, and changing the passcode signs everybody out. Server actions can be called through `/login`, so each one has to call `requireAccess()` itself. The image optimiser fetches pictures without the cookie, so the proxy checks the cookie first and then signs the picture's address.

It can be typed or spoken, so case, spaces and punctuation are ignored. Choose several ordinary words: they are easier to recognise and harder to guess.

The tenth wrong passcode from one address locks it out for a minute, and each one after that doubles the wait, up to a day. While locked out, even the right passcode is refused, but anybody already logged in stays logged in. Logging in clears the count, as do two days without a wrong passcode. The counts are in Redis, which expires them; deleting the two `login:` keys for an address lets it try again. If Redis is down nobody can log in, but anybody already logged in can carry on.

## Database

Postgres runs in Docker, alongside Redis, and [Drizzle](https://orm.drizzle.team) manages its schema. For first-time setup, copy `.env.example` to `.env.local`, then start both with `pnpm db:up`.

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

## Deploying

The app runs on [Railway](https://railway.com), which builds the `Dockerfile` and deploys each push to `main`. `.railway/railway.ts` defines the project: a Postgres database, Redis and the app. Before each deploy, `scripts/migrate.mts` applies any new migrations in a container of its own; if that fails, the previous version stays up. The new version takes over once `/health` responds.

Railway doesn't read `.railway/railway.ts` when it deploys, so changes to it are applied by hand with the [Railway CLI](https://docs.railway.com/cli):

1. Run `railway login`, then `railway link` and choose the `Pantheon` project.
2. Preview the changes with `pnpm railway:plan`.
3. Make them with `pnpm railway:apply`.

`OPENROUTER_API_KEY` and `PASSCODE` are set in Railway, on the app's Variables tab. Any other variable needs adding to `.railway/railway.ts`, or the next apply removes it.
