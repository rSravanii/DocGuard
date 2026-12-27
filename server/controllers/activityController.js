const Activity = require("../models/Activity");
const Document = require("../models/Document");

// GET USER ACTIVITY HISTORY
exports.getActivities = async (req, res) => {
  try {
    // Find documents owned by the logged-in user
    const ownedDocuments = await Document.find({
      owner: req.user._id
    }).select("_id");

    const documentIds = ownedDocuments.map(
      (document) => document._id
    );

    // Fetch activities related to this user
    const activities = await Activity.find({
      $or: [
        { actor: req.user._id },
        { targetUser: req.user._id },
        { document: { $in: documentIds } }
      ]
    })
      .populate("actor", "name email")
      .populate("targetUser", "name email")
      .populate("document", "originalName")
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({
      count: activities.length,
      activities
    });

  } catch (error) {
    console.error("Activity fetch error:", error);

    res.status(500).json({
      message: "Unable to fetch activity history"
    });
  }
};