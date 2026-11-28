"use client";

import { MessageCircle } from "lucide-react";
import { openChat } from "./Tracker";

export function ChatButton({ label = "או דברו עכשיו עם הנציג הדיגיטלי" }: { label?: string }) {
  return (
    <button className="btn btn-ghost" onClick={() => openChat()}>
      <MessageCircle size={18} /> {label}
    </button>
  );
}
