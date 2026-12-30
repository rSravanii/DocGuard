import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Mail, Lock, User } from "lucide-react";
import { useAuth } from "../context/useAuth";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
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
      await register(name, email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="dg-auth-page dg-register-page">

      {/* LEFT SIDE - REGISTRATION FORM */}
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

            <h1>Create your account</h1>

            <p>
              Join DocGuard and securely manage your documents.
            </p>
          </div>

          {error && (
            <div className="dg-auth-error" role="alert">{error}</div>
          )}

          <form onSubmit={handleSubmit} aria-busy={loading}>

            <label className="dg-auth-label" htmlFor="register-name">
              Full Name
            </label>

            <div className="dg-auth-input">
              <User size={19} />
              <input
                type="text"
                id="register-name"
                autoComplete="name"
                maxLength={100}
                placeholder="Enter your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <label className="dg-auth-label" htmlFor="register-email">
              Email Address
            </label>

            <div className="dg-auth-input">
              <Mail size={19} />
              <input
                type="email"
                id="register-email"
                autoComplete="email"
                maxLength={254}
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <label className="dg-auth-label" htmlFor="register-password">
              Password
            </label>

            <div className="dg-auth-input">
              <Lock size={19} />
              <input
                type="password"
                id="register-password"
                autoComplete="new-password"
                placeholder="8 to 256 characters"
                minLength={8}
                maxLength={256}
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
              {loading ? "Creating account..." : "Create Account"}
            </button>

          </form>

          <p className="dg-auth-switch">
            Already registered?
            <Link to="/login"> Sign In</Link>
          </p>

          <div className="dg-auth-security">
            <ShieldCheck size={17} />
            <span>Your documents are protected with secure access.</span>
          </div>

        </div>
      </section>

      {/* RIGHT SIDE - DOCGUARD BRANDING */}
      <section className="dg-auth-brand">
        <img
          src="/docguard-logo.png"
          alt="DocGuard - Secure Document Sharing"
          className="dg-auth-image"
        />
      </section>

    </div>
  );
}
