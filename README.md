# DevPulse

### Internal Tech Issue & Feature Tracker API

DevPulse is a RESTful backend for tracking bugs and feature requests across a development team. Built with Node.js, Express, TypeScript, PostgreSQL, and JWT authentication, it provides role-aware workflows, strict input validation, and predictable API responses.

[![Node.js](https://img.shields.io/badge/Node.js-24_LTS-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

---

## Table of Contents

- [Why DevPulse](#why-devpulse)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Database](#database)
- [Authentication](#authentication)
- [API Reference](#api-reference)
- [Response Format](#response-format)
- [Testing](#testing)
- [Available Scripts](#available-scripts)
- [Security Notes](#security-notes)

---

## Why DevPulse

DevPulse focuses on practical backend fundamentals:

- **Clear domain boundaries** for authentication and issue management
- **Parameterized raw SQL** with `pg.Pool`; no ORM abstraction
- **Application-assembled relationships** instead of SQL `JOIN` statements
- **JWT-based access control** for protected operations
- **Contributor and maintainer workflows** with explicit permission rules
- **Centralized validation and error handling** for consistent clients

## Features

- User signup and login
- bcrypt password hashing
- Stateless JWT authentication
- Contributor and maintainer roles
- Bug and feature-request creation
- Public issue listing and issue details
- Sorting and filtering for issue collections
- Ownership-aware updates
- Maintainer-only issue deletion
- Maintainer workflow-status management
- Standardized success and error payloads
- CORS and JSON request support
- Health and root status endpoints
- In-memory API verification suite

---

## Tech Stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js 24 LTS |
| Language | TypeScript 5 |
| Web framework | Express 4 |
| Database | PostgreSQL |
| Data access | `pg` with connection pooling and parameterized SQL |
| Authentication | JSON Web Tokens (`jsonwebtoken`) |
| Password security | bcrypt |
| Validation | Zod |
| HTTP statuses | `http-status-codes` |
| Testing | Supertest + `pg-mem` |

---

## Project Structure

```text
src/
├── config/
│   ├── database.ts       # PostgreSQL connection pool
│   ├── environment.ts    # Environment configuration
│   └── initDb.ts         # Table initialization
├── middleware/
│   ├── auth.ts           # Authentication and role authorization
│   ├── errorHandler.ts   # Centralized error handling
│   └── validate.ts       # Zod request validation
├── modules/
│   ├── auth/             # Signup and login
│   └── issues/           # Issue CRUD and query logic
├── utils/
│   ├── appError.ts
│   ├── jwt.ts
│   ├── password.ts
│   └── response.ts
├── app.ts                # Express app and route mounting
└── server.ts             # HTTP server entry point
tests/
└── api.test.ts           # API verification suite
```

---

## Quick Start

### Prerequisites

- Node.js 24 LTS or newer
- npm
- PostgreSQL 13 or newer

### 1. Install dependencies

```bash
npm install
```

### 2. Configure the environment

Create a `.env` file in the project root:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://username:password@localhost:5432/devpulse
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
```

### 3. Initialize PostgreSQL

```bash
npm run db:init
```

### 4. Start the server

```bash
# Development with file watching
npm run dev

# Or compile and run production output
npm run build
npm start
```

The API will be available at `http://localhost:5000` by default.

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | HTTP server port |
| `NODE_ENV` | No | `development` | Runtime environment |
| `DATABASE_URL` | No | Local PostgreSQL URL | PostgreSQL connection string |
| `JWT_SECRET` | Recommended in all environments | Development fallback secret | Secret used to sign and verify JWTs |
| `JWT_EXPIRES_IN` | No | `7d` | Token lifetime, such as `1h`, `24h`, or `7d` |

> Never commit real credentials or a production JWT secret. Use environment-specific secrets and rotate them when they may have been exposed.

---

## Database

The initialization script creates two tables. The schema intentionally stores `reporter_id` without an enforced foreign-key relationship.

### `users`

```sql
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'contributor'
    CHECK (role IN ('contributor', 'maintainer')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### `issues`

```sql
CREATE TABLE IF NOT EXISTS issues (
  id SERIAL PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  type VARCHAR(20) NOT NULL
    CHECK (type IN ('bug', 'feature_request')),
  status VARCHAR(20) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'resolved')),
  reporter_id INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

Issue collections and individual issue lookups fetch issue rows in one parameterized query, then fetch matching reporter data in a separate parameterized query. The application combines these results, with no SQL `JOIN` statements.

---

## Authentication

### Authorization Header

Protected endpoints accept either of these formats:

```http
Authorization: <JWT_TOKEN>
Authorization: Bearer <JWT_TOKEN>
```

### Roles

| Permission | Contributor | Maintainer |
| --- | :---: | :---: |
| Sign up and log in | Yes | Yes |
| Create an issue | Yes | Yes |
| View issues | Yes | Yes |
| Update own open issue | Yes | — |
| Update any issue | — | Yes |
| Change workflow status | — | Yes |
| Delete any issue | — | Yes |

The signup endpoint accepts an optional `role` field. In a production deployment, this may need to be restricted or provisioned through an administrator-only flow.

---

## API Reference

Base URL:

```text
http://localhost:5000
```

### Service Status

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | API status and version |
| `GET` | `/health` | Public | Health check with server timestamp |

### Authentication

#### Sign up

```http
POST /api/auth/signup
Content-Type: application/json
```

```json
{
  "name": "John Doe",
  "email": "john.doe@devpulse.com",
  "password": "securePassword123",
  "role": "contributor"
}
```

- `name`: required, non-empty
- `email`: required, valid email, stored in lowercase
- `password`: required, at least 6 characters
- `role`: optional; `contributor` or `maintainer`; defaults to `contributor`

#### Log in

```http
POST /api/auth/login
Content-Type: application/json
```

```json
{
  "email": "john.doe@devpulse.com",
  "password": "securePassword123"
}
```

The response contains a JWT and the authenticated user's public profile.

### Issues

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/issues` | Authenticated | Create an issue |
| `GET` | `/api/issues` | Public | List issues |
| `GET` | `/api/issues/:id` | Public | Get one issue |
| `PATCH` | `/api/issues/:id` | Authenticated | Update an issue |
| `DELETE` | `/api/issues/:id` | Maintainer | Permanently delete an issue |

#### Create an issue

```http
POST /api/issues
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

```json
{
  "title": "Database connection timeout under load",
  "description": "The pool exhausts after 50 concurrent queries and starts returning 500 responses.",
  "type": "bug"
}
```

- `title`: 1–150 characters
- `description`: at least 20 characters
- `type`: `bug` or `feature_request`
- New issues always start with `status: "open"`

#### List issues

```http
GET /api/issues?sort=newest&type=bug&status=open
```

| Query parameter | Allowed values | Default | Description |
| --- | --- | --- | --- |
| `sort` | `newest`, `oldest` | `newest` | Sort by `created_at`, with `id` as a tie-breaker |
| `type` | `bug`, `feature_request` | — | Filter by issue type |
| `status` | `open`, `in_progress`, `resolved` | — | Filter by workflow status |

#### Get an issue

```http
GET /api/issues/45
```

#### Update an issue

```http
PATCH /api/issues/45
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

```json
{
  "title": "Database pool exhaustion fix",
  "description": "Updated reproduction and investigation notes.",
  "type": "bug",
  "status": "in_progress"
}
```

Only provided fields are updated. The `status` field is maintainer-only.

Contributors may update only issues they report, and only while the issue remains `open`. Maintainers may update any issue and change its workflow status.

#### Delete an issue

```http
DELETE /api/issues/45
Authorization: Bearer <MAINTAINER_JWT_TOKEN>
```

---

## Example Workflow

```bash
# 1. Register a contributor
curl -X POST http://localhost:5000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john.doe@devpulse.com",
    "password": "securePassword123",
    "role": "contributor"
  }'

# 2. Log in and save the token
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john.doe@devpulse.com",
    "password": "securePassword123"
  }'

# 3. Create an issue
curl -X POST http://localhost:5000/api/issues \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Database connection timeout under load",
    "description": "The pool exhausts after 50 concurrent queries and starts returning 500 responses.",
    "type": "bug"
  }'

# 4. Filter open bug reports
curl "http://localhost:5000/api/issues?sort=newest&type=bug&status=open"
```

---

## Response Format

### Success

```json
{
  "success": true,
  "message": "Issue created successfully",
  "data": {}
}
```

The `data` field is omitted for operations that do not return a resource.

### Error

```json
{
  "success": false,
  "message": "Validation error",
  "errors": "description: Description must be at least 20 characters long"
}
```

### HTTP Statuses

| Status | Meaning |
| --- | --- |
| `200 OK` | Request completed successfully |
| `201 Created` | User or issue created |
| `400 Bad Request` | Invalid input or duplicate resource |
| `401 Unauthorized` | Missing, invalid, or expired authentication |
| `403 Forbidden` | Authenticated but not permitted |
| `404 Not Found` | Route or resource does not exist |
| `409 Conflict` | Contributor workflow rule conflict |
| `500 Internal Server Error` | Unexpected server or database failure |

---

## Testing

Run the API verification suite:

```bash
npm test
```

The suite uses `pg-mem` and Supertest to verify the API against an isolated in-memory PostgreSQL-compatible database. It covers registration, login, issue CRUD operations, filtering, role permissions, validation, and error responses.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server with `tsx` watch mode |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server |
| `npm run db:init` | Create the `users` and `issues` tables |
| `npm test` | Run the API verification suite |

---

## Security Notes

- Passwords are hashed before storage and never included in API responses.
- JWT claims contain user identity and role information.
- Database values are passed through parameterized SQL placeholders.
- Zod validates request bodies and issue query parameters.
- Do not use the development JWT fallback secret in production.
- The public signup role field should be restricted in a production deployment if only administrators may create maintainers.
