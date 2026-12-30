import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, FolderOpen, Users,
  Share2, Activity, LogOut, FileText, RefreshCw,
  Trash2, Lock, Clock, Menu
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import api from "../services/api";

export default function SharedByMe() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [revoking, setRevoking] = useState(null);
  const revokeInFlight = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const fetchDocuments = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/documents/shared-by-me");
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

  const handleRevoke = async (documentId, userId, recipientName) => {
    if (revokeInFlight.current) return;
    const confirmed = window.confirm(
      `Revoke document access for ${recipientName}?`
    );

    if (!confirmed) return;

    revokeInFlight.current = true;
    setRevoking(`${documentId}-${userId}`);
    try {
      await api.delete(
        `/documents/${documentId}/share/${userId}`
      );

      setMessage("Access revoked successfully.");
      await fetchDocuments();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to revoke access."
      );
    } finally {
      revokeInFlight.current = false;
      setRevoking(null);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const formatDate = (date) => {
    if (!date) return "No expiry";
    return new Date(date).toLocaleDateString();
  };

  const getUser = (shared) => {
    return typeof shared.user === "object"
      ? shared.user
      : null;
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
              <span className="muted">Workspace / Sharing</span>
              <h2>Shared By Me</h2>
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

        {error && <div className="dg-error" role="alert">{error}</div>}
        {message && <div className="success" role="status" aria-live="polite">{message}</div>}

        <section className="dg-welcome">
          <div>
            <h1>Manage shared access</h1>
            <p>
              Track recipients and manage permissions for your documents.
            </p>
          </div>
          <Lock size={35} />
        </section>

        <section className="dg-panel">
          <div className="dg-panel-heading">
            <div>
              <h3>Documents Shared by You</h3>
              <p>Manage who can access your documents.</p>
            </div>
            <span>
              {documents.reduce(
                (total, doc) => total + (doc.sharedWith?.length || 0),
                0
              )} recipients
            </span>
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
              <Share2 size={38} />
              <h3>No shared documents</h3>
              <p>
                Documents you share with other users will appear here.
              </p>
            </div>
          ) : (
            <div className="dg-table-wrap">
              <table className="dg-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Recipient</th>
                    <th>Permission</th>
                    <th>Shared On</th>
                    <th>Expires On</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {documents.flatMap((doc) =>
                    (doc.sharedWith || []).map((share, index) => {
                      const recipient = getUser(share);

                      const recipientId =
                        recipient?._id ||
                        (typeof share.user === "string"
                          ? share.user
                          : null);

                      const recipientName =
                        recipient?.name ||
                        recipient?.email ||
                        "Recipient";

                      return (
                        <tr key={`${doc._id}-${recipientId || index}`}>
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
                            <div>
                              <strong>{recipientName}</strong>
                              {recipient?.name && (
                                <p className="muted">
                                  {recipient.email}
                                </p>
                              )}
                            </div>
                          </td>

                          <td>
                            <span className="dg-permission">
                              {share.permission === "download"
                                ? "View & Download"
                                : "View Only"}
                            </span>
                          </td>

                          <td>
                            {formatDate(share.sharedAt)}
                          </td>

                          <td>
                            <span>
                              <Clock size={14} />
                              {" "}
                              {formatDate(share.expiresAt)}
                            </span>
                          </td>

                          <td>
                            <button
                              className="dg-revoke-btn"
                              disabled={!recipientId || revoking === `${doc._id}-${recipientId}`}
                              aria-label={`Revoke access to ${doc.originalName || doc.fileName} for ${recipientName}`}
                              onClick={() =>
                                handleRevoke(
                                  doc._id,
                                  recipientId,
                                  recipientName
                                )
                              }
                            >
                              <Trash2 size={15} />
                              Revoke
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="dg-footer">
          <Lock size={14} />
          You control who can access your documents.
        </footer>
      </main>
    </div>
  );
}
