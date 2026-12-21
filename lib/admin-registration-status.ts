import "server-only";

export type RegistrationStatus = {
  checkedAt: number;
  unconfirmed: number;
  input: number;
  technical: number;
  other: number;
};

type LogFilter = "sign_up.*" | "sign_up.failed" | "sign_in.failed";
const inputErrors = new Set([
  "form_identifier_not_found", "form_identifier_exists", "form_password_incorrect", "form_code_incorrect",
  "form_param_format_invalid", "form_password_validation_failed", "form_password_pwned",
]);
const serviceErrors = new Set(["internal_server_error", "internal_error", "service_unavailable", "server_error"]);

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error("incomplete_registration_logs");
}

// Read a bounded snapshot on demand. The provider can return an intermediate
// cursor even on an empty page. Never present a partial count as a full day.
async function readLogCounts(type: LogFilter, until: number, key: string, signal: AbortSignal) {
  const grouped = type === "sign_up.*";
  const from = until - 86_400_000;
  const query = new URLSearchParams({
    type, event_time_after: String(from), event_time_before: String(until),
    ...(grouped ? { view: "grouped", group_type: "sign_up", limit: "100" }
      : { view: "flat", payload_fields: "error_code", limit: "500" }),
  });
  const counts = { unconfirmed: 0, input: 0, technical: 0, other: 0 };
  const seen = new Set<string>();
  for (let page = 0; page < 4; page++) {
    const response = await fetch("https://api.clerk.com/v1/logs?" + query, {
      headers: { Authorization: "Bearer " + key }, cache: "no-store", redirect: "error", signal,
    });
    check(response.ok);
    const { data, cursor } = await response.json();
    check(Array.isArray(data) && cursor && cursor.retention_limit_reached === false);
    for (const row of data) {
      const id = grouped ? row.group_id : row.id;
      const timestamp = grouped ? row.started_at : row.event_time;
      check(typeof id === "string" && id && Number.isSafeInteger(timestamp) && timestamp >= from && timestamp <= until);
      if (seen.has(id)) continue;
      seen.add(id);
      if (grouped) {
        check(row.object === "log_group" && row.group_type === "sign_up" &&
          [null, "completed", "failed", "abandoned"].includes(row.status));
        if (row.status !== null) continue;
        check(Array.isArray(row.events) && row.has_more_events === false &&
          row.events.length === row.matched_event_count);
        const kinds = new Set(row.events.map((event: { type: string }) => event.type));
        if (kinds.has("sign_up.email_address.verification.code_sent") && !kinds.has("sign_up.email_address.verified")
          && !kinds.has("sign_up.completed")) counts.unconfirmed++;
      } else {
        check(row.object === "log" && row.type === type);
        const code = row.payload?.error_code;
        if (serviceErrors.has(code)) counts.technical++;
        else if (inputErrors.has(code)) counts.input++;
        else counts.other++;
      }
    }
    if (cursor.next_page_status === "false") return counts;
    check(["true", "unknown"].includes(cursor.next_page_status) && typeof cursor.starting_after === "string"
      && cursor.starting_after && cursor.starting_after !== query.get("starting_after"));
    query.set("starting_after", cursor.starting_after);
  }
  throw new Error("registration_log_limit");
}

/** No per-user correlation. Only aggregate counts leave this module. */
export async function readRegistrationStatus(requestSignal: AbortSignal): Promise<RegistrationStatus> {
  const key = process.env.CLERK_SECRET_KEY;
  check(key);
  const checkedAt = Date.now();
  const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(10_000)]);
  const [signup, registerErrors, loginErrors] = await Promise.all([
    readLogCounts("sign_up.*", checkedAt, key, signal),
    readLogCounts("sign_up.failed", checkedAt, key, signal),
    readLogCounts("sign_in.failed", checkedAt, key, signal),
  ]);
  return {
    checkedAt, unconfirmed: signup.unconfirmed,
    input: registerErrors.input + loginErrors.input,
    technical: registerErrors.technical + loginErrors.technical,
    other: registerErrors.other + loginErrors.other,
  };
}
