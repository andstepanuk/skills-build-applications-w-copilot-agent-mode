# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Keep React routes responsible for fetching and rendering their own API resource, with shared HTTP and formatting helpers in `octofit-tracker/frontend/src/services`. Use accessible loading, empty, and error states and do not duplicate API response logic in components.
- Logic tier decision: Keep Express route handlers thin and validate HTTP input before querying Mongoose. Use service functions for activity aggregation and workout recommendation logic so routes remain presentation-to-data adapters.
- Data tier decision: Enforce the required user, team, activity, and workout fields in Mongoose schemas. Seed stable, valid reference data that satisfies model validation and provides known IDs and email addresses for contract tests.
- Activity tracking approach: Validate `userId` and `teamId` before casts or writes, return a deliberate 4xx for missing or unknown references, create activities with computed `points` and `occurredAt`, and expose list and create endpoints.
- Team management approach: Require `name` and `mascot`, preserve submitted `name` and `mascot`, and default `members` to an array that is populated only with valid user references. Reject missing names with `400`.
- Leaderboard approach: Aggregate activity `points` by team, sort totals highest first, include teams with no points if appropriate, and assign a 1-based rank in the returned leaderboard.
- Workout suggestions approach: Match the requested email to the seeded user, derive the first suggestion from that user's goal or recent activity pattern, and return a deliberate 4xx for an unknown email.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Baseline: 4 of 5 tests fail; Mongoose validation is missing required user, team, activity, and workout fields.
  - Pass criterion: All 5 data contract tests pass.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Baseline: 4 of 4 tests fail; activity/team routes are unfinished (`501`), leaderboard data is empty, and workout suggestions use the wrong fallback.
  - Pass criterion: All 4 API contract tests pass for activity, team, leaderboard, and workout behavior.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Baseline: 15 of 15 tests fail; API rendering and accessible loading, empty, and error states are incomplete.
  - Pass criterion: All 15 presentation contract tests pass.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Run after data and API contracts pass.
  - Pass criterion: TypeScript builds successfully.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Run after presentation contracts pass.
  - Pass criterion: Vite builds successfully.
- Final verification: Re-run data, API, and frontend tests, then both build commands. The implementation is complete only if every command passes.
