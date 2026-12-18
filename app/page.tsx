"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  ClipboardList,
  Clock3,
  FileText,
  Flag,
  LayoutDashboard,
  LayoutGrid,
  List,
  LogOut,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  X,
  BarChart3,
  RefreshCw,
  Menu,
  Pencil,
  Layers,
} from "lucide-react";
import {
  accountName,
  availableActions,
  categories,
  priorities,
  type Action,
  type DraftFields,
  type Item,
  type Role,
  type Status,
} from "../lib/workflow";

const statuses: Status[] = [
  "Draft",
  "Submitted",
  "Approved",
  "Rejected",
  "Cancelled",
];
const rank = { Urgent: 0, High: 1, Normal: 2, Low: 3 };
const blank: DraftFields = {
  title: "",
  description: "",
  priority: "Normal",
  category: "Other",
  dueDate: null,
};
type Session = {
  user: { id: string; role: Role } | null;
  items: Item[];
  demo: boolean;
  ai?: boolean;
  persistent?: boolean;
};
type View = "Overview" | "Requests" | "Board" | "Insights";
type Modal = { mode: "new" } | { mode: "detail" | "edit"; item: Item };
const dateLabel = (day: string | null) =>
  day
    ? new Date(day.length === 10 ? day + "T00:00:00" : day).toLocaleDateString(
        "en-GB",
        { day: "numeric", month: "short", year: "numeric" },
      )
    : "No deadline";
const openStatus = (item: Item) =>
  item.status === "Draft" || item.status === "Submitted";
const overdue = (item: Item) =>
  openStatus(item) &&
  !!item.dueDate &&
  item.dueDate < new Date().toLocaleDateString("sv-SE");
