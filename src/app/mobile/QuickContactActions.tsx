/** Call / WhatsApp / SMS / Email as native links, for the phone record header. */
import { Mail, MessageCircle, MessageSquare, Phone } from "lucide-react";

export default function QuickContactActions({ phone, email }: { phone?: string; email?: string }) {
  const dial = phone?.replace(/[^\d+]/g, "");
  const actions = [
    { label: "Call", icon: Phone, href: dial && `tel:${dial}` },
    { label: "WhatsApp", icon: MessageCircle, href: dial && `https://wa.me/${dial.replace("+", "")}`, external: true },
    { label: "SMS", icon: MessageSquare, href: dial && `sms:${dial}` },
    { label: "Email", icon: Mail, href: email && `mailto:${email}` },
  ];
  return (
    <ul className="grid shrink-0 grid-cols-4 gap-2 bg-surface-subtle-alt px-4 pb-3">
      {actions.map(({ label, icon: Icon, href, external }) => (
        <li key={label}>
          <a
            href={href || undefined}
            aria-disabled={!href}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className={`m-tile flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-semibold text-fg ${href ? "" : "opacity-50"}`}
          >
            <Icon className="h-5 w-5 text-brand-fg" aria-hidden="true" />
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}
