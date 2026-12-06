
const express = require("express");
const os = require("os");
const { Pool } = require("pg");
const client = require("@prometheus-io/client");


//for the prometheus client metrics
const register = new client.Registry();

client.collectDefaultMetrics({
  register,
  prefix: "monitoring_api_"
});

// HTTP request metrics
const httpRequestsTotal = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
  registers: [register]
});

const httpRequestDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.005, 0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
  registers: [register]
});

const app = express();
const PORT = process.env.PORT || 3000;

// Record every request once the response is sent
app.use((req, res, next) => {
  const endTimer = httpRequestDuration.startTimer();
  res.on("finish", () => {
    // Use the route pattern (e.g. /api/info), not the raw URL, to keep label cardinality low
    const route = req.route ? req.baseUrl + req.route.path : "unmatched";
    const labels = { method: req.method, route, status_code: res.statusCode };
    httpRequestsTotal.inc(labels);
    endTimer(labels);
  });
  next();
});

//  PostgreSQL connection pool
const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  max: 5
});

app.use(express.json());

app.get("/", (req, res) => {
  res.send("Kubernetes Monitoring API");
});

// Prometheus metrics endpoint
app.get("/metrics", async (req, res) => {
  try {
    res.set("Content-Type", register.contentType);
    res.end(await register.metrics());
  } catch (err) {
    console.error(err);
    res.status(500).send("Metrics error");
  }
});

// Liveness: Is Node.js responsive?
app.get("/health/live", (req, res) => {
  res.status(200).json({
    status: "alive",
    hostname: os.hostname(),
  });
});

// Readiness: Is PostgreSQL reachable?
app.get("/health/ready", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "ready",
      database: "connected",
    });
  } catch (err) {
    console.error("Readiness failed:", err.message);

    res.status(503).json({
      status: "not ready",
      database: "unavailable",
    });
  }
});

// Basic application health
app.get("/health", (req, res) => {
  res.json({ status: "healthy" });
});

// Inspect the responding Pod
app.get("/api/info", (req, res) => {
  res.json({
    message: "Monitoring API is running...yeah...",
    hostname: os.hostname(),
    timestamp: new Date().toISOString()
  });
});

// Verify the database connection
app.get("/api/db-check", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS time");

    res.json({
      status: "connected",
      database_time: result.rows[0].time
    });
  } catch (err) {
    console.error("Database connection failed:", err.message);
    res.status(503).json({
      status: "database unavailable"
    });
  }
});

// Retrieve sensor readings
app.get("/api/readings", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM sensor_readings ORDER BY id"
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Query failed:", err.message);
    res.status(503).json({
      error: "Unable to retrieve sensor readings"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
