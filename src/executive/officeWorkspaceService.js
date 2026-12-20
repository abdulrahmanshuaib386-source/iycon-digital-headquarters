import { supabase } from "../auth/AuthContext.jsx";

const requireClient = () => {
  if (!supabase) throw new Error("Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  return supabase;
};

export async function loadOfficeRepository() {
  const db = requireClient();
  const { data: authData, error: authError } = await db.auth.getUser();
  if (authError) throw authError;
  const user = authData?.user;
  if (!user) throw new Error("Please sign in again to access executive offices.");

  const [adminResult, presidentResult, vicePresidentResult, continuityResult] = await Promise.all([
    db.rpc("has_platform_role", { required_role: "super_admin" }),
    db.rpc("has_platform_role", { required_role: "president" }),
    db.rpc("has_platform_role", { required_role: "vice_president" }),
    db.from("iycon_presidential_continuity").select("*").eq("id", true).maybeSingle()
  ]);
  if (adminResult.error) throw new Error("Could not verify Super Admin access: " + adminResult.error.message);
  if (presidentResult.error) throw new Error("Could not verify President access: " + presidentResult.error.message);
  const superAdmin = Boolean(adminResult.data);
  const president = Boolean(presidentResult.data);
  const vicePresident = Boolean(vicePresidentResult.data);
  const continuity = continuityResult.error ? null : continuityResult.data;
  const actingAccessActive = vicePresident && Boolean(continuity?.acting_access_active) &&
    continuity?.vice_president_user_id === user.id &&
    new Date(continuity.acting_access_started_at).getTime() > Date.now() - 12 * 60 * 60 * 1000;
  const executiveOversight = superAdmin || president;

  const { data: memberships, error: membershipError } = await db
    .from("office_workspace_members")
    .select("office_id,access_level,is_active")
    .eq("user_id", user.id)
    .eq("is_active", true);
  if (membershipError && !executiveOversight) throw membershipError;

  let officeQuery = db.from("executive_offices").select("*").eq("is_active", true).order("display_order");
  if (!executiveOversight) {
    const ids = (memberships || []).map(item => item.office_id);
    if (actingAccessActive) {
      const { data: presidentOffice } = await db.from("executive_offices").select("id").eq("office_key", "president").eq("is_active", true).maybeSingle();
      if (presidentOffice?.id) ids.push(presidentOffice.id);
    }
    if (!ids.length) return { user, superAdmin, president, vicePresident, executiveOversight, actingAccessActive, continuity, offices: [], memberships: [], appointments: [] };
    officeQuery = officeQuery.in("id", [...new Set(ids)]);
  }
  const { data: offices, error: officeError } = await officeQuery;
  if (officeError) throw officeError;

  let appointments = [];
  if (executiveOversight) {
    const { data, error } = await db.from("executive_appointment_records")
      .select("id,office_key,appointee_user_id,appointee_name,appointee_email,appointment_status,starts_at,ends_at")
      .eq("appointment_status", "confirmed");
    if (error) throw error;
    appointments = data || [];
  }

  return { user, superAdmin, president, vicePresident, executiveOversight, actingAccessActive, continuity, offices: offices || [], memberships: memberships || [], appointments };
}

export async function loadOfficeRecords(officeId) {
  const db = requireClient();
  const requests = await Promise.all([
    db.from("office_responsibilities").select("*").eq("office_id", officeId).eq("is_active", true).order("created_at", { ascending: false }),
    db.from("office_tasks").select("*").eq("office_id", officeId).order("created_at", { ascending: false }),
    db.from("office_correspondence").select("*").eq("office_id", officeId).order("created_at", { ascending: false }),
    db.from("office_documents").select("*").eq("office_id", officeId).order("created_at", { ascending: false }),
    db.from("office_activity_logs").select("*").eq("office_id", officeId).order("created_at", { ascending: false }).limit(50),
    db.from("office_notifications").select("*").eq("office_id", officeId).order("created_at", { ascending: false }).limit(50),
    db.from("office_meetings").select("*").eq("office_id", officeId).order("starts_at", { ascending: true }),
    db.from("office_workspace_members").select("user_id,access_level").eq("office_id", officeId).eq("is_active", true)
  ]);
  const labels = ["responsibilities","tasks","correspondence","documents","activities","notifications","meetings","members"];
  const result = {};
  const warnings = [];
  requests.forEach((response, index) => {
    if (response.error) {
      warnings.push("Could not load " + labels[index] + ": " + response.error.message);
      result[labels[index]] = [];
    } else {
      result[labels[index]] = response.data || [];
    }
  });
  result.warnings = warnings;
  return result;
}

export async function createOfficeRecord({ office, module, entry, user }) {
  const db = requireClient();
  let table, payload;
  if (module === "Responsibilities") {
    table = "office_responsibilities";
    payload = { office_id: office.id, title: entry.title, description: entry.details || null, priority: entry.priority || "normal", created_by: user.id };
  } else if (module === "Tasks & Assignments") {
    table = "office_tasks";
    payload = {
      office_id: office.id, title: entry.title, description: entry.details || null,
      assigned_to: entry.assigned_to || null, created_by: user.id,
      priority: entry.priority || "normal", status: "open",
      due_at: entry.due ? new Date(entry.due + "T23:59:00").toISOString() : null
    };
  } else if (module === "Correspondence") {
    table = "office_correspondence";
    payload = {
      office_id: office.id, direction: entry.direction || "internal",
      reference_number: entry.reference_number || null, subject: entry.title,
      body: entry.details || null, sender_name: user.email || null,
      recipient_name: entry.recipient || null, status: "received",
      confidentiality: entry.confidentiality === "Restricted" ? "restricted" : "office",
      created_by: user.id
    };
  } else {
    throw new Error("This section is not yet enabled for live record creation.");
  }

  const { data, error } = await db.from(table).insert(payload).select("*").single();
  if (error) throw error;

  await db.from("office_activity_logs").insert({
    office_id: office.id, actor_id: user.id,
    activity_type: "record_created",
    description: "Created " + module.toLowerCase() + ": " + entry.title,
    target_type: table, target_id: data.id,
    metadata: { title: entry.title }
  });

  return data;
}

export async function updateOfficeTask(taskId, changes) {
  const db = requireClient();
  const { data, error } = await db.from("office_tasks").update(changes).eq("id", taskId).select("*").single();
  if (error) throw error;
  return data;
}

export async function updateOfficeCorrespondence(correspondenceId, changes) {
  const db = requireClient();
  const { data, error } = await db.from("office_correspondence").update(changes).eq("id", correspondenceId).select("*").single();
  if (error) throw error;
  return data;
}

export async function markOfficeNotificationRead(notificationId) {
  const db = requireClient();
  const { error } = await db.from("office_notifications").update({ read_at: new Date().toISOString() }).eq("id", notificationId);
  if (error) throw error;
}


export async function uploadOfficeDocument({ office, user, file, title, description, documentType, visibility }) {
  const db = requireClient();
  if (!file) throw new Error("Choose a file to upload.");
  if (file.size > 50 * 1024 * 1024) throw new Error("The maximum file size is 50 MB.");
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const folder = visibility === "restricted" ? "restricted" : "office";

  const storagePath = office.id + "/" + folder + "/" + crypto.randomUUID() + "-" + safeName;
  const { error: uploadError } = await db.storage.from("iycon-office-documents").upload(storagePath, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false
  });
  if (uploadError) throw uploadError;
  const { data, error } = await db.from("office_documents").insert({
    office_id: office.id,
    title: title || file.name,
    description: description || null,
    document_type: documentType || "general",
    storage_path: storagePath,
    file_name: file.name,
    mime_type: file.type || null,
    file_size: file.size,
    visibility: folder,
    uploaded_by: user.id
  }).select("*").single();
  if (error) {
    await db.storage.from("iycon-office-documents").remove([storagePath]);
    throw error;
  }
  await db.from("office_activity_logs").insert({
    office_id: office.id, actor_id: user.id, activity_type: "document_uploaded",
    description: "Uploaded office document: " + (title || file.name),
    target_type: "office_documents", target_id: data.id,
    metadata: { file_name: file.name, visibility: folder }
  });
  return data;
}

