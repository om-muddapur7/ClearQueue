# ClearQueue — Request approval workspace

[Live application](https://clear-queue-alpha.vercel.app/) · [Watch the hosted walkthrough](https://clear-queue-alpha.vercel.app/clearqueue-demo.webm)

ClearQueue is a full-stack approval application based on the assignment PRD. The supplied [Relay reference](https://github.com/Chandanbh07/Relay) informed the initial workflow and API architecture. This version has a new interface, request metadata, editable drafts, deadline tracking, an interactive workflow board, reporting, and CSV export.

## Run locally

Use Node.js 24 and npm from this folder (the folder containing `package.json`).

```sh
npm ci
npm run dev
```

Visit http://localhost:3000. Choose Maya Chen (Creator) or Leo Park (Reviewer). Demo workspaces start with fictional requests and are isolated by browser session. You can switch roles from the sidebar. In-memory data resets when the server restarts.

## Features

- **Overview:** live request metrics, recent requests, and an urgency-ranked pending queue.
- **Requests:** full list with text search, status, priority and category filters, and sort options for newest, deadline and priority.
- **Workflow board:** status columns with clickable request cards.
- **Insights:** approval percentage, average decision time, overdue open requests, status distribution and category volume.
- **Draft editor:** owner can update the title, description, priority, category and optional due date while the request is a draft. Edits appear in its activity history.
- **Decision history:** authenticated reviewers approve/reject submitted requests with an optional decision note. Creators can cancel Draft or Submitted requests.
- **CSV export:** export the current filtered results. Cells that could execute spreadsheet formulas are escaped.
- **Quick fill:** paste notes to suggest the title and description, then review them before saving.

## Status workflow

| Starting state | Role | Action | Next state |
| --- | --- | --- | --- |
| Draft | Owner (Creator) | Edit | Draft |
| Draft | Owner (Creator) | Submit | Submitted |
| Draft or Submitted | Owner (Creator) | Cancel | Cancelled |
| Submitted | Reviewer | Approve | Approved |
| Submitted | Reviewer | Reject | Rejected |

Approved, Rejected, and Cancelled requests are terminal. Rejection closes the request. Reviewers cannot access private drafts. Default metadata for requests created through older API clients is Normal priority, Other category, and no deadline. Only the owner can edit a draft. Deadline flags apply to open requests and are based on the local calendar date.

## API

All requests use JSON and retain the signed session cookie. The endpoint is `/api/requests`.

| Method | Purpose / body |
| --- | --- |
| PUT | Sign in with `account` (`maya` or `leo`) and `password` (empty for demo) |
| GET | Retrieve the current identity and visible requests |
| POST | Create a draft with required `title`, `description`, optional `priority`, `category`, `dueDate` (YYYY-MM-DD or null) |
| POST ?extract | Fill draft fields from `notes` without saving |
| PATCH | Transition with `id`, `action` (Submit, Cancel, Approve, Reject), and optional `note` |
| PATCH | Edit a draft with `id`, `action: "Edit"`, `revision` (current history length), and `fields` (draft payload) |
| DELETE | Sign out with an empty JSON object |

The API validates payloads with Zod, checks roles and current state on the server, and returns structured errors with HTTP status codes. Revision-guarded writes prevent stale draft changes and conflicting transitions. Business rules live in `lib/workflow.ts`, and storage lives in `lib/store.ts`.

## Storage and configuration

A default local checkout requires no configuration. For optional PostgreSQL persistence, run `schema.sql` in a dedicated database to create or migrate the schema and configure `.env.local` with `DATABASE_URL`, `SESSION_SECRET`, `CREATOR_PASSWORD` and `REVIEWER_PASSWORD`. See `.env.example`. The demo can also use the original managed PostgreSQL configuration. In-memory workspaces are limited to 100 records. The optional configured Transformers.js model remains available for note extraction. Local unconfigured development uses the first sentence without downloading model weights.

## Verification

```sh
npm test
npm run build
node smoke.mjs
```

The smoke test starts its own production server on port 3133. See `VERIFICATION.md` for the checks exercised on this version. Production deployment would require managed authentication and a review of the optional model dependency's audit findings.

## Working demo

![ClearQueue dashboard](public/dashboard.png)

[Watch the working walkthrough](public/clearqueue-demo.webm).
