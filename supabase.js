require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");

const supabase = createClient(
    process.env.https://wwnnqiapuietgvzjtzfg.supabase.co,
    process.env.sb_publishable_o0mrNL7fTQhx6qPLasqCyg_0s_lOc-v
);

module.exports = supabase;