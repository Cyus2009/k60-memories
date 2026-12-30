/*
 * K60 MEMORIES — GOOGLE APPS SCRIPT BACKEND
 * Handles:
 * 1) Public approved guestbook (GET / POST)
 * 2) Google Drive photo feed (GET ?action=photos&callback=K60DriveCallback)
 *
 * Deploy as Web App: Execute as Me; Who has access: Anyone.
 * Only place folder IDs for the four selected public album folders below.
 */
const SHEET_NAME = "Guestbook";
const MAX_PER_MINUTE_PER_NAME = 3;
const MAX_PUBLIC_ENTRIES = 150;

// IDs of the four configured public Drive category folders (after /folders/).
const PHOTO_FOLDERS = [
  { id: "1CZs836xeJDDF7WLbLRLsm0GnLoUewaJV", category: "class", note: "CLASSROOM MEMORIES" },
  { id: "1GnciUr4j1IrS0u7apbdDQuglE507V-p7", category: "friends", note: "THE PEOPLE" },
  { id: "1LQuQm2Z2poKKK2n0e0F2TRlTzXkBtIGf", category: "yearbook", note: "YEARBOOK DAY" },
  { id: "1aKLP1SJpvGbpXzBKQQXXkGhRVHrsJ7bF", category: "moments", note: "LITTLE MOMENTS" }
];

function sanitizeCell(value) {
  const str = String(value || "");
  return /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Timestamp", "Name", "Class", "Attendance", "Message", "Status"]);
  } else if (sheet.getLastColumn() < 6) {
    sheet.getRange(1, 6).setValue("Status");
  }
  return sheet;
}

function json(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function jsonp(callback, data) {
  // Do not allow arbitrary callback strings to be reflected into executable JS.
  if (callback !== "K60DriveCallback") callback = "K60DriveCallback";
  return ContentService.createTextOutput(callback + "(" + JSON.stringify(data) + ");")
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function getDrivePhotos() {
  const photos = [];
  PHOTO_FOLDERS.forEach(folderConfig => {
    if (!folderConfig.id) return;
    try {
      const folder = DriveApp.getFolderById(folderConfig.id);
      const files = folder.getFiles();
      while (files.hasNext()) {
        const file = files.next();
        if (file.isTrashed() || !String(file.getMimeType()).startsWith("image/")) continue;
        const updated = file.getLastUpdated();
        const id = file.getId();
        photos.push({
          id: id,
          title: file.getName().replace(/\.[^.]+$/, ""),
          category: folderConfig.category,
          note: folderConfig.note,
          imageUrl: "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w1600&v=" + updated.getTime(),
          updated: updated.toISOString()
        });
      }
    } catch (error) {
      // Skip an inaccessible folder without breaking the remaining album categories.
    }
  });
  photos.sort((a, b) => b.updated.localeCompare(a.updated));
  return photos;
}

function doGet(e) {
  const params = (e && e.parameter) || {};

  // Drive photo feed uses JSONP so the GitHub Pages website can read it cross-origin.
  if (params.action === "photos") {
    try {
      return jsonp(params.callback, { ok: true, photos: getDrivePhotos() });
    } catch (error) {
      return jsonp(params.callback, { ok: false, error: "Unable to read configured Drive folders." });
    }
  }

  // Guestbook feed: only approved entries are public.
  try {
    const rows = getSheet().getDataRange().getValues();
    const entries = rows.slice(1)
      .filter(row => String(row[5] || "").trim().toUpperCase() === "APPROVED")
      .slice(-MAX_PUBLIC_ENTRIES)
      .map(row => ({
        timestamp: row[0],
        name: String(row[1] || ""),
        className: String(row[2] || ""),
        attendance: String(row[3] || "Chưa xác nhận"),
        message: String(row[4] || "")
      }));
    return json(entries);
  } catch (error) {
    return json([]);
  }
}

function doPost(e) {
  const data = (e && e.parameter) || {};
  if (String(data.website || "").trim()) return json({ ok: true });

  const name = String(data.name || "").trim().slice(0, 60);
  const className = String(data.className || "").trim().slice(0, 30);
  const attendanceValues = [
    "Chưa xác nhận",
    "Có, mình sẽ đến",
    "Rất tiếc, mình không thể đến"
  ];
  const rawAttendance = String(data.attendance || "").trim();
  const attendance = attendanceValues.includes(rawAttendance)
    ? rawAttendance : "Chưa xác nhận";
  const message = String(data.message || "").trim().slice(0, 500);
  if (!name || !message) return json({ ok: false, error: "Missing fields" });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet();
    const rows = sheet.getDataRange().getValues();
    const now = Date.now();
    let recentByName = 0;
    for (let i = rows.length - 1; i >= 1; i--) {
      const timestamp = new Date(rows[i][0]).getTime();
      if (Number.isNaN(timestamp)) continue;
      if (now - timestamp >= 60000) break;
      const rowName = String(rows[i][1] || "").replace(/^'/, "").trim().toLowerCase();
      if (rowName === name.toLowerCase()) recentByName++;
    }
    if (recentByName >= MAX_PER_MINUTE_PER_NAME) {
      return json({ ok: false, error: "Please wait before sending again." });
    }
    sheet.appendRow([
      new Date(),
      sanitizeCell(name),
      sanitizeCell(className),
      attendance,
      sanitizeCell(message),
      "PENDING"
    ]);
  } finally {
    lock.releaseLock();
  }
  return json({ ok: true, pending: true });
}
