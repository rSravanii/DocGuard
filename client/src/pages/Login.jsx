import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Mail, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/useAuth";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="dg-auth-page">
      <section className="dg-auth-brand">
        <img
          src="/docguard-logo.png"
          alt="DocGuard - Secure Document Sharing"
          className="dg-auth-image"
        />
      </section>

      <section className="dg-auth-form-section">
        <div className="dg-auth-form-container">
          <div className="dg-auth-mobile-logo">
            <ShieldCheck size={30} />
            <span>DocGuard</span>
          </div>

          <div className="dg-auth-heading">
            <span className="dg-auth-eyebrow">
              SECURE DOCUMENT MANAGEMENT
            </span>
            <h1>Welcome back</h1>
            <p>Sign in to access your secure documents.</p>
          </div>

          {error && (
            <div className="dg-auth-error" role="alert">{error}</div>
          )}

          <form onSubmit={handleSubmit} aria-busy={loading}>
            <label className="dg-auth-label" htmlFor="login-email">
              Email Address
            </label>

            <div className="dg-auth-input">
              <Mail size={19} />
              <input
                type="email"
                id="login-email"
                autoComplete="email"
                maxLength={254}
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <label className="dg-auth-label" htmlFor="login-password">
              Password
            </label>

            <div className="dg-auth-input">
              <Lock size={19} />
              <input
                type="password"
                id="login-password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="dg-auth-submit"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="dg-auth-switch">
            Don't have an account?
            <Link to="/register"> Create Account</Link>
          </p>

          <div className="dg-auth-security">
            <ShieldCheck size={17} />
            <span>Your documents are protected with secure access.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
