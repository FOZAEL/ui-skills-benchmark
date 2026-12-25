# Skills arena

A website that shows what each UI/UX skill changes. Every skill gets the same prompts on the same AI models. Visitors compare the pages, vote on them blind, and the votes make the ranking.

One Next.js app with a SQLite database. No other service is needed.

## Deploy on Dokploy

1. In your project, create an **Application** and pick this repository and its branch as the source.
2. Set the build type to **Dockerfile**. Dockerfile Path is `Dockerfile`, Docker Context Path is `.`.
3. In **Environment**, add `ADMIN_PASSWORD=` with a password of at least 12 characters. Do not put it in the build arguments.
4. In **Advanced**, under Volumes/Mounts, add a **Volume Mount** with the name `arena-data` and the mount path `/data`. Without it, votes and changes are lost on every deploy.
5. Deploy. Then add your domain with container port `3000`, turn HTTPS on and pick Let's Encrypt.
6. Open `/admin` on your domain and sign in.

Run one copy only. SQLite and the sign-in limits live inside that one container.

`docker-compose.yml` does the same if you prefer a Compose service. Set `ADMIN_PASSWORD` in its environment.

| Variable | Default | What it does |
| --- | --- | --- |
| `ADMIN_PASSWORD` | none | Opens the admin area. Changing it signs everyone out. |
| `DATA_DIR` | `/data` | Database, pages, pictures and the signing key |
| `SEED_DIR` | `/app/seed` | Pages that are loaded on the first start |

## Run it on your computer

```
npm ci
ADMIN_PASSWORD=pick-a-long-one npm run dev
```

## Results

Pages come in as a results bundle: a `manifest.json` with the pages and pictures it names. The app loads `seed/` when it starts, once per version. You can also upload a bundle as a zip in **Admin, Import and backup**. Neither one overwrites names, prompts or settings that you changed in the admin area. To take a page away for good, hide it. A deleted page comes back if a later bundle still has it.

To make more pages:

1. `tools/make-page.sh <skills folder> <runs folder> <skill or none> <page type> <model>` makes one page with Claude Code in its own empty folder. The skill can run its own scripts and nothing else. Run it where no browser is installed, because some skills would use one to look at their own page and the others can't. Read a skill for hidden instructions before you use it here.
2. `node tools/bundle.mjs <runs folder> tools/plan.json <output folder>` packs the fonts into each page, takes a light and a dark picture, and writes the manifest.

`tools/plan.json` lists the skills, the exact version tested, the models and the prompts.

## How the ranking works

Two pages in a pair always answer the same prompt and differ in one thing, the skill or the model. Ratings come from a Bradley-Terry model that fits skills and models together. "No skill" is fixed at 1,000, and lift is the distance from it. A tie or "both are bad" counts as half a win for each side. A rating shows after 20 votes. You can change that number in Settings.

## Safety

- Tested pages are written by AI models, so they run in a locked frame: no network, no cookies, no access to this site. They open only inside the site, because some of them look like login or payment pages.
- One browser can judge a pair once. Votes are limited per browser and per address. Addresses are kept only as a scrambled code that changes every month.
- Admin sign-in allows 8 tries in 15 minutes.

## Backup and restore

**Admin, Import and backup** downloads one zip. To restore, stop the service, empty the volume, unpack the zip into it, and start the service.

## Check it

`npm run lint`, `npx tsc --noEmit`, and `ADMIN_PASSWORD=... node tools/smoke.mjs <address>` against a throwaway copy. The last one clicks through every page and changes data.
