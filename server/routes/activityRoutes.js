const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { getActivities } = require("../controllers/activityController");

// All activity routes require login
router.use(protect);

// Get activity history
router.get("/", getActivities);

module.exports = router;