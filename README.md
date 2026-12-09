# BloomHer

BloomHer is an educational women's health monitoring prototype. It is not a diagnostic system and does not provide medical advice.

## Run locally

Requirements: Node.js 20+ and npm. MongoDB Community Server must be running locally or provide a reachable MongoDB URI. If MongoDB is installed without a Windows service, start it in a separate terminal with a data folder you own, for example:

```powershell
New-Item -ItemType Directory -Force C:\data\herhealth
mongod --dbpath C:\data\herhealth --bind_ip 127.0.0.1 --port 27017
```

Create `backend/.env` from `backend/.env.example` and replace `JWT_SECRET` with a random value at least 32 characters long. The assistant works in setup-only mode until you add an OpenAI API key to `OPENAI_API_KEY` in this backend-only file. Set `OPENAI_MODEL` only if you want a different supported model. Never place the key in frontend env files. In separate terminals from the project root:

For MongoDB Atlas, set `MONGODB_URI` in `backend/.env` to the Atlas **application** connection string, using a database user (not the Atlas website login) and a database name such as `bloomher`, for example `mongodb+srv://<db_username>:<url_encoded_password>@<cluster-host>/bloomher?retryWrites=true&w=majority`. Replace every placeholder; URL-encode reserved characters in the username or password. Add the backend machine's public IP to the Atlas project's IP access list. The backend already reads this variable through Mongoose; no frontend configuration is needed. Changing the URI selects the Atlas database and does not copy records from a previous local database. Keep the URI only in the ignored `backend/.env` file.

```sh
npm --prefix frontend install
npm --prefix backend install
npm run dev:backend
npm run dev:frontend
```

Open the Vite URL shown in the frontend terminal (usually http://localhost:5173). The backend listens on http://localhost:5001; verify it at `http://localhost:5001/api/health`.

The login, signup, and profile pages use the Express API. Registration and login set an HTTP-only session cookie. MongoDB stores account records and bcrypt password hashes; the frontend never receives password hashes.

Run the authentication integration checks after MongoDB is available:

```sh
npm --prefix backend run test:auth
npm --prefix backend run test:cycles
npm --prefix backend run test:symptoms
npm --prefix backend run test:assessments
npm --prefix backend run test:notifications
npm --prefix backend run test:profile
npm --prefix backend run test:ai
npm --prefix frontend run build
```

Cycle tracking is available at `/cycles` after signing in. API routes are `POST /api/cycles`, `GET /api/cycles`, `GET /api/cycles/:id`, `PUT /api/cycles/:id`, and `DELETE /api/cycles/:id`. Dates are stored as UTC date-only values and ownership always comes from the authenticated session. The personal average and next-period estimate appear after at least three period starts (two complete intervals); the estimate is labeled and not guaranteed.

Symptom tracking is available at `/symptoms` after signing in. Protected API routes under `/api/symptoms` support daily create-or-update, history, date filters, individual log read/update/delete, and date-ranged personal insights. Each account can save one log per date. A period context is attached only from that account's own cycle records; insights summarize saved entries and are not a diagnosis.

The PCOS/PCOD (also called PMOS) educational assessment is available at `/assessment` after signing in. Protected endpoints are `POST /api/assessments`, `GET /api/assessments`, `GET /api/assessments/:id`, and `DELETE /api/assessments/:id`. Each saved assessment snapshots that account's own cycle and symptom entries from the previous 12 months. The transparent findings describe submitted answers and tracked patterns; they do not create a risk score, probability, model prediction, diagnosis, or rule-out result. The summary links to the current [Monash/International PCOS Network guideline](https://www.monash.edu/medicine/mchri/pcos/guideline). Persistent concerns should be discussed with a healthcare professional.

Notifications are available at `/notifications` after signing in. Protected endpoints are `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`, `DELETE /api/notifications/:id`, `GET /api/notifications/preferences`, and `PUT /api/notifications/preferences`. Notification and preference records are scoped to the authenticated account. The API scheduler checks every minute and uses each account's saved IANA time zone and reminder time. Period estimates are scheduled only after two complete cycle intervals, are explicitly labeled as estimates, and future reminders are reconciled when cycle records change. In-app symptom and check-in reminders are deduplicated once per local date and appear when due. Browser-closed delivery is not enabled.

The advanced profile is available at `/profile`. It supports optional birth date/display name, a primary tracking goal, health summaries derived from existing records, shared reminder settings, rate-limited password changes, a JSON data export, and confirmed account deletion. Email changes are disabled because a verified email-change flow is not implemented. Password changes revoke existing JWT sessions. Account deletion requires the current password and the exact confirmation phrase `DELETE MY ACCOUNT`; it removes only that account's cycle, symptom, assessment, notification, preference, conversation, message, and user records. The API uses a MongoDB transaction where available and a locked, compensating deletion path for local standalone MongoDB.

The protected `/ai-assistant` page and `/api/ai` endpoints provide an educational chat assistant. `GET /api/ai/status` reports whether the backend key is configured. `GET /api/ai/model-status` checks whether the configured model is available to the backend project; it requires authentication, makes one OpenAI model lookup only when explicitly called, and returns sanitized errors. The default model is `gpt-6-luna`, supported by OpenAI's Responses API. Chat reports clear configuration, credential, model, quota, rate-limit, network, timeout, and provider errors without exposing the key or raw provider details. `POST /api/ai/chat` sends a user message through the server-side OpenAI Responses API only when `OPENAI_API_KEY` is present. It stores user and assistant messages in private MongoDB conversation history; `GET /api/ai/conversations`, `GET /api/ai/conversations/:id`, and `DELETE /api/ai/conversations/:id` manage that history. Replies are limited by request size, message count, output tokens, timeout, and rate limit. OpenAI response storage is disabled. Messages are sent to OpenAI for generation; personalized health context is off by default and requires an explicit opt-in on each request. The opt-in context contains summarized cycle intervals, symptom frequencies, and screening finding titles only; it excludes names, email addresses, notes, passwords, and authentication tokens. The chat is educational and must not be used for diagnosis or treatment.

## Development phases

1. Foundation: React/Vite landing page, Express health check, shared scripts and setup docs.
2. Authentication and database: MongoDB configuration, User model, secure sessions, validation, profile API and account pages.
3. Menstrual cycle tracking: protected period history, cycle estimates, calendar, and responsive UI.
4. Symptom tracking, dashboard summaries, and wellness resources.
5. PCOS/PCOD assessment: protected questionnaire and explainable evidence-informed findings, with model prediction unavailable until a validated model can be supported by an appropriate dataset and evaluation.
6. Privacy, accessibility, deployment readiness, and final end-to-end verification.
7. In-app period, symptom, and health check-in reminders; notification preferences and private inbox.
7.1. Advanced profile, health summaries, password security, data export, and account deletion.
8. Server-side AI health education assistant with private chat history and optional minimal health context.

Each phase will be reviewed before starting the next major phase.
