## GridWatch-backend

REST API, authentication, database and administrative functionality.

### 1. Project Overview

GridWatch GH is a community power outage reporting and backup planning platform for Ghana. This repository contains the backend REST API that supports the frontend application. It handles user registration and login, profile data, outage reports, report confirmations, safety and energy-saving tips, bookmarks, area summaries, official advisories and administrator functions.

### 2. Deployment and Repository Links

| Part | Platform | Link |
|---|---|---|
| Backend API | Render | https://dashboard.render.com/web/srv-dck27ll6e07s73ek1ml0 |
| Backend repository | GitHub | https://github.com/Prrincessa/gridwatch-backend |
| Frontend | GitHub Pages | https://prrincessa.github.io/gridwatch-frontend/ |



### 3. Technologies Used

- **Node.js** — JavaScript runtime for the server.
- **Express** — Handles HTTP requests and API routes.
- **PostgreSQL** — Relational database for application data.
- **pg** — PostgreSQL client for Node.js.
- **bcrypt** — Password hashing.
- **JSON Web Tokens (JWT)** — Authentication and protected routes.
- **cors** — Controls cross-origin requests from the frontend.
- **dotenv** — Loads environment variables during local development.
- **Render** — Backend hosting and deployment.

### 4. Database Design

The backend uses PostgreSQL and is organized around six main tables:

| Table | Purpose |
|---|---|
| `users` | Stores user account details, profile information, role and backup setup. |
| `reports` | Stores community power status reports, including the reporting user, area, status, notes and timestamps. |
| `report_confirmations` | Records users who confirm or support an outage report. |
| `tips` | Stores safety and energy-saving tips and their categories. |
| `tip_bookmarks` | Stores users' bookmarked tips. |
| `advisories` | Stores official advisories published by administrators. |

The tables are related through primary and foreign keys. User-related records connect to the users table, while confirmation and bookmark records associate users with reports and tips. These relationships support data integrity and allow related records to be managed when an account is removed.

### 5. Main API Functionality

| Area | Functionality |
|---|---|
| Authentication | Register users, log in, hash passwords and issue JWTs for authenticated sessions. |
| User profiles | Retrieve and update profile details, including location and backup setup. |
| Outage reports | Create and retrieve power status reports, including `power_on`, `outage` and `low_voltage` statuses. |
| Feed filtering | Filter reports by area, status and recency. |
| Confirmations | Allow authenticated users to confirm reports and prevent inappropriate duplicate confirmations. |
| Tips and bookmarks | Retrieve tips by category, save bookmarks and view a user's bookmarked tips. |
| Area summaries | Provide a summary of reports for a selected area over the recent 24-hour period. |
| Advisories | Allow users to view official advisories and administrators to publish or edit them. |
| Administration | Provide platform metrics, report moderation and user management to authorized administrators. |

### 6. Authentication and Access Control

Users register and log in through the API. Passwords are hashed using bcrypt rather than stored as plain text.

After successful login, the server issues a JSON Web Token (JWT), which the frontend uses when accessing protected routes.

Administrative routes check the authenticated user's role. The backend rejects administrator operations from normal users, even if a user attempts to access those routes directly.

### 7. API Routes

The API is organized into route groups for authentication, users, reports, confirmations, tips, bookmarks, advisories and administration.

The main operations include:

- **Authentication:** Register an account and log in.
- **Users:** Retrieve and update profile information.
- **Reports:** Create, list and filter outage reports.
- **Confirmations:** Add or remove a report confirmation, according to the implemented route behavior.
- **Tips:** Retrieve safety and energy-saving tips.
- **Bookmarks:** Save and retrieve bookmarked tips.
- **Advisories:** Retrieve advisories; authorized administrators can publish and edit them.
- **Administration:** Retrieve platform statistics, verify or remove reports, list users and delete eligible normal-user accounts.

For the exact route paths, HTTP methods and request-body fields, refer to the route definitions in the backend source code. This README summarizes the API groups without guessing endpoint paths that may differ between versions.

### 8. Sample Data

The application includes ten illustrative sample outage reports, with examples from both northern and southern Ghana.

These reports are demonstration data and should not be treated as verified live electricity-status information.

### 9. Running the Backend Locally

1. Clone the repository:

   ```bash
   git clone https://github.com/Prrincessa/gridwatch-backend.git
   ```

2. Move into the project directory and install the dependencies:

   ```bash
   npm install
   ```

3. Create a local `.env` file containing the database connection string, JWT secret and any other environment variables required by the project. Do not commit this file to GitHub.

4. Make sure PostgreSQL is running and the database schema has been created.

5. Start the server using the start script defined in `package.json`. If the project uses `index.js` as its entry point, the start command should point to that file.

6. Configure the frontend API base URL to point to the local backend address and port.

### 10. Security and Administration Notes

- Passwords are hashed with bcrypt.
- Protected routes use JWT authentication.
- Administrative operations are restricted by role checks on the backend.
- Admin accounts and the currently logged-in administrator are protected from deletion through the Manage Users functionality.
- Environment variables and credentials should be kept out of public repositories.
- Use separate demo credentials for assessment and rotate any credential that may have been exposed.

### 11. AI Accountability and Attribution Log

**AI assistance used:** Claude (Anthropic) and ChatGPT, where applicable.

**My contribution (60%):** I was involved in planning the backend functionality, deciding what data the application needed to store, organizing the database tables and relationships, configuring the server and database connection, connecting the backend to the frontend, and testing the API. I also reviewed the implementation, checked errors and deployment logs, and made corrections where necessary.

**AI assistance (40%):** AI tools helped explain backend concepts, suggest and review parts of the Node.js and Express implementation, assist with SQL and database-related tasks, troubleshoot errors and improve documentation. I reviewed and adapted suggestions to fit the project requirements rather than treating generated output as final without checking it.

## 12. AI Contribution and My Involvement

| Task | What I Modified or Verified Myself |
|---|---|
| Comparing the three project questions and choosing GridWatch GH | I made the final choice based on time and complexity. |
| Designing the six-table PostgreSQL schema (`users`, `reports`, `report_confirmations`, `tips`, `tip_bookmarks`, `advisories`) | I created the tables in pgAdmin and checked them. |
| Registration and login with bcrypt password hashing and JWT tokens, plus the `verifyToken` and `requireAdmin` middleware | I tested registration and login through the live site and fixed my setup issues (missing `JWT_SECRET` and wrong port). |
| Profile view and edit routes | I tested them from the profile page. |
| Report posting, the optional filters (area, status, recency), report confirmations and the 24-hour area summary | I tested each one in the browser and the Network tab. |
| Tips with category filter and bookmarks, advisories, admin verify/remove routes and platform metrics | I created an admin account and tested every admin action. |
| Admin user management: listing users and deleting a user, with checks that stop an admin deleting their own account or another admin | I tested deleting a normal user and tried to delete an admin. |
| The sample-data script that added the demo reports | I ran it once and then deleted it. |
| Render deployment steps and reading the error logs | I fixed the failed deployment by pointing the start script to `index.js`. |

## 13. Personal Reflection

One challenge I encountered during backend development was getting the application to deploy successfully on Render. When the deployment failed, I checked the error logs and identified that the start command did not point to the correct entry file. I corrected the command to use the project's actual entry file and tested the deployment again. This helped me understand the importance of reading deployment logs and ensuring that server configuration matches the structure of the project.

