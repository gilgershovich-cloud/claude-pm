"use client";

// Client-side attribution: anonymous visitor id + first-touch UTM/ref, kept in localStorage.
// Wrapped in try/catch because storage can be unavailable (private mode, blocked).

export interface Attribution {
  visitorId: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  subRef: string | null;
}

const KEY = "gh_attr";

function read(): Partial<Attribution> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function initAttribution(): Attribution {
  const stored = read();
  const p = new URLSearchParams(window.location.search);
  const next: Attribution = {
    visitorId: stored.visitorId ?? (crypto.randomUUID?.() ?? String(Math.random()).slice(2)),
    // first touch wins, but fill gaps
    utmSource: stored.utmSource ?? p.get("utm_source"),
    utmMedium: stored.utmMedium ?? p.get("utm_medium"),
    utmCampaign: stored.utmCampaign ?? p.get("utm_campaign"),
    subRef: stored.subRef ?? p.get("ref"),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getAttribution(): Attribution {
  const s = read();
  return {
    visitorId: s.visitorId ?? null,
    utmSource: s.utmSource ?? null,
    utmMedium: s.utmMedium ?? null,
    utmCampaign: s.utmCampaign ?? null,
    subRef: s.subRef ?? null,
  };
}

export function track(type: string, extra: Record<string, unknown> = {}): void {
  const a = getAttribution();
  const body = JSON.stringify({ type, path: location.pathname, ...a, ...extra });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
      return;
    }
  } catch {}
  fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
}
