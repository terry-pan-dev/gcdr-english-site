// Fictional registrations exist only for the lifetime of the preview server.
import { randomUUID } from "node:crypto";
const bookings = new Map();
export function visitorRequest(p, send) {
  if (p.action === "visitors") return send(200, [...bookings.values()]);
  const old = bookings.get(p.id);
  if (p.action === "status") return old ? send(200, old) : send(404);
  if (p.id && !old) return send(404);
  if (p.action === "decide") {
    const row = old?.rows.find((r) => r.date === p.date);
    if (
      !row?.pending ||
      p.version !== old.version ||
      typeof p.approve !== "boolean"
    )
      return send(409);
    if (p.approve) row.confirmed += row.pending;
    else row.declined = row.pending;
    row.pending = 0;
    old.version++;
    return send(200, old);
  }
  if (
    p.action !== "book" ||
    typeof p.name !== "string" ||
    !p.name.trim() ||
    !Number.isInteger(p.n) ||
    p.n < 1 ||
    p.n > 5 ||
    !Array.isArray(p.dates) ||
    p.dates.length > 7 ||
    !p.dates.every(
      (d) =>
        Number.isSafeInteger(d) &&
        d % 86400000 === 0 &&
        d >= 0 &&
        d < 4102444800000,
    )
  )
    return send(400);
  const rows = [...new Set(p.dates)]
    .sort((a, b) => a - b)
    .map((date) => {
      const prev = old?.rows.find((r) => r.date === date);
      if (prev && p.n === old.n) return prev;
      const confirmed =
        p.lateDate === date ? Math.min(p.n, prev?.confirmed ?? 0) : p.n;
      return { date, confirmed, pending: p.n - confirmed, declined: 0 };
    });
  const record = {
    id: old?.id ?? randomUUID(),
    name: p.name.trim(),
    n: p.n,
    rows,
    version: (old?.version ?? 0) + 1,
  };
  if (rows.length) bookings.set(record.id, record);
  else bookings.delete(record.id);
  return send(200, record);
}
