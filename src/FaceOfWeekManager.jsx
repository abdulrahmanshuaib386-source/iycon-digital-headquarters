import { useCallback, useEffect, useState } from "react";
import { supabase } from "./auth/AuthContext.jsx";
import "./FaceOfWeek.css";

const today = () => new Date().toISOString().slice(0, 10);
const blankForm = () => ({ display_name: "", story: "", week_start: today(), week_end: "" });
const MAX_PHOTO_SIZE = 10 * 1024 * 1024;
const BUCKET = "iycon-public-files";

export default function FaceOfWeekManager() {
  const [access, setAccess] = useState("checking");
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState(blankForm);
  const [photo, setPhoto] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("iycon_face_of_week")
      .select("id,display_name,story,photo_path,week_start,week_end,status,created_at")
      .order("week_start", { ascending: false })
      .limit(100);
    if (error) throw error;
    setRows(data || []);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const user = sessionData?.session?.user;
      if (!active) return;
      if (sessionError || !user) {
        setAccess("denied");
        return;
      }

      const [admin, media] = await Promise.all([
        supabase.rpc("has_platform_role", { required_role: "super_admin" }),
        supabase.rpc("has_platform_role", { required_role: "media_manager" })
      ]);
      if (!active) return;
      if (admin.error || media.error) {
        setAccess("denied");
        return;
      }
      if (admin.data !== true && media.data !== true) {
        setAccess("denied");
        return;
      }
      setAccess("allowed");
      try {
        await load();
      } catch (error) {
        if (active) setNotice("Could not load Face of the Week records: " + error.message);
      }
    })();
    return () => { active = false; };
  }, [load]);

  const updateField = (key, value) => setForm(current => ({ ...current, [key]: value }));

  const createDraft = async event => {
    event.preventDefault();
    if (access !== "allowed" || busy) return;
    setNotice("");

    const name = form.display_name.trim();
    const story = form.story.trim();
    if (name.length < 2) return setNotice("Enter the honouree's name.");
    if (!story) return setNotice("Add a short story explaining the recognition.");
    if (!form.week_start || !form.week_end || form.week_end < form.week_start) {
      return setNotice("Choose a valid week start and end date.");
    }
    if (photo && !["image/jpeg", "image/png", "image/webp"].includes(photo.type)) {
      return setNotice("Use a JPG, PNG or WebP photograph.");
    }
    if (photo && photo.size > MAX_PHOTO_SIZE) {
      return setNotice("The photograph must be 10 MB or smaller.");
    }

    setBusy(true);
    let uploadedPath = null;
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      const user = userData?.user;
      if (userError || !user) throw new Error(userError?.message || "Your session has expired.");

      if (photo) {
        const extension = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
        uploadedPath = user.id + "/" + crypto.randomUUID() + "." + extension;
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(uploadedPath, photo, {
          contentType: photo.type,
          upsert: false
        });
        if (uploadError) throw new Error("Photograph upload failed: " + uploadError.message);
      }

      const { error } = await supabase.from("iycon_face_of_week").insert({
        display_name: name,
        story,
        photo_path: uploadedPath,
        week_start: form.week_start,
        week_end: form.week_end,
        status: "draft",
        created_by: user.id
      });
      if (error) throw error;

      setForm(blankForm());
      setPhoto(null);
      const input = document.getElementById("iy-face-photo");
      if (input) input.value = "";
      setNotice("Draft saved. Review the details below, then publish it when ready.");
      await load();
    } catch (error) {
      if (uploadedPath) await supabase.storage.from(BUCKET).remove([uploadedPath]);
      setNotice(error.message || "Could not save this draft.");
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (row, status) => {
    if (access !== "allowed" || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const updates = status === "published"
        ? { status, published_by: (await supabase.auth.getUser()).data.user.id, published_at: new Date().toISOString() }
        : { status };
      const { error } = await supabase.from("iycon_face_of_week").update(updates).eq("id", row.id);
      if (error) throw error;
      setNotice(status === "published" ? "Face of the Week is now published." : "This feature has been archived.");
      await load();
    } catch (error) {
      setNotice(error.message || "Could not update this record.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async row => {
    if (access !== "allowed" || busy) return;
    if (!window.confirm("Permanently delete this Face of the Week record?")) return;
    setBusy(true);
    setNotice("");
    try {
      const { error } = await supabase.from("iycon_face_of_week").delete().eq("id", row.id);
      if (error) throw error;
      if (row.photo_path) {
        const { error: photoError } = await supabase.storage.from(BUCKET).remove([row.photo_path]);
        if (photoError) throw new Error("Record deleted, but its photograph could not be removed: " + photoError.message);
      }
      setNotice("Face of the Week record deleted.");
      await load();
    } catch (error) {
      setNotice(error.message || "Could not delete this record.");
    } finally {
      setBusy(false);
    }
  };

  // This manager is embedded on the community homepage; keep it invisible to ordinary members.
  if (access === "checking" || access === "denied") return null;

  return (
    <section className="iy-face-manager">
      <div className="iy-face-manager-heading">
        <small>RESTRICTED MANAGEMENT · SUPER ADMIN / MEDIA MANAGER</small>
        <h3>Manage Face of the Week</h3>
        <p>Create a draft, publish the selected honouree and preserve previous selections in the archive.</p>
      </div>

      <form className="iy-face-manager-form" onSubmit={createDraft}>
        <label>Honouree's full name
          <input required minLength="2" maxLength="120" value={form.display_name}
            onChange={event => updateField("display_name", event.target.value)} />
        </label>
        <label>Story / reason for recognition
          <textarea required maxLength="3000" rows="4" value={form.story}
            onChange={event => updateField("story", event.target.value)} />
        </label>
        <div className="iy-face-manager-dates">
          <label>Week starts
            <input required type="date" value={form.week_start}
              onChange={event => updateField("week_start", event.target.value)} />
          </label>
          <label>Week ends
            <input required type="date" min={form.week_start} value={form.week_end}
              onChange={event => updateField("week_end", event.target.value)} />
          </label>
        </div>
        <label>Photograph (optional)
          <input id="iy-face-photo" type="file" accept="image/jpeg,image/png,image/webp"
            onChange={event => setPhoto(event.target.files?.[0] || null)} />
          <small>{photo ? photo.name + " · " + (photo.size / 1024 / 1024).toFixed(1) + " MB" : "JPG, PNG or WebP · maximum 10 MB"}</small>
        </label>
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save draft"}</button>
      </form>

      {notice && <p className="iy-face-manager-notice" role="status">{notice}</p>}

      <div className="iy-face-manager-list">
        <h4>Recent selections &amp; archive</h4>
        {rows.length === 0 && <p>No Face of the Week records yet. Create the first draft above.</p>}
        {rows.map(row => (
          <article key={row.id}>
            <span><b>{row.display_name}</b><small>{row.week_start} – {row.week_end} · {row.status}</small></span>
            {row.status === "draft" && <button type="button" disabled={busy} onClick={() => changeStatus(row, "published")}>Publish</button>}
            {row.status === "published" && <button type="button" disabled={busy} onClick={() => changeStatus(row, "archived")}>Archive</button>}
            {row.status === "archived" && <small>Archived</small>}
            <button type="button" className="iy-face-delete" disabled={busy} onClick={() => remove(row)}>Delete</button>
          </article>
        ))}
      </div>
    </section>
  );
}
