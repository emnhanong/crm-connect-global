# CRM Khách hàng — Connect Global

Web quản trị khách hàng: thông tin liên hệ, luồng hàng (điểm đến, line mạnh), **người care**, **tương tác gần nhất**, cảnh báo chuyển account, nhắc follow-up, số lô từ Booking Plan và KPI theo nhân sự.

## Vai trò

| Vai trò | Xem | Sửa |
|---|---|---|
| **Admin** | tất cả | tất cả: gán/chuyển người care, nhập dữ liệu, nhân sự, ngưỡng cảnh báo |
| **Sale** | tất cả khách | chỉ khách **mình đang care**: thông tin liên hệ, ghi tương tác, hẹn follow-up. Thêm khách mới (tự gán cho mình) |
| **Chỉ xem** | tất cả | không |
| Email lạ | không xem được gì | chỉ gửi được **yêu cầu cấp quyền** của chính mình |

**Cấp quyền:** admin vào *Nhân sự & KPI* → sửa nhân sự → điền email Google + vai trò. Hoặc người chưa có quyền đăng nhập Google → bấm *Gửi yêu cầu cấp quyền* (kèm lời nhắn) → yêu cầu hiện ở bảng *Yêu cầu cấp quyền* (menu Nhân sự & KPI có huy hiệu số yêu cầu chờ) → admin bấm *Duyệt…* (gắn với nhân sự có sẵn hoặc tạo mới, chọn vai trò) hoặc *Từ chối*. Duyệt xong người đó tự vào được, không cần đăng nhập lại. Yêu cầu lưu ở `accessRequests/{email}` (xem `firestore.rules`).

Nhật ký tương tác và lịch sử chuyển người care **không ai sửa/xóa được** (chặn bằng `firestore.rules`).

## Cách tính cảnh báo (mặc định, admin chỉnh trong *Quản trị*)

- **Lâu không tương tác**: quá 21 / 30 / 45 / 90 ngày (hạng A / B / C / D). Quá 2 lần ngưỡng → *Đề xuất chuyển*.
- **Tương tác nhưng không ra đơn** → *Đề xuất chuyển*: người care hiện tại đã ghi ≥ 2 tương tác, nhưng quá 45 / 60 / 90 ngày (hạng A / B / C) không có lô mới (tính từ lô gần nhất hoặc từ ngày nhận care, lấy mốc muộn hơn). Chỉ áp dụng cho khách có trên Booking Plan.
- **Chưa có người care** (hạng A–C).
- **Follow-up**: đến hạn / quá hạn ngày hẹn lại.
- Người mới nhận care có **cửa sổ mới** (đếm từ ngày nhận), không bị phạt vì lỗi của người trước.
- Mốc "tương tác gần nhất" = ngày muộn hơn giữa nhật ký CRM và ngày trong file Excel gốc.

## Bảo mật

Repo / GitHub Pages **chỉ chứa mã giao diện, không chứa số liệu**. Số liệu nằm trong Firestore, bảo vệ bằng `firestore.rules` trên máy chủ Google. **Không bao giờ commit** `CRM_SEED.json`, file xem thử `*.html` có dữ liệu, file sao lưu, `data/*.csv` (đã chặn trong `.gitignore`). `firebase-config.js` chứa khóa web Firebase — loại khóa này công khai theo thiết kế.

## Cài đặt lần đầu

1. **Firebase**: tạo dự án mới (không cần Analytics).
   - *Authentication → Sign-in method*: bật **Google**; *Settings → Authorized domains*: thêm `<tài-khoản-github>.github.io`.
   - *Firestore Database*: tạo database (production mode).
   - *Firestore → Rules*: dán `firestore.rules`, **thay `ADMIN_EMAIL` bằng email Google của admin (chữ thường)**, Publish.
   - *Project settings → Your apps → Web*: copy `firebaseConfig` vào `firebase-config.js`.
2. **GitHub Pages**: tạo thư mục phẳng bằng `python3 tools/build_deploy.py deploy`, đưa lên repo, bật *Settings → Pages → main / root*.
3. Đăng nhập bằng Google của admin → **Nhân sự & KPI → Thêm nhân sự** (tên + email Google từng sale) → **Quản trị → 1. Nhập danh sách khách** → chọn `CRM_SEED.json`.
4. **Khách hàng** → lọc → chọn nhiều khách → *Gán người care*.

## Dữ liệu nguồn

```bash
python3 tools/build_seed.py <thư_mục_LOGISTICS> CRM_SEED.json        # gộp 2 file Excel khách + gợi ý người care theo QT T12
node tools/add_stats.js CRM_SEED.json data/booking_plan_export.csv   # thêm số lô từ Booking Plan
```

- Nhập lại seed chỉ **điền ô trống / cập nhật thông tin nguồn**; không đụng tới người care, trạng thái, ghi chú, nhật ký.
- **Cập nhật số lô thường xuyên**: Google Sheet Booking Plan → *Tệp → Tải xuống → CSV* → web: *Quản trị → 2. Cập nhật số lô*. Tên khách trên Booking Plan chưa khớp được liệt kê để điền vào ô *Tên trên Booking Plan* của khách.

## Kiểm thử

```bash
node tests/test_model.js CRM_SEED.json         # cảnh báo, lọc, KPI, nhập seed (34 kiểm tra)
npm i jsdom && JSDOM_PATH=jsdom node tests/smoke_ui.js preview.html   # bấm qua các màn hình, báo lỗi JS
node tests/test_requests.js preview.html       # admin duyệt / từ chối yêu cầu cấp quyền
node tests/test_denied_flow.js                 # màn hình chưa có quyền → gửi yêu cầu → được duyệt tự vào
python3 tools/build_preview.py CRM_SEED.json preview.html             # bản xem thử 1 file (dữ liệu trong bộ nhớ)
```

## Giới hạn bản 1

- Chưa gửi email/Zalo nhắc tự động; nhắc hiển thị trong tab *Việc cần làm*.
- Chưa có doanh thu/lãi từng khách (Booking Plan không có cột sale/lãi đầy đủ); có thể thêm từ file QT hàng tháng.
- Phân quyền hiển thị: sale thấy SĐT tất cả khách (chưa ẩn khách của người khác).
