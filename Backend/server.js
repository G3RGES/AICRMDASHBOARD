import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";

import { connectDB } from "./config/db.js";
import { notFound, errorHandler } from "./middleware/error_middleware.js";
import { apiLimiter, authLimiter, aiLimiter } from "./middleware/rateLimit.js";

import authRoutes from "./routes/auth.route.js";
import leadRoutes from "./routes/lead.routes.js";
import contactRoutes from "./routes/contact.route.js";
import noteRoutes from "./routes/note.routes.js";
import taskRoutes from "./routes/task.routes.js";
import aiRoutes from "./routes/ai.route.js";
import analyticsRoutes from "./routes/analytics.route.js";

const app = express();

// Behind a hosting proxy in production so rate limiting sees real client IPs.
app.set("trust proxy", process.env.NODE_ENV === "production" ? 1 : false);

//* Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));
// extended:false — no nested-object parsing of form bodies (query injection).
app.use(express.urlencoded({ extended: false }));

if (process.env.NODE_ENV !== "production") {
  app.use(morgan("dev"));
}

//* Rate limiting (all API routes; stricter for auth + AI below)
app.use("/api", apiLimiter);

//* Routes
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "ok",
    message: "Server is running | TTP CRM API",
  });
});
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/notes", noteRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/ai", aiLimiter, aiRoutes);
app.use("/api/analytics", analyticsRoutes);

//* Error handlers
app.use(notFound);
app.use(errorHandler);

//* Connect to DB & start server
const PORT = process.env.PORT || 8000;

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => console.log(`🚀 Server is running on port ${PORT}`));
  } catch (err) {
    console.error("💥", "Failed to start server: ", err);
    process.exit(1);
  }
};

startServer();
export default app;
