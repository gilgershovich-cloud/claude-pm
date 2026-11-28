"use client";

import { useEffect } from "react";
import { initAttribution, track } from "@/lib/attribution";

export function Tracker({ vertical }: { vertical?: string }) {
  useEffect(() => {
    initAttribution();
    track("page_view", { vertical });
  }, [vertical]);
  return null;
}

/** Ask the chat widget to open (optionally with a prefilled first message). */
export function openChat(prefill?: string) {
  window.dispatchEvent(new CustomEvent("gh:chat", { detail: { prefill } }));
}
