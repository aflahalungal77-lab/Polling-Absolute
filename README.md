# Polling Absolute

A minimal, functional Next.js frontend connected to the Polling Absolute Supabase project.

## Requirements

- Node.js 20+
- A Supabase project with Google Auth enabled
- Supabase project URL and publishable (or legacy anon) key

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local`.
3. Set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   Use the project's publishable key (or legacy anon key). Never put the service-role/secret key in a browser environment variable.

4. Start the app:

   ```bash
   npm run dev
   ```

5. Open http://localhost:3000.

## Supabase Auth redirect setup

In Supabase Dashboard → Authentication → URL Configuration:

- Site URL: `http://localhost:3000` for local testing
- Redirect URL: `http://localhost:3000/**`

After deploying, add the production Vercel URL and its redirect pattern.

In Google Cloud OAuth client settings, the authorized redirect URI must remain the Supabase callback URL shown in Authentication → Providers → Google.

## Poll publishing

The frontend intentionally shows the two planned poll cards:

- Poll a Washington (`washington`)
- Poll a Ezhuthachan (`ezhuthachan`)

The database currently keeps both polls as drafts because their real poll options have not yet been provided. Add at least two real options to each poll in Supabase, then publish it. The database blocks publishing a poll with fewer than two options.

## Security

- Browser uses only the Supabase publishable/anon key.
- Votes are submitted through the `submit_vote` RPC.
- Direct client writes to votes are not granted.
- One vote per user per poll is enforced by the database.
- Individual votes are not exposed; only aggregate results are returned.
