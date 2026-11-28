"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send } from "lucide-react";
import { getAttribution, track } from "@/lib/attribution";

interface UiMsg {
  role: "user" | "assistant";
  text: string;
}

const GREETING =
  "היי! אני הנציג הדיגיטלי של רובו פוסטים 🤖 ספרו לי בקצרה מה העסק שלכם ומה אתם מפרסמים בקבוצות, ואבדוק אם זה מתאים לכם.";
const CONV_KEY = "gh_conv";

export function ChatWidget({ vertical, ownerWhatsapp }: { vertical?: string; ownerWhatsapp?: string }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<UiMsg[]>([{ role: "assistant", text: GREETING }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [signupUrl, setSignupUrl] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [prefill, setPrefill] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(CONV_KEY) ?? "null");
      if (saved?.id) {
        setConversationId(saved.id);
        if (Array.isArray(saved.msgs) && saved.msgs.length) setMsgs(saved.msgs);
        if (saved.signupUrl) setSignupUrl(saved.signupUrl);
      }
    } catch {}
    const onOpen = (e: Event) => {
      const prefill = (e as CustomEvent).detail?.prefill as string | undefined;
      setOpen(true);
      track("chat_open", { vertical });
      if (prefill) setPrefill(prefill);
    };
    window.addEventListener("gh:chat", onOpen);
    return () => window.removeEventListener("gh:chat", onOpen);
  }, [vertical]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, open]);

  useEffect(() => {
    try {
      if (conversationId) sessionStorage.setItem(CONV_KEY, JSON.stringify({ id: conversationId, msgs, signupUrl }));
    } catch {}
  }, [conversationId, msgs, signupUrl]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    setInput("");
    setBusy(true);
    setMsgs((m) => [...m, { role: "user", text: t }, { role: "assistant", text: "" }]);
    const appendText = (d: string) =>
      setMsgs((m) => {
        const copy = m.slice();
        const last = copy[copy.length - 1];
        copy[copy.length - 1] = { ...last, text: last.text + d };
        return copy;
      });
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: t, conversationId, vertical, ...getAttribution() }),
      });
      if (!res.ok || !res.body) {
        appendText(res.status === 429 ? "יש עומס כרגע. אפשר להשאיר פרטים בטופס ונחזור אליכם." : "הנציג לא זמין כרגע. השאירו פרטים בטופס ונחזור אליכם.");
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const ev = JSON.parse(line);
          if (ev.t === "conv") setConversationId(ev.id);
          else if (ev.t === "text") appendText(ev.d);
          else if (ev.t === "signup") setSignupUrl(ev.url);
          else if (ev.t === "error") appendText(ev.message);
        }
      }
    } catch {
      appendText("החיבור נקטע, נסו שוב.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (open && prefill && !busy) {
      setPrefill(null);
      void send(prefill);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefill, busy]);

  return (
    <>
      {!open && (
        <button
          onClick={() => {
            setOpen(true);
            track("chat_open", { vertical });
          }}
          className="fixed bottom-4 left-4 z-50 btn btn-primary shadow-lg !rounded-full !px-5 !py-3"
          aria-label="פתיחת צ'אט"
        >
          <MessageCircle size={20} /> שאלו את הנציג
        </button>
      )}
      {open && (
        <div className="fixed z-50 inset-x-2 bottom-2 sm:inset-x-auto sm:left-4 sm:bottom-4 sm:w-[380px] h-[min(600px,85vh)] card shadow-2xl flex flex-col overflow-hidden">
          <div className="brand-gradient text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="font-semibold">נציג רובו פוסטים</p>
              <p className="text-xs text-white/80">נציג דיגיטלי (AI) · עונה מיד</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="סגירה" className="p-1">
              <X size={20} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 grid content-start gap-2 bg-paper">
            {msgs.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] rounded-2xl px-3 py-2 whitespace-pre-line leading-relaxed text-[15px] ${
                  m.role === "user" ? "bg-brand text-white justify-self-start" : "bg-white border border-line justify-self-end"
                }`}
              >
                {m.text || (busy && i === msgs.length - 1 ? "…" : "")}
              </div>
            ))}
            {signupUrl && (
              <a href={signupUrl} className="btn btn-primary justify-self-center mt-1">
                להתחיל שבוע ניסיון חינם
              </a>
            )}
            <div ref={endRef} />
          </div>
          <form
            className="p-2 border-t border-line flex gap-2 bg-white"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
          >
            <input
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="כתבו הודעה..."
              maxLength={2000}
            />
            <button className="btn btn-primary !px-3" disabled={busy || !input.trim()} aria-label="שליחה">
              <Send size={18} />
            </button>
          </form>
          {ownerWhatsapp && (
            <a
              className="text-center text-xs text-muted py-1.5 border-t border-line hover:underline"
              href={`https://wa.me/${ownerWhatsapp}?text=${encodeURIComponent("היי, הגעתי מהאתר של רובו פוסטים")}`}
              target="_blank"
              rel="noopener"
            >
              מעדיפים נציג אנושי? דברו איתנו בוואטסאפ
            </a>
          )}
        </div>
      )}
    </>
  );
}
