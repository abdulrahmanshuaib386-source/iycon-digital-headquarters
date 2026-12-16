import { useState } from "react";
import AuthLayout from "./AuthLayout.jsx";
import { supabase } from "./AuthContext.jsx";

export default function SignIn({ onRegister, onForgot, onBack, onSignedIn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (!supabase) {
      setError(
        "Authentication is not configured. Please contact the platform administrator."
      );
      return;
    }

    if (!email.trim() || !password) {
      setError("Enter your email address and password.");
      return;
    }

    setBusy(true);

    try {
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError) {
        const message = signInError.message || "";

        if (/email not confirmed/i.test(message)) {
          setError(
            "Your email address has not been confirmed. Please check your inbox for the confirmation email before signing in."
          );
        } else if (/invalid login credentials/i.test(message)) {
          setError(
            "The email address or password is incorrect. Check your details and try again."
          );
        } else {
          setError(message || "We could not sign you in. Please try again.");
        }
        return;
      }

      if (!data?.session || !data?.user) {
        setError("Sign-in could not be completed. Please try again.");
        return;
      }

      onSignedIn?.(data.user);
    } catch (signInException) {
      setError(
        signInException?.message ||
          "A connection problem prevented sign-in. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue to your IYCON member space."
      onBack={onBack}
    >
      <form className="iy-auth-form" onSubmit={submit}>
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />
        </label>

        <label>
          Password
          <div className="iy-password-field">
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              required
            />
            <button
              type="button"
              className="iy-password-toggle"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </label>

        {error && (
          <p className="iy-auth-error" role="alert">
            {error}
          </p>
        )}

        <button className="iy-auth-submit" type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in securely"} <span>→</span>
        </button>
      </form>

      <div className="iy-auth-links">
        <button type="button" onClick={onForgot}>
          Forgot password?
        </button>
        <span>
          New to IYCON?{" "}
          <button type="button" onClick={onRegister}>
            Create account
          </button>
        </span>
      </div>

      <p className="iy-auth-privacy">
        Your account credentials are protected. Your email address is never
        displayed in the member directory.
      </p>
    </AuthLayout>
  );
}
