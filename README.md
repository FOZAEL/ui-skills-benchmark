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

1. `tools/make-page.sh <skills folder> <runs folder> <skill or none> <page type> <model>` makes one page in its own empty folder, with Claude Code for Claude and the Antigravity CLI for Gemini. The skill can run its own scripts and nothing else. Run it where no browser is installed, because some skills would use one to look at their own page and the others can't. Read a skill for hidden instructions before you use it here.
2. `node tools/bundle.mjs <runs folder> tools/plan.json <output folder>` packs the fonts into each page, takes a light and a dark picture, and writes the manifest. Time and tokens come from each run's own record. If a figure is missing it stays missing.

`tools/plan.json` lists the skills, the exact version tested, the models and the prompts.

Gemini pages are made in a container, because the Antigravity CLI needs a Google sign-in:

```
docker build -t arena-agy -f tools/agy/Dockerfile .
docker run --rm -it -v arena-agy-auth:/auth arena-agy login
docker run -d --name arena-agy -v arena-agy-auth:/auth -v arena-agy-runs:/runs arena-agy make 3
docker run --rm -v arena-agy-runs:/runs -v "$PWD:/out" arena-agy pack
```

`make 3` makes three pages at a time. It starts a page only when the Google plan has room for it, waits when the limit is used up, and keeps finished pages if you stop and start the container. `tools/agy/guard.py` answers every tool request, so Gemini has the same means the Claude pages had: files in its own folder and the skill's own scripts, but no web search, image generation, browser or helper agents.

`login` prints an address to open in your browser. The sign-in stays in the `arena-agy-auth` volume. Remove it with `docker volume rm arena-agy-auth` when you are done.

## Time and tokens

- **Time** runs from the prompt to the finished page, as the model's own tool reports it. A busy AI service makes it longer.
- **Tokens used** is everything the model read and wrote. **Written** includes its thinking. **Read** is text that was new to it. **Read again** is earlier text it went back over at each step, which costs far less.
- Figures for a skill or a model are the middle value of its pages. "Against no skill" compares each page with the one the same model made for the same prompt without a skill.

## How the ranking works

Two pages in a pair always answer the same prompt and differ in one thing, the skill or the model. Ratings come from a Bradley-Terry model that fits skills and models together. "No skill" is fixed at 1,000, and lift is the distance from it. A tie or "both are bad" counts as half a win for each side. A rating shows after 20 votes. You can change that number in Settings.

## Who voted

A visitor judges pairs in rounds of 10. After the last pair, or earlier with "Finish early", the site asks for an email and an X (Twitter) username. All votes from that browser, old and new, then belong to that person, and the site does not ask again. The same details on another browser point to the same person.

- Votes wait until the details are in, and only then move the ranking. In **Admin, Settings** you can make the details optional, turn them off, or change the size of a round. Votes from before this step existed keep counting.
- **Admin, Voters** lists the people with their votes. There you can download the list, remove someone's votes, or delete their details and keep the votes.
- The details are not checked. The site sends no email and does not sign in to X, so someone can enter an address that is not theirs.
- They show on no public page. The backup file does hold them, so keep it private.

## Safety

- Tested pages are written by AI models, so they run in a locked frame: no network, no cookies, no access to this site. They open only inside the site, because some of them look like login or payment pages.
- One browser can judge a pair once. A person who gave their details is not shown the same pair again on another browser. Votes are limited per browser and per address. Addresses are kept only as a scrambled code that changes every month.
- Admin sign-in allows 8 tries in 15 minutes.

## Backup and restore

**Admin, Import and backup** downloads one zip. To restore, stop the service, empty the volume, unpack the zip into it, and start the service.

## Check it

`npm run lint`, `npx tsc --noEmit`, and `ADMIN_PASSWORD=... node tools/smoke.mjs <address>` against a throwaway copy. The last one clicks through every page and changes data.
