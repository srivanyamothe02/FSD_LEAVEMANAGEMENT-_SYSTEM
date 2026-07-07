import { useState, useEffect } from "react";

const API = import.meta.env.VITE_API || "http://localhost:5000/api";

const api = {
  headers: () => {
    const token = localStorage.getItem("lms_token");
    return { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) };
  },
  get: async (url) => {
    const r = await fetch(API + url, { headers: api.headers() });
    const d = await r.json();
    if (!r.ok) throw new Error(d.message || "Error");
    return d;
  },
  post: async (url, body) => {
    const r = await fetch(API + url, { method: "POST", headers: api.headers(), body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.message || "Error");
    return d;
  },
  patch: async (url, body) => {
    const r = await fetch(API + url, { method: "PATCH", headers: api.headers(), body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.message || "Error");
    return d;
  },
  delete: async (url) => {
    const r = await fetch(API + url, { method: "DELETE", headers: api.headers() });
    const d = await r.json();
    if (!r.ok) throw new Error(d.message || "Error");
    return d;
  },
};

// ── Shared Components ─────────────────────────────────────────

const Badge = ({ status }) => {
  const map = {
    pending:  { bg: "#fef3c7", color: "#92400e", label: "Pending" },
    approved: { bg: "#d1fae5", color: "#065f46", label: "Approved" },
    rejected: { bg: "#fee2e2", color: "#991b1b", label: "Rejected" },
    annual:   { bg: "#dbeafe", color: "#1e40af", label: "Annual" },
    sick:     { bg: "#fce7f3", color: "#9d174d", label: "Sick" },
    casual:   { bg: "#ede9fe", color: "#5b21b6", label: "Casual" },
  };
  const s = map[status] || { bg: "#f3f4f6", color: "#374151", label: status };
  return (
    <span style={{
      background: s.bg, color: s.color, padding: "3px 10px",
      borderRadius: 20, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap",
    }}>{s.label}</span>
  );
};

const Input = ({ label, ...props }) => (
  <div style={{ marginBottom: 16 }}>
    {label && (
      <label style={{ display: "block", marginBottom: 6, fontWeight: 600, fontSize: 13, color: "#374151" }}>
        {label}
      </label>
    )}
    <input
      style={{
        width: "100%", padding: "10px 14px", border: "1.5px solid #e5e7eb",
        borderRadius: 8, fontSize: 14, outline: "none", boxSizing: "border-box",
      }}
      onFocus={e => e.target.style.border = "1.5px solid #4f46e5"}
      onBlur={e => e.target.style.border = "1.5px solid #e5e7eb"}
      {...props}
    />
  </div>
);

const Select = ({ label, options, ...props }) => (
  <div style={{ marginBottom: 16 }}>
    {label && (
      <label style={{ display: "block", marginBottom: 6, fontWeight: 600, fontSize: 13, color: "#374151" }}>
        {label}
      </label>
    )}
    <select
      style={{
        width: "100%", padding: "10px 14px", border: "1.5px solid #e5e7eb",
        borderRadius: 8, fontSize: 14, outline: "none", background: "#fff",
      }}
      {...props}
    >
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

const Btn = ({ children, variant = "primary", loading, style = {}, ...props }) => {
  const v = {
    primary: { background: "#4f46e5", color: "#fff" },
    success: { background: "#059669", color: "#fff" },
    danger:  { background: "#dc2626", color: "#fff" },
    ghost:   { background: "transparent", color: "#4f46e5", border: "1.5px solid #4f46e5" },
  };
  return (
    <button
      style={{
        padding: "10px 20px", borderRadius: 8, fontWeight: 600, fontSize: 14,
        cursor: loading ? "not-allowed" : "pointer", border: "none",
        opacity: loading ? 0.7 : 1, ...v[variant], ...style,
      }}
      disabled={loading}
      {...props}
    >
      {loading ? "Loading..." : children}
    </button>
  );
};

const Card = ({ children, style = {} }) => (
  <div style={{
    background: "#fff", borderRadius: 16,
    boxShadow: "0 1px 4px rgba(0,0,0,.08)",
    padding: 24, marginBottom: 20,
    border: "1px solid #f3f4f6", ...style,
  }}>
    {children}
  </div>
);

const Toast = ({ msg, type, onClose }) => {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div style={{
      position: "fixed", top: 24, right: 24, zIndex: 9999,
      background: type === "error" ? "#dc2626" : "#059669",
      color: "#fff", padding: "14px 20px", borderRadius: 12,
      boxShadow: "0 4px 20px rgba(0,0,0,.2)", fontWeight: 600, maxWidth: 360,
    }}>
      {type === "error" ? "Error: " : "Success: "}{msg}
    </div>
  );
};

const Stat = ({ icon, label, value, color }) => (
  <div style={{
    background: "#fff", borderRadius: 14, padding: "20px 24px",
    boxShadow: "0 1px 4px rgba(0,0,0,.07)", border: "1px solid #f3f4f6",
    display: "flex", alignItems: "center", gap: 16,
  }}>
    <div style={{ fontSize: 32, background: color + "20", borderRadius: 12, padding: "10px 14px" }}>
      {icon}
    </div>
    <div>
      <div style={{ fontSize: 26, fontWeight: 800, color: "#111" }}>{value}</div>
      <div style={{ fontSize: 13, color: "#6b7280", fontWeight: 500 }}>{label}</div>
    </div>
  </div>
);

// ── Auth Screen ───────────────────────────────────────────────

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "", email: "", password: "", role: "employee", department: "Engineering"
  });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    setErr("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const payload  = mode === "login"
        ? { email: form.email, password: form.password }
        : form;
      const data = await api.post(endpoint, payload);
      localStorage.setItem("lms_token", data.token);
      onAuth(data.user);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #2563eb 100%)",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'Segoe UI', sans-serif",
    }}>
      <div style={{ width: 420 }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🏢</div>
          <h1 style={{ color: "#fff", fontSize: 28, fontWeight: 800, margin: 0 }}>LeaveFlow</h1>
          <p style={{ color: "rgba(255,255,255,.75)", margin: "6px 0 0" }}>
            Organization Leave Management
          </p>
        </div>

        <div style={{ background: "#fff", borderRadius: 20, padding: 36, boxShadow: "0 20px 60px rgba(0,0,0,.25)" }}>
          <div style={{ display: "flex", marginBottom: 24, background: "#f3f4f6", borderRadius: 10, padding: 4 }}>
            {["login", "register"].map(m => (
              <button key={m} onClick={() => setMode(m)} style={{
                flex: 1, padding: "9px 0", border: "none", borderRadius: 8,
                background: mode === m ? "#fff" : "transparent",
                boxShadow: mode === m ? "0 1px 4px rgba(0,0,0,.1)" : "none",
                fontWeight: 700, cursor: "pointer", textTransform: "capitalize",
                color: mode === m ? "#4f46e5" : "#6b7280",
              }}>{m}</button>
            ))}
          </div>

          {mode === "register" && (
            <>
              <Input label="Full Name" placeholder="John Doe" value={form.name} onChange={set("name")} />
              <Select label="Role" value={form.role} onChange={set("role")} options={[
                { value: "employee", label: "Employee" },
                { value: "manager", label: "Manager" },
                { value: "admin",   label: "Admin" },
              ]} />
              <Input label="Department" placeholder="Engineering" value={form.department} onChange={set("department")} />
            </>
          )}

          <Input label="Email" type="email" placeholder="you@company.com" value={form.email} onChange={set("email")} />
          <Input label="Password" type="password" placeholder="••••••••" value={form.password} onChange={set("password")} />

          {err && (
            <div style={{ background: "#fee2e2", color: "#991b1b", padding: "10px 14px", borderRadius: 8, marginBottom: 16, fontSize: 13 }}>
              {err}
            </div>
          )}

          <Btn style={{ width: "100%" }} loading={loading} onClick={submit}>
            {mode === "login" ? "Sign In" : "Create Account"}
          </Btn>
        </div>
      </div>
    </div>
  );
}

// ── Dashboard ─────────────────────────────────────────────────

function Dashboard({ user }) {
  const [stats, setStats] = useState({});
  useEffect(() => { api.get("/stats").then(setStats).catch(() => {}); }, []);

  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: "#111", marginBottom: 6 }}>
        Welcome back, {user.name.split(" ")[0]}!
      </h2>
      <p style={{ color: "#6b7280", marginBottom: 24 }}>Here is your leave overview</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px,1fr))", gap: 16, marginBottom: 28 }}>
        <Stat icon="📋" label="Total Requests"  value={stats.total    ?? 0} color="#4f46e5" />
        <Stat icon="⏳" label="Pending"          value={stats.pending  ?? 0} color="#f59e0b" />
        <Stat icon="✅" label="Approved"         value={stats.approved ?? 0} color="#10b981" />
        <Stat icon="❌" label="Rejected"         value={stats.rejected ?? 0} color="#ef4444" />
        {user.role !== "employee" && (
          <Stat icon="👥" label="Employees" value={stats.totalEmployees ?? 0} color="#8b5cf6" />
        )}
      </div>

      {user.role === "employee" && (
        <Card>
          <h3 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 700 }}>Leave Balance</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
            {[
              ["Annual",  user.leaveBalance && user.leaveBalance.annual],
              ["Sick",    user.leaveBalance && user.leaveBalance.sick],
              ["Casual",  user.leaveBalance && user.leaveBalance.casual],
            ].map(function(item) {
              return (
                <div key={item[0]} style={{ textAlign: "center", padding: 16, background: "#f9fafb", borderRadius: 12 }}>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "#4f46e5" }}>{item[1]}</div>
                  <div style={{ fontSize: 12, color: "#6b7280", fontWeight: 500 }}>{item[0]} days</div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

// ── Apply Leave ───────────────────────────────────────────────

function ApplyLeave({ onToast }) {
  const [form, setForm] = useState({ leaveType: "annual", startDate: "", endDate: "", reason: "" });
  const [loading, setLoading] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const days = form.startDate && form.endDate
    ? Math.ceil((new Date(form.endDate) - new Date(form.startDate)) / 86400000) + 1
    : 0;

  const submit = async () => {
    if (!form.startDate || !form.endDate || !form.reason)
      return onToast("Please fill all fields", "error");
    if (days <= 0)
      return onToast("End date must be after start date", "error");
    setLoading(true);
    try {
      await api.post("/leaves", form);
      onToast("Leave application submitted!");
      setForm({ leaveType: "annual", startDate: "", endDate: "", reason: "" });
    } catch (e) {
      onToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: "#111", marginBottom: 6 }}>Apply for Leave</h2>
      <p style={{ color: "#6b7280", marginBottom: 24 }}>Submit a new leave request</p>
      <Card style={{ maxWidth: 560 }}>
        <Select label="Leave Type" value={form.leaveType} onChange={set("leaveType")} options={[
          { value: "annual", label: "Annual Leave" },
          { value: "sick",   label: "Sick Leave" },
          { value: "casual", label: "Casual Leave" },
        ]} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Input label="Start Date" type="date" value={form.startDate} onChange={set("startDate")} />
          <Input label="End Date"   type="date" value={form.endDate}   onChange={set("endDate")} />
        </div>
        {days > 0 && (
          <div style={{ background: "#ede9fe", color: "#5b21b6", padding: "10px 14px", borderRadius: 8, marginBottom: 16, fontWeight: 600, fontSize: 14 }}>
            Duration: {days} day{days > 1 ? "s" : ""}
          </div>
        )}
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: "block", marginBottom: 6, fontWeight: 600, fontSize: 13, color: "#374151" }}>Reason</label>
          <textarea
            rows={4}
            value={form.reason}
            onChange={set("reason")}
            placeholder="Please provide a reason for your leave..."
            style={{
              width: "100%", padding: "10px 14px", border: "1.5px solid #e5e7eb",
              borderRadius: 8, fontSize: 14, resize: "vertical",
              boxSizing: "border-box", outline: "none",
            }}
          />
        </div>
        <Btn loading={loading} onClick={submit}>Submit Application</Btn>
      </Card>
    </div>
  );
}

