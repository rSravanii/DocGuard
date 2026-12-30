const fs = require("node:fs");
const { Readable } = require("node:stream");

const getConfig = () => {
  const projectUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_BUCKET;

  if (!projectUrl || !serviceRoleKey || !bucket) {
    throw new Error("Private document storage is not configured.");
  }

  return { projectUrl, serviceRoleKey, bucket };
};

const assertPrivateBucket = async () => {
  const { projectUrl, serviceRoleKey, bucket } = getConfig();
  let response;
  try {
    response = await fetch(
      `${projectUrl.replace(/\/$/, "")}/storage/v1/bucket/${encodeURIComponent(bucket)}`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`
        }
      }
    );
  } catch {
    throw new Error("Unable to verify the private document storage bucket.");
  }

  if (!response.ok) {
  const details = await response.text();
  console.error("Supabase bucket verification:", response.status, details);
  throw new Error("Unable to verify the private document storage bucket.");
}

  let bucketDetails;
  try {
    bucketDetails = await response.json();
  } catch {
    throw new Error("Unable to verify the private document storage bucket.");
  }

  if (bucketDetails.public !== false) {
    throw new Error("The configured document storage bucket must be private.");
  }

  const maximumSize = 25 * 1024 * 1024;
  const fileSizeLimit = bucketDetails.file_size_limit == null
    ? null
    : Number(bucketDetails.file_size_limit);
  if (fileSizeLimit !== null && (!Number.isFinite(fileSizeLimit) || fileSizeLimit < maximumSize)) {
    throw new Error("The configured document storage bucket must allow files up to 25 MiB.");
  }

  const requiredMimeTypes = [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "text/plain",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ];
  if (
    Array.isArray(bucketDetails.allowed_mime_types) &&
    bucketDetails.allowed_mime_types.length > 0 &&
    requiredMimeTypes.some((mimeType) => !bucketDetails.allowed_mime_types.includes(mimeType))
  ) {
    throw new Error("The configured document storage bucket does not allow all supported document types.");
  }
};

const objectPath = (key) => {
  if (typeof key !== "string" || !key || key.startsWith("/") || key.split("/").includes("..")) {
    throw new Error("Invalid document storage path.");
  }
  return key.split("/").map(encodeURIComponent).join("/");
};

const objectUrl = (key) => {
  const { projectUrl, bucket } = getConfig();
  return `${projectUrl.replace(/\/$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath(key)}`;
};

const requestHeaders = () => {
  const { serviceRoleKey } = getConfig();
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`
  };
};

const stopUploadStream = async (stream) => {
  if (stream.closed) return;
  await new Promise((resolve) => {
    stream.once("close", resolve);
    stream.once("error", () => {});
    stream.destroy();
  });
};

const uploadObject = async (key, filePath, contentType, fileSize) => {
  const body = fs.createReadStream(filePath);
  try {
    const response = await fetch(objectUrl(key), {
      method: "POST",
      headers: {
        ...requestHeaders(),
        "Content-Type": contentType,
        "Content-Length": String(fileSize),
        "x-upsert": "false"
      },
      body,
      duplex: "half"
    });

    if (!response.ok) {
      await stopUploadStream(body);
      throw new Error("Private document storage upload failed.");
    }
  } catch {
    await stopUploadStream(body);
    throw new Error("Private document storage upload failed.");
  }
};

const openObject = async (key) => {
  let response;
  try {
    response = await fetch(objectUrl(key), {
      method: "GET",
      headers: requestHeaders()
    });
  } catch {
    throw new Error("Private document storage download failed.");
  }

  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => {});
    throw new Error("Private document storage download failed.");
  }

  return response;
};

const getObjectStream = async (key) => {
  const storageResponse = await openObject(key);
  return {
    stream: Readable.fromWeb(storageResponse.body),
    contentLength: storageResponse.headers.get("content-length")
  };
};

const deleteObject = async (key) => {
  const { projectUrl, bucket } = getConfig();
  let response;
  try {
    response = await fetch(`${projectUrl.replace(/\/$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}`, {
      method: "DELETE",
      headers: {
        ...requestHeaders(),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prefixes: [objectPath(key)] })
    });
  } catch {
    throw new Error("Private document storage deletion failed.");
  }

  if (!response.ok) {
    throw new Error("Private document storage deletion failed.");
  }
};

module.exports = { assertPrivateBucket, uploadObject, getObjectStream, deleteObject };
