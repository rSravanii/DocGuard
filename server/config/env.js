const validateEnvironment = (env = process.env) => {
  const required = [
    "MONGO_URI",
    "JWT_SECRET",
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_BUCKET"
  ];
  const missing = required.filter((key) => !env[key]?.trim());

  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  if (!/^mongodb(?:\+srv)?:\/\//i.test(env.MONGO_URI)) {
    throw new Error("MONGO_URI must be a MongoDB connection URI.");
  }

  if (env.NODE_ENV === "production") {
    if (Buffer.byteLength(env.JWT_SECRET, "utf8") < 32) {
      throw new Error("JWT_SECRET must be at least 32 bytes in production.");
    }

    if (!env.CLIENT_URL?.trim()) {
      throw new Error("CLIENT_URL is required in production.");
    }

    let clientUrl;
    try {
      clientUrl = new URL(env.CLIENT_URL);
    } catch {
      throw new Error("CLIENT_URL must be a valid HTTPS origin in production.");
    }

    if (clientUrl.protocol !== "https:" || clientUrl.origin !== env.CLIENT_URL) {
      throw new Error("CLIENT_URL must be a valid HTTPS origin in production.");
    }
  }

  if (env.CLIENT_URL?.trim()) {
    try {
      new URL(env.CLIENT_URL);
    } catch {
      throw new Error("CLIENT_URL must be a valid URL.");
    }
  }

  let supabaseUrl;
  try {
    supabaseUrl = new URL(env.SUPABASE_URL);
  } catch {
    throw new Error("SUPABASE_URL must be a valid HTTPS origin.");
  }
  if (
    supabaseUrl.protocol !== "https:" ||
    supabaseUrl.origin !== env.SUPABASE_URL ||
    supabaseUrl.username || supabaseUrl.password || supabaseUrl.search || supabaseUrl.hash
  ) {
    throw new Error("SUPABASE_URL must be a valid HTTPS origin.");
  }

  const port = env.PORT === undefined ? 5000 : Number(env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  return {
    mongoUri: env.MONGO_URI,
    port,
    clientUrl: env.CLIENT_URL?.trim() || undefined
  };
};

module.exports = { validateEnvironment };
