"use client";

import { useState } from "react";

export function UnsubscribeForm() {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  return state === "done" ? (
    <p className="card p-5">הוסרתם. לא נפנה אליכם יותר.</p>
  ) : (
    <form
      className="card p-5 grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("busy");
        const contact = new FormData(e.currentTarget).get("contact");
        const res = await fetch("/api/optout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contact }),
        }).catch(() => null);
        setState(res?.ok ? "done" : "error");
      }}
    >
      <input name="contact" required className="input" placeholder="טלפון או מייל" dir="ltr" />
      {state === "error" && <p className="text-sm text-red-600">לא הצלחנו להסיר, בדקו את הפרטים ונסו שוב.</p>}
      <button className="btn btn-primary" disabled={state === "busy"}>הסירו אותי</button>
    </form>
  );
}
