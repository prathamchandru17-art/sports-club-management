
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));

const liveServerOrigins = new Set([
    "http://localhost:5500",
    "http://127.0.0.1:5500"
]);

app.use((req, res, next) => {
    const origin = req.get("Origin");
    if (!origin || !liveServerOrigins.has(origin)) return next();

    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "DELETE, GET, OPTIONS, POST, PUT");

    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
});

app.use(express.static(path.join(__dirname, "public")));

if (!process.env.SUPABASE_URL ||
    !process.env.SUPABASE_PUBLISHABLE_KEY ||
    !process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Missing Supabase environment variables.");
}

// Authentication client
const authClient = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
);

// Backend database client
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
);

function handleError(res, error, message) {
    console.error(error);
    res.status(500).json({ error: message });
}

// Authentication middleware
async function auth(req, res, next) {
    try {
        const header = req.headers.authorization || "";
        const token = header.startsWith("Bearer ")
            ? header.slice(7)
            : "";

        if (!token) {
            return res.status(401).json({ error: "Please log in." });
        }

        const { data: { user }, error } =
            await authClient.auth.getUser(token);

        if (error || !user) {
            return res.status(401).json({ error: "Unauthorized. Please log in again." });
        }

        const { data: profile, error: profileError } = await supabase
            .from("users")
            .select("id,name,email,role")
            .eq("auth_id", user.id)
            .single();

        if (profileError || !profile) {
            return res.status(401).json({ error: "User profile not found." });
        }

        req.user = {
            id: profile.id,
            authId: user.id,
            name: profile.name,
            email: profile.email,
            role: profile.role
        };

        next();
    } catch (e) {
        handleError(res, e, "Authentication failed.");
    }
}

function admin(req, res, next) {
    if (req.user.role !== "admin") {
        return res.status(403).json({
            error: "Only an administrator can make this change."
        });
    }
    next();
}

// REGISTER
app.post("/api/auth/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password || password.length < 8) {
            return res.status(400).json({
                error: "Enter your name, valid email and password of at least 8 characters."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const { data, error } = await authClient.auth.signUp({
            email: cleanEmail,
            password,
            options: {
                data: { name: name.trim() }
            }
        });

        if (error) {
            return res.status(400).json({ error: error.message });
        }

        if (!data.user) {
            return res.status(400).json({ error: "Registration failed." });
        }

        const { error: dbError } = await supabase
            .from("users")
            .insert({
                auth_id: data.user.id,
                name: name.trim(),
                email: cleanEmail,
                role: "member"
            });

        if (dbError) {
            await supabase.auth.admin.deleteUser(data.user.id);
            return res.status(500).json({
                error: "Could not create user profile."
            });
        }

        res.status(201).json({
            message: data.session
                ? "Account created. You can now log in."
                : "Account created. Check your email if confirmation is required."
        });

    } catch (e) {
        handleError(res, e, "Could not create account.");
    }
});

// LOGIN
app.post("/api/auth/login", async (req, res) => {
    try {
        const email = String(req.body.email || "").trim().toLowerCase();
        const password = String(req.body.password || "");

        const { data, error } =
            await authClient.auth.signInWithPassword({
                email,
                password
            });

        if (error || !data.session) {
            return res.status(401).json({
                error: "Incorrect email or password."
            });
        }

        let { data: profile, error: profileError } = await supabase
            .from("users")
            .select("id,name,email,role")
            .eq("auth_id", data.user.id)
            .maybeSingle();

        if (profileError) throw profileError;

        if (!profile) {
            const profileEmail = data.user.email || email;
            const metadataName = data.user.user_metadata?.name;
            const profileName = typeof metadataName === "string" && metadataName.trim()
                ? metadataName.trim()
                : profileEmail.split("@")[0] || "Member";

            const { data: createdProfile, error: createError } = await supabase
                .from("users")
                .insert({
                    auth_id: data.user.id,
                    name: profileName,
                    email: profileEmail,
                    role: "member"
                })
                .select("id,name,email,role")
                .single();

            if (createError) {
                const { data: existingProfile, error: lookupError } = await supabase
                    .from("users")
                    .select("id,name,email,role")
                    .eq("auth_id", data.user.id)
                    .maybeSingle();

                if (lookupError) throw lookupError;
                if (!existingProfile) throw createError;
                profile = existingProfile;
            } else {
                profile = createdProfile;
            }
        }

        res.json({
            token: data.session.access_token,
            user: profile
        });

    } catch (e) {
        handleError(res, e, "Login failed.");
    }
});

app.get("/api/auth/me", auth, (req, res) => {
    const { id, name, role } = req.user;
    res.json({ user: { id, name, role } });
});

