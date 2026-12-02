/** Remove opt-out bearer tokens from error events, navigation breadcrumbs and traces. */
export function redactSetupReminderToken<T>(value: T): T {
  if (typeof value === "string") return value.replace(/(\/reminders\/unsubscribe(?:\?[^#\s]*)?#token=)[a-f0-9]{64}/gi, "$1[redacted]") as T;
  if (Array.isArray(value)) return value.map(redactSetupReminderToken) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redactSetupReminderToken(item)])) as T;
  return value;
}
