/*
  QUẢN LÝ ALBUM ẢNH
  - Ảnh trong repo: đặt file vào assets/photos/ rồi dùng src: "assets/photos/ten-anh.jpg"
  - Ảnh Google Drive: chia sẻ file ở chế độ "Bất kỳ ai có đường liên kết" và dùng:
      driveId: "ID_CUA_FILE"
    ID là đoạn nằm giữa /d/ và /view trong link Drive.
  - Sau khi thêm ảnh, commit/push photos.js lên GitHub để website cập nhật.
*/
window.K60_PHOTOS = [
  { title: "Những ngày ở lớp", category: "class", src: "assets/photos/placeholder-class.svg", note: "CLASSROOM MEMORIES" },
  { title: "Những người bạn", category: "friends", src: "assets/photos/placeholder-friends.svg", note: "THE PEOPLE" },
  { title: "Một ngày thật đẹp", category: "yearbook", src: "assets/photos/placeholder-yearbook.svg", note: "YEARBOOK DAY" },
  { title: "Khoảnh khắc không tên", category: "moments", src: "assets/photos/placeholder-moments.svg", note: "LITTLE MOMENTS" },
  {
  title: "alime",
  category: "class",
  driveId: "1CZs836xeJDDF7WLbLRLsm0GnLoUewaJV",
  note: "K60A1 · 2027"
},
  // Ví dụ Google Drive:
  // { title: "Ảnh tập thể", category: "yearbook", driveId: "1AbCdEfGhIjKlMnOp", note: "K60A1 · 2027" },
  // Ví dụ ảnh nằm trong repo:
  // { title: "Ngày đầu tiên", category: "class", src: "assets/photos/ngay-dau-tien.jpg", note: "2024" }
];
