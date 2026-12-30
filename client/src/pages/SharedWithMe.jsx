import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, FolderOpen, Users,
  Share2, Activity, LogOut, FileText, Download,
  Eye, RefreshCw, Lock, Menu
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import api from "../services/api";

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

export default function SharedWithMe() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewName, setPreviewName] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const userId = user?._id || user?.id;

  const fetchDocuments = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/documents/shared-with-me");

      const data = response.data;
      const list = Array.isArray(data)
        ? data
        : data.documents || data.sharedDocuments || [];

      setDocuments(list);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load shared documents."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(fetchDocuments);
  }, []);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const getMyPermission = (doc) => {
    const share = doc.sharedWith?.find((item) => {
      const sharedUserId =
        typeof item.user === "object"
          ? item.user?._id
          : item.user;

      return String(sharedUserId) === String(userId);
    });

    return share?.permission || doc.permission || "view";
  };

  const handlePreview = async (doc) => {
    try {
      const response = await api.get(
        `/documents/${doc._id}/preview`,
        { responseType: "blob" }
      );

      const url = URL.createObjectURL(response.data);
      setPreviewUrl(url);
      setPreviewName(doc.originalName || doc.fileName);
    } catch (err) {
      alert(await getRequestErrorMessage(err, "Preview failed."));
    }
  };

  const handleDownload = async (doc) => {
    try {
      const response = await api.get(
        `/documents/${doc._id}/download`,
        { responseType: "blob" }
      );

      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");

      link.href = url;
      link.download = doc.originalName || doc.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      alert(await getRequestErrorMessage(err, "Download failed."));
    }
  };

  const closePreview = () => {
    setPreviewUrl("");
    setPreviewName("");
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const formatDate = (date) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString();
  };

  const formatSize = (bytes) => {
    if (!bytes) return "—";
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="dg-app">
      {menuOpen && <div className="dg-sidebar-overlay" onClick={() => setMenuOpen(false)} />}
      <aside className={`dg-sidebar ${menuOpen ? "open" : ""}`}>
        <div className="dg-brand">
            <img src="/docguard-logo.png" alt="DocGuard" className="dg-sidebar-logo"/>
        </div>

        <p className="dg-workspace-label">WORKSPACE</p>

        <nav className="dg-navigation">
          <NavLink to="/dashboard" className="dg-nav-item" onClick={() => setMenuOpen(false)}>
            <LayoutDashboard size={19} /> Dashboard
          </NavLink>

          <NavLink to="/documents" className="dg-nav-item" onClick={() => setMenuOpen(false)}>
            <FolderOpen size={19} /> My Documents
          </NavLink>

          <NavLink to="/shared-with-me" className="dg-nav-item" onClick={() => setMenuOpen(false)}>
            <Users size={19} /> Shared With Me
          </NavLink>

          <NavLink to="/shared-by-me" className="dg-nav-item" onClick={() => setMenuOpen(false)}>
            <Share2 size={19} /> Shared By Me
          </NavLink>

          <NavLink to="/activities" className="dg-nav-item" onClick={() => setMenuOpen(false)}>
            <Activity size={19} /> Activity
          </NavLink>
        </nav>

        <div className="dg-sidebar-bottom">
          <div className="dg-user-info">
            <div className="dg-avatar">
              {(user?.name || "U").charAt(0).toUpperCase()}
            </div>
            <div className="dg-user-details">
              <strong>{user?.name || "User"}</strong>
              <span>{user?.email || ""}</span>
            </div>
          </div>

          <button className="dg-logout" onClick={handleLogout}>
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>

      <main className="dg-main">
        <header className="dg-topbar">
          <div className="dg-topbar-left">
            <button className="dg-menu-button" onClick={() => setMenuOpen(true)} aria-label="Open menu">
              <Menu size={20} />
            </button>
            <div>
              <span className="muted">Workspace / Documents</span>
              <h2>Shared With Me</h2>
            </div>
          </div>

          <button
            className="dg-secondary-btn"
            onClick={fetchDocuments}
            disabled={loading}
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        <section className="dg-welcome">
          <div>
            <h1>Documents shared with you</h1>
            <p>
              Access documents securely shared by other DocGuard users.
            </p>
          </div>
          <Lock size={35} />
        </section>

        <section className="dg-panel">
          <div className="dg-panel-heading">
            <div>
              <h3>Shared Documents</h3>
              <p>Documents available to your account</p>
            </div>
            <span>{documents.length} documents</span>
          </div>

          {loading ? (
            <div className="dg-empty">
              <RefreshCw size={25} />
              <p role="status" aria-live="polite">Loading shared documents...</p>
            </div>
          ) : error ? (
            <div className="dg-error" role="alert">{error}</div>
          ) : documents.length === 0 ? (
            <div className="dg-empty">
              <FileText size={38} />
              <h3>No shared documents yet</h3>
              <p>
                Documents shared with your account will appear here.
              </p>
            </div>
          ) : (
            <div className="dg-table-wrap">
              <table className="dg-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Shared By</th>
                    <th>Permission</th>
                    <th>Size</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {documents.map((doc) => {
                    const permission = getMyPermission(doc);
                    const owner =
                      typeof doc.owner === "object"
                        ? doc.owner
                        : null;

                    return (
                      <tr key={doc._id}>
                        <td>
                          <div className="dg-table-file">
                            <div className="dg-file-icon">
                              <FileText size={20} />
                            </div>
                            <strong>
                              {doc.originalName || doc.fileName}
                            </strong>
                          </div>
                        </td>

                        <td>
                          {owner?.name || owner?.email || "Document owner"}
                        </td>

                        <td>
                          <span className="dg-permission">
                            {permission === "download"
                              ? "View & Download"
                              : "View Only"}
                          </span>
                        </td>

                        <td>{formatSize(doc.fileSize)}</td>

                        <td>
                          {formatDate(doc.createdAt)}
                        </td>

                        <td>
                          <div className="dg-table-actions">
                            <button
                              className="dg-icon-btn"
                              title="Preview"
                              aria-label={`Preview ${doc.originalName || doc.fileName}`}
                              onClick={() => handlePreview(doc)}
                            >
                              <Eye size={17} />
                            </button>

                            {permission === "download" && (
                              <button
                                className="dg-icon-btn"
                                title="Download"
                                aria-label={`Download ${doc.originalName || doc.fileName}`}
                                onClick={() => handleDownload(doc)}
                              >
                                <Download size={17} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="dg-footer">
          <Lock size={14} />
          Your documents are protected by DocGuard access controls.
        </footer>
      </main>

      {previewUrl && (
        <div className="dg-preview-backdrop">
          <div className="dg-preview-modal" role="dialog" aria-modal="true" aria-labelledby="shared-preview-title">
            <div className="dg-preview-header">
              <strong id="shared-preview-title">{previewName}</strong>
              <button onClick={closePreview} aria-label="Close preview">✕</button>
            </div>

            <iframe
              src={previewUrl}
              title="Document Preview"
              className="dg-preview-frame"
            />
          </div>
        </div>
      )}
    </div>
  );
}
