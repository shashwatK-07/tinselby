# Tinselby

A tiny pixel-art Christmas town for running gift exchanges with friends.

- **The Post Office** runs Secret Santa: wishlists, a private draw with exclusions, and a present to unwrap that holds your person's name.
- **The Trading Post** runs White Elephant: a pile of wrapped gifts, turns, steals, frozen gifts and a full history.

**Visit:** https://shashwatk-07.github.io/tinselby/

![The village](public/og.png)

## Two ways it runs

| | Practice town | Live town |
|---|---|---|
| When | No Supabase settings at build time | `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set |
| Data lives | In one browser (Postgres compiled to WebAssembly) | In your Supabase project |
| Invitations | Only work in that browser | Work for anyone, on any device |

Both run the same SQL files, so the rules are identical. In practice you can switch between villagers from the ribbon at the top. A live site still offers the practice town from its front page.

## Run it locally

Needs Node 24.

```sh
npm install
npm run dev
```

With no settings you get the practice town. To use a real backend, copy `.env.example` to `.env.local` and fill it in.

## Set up the live backend

1. Create a free project at [supabase.com](https://supabase.com/dashboard). Keep the database password somewhere safe.
2. From this folder, sign in, link the project, and send it the database and settings. The project ref is the ID in the project's dashboard URL.

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push --remote
   npx supabase config push
   ```

   `--remote` matters: without it, recent versions of the tool look for a database on your own computer. `config push` shows what will change before it applies anything. The setting that matters is **anonymous sign-ins**. You can also switch it on by hand under Authentication → Sign In / Providers. If you host the site somewhere else, change `site_url` in `supabase/config.toml` first.
3. In Supabase, open the project's API settings and copy the project URL and the **anon** (or **publishable**) key.

   > Never use the `service_role` or secret key here. It ignores every privacy rule, and anything given to the build ends up in public JavaScript.
4. In GitHub, go to Settings → Secrets and variables → Actions → **Variables** and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Run the **Test and deploy** workflow again from the Actions tab. The yellow practice ribbon disappears once the live town is connected.

Free Supabase projects pause after a period without use. If the site stops responding in the off-season, resume the project from its dashboard.

## Deploying

Every push to `main` type-checks, runs the tests, builds, and publishes to GitHub Pages (`.github/workflows/deploy.yml`). Nothing is published if a check fails. In a fork, set Settings → Pages → Source to **GitHub Actions**, and change the site address in `index.html` and `supabase/config.toml`.

## Privacy and security

- Visitors get an anonymous account on their first action. There are no passwords.
- Browsers can only **read** tables, through row level security. Every change goes through a database function that checks who is asking.
- A Secret Santa pairing can be read by its giver, after names are handed out. The host cannot read it, and neither can anybody else in the exchange. **The owner of the Supabase project can**, as with any database, so pick a project owner who can resist looking.
- Each wishlist section has its own audience. Shared-taste hints only use answers the viewer is already allowed to read.
- Emails are visible to the person and the host only. The site does not send email.
- Invitation codes are random and can be replaced by the host. Return keys, for moving to another device, are stored as hashes, work once, and expire after 30 days.
- A White Elephant move locks the game and names the version it was based on. If two people act at the same moment, one succeeds and the other is asked to look again.
- Gift photos are turned into 48×48 pixel art on the device. The original is never uploaded.

Clearing browser data signs a visitor out for good, unless they saved a return key or have another device signed in.

## Tests

```sh
npm run test:unit   # artwork, matching, formatting
npm run test:db     # the real SQL on a throwaway Postgres
npm run typecheck
```

The database tests cover draws for 3 to 15 people, exclusions, impossible draws, who can read what, White Elephant rules, and twelve people moving at once.

## Finding your way around

| Path | What's there |
|---|---|
| `src/pixel/` | Every drawing: sprites as text grids, wrapping paper, scenes |
| `src/ui/`, `src/pages/` | Interface |
| `src/data/` | The live and practice backends |
| `supabase/migrations/` | Tables, privacy rules and game logic |
| `docs/design.md` | References, palette, type and motion rules |

Type: Jersey 15, Jacquard 24, Rubik and Patrick Hand, all under the SIL Open Font License.
