# DocGuard – Secure Document Sharing and Access Management System

## 1. Project Description

DocGuard is a web-based application developed to provide a secure and organized way of uploading, managing, and sharing documents between registered users.

The application allows users to create accounts, log in, upload documents, and share documents with other registered users. It also provides separate sections to view documents shared by the user, documents shared with the user, and document-related activity logs.

DocGuard aims to simplify document sharing by providing authentication, access control, and activity tracking through a single platform.

## 2. Features

- **User Registration:** Allows new users to create an account.
- **User Login:** Provides authenticated access to the application.
- **Document Upload:** Allows users to upload documents.
- **Upload Validation:** Accepts PDF, JPG, JPEG, PNG, TXT, and DOCX files up to 25 MiB, with server-side extension/MIME checks and format signature checks where practical.
- **Document Sharing:** Enables users to share documents with registered users.
- **Permission and Expiry:** Supports view-only or view-and-download access with optional expiry and owner-controlled revocation.
- **Shared With Me:** Displays documents received from other users.
- **Shared By Me:** Displays documents shared with other users.
- **Activity Logs:** Displays document-related activities.
- **Access Control:** Restricts document operations according to user authentication and sharing permissions.
- **User-Friendly Interface:** Provides organized navigation and a simple dashboard.

## 3. Technologies Used

DocGuard is developed using the MERN stack along with supporting technologies.

| Technology | Purpose |
|---|---|
| MongoDB | Stores user details, document information, sharing records and activity data. |
| Express.js | Handles backend routes and API requests. |
| React.js | Develops the frontend user interface. |
| Node.js | Runs the backend application. |
| Mongoose | Manages MongoDB database models and operations. |
| JavaScript | Used for frontend and backend development. |
| CSS | Used for application styling. |
| JWT | Supports user authentication and token verification. |
| Axios | Handles communication between frontend and backend APIs. |

## 4. Application Architecture

DocGuard follows a client-server architecture based on the MERN stack. The application consists of three main layers.

### Frontend – React.js
- Provides the user interface.
- Handles registration and login pages.
- Displays the dashboard and document management pages.
- Allows users to upload and share documents.
- Communicates with backend APIs.

### Backend – Node.js and Express.js
- Handles API requests from the frontend.
- Manages user authentication.
- Processes document upload and sharing operations.
- Implements access-control checks.
- Handles application logic and error responses.

### Database – MongoDB
- Stores user information.
- Maintains document details.
- Stores document-sharing records.
- Maintains activity information.

### Architecture Diagram

```mermaid
flowchart TD
    A[User] --> B[React.js Frontend]
    B --> C[Node.js and Express.js Backend]
    C --> D[Authentication and Access Control]
    D --> E[MongoDB Database]
    E --> C
    C --> B
    B --> F[Application Interface]
```

### Application Workflow

1. The user registers or logs in.
2. The frontend sends requests to the backend APIs.
3. The backend validates requests and checks authentication.
4. The backend interacts with MongoDB to retrieve or update information.
5. The server returns the response to the frontend.
6. The frontend displays the requested information.

## 5. Installation and Execution Instructions

### Prerequisites

Make sure the following are installed:

- Node.js `20.19+` or `22.12+` (matching the installed Vite and backend package requirements)
- npm
- MongoDB Atlas account
- Git
- Visual Studio Code

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd DocGuard
```

### 2. Configure the Backend

Copy `server/.env.example` to `server/.env`. Set `MONGO_URI` to a MongoDB Atlas connection URI, replace `JWT_SECRET` with a unique random value, and configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_BUCKET`. The configured Supabase bucket must be private and allow files up to 25 MiB and the supported document MIME types. The service-role key belongs only in the backend environment and must never be added to the frontend. Production requires a JWT secret of at least 32 bytes and an HTTPS `CLIENT_URL` containing only the frontend origin (no path or trailing slash).

For Atlas, use a dedicated least-privilege database user, keep TLS enabled, and restrict the Atlas network access list to the backend’s known egress addresses where possible. Never commit `.env` files.

### 3. Configure the Frontend

Copy `client/.env.example` to `client/.env.local`. Set `VITE_API_URL` to the API base URL ending in `/api`. The development default is `http://localhost:5000/api`; production should use the HTTPS API origin or `/api` when a same-origin reverse proxy routes API requests to the backend. `VITE_*` values are public build-time configuration and must never contain secrets.

### 4. Install and Run Locally

In one terminal:

```bash
cd server
npm install
npm run dev
```

In another terminal:

```bash
cd client
npm install
npm run dev
```

Open the frontend URL shown by Vite, usually `http://localhost:5173`.

### 5. Tests and Build Checks

Backend API tests use mocked Mongoose models and an isolated temporary upload directory; they do not connect to the configured Atlas database.

