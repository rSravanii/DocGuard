import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ShieldCheck, LayoutDashboard, FolderOpen, Users,
  Share2, Activity, LogOut, RefreshCw, Upload,
  Download, Eye, Trash2, Lock, FileText, Clock, Menu
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import api from "../services/api";

const activityIcons = {
  upload: Upload,
  share: Share2,
  view: Eye,
  download: Download,
  revoke: Lock,
  delete: Trash2
};

export default function Activities() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const fetchActivities = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/activities");
      const data = response.data;

      const list = Array.isArray(data)
        ? data
        : data.activities || [];

      setActivities(list);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load activity history."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(fetchActivities);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  };

  const getActorName = (activity) => {
    if (typeof activity.actor === "object") {
      return activity.actor?.name || activity.actor?.email || "User";
    }

    return "User";
  };

  const getDocumentName = (activity) => {
    if (typeof activity.document === "object") {
      return (
        activity.document?.originalName ||
        activity.document?.fileName ||
        "Document"
      );
    }

    return "Document";
  };

  const getDescription = (activity) => {
    const action = activity.action;

    const descriptions = {
      upload: "uploaded a document",
      share: "shared a document",
      view: "viewed a document",
      download: "downloaded a document",
      revoke: "revoked document access",
      delete: "deleted a document"
    };

    return descriptions[action] || "performed an action";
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
              <span className="muted">Workspace / Security</span>
              <h2>Activity History</h2>
            </div>
          </div>

          <button
            className="dg-secondary-btn"
            onClick={fetchActivities}
            disabled={loading}
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        <section className="dg-welcome">
          <div>
            <h1>Security activity</h1>
            <p>
              Track important actions performed on your documents.
            </p>
          </div>
          <ShieldCheck size={38} />
        </section>

        <section className="dg-panel">
          <div className="dg-panel-heading">
            <div>
              <h3>Recent Activity</h3>
              <p>Your document activity timeline</p>
            </div>
            <span>{activities.length} activities</span>
          </div>

          {loading ? (
            <div className="dg-empty">
              <RefreshCw size={25} />
              <p role="status" aria-live="polite">Loading activity history...</p>
            </div>
          ) : error ? (
            <div className="dg-error" role="alert">{error}</div>
          ) : activities.length === 0 ? (
            <div className="dg-empty">
              <Activity size={38} />
              <h3>No activity recorded yet</h3>
              <p>Your document actions will appear here.</p>
            </div>
          ) : (
            <div className="dg-activity-list">
              {activities.map((item) => {
                const Icon = activityIcons[item.action] || FileText;

                return (
                  <div className="dg-activity-item" key={item._id}>
                    <div className="dg-file-icon">
                      <Icon size={19} />
                    </div>

                    <div className="dg-activity-details">
                      <strong>
                        {getActorName(item)} {getDescription(item)}
                      </strong>
                      <p>{getDocumentName(item)}</p>

                      {item.details && (
                        <p className="muted">{item.details}</p>
                      )}
                    </div>

                    <span className="dg-activity-date">
                      <Clock size={14} />
                      {formatDate(item.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <footer className="dg-footer">
          <Lock size={14} />
          DocGuard maintains an activity record for document security.
        </footer>
      </main>
    </div>
  );
}
