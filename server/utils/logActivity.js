const Activity = require("../models/Activity");

const logActivity = async ({
  actor,
  document = null,
  action,
  targetUser = null,
  details = ""
}) => {
  try {
    await Activity.create({
      actor,
      document,
      action,
      targetUser,
      details
    });
  } catch (error) {
    console.error("Activity logging failed:", error.message);
  }
};

module.exports = logActivity;