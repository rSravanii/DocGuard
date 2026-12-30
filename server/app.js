const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const authRoutes = require("./routes/authRoutes");
const documentRoutes = require("./routes/documentRoutes");
const activityRoutes = require("./routes/activityRoutes");
const { protect } = require("./middleware/authMiddleware");

const createApp = (env = process.env) => {
  const app = express();
  const clientUrl = env.CLIENT_URL?.trim();

  if (env.NODE_ENV === "production" && !clientUrl) {
    throw new Error("CLIENT_URL is required in production.");
  }

  if (env.NODE_ENV === "production") {
    let parsedOrigin;
    try {
      parsedOrigin = new URL(clientUrl);
    } catch {
      throw new Error("CLIENT_URL must be a valid HTTPS origin in production.");
    }
    if (parsedOrigin.protocol !== "https:" || parsedOrigin.origin !== clientUrl) {
      throw new Error("CLIENT_URL must be a valid HTTPS origin in production.");
    }
  }

  const allowedOrigin = clientUrl || "http://localhost:5173";

  if (env.TRUST_PROXY_HOPS?.trim()) {
    const proxyHops = Number(env.TRUST_PROXY_HOPS);
    if (!Number.isInteger(proxyHops) || proxyHops < 1) {
      throw new Error("TRUST_PROXY_HOPS must be a positive integer.");
    }
    app.set("trust proxy", proxyHops);
  }

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: allowedOrigin }));
  app.use(express.json({ limit: "32kb" }));

  app.use("/api/auth", authRoutes);
  app.use("/api/documents", documentRoutes);
  app.use("/api/activities", activityRoutes);
  app.get("/api/users/me", protect, (req, res) => {
    res.json({ user: req.user });
  });

  app.get("/", (req, res) => {
    res.json({
      message: "Welcome to DocGuard API!",
      status: "Server is running"
    });
  });

  app.use((req, res) => {
    res.status(404).json({ message: "Resource not found" });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 500
      ? err.status
      : 500;
    const message = status < 500
      ? err.message || "Request could not be processed"
      : "Internal server error";

    if (status >= 500) {
      console.error("Request failed:", err.message);
    }

    res.status(status).json({ message });
  });

  return app;
};

module.exports = { createApp };
