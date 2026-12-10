SPORTSHUB

REQUIREMENTS
- Node.js LTS
- A Supabase project
- VS Code

SETUP
1. Open this folder in VS Code and run: npm install
2. In your Supabase project, open SQL Editor and run schema.sql.
3. Copy .env.example to .env.
4. In the Supabase project API settings, copy the project URL, publishable key
   and secret key into .env. Keep the secret key private; it is used only by
   the Node server and must never be added to frontend code or shared.
5. Create an administrator: npm run create-admin. Enter the admin name, email
   and password when prompted.
6. For the VS Code Go Live button, first run npm start in a terminal and leave
   it running. Then click Go Live. Workspace settings serve the frontend from
   public on http://127.0.0.1:5500 and route its API requests to the Node server
   at http://localhost:3000. Restart Live Server after changing these settings.
7. Alternatively, choose "SportsHub: Run website" under Run and Debug and press
   F5. VS Code starts the complete app and opens it at http://localhost:3001.

LOGIN / SIGN-UP
- The admin account is created with npm run create-admin.
- New accounts created on the sign-up page have the member role.
- Members can log in and post community messages.
- Only administrators can add, edit or delete club records.

DATABASE
- Supabase Auth stores login accounts.
- public.users stores account profiles and roles.
- public.members stores the club member directory.
- public.training stores practice schedules.
- public.events stores events and tournaments.
- public.announcements stores club updates.
- public.messages stores community messages.

The Node.js API uses the Supabase service key on the server. Row-level security
is enabled on the tables; do not expose the service key to browser code.
Existing LocalStorage demo data is not automatically migrated.
