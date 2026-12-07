import Link from "next/link";
import { Icon } from "@/components/icons";
import { TicketRow } from "@/components/ticket-row";
import { requireIT } from "@/lib/session";
import { dashboard } from "@/lib/tickets";
import { after } from "next/server";
import { comingUp, sendDailyReminders } from "@/lib/reminders";
import { networkSummary } from "@/lib/network/queries";

export const metadata = { title: "Dashboard" };

const greet = (d: Date) => {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" }).format(d));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};
const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" });
const dow = new Intl.DateTimeFormat("en-GB", { weekday: "narrow", timeZone: "UTC" });

/** A small trend line, like the ones on the GD admin overview tiles. */
function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const step = 92 / (values.length - 1);
  const d = values.map((v, i) => `${i ? "L" : "M"}${(i * step).toFixed(1)} ${(28 - (v / max) * 26).toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 92 30" role="img" aria-label={label}>
      <title>{label}</title>
      <path d={d} />
    </svg>
  );
}

export default async function Dashboard() {
  const u = await requireIT();
  const now = new Date();
  const [d, soon, net] = await Promise.all([dashboard(u.id, now), comingUp(now), networkSummary()]);
  // The first IT visit of the day sends the daily reminders (after the page is sent).
  after(() => sendDailyReminders().catch((e) => console.error("[reminders]", e)));
  const total = d.perDay.reduce((n, x) => n + x.n, 0);
  const max = Math.max(4, ...d.perDay.map((x) => x.n));
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>
            {greet(now)}, {u.name.split(" ")[0]}
          </h1>
          <p className="sub">{today.format(now)}</p>
        </div>
        <div className="actions">
          <Link className="btn primary" href="/it/tickets">
            <Icon name="ticket" />
            Open queue
          </Link>
        </div>
      </div>
      <div className="grid cols-4">
        <Link className="panel kpi hero" href="/it/tickets">
          <span className="label">Open jobs</span>
          <span className="spark">
            <span className="v">{d.open.length}</span>
            <Sparkline values={d.perDay.map((x) => x.n)} label={`${total} jobs raised in the last 14 days`} />
          </span>
          <span className="d">{d.unassigned.length} unassigned</span>
        </Link>
        <Link className={`panel kpi ${d.breaching.length ? "alert" : ""}`} href="/it/tickets">
          <span className="label">Past SLA</span>
          <span className="v">{d.breaching.length}</span>
          <span className="d">{d.breaching.length ? "Needs attention now" : "Nothing overdue"}</span>
        </Link>
        <Link className="panel kpi" href="/it/tickets?view=mine">
          <span className="label">Assigned to me</span>
          <span className="v">{d.mine.length}</span>
          <span className="d">Open jobs with your name on</span>
        </Link>
        <div className="panel kpi">
          <span className="label">Satisfaction</span>
          <span className="v">{d.rating.avg ? d.rating.avg.toFixed(1) : "–"}</span>
          <span className="d">{d.rating.n ? `Average of ${d.rating.n} rating${d.rating.n === 1 ? "" : "s"}, out of 5` : "No ratings yet"}</span>
        </div>
      </div>
      <div className="grid cols-main">
        <section className="panel">
          <div className="panel-head">
            <h2>Needs attention</h2>
            <Link href="/it/tickets" className="muted" style={{ fontSize: ".82rem" }}>
              All tickets
            </Link>
          </div>
          {d.attention.length ? (
            <div className="rows">
              {d.attention.map((t) => (
                <TicketRow key={t.id} t={t} href={`/it/tickets/${t.id}`} now={now} />
              ))}
            </div>
          ) : (
            <div className="empty">No open jobs. Nice.</div>
          )}
        </section>
        <aside className="stack">
        {net && (
          <section className="panel">
            <div className="panel-head">
              <h2>Network</h2>
              <Link href="/it/network" className="muted" style={{ fontSize: ".82rem" }}>
                All sites
              </Link>
            </div>
            <div className="panel-body" style={{ paddingBlock: 6 }}>
              {net.map((s) => (
                <Link key={s.id} href={`/it/network/${s.id}`} className="net-row">
                  <span>
                    <strong>{s.name}</strong>
                    <span className="muted" style={{ fontSize: ".78rem" }}>
                      {s.clients != null ? ` · ${s.clients} connected` : ""}
                      {s.latencyMs != null ? ` · ${s.latencyMs} ms` : ""}
                    </span>
                  </span>
                  {s.stale ? (
                    <span className="chip s-closed">Not updated</span>
                  ) : s.wan === "down" ? (
                    <span className="chip s-bad">Internet down</span>
                  ) : s.offline ? (
                    <span className="chip s-waiting">
                      {s.offline} device{s.offline === 1 ? "" : "s"} down
                    </span>
                  ) : (
                    <span className="chip s-ok">All up</span>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}
        <section className="panel">
          <div className="panel-head">
            <h2>Coming up</h2>
            <span className="muted" style={{ fontSize: ".78rem" }}>Next 30 days</span>
          </div>
          <div className="panel-body list">
            {soon.people.map((p) => (
              <div key={`p${p.id}`}>
                <Link href={`/it/people/${p.id}`}>
                  {p.kind === "starter" ? "Starter" : "Leaver"} · {p.name}{" "}
                  <span className="muted num">
                    {p.done}/{p.total}
                  </span>
                </Link>
                <span className={p.days < 0 ? "t-late" : p.days <= 2 ? "t-soon" : "muted"}>{dayText(p.days)}</span>
              </div>
            ))}
            {soon.lowStock.map((s) => (
              <div key={`s${s.id}`}>
                <Link href={`/it/stock/${s.id}`}>Low stock · {s.name}</Link>
                <span className="t-late num">
                  {s.quantity} of {s.minQuantity}
                </span>
              </div>
            ))}
            {soon.licences.map((l) => (
              <div key={`l${l.id}`}>
                <Link href="/it/licences">Licence · {l.name}</Link>
                <span className={l.days < 0 ? "t-late" : l.days <= 7 ? "t-soon" : "muted"}>{l.days < 0 ? "Overdue" : l.days === 0 ? "Today" : `${l.days} days`}</span>
              </div>
            ))}
            {soon.warranties.map((w) => (
              <div key={`w${w.id}`}>
                <Link href={`/it/assets/${w.id}`}>
                  Warranty ends · {w.name} <span className="mono muted">{w.tag}</span>
                </Link>
                <span className={w.days <= 7 ? "t-soon" : "muted"}>{w.days === 0 ? "Today" : `${w.days} days`}</span>
              </div>
            ))}
            {soon.people.length + soon.lowStock.length + soon.licences.length + soon.warranties.length === 0 && (
              <p className="muted">No starters or leavers, and nothing running low or expiring soon.</p>
            )}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Jobs raised, last 14 days</h2>
            <span className="muted num" style={{ fontSize: ".82rem" }}>
              {total} total
            </span>
          </div>
          <div className="panel-body">
            <div className="bars">
              {d.perDay.map((x, i) => (
                <div key={x.day} className={i === d.perDay.length - 1 ? "today" : ""} style={{ height: `${(x.n / max) * 100}%` }} title={`${x.day}: ${x.n} job${x.n === 1 ? "" : "s"}`} />
              ))}
            </div>
            <div className="bar-axis">
              {d.perDay.map((x) => (
                <span key={x.day}>{dow.format(new Date(`${x.day}T12:00:00Z`))}</span>
              ))}
            </div>
            <p className="muted" style={{ fontSize: ".74rem", marginTop: 6 }}>
              Bar height: jobs per day, scale 0–{max}.
            </p>
          </div>
        </section>
        </aside>
      </div>
    </div>
  );
}

function dayText(days: number) {
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} ago`;
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`;
}
