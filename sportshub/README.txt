SPORTSHUB — MYSQL EDITION

REQUIREMENTS
- Node.js (LTS)
- MySQL Server and MySQL Workbench (or MySQL command line)
- VS Code

SETUP
1. Install Node.js and MySQL.
2. Open this folder in VS Code.
3. Open a terminal in this folder and run: npm install
4. In MySQL Workbench, open schema.sql and execute it. This creates the sportshub database and tables.
5. Copy .env.example to a new file named .env.
6. Edit .env with your MySQL username/password and a long random JWT_SECRET. Never share .env or upload it to GitHub.
7. In the VS Code terminal, run: npm run create-admin. Enter the administrator name, email and password.
8. Start the server: npm start
9. Open http://localhost:3000 in your browser. Do not open index.html directly or use Live Server; the Node server must run.

LOGIN / SIGN-UP
- The admin account is created with npm run create-admin.
- New accounts created from the sign-up page have the member role.
- Members can log in and post community messages.
- Only administrators can add/edit/delete club records through the management interface.

DATABASE
- users: login accounts and roles
- members: club member directory
- training: practice schedule
- events: events and tournaments
- announcements: club updates
- messages: community messages

IMPORTANT
- This project uses a Node.js API between the browser and MySQL. Never put MySQL passwords in frontend JavaScript.
- Passwords are stored as bcrypt hashes. Login uses signed JWT tokens.
- This is an educational local project. Before public deployment, add HTTPS, stronger validation, rate limiting, secure cookie-based sessions, backups and production database credentials.
- Existing sample data from the LocalStorage demo is not automatically migrated. Add records through the admin dashboard after setup.
