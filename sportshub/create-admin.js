require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");
const readline = require("readline");

const required = [
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SECRET_KEY"
];

const missing = required.filter(name => !process.env[name]);
if (missing.length) {
    throw new Error(`Set ${missing.join(", ")} in your .env file.`);
}

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
);

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});
const ask = question => new Promise(resolve => rl.question(question, resolve));

async function createAdmin() {
    const name = (await ask("Admin name: ")).trim();
    const email = (await ask("Admin email: ")).trim().toLowerCase();
    const password = await ask("Admin password (minimum 8 characters): ");

    if (!name || !email || password.length < 8) {
        throw new Error("Enter a name, a valid email and a password of at least 8 characters.");
    }

    const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name }
    });

    if (error) throw error;
    if (!data.user) throw new Error("Supabase did not return the created user.");

    const { error: profileError } = await supabase
        .from("users")
        .insert({ auth_id: data.user.id, name, email, role: "admin" });

    if (profileError) {
        const { error: cleanupError } = await supabase.auth.admin.deleteUser(data.user.id);
        if (cleanupError) {
            throw new Error(
                `Could not create admin profile: ${profileError.message}. ` +
                `Could not remove the incomplete auth account: ${cleanupError.message}`
            );
        }
        throw profileError;
    }

    console.log("Admin account created. You can now sign in.");
}

createAdmin()
    .catch(error => {
        console.error("Could not create admin:", error.message);
        process.exitCode = 1;
    })
    .finally(() => rl.close());
