# K60 Memories — The Last Chapter

Website kỷ yếu công khai dành cho K60A1, Kỳ Anh High School (2024–2027). Thiết kế navy/champagne gold lấy cảm hứng từ thiệp mời của bạn: bầu trời đêm, ánh sao, nét chữ thanh lịch và tinh thần coder.

## Tính năng

- Thư mời kỷ yếu với thông tin người mời, ngày tổ chức và dòng kính mời.
- Đồng hồ đếm ngược đến ngày 31/01/2027.
- Album ảnh có bộ lọc và chế độ xem ảnh lớn.
- Memory Timeline tự sắp xếp theo ngày; mỗi cột mốc có tiêu đề, câu chuyện và ảnh.
- Interactive Guestbook: khách gửi tên, lớp, xác nhận tham dự và lời nhắn.
- Lời nhắn chỉ xuất hiện công khai sau khi chủ website duyệt trong Google Sheets.
- Responsive cho điện thoại, máy tính bảng và desktop.

## Cấu trúc thư mục

```text
k60-memories/
├── index.html
├── README.md
├── css/
│   └── style.css
├── js/
│   ├── config.js       # thông tin sự kiện và URL guestbook
│   ├── photos.js       # dữ liệu album ảnh
│   ├── memories.js     # dữ liệu Memory Timeline
│   └── app.js          # logic giao diện, gallery, countdown, guestbook
├── assets/
│   ├── photos/         # ảnh lưu trực tiếp trong repository
│   └── music/          # thư mục dự phòng cho nhạc nền
└── google-apps-script/
    └── Code.gs         # backend Google Sheets
```

## 1. Chạy thử trên máy

Mở `index.html` bằng trình duyệt. Nếu trình duyệt hạn chế một số tính năng khi mở file trực tiếp, dùng VS Code + Live Server.

## 2. Đưa website lên GitHub Pages

1. Tạo repository, ví dụ `k60-memories`.
2. Upload toàn bộ nội dung bên trong thư mục `k60-memories`.
3. Mở **Settings → Pages**.
4. Trong **Build and deployment**, chọn **Deploy from a branch**.
5. Chọn branch `main`, folder `/ (root)`, bấm Save.
6. Đợi GitHub Pages triển khai. Địa chỉ thường có dạng `https://TEN_GITHUB.github.io/k60-memories/`.

## 3. Quản lý album ảnh

Mở `js/photos.js`. Mỗi ảnh là một object trong `window.K60_PHOTOS`.

### Cách A — ảnh nằm trong GitHub

1. Đưa ảnh vào `assets/photos/`, ví dụ `lop-12a1.jpg`.
2. Thêm object:

```js
{
  title: "Một ngày ở lớp",
  category: "class",
  src: "assets/photos/lop-12a1.jpg",
  note: "12A1 · 2026"
},
```

3. Commit/push lên GitHub.

### Cách B — ảnh nằm trên Google Drive

1. Upload ảnh lên Drive.
2. Chọn **Share → General access → Anyone with the link → Viewer**.
3. Lấy ID từ link `https://drive.google.com/file/d/FILE_ID/view`.
4. Thêm object:

```js
{
  title: "Ảnh tập thể",
  category: "yearbook",
  driveId: "FILE_ID",
  note: "K60A1 · 2027"
},
```

5. Commit/push `photos.js` lên GitHub.

**Đồng bộ ảnh:** Drive không tự đồng bộ danh sách ảnh vào website. Bạn quản lý ảnh gốc trên Drive, sau đó thêm ID ảnh vào `photos.js`. Website sẽ lấy ảnh theo danh sách bạn chọn. Chỉ bật quyền xem công khai cho ảnh bạn đồng ý chia sẻ với mọi người.

## 4. Quản lý Memory Timeline

Mở `js/memories.js`, thêm object vào mảng `window.K60_MEMORIES`:

```js
{
  date: "2026-12-20",
  year: "2026",
  title: "Buổi chụp ảnh cuối năm",
  category: "A SPECIAL DAY",
  story: "Một đoạn mô tả ngắn về câu chuyện phía sau bức ảnh.",
  src: "assets/photos/chup-anh-cuoi-nam.jpg"
},
```

Hoặc dùng `driveId` thay cho `src` nếu ảnh nằm trên Google Drive:

