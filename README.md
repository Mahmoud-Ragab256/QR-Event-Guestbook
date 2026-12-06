# GatherNote

A QR event guestbook for collecting short notes, moderating them, and displaying approved memories on a live wall.

## Run locally

Use Node.js 22 and MongoDB. From the repository root:

1. Run `npm ci`.
2. Copy `.env.example` to `.env`. Set `SESSION_SECRET` to a random value of at least 32 characters. Generate one with `node -e "console.log(require('crypto').randomBytes(40).toString('hex'))"`.
3. Set `MONGODB_URI` to your database. The default local URI is `mongodb://127.0.0.1:27017/gathernote`.
4. Run `npm run dev`. Open http://localhost:3000.

Next serves the landing page and proxies the React Router application and Nest API through one origin. Vite uses port 5173 and Nest defaults to 4100. Use the port 3000 entry point for navigation and sign-in.

## QR links and production builds

Set `PUBLIC_URL` to the frontend origin before building. To scan from a phone, use an origin reachable from that phone. Localhost QR links open on the scanning device itself. Use HTTPS for deployed guestbooks and secure cookies. Set `NODE_ENV=production` for the deployed API. Enable `TRUST_PROXY=1` only behind one trusted reverse proxy.

Run `npm run typecheck` and `npm run build`. Run `npm start` for a local preview of the built frontend and API. The public URL must match the origin used by guests and hosts.

## Try it

- `/demo` is a self-contained guestbook. Its notes and demo approval controls use browser-local storage.
- `npm run seed` creates a separate local sample event at `/e/garden-party`. Repeat runs preserve edits. Its development-only host account is `demo@gathernote.local` with password `GatherDemo123!`.
- Register at `/register`, create an event, download its QR, and submit a guest note. Open Messages as the host to approve or revoke it. The visible wall refreshes every eight seconds.

## Verification

With the full application running, use a disposable development database for tests. Each run creates distinct host and event records.

- `npm test` exercises ownership, moderation visibility, concurrent retry deduplication, and closed submissions.
- `node tests/browser.mjs` drives installed Chrome on desktop and mobile-sized viewports, downloads and decodes the PNG, and verifies the host and guest journeys. Set `BROWSER_CHANNEL` or `TEST_URL` to override the defaults.
- `npm run seed` is optional. Tests create their own data.

## Source map

- `shared/base.css` defines the palette, typography, focus and reduced-motion rules.
- `client/src/ui.tsx` contains shared motion settings, feedback and request helpers.
- `landing/app/page.tsx` and `landing/app/landing.css` contain the public landing page.
- `client/src/guest.tsx` and `client/src/host.tsx` implement the guest and host journeys.
- `shared/contracts.ts`, `server/api.ts` and `server/models.ts` define validation, endpoints and database indexes.

## Social sign-in, shared memories and photo notes

Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET for a Google web application. Set FACEBOOK_CLIENT_ID and FACEBOOK_CLIENT_SECRET for a Meta app with Facebook Login. Register these exact callback URLs with the respective provider, substituting your PUBLIC_URL for the local origin when deployed:

- http://localhost:3000/api/auth/social/google/callback
- http://localhost:3000/api/auth/social/facebook/callback

Restart the API after configuring credentials. Accounts are identified by the provider and its user ID. An email already registered by a different method retains its original sign-in. Social accounts choose a username on their first notebook visit.

Write a personal memory with up to ten JPEG, PNG or WebP photos. Open Share memory to invite a username or create a reusable group QR. Each recipient decides independently, immediately or later from Invitations. Accepted memories appear under Shared memories; accepted letters appear under Notes to me. Previously delivered items remain in their original inbox. Photo files are resized and re-encoded, stored in MongoDB and served through authenticated routes.


## Mobile app

The Flutter companion for Android and iOS shares this backend. See [mobile setup](mobile/README.md) for device configuration, tests, and build commands.
