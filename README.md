# DevPulse – Internal Tech Issue & Feature Tracker (Backend API)

A robust, secure, and production-ready RESTful backend API built with **Node.js LTS**, **Express.js**, **TypeScript**, and **PostgreSQL** using native raw SQL queries (`pg.Pool`), custom JWT authentication, and role-based access control.

---

## 🛠️ Technology Stack

| Component | Technology | Description |
| --- | --- | --- |
| **Runtime** | Node.js (v24 LTS) | High-performance asynchronous JavaScript runtime |
| **Language** | TypeScript (v5.x) | Strictly typed, maintainable enterprise architecture |
| **Framework** | Express.js (v4.x) | Lightweight and modular web server framework |
| **Database** | PostgreSQL | Native `pg` driver using connection pooling |
| **SQL Architecture** | Raw SQL (`pool.query`) | Direct parameterized queries, **no ORMs or SQL JOINs** |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`) | Standard token-based stateless authentication |
| **Security & Hashing**| `bcrypt` | Salted password hashing (10 salt rounds) |
| **Input Validation** | `zod` | Strict request schema validation |
| **Status Codes** | `http-status-codes` | Semantic and standard HTTP status handling |

---

## 👥 User Roles & Access Control

DevPulse supports two distinct roles:

- **`contributor`**:
  - Register and authenticate (login).
  - Create new bug reports and feature requests.
  - View all issues (with filtering and sorting).
  - View individual issue details.
  - Update own submitted issues **only while they remain in `open` status**.
- **`maintainer`**:
  - All `contributor` permissions.
  - Update any issue across the entire system.
  - Change issue workflow statuses (`open` → `in_progress` → `resolved`).
  - Permanently delete any issue.

---

## 🗄️ Database Schema Design

### 1. `users` Table
Stores registered team members and authentication credentials.

```sql
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'contributor' CHECK (role IN ('contributor', 'maintainer')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 2. `issues` Table
Stores reported bugs and feature requests.

```sql
CREATE TABLE IF NOT EXISTS issues (
  id SERIAL PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('bug', 'feature_request')),
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  reporter_id INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

*Note: In accordance with the specification, relationships between `issues` and `users` are validated and aggregated purely within application logic using independent raw SQL queries, completely eliminating the use of SQL `JOIN` statements.*

---

## 🌐 API Endpoints Specification

Base URL (Local): `http://localhost:5000`

### 1. User Registration
- **Endpoint:** `POST /api/auth/signup`
- **Access:** Public
- **Request Body:**
```json
{
  "name": "John Doe",
  "email": "john.doe@devpulse.com",
  "password": "securePassword123",
  "role": "contributor"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "John Doe",
    "email": "john.doe@devpulse.com",
    "role": "contributor",
    "created_at": "2026-01-20T09:00:00.000Z",
    "updated_at": "2026-01-20T09:00:00.000Z"
  }
}
```

---

### 2. User Login
- **Endpoint:** `POST /api/auth/login`
- **Access:** Public
- **Request Body:**
```json
{
  "email": "john.doe@devpulse.com",
  "password": "securePassword123"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "name": "John Doe",
      "email": "john.doe@devpulse.com",
      "role": "contributor",
      "created_at": "2026-01-20T09:00:00.000Z",
      "updated_at": "2026-01-20T09:00:00.000Z"
    }
  }
}
```

---

### 3. Create Issue
- **Endpoint:** `POST /api/issues`
- **Access:** Authenticated (`contributor`, `maintainer`)
- **Headers:** `Authorization: <JWT_TOKEN>`
- **Request Body:**
```json
{
  "title": "Database connection timeout under load",
  "description": "Pool exhausts after 50+ concurrent queries, causing 500 errors",
  "type": "bug"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "message": "Issue created successfully",
  "data": {
    "id": 45,
    "title": "Database connection timeout under load",
    "description": "Pool exhausts after 50+ concurrent queries, causing 500 errors",
    "type": "bug",
    "status": "open",
    "reporter_id": 1,
    "created_at": "2026-01-20T10:30:00.000Z",
    "updated_at": "2026-01-20T10:30:00.000Z"
  }
}
```

---

### 4. Get All Issues (The Query Challenge 🚀)
- **Endpoint:** `GET /api/issues`
- **Access:** Public
- **Query Parameters:**
  - `sort`: `newest` (default) or `oldest`
  - `type`: `bug` or `feature_request` (optional)
  - `status`: `open`, `in_progress`, or `resolved` (optional)
- **Example Request:** `GET /api/issues?sort=newest&type=bug&status=open`
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Issues retrived successfully",
  "data": [
    {
      "id": 45,
      "title": "Database connection timeout under load",
      "description": "Pool exhausts after 50+ concurrent queries, causing 500 errors",
      "type": "bug",
      "status": "open",
      "reporter": {
        "id": 1,
        "name": "John Doe",
        "role": "contributor"
      },
      "created_at": "2026-01-20T10:30:00.000Z",
      "updated_at": "2026-01-20T14:45:00.000Z"
    }
  ]
}
```

---

### 5. Get Single Issue
- **Endpoint:** `GET /api/issues/:id`
- **Access:** Public
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Issue retrived successfully",
  "data": {
    "id": 45,
    "title": "Database connection timeout under load",
    "description": "Pool exhausts after 50+ concurrent queries, causing 500 errors",
    "type": "bug",
    "status": "open",
    "reporter": {
      "id": 1,
      "name": "John Doe",
      "role": "contributor"
    },
    "created_at": "2026-01-20T10:30:00.000Z",
    "updated_at": "2026-01-20T14:45:00.000Z"
  }
}
```

