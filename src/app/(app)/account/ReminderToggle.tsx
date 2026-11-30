"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff, Send } from "lucide-react";
import { removeSubscription, saveSubscription, sendTestNotification } from "@/server/actions/notifications";
import type { Dictionary } from "@/i18n/dictionaries";
import { buttonStyles, panelStyles } from "@/components/ui/styles";

type State = "loading" | "unsupported" | "blocked" | "off" | "on";
type Message = keyof Pick<Dictionary["reminders"], "test" | "blocked" | "notConfigured" | "failed">;

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function keyBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

async function registration() {
  return navigator.serviceWorker.register("/sw.js");
}

export function ReminderToggle({ t }: { t: Dictionary["reminders"] }) {
  const [state, setState] = useState<State>("loading");
  const [message, setMessage] = useState<{ ok: boolean; key: Message } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setState("blocked");
      return;
    }
    registration()
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setState(sub ? "on" : "off"))
      .catch(() => setState("off"));
  }, []);

  function turnOn() {
    setMessage(null);
    startTransition(async () => {
      if (!PUBLIC_KEY) {
        setMessage({ ok: false, key: "notConfigured" });
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      try {
        const reg = await registration();
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUBLIC_KEY) });
        const saved = await saveSubscription(sub.toJSON());
        setState(saved.ok ? "on" : "off");
        if (!saved.ok) setMessage({ ok: false, key: "failed" });
      } catch {
        setMessage({ ok: false, key: "failed" });
      }
    });
  }

  function turnOff() {
    setMessage(null);
    startTransition(async () => {
      const reg = await registration();
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removeSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    });
  }

  function test() {
    setMessage(null);
    startTransition(async () => {
      const result = await sendTestNotification();
      setMessage(result.ok ? { ok: true, key: "test" } : { ok: false, key: result.error });
    });
  }

  const status =
    state === "on" ? t.on : state === "off" ? t.off : state === "blocked" ? t.blocked : state === "unsupported" ? t.unsupported : "";

  return (
    <section className={`${panelStyles} flex flex-col gap-3 p-4`}>
      <div>
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <Bell className="size-4 stroke-[1.6]" aria-hidden />
          {t.sectionTitle}
        </h2>
        <p className="mt-0.5 text-sm text-ink-faint">{t.sectionHint}</p>
        <p className="mt-1 text-xs text-ink-light">{t.iphoneHint}</p>
      </div>
      {status && <p className={`text-sm ${state === "on" ? "text-good-ink" : "text-ink-soft"}`}>{status}</p>}
      <div className="flex flex-wrap gap-2">
        {state === "off" && (
          <button type="button" disabled={pending} onClick={turnOn} className={buttonStyles.primary}>
            <Bell aria-hidden />
            {t.turnOn}
          </button>
        )}
        {state === "on" && (
          <>
            <button type="button" disabled={pending} onClick={test} className={buttonStyles.secondary}>
              <Send aria-hidden />
              {t.sendTest}
            </button>
            <button type="button" disabled={pending} onClick={turnOff} className={buttonStyles.ghost}>
              <BellOff aria-hidden />
              {t.turnOff}
            </button>
          </>
        )}
      </div>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-good-ink" : "text-danger"}`}>
          {t[message.key]}
        </p>
      )}
    </section>
  );
}
