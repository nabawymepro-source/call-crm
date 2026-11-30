# Deploying the pilot

The app runs on **Vercel** (web app, HTTPS included) with a **Neon** Postgres database, both in Frankfurt, the closest region to Egypt. Both have free plans that fit a pilot. You create the accounts; nothing here needs a card.

Allow about 30 minutes. Keep a password manager open: you will create four secrets and must not lose the backup passphrase.

## 1. Create the database (Neon)

1. Sign up at https://neon.tech with the GitHub account that owns the repository.
2. Create a project:
   - Name: `call-crm`
   - Postgres version: 18 (the backup job uses Postgres 18 tools; keep them the same)
   - Region: **AWS Europe Central 1 (Frankfurt)**
3. On the project dashboard, click **Connect** and copy two connection strings:
   - **Pooled** (the host contains `-pooler`): this is `DATABASE_URL`.
   - **Direct** (turn off "Connection pooling"): this is `DIRECT_DATABASE_URL`.

## 2. Create the first manager

From this folder on your Mac, with the two Neon URLs and the first manager's details:

```bash
DATABASE_URL="<pooled url>" DIRECT_DATABASE_URL="<direct url>" npx prisma migrate deploy
```

Then type the manager's password when the cursor waits (nothing shows while you type), and press Enter:

```bash
read -rs "SEED_MANAGER_PASSWORD?Manager password: " && export SEED_MANAGER_PASSWORD
```

```bash
DATABASE_URL="<pooled url>" DEFAULT_TENANT_SLUG=default SEED_TENANT_NAME="<your company name>" SEED_MANAGER_NAME="<your name>" SEED_MANAGER_EMAIL="<your email>" npm run db:seed && unset SEED_MANAGER_PASSWORD
```

The first command creates the tables; the last one creates the company and your manager account with the three default products. Reading the password this way keeps it out of your shell history.

## 3. Create the web app (Vercel)

1. Sign up at https://vercel.com with the same GitHub account.
2. **Add New → Project**, import `nabawymepro-source/call-crm`. Framework is detected as Next.js; leave the build settings as they are (the `vercel-build` script runs the database migrations, then builds).
3. Under **Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Neon pooled URL |
   | `DIRECT_DATABASE_URL` | Neon direct URL |
   | `SESSION_SECRET` | output of `openssl rand -base64 48` |
   | `DEFAULT_TENANT_SLUG` | `default` |

4. Click **Deploy**. When it finishes, open the address Vercel shows (something like `call-crm-xxxx.vercel.app`) and sign in with the manager account from step 2.
5. Check `https://<your address>/api/health` shows `{"status":"ok"}`.

Every push to `main` now deploys automatically; pull requests get their own preview address.

## 4. Turn on daily backups

Neon already keeps a short restore history on the free plan. On top of that, `.github/workflows/backup.yml` makes an encrypted full copy every night at 03:00 Cairo time and keeps 30 days of copies in GitHub.

1. Create a long passphrase in your password manager. **Without it the backups cannot be opened.**
2. In GitHub, open the repository → **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `DIRECT_DATABASE_URL`: the Neon direct URL
   - `BACKUP_PASSPHRASE`: the passphrase
3. Open **Actions → Daily database backup → Run workflow** once, and check that it finishes green with a `call-crm-backup-…` file under the run.

### Restoring a backup

Download the backup file from the workflow run, then:

```bash
gpg --decrypt call-crm-<date>.dump.gpg > restore.dump
```

```bash
pg_restore --clean --if-exists --no-owner --dbname "<direct url of the target database>" restore.dump
```

Restore into a **new Neon branch** first and check the data before touching the main database. Delete `restore.dump` afterwards: it is not encrypted.

## 5. Run the pilot (two weeks)

**Before day one**
- Sign in as the manager, open **Staff** and add each salesperson with a temporary password. Send each password privately.
- Open **Products** and check the list matches what you sell.
- Each salesperson signs in on their phone and adds the site to the home screen (Share → Add to Home Screen on iPhone, menu → Add to home screen on Android).

**A 15-minute walkthrough for the team**
1. Before calling, search the company (Search, or ⌘K on a computer).
2. After every call, tap **+**, pick the company, choose the result, tick products and write the notes.
3. Use the follow-up date for "call me later"; check **Follow-ups** each morning.
4. Signing in starts your day; **End my day** (or signing out) ends it.

**During the pilot**
- The manager checks **Dashboard** daily and **Activity** for check-in times.
- Collect feedback in one shared place: what was slow, what was missing, any number that looked wrong.
- At the end, decide the changes for the next version and whether to start section 7 (deals and payments).

## Limits on the free plans

- **Neon free:** 0.5 GB of storage (enough for hundreds of thousands of calls) and the database sleeps when idle, so the first page after a quiet period can take a second or two.
- **Vercel Hobby** is meant for non-commercial use. For ongoing business use after the pilot, move the project to Vercel Pro.

## Adding another company (workspace)

Each company gets its own workspace with its own data. Its people sign in on the same page with their email and password, and the system opens their company's workspace.

```bash
npm run workspace:create -- live
```

It asks for the company name, a short id, the time zone and the first manager's name, email and password (hidden). Use `local` instead of `live` to try it on your machine.
