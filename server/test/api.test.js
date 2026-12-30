const assert = require("node:assert/strict");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const testUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "docguard-api-test-"));
process.env.JWT_SECRET = "docguard-automated-test-secret-only-0123456789";
process.env.UPLOAD_DIR = testUploadDir;
process.env.NODE_ENV = "test";
process.env.SUPABASE_URL = "https://supabase.example.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only-service-role-placeholder";
process.env.SUPABASE_BUCKET = "docguard-files";

const User = require("../models/User");
const Document = require("../models/Document");
const Activity = require("../models/Activity");
const { createApp } = require("../app");
const { validateEnvironment } = require("../config/env");
const storage = require("../services/storageService");

const secret = process.env.JWT_SECRET;
const app = createApp({ NODE_ENV: "test", CLIENT_URL: "http://localhost:5173" });
const server = http.createServer(app);
const state = { users: new Map(), documents: [], activities: [] };
const owner = { _id: new mongoose.Types.ObjectId(), name: "Owner User", email: "owner@example.test", role: "user" };
const recipient = { _id: new mongoose.Types.ObjectId(), name: "Recipient User", email: "recipient@example.test", role: "user" };
const otherRecipient = { _id: new mongoose.Types.ObjectId(), name: "Other User", email: "other@example.test", role: "user" };
let ownerToken;
let recipientToken;
let loginAttemptCount = 0;
let registerAttemptCount = 0;
let documentCreateFailure = null;
let storageUploadFailure = false;
const storedObjects = new Map();
const networkFetch = global.fetch;

