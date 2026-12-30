
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const router = express.Router();

const {
  register,
  login
} = require("../controllers/authController");

const createAuthLimiter = (limit, message) => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message }
});

const registerLimiter = createAuthLimiter(
  5,
  "Too many registration attempts. Please try again later."
);
const loginLimiter = createAuthLimiter(
  10,
  "Too many login attempts. Please try again later."
);

router.post("/register", registerLimiter, register);
router.post("/login", loginLimiter, login);

module.exports = router;
