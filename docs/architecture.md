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

- Presentation tier decision: Keep React routes responsible for fetching and rendering their own API resource, with shared HTTP and formatting helpers in `octofit-tracker/frontend/src`. Use accessible loading, empty, and error states and do not duplicate API response logic in components.
- Logic tier decision: Keep Express route handlers thin and validate HTTP input before querying Mongoose. Use service functions for activity aggregation and workout recommendation logic so routes remain presentation-to-data adapters.
- Data tier decision: Enforce the required user, team, activity, and workout fields in Mongoose schemas. Seed stable, valid reference data that satisfies model validation and provides known IDs and email addresses for contract tests.
- Activity tracking approach: Validate `userId` and `teamId` before casts or writes; return a deliberate 4xx for malformed, missing, or unknown references and never let Mongoose cast errors become 500 responses. Create activities with the submitted `userId`, `teamId`, `type`, and `minutes`, set `points` equal to `minutes` for this exercise, and set `occurredAt` to the creation time. List and create endpoints return `{ activities: [...] }` and `{ activity: ... }`.
- Team management approach: Require `name` and `mascot`, default `members` to `[]`, and accept only well-formed IDs that reference existing users. Preserve submitted `name` and `mascot` and reject a missing name with `400`. List and create endpoints return `{ teams: [...] }` and `{ team: ... }`.
- Leaderboard approach: Aggregate only teams with activities by summing each team's activity `points`. Sort by descending `totalPoints`, then team name ascending to make ties deterministic, and assign a 1-based rank. Return `{ leaderboard: [...] }`.
- Workout suggestions approach: Match the requested email to a seeded user and prefer a workout whose `focus` matches the user's `fitnessGoal`; use recent activity type or focus as a fallback. Include a human-readable `reason`, return `{ suggestions: [...] }`, and return `404` for an unknown email.

### Implementation order

Implement the smallest vertical slices in this order:

1. Complete Mongoose validation and idempotent seed behavior in the data tier.
2. Add thin data service operations for teams and activities, including input validation and safe 4xx errors.
3. Add leaderboard aggregation and ranked results.
4. Add user-matched workout selection.
5. Complete the shared frontend API client and route pages, using the contract response shapes.
6. Verify data, API, frontend, and build commands in that order.

## Test plan

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Baseline: 4 of 5 tests fail because required Mongoose validation and seed behavior are incomplete.
  - Pass criterion: All 5 data contract tests pass.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Baseline: 4 of 4 tests fail because activity/team routes return `501`, leaderboard data is empty, and workout suggestions use the wrong fallback.
  - Pass criterion: All 4 API contract tests pass, including deliberate 4xx responses and exact team ranking.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Baseline: 15 of 15 tests fail because API rendering and loading, empty, and error states are incomplete.
  - Pass criterion: All 15 presentation contract tests pass, including the Mona workout request.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Run after data and API contracts pass.
  - Pass criterion: TypeScript builds successfully.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Run after presentation contracts pass.
  - Pass criterion: Vite builds successfully.
- Final verification:
  1. Re-run data, API, and frontend tests.
  2. Run both build commands.
  3. Start MongoDB `27017`, Express `8000`, and Vite `5173`, then confirm Vite serves the app and proxies browser `/api` requests to Express.
  4. The implementation is complete only if every test and build passes.
