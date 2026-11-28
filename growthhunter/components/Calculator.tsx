"use client";

import { useMemo, useState } from "react";
import { calculate } from "@/lib/calc";
import { track } from "@/lib/attribution";
import { openChat } from "./Tracker";
import { LeadForm } from "./LeadForm";

const fmt = (n: number) => n.toLocaleString("he-IL");

export function Calculator({
  vertical,
  defaults,
}: {
  vertical?: string;
  defaults: { postsPerDay: number; minutesPerPost: number; hourlyValue: number };
}) {
  const [posts, setPosts] = useState(defaults.postsPerDay);
  const [minutes, setMinutes] = useState(defaults.minutesPerPost);
  const [rate, setRate] = useState(defaults.hourlyValue);
  const [accounts, setAccounts] = useState(1);
  const [tracked, setTracked] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const r = useMemo(
    () => calculate({ postsPerDay: posts, minutesPerPost: minutes, hourlyValue: rate, facebookAccounts: accounts }),
    [posts, minutes, rate, accounts],
  );

  const touch = () => {
    if (!tracked) {
      setTracked(true);
      track("calc", { vertical });
    }
  };

  const field = (label: string, value: number, set: (n: number) => void, min: number, max: number, step = 1, suffix = "") => (
    <label className="block">
      <span className="label">
        {label}: <b className="text-brand">{fmt(value)}{suffix}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          set(Number(e.target.value));
          touch();
        }}
        className="w-full accent-[var(--color-brand)]"
      />
    </label>
  );

  return (
    <div className="card p-5 sm:p-7 grid gap-6 md:grid-cols-2">
      <div className="grid gap-5">
        {field("פרסומים ביום (פוסט × קבוצה)", posts, setPosts, 5, 200, 5)}
        {field("דקות לפרסום ידני", minutes, setMinutes, 1, 6, 0.5, " דק׳")}
        {field("שווי שעת עבודה", rate, setRate, 30, 300, 10, " ₪")}
        {field("חשבונות פייסבוק", accounts, setAccounts, 1, 5)}
      </div>
      <div className="rounded-2xl brand-gradient text-white p-6 flex flex-col gap-3">
        <p className="text-white/85">היום הפרסום הידני לוקח לכם</p>
        <p className="text-4xl font-bold">{fmt(r.hoursPerMonth)} שעות בחודש</p>
        <p className="text-white/90">
          בשווי של כ-<b>{fmt(r.valuePerMonth)} ₪</b> בחודש
        </p>
        <hr className="border-white/25" />
        <p>
          חבילה מתאימה: <b>{r.recommendedPlan.name}</b> ב-{r.planCost} ₪ לחודש
        </p>
        <p className="text-sm text-white/80">{r.reason}</p>
        {r.netSavings > 0 && (
          <p className="text-lg">
            חיסכון משוער: <b>{fmt(r.netSavings)} ₪ בחודש</b> (פי {r.roiMultiple} מעלות המנוי)
          </p>
        )}
        <p className="text-xs text-white/70">אומדן בלבד. החיסכון בפועל תלוי בכמה מהעבודה המערכת מחליפה אצלכם.</p>
        <div className="flex flex-wrap gap-2 mt-auto pt-2">
          <button className="btn bg-white text-brand-strong" onClick={() => setShowForm((s) => !s)}>
            שלחו לי את החישוב
          </button>
          <button
            className="btn bg-white/15 text-white border border-white/40"
            onClick={() =>
              openChat(
                `עשיתי את החישוב: ${posts} פרסומים ביום, ${minutes} דקות לפרסום, ${accounts} חשבונות. זה יוצא ${r.hoursPerMonth} שעות בחודש. מה ממליצים?`,
              )
            }
          >
            שאלו את הנציג
          </button>
        </div>
      </div>
      {showForm && (
        <div className="md:col-span-2">
          <LeadForm
            source="calculator"
            vertical={vertical}
            calc={{ postsPerDay: posts, minutesPerPost: minutes, hourlyValue: rate, accounts, ...r, recommendedPlan: r.recommendedPlan.id }}
            title="נשלח לכם את החישוב וקישור לשבוע ניסיון"
          />
        </div>
      )}
    </div>
  );
}
