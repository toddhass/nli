# PO tracker
1. Create a Supabase project and run `schema.sql` in the SQL editor.
2. `cp .env.example .env` and fill in the project URL and anon key.
3. `npm install && npm start`
4. Open `http://<server-ip>:3000` on any device on the network.

Node 20.6+ (newer supabase-js releases may need Node 22). The server and devices need internet access to reach Supabase.
No login: anyone with the page or anon key can change counts. Keep it on the intranet.
