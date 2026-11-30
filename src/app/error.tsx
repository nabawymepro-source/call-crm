"use client";

import { useEffect } from "react";
import { buttonStyles } from "@/components/ui/styles";

const TEXT = {
  ar: { title: "حصلت مشكلة", body: "شغلك محفوظ لحد آخر حاجة عملتها. حاول تاني.", retry: "حاول تاني" },
  en: { title: "Something went wrong", body: "Your work is saved up to your last action. Try again.", retry: "Try again" },
};

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const t = typeof document !== "undefined" && document.documentElement.lang === "en" ? TEXT.en : TEXT.ar;

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-xl font-semibold">{t.title}</h1>
      <p className="max-w-sm text-sm text-ink-faint">{t.body}</p>
      <button type="button" onClick={reset} className={buttonStyles.secondary}>
        {t.retry}
      </button>
    </main>
  );
}
