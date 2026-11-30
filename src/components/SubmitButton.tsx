import { buttonStyles } from "./ui/styles";

export function SubmitButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button type="submit" disabled={pending} className={buttonStyles.primary}>
      {pending ? pendingLabel : label}
    </button>
  );
}
