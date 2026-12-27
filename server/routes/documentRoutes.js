const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const upload = require("../config/multerConfig");

const {
  uploadDocument,
  getDocuments,
  downloadDocument,
  previewDocument,
  deleteDocument,
  shareDocument,
  getSharedWithMe,
  getSharedByMe,
  revokeShare
} = require("../controllers/documentController");

// All document routes require login
router.use(protect);

// Shared document routes
router.get("/shared-with-me", getSharedWithMe);
router.get("/shared-by-me", getSharedByMe);

// Upload and list documents
router.post("/", upload.single("document"), uploadDocument);
router.get("/", getDocuments);

// Sharing and access management
router.post("/:id/share", shareDocument);
router.delete("/:id/share/:userId", revokeShare);

// Preview, download and delete
router.get("/:id/preview", previewDocument);
router.get("/:id/download", downloadDocument);
router.delete("/:id", deleteDocument);

module.exports = router;