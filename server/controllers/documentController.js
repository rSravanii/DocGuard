const Document = require("../models/Document");
const User = require("../models/User");
const fsSync = require("node:fs");
const fs = require("fs/promises");
const { pipeline } = require("node:stream/promises");
const storage = require("../services/storageService");
const logActivity = require("../utils/logActivity");

// UPLOAD DOCUMENT
exports.uploadDocument = async (req, res) => {
  let storagePath;
  let objectUploaded = false;
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please select a valid document"
      });
    }

    storagePath = req.file.filename;
    await storage.uploadObject(
      storagePath,
      req.file.path,
      req.file.mimetype,
      req.file.size
    );
    objectUploaded = true;

    const document = await Document.create({
      fileName: req.file.filename,
      originalName: req.file.originalname,
      storagePath,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      owner: req.user._id
    });

    await logActivity({
      actor: req.user._id,
      document: document._id,
      action: "upload",
      details: `Uploaded ${document.originalName}`
    });

    res.status(201).json({
      message: "Document uploaded successfully",
      document: {
        id: document._id,
        originalName: document.originalName,
        mimeType: document.mimeType,
        fileSize: document.fileSize,
        createdAt: document.createdAt
      }
    });

  } catch (error) {
    if (objectUploaded) {
      await storage.deleteObject(storagePath).catch(() => {
        console.error("Failed to clean up an incomplete document upload.");
      });
    }

    res.status(500).json({
      message: "Document upload failed"
    });
  } finally {
    if (req.file?.path) {
      await fs.unlink(req.file.path).catch(() => {});
    }
  }
};

// GET MY DOCUMENTS
exports.getDocuments = async (req, res) => {
  try {
    const documents = await Document.find({
      owner: req.user._id
    }).sort({ createdAt: -1 });

    res.json({
      count: documents.length,
      documents
    });

  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch documents"
    });
  }
};

// SHARE DOCUMENT
exports.shareDocument = async (req, res) => {
  try {
    const { recipientEmail, permission, expiresAt } = req.body || {};

    if (typeof recipientEmail !== "string" || !recipientEmail.trim()) {
      return res.status(400).json({
        message: "Recipient email is required"
      });
    }

    if (!["view", "download"].includes(permission)) {
      return res.status(400).json({
        message: "Permission must be view or download"
      });
    }

    const document = await Document.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!document) {
      return res.status(404).json({
        message: "Document not found or access denied"
      });
    }

    const recipient = await User.findOne({
      email: recipientEmail.trim().toLowerCase()
    });

    if (!recipient) {
      return res.status(404).json({
        message: "No registered user found with this email"
      });
    }

    if (recipient._id.equals(req.user._id)) {
      return res.status(400).json({
        message: "You cannot share a document with yourself"
      });
    }

    let expiryDate = null;

    if (expiresAt !== undefined && expiresAt !== null && typeof expiresAt !== "string") {
      return res.status(400).json({
        message: "Expiry must be a valid date"
      });
    }

    if (expiresAt) {
      expiryDate = new Date(expiresAt);

      if (
        Number.isNaN(expiryDate.getTime()) ||
        expiryDate <= new Date()
      ) {
        return res.status(400).json({
          message: "Please provide a valid future expiry date"
        });
      }
    }

    const existingShare = document.sharedWith.find(
      (item) => item.user.equals(recipient._id)
    );

    if (existingShare) {
      existingShare.permission = permission;
      existingShare.sharedAt = new Date();
      existingShare.expiresAt = expiryDate;
    } else {
      document.sharedWith.push({
        user: recipient._id,
        permission,
        expiresAt: expiryDate
      });
    }

    await document.save();

    await logActivity({
      actor: req.user._id,
      document: document._id,
      action: "share",
      targetUser: recipient._id,
      details: `Shared ${document.originalName} with ${recipient.email} (${permission} permission)`
    });

    res.status(200).json({
      message: "Document shared successfully",
      sharedWith: {
        name: recipient.name,
        email: recipient.email,
        permission,
        expiresAt: expiryDate
      }
    });

  } catch (error) {
    console.error("Share document error:", error);

    res.status(500).json({
      message: "Unable to share document"
    });
  }
};

// GET DOCUMENTS SHARED WITH ME
exports.getSharedWithMe = async (req, res) => {
  try {
    const documents = await Document.find({
      sharedWith: {
        $elemMatch: {
          user: req.user._id,
          $or: [
            { expiresAt: null },
            { expiresAt: { $gt: new Date() } }
          ]
        }
      }
    })
      .populate("owner", "name email")
      .sort({ createdAt: -1 });

    const recipientDocuments = documents.map((document) => {
      const safeDocument = document.toObject();
      safeDocument.sharedWith = document.sharedWith.filter((share) =>
        share.user.equals(req.user._id)
      );
      return safeDocument;
    });

    res.json({
      count: documents.length,
      documents: recipientDocuments
    });

  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch shared documents"
    });
  }
};