const statusLabel = (s: Status) => (s === "Submitted" ? "In review" : s);
async function api(method = "GET", body?: unknown, suffix = "") {
  const res = await fetch("/api/requests" + suffix, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed. Try again.");
  return data;
}
function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`status ${status.toLowerCase()}`}>
      <i />
      {statusLabel(status)}
    </span>
  );
}
function Priority({ value }: { value: Item["priority"] }) {
  return (
    <span className={`priority ${value.toLowerCase()}`}>
      <Flag size={13} fill={value === "Urgent" ? "currentColor" : "none"} />
      {value}
    </span>
  );
}
function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark">
        <Layers size={24} />
      </div>
      <span>
        clearqueue<span className="brand-dot">.</span>
        <small>APPROVAL WORKSPACE</small>
      </span>
    </div>
  );
}
function exportCsv(items: Item[]) {
  const quote = (value: string) =>
    `"${(/^[\s]*[=+@-]/.test(value) ? "'" + value : value).replaceAll('"', '""')}"`;
  const rows = [
    [
      "ID",
      "Title",
      "Description",
      "Category",
      "Priority",
      "Due date",
      "Status",
      "Creator",
      "Created",
    ],
    ...items.map((i) => [
      i.id,
      i.title,
      i.description,
      i.category,
      i.priority,
      i.dueDate || "",
      i.status,
      accountName(i.createdBy),
      i.createdAt,
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(quote).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "clearqueue-requests.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function RequestTable({
  items,
  onOpen,
}: {
  items: Item[];
  onOpen: (item: Item) => void;
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Request</th>
            <th>Category</th>
            <th>Priority</th>
            <th>Status</th>
            <th>Due date</th>
            <th aria-label="Open" />
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td>
                <button className="table-title" onClick={() => onOpen(i)}>
                  <span className="request-icon">
                    <FileText size={18} />
                  </span>
                  <span>
                    <strong>{i.title}</strong>
                    <small>
                      #{i.id.slice(0, 6).toUpperCase()} ·{" "}
                      {dateLabel(i.createdAt)}
                    </small>
                  </span>
                </button>
              </td>
              <td>
                <span className="category-tag">{i.category}</span>
              </td>
              <td>
                <Priority value={i.priority} />
              </td>
              <td>
                <StatusBadge status={i.status} />
              </td>
              <td className={overdue(i) ? "overdue" : "date-cell"}>
                {dateLabel(i.dueDate)}
              </td>
              <td>
                <button
                  title={`Open ${i.title}`}
                  aria-label={`Open ${i.title}`}
                  className="icon-button"
                  onClick={() => onOpen(i)}
                >
                  <ChevronRight size={18} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {items.length === 0 && (
        <div className="empty">
          <ClipboardList size={30} />
          <h3>No matching requests</h3>
          <p>Change your filters or create a new request.</p>
        </div>
      )}
    </div>
  );
}
function Insights({ items }: { items: Item[] }) {
  const decided = items.filter(
    (i) => i.status === "Approved" || i.status === "Rejected",
  );
  const approved = decided.filter((i) => i.status === "Approved").length;
  const timings = decided
    .map((i) => {
      const start = i.history.find((e) => e.status === "Submitted");
      const end = i.history.find(
        (e) => e.status === "Approved" || e.status === "Rejected",
      );
      return start && end
        ? (Date.parse(end.at) - Date.parse(start.at)) / 3600000
        : null;
    })
    .filter((n): n is number => n !== null && n >= 0);
  const average = timings.length
    ? `${(timings.reduce((a, b) => a + b, 0) / timings.length).toFixed(1)}h`
    : "—";
  return (
    <>
      <div className="insight-summary">
        <div>
          <small>Approval rate</small>
          <strong>
            {decided.length
              ? Math.round((approved / decided.length) * 100) + "%"
              : "—"}
          </strong>
          <p>Of {decided.length} completed reviews</p>
        </div>
        <div>
          <small>Average review time</small>
          <strong>{average}</strong>
          <p>From submission to decision</p>
        </div>
        <div>
          <small>Overdue requests</small>
          <strong>{items.filter(overdue).length}</strong>
          <p>Open requests past deadline</p>
        </div>
      </div>
      <div className="insight-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Workflow distribution</h2>
              <p>Current request status</p>
            </div>
            <Activity size={20} />
          </div>
          {statuses.map((s) => {
            const count = items.filter((i) => i.status === s).length;
            return (
              <div className="bar-row" key={s}>
                <span>{statusLabel(s)}</span>
                <div className="bar-track">
                  <div
                    className={`bar-fill ${s.toLowerCase()}`}
                    style={{
                      width: `${items.length ? (count / items.length) * 100 : 0}%`,
                    }}
                  />
                </div>
                <b>{count}</b>
              </div>
            );
          })}
        </section>
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>By category</h2>
              <p>Request volume by team</p>
            </div>
            <LayoutGrid size={20} />
          </div>
          {categories.options.map((c) => {
            const count = items.filter((i) => i.category === c).length;
            return (
              <div key={c} className="bar-row">
                <span>{c}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill category-bar"
                    style={{
                      width: `${items.length ? (count / items.length) * 100 : 0}%`,
                    }}
                  />
                </div>
                <b>{count}</b>
              </div>
            );
          })}
        </section>
      </div>
    </>
  );
}
export default function Home() {
  const [session, setSession] = useState<Session>({
    user: null,
    items: [],
    demo: false,
  });
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [view, setView] = useState<View>("Overview"),
    [filter, setFilter] = useState("All"),
    [category, setCategory] = useState("All"),
    [priority, setPriority] = useState("All"),
    [query, setQuery] = useState(""),
    [sort, setSort] = useState("Newest");
  const [modal, setModal] = useState<Modal | null>(null),
    [fields, setFields] = useState<DraftFields>(blank),
    [note, setNote] = useState(""),
    [notes, setNotes] = useState(""),
    [mobile, setMobile] = useState(false);
  const [account, setAccount] = useState("maya"),
    [password, setPassword] = useState("");
  const { user, items, demo } = session;
  const creator = user?.role === "Creator";
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void api()
      .then(setSession)
      .catch((e) => setError(e.message))
      .finally(() => setReady(true));
  }, []);
  function navigate(v: View, status = "All") {
    setView(v);
    setFilter(status);
    setCategory("All");
    setPriority("All");
    setQuery("");
    setMobile(false);
  }
  async function login(id: string, pass = "") {
    setSession(await api("PUT", { account: id, password: pass }));
    setModal(null);
    navigate("Overview");
  }
  const open = (item: Item) => {
    setError("");
    setNote("");
    setModal({ mode: "detail", item });
  };
  function create() {
    setFields({ ...blank });
    setNotes("");
    setError("");
    setModal({ mode: "new" });
  }
  function edit(item: Item) {
    setFields({
      title: item.title,
      description: item.description,
      priority: item.priority,
      category: item.category,
      dueDate: item.dueDate,
    });
    setNotes("");
    setError("");
    setModal({ mode: "edit", item });
  }
  function putItem(item: Item) {
    setSession((s) => ({
      ...s,
      items: s.items.some((i) => i.id === item.id)
        ? s.items.map((i) => (i.id === item.id ? item : i))
        : [item, ...s.items],
    }));
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    await run(async () => {
      const result =
        modal?.mode === "edit"
          ? await api("PATCH", {
              id: modal.item.id,
              action: "Edit",
              revision: modal.item.history.length,
              fields,
            })
          : await api("POST", fields);
      putItem(result);
      setModal({ mode: "detail", item: result });
      setNotice("Draft saved successfully.");
    });
  }
  function act(item: Item, action: Action) {
    if (
      action === "Cancel" &&
      !window.confirm("Cancel this request permanently?")
    )
      return;
    void run(async () => {
      const result = await api("PATCH", { id: item.id, action, note });
      putItem(result);
      setModal({ mode: "detail", item: result });
      setNote("");
      setNotice(`${result.title} · ${statusLabel(result.status)}`);
    });
  }
  async function refresh() {
    setSession(await api());
    setModal(null);
    setNotice("Workspace refreshed.");
  }
  const visible = items
    .filter(
      (i) =>
        (filter === "All" || i.status === filter) &&
        (category === "All" || i.category === category) &&
        (priority === "All" || i.priority === priority) &&
        `${i.title} ${i.description} ${i.category} ${i.id}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Priority"
        ? rank[a.priority] - rank[b.priority] ||
          b.createdAt.localeCompare(a.createdAt)
        : sort === "Deadline"
          ? (a.dueDate || "9999").localeCompare(b.dueDate || "9999")
          : b.createdAt.localeCompare(a.createdAt),
    );
  const queue = items
    .filter((i) => i.status === "Submitted")
    .sort(
      (a, b) =>
        rank[a.priority] - rank[b.priority] ||
        (a.dueDate || "9999").localeCompare(b.dueDate || "9999"),
    );
  const metrics = [
    {
      label: "All requests",
      n: items.length,
      icon: ClipboardList,
      status: "All",
      className: "purple",
    },
    {
      label: "Awaiting review",
      n: queue.length,
      icon: Clock3,
      status: "Submitted",
      className: "amber",
    },
    {
      label: "Approved",
      n: items.filter((i) => i.status === "Approved").length,
      icon: CheckCircle2,
      status: "Approved",
      className: "green",
    },
    {
      label: creator ? "Your drafts" : "Rejected",
      n: items.filter((i) => i.status === (creator ? "Draft" : "Rejected"))
        .length,
      icon: FileText,
      status: creator ? "Draft" : "Rejected",
      className: "blue",
    },
  ];
  if (!ready)
    return (
      <div className="loading">
        <Brand />
        <p>Opening workspace…</p>
      </div>
    );
  if (!user)
    return (
      <div className="login">
        <div className="login-art">
          <Brand />
          <div>
            <span className="eyebrow light">WORK SMARTER, TOGETHER</span>
            <h1>
              Make decisions.
              <br />
              Keep moving<span>.</span>
            </h1>
            <p>
              One place for every team request, priority, review and decision.
            </p>
            <div className="login-preview">
              <div className="login-preview-heading">
                <span>
                  <CircleDot size={16} /> Live workflow
                </span>
                <span>3 steps</span>
              </div>
              <div>
                <FileText />
                <span>Draft your request</span>
                <CheckCircle2 />
              </div>
              <div>
                <Clock3 />
                <span>Send for review</span>
                <CheckCircle2 />
              </div>
              <div>
                <CheckCircle2 />
                <span>Make a decision</span>
                <ArrowRight />
              </div>
            </div>
          </div>
          <small>ClearQueue · Request operations</small>
        </div>
        <div className="login-form">
          <span className="eyebrow">YOUR WORKSPACE</span>
          <h2>{demo ? "Choose your role" : "Sign in"}</h2>
          <p>
            {demo
              ? "Try both sides of the approval process using a sample workspace."
              : "Enter your evaluation account to continue."}
          </p>
          {demo ? (
            [
              {
                id: "maya",
                name: "Maya Chen",
                role: "Creator",
                text: "Create, prioritize and submit requests",
                initials: "MC",
              },
              {
                id: "leo",
                name: "Leo Park",
                role: "Reviewer",
                text: "Review and decide on pending requests",
                initials: "LP",
              },
            ].map((p) => (
              <button
                key={p.id}
                className="role-option"
                disabled={busy}
                onClick={() => run(() => login(p.id))}
              >
                <span className={`avatar ${p.id}`}>{p.initials}</span>
                <span>
                  <b>
                    {p.name} <em>{p.role}</em>
                  </b>
                  <small>{p.text}</small>
                </span>
                <ArrowRight size={20} />
              </button>
            ))
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => login(account, password));
              }}
            >
              <label>
                Account
                <select
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                >
                  <option value="maya">Maya Chen · Creator</option>
                  <option value="leo">Leo Park · Reviewer</option>
                </select>
              </label>
              <label>
                Password
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button className="primary">Sign in</button>
            </form>
          )}
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <p className="login-foot">
            {demo
              ? "Demo data is temporary and isolated to your browser workspace."
              : "Use the credentials provided by your administrator."}
          </p>
        </div>
      </div>
    );
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <Brand />
        <div className="workspace">
          <div className="workspace-icon">CW</div>
          <div>
            <strong>ClearQueue workspace</strong>
            <small>{demo ? "Demo workspace" : "Team workspace"}</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-label">WORKSPACE</div>
        {(
          [
            { v: "Overview", icon: LayoutDashboard },
            { v: "Requests", icon: List },
            { v: "Board", icon: LayoutGrid },
            { v: "Insights", icon: BarChart3 },
          ] as const
        ).map(({ v, icon: Icon }) => (
          <button
            key={v}
            className={`nav-link ${view === v ? "active" : ""}`}
            onClick={() => navigate(v)}
          >
            <Icon size={19} />
            {v}
            {v === "Requests" && (
              <span className="nav-count">{items.length}</span>
            )}
          </button>
        ))}
        <div className="nav-label second">QUICK FILTERS</div>
        <button
          className="nav-link"
          onClick={() => navigate("Requests", "Submitted")}
        >
          <Clock3 size={18} /> In review
          <span className="nav-count">{queue.length}</span>
        </button>
        {creator && (
          <button
            className="nav-link"
            onClick={() => navigate("Requests", "Draft")}
          >
            <FileText size={18} /> My drafts
          </button>
        )}
        <button
          className="nav-link"
          onClick={() => navigate("Requests", "Approved")}
        >
          <CheckCircle2 size={18} /> Approved
        </button>
        <div className="sidebar-bottom">
          <div className="workspace-note">
            <span className="online-dot" />
            {session.persistent ? "Database connected" : "Local workspace"}
            <small>
              {session.persistent
                ? "Requests are persisted"
                : "Data resets on server restart"}
            </small>
          </div>
          <div className="profile">
            <span className={`avatar ${user.id}`}>{creator ? "MC" : "LP"}</span>
            <div>
              <strong>{accountName(user.id)}</strong>
              <small>{user.role}</small>
            </div>
            <button
              className="icon-button"
              title="Sign out"
              aria-label="Sign out"
              onClick={() =>
                run(async () => {
                  await api("DELETE", {});
                  setSession((s) => ({ ...s, user: null, items: [] }));
                })
              }
            >
              <LogOut size={18} />
            </button>
          </div>
          {demo && (
            <button
              className="switch-role"
              disabled={busy}
              onClick={() => run(() => login(creator ? "leo" : "maya"))}
            >
              <Shuffle size={17} /> Switch to {creator ? "reviewer" : "creator"}
            </button>
          )}
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button mobile-menu"
              aria-label="Menu"
              onClick={() => setMobile(!mobile)}
            >
              <Menu />
            </button>
            <span>Workspace</span>
            <ChevronRight size={15} />
            <strong>{view}</strong>
          </div>
          <div className="top-actions">
            <button
              title="Refresh"
              aria-label="Refresh"
              className="icon-button"
              disabled={busy}
              onClick={() => run(refresh)}
            >
              <RefreshCw size={18} />
            </button>
            <button className="secondary" onClick={() => exportCsv(visible)}>
              <ArrowDownToLine size={17} /> Export CSV
            </button>
            {creator && (
              <button className="primary" onClick={create}>
                <Plus size={19} /> New request
              </button>
            )}
          </div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">
                {creator ? "CREATOR WORKSPACE" : "REVIEWER WORKSPACE"}
              </span>
              <h1>
                {view === "Overview"
                  ? `Good to see you, ${accountName(user.id).split(" ")[0]}.`
                  : view === "Requests"
                    ? "All requests"
                    : view === "Board"
                      ? "Workflow board"
                      : "Request insights"}
              </h1>
              <p>
                {view === "Overview"
                  ? "Here's what is happening across your requests today."
                  : view === "Requests"
                    ? "Organize and track requests from draft to decision."
                    : view === "Board"
                      ? "See every stage of the approval process at a glance."
                      : "Monitor request volume, deadlines and decision performance."}
              </p>
            </div>
            <div className="today">
              <CalendarDays size={17} />
              {new Date().toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </div>
          </div>
          {notice && (
            <div className="notice" role="status">
              <CheckCircle2 size={18} />
              {notice}
              <button
                aria-label="Dismiss"
                className="icon-button"
                onClick={() => setNotice("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {error && !modal && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          {view === "Overview" && (
            <>
              <div className="metric-grid">
                {metrics.map(({ label, n, icon: Icon, status, className }) => (
                  <button
                    className="metric"
                    key={label}
                    onClick={() => navigate("Requests", status)}
                  >
                    <div className={`metric-icon ${className}`}>
                      <Icon size={21} />
                    </div>
                    <span className="metric-link">
                      <ArrowUpRight size={17} />
                    </span>
                    <strong>{n}</strong>
                    <small>{label}</small>
                  </button>
                ))}
              </div>
              <div className="dashboard-grid">
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent requests</h2>
                      <p>Latest activity across your workspace</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => navigate("Requests")}
                    >
                      View all <ArrowRight size={15} />
                    </button>
                  </div>
                  <div className="recent-list">
                    {[...items]
                      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                      .slice(0, 6)
                      .map((i) => (
                        <button
                          key={i.id}
                          className="recent-row"
                          onClick={() => open(i)}
                        >
                          <span className="request-icon">
                            <FileText size={19} />
                          </span>
                          <span className="recent-text">
                            <strong>{i.title}</strong>
                            <small>
                              {i.category} · #{i.id.slice(0, 6).toUpperCase()}
                            </small>
                          </span>
                          <StatusBadge status={i.status} />
                          <ChevronRight size={17} />
                        </button>
                      ))}
                  </div>
                </section>
                <section className="panel queue-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Priority queue</h2>
                      <p>Pending reviews by urgency</p>
                    </div>
                    <span className="queue-bell">
                      <Bell size={20} />
                    </span>
                  </div>
                  {queue.length ? (
                    queue.slice(0, 5).map((i) => (
                      <button
                        className="queue-card"
                        key={i.id}
                        onClick={() => open(i)}
                      >
                        <div>
                          <Priority value={i.priority} />
                          <small className={overdue(i) ? "overdue" : ""}>
                            {dateLabel(i.dueDate)}
                          </small>
                        </div>
                        <strong>{i.title}</strong>
                        <span>
                          {i.category}
                          <ArrowRight size={15} />
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className="empty">
                      <CheckCircle2 size={28} />
                      <h3>All caught up</h3>
                    </div>
                  )}
                  <button
                    className="queue-all"
                    onClick={() => navigate("Requests", "Submitted")}
                  >
                    Open review queue <ArrowRight size={16} />
                  </button>
                </section>
              </div>
              <div className="mini-insights">
                <div>
                  <span className="mini-icon">
                    <BarChart3 size={24} />
                  </span>
                  <div>
                    <h3>Explore approval performance</h3>
                    <p>
                      Track approval rates, review times and category trends.
                    </p>
                  </div>
                </div>
                <button
                  className="secondary"
                  onClick={() => navigate("Insights")}
                >
                  View insights <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}
          {(view === "Requests" || view === "Board") && (
            <>
              <div className="filters">
                <label className="search">
                  <Search size={18} />
                  <input
                    placeholder="Search requests…"
                    aria-label="Search requests"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Status"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="All">All statuses</option>
                  {statuses
                    .filter((s) => creator || s !== "Draft")
                    .map((s) => (
                      <option key={s} value={s}>
                        {statusLabel(s)}
                      </option>
                    ))}
                </select>
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="All">All categories</option>
                  {categories.options.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select
                  aria-label="Priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  <option value="All">All priorities</option>
                  {priorities.options.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
                <select
                  aria-label="Sort"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option>Newest</option>
                  <option>Priority</option>
                  <option>Deadline</option>
                </select>
                <div className="view-toggle">
                  <button
                    aria-label="List view"
                    className={view === "Requests" ? "selected" : ""}
                    onClick={() => setView("Requests")}
                  >
                    <List size={17} />
                  </button>
                  <button
                    aria-label="Board view"
                    className={view === "Board" ? "selected" : ""}
                    onClick={() => setView("Board")}
                  >
                    <LayoutGrid size={17} />
                  </button>
                </div>
              </div>
              {view === "Requests" ? (
                <section className="panel list-panel">
                  <div className="panel-heading">
                    <h2>
                      Requests <small className="count">{visible.length}</small>
                    </h2>
                    <button
                      className="text-button"
                      onClick={() => exportCsv(visible)}
                    >
                      <ArrowDownToLine size={16} /> Export results
                    </button>
                  </div>
                  <RequestTable items={visible} onOpen={open} />
                </section>
              ) : (
                <div className="kanban">
                  {statuses
                    .filter(
                      (s) =>
                        (creator || s !== "Draft") &&
                        (filter === "All" || filter === s),
                    )
                    .map((s) => (
                      <section key={s} className="kanban-column">
                        <div className="column-title">
                          <StatusBadge status={s} />
                          <span>
                            {visible.filter((i) => i.status === s).length}
                          </span>
                        </div>
                        {visible
                          .filter((i) => i.status === s)
                          .map((i) => (
                            <button
                              className="board-card"
                              key={i.id}
                              onClick={() => open(i)}
                            >
                              <span>
                                <Priority value={i.priority} />
                                <span className="category-tag">
                                  {i.category}
                                </span>
                              </span>
                              <strong>{i.title}</strong>
                              <p>{i.description}</p>
                              <div>
                                <CalendarDays size={14} />
                                <small className={overdue(i) ? "overdue" : ""}>
                                  {dateLabel(i.dueDate)}
                                </small>
                                <ChevronRight size={15} />
                              </div>
                            </button>
                          ))}
                        {visible.filter((i) => i.status === s).length === 0 && (
                          <div className="empty-board">No requests</div>
                        )}
                      </section>
                    ))}
                </div>
              )}
            </>
          )}
          {view === "Insights" && <Insights items={items} />}
        </div>
      </main>
      {modal && (
        <div className="overlay" onClick={() => !busy && setModal(null)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={modal.mode === "new" ? "New request" : modal.item.title}
            className="drawer"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Escape" && !busy) setModal(null);
            }}
          >
            <div className="drawer-header">
              <div>
                <span className="eyebrow">REQUEST DETAILS</span>
                <h2>
                  {modal.mode === "new"
                    ? "Create a request"
                    : modal.mode === "edit"
                      ? "Edit draft"
                      : "Review request"}
                </h2>
              </div>
              <button
                className="icon-button"
                aria-label="Close"
                disabled={busy}
                onClick={() => setModal(null)}
              >
                <X size={22} />
              </button>
            </div>
            {modal.mode !== "detail" ? (
              <form className="drawer-body" onSubmit={save}>
                <div className="form-info">
                  <Sparkles size={18} />
                  <span>
                    Start with a clear title. Add a priority and deadline to
                    help reviewers plan.
                  </span>
                </div>
                <details className="quick-fill">
                  <summary>
                    <Sparkles size={17} /> Quick fill from notes
                  </summary>
                  <textarea
                    aria-label="Notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Paste the request context…"
                    maxLength={2000}
                  />
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy || !notes.trim()}
                    onClick={() =>
                      run(async () => {
                        const r = await api("POST", { notes }, "?extract");
                        setFields((f) => ({
                          ...f,
                          title: r.title,
                          description: r.description,
                        }));
                        setNotice("Notes filled. Review before saving.");
                      })
                    }
                  >
                    Fill fields
                  </button>
                </details>
                <label>
                  Request title <span>*</span>
                  <input
                    aria-label="Title"
                    maxLength={120}
                    required
                    autoFocus
                    value={fields.title}
                    onChange={(e) =>
                      setFields((f) => ({ ...f, title: e.target.value }))
                    }
                    placeholder="What needs approval?"
                  />
                </label>
                <label>
                  Description <span>*</span>
                  <textarea
                    aria-label="Description"
                    maxLength={2000}
                    required
                    rows={5}
                    value={fields.description}
                    onChange={(e) =>
                      setFields((f) => ({ ...f, description: e.target.value }))
                    }
                    placeholder="Explain the request, context, and desired outcome."
                  />
                  <small>{fields.description.length}/2000</small>
                </label>
                <div className="form-grid">
                  <label>
                    Category
                    <select
                      aria-label="Request category"
                      value={fields.category}
                      onChange={(e) =>
                        setFields((f) => ({
                          ...f,
                          category: e.target.value as DraftFields["category"],
                        }))
                      }
                    >
                      {categories.options.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Priority
                    <select
                      aria-label="Request priority"
                      value={fields.priority}
                      onChange={(e) =>
                        setFields((f) => ({
                          ...f,
                          priority: e.target.value as DraftFields["priority"],
                        }))
                      }
                    >
                      {priorities.options.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Due date (optional)
                  <input
                    type="date"
                    aria-label="Due date"
                    value={fields.dueDate || ""}
                    onChange={(e) =>
                      setFields((f) => ({
                        ...f,
                        dueDate: e.target.value || null,
                      }))
                    }
                  />
                </label>
                {error && (
                  <div role="alert" className="error">
                    {error}
                  </div>
                )}
                <div className="drawer-footer">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setModal(null)}
                  >
                    Cancel
                  </button>
                  <button
                    className="primary"
                    disabled={
                      busy || !fields.title.trim() || !fields.description.trim()
                    }
                  >
                    {busy
                      ? "Saving…"
                      : modal.mode === "edit"
                        ? "Save changes"
                        : "Save draft"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="drawer-body">
                <div className="detail-heading">
                  <StatusBadge status={modal.item.status} />
                  <Priority value={modal.item.priority} />
                  <h2>{modal.item.title}</h2>
                  <small>
                    #{modal.item.id.slice(0, 6).toUpperCase()} ·{" "}
                    {accountName(modal.item.createdBy)}
                  </small>
                </div>
                <div className="detail-meta">
                  <div>
                    <small>Category</small>
                    <strong>{modal.item.category}</strong>
                  </div>
                  <div>
                    <small>Deadline</small>
                    <strong className={overdue(modal.item) ? "overdue" : ""}>
                      {dateLabel(modal.item.dueDate)}
                    </strong>
                  </div>
                  <div>
                    <small>Created</small>
                    <strong>{dateLabel(modal.item.createdAt)}</strong>
                  </div>
                </div>
                <h3>Description</h3>
                <p className="description">{modal.item.description}</p>
                <h3>Activity timeline</h3>
                <div className="timeline">
                  {modal.item.history.map((e, i) => (
                    <div key={i} className="timeline-event">
                      <span
                        className={`timeline-dot ${e.status.toLowerCase()}`}
                      >
                        <CircleDot size={16} />
                      </span>
                      <div>
                        <strong>
                          {e.kind === "Edit"
                            ? "Draft updated"
                            : statusLabel(e.status)}
                        </strong>
                        <small>
                          {accountName(e.actor)} ·{" "}
                          {new Date(e.at).toLocaleString("en-GB", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </small>
                        {e.note && <p>{e.note}</p>}
                      </div>
                    </div>
                  ))}
                </div>
                {!creator && modal.item.status === "Submitted" && (
                  <label>
                    Decision note
                    <textarea
                      aria-label="Decision note"
                      value={note}
                      maxLength={400}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional feedback for the requester"
                    />
                  </label>
                )}
                {error && (
                  <div role="alert" className="error">
                    {error}
                  </div>
                )}
                <div className="drawer-footer detail-actions">
                  {creator && modal.item.status === "Draft" && (
                    <button
                      className="secondary"
                      onClick={() => edit(modal.item)}
                    >
                      <Pencil size={16} /> Edit draft
                    </button>
                  )}
                  {availableActions(modal.item, user).map((a) => (
                    <button
                      key={a}
                      disabled={busy}
                      className={
                        a === "Submit" || a === "Approve"
                          ? "primary"
                          : a === "Reject" || a === "Cancel"
                            ? "danger"
                            : "secondary"
                      }
                      onClick={() => act(modal.item, a)}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