```bash
cd server
npm test
```

```bash
cd client
npm run lint
npm run build
```

### 6. Production Deployment Checklist

- Set `NODE_ENV=production`, `MONGO_URI`, a new strong `JWT_SECRET`, `CLIENT_URL`, and `PORT` in the deployment platform’s secret/configuration settings.
- Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_BUCKET` in the backend environment. Keep the bucket private; the backend checks this and verifies the bucket's size and MIME restrictions at startup. Never place the service-role key in frontend build variables.
- Use HTTPS at the frontend and API, normally through the deployment platform’s TLS endpoint or a trusted reverse proxy.
- Configure the frontend host to send a restrictive Content-Security-Policy, HSTS, `X-Content-Type-Options: nosniff`, and a suitable Referrer-Policy. The current preview uses `blob:` frames and the stylesheet imports Google Fonts, so account for those exact origins (`frame-src blob:` and Google Fonts in the relevant font/style directives) if retaining those features.
- If the backend sits behind a reverse proxy, set `TRUST_PROXY_HOPS` to the exact number of trusted hops. Do not trust arbitrary forwarded headers from direct public clients.
- The login and registration limits use the built-in in-memory rate-limit store. If running multiple backend instances, configure a shared rate-limit store before relying on a cluster-wide limit.
- Set `VITE_API_URL` at frontend build time to the HTTPS API base URL. If using `/api`, configure the hosting reverse proxy to forward it to the backend.
- New document files are stored in the private Supabase bucket. The backend uses a private local staging directory only while validating and transferring each upload, then removes the staged file. Ensure the backend runtime can write to its staging directory.
- Configure Atlas with a dedicated database user and restrictive network access; verify the deployment host can reach Atlas.
- Keep environment variables out of client bundles except non-secret `VITE_*` settings. Review the deployment artifact and repository status for accidental private files before release.

Deployment cannot be completed from this repository alone: the hosting provider, TLS endpoint, Atlas network allowlist, and Supabase project/private bucket must be configured by the project owner.

### 5. Using the Application

1. Register a new user account.
2. Log in using your credentials.
3. Upload a document.
4. Share the document with another registered user.
5. Check received documents in Shared With Me.
6. Check outgoing shares in Shared By Me.
7. Review document-related activities in Activity Logs.

## 6. Screenshots and Demonstration

The following screenshots show the main pages and functionality of DocGuard.

### Login Page
![Login Page](pictures/login.png)

### Registration Page
![Registration Page](pictures/register.png)

### Dashboard
![Dashboard](pictures/dashboard.png)

### Document Upload
![Document Upload](pictures/upload.png)

### Shared With Me
![Shared With Me](pictures/shared-with-me.png)

### Shared By Me
![Shared By Me](pictures/shared-by-me.png)

### Activity Logs
![Activity Logs](pictures/activity-logs.png)

### Project Demonstration

Demo Video: ([https://drive.google.com/file/d/1ToHmKGiXhwfeHaiKG8lGc01p0MK80y6-/view?usp=drivesdk](https://drive.google.com/file/d/1ToHmKGiXhwfeHaiKG8lGc01p0MK80y6-/view?usp=drivesdk)

## 7. Known Limitations

- The application currently focuses on individual user accounts and document sharing.
- Advanced enterprise-level role management is not included.
- Document version management is outside the current project scope.
- Automated malware scanning is not included. File extension, MIME and signature checks are type checks, not malware scanning.
- JWT sessions are stateless and expire after one day; client logout clears local storage but does not revoke a token already copied from the browser.
- Production file persistence depends on a configured private Supabase Storage bucket and the backend service-role key.
- The application requires a working internet connection when using MongoDB Atlas.

## 8. Code0 VS Code extension Usage Experience

Code0 was used as a development assistant while building DocGuard. It helped with understanding code, reviewing implementation ideas, and working through development issues. The suggestions were reviewed and tested during development rather than being accepted without checking.

Development Activities

1. Frontend Component Development

- Used Code0 assistance while working on React components and page layouts.
- Reviewed the suggested changes and checked that the pages displayed correctly.

2. Backend API Understanding

- Used Code0 to help understand the Express routes and how frontend requests communicate with the backend.
- Verified API responses during development using Postman.

3. Authentication and Access Control

- Used Code0 assistance to understand the authentication and document-sharing flow.
- Tested login, registration, and sharing scenarios to check whether access was handled correctly.

4. Debugging and UI Improvements

- Used Code0 suggestions as a reference while resolving development issues and improving page layouts.
- Checked the updated pages and tested the relevant functionality after making changes.

Overall Experience

Code0 was useful as a supporting tool during development, especially for understanding unfamiliar code and exploring possible solutions. However, implementation decisions, manual testing, and verification were important parts of completing the project.
