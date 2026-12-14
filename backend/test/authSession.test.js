const assert = require("node:assert/strict");
const { once } = require("node:events");
const { test } = require("node:test");
const bcrypt = require("bcrypt");
const express = require("express");
const session = require("express-session");

const pool = require("../database/db");
const authRoutes = require("../routes/authRoutes");
const availabilityRoutes = require("../routes/availabilityRoutes");

test("a delayed account check leaves the new doctor login active", async (t) => {
  const password = "Fixture-password-1";
  const passwordHash = await bcrypt.hash(password, 4);
  const users = ["patient", "doctor"].map((role) => ({
    id: `test-${role}`,
    email: `${role}@example.invalid`,
    role,
    password: passwordHash,
    first_name: "Test",
    last_name: "Account",
    phone: null,
    avatar: null,
  }));
  const accountCheckStarted = Promise.withResolvers();
  const finishAccountCheck = Promise.withResolvers();

  t.mock.method(pool, "query", async (sql, [value]) => {
    if (sql.includes("WHERE email = ?")) {
      return [users.filter((user) => user.email === value)];
    }
    if (sql.includes("WHERE id = ?")) {
      const user = users.find(({ id }) => id === value);
      if (user.role === "patient") {
        accountCheckStarted.resolve();
        await finishAccountCheck.promise;
        return [[{ ...user, first_name: "Updated" }]];
      }
      return [[user]];
    }
    assert.match(sql, /FROM doctor_availability/);
    return [[{ day_name: "Monday" }]];
  });

  const app = express();
  app.use(express.json());
  app.use(
    session({
      name: "clinic_session",
      secret: "test-secret",
      resave: false,
      saveUninitialized: false,
      cookie: { maxAge: 60_000 },
    }),
  );
  app.use("/api/auth", authRoutes);
  app.use("/api/availability", availabilityRoutes);

  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  t.after(() => finishAccountCheck.resolve());
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  function browser() {
    let cookie;

    return async (path, login) => {
      const headers = new Headers();
      if (cookie) headers.set("Cookie", cookie);
      if (login) headers.set("Content-Type", "application/json");

      const response = await fetch(baseUrl + path, {
        headers,
        method: login ? "POST" : "GET",
        body: login ? JSON.stringify(login) : undefined,
        signal: AbortSignal.timeout(3000),
      });
      const setCookie = response.headers.get("set-cookie");
      if (setCookie) cookie = setCookie.split(";")[0];

      return { status: response.status, body: await response.json() };
    };
  }

  const doctorBrowser = browser();
  const patientBrowser = browser();
  const patientCredentials = { email: users[0].email, password };
  const doctorCredentials = { email: users[1].email, password };

  await doctorBrowser("/api/auth/login", patientCredentials);
  await patientBrowser("/api/auth/login", patientCredentials);
  const delayedAccountCheck = doctorBrowser("/api/auth/me");
  await Promise.race([accountCheckStarted.promise, delayedAccountCheck]);

  const login = await doctorBrowser("/api/auth/login", doctorCredentials);
  assert.equal(login.status, 200);
  assert.equal(login.body.user.role, "doctor");
  finishAccountCheck.resolve();
  await delayedAccountCheck;

  const availability = await doctorBrowser("/api/availability/me");
  assert.equal(availability.status, 200);
  const denied = await patientBrowser("/api/availability/me");
  assert.equal(denied.status, 403);

  users[1].role = "manager";
  const changedRole = await doctorBrowser("/api/auth/me");
  assert.equal(changedRole.status, 401);
  const signedOut = await doctorBrowser("/api/availability/me");
  assert.equal(signedOut.status, 401);
});
