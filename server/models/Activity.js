const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      default: null
    },

    action: {
      type: String,
      enum: [
        "upload",
        "share",
        "view",
        "download",
        "revoke",
        "delete"
      ],
      required: true
    },

    targetUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    details: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

activitySchema.index({ actor: 1, createdAt: -1 });
activitySchema.index({ targetUser: 1, createdAt: -1 });

module.exports = mongoose.model(
  "Activity",
  activitySchema
);