global.fetch = async (input, options = {}) => {
  const url = new URL(input);
  if (url.origin !== process.env.SUPABASE_URL) {
    return networkFetch(input, options);
  }

  if (url.pathname === "/storage/v1/bucket/docguard-files" && options.method !== "DELETE") {
    return new Response(JSON.stringify({
      id: "docguard-files",
      public: false,
      file_size_limit: 25 * 1024 * 1024,
      allowed_mime_types: [
        "application/pdf",
        "image/jpeg",
        "image/png",
        "text/plain",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ]
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }

  const objectPrefix = "/storage/v1/object/docguard-files/";
  if (options.method === "POST" && url.pathname.startsWith(objectPrefix)) {
    if (storageUploadFailure) {
      return new Response("storage unavailable", { status: 503 });
    }
    const chunks = [];
    for await (const chunk of options.body) chunks.push(Buffer.from(chunk));
    storedObjects.set(decodeURIComponent(url.pathname.slice(objectPrefix.length)), Buffer.concat(chunks));
    return new Response(JSON.stringify({ Key: url.pathname.slice(objectPrefix.length) }), { status: 200 });
  }

  if (options.method === "GET" && url.pathname.startsWith(objectPrefix)) {
    const key = decodeURIComponent(url.pathname.slice(objectPrefix.length));
    const content = storedObjects.get(key);
    return content
      ? new Response(content, { status: 200, headers: { "Content-Length": String(content.length) } })
      : new Response("not found", { status: 404 });
  }

  if (options.method === "DELETE" && url.pathname === "/storage/v1/object/docguard-files") {
    const { prefixes } = JSON.parse(options.body);
    for (const key of prefixes) storedObjects.delete(decodeURIComponent(key));
    return new Response("{}", { status: 200 });
  }

  return new Response("unexpected test storage request", { status: 500 });
};

const objectIdMatches = (left, right) =>
  String(left?._id || left) === String(right?._id || right);

const makeQuery = (resolveValue) => ({
  select() { return this; },
  populate() { return this; },
  sort() { return this; },
  limit() { return this; },
  then(resolve, reject) {
    return Promise.resolve().then(resolveValue).then(resolve, reject);
  }
});

const matchesShare = (share, filter) => {
  if (filter.user && !objectIdMatches(share.user, filter.user)) return false;
  if (filter.permission === "download" && share.permission !== "download") return false;
  if (filter.permission?.$in && !filter.permission.$in.includes(share.permission)) return false;
  if (filter.$or && !filter.$or.some((clause) => {
    if (clause.expiresAt === null) return share.expiresAt == null;
    if (clause.expiresAt?.$gt) return !share.expiresAt || share.expiresAt > clause.expiresAt.$gt;
    return false;
  })) return false;
  return true;
};

const matchesDocument = (document, filter) => {
  if (filter._id && !objectIdMatches(document._id, filter._id)) return false;
  if (filter.owner && !objectIdMatches(document.owner, filter.owner)) return false;
  if (filter.sharedWith?.$elemMatch && !document.sharedWith.some((share) => matchesShare(share, filter.sharedWith.$elemMatch))) return false;
  if (filter["sharedWith.0"]?.$exists && !document.sharedWith.length) return false;
  if (filter.$or && !filter.$or.some((clause) => matchesDocument(document, clause))) return false;
  return true;
};

const makeDocument = (values) => ({
  _id: new mongoose.Types.ObjectId(),
  sharedWith: [],
  createdAt: new Date(),
  updatedAt: new Date(),
  ...values,
  async save() { this.updatedAt = new Date(); return this; },
  async deleteOne() {
    state.documents = state.documents.filter((item) => !objectIdMatches(item._id, this._id));
  },
  toObject() {
    const { filePath, storagePath, ...safe } = this;
    return { ...safe };
  }
});

const testFile = path.join(testUploadDir, "sample.pdf");
const protectedDocument = makeDocument({
  owner: owner._id,
  originalName: "sample.pdf",
  fileName: "stored-sample.pdf",
  filePath: testFile,
  mimeType: "application/pdf",
  fileSize: 12,
  sharedWith: [
    { user: recipient._id, permission: "view", sharedAt: new Date(), expiresAt: null },
    { user: otherRecipient._id, permission: "download", sharedAt: new Date(), expiresAt: null }
  ]
});
state.documents.push(protectedDocument);
state.users.set(String(owner._id), owner);
state.users.set(String(recipient._id), recipient);
state.users.set(String(otherRecipient._id), otherRecipient);

User.findById = (id) => makeQuery(() => state.users.get(String(id)) || null);
User.findOne = async ({ email }) => [...state.users.values()].find((user) => user.email === email) || null;
User.create = async (values) => {
  const user = { _id: new mongoose.Types.ObjectId(), role: "user", ...values };
  state.users.set(String(user._id), user);
  return user;
};
Document.find = (filter) => makeQuery(() => state.documents.filter((item) => matchesDocument(item, filter)));
Document.findOne = (filter) => makeQuery(() => state.documents.find((item) => matchesDocument(item, filter)) || null);
Document.create = async (values) => {
  if (documentCreateFailure) throw documentCreateFailure;
  const document = makeDocument(values);
  state.documents.push(document);
  return document;
};
Activity.create = async (values) => {
  const activity = { _id: new mongoose.Types.ObjectId(), createdAt: new Date(), ...values };
  state.activities.push(activity);
  return activity;
};
Activity.find = (filter) => makeQuery(() => state.activities.filter((item) => filter.$or.some((clause) => {
  if (clause.actor) return objectIdMatches(item.actor, clause.actor);
  if (clause.targetUser) return objectIdMatches(item.targetUser, clause.targetUser);
  if (clause.document?.$in) return clause.document.$in.some((id) => objectIdMatches(item.document, id));
  return false;
})));

const tokenFor = (user) => jwt.sign({ id: user._id }, secret, { expiresIn: "1h", algorithm: "HS256" });

const crc32 = (buffer) => {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const makeZip = (entries) => {
  const localRecords = [];
  const centralRecords = [];
  let localOffset = 0;

  for (const [name, rawData] of entries) {
    const nameBytes = Buffer.from(name);
    const data = Buffer.from(rawData);
    const crc = crc32(data);
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localRecords.push(localHeader, nameBytes, data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt32LE(localOffset, 42);
    centralRecords.push(centralHeader, nameBytes);
    localOffset += localHeader.length + nameBytes.length + data.length;
  }

  const centralDirectory = Buffer.concat(centralRecords);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDirectory.length, 12);
  endRecord.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localRecords, centralDirectory, endRecord]);
};

const request = async (route, { method = "GET", token, body, headers = {} } = {}) => {
  const requestHeaders = { ...headers };
  if (token) requestHeaders.Authorization = `Bearer ${token}`;
  const response = await fetch(`http://127.0.0.1:${server.address().port}${route}`, {
    method,
    headers: requestHeaders,
    body
  });
  return response;
};

const upload = async (name, type, bytes, token = ownerToken) => {
  const body = new FormData();
  body.append("document", new Blob([bytes], { type }), name);
  return request("/api/documents", { method: "POST", token, body });
};

before(async () => {
  owner.password = await bcrypt.hash("owner-test-password", 4);
  await fsp.writeFile(testFile, "%PDF-1.7\n%%EOF");
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  ownerToken = tokenFor(owner);
  recipientToken = tokenFor(recipient);
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await fsp.rm(testUploadDir, { recursive: true, force: true });
});

test("environment validation requires MongoDB and JWT configuration and a production HTTPS origin", () => {
  assert.throws(() => validateEnvironment({}), /MONGO_URI, JWT_SECRET/);
  assert.throws(() => validateEnvironment({
    NODE_ENV: "production",
    MONGO_URI: "mongodb+srv://placeholder",
    JWT_SECRET: "short",
    SUPABASE_URL: "https://supabase.example.test",
    SUPABASE_SERVICE_ROLE_KEY: "test-only-placeholder",
    SUPABASE_BUCKET: "docguard-files",
    UPLOAD_DIR: "/tmp/docguard-tests",
    CLIENT_URL: "http://docguard.example"
  }), /32 bytes/);
  assert.throws(() => validateEnvironment({
    NODE_ENV: "production",
    MONGO_URI: "mongodb+srv://placeholder",
    JWT_SECRET: "a-production-test-secret-longer-than-32-bytes",
    SUPABASE_URL: "https://supabase.example.test",
    SUPABASE_SERVICE_ROLE_KEY: "test-only-placeholder",
    SUPABASE_BUCKET: "docguard-files",
    UPLOAD_DIR: "/tmp/docguard-tests",
    CLIENT_URL: "http://docguard.example"
  }), /HTTPS/);
  assert.equal(validateEnvironment({
    MONGO_URI: "mongodb+srv://placeholder",
    JWT_SECRET: "development-test-secret",
    SUPABASE_URL: "https://supabase.example.test",
    SUPABASE_SERVICE_ROLE_KEY: "test-only-placeholder",
    SUPABASE_BUCKET: "docguard-files",
    PORT: "5100"
  }).port, 5100);
  assert.throws(() => validateEnvironment({
    MONGO_URI: "mongodb+srv://placeholder",
    JWT_SECRET: "development-test-secret",
    SUPABASE_URL: "http://supabase.example.test",
    SUPABASE_SERVICE_ROLE_KEY: "test-only-placeholder",
    SUPABASE_BUCKET: "docguard-files"
  }), /HTTPS origin/);
  assert.throws(() => createApp({ NODE_ENV: "production" }), /CLIENT_URL/);
  assert.throws(() => createApp({ NODE_ENV: "production", CLIENT_URL: "http://docguard.example" }), /HTTPS/);
});

test("CORS rejects other browser origins and unknown routes use JSON responses", async () => {
  const response = await request("/", { headers: { Origin: "https://untrusted.example" } });
  assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:5173");
  const missingRoute = await request("/not-a-route");
  assert.equal(missingRoute.status, 404);
  assert.equal((await missingRoute.json()).message, "Resource not found");
});

test("storage startup check requires a private Supabase bucket", async () => {
  await assert.doesNotReject(storage.assertPrivateBucket());
  const previousFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({ public: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });
  try {
    await assert.rejects(storage.assertPrivateBucket(), /must be private/);
  } finally {
    global.fetch = previousFetch;
  }
});

test("registration validates input, hashes passwords, and login returns a JWT", async () => {
  const invalid = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "  ", email: "bad", password: "short" })
  });
  assert.equal(invalid.status, 400);

  const registration = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "  New User  ", email: "new-user@example.test", password: "correct-horse-123", role: "admin" })
  });
  assert.equal(registration.status, 201);
  registerAttemptCount += 2;
  const registrationBody = await registration.json();
  assert.equal(registrationBody.user.name, "New User");
  assert.equal(registrationBody.user.role, "user");
  const storedUser = await User.findOne({ email: "new-user@example.test" });
  assert.notEqual(storedUser.password, "correct-horse-123");
  assert.equal(await bcrypt.compare("correct-horse-123", storedUser.password), true);

  const login = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "new-user@example.test", password: "correct-horse-123" })
  });
  assert.equal(login.status, 200);
  loginAttemptCount += 1;
  const loginBody = await login.json();
  assert.equal(jwt.verify(loginBody.token, secret, { algorithms: ["HS256"] }).id, String(storedUser._id));
  const claims = jwt.decode(loginBody.token);
  assert.equal(claims.exp - claims.iat, 24 * 60 * 60);
});