```js
{
  date: "2026-12-20",
  year: "2026",
  title: "Buổi chụp ảnh cuối năm",
  category: "A SPECIAL DAY",
  story: "Một đoạn mô tả ngắn về câu chuyện phía sau bức ảnh.",
  driveId: "FILE_ID"
},
```

Timeline tự sắp xếp theo `date` từ cũ đến mới. Bạn có thể bổ sung các cột mốc sau ngày kỷ yếu để website tiếp tục được dùng như một kho lưu trữ thanh xuân.

## 5. Kết nối Interactive Guestbook với Google Sheets

### Bước 1 — tạo Google Sheet

Tạo một Google Sheet mới. Không cần tự tạo tiêu đề cột; Apps Script sẽ tạo sheet `Guestbook` và các cột:

`Timestamp | Name | Class | Attendance | Message | Status`

### Bước 2 — cài Apps Script

1. Trong Google Sheets, chọn **Extensions → Apps Script**.
2. Xóa nội dung mẫu.
3. Dán toàn bộ mã từ `google-apps-script/Code.gs`.
4. Lưu dự án.

### Bước 3 — deploy Web App

1. Chọn **Deploy → New deployment**.
2. Chọn loại **Web app**.
3. **Execute as:** Me.
4. **Who has access:** Anyone.
5. Deploy và cấp quyền theo hướng dẫn.
6. Sao chép URL Web App kết thúc bằng `/exec`.

### Bước 4 — nối website

Mở `js/config.js`, dán URL vào `guestbookEndpoint`:

```js
window.K60_CONFIG = {
  eventDate: "2027-01-31T08:00:00+07:00",
  eventName: "KỶ YẾU K60A1",
  inviter: "Nguyễn Thiện An",
  inviterClass: "Lớp 12A1",
  guestbookEndpoint: "DAN_URL_WEB_APP_VAO_DAY"
};
```

Commit/push thay đổi lên GitHub. Sau khi Pages deploy xong, thử gửi một lời nhắn mẫu.

## 6. Duyệt lời nhắn công khai

Để giữ lưu bút phù hợp với không gian chung:

1. Mở Google Sheet `Guestbook`.
2. Tìm lời nhắn mới có `Status` là `PENDING`.
3. Đọc và kiểm tra nội dung.
4. Đổi `PENDING` thành `APPROVED` để hiển thị trên website.
5. Với lời nhắn không phù hợp, đổi thành `REJECTED` hoặc xóa dòng.

Website chỉ trả về các dòng có trạng thái `APPROVED`. Tối đa 150 lời nhắn đã duyệt gần nhất được tải để hiển thị.

## 7. Chỉnh thông tin sự kiện

Mở `js/config.js` để chỉnh ngày giờ, tên sự kiện, người mời và URL guestbook. Phần nội dung thư mời hiển thị trên trang nằm trong `index.html`.

## 8. Quyền riêng tư và giới hạn

- Website là công khai; mọi nội dung trong album và timeline đều có thể được khách truy cập xem.
- Không đưa mật khẩu, token, số điện thoại, địa chỉ nhà hoặc dữ liệu nhạy cảm vào repository.
- Chỉ đăng ảnh có sự đồng ý phù hợp của người xuất hiện trong ảnh.
- Guestbook hiển thị công khai tên/biệt danh, lớp, trạng thái tham dự và lời nhắn sau khi được duyệt.
- Biểu mẫu có trường honeypot và giới hạn gửi liên tiếp theo tên ở mức cơ bản. Đây không phải hệ thống chống spam mạnh; nếu bị spam, có thể cần CAPTCHA hoặc backend có rate-limit.
- GitHub Pages chỉ host website tĩnh. Ảnh và timeline do chủ website cập nhật bằng GitHub; Google Sheets lưu lời nhắn. Khách truy cập không thể tải ảnh trực tiếp lên album.

## 9. Quy trình cập nhật định kỳ

- Thêm ảnh: cập nhật `js/photos.js`.
- Thêm câu chuyện/cột mốc: cập nhật `js/memories.js`.
- Duyệt lời nhắn: cập nhật cột `Status` trong Google Sheets.
- Sau khi sửa file website, commit/push lên GitHub để GitHub Pages triển khai phiên bản mới.
