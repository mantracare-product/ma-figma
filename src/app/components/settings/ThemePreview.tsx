import { useState, type ReactNode } from "react";
import { LayoutDashboard, Table2, PanelRight, MessageSquare, X, Search, Send, Plus } from "lucide-react";

const VIEWS = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "table", label: "Contacts", Icon: Table2 },
  { id: "drawer", label: "Detail drawer", Icon: PanelRight },
  { id: "chat", label: "Messenger", Icon: Send },
] as const;
type View = (typeof VIEWS)[number]["id"];

const PEOPLE = [
  ["Sarah Johnson", "+1 555 123 4567", "WhatsApp", "Active"],
  ["Jessica Brown", "+1 555 567 8901", "Website", "Pending"],
  ["James Taylor", "+1 555 890 1234", "Referral", "Active"],
  ["Priya Sharma", "+91 98201 72818", "WhatsApp", "Missed"],
  ["Daniel Kim", "+1 206 555 8912", "Website", "Active"],
];
const STATUS: Record<string, string> = {
  Active: "bg-success-bg text-success-fg",
  Pending: "bg-warning-bg text-warning-fg",
  Missed: "bg-danger-bg text-danger-fg",
};
const primaryBtn = "inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-fg-on-primary";
const ghostBtn = "inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-fg-secondary";

function PageTitle({ title, action }: { title: string; action: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="truncate text-sm font-bold text-fg-display">{title}</p>
      <span className={primaryBtn}><Plus className="size-3" />{action}</span>
    </div>
  );
}