// LOAD ALL WEBSITE DATA
app.get("/api/data", auth, async (req, res) => {
    try {
        const results = await Promise.all([
            supabase.from("members").select("*").order("id", { ascending: false }),
            supabase.from("training").select("*").order("session_date"),
            supabase.from("events").select("*").order("event_date"),
            supabase.from("announcements").select("*").order("posted_date", { ascending: false }),
            supabase.from("messages").select("*").order("created_at")
        ]);

        const error = results.find(r => r.error);
        if (error) throw error.error;

        const [members, training, events, announcements, messages] = results;

        res.json({
            members: members.data,
            training: training.data.map(r => ({
                id: r.id,
                title: r.title,
                sport: r.sport,
                date: r.session_date,
                time: r.session_time,
                venue: r.venue,
                coach: r.coach
            })),
            events: events.data.map(r => ({
                id: r.id,
                title: r.title,
                date: r.event_date,
                venue: r.venue,
                description: r.description
            })),
            announcements: announcements.data.map(r => ({
                id: r.id,
                title: r.title,
                body: r.body,
                date: r.posted_date
            })),
            messages: messages.data.map(r => ({
                id: r.id,
                name: r.name,
                channel: r.channel_name,
                text: r.message_text,
                time: new Date(r.created_at).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit"
                })
            }))
        });

    } catch (e) {
        handleError(res, e, "Could not load SportsHub data.");
    }
});

// SAVE WEBSITE DATA (ADMIN)
app.put("/api/data", auth, admin, async (req, res) => {
    try {
        const d = req.body || {};

        const specs = {
            members: {
                table: "members",
                columns: ["name", "sport", "email", "joined", "status"]
            },
            training: {
                table: "training",
                columns: ["title", "sport", "session_date", "session_time", "venue", "coach"],
                keys: ["title", "sport", "date", "time", "venue", "coach"]
            },
            events: {
                table: "events",
                columns: ["title", "event_date", "venue", "description"],
                keys: ["title", "date", "venue", "description"]
            },
            announcements: {
                table: "announcements",
                columns: ["title", "body", "posted_date"],
                keys: ["title", "body", "date"]
            }
        };

        for (const [key, spec] of Object.entries(specs)) {
            if (!Array.isArray(d[key])) {
                return res.status(400).json({
                    error: "Invalid data for " + key
                });
            }

            const rows = d[key].map(row => {
                const result = {};
                const keys = spec.keys || spec.columns;

                spec.columns.forEach((column, i) => {
                    result[column] = row[keys[i]] ?? "";
                });

                return result;
            });

            const { error: deleteError } = await supabase
                .from(spec.table)
                .delete()
                .gte("id", 0);

            if (deleteError) throw deleteError;

            if (rows.length) {
                const { error: insertError } = await supabase
                    .from(spec.table)
                    .insert(rows);

                if (insertError) throw insertError;
            }
        }

        res.json({ message: "Database updated." });

    } catch (e) {
        handleError(res, e, "Could not save data.");
    }
});

// POST MESSAGE
app.post("/api/messages", auth, async (req, res) => {
    try {
        const text = String(req.body.text || "").trim();
        const channel = String(req.body.channel || "General");

        const channels = [
            "General", "Football", "Cricket",
            "Badminton", "Events"
        ];

        if (!text || text.length > 500 || !channels.includes(channel)) {
            return res.status(400).json({
                error: "Enter a valid message and channel."
            });
        }

        const { data, error } = await supabase
            .from("messages")
            .insert({
                user_id: req.user.id,
                name: req.user.name,
                channel_name: channel,
                message_text: text
            })
            .select()
            .single();

        if (error) throw error;

        res.status(201).json({
            id: data.id,
            name: data.name,
            channel: data.channel_name,
            text: data.message_text,
            time: new Date(data.created_at).toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit"
            })
        });

    } catch (e) {
        handleError(res, e, "Could not post message.");
    }
});

// DELETE MESSAGE
app.delete("/api/messages/:id", auth, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({ error: "Invalid message ID." });
        }

        let query = supabase.from("messages").delete().eq("id", id);

        if (req.user.role !== "admin") {
            query = query.eq("user_id", req.user.id);
        }

        const { error } = await query;

        if (error) throw error;

        res.json({ message: "Message deleted if permitted." });

    } catch (e) {
        handleError(res, e, "Could not delete message.");
    }
});

// WEBSITE HOME PAGE
app.get("/{*splat}", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

const port = process.env.PORT || 3000;

app.listen(port, () => {
    console.log(`SportsHub running at http://localhost:${port}`);
});
