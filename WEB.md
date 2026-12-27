# Bản web Bếp Mèo Dịu Dàng

## Chạy ở máy cá nhân

Mở PowerShell tại `D:\work_space\river\HotemberL`. Môi trường đã kiểm tra dùng Node.js 22.12, npm 10, Python 3.12, Chrome và gói Python `websocket-client`. Hai thư mục `customer/` và `files/` nằm ngay trong `HotemberL/`.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Mở [bản web cục bộ](http://127.0.0.1:4173/). Dùng Ctrl+C để dừng. Khi chỉ sửa TypeScript, dùng `npm.cmd run dev`. Khởi động lại lệnh dev sau khi sửa JS, CSS, dữ liệu hoặc ảnh để tạo lại thư mục tạm. Bản dev không đăng ký Service Worker. Thử ngoại tuyến trên bản preview.

## Đường đi của mã và dữ liệu

1. `build.py` đọc dữ liệu món, công đoạn và giá, ghép tài nguyên Studio cho khung bếp rồi tạo `.web/`. Ảnh ngăn kéo có tại `assets/drawer.jpg`. Giao diện hiện tại không cần thư mục ui cũ.
2. `scripts/modules.mjs` tạo bản mô-đun JS dùng trong trình duyệt. Các import trực tiếp nằm trong mã nguồn. Những lệnh onclick, tham chiếu ngược và kiểm thử cũ còn cần lớp tương thích cung cấp tên toàn cục. Danh sách nạp mô-đun nằm ở đầu tệp này.
3. Vite biên dịch `src/main.ts` và tạo thư mục phát hành `dist/`. `shell.html` cung cấp khung. CSS, thư viện Lottie, mã gameplay, JSON, ảnh, âm thanh và chợ 3D được phục vụ riêng. Đừng sửa tệp sinh ra trong .web hoặc dist. Bản HTML cũ ở `HotemberL/index.html` chỉ dùng để đối chiếu.
4. `scripts/offline.mjs` tạo danh sách tệp và mã kiểm tra SHA-256 cho Service Worker từ `sw.js`. Khi đổi tài nguyên, chạy lại toàn bộ lệnh build.

## Thêm hoặc sửa màn chơi

| Thành phần | Nơi sửa |
| --- | --- |
| Điều hướng, vòng đời cảnh, đồng hồ | `src/engine/GameEngine.ts` |
| Đăng ký 19 màn và kết nối giao diện cũ với lõi | `src/compat/start.js` |
| Quy tắc ca, kho, giá, trạng thái và học liệu | `src/systems/` |
| Bếp, sảnh, thớt, gia vị, chợ, học viện, dọn quán | `src/scenes/` |
| Thành phần giao diện và nhập xuất tiến trình | `src/ui/` |
| Lưu, tài nguyên, ngoại tuyến, âm thanh và API | `src/services/` |

Khai báo màn trong bảng pages và đăng ký enter/exit nếu có tác vụ nền. Dùng signal do enter nhận để gỡ sự kiện khi cảnh kết thúc. Giải phóng observer, bộ hẹn giờ và hoạt ảnh riêng trong exit. Giữ quy tắc đơn hàng trong hệ thống gameplay. Dùng import/export cho mã mới. Khi chuyển một mô-đun sang TS, đưa nó vào cây import của main.ts, gỡ tên cũ khỏi danh sách JS sau khi chuyển hết nơi sử dụng.

Bếp chính cần các danh mục JSON ngay khi khởi động. Một số dữ liệu như ảnh SVG nội tuyến dùng để cắt, mặt khách và công thức vẫn được giữ trong bộ nhớ suốt phiên. Trình duyệt tải ảnh nhị phân theo URL. Chợ 3D chạy trong iframe riêng. AssetManager dọn hoạt ảnh Lottie khi nút DOM tương ứng bị tháo.

## Lưu và cập nhật

Ở bản cũ, xuất JSON trong Cài đặt. Mở bản web tại địa chỉ cố định rồi nhập JSON trong Cài đặt. Thay đổi tên miền, giao thức hoặc cổng có thể tạo vùng lưu khác. Bản lưu chính dùng khóa `hotember.diner.academy.v2`. Trước khi nhập, SaveManager sao lưu giá trị hiện có vào khóa cùng tên với đuôi `.backup`. Tệp xuất mới loại bỏ token và URL API tùy chỉnh. Chỉ nhập tệp tin cậy. Tránh mở cùng quán ở nhiều tab.

Tải nền bắt đầu sau khi khởi động. Chờ thông báo sẵn sàng trước khi ngắt mạng. Nếu thiếu dung lượng, giải phóng chỗ rồi mở lại khi có mạng. Cache có thể bị trình duyệt thu hồi. Bản tin mới và dịch vụ máy chủ cần mạng. Game dùng ảnh món cục bộ cả khi có mạng lẫn khi ngoại tuyến. Thanh toán vẫn tắt.

Phát hành bằng cách đưa toàn bộ nội dung dist lên cùng một thư mục HTTPS. Giữ nguyên đường dẫn tương đối và kiểu MIME. Cho phép kiểm tra lại sw.js và index.html. Chỉ thay phiên bản sau khi tải đủ và đóng các tab cũ. Nếu một tệp của bản mới bị lỗi, bản đang hoạt động vẫn được giữ. Muốn quay lại phiên bản đã kiểm tra, triển khai lại nguyên thư mục dist tương ứng, bao gồm sw.js. Giữ bản sao tiến trình riêng.

## Hình ảnh và dung lượng

- Ảnh cho 2.347 ID trong danh mục nằm ở `assets/dishes/dish_<id>.webp`. Các công thức riêng chưa có ID ảnh, gồm món nhà Mun, tiếp tục dùng hình từ `assets/food.webp` trong bản phát hành.
- Chỉ khi cần tạo lại ảnh món, chạy `npm.cmd run dishes` từ HotemberL rồi build lại. Nguồn là thư mục [food_anime](https://github.com/concop19/daily-mate-assets/tree/main/food_anime) của game. Công cụ kiểm tra ID và mã Git của ảnh, giữ tỷ lệ, thu cạnh dài về tối đa 256 px và mã hóa WebP chất lượng 80. Bộ nhớ tạm `.dish-cache/` chỉ dùng khi tải nguồn. Build thường dùng thẳng WebP đã có.
- `scripts/webp.mjs` chuyển các PNG được chọn sang WebP chất lượng 88 khi build, giữ kích thước và độ trong suốt. Bản PNG gốc vẫn ở thư mục nguồn.
- Chạy `node scripts/audit-media.mjs` sau khi build để xác minh danh mục ảnh trong Service Worker và tạo [danh sách tài nguyên không phát hành](media-excluded.csv). Danh sách này gồm cả tệp dùng để sản xuất hoặc xem trước, không phải danh sách cần xóa.

## Kiểm thử

Chạy sau khi build, từ HotemberL. Từng lượt sử dụng hồ sơ Chrome tạm. Máy chủ thử chỉ lắng nghe trên 127.0.0.1. Cờ --no-shots tránh ghi đè ảnh người dùng.

```powershell
npm.cmd test
python check.py --web --no-shots --migration
python check.py --web --no-shots --offline
foreach ($case in 'service','prep','river','economy','balance','academy','weather','wash') {
    python check.py --web --no-shots "--$case"
    if ($LASTEXITCODE) { throw "Kiểm thử lỗi ở $case" }
}
```

`--migration` tạo ba bản lưu từ bản HTML đối chiếu, chuyển sang web và kiểm tra vòng đời hoạt ảnh. `--offline` mô phỏng gói cập nhật thiếu tệp, tắt máy chủ, xóa HTTP cache, tải lại trang, giải mã từng ảnh món rồi vào chợ lần đầu. Lệnh không có `--web` vẫn dành cho bản cũ.
