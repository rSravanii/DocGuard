const mongoose = require("mongoose");

const sharedUserSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    permission: {
      type: String,
      enum: ["view", "download"],
      default: "view"
    },

    sharedAt: {
      type: Date,
      default: Date.now
    },

    expiresAt: {
      type: Date,
      default: null
    }
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: true
    },

    originalName: {
      type: String,
      required: true
    },

    filePath: {
      type: String,
      select: false
    },

    storagePath: {
      type: String,
      select: false
    },

    mimeType: {
      type: String,
      required: true
    },

    fileSize: {
      type: Number,
      required: true
    },

    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    sharedWith: {
      type: [sharedUserSchema],
      default: []
    }
  },
  { timestamps: true }
);

documentSchema.index({ owner: 1, createdAt: -1 });
documentSchema.index({ "sharedWith.user": 1 });

module.exports = mongoose.model(
  "Document",
  documentSchema
);
