import { stayRequest } from "./stay-demo.mjs";
import { visitorRequest } from "./visitor-demo.mjs";
// Local preview only. No connection to the monastery's records.
// The map is cleared when the preview process stops.
const schedules = new Map();
const clean = (s) =>
  typeof s === "string"
    ? s.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase()
    : "";
const validDate = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d));
export async function volunteerDemo(req, res) {
  function send(status, data = null) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  }
  const origin = req.headers.origin;
  if (
    req.method !== "POST" ||
    req.headers["content-type"] !== "application/json" ||
    !["localhost", "127.0.0.1"].some(
      (host) =>
        origin === "http://" + host + ":" + req.socket.localPort &&
        origin === "http://" + req.headers.host,
    )
  )
    return send(403);
  try {
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 32768) return send(413);
    }
    const payload = JSON.parse(body);
    if (req.url === "/preview-stay") return stayRequest(payload, send);
    if (req.url === "/preview-visitor") return visitorRequest(payload, send);
    if (payload.action === "kitchen")
      return send(200, Array.from(schedules.values()));
    const { name, last, plan, version } = payload;
    if (!clean(name) || !clean(last) || name.length > 100 || last.length > 100)
      return send(400);
    const key = JSON.stringify([clean(name), clean(last)]);
    const existing = schedules.get(key);
    if (plan === undefined) return send(200, existing);
    if (version !== (existing?.version ?? 0)) return send(409);
    const { dates, weekly, start, away, guests = {} } = plan;
    if (
      !guests ||
      typeof guests !== "object" ||
      Array.isArray(guests) ||
      !Object.entries(guests).every(
        ([d, n]) => validDate(d) && Number.isSafeInteger(n) && n > 0,
      ) ||
      !Array.isArray(dates) ||
      !dates.every(validDate) ||
      !Array.isArray(weekly) ||
      !weekly.every((n) => Number.isInteger(n) && n >= 0 && n <= 6) ||
      !validDate(start) ||
      !Array.isArray(away) ||
      !away.every(
        (pair) =>
          Array.isArray(pair) &&
          validDate(pair[0]) &&
          (pair[1] === "" || (validDate(pair[1]) && pair[1] >= pair[0])),
      )
    )
      return send(400);
    const record = {
      displayName: name.trim() + " " + last.trim(),
      dates,
      weekly,
      start,
      away,
      guests,
      version: version + 1,
    };
    schedules.set(key, record);
    send(200, record);
  } catch {
    send(400);
  }
}
