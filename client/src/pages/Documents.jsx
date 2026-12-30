
import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ShieldCheck, LayoutDashboard, FolderOpen, Users, Share2,
  Activity, Upload, LogOut, FileText, Download, Trash2,
  Eye, RefreshCw, Menu, X, Lock
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import api from "../services/api";

const formatSize = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatDate = (date) =>
  date ? new Date(date).toLocaleDateString() : "—";

const getRequestErrorMessage = async (error, fallback) => {
  const data = error.response?.data;

  if (typeof Blob !== "undefined" && data instanceof Blob) {
    try {
      const body = await data.text();
      const parsed = JSON.parse(body);
      return typeof parsed.message === "string" ? parsed.message : fallback;
    } catch {
      return fallback;
    }
  }

  return typeof data?.message === "string" ? data.message : fallback;
};

export default function Documents() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [documents, setDocuments] = useState([]);
  const [sharedDocuments, setSharedDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const [shareDocument, setShareDocument] = useState(null);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [permission, setPermission] = useState("view");
  const [expiresAt, setExpiresAt] = useState("");
  const [sharing, setSharing] = useState(false);
  const uploadInFlight = useRef(false);
  const shareInFlight = useRef(false);
  const deleteInFlight = useRef(false);
  const revokeInFlight = useRef(false);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [pendingRevokeKey, setPendingRevokeKey] = useState(null);

  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const fetchDocuments = async () => {
    setLoading(true);
    setError("");

    try {
      const [myResponse, sharedResponse] = await Promise.all([
        api.get("/documents"),
        api.get("/documents/shared-by-me")
      ]);

      setDocuments(myResponse.data.documents || []);
      setSharedDocuments(sharedResponse.data.documents || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load your documents."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(fetchDocuments);
  }, []);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    if (uploadInFlight.current) return;

    if (!file) {
      setError("Please select a document first.");
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setError("File size must be 25 MB or smaller.");
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "text/plain",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ];
    const supportedExtensions = [".pdf", ".jpg", ".jpeg", ".png", ".txt", ".docx"];
    const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0];

    if (!allowedTypes.includes(file.type) && !supportedExtensions.includes(extension)) {
      setError("Unsupported file type. Please select PDF, JPG, JPEG, PNG, TXT or DOCX.");
      return;
    }

    uploadInFlight.current = true;

    const formData = new FormData();
    formData.append("document", file);

    setUploading(true);
    setError("");
    setMessage("");

    try {
      await api.post("/documents", formData);

      setMessage("Document uploaded successfully.");
      setFile(null);

      const input = document.getElementById("dg-file-input");
      if (input) input.value = "";

      await fetchDocuments();
    } catch (err) {
      setError(err.response?.data?.message || "Document upload failed.");
    } finally {
      uploadInFlight.current = false;
      setUploading(false);
    }
  };

  const handleDownload = async (id, name) => {
    try {
      const response = await api.get(`/documents/${id}/download`, {
        responseType: "blob"
      });

      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      alert(await getRequestErrorMessage(err, "Download failed."));
    }
  };

  const handlePreview = async (doc) => {
    setPreviewLoading(true);
    setError("");

    try {
      const response = await api.get(`/documents/${doc._id}/preview`, {
        responseType: "blob"
      });

      const url = URL.createObjectURL(response.data);
      setPreview({ url, name: doc.originalName });
    } catch (err) {
      setError(await getRequestErrorMessage(err, "Preview is unavailable."));
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    setPreview(null);
  };

  const handleDelete = async (doc) => {
    if (deleteInFlight.current) return;
    const confirmed = window.confirm(
      `Delete "${doc.originalName}" permanently?`
    );

    if (!confirmed) return;

    deleteInFlight.current = true;
    setPendingDeleteId(doc._id);
    try {
      await api.delete(`/documents/${doc._id}`);
      setDocuments((previous) =>
        previous.filter((item) => item._id !== doc._id)
      );
      setSharedDocuments((previous) =>
        previous.filter((item) => item._id !== doc._id)
      );
      setMessage("Document deleted successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Document deletion failed.");
    } finally {
      deleteInFlight.current = false;
      setPendingDeleteId(null);
    }
  };

  const openShare = (doc) => {
    setShareDocument(doc);
    setRecipientEmail("");
    setPermission("view");
    setExpiresAt("");
    setError("");
    setMessage("");
  };

  const handleShare = async (event) => {
    event.preventDefault();
    if (shareInFlight.current) return;

    if (!recipientEmail.trim()) {
      setError("Enter the recipient's registered email address.");
      return;
    }

    shareInFlight.current = true;
    setSharing(true);
    setError("");
    setMessage("");

    try {
      await api.post(`/documents/${shareDocument._id}/share`, {
        recipientEmail: recipientEmail.trim(),
        permission,
        expiresAt: expiresAt || null
      });

      setMessage("Document shared successfully.");
      setShareDocument(null);
      await fetchDocuments();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to share document.");
    } finally {
      shareInFlight.current = false;
      setSharing(false);
    }
  };

  const handleRevoke = async (docId, userId) => {
    const revokeKey = `${docId}-${userId}`;
    if (revokeInFlight.current) return;
    if (!window.confirm("Revoke this user's access to the document?")) {
      return;
    }

    revokeInFlight.current = true;
    setPendingRevokeKey(revokeKey);
    try {
      await api.delete(`/documents/${docId}/share/${userId}`);
      setMessage("Document access revoked.");
      await fetchDocuments();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to revoke access.");
    } finally {
      revokeInFlight.current = false;
      setPendingRevokeKey(null);
    }
  };

  const totalSize = documents.reduce(
    (sum, doc) => sum + (doc.fileSize || 0), 0
  );

  return (
    <div className="dg-app">
      {menuOpen && (
        <div
          className="dg-sidebar-overlay"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={`dg-sidebar ${menuOpen ? "open" : ""}`}>
        <div className="dg-brand">
            <img src="/docguard-logo.png" alt="DocGuard" className="dg-sidebar-logo"/>
        </div>

        <p className="dg-workspace-label">WORKSPACE</p>

        <nav className="dg-navigation">
          <NavLink to="/dashboard" className="dg-nav-item">
            <LayoutDashboard size={18} /> Dashboard
          </NavLink>
          <NavLink to="/documents" className="dg-nav-item">
            <FolderOpen size={18} /> My Documents
          </NavLink>
          <NavLink to="/shared-with-me" className="dg-nav-item">
            <Users size={18} /> Shared With Me
          </NavLink>
          <NavLink to="/shared-by-me" className="dg-nav-item">
            <Share2 size={18} /> Shared By Me
          </NavLink>
          <NavLink to="/activities" className="dg-nav-item">
            <Activity size={18} /> Activity Logs
          </NavLink>
        </nav>

        <div className="dg-security-card">
          <Lock size={20} />
          <div>
            <strong>Secure Workspace</strong>
            <p>Your documents are protected by access controls.</p>
          </div>
        </div>

        <div className="dg-sidebar-bottom">
          <div className="dg-user-info">
            <div className="dg-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div className="dg-user-details">
              <strong>{user?.name || "User"}</strong>
              <small>{user?.email}</small>
            </div>
          </div>

          <button className="dg-logout" onClick={handleLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </aside>

      <main className="dg-main">
        <header className="dg-topbar">
          <div className="dg-topbar-left">
            <button
              className="dg-menu-button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1>My Documents</h1>
              <p>Upload, organize and manage your secure files.</p>
            </div>
          </div>

          <button
            className="dg-primary-btn"
            onClick={() => document.getElementById("dg-file-input")?.click()}
          >
            <Upload size={16} /> Choose File
          </button>
        </header>

        {error && <div className="dg-error" role="alert">{error}</div>}
        {message && <div className="success" role="status" aria-live="polite">{message}</div>}

        <section className="dg-stats-grid">
          <div className="dg-stat-card">
            <div className="dg-stat-icon blue"><FileText size={21} /></div>
            <p>Total Documents</p>
            <h2>{documents.length}</h2>
            <small>Your uploaded files</small>
          </div>

          <div className="dg-stat-card">
            <div className="dg-stat-icon teal"><Lock size={21} /></div>
            <p>Storage Used</p>
            <h2>{formatSize(totalSize)}</h2>
            <small>Across your documents</small>
          </div>

          <div className="dg-stat-card">
            <div className="dg-stat-icon purple"><Share2 size={21} /></div>
            <p>Shared Documents</p>
            <h2>{sharedDocuments.length}</h2>
            <small>Documents shared by you</small>
          </div>

          <div className="dg-stat-card">
            <div className="dg-stat-icon orange"><ShieldCheck size={21} /></div>
            <p>Security</p>
            <h2>Protected</h2>
            <small>Access-controlled workspace</small>
          </div>
        </section>

        <section className="dg-panel dg-upload-panel">
          <div className="dg-panel-heading">
            <div>
              <h3>Upload a Document</h3>
              <p>Add a file to your secure workspace.</p>
            </div>
            <Upload size={21} />
          </div>

          <form onSubmit={handleUpload} aria-busy={uploading}>
            <label className="dg-drop-area" htmlFor="dg-file-input">
              <div className="dg-upload-icon"><Upload size={27} /></div>
              <strong>{file ? file.name : "Choose a file to upload"}</strong>
              <span>
                Click to browse your device · PDF, JPG, JPEG, PNG, TXT or DOCX ·
                Maximum 25 MB
              </span>
            </label>

            <input
              id="dg-file-input"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.txt,.docx"
              className="dg-hidden-input"
              onChange={(event) => {
                setFile(event.target.files?.[0] || null);
                setError("");
                setMessage("");
              }}
            />

            <div className="dg-upload-actions">
              {file && (
                <button
                  type="button"
                  className="dg-secondary-btn"
                  onClick={() => {
                    setFile(null);
                    document.getElementById("dg-file-input").value = "";
                  }}
                >
                  Remove file
                </button>
              )}
              <button
                type="submit"
                className="dg-primary-btn"
                disabled={uploading || !file}
              >
                <Upload size={16} />
                {uploading ? "Uploading..." : "Upload Securely"}
              </button>
            </div>
          </form>
        </section>

        <section className="dg-panel dg-documents-panel">
          <div className="dg-panel-heading">
            <div>
              <h3>All Documents</h3>
              <p>Manage your uploaded files and permissions.</p>
            </div>
            <button className="dg-secondary-btn" onClick={fetchDocuments}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="dg-empty" role="status" aria-live="polite">Loading your documents...</div>
          ) : documents.length === 0 ? (
            <div className="dg-empty">
              <FolderOpen size={38} />
              <h3>No documents yet</h3>
              <p>Upload your first document to get started.</p>
            </div>
          ) : (
            <div className="dg-table-wrap">
              <table className="dg-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Size</th>
                    <th>Uploaded</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc._id}>
                      <td>
                        <div className="dg-table-file">
                          <div className="dg-file-icon">
                            <FileText size={19} />
                          </div>
                          <div>
                            <strong>{doc.originalName}</strong>
                            <small>{doc.mimeType || "Document"}</small>
                          </div>
                        </div>
                      </td>
                      <td>{formatSize(doc.fileSize)}</td>
                      <td>{formatDate(doc.createdAt)}</td>
                      <td>
                        <div className="dg-table-actions">
                          <button
                            className="dg-icon-btn"
                            title="Preview"
                            aria-label={`Preview ${doc.originalName}`}
                            onClick={() => handlePreview(doc)}
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            className="dg-icon-btn"
                            title="Download"
                            aria-label={`Download ${doc.originalName}`}
                            onClick={() => handleDownload(doc._id, doc.originalName)}
                          >
                            <Download size={16} />
                          </button>
                          <button
                            className="dg-icon-btn"
                            title="Share"
                            aria-label={`Share ${doc.originalName}`}
                            onClick={() => openShare(doc)}
                          >
                            <Share2 size={16} />
                          </button>
                          <button
                            className="dg-icon-btn danger"
                            title="Delete"
                            aria-label={`Delete ${doc.originalName}`}
                            disabled={pendingDeleteId === doc._id}
                            onClick={() => handleDelete(doc)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="dg-panel dg-shared-panel">
          <div className="dg-panel-heading">
            <div>
              <h3>Sharing Access</h3>
              <p>People who currently have access to your documents.</p>
            </div>
            <Users size={20} />
          </div>

          {sharedDocuments.length === 0 ? (
            <div className="dg-empty">
              <Users size={34} />
              <p>You haven't shared any documents yet.</p>
            </div>
          ) : (
            <div className="dg-table-wrap">
              <table className="dg-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Recipient</th>
                    <th>Permission</th>
                    <th>Access</th>
                  </tr>
                </thead>
                <tbody>
                  {sharedDocuments.flatMap((doc) =>
                    (doc.sharedWith || []).map((share) => (
                      <tr key={`${doc._id}-${share.user?._id || share.user}`}>
                        <td>{doc.originalName}</td>
                        <td>
                          {share.user?.name || share.user?.email || "User"}
                          {share.user?.email && (
                            <small className="dg-recipient-email">
                              {share.user.email}
                            </small>
                          )}
                        </td>
                        <td>
                          <span className="dg-permission">
                            {share.permission}
                          </span>
                        </td>
                        <td>
                          <button
                            className="dg-revoke-btn"
                            disabled={pendingRevokeKey === `${doc._id}-${share.user?._id || share.user}`}
                            aria-label={`Revoke access to ${doc.originalName}`}
                            onClick={() =>
                              handleRevoke(
                                doc._id,
                                share.user?._id || share.user
                              )
                            }
                          >
                            Revoke
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="dg-footer">
          <ShieldCheck size={14} />
          DocGuard · Secure Document Sharing & Access Management
        </footer>
      </main>

      {shareDocument && (
        <div className="dg-modal-backdrop" onClick={() => setShareDocument(null)}>
          <div
            className="dg-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dg-modal-heading">
              <div>
                <h2 id="share-modal-title">Share Document</h2>
                <p>{shareDocument.originalName}</p>
              </div>
              <button
                className="dg-modal-close"
                onClick={() => setShareDocument(null)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleShare} aria-busy={sharing}>
              <label htmlFor="share-recipient-email">Recipient email</label>
              <input
                className="dg-modal-input"
                type="email"
                id="share-recipient-email"
                autoComplete="email"
                placeholder="Enter registered user's email"
                value={recipientEmail}
                onChange={(event) => setRecipientEmail(event.target.value)}
                required
              />

              <label htmlFor="share-permission">Access permission</label>
              <select
                className="dg-modal-input"
                id="share-permission"
                value={permission}
                onChange={(event) => setPermission(event.target.value)}
              >
                <option value="view">View only</option>
                <option value="download">View and download</option>
              </select>

              <label htmlFor="share-expiry">Access expiry (optional)</label>
              <input
                className="dg-modal-input"
                type="datetime-local"
                id="share-expiry"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
              />

              <p className="dg-modal-note">
                The recipient must already have a DocGuard account.
              </p>

              <button
                className="dg-primary-btn dg-modal-submit"
                type="submit"
                disabled={sharing}
              >
                <Share2 size={16} />
                {sharing ? "Sharing..." : "Share Document"}
              </button>
            </form>
          </div>
        </div>
      )}

      {preview && (
        <div className="dg-preview-backdrop">
          <div className="dg-preview-modal" role="dialog" aria-modal="true" aria-labelledby="document-preview-title">
            <div className="dg-preview-header">
              <strong id="document-preview-title">{preview.name}</strong>
              <button onClick={closePreview} aria-label="Close preview">
                <X size={20} />
              </button>
            </div>
            <iframe
              title={`Preview of ${preview.name}`}
              src={preview.url}
              className="dg-preview-frame"
            />
          </div>
        </div>
      )}

      {previewLoading && (
        <div className="dg-preview-loading">Preparing document preview...</div>
      )}
    </div>
  );
}
