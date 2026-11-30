import { MessageCircle } from "lucide-react";
import { whatsappNumber } from "@/lib/phone";

export function WhatsAppLink({ phone, label, compact = false }: { phone: string | null; label: string; compact?: boolean }) {
  const number = whatsappNumber(phone);
  if (!number) return null;
  return (
    <a
      href={`https://wa.me/${number}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 items-center gap-1 rounded-md text-good-ink hover:bg-good-soft ${compact ? "size-7 justify-center" : "h-7 px-2 text-sm"}`}
    >
      <MessageCircle className="size-4 stroke-[1.6]" aria-hidden />
      {!compact && label}
    </a>
  );
}
