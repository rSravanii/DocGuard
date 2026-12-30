const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config();

const { createApp } = require("./app");
const { validateEnvironment } = require("./config/env");
const storage = require("./services/storageService");

// Database connection and server startup
const config = validateEnvironment(process.env);
const app = createApp(process.env);

storage.assertPrivateBucket()
  .then(() => mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 }))
  .then(() => {
    console.log("MongoDB connected successfully!");

    app.listen(config.port, () => {
      console.log(`DocGuard server running on port ${config.port}`);
    });
  })
  .catch((error) => {
    console.error("DocGuard startup failed:", error.message);
    process.exit(1);
  });