---

### 6. Update Issue
- **Endpoint:** `PATCH /api/issues/:id`
- **Access:** Maintainer (any issue) OR Contributor (own issue, only if status is `open`)
- **Headers:** `Authorization: <JWT_TOKEN>`
- **Request Body:**
```json
{
  "title": "Updated: Database pool exhaustion fix needed",
  "description": "Updated description with reproduction steps...",
  "type": "bug"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Issue updated successfully",
  "data": {
    "id": 45,
    "title": "Updated: Database pool exhaustion fix needed",
    "description": "Updated description with reproduction steps...",
    "type": "bug",
    "status": "in_progress",
    "reporter_id": 1,
    "created_at": "2026-01-20T10:30:00.000Z",
    "updated_at": "2026-01-20T14:45:00.000Z"
  }
}
```

---

### 7. Delete Issue
- **Endpoint:** `DELETE /api/issues/:id`
- **Access:** Maintainer only
- **Headers:** `Authorization: <JWT_TOKEN>`
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Issue deleted successfully"
}
```

---

## 🚨 Centralized Error Response Format

All error responses strictly follow the standardized pattern:

```json
{
  "success": false,
  "message": "Error description",
  "errors": "Detailed explanation of the error"
}
```

| HTTP Status | Description | Typical Scenario |
| --- | --- | --- |
| `400 Bad Request` | Validation failure / invalid payload | Malformed email, short description, duplicate email |
| `401 Unauthorized` | Authentication required | Missing, invalid, or expired JWT token |
| `403 Forbidden` | Access denied | Contributor editing another user's issue or deleting an issue |
| `404 Not Found` | Resource not found | Issue ID does not exist in the database |
| `409 Conflict` | Business rule conflict | Contributor attempting to edit an issue that is not `open` |
| `500 Internal Server Error` | Server error | Database connection failure |

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: v24.x LTS or higher
- **PostgreSQL**: Local instance or cloud database (Neon, Supabase, Render, Railway)

### 2. Installation
```bash
# Clone the repository
git clone <your-repo-url>
cd devpulse

# Install dependencies
npm install
```

### 3. Environment Variables
Create a `.env` file in the root directory:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://username:password@localhost:5432/devpulse
JWT_SECRET=super_secret_jwt_key_devpulse_2026
JWT_EXPIRES_IN=7d
```

### 4. Database Setup
Run the table initialization script to create the `users` and `issues` tables:
```bash
npm run db:init
```

### 5. Running the Application
```bash
# Development mode (live reload with tsx)
npm run dev

# Production build & start
npm run build
npm start
```

#   B 7 A 2  
 