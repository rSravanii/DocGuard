import { useEffect, useRef, useState } from "react";
import { useNavigate, NavLink } from "react-router-dom";
import {
  ShieldCheck, FileText, Upload, LogOut,
  FolderOpen, Users, Activity,
  LayoutDashboard, Share2, Clock, Download,
  Trash2, Menu, Lock
} from "lucide-react";

import { useAuth } from "../context/useAuth";
import api from "../services/api";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [documents, setDocuments] = useState([]);
  const [sharedWithMe, setSharedWithMe] = useState([]);
  const [sharedByMe, setSharedByMe] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const deleteInFlight = useRef(false);

  const fetchDashboard = async () => {
    try {
      setError("");

      const results = await Promise.allSettled([
        api.get("/documents"),
        api.get("/documents/shared-with-me"),
        api.get("/documents/shared-by-me"),
        api.get("/activities")
      ]);

      if (results[0].status === "fulfilled") {
        setDocuments(results[0].value.data.documents || []);
      } else {
        throw results[0].reason;
      }

      setSharedWithMe(
        results[1].status === "fulfilled"
          ? results[1].value.data.documents || []
          : []
      );

      setSharedByMe(
        results[2].status === "fulfilled"
          ? results[2].value.data.documents || []
          : []
      );

      setActivities(
        results[3].status === "fulfilled"
          ? results[3].value.data.activities || []
          : []
      );

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load dashboard information"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(fetchDashboard);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleDownload = async (id, name) => {
    try {
      const response = await api.get(
        `/documents/${id}/download`,
        { responseType: "blob" }
      );

      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");

      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      alert("Document download failed. Check your access permission.");
    }
  };

  const handleDelete = async (id) => {
    if (deleteInFlight.current) return;
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this document?"
    );

    if (!confirmed) return;

    deleteInFlight.current = true;
    try {
      await api.delete(`/documents/${id}`);
      setDocuments((previous) =>
        previous.filter((doc) => doc._id !== id)
      );
      await fetchDashboard();
    } catch (err) {
      alert(
        err.response?.data?.message ||
        "Document deletion failed"
      );
    } finally {
      deleteInFlight.current = false;
    }
  };

  const totalSize = documents.reduce(
    (sum, doc) => sum + (doc.fileSize || 0),
    0
  );

  const formatSize = (bytes) => {
    if (!bytes) return "0 KB";
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const navigation = [
    {
      label: "Dashboard",
      path: "/dashboard",
      icon: LayoutDashboard
    },
    {
      label: "My Documents",
      path: "/documents",
      icon: FolderOpen
    },
    {
      label: "Shared With Me",
      path: "/shared-with-me",
      icon: Users
    },
    {
      label: "Shared By Me",
      path: "/shared-by-me",
      icon: Share2
    },
    {
      label: "Activity Logs",
      path: "/activities",
      icon: Activity
    }
  ];

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="dg-app">

      {menuOpen && (
        <div
          className="dg-sidebar-overlay"
          onClick={closeMenu}
        />
      )}

      <aside className={`dg-sidebar ${menuOpen ? "open" : ""}`}>

        <div className="dg-brand">
            <img src="/docguard-logo.png" alt="DocGuard" className="dg-sidebar-logo"/>
        </div>

        <div className="dg-workspace-label">WORKSPACE</div>

        <nav className="dg-navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/dashboard"}
                className={({ isActive }) =>
                  `dg-nav-item ${isActive ? "active" : ""}`
                }
                onClick={closeMenu}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="dg-security-card">
          <Lock size={19} />
          <div>
            <strong>Your files are protected</strong>
            <p>Secure document access management</p>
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

          <button
            className="dg-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <main className="dg-main">

        <header className="dg-topbar">
          <div className="dg-topbar-left">
            <button
              className="dg-menu-button"
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={22} />
            </button>

            <div>
              <h1>Dashboard</h1>
              <p>Welcome back, {user?.name || "User"}!</p>
            </div>
          </div>

          <button
            className="dg-primary-btn"
            onClick={() => navigate("/documents")}
          >
            <Upload size={18} />
            Upload Document
          </button>
        </header>

        {error && (
          <div className="dg-error" role="alert">
            {error}
          </div>
        )}

        <section className="dg-welcome">
          <div>
            <span className="dg-eyebrow">YOUR SECURE WORKSPACE</span>
            <h2>Manage your documents securely.</h2>
            <p>
              Upload, organize, share and monitor your
              important documents with DocGuard.
            </p>
          </div>

          <div className="dg-welcome-icon">
            <ShieldCheck size={76} />
          </div>
        </section>

        <section className="dg-stats-grid">

          <div className="dg-stat-card">
            <div className="dg-stat-icon blue">
              <FileText size={22} />
            </div>
            <p>Total Documents</p>
            <h2>{loading ? "..." : documents.length}</h2>
            <small>Your uploaded files</small>
          </div>

          <div className="dg-stat-card">
            <div className="dg-stat-icon teal">
              <FolderOpen size={22} />
            </div>
            <p>Storage Used</p>
            <h2>{loading ? "..." : formatSize(totalSize)}</h2>
            <small>Across your documents</small>
          </div>

          <div className="dg-stat-card">
            <div className="dg-stat-icon purple">
              <Share2 size={22} />
            </div>
            <p>Shared By Me</p>
            <h2>{loading ? "..." : sharedByMe.length}</h2>
            <small>Documents you've shared</small>
          </div>

          <div className="dg-stat-card">
            <div className="dg-stat-icon orange">
              <Users size={22} />
            </div>
            <p>Shared With Me</p>
            <h2>{loading ? "..." : sharedWithMe.length}</h2>
            <small>Documents received</small>
          </div>

        </section>

        <section className="dg-content-grid">

          <div className="dg-panel dg-documents-panel">

            <div className="dg-panel-heading">
              <div>
                <h3>Recent Documents</h3>
                <p>Your latest uploaded documents</p>
              </div>

              <button
                className="dg-text-btn"
                onClick={() => navigate("/documents")}
              >
                View all
              </button>
            </div>

            {loading ? (
              <div className="dg-empty">
                Loading documents...
              </div>
            ) : documents.length === 0 ? (
              <div className="dg-empty">
                <FileText size={42} />
                <h3>No documents yet</h3>
                <p>Upload your first document to get started.</p>

                <button
                  className="dg-primary-btn"
                  onClick={() => navigate("/documents")}
                >
                  <Upload size={17} />
                  Upload Document
                </button>
              </div>
            ) : (
              <div className="dg-document-list">
                {documents.slice(0, 5).map((doc) => (
                  <div className="dg-document-row" key={doc._id}>
                    <div className="dg-file-icon">
                      <FileText size={21} />
                    </div>

                    <div className="dg-file-info">
                      <strong>{doc.originalName}</strong>
                      <small>
                        {formatSize(doc.fileSize)} ·{" "}
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </small>
                    </div>

                    <button
                      className="dg-icon-btn"
                      title="Download"
                      aria-label={`Download ${doc.originalName}`}
                      onClick={() =>
                        handleDownload(doc._id, doc.originalName)
                      }
                    >
                      <Download size={18} />
                    </button>

                    <button
                      className="dg-icon-btn danger"
                      title="Delete"
                      aria-label={`Delete ${doc.originalName}`}
                      onClick={() => handleDelete(doc._id)}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}

          </div>

          <div className="dg-panel dg-activity-panel">

            <div className="dg-panel-heading">
              <div>
                <h3>Recent Activity</h3>
                <p>Your latest security events</p>
              </div>

              <Activity size={21} />
            </div>

            {loading ? (
              <div className="dg-empty">
                Loading activity...
              </div>
            ) : activities.length === 0 ? (
              <div className="dg-empty">
                <Clock size={38} />
                <h3>No activity yet</h3>
                <p>Your document activity will appear here.</p>
              </div>
            ) : (
              <div className="dg-activity-list">
                {activities.slice(0, 6).map((activity) => (
                  <div
                    className="dg-activity-item"
                    key={activity._id}
                  >
                    <div className="dg-activity-dot">
                      <Activity size={15} />
                    </div>

                    <div>
                      <strong>
                        {activity.action?.charAt(0).toUpperCase()}
                        {activity.action?.slice(1)}
                      </strong>

                      <p>{activity.details}</p>

                      <small>
                        {new Date(activity.createdAt).toLocaleString()}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              className="dg-text-btn dg-activity-link"
              onClick={() => navigate("/activities")}
            >
              View all activity
            </button>

          </div>

        </section>

        <footer className="dg-footer">
          <ShieldCheck size={16} />
          DocGuard · Secure Document Sharing & Access Management
        </footer>

      </main>
    </div>
  );
}
