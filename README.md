# DocGuard – Secure Document Sharing and Access Management System

## 1. Project Description

DocGuard is a web-based application developed to provide a secure and organized way of uploading, managing, and sharing documents between registered users.

The application allows users to create accounts, log in, upload documents, and share documents with other registered users. It also provides separate sections to view documents shared by the user, documents shared with the user, and document-related activity logs.

DocGuard aims to simplify document sharing by providing authentication, access control, and activity tracking through a single platform.

## 2. Features

- **User Registration:** Allows new users to create an account.
- **User Login:** Provides authenticated access to the application.
- **Document Upload:** Allows users to upload documents.
- **Document Sharing:** Enables users to share documents with registered users.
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

- Node.js
- npm
- MongoDB Atlas account
- Git
- Visual Studio Code

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd DocGuard
```

### 2. Backend Setup

Navigate to the server directory:

```bash
cd server
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the server folder and configure the required environment variables:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
```

Replace the example values with your actual configuration. Use the exact variable names required by your backend code.

Start the backend server:

```bash
npm run dev
```

If the development script is not available, use the start command defined in package.json.

### 3. Frontend Setup

Open a new terminal and navigate to the client directory:

```bash
cd client
```

Install dependencies:

```bash
npm install
```

Check the backend API URL configured in the frontend API service file.

Start the frontend:

```bash
npm run dev
```

### 4. Open the Application

Open the local URL displayed in the frontend terminal, usually:

```text
http://localhost:5173
```

The frontend and backend should both be running.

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

## 7. Testing

The application is tested through manual testing of its major workflows and API operations.

| Test Case | Expected Result |
|---|---|
| User Registration | A new user account should be created successfully. |
| User Login | Registered users should be able to log in. |
| Invalid Login | Invalid credentials should be rejected. |
| Document Upload | The selected document should be uploaded successfully. |
| Document Sharing | A document should be shared with a registered user. |
| Shared With Me | The recipient should be able to view documents shared with them. |
| Shared By Me | The sender should be able to view documents they have shared. |
| Activity Logs | Available document activities should be displayed. |
| Access Control | Unauthorized document access should be restricted. |

Testing is performed to verify that the main application workflows operate as expected and that invalid requests are handled appropriately.

## 8. Known Limitations

- The application currently focuses on individual user accounts and document sharing.
- Advanced enterprise-level role management is not included.
- Document version management is outside the current project scope.
- Automated malware scanning is not included.
- The application requires a working internet connection when using MongoDB Atlas.

## 9. Code0 VS Code extension Usage Experience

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
