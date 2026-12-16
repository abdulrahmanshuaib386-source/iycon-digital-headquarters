import { useState } from "react";
import AuthLayout from "./AuthLayout.jsx";
import LocationSelector from "./LocationSelector.jsx";
import { supabase } from "./AuthContext.jsx";

const initial = {
  full_name: "",
  phone_number: "",
  state: "",
  area_of_residence: "",
  lga: "",
  locality: "",
  clan_name: "",
  family_name: "",
  date_of_birth: "",
  occupation: "",
  bio: "",
};

export default function Register({ onSignIn, onBack, onRegistered }) {
  const [form, setForm] = useState(initial);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const set = (key, value) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }

    if (password !== confirm) {
      setError("Your passwords do not match.");
      return;
    }

    if (!supabase) {
      setError("Authentication is not configured. Please contact the platform administrator.");
      return;
    }

    setBusy(true);

    try {
      const metadata = {
        full_name: form.full_name.trim(),
        display_name: form.full_name.trim(),
        phone_number: form.phone_number.trim(),
        state_of_residence: form.state || null,
        area_of_residence: form.area_of_residence.trim(),
        lga: form.lga || null,
        locality: form.locality || null,
        clan_name: form.clan_name.trim(),
        family_name: form.family_name.trim(),
        date_of_birth: form.date_of_birth || null,
        occupation: form.occupation.trim(),
        bio: form.bio.trim(),
      };

      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: metadata },
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      if (!data.user) {
        setError("Supabase did not return a user account. Please try again.");
        return;
      }

      if (data.session) {
        onRegistered?.(data.user);
      } else {
        setSuccess(
          "Your account was created successfully. Check your email to confirm your address before signing in."
        );
      }
    } catch (registrationError) {
      setError(
        registrationError?.message ||
          "We could not complete registration. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="JOIN THE COMMUNITY"
      title="Create your IYCON account"
      subtitle="Build your member profile and connect with the Iwo youth community."
      onBack={onBack}
    >
      <form className="iy-auth-form iy-register-form" onSubmit={submit}>
        <div className="iy-form-section">
          <span>01 · PERSONAL INFORMATION</span>
          <div className="iy-form-grid">
            <label>
              Full name
              <input
                value={form.full_name}
                onChange={(event) => set("full_name", event.target.value)}
                required
                placeholder="Your full name"
              />
            </label>
            <label>
              Phone number
              <input
                type="tel"
                value={form.phone_number}
                onChange={(event) => set("phone_number", event.target.value)}
                required
                placeholder="+234…"
              />
            </label>
            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                placeholder="you@example.com"
              />
            </label>
            <label>
              Area of residence
              <input
                value={form.area_of_residence}
                onChange={(event) => set("area_of_residence", event.target.value)}
                placeholder="Town, district or neighbourhood"
                required
              />
            </label>
            <label>
              Date of birth
              <input
                type="date"
                value={form.date_of_birth}
                onChange={(event) => set("date_of_birth", event.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="iy-form-section">
          <span>02 · RESIDENCE</span>
          <LocationSelector
            value={form}
            onChange={(value) =>
              setForm((previous) => ({ ...previous, ...value }))
            }
          />
        </div>

        <div className="iy-form-section">
          <span>03 · FAMILY & PROFILE</span>
          <div className="iy-form-grid">
            <label>
              Clan name
              <input
                value={form.clan_name}
                onChange={(event) => set("clan_name", event.target.value)}
                placeholder="Your clan"
              />
            </label>
            <label>
              Family name
              <input
                value={form.family_name}
                onChange={(event) => set("family_name", event.target.value)}
                placeholder="Your family name"
              />
            </label>
            <label>
              Occupation
              <input
                value={form.occupation}
                onChange={(event) => set("occupation", event.target.value)}
                placeholder="What do you do?"
              />
            </label>
            <label className="iy-field-wide">
              Short description
              <textarea
                value={form.bio}
                onChange={(event) => set("bio", event.target.value)}
                rows="3"
                maxLength="500"
                placeholder="Tell the community a little about yourself"
              />
            </label>
          </div>
        </div>

        <div className="iy-form-section">
          <span>04 · ACCOUNT SECURITY</span>
          <div className="iy-form-grid">
            <label>
              Password
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength="8"
                placeholder="At least 8 characters"
              />
            </label>
            <label>
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                required
                placeholder="Enter password again"
              />
            </label>
          </div>
        </div>

        <p className="iy-auth-privacy">
          Your email address and date of birth are private. Your phone number
          and approved profile details are visible only to signed-in IYCON
          members.
        </p>

        {error && (
          <p className="iy-auth-error" role="alert">
            {error}
          </p>
        )}

        {success && (
          <p className="iy-auth-success" role="status">
            {success}
          </p>
        )}

        <button className="iy-auth-submit" disabled={busy}>
          {busy ? "Creating account…" : "Create membership account"} <span>→</span>
        </button>
      </form>

      <div className="iy-auth-links">
        <span>
          Already registered?{" "}
          <button type="button" onClick={onSignIn}>
            Sign in
          </button>
        </span>
      </div>
    </AuthLayout>
  );
}
