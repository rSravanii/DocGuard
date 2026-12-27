const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const helmet = require("helmet");

dotenv.config();

// Import routes and middleware
const authRoutes = require("./routes/authRoutes");
const documentRoutes = require("./routes/documentRoutes");
const activityRoutes = require("./routes/activityRoutes");
const { protect } = require("./middleware/authMiddleware");

// Create Express app
const app = express();

// Middleware
app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_URL
}));

app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/activities", activityRoutes);
// Protected profile route
app.get("/api/users/me", protect, (req, res) => {
  res.json({
    user: req.user
  });
});

// Test route
app.get("/", (req, res) => {
  res.json({
    message: "Welcome to DocGuard API!",
    status: "Server is running"
  });
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err);

  res.status(err.status || 500).json({
    message: err.message || "Internal server error"
  });
});

// Database connection and server startup
const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected successfully!");

    app.listen(PORT, () => {
      console.log(`DocGuard server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });