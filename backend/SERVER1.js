const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

mongoose
  .connect(process.env.MONGO_URI || "mongodb://localhost:27017/leavedb")
  .then(() => console.log("MongoDB connected"))
  .catch((e) => console.error("DB error:", e.message));

const JWT_SECRET = process.env.JWT_SECRET || "leave_secret_key_2024";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["employee", "manager", "admin"], default: "employee" },
    department: { type: String, default: "General" },
    leaveBalance: {
      annual: { type: Number, default: 15 },
      sick:   { type: Number, default: 10 },
      casual: { type: Number, default: 7 },
    },
  },
  { timestamps: true }
);

const leaveSchema = new mongoose.Schema(
  {
    employee:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    leaveType:  { type: String, enum: ["annual", "sick", "casual"], required: true },
    startDate:  { type: Date, required: true },
    endDate:    { type: Date, required: true },
    days:       { type: Number, required: true },
    reason:     { type: String, required: true },
    status:     { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewNote: { type: String },
  },
  { timestamps: true }
);

const User  = mongoose.model("User", userSchema);
const Leave = mongoose.model("Leave", leaveSchema);

const auth = (roles = []) => async (req, res, next) => {
  try {
    const token = req.headers.authorization && req.headers.authorization.split(" ")[1];
    if (!token) return res.status(401).json({ message: "No token" });
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");
    if (!user) return res.status(401).json({ message: "User not found" });
    if (roles.length && !roles.includes(user.role))
      return res.status(403).json({ message: "Access denied" });
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ message: "Invalid token" });
  }
};

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password, role, department } = req.body;
    const exists = await User.findOne({ email: email });
    if (exists) return res.status(400).json({ message: "Email already registered" });
    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hash, role, department });
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" });
    const userObj = user.toObject();
    delete userObj.password;
    res.status(201).json({ token, user: userObj });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ message: "Invalid credentials" });
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" });
    const userObj = user.toObject();
    delete userObj.password;
    res.json({ token, user: userObj });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

app.get("/api/auth/me", auth(), (req, res) => res.json(req.user));

app.post("/api/leaves", auth(), async (req, res) => {
  try {
    const { leaveType, startDate, endDate, reason } = req.body;
    const start = new Date(startDate);
    const end   = new Date(endDate);
    const days  = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

    if (days <= 0) return res.status(400).json({ message: "Invalid date range" });

    const balance = req.user.leaveBalance[leaveType];
    if (balance < days) {
      return res.status(400).json({ message: "Insufficient " + leaveType + " leave balance" });
    }

    const leave = await Leave.create({
      employee: req.user._id, leaveType, startDate: start, endDate: end, days, reason,
    });
    await leave.populate("employee", "name email department");
    res.status(201).json(leave);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

app.get("/api/leaves", auth(), async (req, res) => {
  try {
    const query = req.user.role === "employee" ? { employee: req.user._id } : {};
    const leaves = await Leave.find(query)
      .populate("employee", "name email department")
      .populate("reviewedBy", "name")
      .sort({ createdAt: -1 });
    res.json(leaves);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

app.get("/api/leaves/:id", auth(), async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id)
      .populate("employee", "name email department")
      .populate("reviewedBy", "name");
    if (!leave) return res.status(404).json({ message: "Leave not found" });
    res.json(leave);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

app.patch("/api/leaves/:id/review", auth(["manager", "admin"]), async (req, res) => {
  try {
    const { status, reviewNote } = req.body;
    const leave = await Leave.findById(req.params.id).populate("employee");
    if (!leave) return res.status(404).json({ message: "Leave not found" });
    if (leave.status !== "pending") return res.status(400).json({ message: "Already reviewed" });
    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewNote = reviewNote;
    await leave.save();
    if (status === "approved") {
      const inc = {};
      inc["leaveBalance." + leave.leaveType] = -leave.days;
      await User.findByIdAndUpdate(leave.employee._id, { $inc: inc });
    }
    res.json(leave);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

app.delete("/api/leaves/:id", auth(), async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id);
    if (!leave) return res.status(404).json({ message: "Not found" });
    if (leave.employee.toString() !== req.user._id.toString())
      return res.status(403).json({ message: "Not your leave" });
    if (leave.status !== "pending")
      return res.status(400).json({ message: "Only pending leaves can be cancelled" });
    await leave.deleteOne();
    res.json({ message: "Leave cancelled" });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

app.get("/api/users", auth(["admin", "manager"]), async (req, res) => {
  const users = await User.find().select("-password").sort({ createdAt: -1 });
  res.json(users);
});

app.patch("/api/users/:id/balance", auth(["admin"]), async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.params.id, { leaveBalance: req.body }, { new: true }
  ).select("-password");
  res.json(user);
});

app.get("/api/stats", auth(), async (req, res) => {
  try {
    const query = req.user.role === "employee" ? { employee: req.user._id } : {};
    const total    = await Leave.countDocuments(query);
    const pending  = await Leave.countDocuments(Object.assign({}, query, { status: "pending" }));
    const approved = await Leave.countDocuments(Object.assign({}, query, { status: "approved" }));
    const rejected = await Leave.countDocuments(Object.assign({}, query, { status: "rejected" }));
    const totalEmployees = req.user.role !== "employee"
      ? await User.countDocuments({ role: "employee" }) : null;
    res.json({ total, pending, approved, rejected, totalEmployees });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, function() {
  console.log("Server running on http://localhost:" + PORT);
});