export async function getOfficeDocumentUrl(storagePath) {
  const db = requireClient();
  const { data, error } = await db.storage.from("iycon-office-documents").createSignedUrl(storagePath, 300);
  if (error) throw error;
  return data.signedUrl;
}

export async function createOfficeMeeting({ office, user, meeting }) {
  const db = requireClient();
  const startsAt = new Date(meeting.starts_at).toISOString();
  const endsAt = meeting.ends_at ? new Date(meeting.ends_at).toISOString() : null;
  const modality = meeting.meeting_mode === "physical" ? "in_person" : meeting.meeting_mode === "hybrid" ? "hybrid" : "video";
  const roomName = "iycon-office-" + crypto.randomUUID();

  const { data: officeRecord, error: officeError } = await db.from("office_meetings").insert({
    office_id: office.id,
    title: meeting.title,
    agenda: meeting.details || null,
    meeting_type: meeting.meeting_type || "office",
    meeting_mode: meeting.meeting_mode || "online",
    meeting_link: meeting.meeting_link || null,
    location: meeting.location || null,
    starts_at: startsAt,
    ends_at: endsAt,
    created_by: user.id
  }).select("*").single();
  if (officeError) throw officeError;

  // Every online/hybrid office meeting also receives a secure central
  // Meeting Centre room. Physical-only meetings remain in the office register.
  if (meeting.meeting_mode !== "physical") {
    const { data: central, error: centralError } = await db.from("meetings").insert({
      title: meeting.title,
      description: meeting.details || ("Official meeting of " + office.office_name),
      meeting_type: "committee",
      access_level: "invitation",
      modality,
      status: "scheduled",
      starts_at: startsAt,
      ends_at: endsAt,
      timezone: "Africa/Lagos",
      venue: meeting.location || null,
      provider: "livekit",
      provider_room_name: roomName,
      host_id: user.id,
      office_meeting_id: officeRecord.id
    }).select("*").single();

    if (centralError) {
      await db.from("office_meetings").delete().eq("id", officeRecord.id);
      throw new Error("Office meeting saved, but its central conference room could not be created: " + centralError.message);
    }

    const { data: members, error: membersError } = await db.from("office_workspace_members")
      .select("user_id").eq("office_id", office.id).eq("is_active", true);
    if (membersError) {
      await db.from("meetings").delete().eq("id", central.id);
      await db.from("office_meetings").delete().eq("id", officeRecord.id);
      throw membersError;
    }

    const invitees = [...new Set([user.id, ...(members || []).map(m => m.user_id).filter(Boolean)])];
    const { error: inviteError } = await db.from("meeting_participants").insert(invitees.map(id => ({
      meeting_id: central.id,
      user_id: id,
      participant_role: id === user.id ? "host" : "participant",
      invitation_status: id === user.id ? "accepted" : "invited",
      invited_by: user.id
    })));
    if (inviteError) {
      await db.from("meetings").delete().eq("id", central.id);
      await db.from("office_meetings").delete().eq("id", officeRecord.id);
      throw new Error("Conference room created, but office invitations could not be registered: " + inviteError.message);
    }

    // The database trigger writes the reciprocal central_meeting_id link.
    officeRecord.central_meeting_id = central.id;
    officeRecord.meeting_link = null;
  }

  await db.from("office_activity_logs").insert({
    office_id: office.id, actor_id: user.id, activity_type: "meeting_scheduled",
    description: "Scheduled office meeting: " + meeting.title,
    target_type: "office_meetings", target_id: officeRecord.id,
    metadata: { central_meeting_id: officeRecord.central_meeting_id || null }
  });
  return officeRecord;
}

export async function updateOfficeMeeting(meetingId, changes) {
  const db = requireClient();
  const { data, error } = await db.from("office_meetings").update(changes).eq("id", meetingId).select("*").single();
  if (error) throw error;
  return data;
}


export async function recordPresidentActivity() {
  const db = requireClient();
  const { data, error } = await db.rpc("iycon_president_heartbeat");
  if (error) throw error;
  return data;
}

export async function resumePresidentialControl() {
  const db = requireClient();
  const { data, error } = await db.rpc("iycon_resume_presidential_control");
  if (error) throw error;
  return data;
}