test("JWT protected routes reject missing and tampered tokens", async () => {
  assert.equal((await request("/api/documents")).status, 401);
  assert.equal((await request("/api/documents", { token: `${ownerToken}tampered` })).status, 401);
  const expired = jwt.sign({ id: owner._id }, secret, { expiresIn: -1, algorithm: "HS256" });
  assert.equal((await request("/api/documents", { token: expired })).status, 401);
});

test("upload accepts all supported formats and enforces the 25 MiB limit", async () => {
  const docx = makeZip([
    ["[Content_Types].xml", "<Types></Types>"],
    ["word/document.xml", "<document></document>"]
  ]);
  const samples = [
    ["sample.pdf", "application/pdf", Buffer.from("%PDF-1.7\n%%EOF")],
    ["sample.jpg", "image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xd9])],
    ["sample.jpeg", "image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xd9])],
    ["sample.png", "image/png", Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])],
    ["sample.txt", "text/plain", Buffer.from("Plain text document")],
    ["sample.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", docx]
  ];

  for (const [name, type, bytes] of samples) {
    const response = await upload(name, type, bytes);
    assert.equal(response.status, 201, `${name} should be accepted`);
  }

  const storedSample = [...state.documents].find((document) =>
    document.storagePath && document.originalName === "sample.pdf"
  );
  assert.ok(storedSample);
  assert.equal(storedObjects.has(storedSample.storagePath), true);
  const downloaded = await request(`/api/documents/${storedSample._id}/download`, { token: ownerToken });
  assert.equal(downloaded.status, 200);
  assert.equal(await downloaded.text(), "%PDF-1.7\n%%EOF");
  assert.equal((await request(`/api/documents/${storedSample._id}/preview`, { token: ownerToken })).status, 200);

  const atLimit = Buffer.alloc(25 * 1024 * 1024, 0x20);
  Buffer.from("%PDF-1.7").copy(atLimit, 0);
  assert.equal((await upload("limit.pdf", "application/pdf", atLimit)).status, 201);

  const overLimit = Buffer.alloc(25 * 1024 * 1024 + 1, 0x20);
  Buffer.from("%PDF-1.7").copy(overLimit, 0);
  const tooLarge = await upload("large.pdf", "application/pdf", overLimit);
  assert.equal(tooLarge.status, 413);
  assert.match((await tooLarge.json()).message, /25 MB/);
});

