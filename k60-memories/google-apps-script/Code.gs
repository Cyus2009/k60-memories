/*
 * K60 PUBLIC GUESTBOOK — Google Apps Script
 *
 * Google Sheet columns:
 * Timestamp | Name | Class | Attendance | Message | Status
 *
 * New messages are saved as PENDING and are NOT shown publicly until
 * the owner changes Status to APPROVED in Google Sheets.
 *
 * Deploy > New deployment > Web app
 * Execute as: Me
 * Who has access: Anyone
 */
const SHEET_NAME = "Guestbook";
const MAX_PER_MINUTE_PER_NAME = 3;
const MAX_PUBLIC_ENTRIES = 150;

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

function doGet() {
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
}

function doPost(e) {
  const data = (e && e.parameter) || {};

  // Hidden honeypot: ignore automated form fills.
  if (String(data.website || "").trim()) return json({ ok: true });

  const name = String(data.name || "").trim().slice(0, 60);
  const className = String(data.className || "").trim().slice(0, 30);
  const attendanceValues = [
    "Chưa xác nhận",
    "Có, mình sẽ đến",
    "Rất tiếc, mình không thể đến"
  ];
  const attendance = attendanceValues.includes(String(data.attendance || ""))
    ? String(data.attendance)
    : "Chưa xác nhận";
  const message = String(data.message || "").trim().slice(0, 500);

  if (!name || !message) return json({ ok: false, error: "Missing fields" });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet();
    const rows = sheet.getDataRange().getValues();
    const now = Date.now();
    let recentByName = 0;

    for (let i = Math.max(1, rows.length - 30); i < rows.length; i++) {
      const rowName = String(rows[i][1] || "").trim().toLowerCase();
      const timestamp = new Date(rows[i][0]).getTime();
      if (rowName === name.toLowerCase() && now - timestamp < 60000) {
        recentByName++;
      }
    }

    if (recentByName >= MAX_PER_MINUTE_PER_NAME) {
      return json({ ok: false, error: "Please wait before sending again." });
    }

    // Pending by default: owner reviews before public display.
    sheet.appendRow([new Date(), name, className, attendance, message, "PENDING"]);
  } finally {
    lock.releaseLock();
  }

  return json({ ok: true, pending: true });
}
