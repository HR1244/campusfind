# CampusFind

CampusFind is a college lost and found portal built for a seventh-semester B.Tech Computer Science group project. It gives students one place to report missing or found belongings, find matching reports, and arrange a return through a private claim.

## Problem and objectives

Campus belongings often end up at different desks, buildings, or student groups. Reports can be hard to search, and owners may have to share contact information in public to get a response. CampusFind centralizes reports, makes items searchable, and lets the finder check details supplied by the claimant. The campus administrator can monitor activity, remove inappropriate posts, and manage student accounts.

## Features

- **Visitors** can browse listings, search by keyword, filter by category, type, campus location, item date, and status, and sort by date or title.
- **Students** register with a college-domain email and roll number. They can upload a photo, create or edit a report, submit a private claim, review incoming claims, and record recovery.
- **Finders** can accept or reject a claim and add an optional pickup note. Completing a handoff also marks the report as recovered. Reports can also be marked recovered directly from My reports.
- **Administrators** can view account, item, and claim tables, remove student accounts or reports, and view charts by category and claim status.
- **In-app notifications** cover new claims, acceptances, rejections, and recoveries. The notification badge refreshes periodically and when the browser regains focus.

## Technology stack

| Layer | Tools |
| --- | --- |
| Browser | React, Vite, Tailwind CSS, React Router, Axios, Lucide React |
| API | Node.js, Express, JWT, bcrypt, Multer, Helmet |
| Data | MongoDB replica set or Atlas and Mongoose |
| Images | Local filesystem by default and optional Cloudinary |
| Verification | Node test runner with a real MongoDB replica set, browser, Postman |

## Architecture

```mermaid
flowchart LR
    Browser["Student or admin browser"] --> React["React and React Router"]
    React -->|"Axios HTTPS requests"| API["Express routes and middleware"]
    API --> Controllers["Controllers and services"]
    Controllers -->|"Mongoose queries and transactions"| Mongo[("MongoDB")]
    Controllers -->|"Multer and image storage"| Photos["Local files or Cloudinary"]
```

| Directory | Responsibility |
| --- | --- |
| `frontend/src/components` and `layouts` | Reusable UI and page shells |
| `frontend/src/pages` | Public, student, and administrator views |
| `frontend/src/context` and `services` | Session, notifications, feedback, and HTTP requests |
| `backend/src/routes` and `middleware` | Endpoint definitions, authorization, and HTTP errors |
| `backend/src/controllers` and `services` | Report, claim, recovery, and image behavior |
| `backend/src/models` and `config` | Schemas, database connection, and settings |
| `backend/scripts` and `test` | Local database launcher, seed, admin setup, and integration tests |

### Data model

| Collection | Main fields and constraints |
| --- | --- |
| Users | `_id`, name, unique email, unique rollNumber, passwordHash, role, createdAt, session IDs with expiry |
| Items | `_id`, userId, title, description, category, type, imageUrl, location, itemDate, status, createdAt, updatedAt, optional acceptedClaimId |
| Claims | `_id`, itemId, claimantId, message, ownershipProof, identifyingCharacteristics, optional handoffNote, status, createdAt, updatedAt |
| Notifications | `_id`, userId, message, isRead, createdAt |

A user can own many reports, submit many claims, and receive many notifications. A report can receive many claims, with one claim per claimant and at most one accepted claim. The claim index enforces uniqueness on `(itemId, claimantId)`. Reports use `open` and `recovered`. Claims start as `pending` and can become `accepted`, `rejected`, or `completed`. Completing an accepted claim changes the claim and report in the same transaction. See the [college project report](docs/PROJECT_REPORT.md) for the ER, use case, data flow, and architecture diagrams.

## Local setup

### 1. Install Node.js and dependencies