// ── Leave List ────────────────────────────────────────────────

function LeaveList({ user, onToast }) {
  const [leaves, setLeaves] = useState([]);
  const [filter, setFilter] = useState("all");
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.get("/leaves")
      .then(d => { setLeaves(d); setLoading(false); })
      .catch(() => setLoading(false));
  };
  useEffect(load, []);

  const filtered = filter === "all" ? leaves : leaves.filter(l => l.status === filter);
  const fmtDate  = d => new Date(d).toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" });

  const cancel = async (id) => {
    if (!window.confirm("Cancel this leave request?")) return;
    try {
      await api.delete("/leaves/" + id);
      onToast("Leave cancelled");
      load();
    } catch (e) {
      onToast(e.message, "error");
    }
  };

  const review = async (status) => {
    try {
      await api.patch("/leaves/" + reviewModal._id + "/review", { status: status, reviewNote: reviewNote });
      onToast("Leave " + status + "!");
      setReviewModal(null);
      setReviewNote("");
      load();
    } catch (e) {
      onToast(e.message, "error");
    }
  };

  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: "#111", marginBottom: 6 }}>
        {user.role === "employee" ? "My Leaves" : "All Leave Requests"}
      </h2>
      <p style={{ color: "#6b7280", marginBottom: 20 }}>
        {user.role === "employee" ? "Track your leave applications" : "Manage employee leave requests"}
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        {["all", "pending", "approved", "rejected"].map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            padding: "7px 16px", borderRadius: 20, border: "none", cursor: "pointer",
            fontWeight: 600, fontSize: 13,
            background: filter === f ? "#4f46e5" : "#f3f4f6",
            color: filter === f ? "#fff" : "#374151",
          }}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
            {f !== "all" && " (" + leaves.filter(l => l.status === f).length + ")"}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#9ca3af" }}>Loading...</div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: 48, color: "#9ca3af", background: "#fff", borderRadius: 16 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📭</div>
          <div style={{ fontWeight: 600 }}>No leave requests found</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.map(l => (
            <Card key={l._id} style={{ margin: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                <div style={{ flex: 1 }}>
                  {user.role !== "employee" && (
                    <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>
                      {l.employee && l.employee.name}
                      <span style={{ fontWeight: 400, color: "#6b7280", fontSize: 13 }}>
                        {" — "}{l.employee && l.employee.department}
                      </span>
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10, alignItems: "center" }}>
                    <Badge status={l.leaveType} />
                    <Badge status={l.status} />
                    <span style={{ fontSize: 13, color: "#6b7280" }}>
                      {fmtDate(l.startDate)} to {fmtDate(l.endDate)}
                    </span>
                    <span style={{ fontWeight: 700, color: "#4f46e5", fontSize: 13 }}>
                      ({l.days} day{l.days > 1 ? "s" : ""})
                    </span>
                  </div>
                  <p style={{ margin: "0 0 6px", color: "#374151", fontSize: 14 }}>{l.reason}</p>
                  {l.reviewNote && (
                    <p style={{ margin: 0, color: "#6b7280", fontSize: 13 }}>Manager note: {l.reviewNote}</p>
                  )}
                  <p style={{ margin: "6px 0 0", fontSize: 12, color: "#9ca3af" }}>
                    Applied {fmtDate(l.createdAt)}
                  </p>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {user.role !== "employee" && l.status === "pending" && (
                    <Btn variant="success" style={{ fontSize: 13, padding: "7px 14px" }}
                      onClick={() => { setReviewModal(l); setReviewNote(""); }}>
                      Review
                    </Btn>
                  )}
                  {user.role === "employee" && l.status === "pending" && (
                    <Btn variant="danger" style={{ fontSize: 13, padding: "7px 14px" }}
                      onClick={() => cancel(l._id)}>
                      Cancel
                    </Btn>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {reviewModal && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,.5)",
          display: "flex", alignItems: "center", justifyContent: "center",
          zIndex: 1000, padding: 20,
        }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: 32, width: "100%", maxWidth: 460 }}>
            <h3 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 800 }}>Review Leave Request</h3>
            <p style={{ color: "#6b7280", fontSize: 14, marginBottom: 20 }}>
              {reviewModal.employee && reviewModal.employee.name} — {reviewModal.leaveType} leave for {reviewModal.days} days
            </p>
            <div style={{ marginBottom: 16 }}>

            <label style={{ display: "block", marginBottom: 6, fontWeight: 600, fontSize: 13, color: "#374151" }}>
                Note (optional)
              </label>
              <textarea rows={3} value={reviewNote} onChange={e => setReviewNote(e.target.value)}
                placeholder="Add a note for the employee..."
                style={{
                  width: "100%", padding: "10px 14px", border: "1.5px solid #e5e7eb",
                  borderRadius: 8, fontSize: 14, resize: "vertical",
                  boxSizing: "border-box", outline: "none",
                }}
              />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <Btn variant="success" style={{ flex: 1 }} onClick={() => review("approved")}>Approve</Btn>
              <Btn variant="danger"  style={{ flex: 1 }} onClick={() => review("rejected")}>Reject</Btn>
              <Btn variant="ghost" onClick={() => setReviewModal(null)}>Cancel</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Employees ─────────────────────────────────────────────────

function Employees() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/users")
      .then(d => { setUsers(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: "#111", marginBottom: 6 }}>Employees</h2>
      <p style={{ color: "#6b7280", marginBottom: 24 }}>All organization members</p>
      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#9ca3af" }}>Loading...</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px,1fr))", gap: 16 }}>
          {users.map(u => (
            <Card key={u._id} style={{ margin: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
                <div style={{
                  width: 48, height: 48, borderRadius: "50%",
                  background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: "#fff", fontWeight: 800, fontSize: 18,
                }}>
                  {u.name.charAt(0)}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{u.name}</div>
                  <div style={{ fontSize: 13, color: "#6b7280" }}>{u.email}</div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                <span style={{ background: "#f3f4f6", color: "#374151", padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
                  {u.role}
                </span>
                <span style={{ background: "#f3f4f6", color: "#374151", padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
                  {u.department}
                </span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {[
                  ["Annual", u.leaveBalance && u.leaveBalance.annual],
                  ["Sick",   u.leaveBalance && u.leaveBalance.sick],
                  ["Casual", u.leaveBalance && u.leaveBalance.casual],
                ].map(function(item) {
                  return (
                    <div key={item[0]} style={{ flex: 1, textAlign: "center", background: "#f9fafb", borderRadius: 10, padding: "8px 4px" }}>
                      <div style={{ fontWeight: 800, color: "#4f46e5", fontSize: 16 }}>{item[1] ?? 0}</div>
                      <div style={{ fontSize: 10, color: "#9ca3af" }}>{item[0]}</div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("dashboard");
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("lms_token");
    if (token) {
      api.get("/auth/me").then(setUser).catch(() => localStorage.removeItem("lms_token"));
    }
  }, []);

  const showToast = (msg, type = "success") => setToast({ msg, type });
  const logout = () => { localStorage.removeItem("lms_token"); setUser(null); };

  if (!user) return <AuthScreen onAuth={setUser} />;

  const navItems = [
    { id: "dashboard", icon: "🏠", label: "Dashboard" },
    ...(user.role === "employee" ? [{ id: "apply", icon: "📝", label: "Apply Leave" }] : []),
    { id: "leaves", icon: "📋", label: user.role === "employee" ? "My Leaves" : "All Requests" },
    ...(user.role !== "employee" ? [{ id: "employees", icon: "👥", label: "Employees" }] : []),
  ];

  const renderPage = () => {
    switch (page) {
      case "dashboard":  return <Dashboard user={user} />;
      case "apply":      return <ApplyLeave onToast={showToast} />;
      case "leaves":     return <LeaveList user={user} onToast={showToast} />;
      case "employees":  return <Employees />;
      default:           return <Dashboard user={user} />;
    }
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "'Segoe UI', sans-serif", background: "#f8fafc" }}>
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* Sidebar */}
      <div style={{
        width: 260,
        background: "linear-gradient(180deg, #1e1b4b 0%, #312e81 100%)",
        display: "flex", flexDirection: "column",
        position: "fixed", top: 0, left: 0, height: "100vh", zIndex: 100,
      }}>
        <div style={{ padding: "28px 24px 20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
            <div style={{ fontSize: 32 }}>🏢</div>
            <div>
              <div style={{ color: "#fff", fontWeight: 800, fontSize: 18 }}>LeaveFlow</div>
              <div style={{ color: "rgba(255,255,255,.5)", fontSize: 11 }}>Leave Management</div>
            </div>
          </div>

          <div style={{
            display: "flex", alignItems: "center", gap: 10,
            background: "rgba(255,255,255,.1)", borderRadius: 12,
            padding: "12px 14px", marginBottom: 28,
          }}>
            <div style={{
              width: 36, height: 36, borderRadius: "50%",
              background: "linear-gradient(135deg,#a78bfa,#60a5fa)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 800, color: "#fff", fontSize: 16,
            }}>
              {user.name.charAt(0)}
            </div>
            <div>
              <div style={{ color: "#fff", fontWeight: 600, fontSize: 13 }}>{user.name}</div>
              <div style={{ color: "rgba(255,255,255,.5)", fontSize: 11 }}>
                {user.role} - {user.department}
              </div>
            </div>
          </div>

          <nav>
            {navItems.map(item => (
              <button key={item.id} onClick={() => setPage(item.id)} style={{
                display: "flex", alignItems: "center", gap: 12, width: "100%",
                padding: "12px 16px", border: "none", borderRadius: 10,
                cursor: "pointer", marginBottom: 4, textAlign: "left",
                background: page === item.id ? "rgba(255,255,255,.15)" : "transparent",
                color: page === item.id ? "#fff" : "rgba(255,255,255,.6)",
                fontWeight: page === item.id ? 700 : 500, fontSize: 14,
              }}>
                <span style={{ fontSize: 18 }}>{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div style={{ marginTop: "auto", padding: "20px 24px" }}>
          <button onClick={logout} style={{
            display: "flex", alignItems: "center", gap: 10, width: "100%",
            padding: "12px 16px", border: "none", borderRadius: 10, cursor: "pointer",
            background: "rgba(239,68,68,.15)", color: "#fca5a5", fontWeight: 600, fontSize: 14,
          }}>
            🚪 Sign Out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ marginLeft: 260, flex: 1 }}>
        <div style={{
          background: "#fff", borderBottom: "1px solid #f3f4f6",
          padding: "16px 32px", position: "sticky", top: 0, zIndex: 50,
        }}>
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#111" }}>
            {(navItems.find(n => n.id === page) || {}).label || "Dashboard"}
          </h1>
          <div style={{ fontSize: 12, color: "#9ca3af" }}>
            {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </div>
        </div>
        <div style={{ padding: 32 }}>
          {renderPage()}
        </div>
      </div>
    </div>
  );
}
