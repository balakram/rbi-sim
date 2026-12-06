# Setup guide

The site works straight away in **local demo mode**: open it and every test, timer, editor, report and the admin panel work, with data kept in that browser only.
To add **accounts, synced history and AI evaluation**, connect a free Supabase project and a Gemini API key. It takes about 20 minutes.

---

## 1. Put the site on GitHub Pages
1. Create a repository (for example `rbi-sim`) and upload every file from this folder.
2. Repository → **Settings → Pages** → Source: *Deploy from a branch* → `main` / root → Save.
3. After a minute the site is live at `https://<your-username>.github.io/rbi-sim/`.

To test on your computer instead: run `python3 -m http.server` in this folder and open http://localhost:8000 (opening `index.html` directly will not work).

## 2. Create the database (Supabase)
1. Sign up at https://supabase.com and create a new project (free tier is fine). Choose the Mumbai region for lower latency.
2. Open **SQL Editor → New query**, paste the whole of `supabase/migrations/001_schema.sql`, and click **Run**.
3. New query again: paste `supabase/seed.sql` (the 178-question bank) and **Run**. Both files are safe to run again later.
4. **Authentication → Sign In / Providers**: make sure *Email* is enabled.
5. **Authentication → URL Configuration**: set *Site URL* to your GitHub Pages address and add it to *Redirect URLs*.

## 3. Connect the website to Supabase
1. **Project Settings → API**: copy the *Project URL* and the *anon / publishable* key.
2. Paste them into `js/config.js`:
   ```js
   export const SUPABASE_URL = 'https://xxxx.supabase.co';
   export const SUPABASE_ANON_KEY = 'eyJ...';   // the anon/publishable key ONLY
   ```
   These two values are public by design: row-level security decides what each user can see.
   **Never** put the `service_role`/secret key or the Gemini key in any website file.
3. Commit the change. The site now shows a sign-in screen.

## 4. Make yourself administrator
Sign up on the site, then in the SQL Editor run:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```
Reload the site — the **Admin panel** appears in the menu.

## 5. Turn on AI evaluation (Gemini)
1. Get a free API key at https://aistudio.google.com/apikey.
2. Install the Supabase CLI (https://supabase.com/docs/guides/cli), then from this folder:
   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase secrets set GEMINI_API_KEY=<your-gemini-key> ALLOWED_ORIGIN=https://<your-username>.github.io
   supabase functions deploy ai
   ```
   Optional secrets: `GEMINI_MODEL` (default `gemini-flash-latest`) and `AI_DAILY_LIMIT` (default 40 requests per user per day).
3. In the site's **Admin → AI evaluation** you can switch AI off, change the daily limit and edit the scoring weights.

The free Gemini tier has rate limits. If many candidates use the site at once, requests may fail with a "quota" message; a paid key removes that.

## 6. Keep the exam pattern current
The default pattern follows the 2025/2026 notifications as reported by coaching sites, because the official RBI appendix could not be fetched automatically: objective 30 questions (10 × 1 + 20 × 2 marks) in 30 minutes; descriptive 6 questions (3 × 15, 3 × 10, attempt 2 + 2) in 90 minutes; English 100 marks in 90 minutes; −0.25 × marks per wrong answer; interview 75 marks.
**Check it against the official notification** and change any value in **Admin → Exam pattern**.

## Security model (what protects what)
- Every table has row-level security: candidates can read and change only their own attempts, answers, notes, bookmarks, evaluations and schedule.
- Answer keys and model answers live in a separate table candidates cannot read. They are released by database functions only after an attempt is submitted (or in learning mode outside a running strict exam).
- Exam start time, end time and scoring happen in the database (`start_attempt`, `submit_attempt`), so a candidate cannot extend the clock or edit their score from the browser. Answers cannot be changed more than 2 minutes after the end time.
- The Gemini key lives only in the server function. AI is refused for questions inside a running strict-mode exam.
- Candidates cannot promote themselves to admin.

## Adding questions
- **Admin → Questions → Add question** for single questions (including verified previous-year questions: set Source = Previous year, tick Verified and enter the year).
- **Admin → Bulk upload** for CSV or JSON.
- Or edit `content/*.py` and run `python3 content/build.py` to regenerate `data/questions.json` (local mode) and `supabase/seed.sql`.