function People({ rows = PEOPLE }: { rows?: string[][] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="grid grid-cols-[1.4fr_1.2fr_1fr_.8fr] gap-3 bg-gradient-to-r from-table-header-from to-table-header-to px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-table-header-fg">
        <span>Name</span><span>Phone</span><span>Source</span><span>Status</span>
      </div>
      {rows.map(([name, phone, source, status], i) => (
        <div key={name} className={`grid h-8 grid-cols-[1.4fr_1.2fr_1fr_.8fr] items-center gap-3 border-t border-line-subtle px-3 text-[11px] ${i === 1 ? "bg-table-row-selected" : ""}`}>
          <span className="truncate font-medium text-link">{name}</span>
          <span className="truncate tabular-nums text-fg-muted">{phone}</span>
          <span className="truncate text-fg-muted">{source}</span>
          <span><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS[status]}`}>{status}</span></span>
        </div>
      ))}
    </div>
  );
}

function Dashboard() {
  const stats = [["Calls today", "128", "+12%"], ["Appointments", "42", "+4%"], ["Open tasks", "17", "-3%"], ["Revenue", "$8,420", "+9%"]];
  return (
    <div className="space-y-3">
      <PageTitle title="Overview" action="New appointment" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value, delta]) => (
          <div key={label} className="rounded-xl border border-line bg-card p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">{label}</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-fg">{value}</p>
            <p className={`text-[11px] font-semibold ${delta.startsWith("+") ? "text-success-fg" : "text-danger-fg"}`}>{delta}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-xl border border-line bg-card p-3">
          <p className="text-xs font-bold text-fg">Calls this week</p>
          <div className="mt-3 flex h-28 items-end gap-2">
            {[55, 72, 40, 88, 64, 30, 76].map((h, i) => (
              <div key={i} className="flex-1 rounded-t-md" style={{ height: `${h}%`, background: `var(--series-${(i % 3) + 1})` }} />
            ))}
          </div>
        </div>
        <div className="space-y-2 rounded-xl border border-line bg-card p-3">
          <p className="text-xs font-bold text-fg">Up next</p>
          {[["09:30", "Sarah Johnson"], ["10:15", "Daniel Kim"], ["11:00", "Priya Sharma"]].map(([time, name]) => (
            <div key={time} className="flex items-center gap-2 rounded-lg bg-surface-muted px-2.5 py-1.5 text-[11px]">
              <span className="font-mono font-semibold text-link">{time}</span><span className="truncate text-fg-secondary">{name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Contacts() {
  return (
    <div className="space-y-3">
      <PageTitle title="Contacts" action="Add lead" />
      <div className="flex items-center gap-2 rounded-xl border border-input-border bg-input-bg px-3 py-2 text-[11px] text-fg-muted">
        <Search className="size-3.5" />Search leads…
      </div>
      <People />
    </div>
  );
}

function Drawer() {
  return (
    <div className="relative h-full min-h-[360px]">
      <div className="space-y-3"><PageTitle title="Contacts" action="Add lead" /><People /></div>
      <div className="absolute -inset-4 bg-scrim/40" />
      <div className="absolute -inset-y-4 -right-4 flex w-[min(360px,85%)] flex-col border-l border-line bg-surface-overlay shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <span className="flex size-8 items-center justify-center rounded-lg bg-emphasis text-[11px] font-bold text-fg-on-emphasis">SJ</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-fg">Sarah Johnson</p>
            <p className="text-[10px] text-fg-muted">Lead · added 2 days ago</p>
          </div>
          <X className="size-4 text-fg-muted" />
        </div>
        <div className="flex-1 space-y-3 overflow-hidden bg-surface-subtle p-3">
          <div className="space-y-2 rounded-xl border border-line bg-card p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-fg">Contact details</p>
            {[["Email", "sarah.j@email.com"], ["Phone", "+1 555 123 4567"], ["Location", "San Francisco"]].map(([label, value]) => (
              <div key={label}>
                <p className="text-[10px] font-semibold uppercase text-fg-muted">{label}</p>
                <p className="mt-0.5 rounded-lg border border-input-border bg-input-bg px-2.5 py-1 text-[11px] text-fg">{value}</p>
              </div>
            ))}
            <p className="flex items-center justify-end gap-1 text-[11px] font-semibold text-fg-muted"><Plus className="size-3" />Add Field</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-4 py-2.5">
          <span className={ghostBtn}>Cancel</span><span className={primaryBtn}>Save changes</span>
        </div>
      </div>
    </div>
  );
}

function Chat() {
  const bubble = (mine: boolean, text: string) => (
    <div key={text} className={`flex ${mine ? "justify-end" : ""}`}>
      <p className={`max-w-[75%] rounded-xl px-3 py-1.5 text-[11px] shadow-2xs ${mine ? "bg-primary text-fg-on-primary" : "border border-line-subtle bg-surface text-fg"}`}>{text}</p>
    </div>
  );
  return (
    <div className="grid h-full min-h-[360px] overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-[180px_1fr]">
      <div className="hidden border-r border-line sm:block">
        {PEOPLE.slice(0, 4).map(([name], i) => (
          <div key={name} className={`border-b border-line-subtle px-3 py-2 ${i === 0 ? "bg-table-row-selected" : ""}`}>
            <p className="truncate text-[11px] font-semibold text-fg">{name}</p>
            <p className="truncate text-[10px] text-fg-muted">See you tomorrow</p>
          </div>
        ))}
      </div>
      <div className="flex min-w-0 flex-col">
        <p className="border-b border-line px-3 py-2 text-xs font-bold text-fg">Sarah Johnson</p>
        <div className="flex-1 space-y-2 p-3" style={{ background: "var(--chat-wallpaper)" }}>
          {bubble(false, "Hi, can I move my appointment?")}
          {bubble(true, "Of course. Which day works for you?")}
          {bubble(false, "Thursday morning, if possible.")}
          {bubble(true, "Booked for Thursday at 10:15.")}
        </div>
        <div className="flex items-center gap-2 border-t border-line p-2">
          <span className="flex-1 rounded-full border border-input-border bg-input-bg px-3 py-1.5 text-[11px] text-fg-muted">Type a message</span>
          <span className="flex size-8 items-center justify-center rounded-full bg-primary text-fg-on-primary"><Send className="size-3.5" /></span>
        </div>
      </div>
    </div>
  );
}

const SCREENS: Record<View, () => ReactNode> = { dashboard: Dashboard, table: Contacts, drawer: Drawer, chat: Chat };

/** Sample screens drawn with the live theme tokens, including the chosen canvas background. */
export default function ThemePreview() {
  const [view, setView] = useState<View>("dashboard");
  const Screen = SCREENS[view];
  return (
    <section aria-label="Preview" className="rounded-3xl border border-line bg-card p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-fg">Live preview</h3>
          <p className="mt-0.5 text-xs text-fg-muted">Sample data, drawn with your current theme.</p>
        </div>
        <div role="tablist" aria-label="Preview screen" className="flex flex-wrap gap-1 rounded-2xl border border-line bg-surface-muted p-1">
          {VIEWS.map(({ id, label, Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
              className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs sm:min-h-8 ${view === id ? "bg-surface font-semibold text-fg shadow-xs" : "font-medium text-fg-muted hover:text-fg"}`}>
              <Icon className="size-3.5" aria-hidden="true" />{label}
            </button>
          ))}
        </div>
      </div>

      {/* Decorative mock of the app shell: hidden from assistive tech and not interactive. */}
      <div aria-hidden="true" className="pointer-events-none mt-4 flex min-h-[460px] select-none overflow-hidden rounded-2xl border border-line bg-canvas">
        <div className="hidden w-44 shrink-0 flex-col gap-1 border-r border-line bg-sidebar-bg p-3 md:flex">
          <p className="mb-2 px-2 text-xs font-bold text-fg">MantraAssist</p>
          {["Overview", "Contacts", "Call Logs", "Messenger", "Appointments"].map((item) => {
            const active = item === (view === "dashboard" ? "Overview" : view === "chat" ? "Messenger" : "Contacts");
            return <p key={item} className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${active ? "bg-sidebar-item-active-bg text-sidebar-item-active-fg" : "text-sidebar-fg"}`}>{item}</p>;
          })}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-line bg-header-bg px-4">
            <span className="text-[11px] font-semibold text-fg">Eye Mantra New</span>
            <span className="size-6 rounded-full bg-emphasis" />
          </div>
          <div className="preview-canvas relative isolate flex-1 overflow-hidden p-4">
            <Screen />
          </div>
        </div>
      </div>
    </section>
  );
}