test("upload rejects unsupported, mismatched, malformed, missing, and excessive multipart data", async () => {
  assert.equal((await upload("bad.exe", "application/pdf", Buffer.from("%PDF-1.7"))).status, 400);
  assert.equal((await upload("spoof.png", "image/png", Buffer.from("not an image"))).status, 400);
  assert.equal((await upload("spoof.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", Buffer.from("PK\x03\x04word/document.xml"))).status, 400);

  const missing = await request("/api/documents", { method: "POST", token: ownerToken });
  assert.equal(missing.status, 400);

  const extraField = new FormData();
  extraField.append("extra", "not accepted");
  const multipartLimit = await request("/api/documents", {
    method: "POST",
    token: ownerToken,
    body: extraField
  });
  assert.equal(multipartLimit.status, 400);
});

test("unexpected document persistence errors do not expose internal error details", async () => {
  documentCreateFailure = new Error("EACCES /private/production/path/secret.pdf");
  const objectCountBefore = storedObjects.size;
  try {
    const response = await upload("failure.pdf", "application/pdf", Buffer.from("%PDF-1.7"));
    assert.equal(response.status, 500);
    const body = await response.json();
    assert.equal(body.message, "Document upload failed");
    assert.doesNotMatch(JSON.stringify(body), /production\/path|secret\.pdf/);
    assert.equal(storedObjects.size, objectCountBefore);
  } finally {
    documentCreateFailure = null;
  }
});

test("storage upload failures return a safe error and do not create MongoDB metadata", async () => {
  const documentCountBefore = state.documents.length;
  storageUploadFailure = true;
  try {
    const response = await upload("storage-failure.pdf", "application/pdf", Buffer.from("%PDF-1.7"));
    assert.equal(response.status, 500);
    assert.equal((await response.json()).message, "Document upload failed");
    assert.equal(state.documents.length, documentCountBefore);
  } finally {
    storageUploadFailure = false;
  }
});