// GET DOCUMENTS SHARED BY ME
exports.getSharedByMe = async (req, res) => {
  try {
    const documents = await Document.find({
      owner: req.user._id,
      "sharedWith.0": { $exists: true }
    })
      .populate("sharedWith.user", "name email")
      .sort({ updatedAt: -1 });

    res.json({
      count: documents.length,
      documents
    });

  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch your shared documents"
    });
  }
};

// REVOKE DOCUMENT ACCESS
exports.revokeShare = async (req, res) => {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!document) {
      return res.status(404).json({
        message: "Document not found or access denied"
      });
    }

    const targetShare = document.sharedWith.find(
      (item) => item.user.equals(req.params.userId)
    );

    if (!targetShare) {
      return res.status(404).json({
        message: "Sharing permission not found"
      });
    }

    document.sharedWith = document.sharedWith.filter(
      (item) => !item.user.equals(req.params.userId)
    );

    await document.save();

    await logActivity({
      actor: req.user._id,
      document: document._id,
      action: "revoke",
      targetUser: req.params.userId,
      details: `Revoked access to ${document.originalName}`
    });

    res.json({
      message: "Document access revoked successfully"
    });

  } catch (error) {
    res.status(500).json({
      message: "Unable to revoke document access"
    });
  }
};

// PREVIEW DOCUMENT
exports.previewDocument = async (req, res) => {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        {
          sharedWith: {
            $elemMatch: {
              user: req.user._id,
              permission: { $in: ["view", "download"] },
              $or: [
                { expiresAt: null },
                { expiresAt: { $gt: new Date() } }
              ]
            }
          }
        }
      ]
    }).select("+filePath +storagePath");

    if (!document) {
      return res.status(404).json({
        message: "Document not found or preview access denied"
      });
    }

    const source = document.storagePath
      ? await storage.getObjectStream(document.storagePath)
      : { stream: fsSync.createReadStream(document.filePath), contentLength: null };
    res.setHeader("Content-Type", document.mimeType);
    res.setHeader("Content-Disposition", "inline");
    if (source.contentLength) res.setHeader("Content-Length", source.contentLength);
    await pipeline(source.stream, res);

    await logActivity({
      actor: req.user._id,
      document: document._id,
      action: "view",
      details: `Viewed ${document.originalName}`
    });

  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({ message: "Unable to preview document" });
    } else {
      res.destroy(error);
    }
  }
};

// DOWNLOAD DOCUMENT
exports.downloadDocument = async (req, res) => {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        {
          sharedWith: {
            $elemMatch: {
              user: req.user._id,
              permission: "download",
              $or: [
                { expiresAt: null },
                { expiresAt: { $gt: new Date() } }
              ]
            }
          }
        }
      ]
    }).select("+filePath +storagePath");

    if (!document) {
      return res.status(404).json({
        message: "Document not found or download access denied"
      });
    }

    const source = document.storagePath
      ? await storage.getObjectStream(document.storagePath)
      : { stream: fsSync.createReadStream(document.filePath), contentLength: null };
    res.setHeader("Content-Type", document.mimeType);
    res.attachment(document.originalName);
    if (source.contentLength) res.setHeader("Content-Length", source.contentLength);
    await pipeline(source.stream, res);

    await logActivity({
      actor: req.user._id,
      document: document._id,
      action: "download",
      details: `Downloaded ${document.originalName}`
    });

  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({ message: "Unable to download document" });
    } else {
      res.destroy(error);
    }
  }
};

// DELETE DOCUMENT
exports.deleteDocument = async (req, res) => {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      owner: req.user._id
    }).select("+filePath +storagePath");

    if (!document) {
      return res.status(404).json({
        message: "Document not found or access denied"
      });
    }

    if (document.storagePath) {
      await storage.deleteObject(document.storagePath);
    } else if (document.filePath) {
      await fs.unlink(document.filePath).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
    }

    await logActivity({
      actor: req.user._id,
      document: document._id,
      action: "delete",
      details: `Deleted ${document.originalName}`
    });

    await document.deleteOne();

    res.json({
      message: "Document deleted successfully"
    });

  } catch (error) {
    res.status(500).json({
      message: "Document deletion failed"
    });
  }
};
