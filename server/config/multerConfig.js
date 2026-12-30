
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const fsp = require("fs/promises");
const { TextDecoder } = require("util");

const uploadDir = path.resolve(
  process.env.UPLOAD_DIR || path.join(__dirname, "../uploads")
);

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true, mode: 0o700 });
}

const uploadDirStats = fs.statSync(uploadDir);
if (!uploadDirStats.isDirectory()) {
  throw new Error("UPLOAD_DIR must be a directory.");
}
if (process.env.NODE_ENV === "production" && process.platform !== "win32" && (uploadDirStats.mode & 0o077) !== 0) {
  throw new Error("UPLOAD_DIR must not be accessible by group or other users in production.");
}

const allowedTypes = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".txt": "text/plain",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    cb(null, `${Date.now()}-${require("crypto").randomUUID()}${extension}`);
  }
});

const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();

  if (allowedTypes[extension] === file.mimetype) {
    cb(null, true);
  } else {
    const error = new Error(
      "Unsupported file type. Please upload PDF, JPG, JPEG, PNG, TXT or DOCX."
    );
    error.status = 400;
    cb(error);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 1,
    fieldNameSize: 100
  }
});

const uploadDocument = upload.single("document");

const readAt = async (handle, length, position) => {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await handle.read(buffer, 0, length, position);
  return bytesRead === length ? buffer : null;
};

const isValidDocxArchive = async (filePath) => {
  const handle = await fsp.open(filePath, "r");
  try {
    const { size } = await handle.stat();
    const tailSize = Math.min(size, 22 + 0xffff);
    const tail = await readAt(handle, tailSize, size - tailSize);
    if (!tail || tail.length < 22) return false;

    let endOffset = -1;
    for (let offset = tail.length - 22; offset >= 0; offset -= 1) {
      if (tail.readUInt32LE(offset) !== 0x06054b50) continue;
      const commentLength = tail.readUInt16LE(offset + 20);
      if (offset + 22 + commentLength === tail.length) {
        endOffset = offset;
        break;
      }
    }
    if (endOffset < 0) return false;

    const diskNumber = tail.readUInt16LE(endOffset + 4);
    const centralDisk = tail.readUInt16LE(endOffset + 6);
    const entriesOnDisk = tail.readUInt16LE(endOffset + 8);
    const entryCount = tail.readUInt16LE(endOffset + 10);
    const centralSize = tail.readUInt32LE(endOffset + 12);
    const centralOffset = tail.readUInt32LE(endOffset + 16);
    const endPosition = size - tailSize + endOffset;

    if (
      diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount ||
      entryCount === 0 || entryCount > 4096 || centralSize === 0xffffffff ||
      centralOffset === 0xffffffff || centralOffset + centralSize > endPosition
    ) return false;

    const directoryEnd = centralOffset + centralSize;
    const names = new Set();
    let position = centralOffset;

    for (let index = 0; index < entryCount; index += 1) {
      const centralHeader = await readAt(handle, 46, position);
      if (!centralHeader || centralHeader.readUInt32LE(0) !== 0x02014b50) return false;

      const nameLength = centralHeader.readUInt16LE(28);
      const extraLength = centralHeader.readUInt16LE(30);
      const commentLength = centralHeader.readUInt16LE(32);
      const compressedSize = centralHeader.readUInt32LE(20);
      const localOffset = centralHeader.readUInt32LE(42);
      const recordLength = 46 + nameLength + extraLength + commentLength;
      if (
        position + recordLength > directoryEnd || localOffset >= centralOffset ||
        compressedSize === 0xffffffff
      ) return false;

      const fileNameBytes = await readAt(handle, nameLength, position + 46);
      const localHeader = await readAt(handle, 30, localOffset);
      if (!fileNameBytes || !localHeader || localHeader.readUInt32LE(0) !== 0x04034b50) return false;

      const localNameLength = localHeader.readUInt16LE(26);
      const localExtraLength = localHeader.readUInt16LE(28);
      const localName = await readAt(handle, localNameLength, localOffset + 30);
      if (!localName || !localName.equals(fileNameBytes)) return false;

      names.add(fileNameBytes.toString("utf8"));
      position += recordLength;
      if (localOffset + 30 + localNameLength + localExtraLength + compressedSize > centralOffset) return false;
    }

    return position === directoryEnd &&
      names.has("[Content_Types].xml") &&
      names.has("word/document.xml");
  } finally {
    await handle.close();
  }
};

const hasValidContent = async (filePath, extension) => {
  const handle = await fsp.open(filePath, "r");
  const signature = Buffer.alloc(1024);
  let bytesRead;

  try {
    ({ bytesRead } = await handle.read(signature, 0, signature.length, 0));
  } finally {
    await handle.close();
  }

  const header = signature.subarray(0, bytesRead);

  if (extension === ".pdf") {
    return header.includes(Buffer.from("%PDF-", "ascii"));
  }
  if (extension === ".jpg" || extension === ".jpeg") {
    return header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (extension === ".png") {
    return header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (extension === ".txt") {
    const sample = header.subarray(0, Math.min(header.length, 8));
    if ((sample[0] === 0xff && sample[1] === 0xfe) || (sample[0] === 0xfe && sample[1] === 0xff)) {
      return true;
    }
    if (sample.includes(0)) return false;
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(sample, { stream: true });
      return true;
    } catch {
      return false;
    }
  }
  if (extension === ".docx") {
    const isZip = header.length >= 4 && header.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    return isZip && isValidDocxArchive(filePath);
  }

  return false;
};

const removeRejectedFile = async (file) => {
  if (file?.path) await fsp.unlink(file.path).catch(() => {});
};

const documentUpload = (req, res, next) => {
  uploadDocument(req, res, async (error) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        error.status = 413;
        error.message = "File exceeds the maximum upload size of 25 MB.";
      } else {
        error.status = 400;
        error.message = "Invalid multipart document upload.";
      }
      return next(error);
    }

    if (error) return next(error);
    if (!req.file) return next();

    try {
      const extension = path.extname(req.file.originalname).toLowerCase();
      if (!(await hasValidContent(req.file.path, extension))) {
        await removeRejectedFile(req.file);
        const invalidFile = new Error("File content does not match its declared type.");
        invalidFile.status = 400;
        return next(invalidFile);
      }
      return next();
    } catch (validationError) {
      await removeRejectedFile(req.file);
      return next(validationError);
    }
  });
};

module.exports = documentUpload;
module.exports.hasValidContent = hasValidContent;
module.exports.uploadDir = uploadDir;
