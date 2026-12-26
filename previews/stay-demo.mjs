// Temporary data for the local organiser preview only.
import { randomUUID } from "node:crypto";
const defaultEntries = new Map();
const day = 86400000;
const base = Date.UTC(2026, 11, 5);
const time = (t) =>
  t === "" ||
  (typeof t === "string" && /^(?:[1-9]|1[0-2]):[0-5]\d (am|pm)$/.test(t));
const validGuest = (g) =>
  Array.isArray(g) &&
  g.length === 7 &&
  g.every((x) => typeof x === "string") &&
  g[0].trim() &&
  g.slice(3, 6).every((x) => /^B?L?D?$/.test(x));
export function stayRequest(
  { action, record },
  send,
  entries = defaultEntries,
) {
  if (action === "list") return send(200, [...entries.values()]);
  if (!record || !["apply", "update"].includes(action)) return send(400);
  if (
    action === "apply" &&
    ["address", "nationality", "occupation"].some(
      (key) => typeof record[key] !== "string" || !record[key].trim(),
    )
  )
    return send(400);
  const old = entries.get(record.id);
  if (action === "update" && (!old || old.version !== record.version))
    return send(409);
  const { from, to, guests, status = "", sent = false } = record;
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    to <= from ||
    !Number.isFinite(new Date(base + from * day).getTime()) ||
    !Number.isFinite(new Date(base + to * day).getTime()) ||
    !time(record.time) ||
    !time(record.leave) ||
    !Array.isArray(guests) ||
    !guests.length ||
    !guests.every(validGuest) ||
    !["", "Approved", "Declined"].includes(status) ||
    typeof sent !== "boolean"
  )
    return send(400);
  const item = {
    id: action === "apply" ? randomUUID() : old.id,
    event: action === "apply" ? 2 : (old.event ?? 2),
    from,
    to,
    time: record.time,
    leave: record.leave,
    guests,
    status: action === "apply" ? "" : status,
    sent: action === "update" && sent,
    version: action === "apply" ? 1 : old.version + 1,
  };
  for (const key of [
    "email",
    "phone",
    "health",
    "contact",
    "emergency",
    "practice",
    "remarks",
    "address",
    "occupation",
    "nationality",
    "dharma",
    "refuge",
    "five",
    "bodhi",
    "emergencyEmail",
  ])
    item[key] = typeof record[key] === "string" ? record[key] : "";
  entries.set(item.id, item);
  return send(200, item);
}