test("owner/share authorization covers listing, preview, download, revoke, expiry, and deletion", async () => {
  const ownList = await request("/api/documents", { token: ownerToken });
  assert.equal(ownList.status, 200);
  const foreignDelete = await request(`/api/documents/${protectedDocument._id}`, {
    method: "DELETE",
    token: recipientToken
  });
  assert.equal(foreignDelete.status, 404);

  const invalidExpiry = await request(`/api/documents/${protectedDocument._id}/share`, {
    method: "POST",
    token: ownerToken,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipientEmail: recipient.email, permission: "view", expiresAt: "2000-01-01T00:00:00.000Z" })
  });
  assert.equal(invalidExpiry.status, 400);

  const sharedList = await request("/api/documents/shared-with-me", { token: recipientToken });
  assert.equal(sharedList.status, 200);
  const sharedBody = await sharedList.json();
  const protectedFromOtherRecipients = sharedBody.documents.find((item) => String(item._id) === String(protectedDocument._id));
  assert.equal(protectedFromOtherRecipients.sharedWith.length, 1);
  assert.equal(String(protectedFromOtherRecipients.sharedWith[0].user), String(recipient._id));

  assert.equal((await request(`/api/documents/${protectedDocument._id}/preview`, { token: ownerToken })).status, 200);

  const viewPreview = await request(`/api/documents/${protectedDocument._id}/preview`, { token: recipientToken });
  assert.equal(viewPreview.status, 200);
  const viewDownload = await request(`/api/documents/${protectedDocument._id}/download`, { token: recipientToken });
  assert.equal(viewDownload.status, 404);

  const expiredDoc = makeDocument({
    owner: owner._id,
    originalName: "expired.pdf",
    filePath: testFile,
    mimeType: "application/pdf",
    fileSize: 12,
    sharedWith: [{ user: recipient._id, permission: "download", expiresAt: new Date(Date.now() - 1000) }]
  });
  state.documents.push(expiredDoc);
  assert.equal((await request(`/api/documents/${expiredDoc._id}/download`, { token: recipientToken })).status, 404);

  const revoke = await request(`/api/documents/${protectedDocument._id}/share/${recipient._id}`, {
    method: "DELETE",
    token: ownerToken
  });
  assert.equal(revoke.status, 200);
  assert.equal((await request(`/api/documents/${protectedDocument._id}/preview`, { token: recipientToken })).status, 404);

  const downloadShare = await request(`/api/documents/${protectedDocument._id}/share`, {
    method: "POST",
    token: ownerToken,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipientEmail: recipient.email, permission: "download" })
  });
  assert.equal(downloadShare.status, 200);
  assert.equal((await request(`/api/documents/${protectedDocument._id}/download`, { token: recipientToken })).status, 200);

  const deleteOwned = await request(`/api/documents/${protectedDocument._id}`, {
    method: "DELETE",
    token: ownerToken
  });
  assert.equal(deleteOwned.status, 200);

  const storedDoc = state.documents.find((document) => document.storagePath);
  assert.ok(storedDoc);
  const storedKey = storedDoc.storagePath;
  const deleteStored = await request(`/api/documents/${storedDoc._id}`, {
    method: "DELETE",
    token: ownerToken
  });
  assert.equal(deleteStored.status, 200);
  assert.equal(storedObjects.has(storedKey), false);
});

test("activity API requires authentication and returns activity for the authenticated user", async () => {
  assert.equal((await request("/api/activities")).status, 401);
  state.activities.push({
    _id: new mongoose.Types.ObjectId(),
    actor: owner._id,
    targetUser: recipient._id,
    document: null,
    action: "share",
    details: "test activity",
    createdAt: new Date()
  });
  const activities = await request("/api/activities", { token: recipientToken });
  assert.equal(activities.status, 200);
  assert.ok((await activities.json()).count >= 1);
});

test("login and registration endpoints apply request limits", async () => {
  while (loginAttemptCount < 10) {
    const response = await request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: owner.email, password: "wrong-password" })
    });
    assert.equal(response.status, 401);
    loginAttemptCount += 1;
  }
  assert.equal((await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: owner.email, password: "wrong-password" })
  })).status, 429);

  while (registerAttemptCount < 5) {
    const response = await request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Rate Test", email: `rate-${registerAttemptCount}@example.test`, password: "strong-pass-123" })
    });
    assert.equal(response.status, 201);
    registerAttemptCount += 1;
  }
  assert.equal((await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Rate Test", email: "rate-limit@example.test", password: "strong-pass-123" })
  })).status, 429);
});
