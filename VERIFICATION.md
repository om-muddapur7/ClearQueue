# ClearQueue verification

Verified on 18 December 2026 using Node.js 24 and Next.js 16.5.3, in the extracted project at `E:\Codex\Relay-full-project\Relay`.

## Build and backend

- `npm test`: 41 workflow unit tests passed.
- `npm run build`: production compilation, TypeScript and route generation succeeded.
- `node smoke.mjs`: production API checks passed for sign-in, Zod validation, all five workflow states, role and ownership enforcement, private draft visibility, decision notes, workspace isolation, and sign-out.
- Expanded smoke checks cover invalid priorities and dates, persisted draft metadata, an edit history event, stale revisions, reviewer edit denial, and edit denial after submission.

## Scope and assumptions

The independent checks use in-memory storage and the application's local notes parser. PostgreSQL storage, schema migration and the optional configured ML extraction path remain supported but were not tested against a live database or model in this session. The original optional ML dependency tree had three high-severity audit findings; no major dependency upgrade was performed. The demo uses fictional accounts and data and is intended for local evaluation.

## Browser checks

- Desktop Chrome walkthrough passed: role login, overview, category/priority/deadline, draft editing, submission, workflow board, reviewer approval with a decision note, insights, search, filters and CSV download.
- Mobile viewport at 390 by 844 CSS pixels displayed the dashboard without horizontal document overflow.
- The working recording is in public/clearqueue-demo.webm.

## Vercel deployment verification

- Production domain: https://clear-queue-alpha.vercel.app/
- Hosted API verification succeeded for creator login, creation, submission, reviewer login, approval, and creator retrieval of the approved state.
- The hosted walkthrough returned HTTP 200 and matched the source video byte-for-byte by SHA-256. GitHub also serves the public video.
- Hosted demo mode uses in-memory storage, so idle serverless instances or redeployments can reset sample requests.