Install Node.js 24 LTS, open the project in VS Code, then run these commands at the repository root. Node.js 22.12 or later in the 22.x line is also supported by the package manifests. [Node.js downloads](https://nodejs.org/en/download)

```sh
node --version
npm --version
npm --prefix backend ci
npm --prefix frontend ci
```

### 2. Configure the backend

On Windows PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

On macOS or Linux, use `cp backend/.env.example backend/.env` and run the same Node command. Set the generated value as `JWT_SECRET` in `backend/.env`. The local Vite proxy supplies the frontend API URL, so the frontend environment file is optional.

| Backend variable | Purpose |
| --- | --- |
| `PORT` | API port, defaults to `4000`. Vite's local proxy targets this port. |
| `MONGODB_URI` | Local replica-set URI or Atlas driver connection string. |
| `JWT_SECRET` | Required random signing secret, at least 32 characters. |
| `COLLEGE_EMAIL_DOMAINS` | Comma-separated allowed domains. Defaults to `campus.edu`; the seed uses the first configured domain. |
| `CLIENT_ORIGINS` | Comma-separated permitted browser origins with scheme and optional port, without trailing slash. |
| `TRUST_PROXY_HOPS` | Trusted proxy-hop count. Use `0` when connecting directly to Express. Match the actual proxy topology in production. |
| `UPLOAD_DIR` | Local photo folder relative to the backend or an absolute mount path. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional credentials for persistent photo storage. Set all three together. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_ROLL_NUMBER` | Used by `admin:create`. Name and roll number are optional. |

`VITE_API_URL` is the frontend's public backend origin. Set it before building the production frontend. Values with an optional ending `/api` are also accepted.

### 3. Start or connect MongoDB

**Bundled development launcher.** Open one terminal at the project root and keep this command running. The first launch downloads a MongoDB binary. Data is kept in `backend/.mongo-data` and the binary is cached under `backend/.cache`. The launcher uses the MongoDB Windows x64 binary on Windows on Arm. [MongoDB Community downloads](https://www.mongodb.com/try/download/community)

```sh
npm --prefix backend run db:local
```

**Existing local MongoDB.** Start a dedicated, loopback-bound replica set. A standard standalone MongoDB service must be stopped or moved before using the same port. Create a data directory first, then run:

```sh
mongod --dbpath ./campusfind-mongo-data --bind_ip 127.0.0.1 --port 27017 --replSet campusfind
```

In a separate terminal, initialize the set once and wait for a primary. This is a single-node development configuration. [MongoDB replica-set setup](https://www.mongodb.com/docs/manual/tutorial/deploy-replica-set/)

```sh
mongosh --host 127.0.0.1 --port 27017 --eval "rs.initiate({_id:'campusfind',members:[{_id:0,host:'localhost:27017'}]})"
```

**MongoDB Atlas.** Create a cluster and a database user with read/write access to the `campusfind` database. Add your development machine's outbound IP to **Network Access**. Under **Connect → Drivers**, copy the Node.js URI and use the `campusfind` database path. URL-encode special characters in the database password. Set `MONGODB_URI` and skip the local launcher. [Atlas connection and network access](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)

### 4. Add the demo records and run the app

Run the seed once, then leave the backend running. In a separate terminal, launch the frontend.

```sh
npm --prefix backend run seed
npm --prefix backend run dev
```

```sh
npm --prefix frontend run dev
```

Open [CampusFind on localhost](http://localhost:5173). [API health check](http://localhost:4000/api/health)

| Account | Email | Password |
| --- | --- | --- |
| Administrator | `admin@campus.edu` | `CampusDemo!24` |
| Finder for the sample key claim | `student2@campus.edu` | `CampusDemo!24` |
| Claimant for the sample key claim | `student1@campus.edu` | `CampusDemo!24` |
| Additional students | `student3@campus.edu`, `student4@campus.edu`, `student5@campus.edu` | `CampusDemo!24` |

The seed contains 22 reports, four claims, and four notifications. It inserts missing records using fixed IDs and preserves existing records on reruns. Use these credentials only with an isolated demo database. For a quick viva demo, open two browser tabs, sign in as the finder and claimant, approve the sample claim for **Keys with black fob**, add a pickup note, then mark it returned. The claimant can refresh Claim requests or Notifications to see the change.

## API reference

Base URL for local development is `http://localhost:4000/api`. Protected requests use the `Authorization: Bearer <token>` header. Ordinary bodies use JSON. Report creation and editing accept JSON without a photo or `multipart/form-data` with an optional field named `image`.

| Method | Path | Access | Input or result |
| --- | --- | --- | --- |
| GET | `/health` | Public | API readiness |
| POST | `/auth/register` | Public | name, email, rollNumber, password. Returns token and user. |
| POST | `/auth/login` | Public | email, password. Returns token and user. |
| GET | `/auth/me` | Signed in | Current account |
| POST | `/auth/logout` | Signed in | Revokes current session |
| GET | `/items` | Public | Paginated `items`, `total`, `page`, and `pages` |
| GET | `/items/stats` | Public | Lost, found, and recovered counts |
| GET | `/items/mine` | Student | Own reports |
| GET | `/items/:id` | Public | Report details and its claim availability |
| POST | `/items` | Student | title, description, category, type, location, itemDate, optional image |
| PUT | `/items/:id` | Reporter | Same fields as creation. Omit image to retain the current photo. |
| PATCH | `/items/:id/recover` | Reporter | Close the report as recovered |
| DELETE | `/items/:id` | Reporter | Remove the report and linked claims |
| POST | `/claims` | Student | itemId, message, ownershipProof, identifyingCharacteristics |
| GET | `/claims/my-claims` | Student | Claims submitted by the account |
| GET | `/claims/received` | Student | Claims on the account's reports |
| PATCH | `/claims/:id/status` | Finder | status accepted, rejected or completed. Optional handoffNote on acceptance. |
| GET | `/notifications` | Signed in | Notifications and unread count |
| PATCH | `/notifications/:id/read` | Recipient | Mark one notification read |
| GET | `/admin/stats` | Administrator | Counts and category/status chart groups |
| GET | `/admin/users` | Administrator | Account list |
| DELETE | `/admin/users/:id` | Administrator | Remove a student and their associated data |
| GET | `/admin/items` | Administrator | Report list |
| DELETE | `/admin/items/:id` | Administrator | Remove a report and linked claims |
| GET | `/admin/claims` | Administrator | Claim monitoring list |

`GET /items` supports `q`, `type=lost|found`, `category`, `location`, `status=open|recovered`, `from` and `to` as inclusive `YYYY-MM-DD` item dates, `sort=newest|oldest|name`, `page`, and `limit` (1–48). Report `itemDate` also uses `YYYY-MM-DD`. New records return `201`, deletes and logout return `204`, and ordinary reads and updates return `200`. Errors include a `message` and use `400` for validation, `401` for authentication, `403` for access denial, `404` for missing records, `409` for conflicts, and `429` for authentication rate limits.

## Testing

```sh
npm --prefix backend test
npm --prefix frontend run build
```

The integration tests launch an isolated replica set by default. To reuse a running development replica set and skip the second MongoDB process, set `TEST_MONGODB_URI` to its URI before running the tests. The test suite creates and removes a randomly named database and uses a separate temporary upload folder. Point it at a development server with permission to create and drop this temporary database.

In Postman, send `POST /auth/login` with the email and password for a demo account and copy the returned token into the Authorization tab as a Bearer token. Try `GET /auth/me`, then `GET /items?type=found&location=library`. To verify uploads, use **Body → form-data** on `POST /items`, include the six report fields from the API table, and set `image` to **File**. Use two student tokens for claim submission and finder review. See the [test cases and expected results](docs/PROJECT_REPORT.md#testing-methodology-and-test-cases).

## Deploy on Atlas, Render, and Vercel

1. **Create the production database in Atlas.** Create a separate cluster or database from your demo environment. Add a database user scoped to `campusfind`. Add the Render service's outbound IP ranges in the Atlas project. Copy the driver URI with its database name and encoded password. [Atlas network access](https://www.mongodb.com/docs/atlas/security/add-ip-address-to-list/) · [Render outbound IP addresses](https://render.com/docs/outbound-ip-addresses)
2. **Create a Render Web Service.** Connect the project repository, use **Node** and root directory `backend`, enter `npm ci --omit=dev` as the build command and `npm start` as the start command. Select Node 24 using `NODE_VERSION` and set the health check to `/api/health`. Add `NODE_ENV=production`, `MONGODB_URI`, a new `JWT_SECRET`, the actual `COLLEGE_EMAIL_DOMAINS`, and `TRUST_PROXY_HOPS` for the service's proxy chain. Set the initial `CLIENT_ORIGINS` to your planned frontend origin. Let Render supply `PORT`. [Render Express deployment](https://render.com/docs/deploy-node-express-app) · [Render Node version](https://render.com/docs/node-version)
3. **Create the production administrator.** From a terminal with the production database URI and matching backend configuration, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` as environment variables, then run `npm --prefix backend run admin:create`. The password must contain at least 12 characters and fit within bcrypt's 72-byte limit. Unset the temporary administrator variables afterward.
4. **Create the Vercel frontend project.** Import the same repository, choose **Vite**, and set the root directory to `frontend`. Use `npm ci` for install, `npm run build` for build, and `dist` for output. Set `VITE_API_URL` to the HTTPS Render origin and deploy. The included `vercel.json` serves React Router URLs on direct visits. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
5. **Connect the deployed origins.** Update Render's `CLIENT_ORIGINS` with the exact Vercel production HTTPS origin and any explicitly permitted preview origin. Redeploy as needed, check the API health endpoint, open a deep link, then verify sign-in, a report upload, and a claim across two test accounts.
6. **Persist production images.** For Cloudinary, set the three backend Cloudinary variables before accepting uploads. Newly uploaded pictures will use Cloudinary. Alternatively, attach a persistent Render disk and set `UPLOAD_DIR` to a folder inside its mounted path. Render's default filesystem is ephemeral, so disk-less local uploads will be lost when the instance is replaced. [Cloudinary Node image uploads](https://cloudinary.com/documentation/node_image_and_video_upload) · [Render persistent disks](https://render.com/docs/disks)

## Limitations and future scope

Registration checks the allowed domain and uniqueness of the roll number. A campus mail verification or SSO integration could also verify control of the address and confirm enrollment. Notifications use periodic HTTP requests. Handoffs are arranged through a claim and an optional pickup note. Keyword search uses escaped literal matches, and account and moderation lists fit a small campus deployment. Future enhancements include password reset, campus SSO, report moderation history, fuzzy matching, and paginated administration lists.

Public report descriptions and photos are supplied by students, so the report form asks them to avoid contact details and private identifiers. Larger deployments can add metadata stripping, deeper image decoding and moderation, and an image cleanup job for storage failures after a database change.

## Project material

- [Implementation plan](docs/IMPLEMENTATION.md)
- [College project report, diagrams, and test cases](docs/PROJECT_REPORT.md)
- [30 viva questions and answers](docs/VIVA.md)
- [Demo image sources and generation prompts](docs/ASSETS.md)
