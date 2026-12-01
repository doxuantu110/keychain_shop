# BẢNG TỔNG HỢP TOÀN BỘ GIAO DIỆN VÀ CHỨC NĂNG HỆ THỐNG
## WEBSITE THƯƠNG MẠI ĐIỆN TỬ BOUTIQUE CRAFT3D

- **Dự án:** Craft3D Store (`D:\shop`)
- **Đặc thù sản phẩm:** Móc khóa in 3D, bảng tên và phụ kiện chế tác cá nhân hóa độc bản.
- **Kiến trúc công nghệ:**
  - **Frontend:** Next.js 15.5.3 (App Router), React 18, TypeScript, Tailwind CSS, DaisyUI, Zustand Store, NextAuth v4.
  - **Backend:** Node.js, Express 4, Prisma ORM 6.16, MySQL Database.
  - **Dịch vụ tích hợp:** SePay Payment Gateway (VietQR Sandbox/Live), Nodemailer + Database-backed Email Outbox Pattern.
  - **Bảo mật:** Zero-Trust Admin Proxy, CSRF Protection, Rate Limiting, Password Hashing Bcrypt, Idempotency Guard.

---

## MỤC LỤC TỔNG QUAN

1. [Phân Hệ Khách Hàng (Customer Front-Store)](#i-phân-hệ-khách-hàng-customer-front-store)
   - [1. Trang Chủ (Homepage - `/`)](#1-trang-chủ-homepage---)
   - [2. Trang Tìm Kiếm Sản Phẩm (`/search`)](#2-trang-tìm-kiếm-sản-phẩm-search)
   - [3. Trang Chi Tiết Sản Phẩm (`/product/[productSlug]`)](#3-trang-chi-tiết-sản-phẩm-productproductslug)
   - [4. Trang Giỏ Hàng (`/cart`)](#4-trang-giỏ-hàng-cart)
   - [5. Trang Đặt Hàng & Thanh Toán (`/checkout`)](#5-trang-đặt-hàng--thanh-toán-checkout)
   - [6. Trang Xác Nhận Đơn Hàng (`/order-confirmation/[orderCode]`)](#6-trang-xác-nhận-đơn-hàng-order-confirmationordercode)
   - [7. Trang Tra Cứu Đơn Hàng (`/order-lookup`)](#7-trang-tra-cứu-đơn-hàng-order-lookup)
   - [8. Trang Đăng Nhập (`/login`) & Đăng Ký (`/register`)](#8-trang-đăng-nhập-login--đăng-ký-register)
   - [9. Trang Báo Lỗi 404 (`/not-found`)](#9-trang-báo-lỗi-404-not-found)
2. [Phân Hệ Quản Trị Hệ Thống (Admin Dashboard - `/admin`)](#ii-phân-hệ-quản-trị-hệ-thống-admin-dashboard---admin)
   - [1. Bảng Điều Khiển Tổng Quan (`/admin`)](#1-bảng-điều-khiển-tổng-quan-admin)
   - [2. Quản Lý Đơn Hàng (`/admin/orders`)](#2-quản-lý-đơn-hàng-adminorders)
   - [3. Chi Tiết Đơn Hàng & Quy Trình In 3D (`/admin/orders/[id]`)](#3-chi-tiết-đơn-hàng--quy-trình-in-3d-adminordersid)
   - [4. Quản Lý Sản Phẩm & Biến Thể (`/admin/products`)](#4-quản-lý-sản-phẩm--biến-thể-adminproducts)
   - [5. Nhập Sản Phẩm Hàng Loạt (`/admin/bulk-upload`)](#5-nhập-sản-phẩm-hàng-loạt-adminbulk-upload)
   - [6. Quản Lý Danh Mục (`/admin/categories`)](#6-quản-lý-danh-mục-admincategories)
   - [7. Quản Lý Người Dùng & Phân Quyền (`/admin/users`)](#7-quản-lý-người-dùng--phân-quyền-adminusers)
   - [8. Quản Lý Đối Tác Xưởng In / Merchant (`/admin/merchant`)](#8-quản-lý-đối-tác-xưởng-in--merchant-adminmerchant)
3. [Phân Hệ Dịch Vụ Ngầm & Hạ Tầng (Backend Services)](#iii-phân-hệ-dịch-vụ-ngầm--hạ-tầng-backend-services)
   - [1. Hệ Thống Email Outbox Bền Vững](#1-hệ-thống-email-outbox-bền-vững)
   - [2. Cổng Thanh Toán SePay VietQR](#2-cổng-thanh-toán-sepay-vietqr)
   - [3. Kiến Trúc Bảo Mật Zero-Trust & Phân Quyền](#3-kiến-trúc-bảo-mật-zero-trust--phân-quyền)

---

## I. PHÂN HỆ KHÁCH HÀNG (CUSTOMER FRONT-STORE)

### 1. Trang Chủ (Homepage - `/`)
- **Mã nguồn:** `app/page.tsx`, `components/Hero.tsx`, `components/ProductsSection.tsx`, `components/CustomizationHighlight.tsx`, `components/IntroducingSection.tsx`, `components/ProcessSection.tsx`, `components/Incentives.tsx`, `components/BoutiqueCTA.tsx`, `components/Newsletter.tsx`.
- **Chức năng chi tiết:**
  - **Khối Hero:** Banner ấn tượng phong cách Boutique, khẩu hiệu *"Một dấu ấn nhỏ, mang phong cách riêng"*, giới thiệu định vị xưởng in 3D độc bản Craft3D kèm 2 nút CTA điều hướng trực tiếp đến sản phẩm chủ đạo.
  - **Khối Sản phẩm nổi bật (ProductsSection):** Trưng bày sản phẩm thực tế *"Móc khóa 3D thẻ bài"* với hình ảnh sắc nét, hiển thị giá sàn từ các biến thể active (`Từ 39.000 ₫`), các cam kết chất lượng và nút xem chi tiết.
  - **Khối Tương tác cá nhân hóa (CustomizationHighlight):** Widget tương tác trực tiếp cho phép khách gõ thử tên khắc, đổi màu sắc phôi in (Cam Pastel, Xanh Navy, Trắng Kem, Đen Nhám), đổi kích thước (6cm, 8cm, 10cm) để xem mockup trực quan ngay trên trang chủ.
  - **Khối Giới thiệu triết lý (IntroducingSection):** Trình bày câu chuyện thương hiệu, sự kết hợp giữa mỹ thuật cổ phong và kỹ thuật số hiện đại.
  - **Khối Quy trình sản xuất (ProcessSection):** Minh họa 4 bước chế tác: Thiết kế 3D CAD $\rightarrow$ In 3D chính xác từng lớp 0.16mm $\rightarrow$ Xử lý bề mặt thủ công $\rightarrow$ Đóng gói hộp quà cao cấp.
  - **Khối Cam kết dịch vụ (Incentives):** 3 chính sách cốt lõi: Freeship toàn quốc từ 300K, Kiểm tra hàng trước khi trả tiền COD, Bảo hành 1 đổi 1 trong 7 ngày.
  - **Khối Kêu gọi hành động (BoutiqueCTA):** Khối kết nối cuối trang kích thích chuyển đổi đặt hàng.
  - **Bản tin khuyến mãi (Newsletter):** Form đăng ký nhận thông báo mẫu móc khóa mới và ưu đãi thành viên.
  - **Thanh Điều Hướng (Header & HeaderTop):**
    - Logo nhận diện thương hiệu Craft3D với biểu tượng 3D Cube.
    - Menu điều hướng đa cấp, tự động highlight theo đường dẫn hiện tại.
    - Thanh tìm kiếm sản phẩm nhanh (hỗ trợ cả máy tính và di động).
    - Nút Giỏ hàng nổi bật (`CartElement`) cập nhật số lượng tức thì theo thời gian thực.
    - Nút Danh sách yêu thích (`HeartElement`).
    - Menu quản lý tài khoản: Đăng nhập/Đăng ký; nếu đã đăng nhập thì hiển thị tên người dùng, nút vào trang Admin (nếu có quyền admin), liên kết Tra cứu đơn hàng và nút Đăng xuất.
  - **Chân trang (Footer):** Thông tin bản quyền, địa chỉ xưởng, số điện thoại, mạng xã hội và các chính sách vận chuyển, đổi trả, bảo mật.

---

### 2. Trang Tìm Kiếm Sản Phẩm (`/search`)
- **Mã nguồn:** `app/search/page.tsx`, `server/routes/search.js`, `server/controllers/search.js`.
- **Chức năng chi tiết:**
  - Nhận từ khóa tìm kiếm qua URL `?search=...`.
  - Tự động lọc và khử khuẩn dữ liệu đầu vào (Sanitize input) chống tấn công XSS / Injection.
  - Truy vấn tìm kiếm toàn diện trên tiêu đề (`title`) và mô tả sản phẩm (`description`).
  - Hiển thị số lượng kết quả tìm thấy kèm danh sách sản phẩm trực quan.
  - Giao diện Fallback khi không tìm thấy sản phẩm nào: Gợi ý tìm kiếm khác và nút quay lại cửa hàng.

---

### 3. Trang Chi Tiết Sản Phẩm (`/product/[productSlug]`)
- **Mã nguồn:** `app/product/[productSlug]/page.tsx`, `components/ProductGallery.tsx`, `components/SingleProductDynamicFields.tsx`, `components/ProductTabs.tsx`.
- **Chức năng chi tiết:**
  - **Bộ sưu tập ảnh đa chiều (ProductGallery):**
    - Hiển thị đầy đủ bộ 3 ảnh thực tế của sản phẩm: Ảnh tổng thể 2 mặt, Ảnh cận cảnh chi tiết lớp in 3D 0.16mm, Ảnh bản vẽ kỹ thuật CAD 3D 3 góc độ.
    - Khung ảnh chuẩn `object-contain`, chống vỡ méo hoặc cắt xén chi tiết móc.
    - Nút phóng to ảnh chi tiết (Lightbox Modal toàn màn hình).
    - Nút "Trải nghiệm 3D / AR": Mở giao diện thông tin mô hình 3D thực tế ảo.
  - **Bộ chọn biến thể & Cá nhân hóa (SingleProductDynamicFields):**
    - **Lựa chọn kích thước:** 6cm, 8cm, 10cm với mức giá và số lượng tồn kho thực tế cập nhật theo từng biến thể (`ProductVariant`).
    - **Hỗ trợ Đặt trước (Pre-order / Made-to-order):** Tự động hiển thị huy hiệu *"Hàng đặt trước – Sẵn sàng chế tác"* khi tồn kho sẵn bằng 0 nhưng biến thể cho phép đặt trước.
    - **Tùy biến Khắc tên Laser:** Ô nhập nội dung khắc tên tùy thích (tối đa 30 ký tự, tự động đếm ký tự), lựa chọn trong 5 kiểu font chữ:
      1. *Thư pháp / Serif Cổ điển (Playfair Display)*
      2. *Hiện đại / Rõ nét (Inter)*
      3. *Tối giản / Trẻ trung (Montserrat)*
      4. *In hoa / Nam tính (Oswald)*
      5. *Chữ viết tay mềm mại (Dancing Script)*
    - **Tùy biến Khắc mã QR:** Nút bật/tắt ô nhập URL để khắc kèm mã QR mini lên mặt sau móc khóa.
    - **Bộ điều chỉnh số lượng:** Nút tăng/giảm số lượng có kiểm tra chặn vượt quá tồn kho thực tế.
    - **Nút "Thêm vào giỏ hàng" (Add to Cart):** Lưu đầy đủ thông tin biến thể + nội dung cá nhân hóa vào giỏ.
    - **Nút "Mua ngay" (Buy Now):** Bắt buộc đăng nhập; tự động đưa sản phẩm vào giỏ và chuyển thẳng sang màn hình Thanh toán (`/checkout`).
  - **Thông tin chi tiết sản phẩm (ProductTabs):**
    - Tab 1: Mô tả nguồn cảm hứng thiết kế và tính ứng dụng của móc khóa.
    - Tab 2: Thông số kỹ thuật chế tác (Vật liệu in 3D PLA/PETG nguyên sinh thân thiện môi trường, nhiệt độ chịu lực, công nghệ in FDM, kích thước và trọng lượng).

---

### 4. Trang Giỏ Hàng (`/cart`)
- **Mã nguồn:** `app/cart/page.tsx`, `components/modules/cart/index.tsx`, `app/_zustand/store.ts`.
- **Chức năng chi tiết:**
  - Quản lý trạng thái giỏ hàng qua Zustand Store có lưu trữ bền vững tại `localStorage`.
  - Phân tách từng mặt hàng theo mã định danh duy nhất (`cartItemId` = Product ID + Variant ID + Nội dung khắc tên + Font chữ + Mã QR). Cho phép đặt cùng 1 mẫu móc khóa nhưng khắc tên khác nhau mà không bị gộp đè.
  - Hiển thị trực quan: Ảnh đại diện, Kích thước, Đơn giá, Tạm tính, Badge nội dung chữ khắc và font chữ đã chọn.
  - Thay đổi số lượng sản phẩm ngay trong giỏ hàng.
  - Xóa từng sản phẩm hoặc làm trống toàn bộ giỏ.
  - **Tự động tính toán chi phí:**
    - Tạm tính tiền hàng.
    - Phí vận chuyển: Miễn phí vận chuyển (0 ₫) cho đơn từ 300.000 ₫; áp dụng 30.000 ₫ cho đơn dưới 300.000 ₫.
    - Tổng tiền thanh toán cuối cùng.
  - Nút *"Tiến hành đặt hàng"*: Kiểm tra trạng thái đăng nhập. Nếu chưa đăng nhập $\rightarrow$ Chuyển hướng sang `/login?returnUrl=/checkout` và hiển thị thông báo thân thiện.

---

### 5. Trang Đặt Hàng & Thanh Toán (`/checkout`)
- **Mã nguồn:** `app/checkout/page.tsx`, `server/routes/customer_orders.js`, `server/controllers/customer_orders.js`, `services/apiService.ts`.
- **Chức năng chi tiết:**
  - **Bảo vệ bằng Auth Guard:** Bắt buộc khách hàng phải đăng nhập mới được truy cập vào form checkout. Tự động điền trước thông tin Họ tên, SĐT, Email từ hồ sơ tài khoản đã đăng nhập.
  - **Thông tin giao hàng chuẩn Việt Nam:**
    - Họ và tên người nhận.
    - Số điện thoại nhận hàng (kiểm tra chuẩn 10 chữ số đầu số Việt Nam).
    - Email nhận hóa đơn và thông báo hành trình.
    - Bộ 3 cấp hành chính: Tỉnh / Thành phố $\rightarrow$ Quận / Huyện $\rightarrow$ Phường / Xã.
    - Địa chỉ chi tiết (Số nhà, tên ngõ/đường).
    - Ghi chú giao hàng cho shipper / xưởng in.
  - **Phương thức thanh toán:**
    - **1. Thanh toán khi nhận hàng (COD):** Khách hàng nhận hàng, kiểm tra móc khóa in 3D đúng mẫu, đúng tên khắc rồi mới thanh toán tiền mặt cho shipper.
    - **2. Chuyển khoản ngân hàng VietQR qua Cổng SePay (Sandbox/Live):** Tự động tạo mã QR VietQR có sẵn số tiền và mã đơn hàng chính xác.
  - **Cơ chế chống gửi trùng (Idempotency Key):** Sinh khóa Idempotency duy nhất cho mỗi phiên thanh toán, ngăn chặn triệt để lỗi trừ tiền hoặc tạo 2 đơn hàng khi khách bấm nút đặt hàng nhiều lần liên tiếp.
  - **Khóa tồn kho (Inventory Reservation):** Trừ kho tự động theo Transaction MySQL, hoàn kho nếu đơn hàng bị hủy.

---

### 6. Trang Xác Nhận Đơn Hàng (`/order-confirmation/[orderCode]`)
- **Mã nguồn:** `app/order-confirmation/[orderCode]/page.tsx`, `server/routes/payments.js`.
- **Chức năng chi tiết:**
  - Định dạng mã đơn hàng chuyên nghiệp: `MK-YYMMDD-XXXX`.
  - **Đối với đơn hàng COD:**
    - Hiển thị lời cảm ơn và thông báo đặt hàng thành công.
    - Bảng tóm tắt danh sách sản phẩm, chi tiết khắc tên, địa chỉ giao hàng và tổng tiền thu hộ khi nhận hàng.
  - **Đối với đơn hàng SePay (VietQR):**
    - Hiển thị khung thanh toán: Mã QR VietQR, Tên ngân hàng, Số tài khoản thụ hưởng, Tên chủ tài khoản, Số tiền chính xác và Nội dung chuyển khoản chuẩn.
    - **Cơ chế Real-time Polling:** Tự động gửi request ngầm kiểm tra trạng thái thanh toán từ backend mỗi vài giây.
    - Khi khách quét mã và thanh toán thành công qua App ngân hàng $\rightarrow$ Webhook SePay ghi nhận $\rightarrow$ Màn hình tự động chuyển sang trạng thái *"Thanh toán thành công"* kèm hiệu ứng tích xanh mà không cần F5 tải lại trang.
  - Nút *"Tra cứu đơn hàng"* và nút *"Tiếp tục mua sắm"*.

---

### 7. Trang Tra Cứu Đơn Hàng (`/order-lookup`)
- **Mã nguồn:** `app/order-lookup/page.tsx`, `server/routes/customer_orders.js` (`/api/orders/lookup`).
- **Chức năng chi tiết:**
  - Cho phép người mua tra cứu trạng thái đơn hàng mọi lúc mà không bắt buộc phải đăng nhập.
  - Cơ chế bảo mật thông tin: Khách nhập **Mã đơn hàng** (`orderCode`) kèm **Email** hoặc **Số điện thoại** đã đặt hàng để xác thực quyền xem.
  - **Thanh tiến trình trạng thái trực quan (Status Stepper):**
    1. *Chờ xác nhận* (Pending)
    2. *Đã xác nhận* (Confirmed)
    3. *Đang in 3D & chế tác* (Processing)
    4. *Đang giao hàng* (Shipped)
    5. *Giao thành công* (Delivered)
    *(Hoặc hiển thị trạng thái Đã hủy - Cancelled)*
  - Hiển thị chi tiết toàn bộ món hàng, kích thước, nội dung khắc tên, phương thức thanh toán và lịch sử các mốc thời gian cập nhật của đơn.

---

### 8. Trang Đăng Nhập (`/login`) & Đăng Ký (`/register`)
- **Mã nguồn:** `app/login/page.tsx`, `app/register/page.tsx`, `utils/authOptions.ts`, `server/controllers/users.js`.
- **Chức năng chi tiết:**
  - **Đăng nhập:**
    - Xác thực bằng Email & Mật khẩu (so khớp mật khẩu mã hóa qua Bcrypt).
    - Đăng nhập nhanh qua tài khoản Google OAuth.
    - Cơ chế an toàn `returnUrl`: Chuyển hướng đúng về trang đích trước đó (ví dụ đang ở `/checkout` bị bắt đăng nhập $\rightarrow$ Đăng nhập xong tự động quay lại `/checkout` với đầy đủ giỏ hàng).
    - Bảo vệ chống Open Redirect Attack bằng hàm `getSafeReturnUrl()`.
    - Tự động cảnh báo khi phiên đăng nhập hết hạn (Session Timeout sau 15 phút không hoạt động).
  - **Đăng ký tài khoản:**
    - Các trường bắt buộc: Họ đệm, Tên, Email, Số điện thoại, Địa chỉ mặc định, Mật khẩu, Xác nhận mật khẩu.
    - Kiểm tra số điện thoại chuẩn regex Việt Nam (bắt đầu bằng 03, 05, 07, 08, 09 với đúng 10 số).
    - Kiểm tra độ mạnh mật khẩu theo thời gian thực (Tối thiểu 8 ký tự, có chữ hoa, chữ thường, chữ số).
    - Kiểm tra trùng lặp email trên database, tự động đăng nhập và chuyển hướng ngay sau khi đăng ký thành công.

---

### 9. Trang Báo Lỗi 404 (`/not-found`)
- **Mã nguồn:** `app/not-found.tsx`.
- **Chức năng chi tiết:**
  - Giao diện thân thiện phong cách Craft3D khi người dùng truy cập vào đường dẫn không tồn tại.
  - Cung cấp nút điều hướng nhanh về Trang chủ hoặc xem Sản phẩm in 3D.

---

## II. PHÂN HỆ QUẢN TRỊ HỆ THỐNG (ADMIN DASHBOARD - `/admin`)

Toàn bộ phân hệ Admin nằm trong Route Group `app/(dashboard)/admin` và được bảo vệ nghiêm ngặt bằng **Mô hình bảo mật 2 lớp Zero-Trust**:
- **Lớp 1:** Server-side Guard `requireAdmin()` tại `app/(dashboard)/layout.tsx` kiểm tra session `user.role === 'admin'`. Nếu không phải admin lập tức chuyển hướng về `/`.
- **Lớp 2:** Server-to-Server Proxy `app/api/admin/[...slug]/route.ts` kiểm tra CSRF token và tự động gắn bí mật `x-admin-key` khi gọi sang Express backend, tuyệt đối không để lộ Admin Key ra trình duyệt.

---

### 1. Bảng Điều Khiển Tổng Quan (`/admin`)
- **Mã nguồn:** `app/(dashboard)/admin/page.tsx`, `components/DashboardSidebar.tsx`, `components/StatsElement.tsx`.
- **Chức năng chi tiết:**
  - **Thanh Menu bên trái (DashboardSidebar):** Điều hướng nhanh giữa các phân hệ: Bảng điều khiển, Quản lý đơn hàng, Quản lý sản phẩm, Nhập hàng loạt, Danh mục sản phẩm, Người dùng, Xưởng/Merchant.
  - **4 Thẻ chỉ số KPI chính:**
    1. *Đơn Hàng Mới*: Tổng số đơn cần xử lý trong ngày.
    2. *Sản Phẩm Đang Bán*: Số lượng mã sản phẩm đang hoạt động trên hệ thống.
    3. *Biến Thể Đã Kiểm Kho*: Số lượng biến thể (size, màu, chất liệu) đã kiểm toán tồn kho thực tế.
    4. *Khách Hàng Đăng Ký*: Số lượng tài khoản thành viên trong hệ thống.
  - **Khối tác vụ nhanh:** Lối tắt truy cập trực tiếp vào phân hệ Quản lý đơn hàng và Quản lý sản phẩm.

---

### 2. Quản Lý Đơn Hàng (`/admin/orders`)
- **Mã nguồn:** `app/(dashboard)/admin/orders/page.tsx`, `components/AdminOrders.tsx`, `server/routes/admin_orders.js`.
- **Chức năng chi tiết:**
  - **Thống kê doanh thu theo thời gian thực:** Tổng số đơn hàng, Đơn chờ thanh toán, Đơn đã thanh toán, Tổng doanh thu thực tế.
  - **Bộ lọc đa tiêu chí linh hoạt:**
    - Lọc theo Trạng thái đơn hàng: Tất cả, Chờ xử lý (`PENDING`), Đã xác nhận (`CONFIRMED`), Đang sản xuất (`PROCESSING`), Đang giao (`SHIPPED`), Đã giao (`DELIVERED`), Đã hủy (`CANCELLED`).
    - Lọc theo Trạng thái thanh toán: Chưa thanh toán (`UNPAID`), Đã thanh toán (`PAID`), Đã hoàn tiền (`REFUNDED`).
    - Lọc theo Phương thức thanh toán: COD hoặc SePay chuyển khoản.
    - Lọc theo Khoảng ngày tạo đơn.
  - **Ô tìm kiếm tức thì:** Tìm kiếm theo Mã đơn hàng (`orderCode`), Tên khách hàng, Số điện thoại hoặc Email.
  - **Bảng danh sách đơn hàng:** Hiển thị mã đơn, ngày đặt, khách hàng, số lượng món, tổng tiền, phương thức, trạng thái và nút xem chi tiết.
  - **Phân trang đơn hàng:** Hỗ trợ phân trang mượt mà cho khối lượng đơn lớn.

---

### 3. Chi Tiết Đơn Hàng & Quy Trình In 3D (`/admin/orders/[id]`)
- **Mã nguồn:** `app/(dashboard)/admin/orders/[id]/page.tsx` *(Hơn 770 dòng mã chuyên sâu)*.
- **Chức năng chi tiết:**
  - **Thông tin khách hàng & Vận chuyển:** Họ tên đầy đủ, SĐT gọi trực tiếp, Email, Địa chỉ chi tiết kèm Tỉnh/Quận/Phường, Ghi chú của khách.
  - **3D Personalization Inspector (Soi chi tiết chế tác in 3D):**
    - Xem danh sách từng món hàng trong đơn.
    - Hiển thị trực quan: Tên sản phẩm, Kích thước phôi, Đơn giá, Số lượng.
    - **Nội dung chữ khắc laser:** Xem chính xác văn bản khách muốn khắc.
    - **Font chữ khách chọn:** Hiển thị tên font và render đúng kiểu chữ để thợ in nạp vào máy khắc laser.
    - **Mã QR khắc kèm:** Xem đường dẫn URL và mã QR để kiểm tra trước khi khắc.
    - **Snapshot góc nhìn 3D:** Xem lại ảnh chụp góc nhìn 3D của khách tại thời điểm đặt hàng.
  - **Quy trình chuyển đổi trạng thái đơn hàng (Order Lifecycle Buttons):**
    - Chuyển trạng thái từng bước: *Xác nhận đơn* $\rightarrow$ *Bắt đầu sản xuất* $\rightarrow$ *Bàn giao vận chuyển* $\rightarrow$ *Hoàn tất đơn* $\rightarrow$ *Hủy đơn hàng*.
    - Mỗi lần đổi trạng thái đều yêu cầu nhập ghi chú lý do và tự động kích hoạt email thông báo gửi cho khách hàng.
  - **Đối soát thanh toán (Payment Logs):** Xem chi tiết các giao dịch SePay (VietQR) hoặc COD tương ứng với đơn hàng: Mã giao dịch ngân hàng, số tiền, trạng thái, thời gian khớp lệnh.
  - **Nhật ký thay đổi trạng thái (Status History Timeline):** Lưu vết toàn bộ lịch sử trạng thái của đơn hàng từ lúc tạo đến lúc hoàn tất, kèm thời gian chính xác và người thực hiện (`SYSTEM`, `CUSTOMER`, `ADMIN`).
  - **Theo dõi nhật ký Email (Email Outbox Logs & Resend):**
    - Danh sách các email thông báo đã gửi cho khách liên quan đến đơn hàng này (Xác nhận đơn, Bắt đầu in 3D, Đang giao hàng, v.v.).
    - Trạng thái gửi (`SENT`, `FAILED`, `PENDING`), số lần thử lại (retry count), thông báo lỗi nếu có.
    - Nút **"Gửi lại email"** thủ công cho khách nếu khách báo thất lạc email.
  - **Ghi chú nội bộ dành riêng cho Admin:** Ô ghi chú riêng giữa các nhân viên xưởng (khách hàng không nhìn thấy).

---

### 4. Quản Lý Sản Phẩm & Biến Thể (`/admin/products`)
- **Mã nguồn:** `app/(dashboard)/admin/products/page.tsx`, `app/(dashboard)/admin/products/new/page.tsx`, `app/(dashboard)/admin/products/[id]/page.tsx`, `components/DashboardProductTable.tsx`, `server/routes/products.js`, `server/routes/variants.js`.
- **Chức năng chi tiết:**
  - **Danh sách sản phẩm:** Bảng hiển thị ảnh chính, tên sản phẩm, danh mục, nhà sản xuất/xưởng, khoảng giá bán, trạng thái còn hàng/hết hàng và các nút thao tác.
  - **Thêm mới sản phẩm (`/admin/products/new`):**
    - Nhập tiêu đề, slug tự động tạo theo chuẩn SEO, mô tả chi tiết, chọn danh mục, chọn xưởng gia công (Merchant).
    - Tải lên ảnh đại diện sản phẩm (`/api/main-image`).
    - Cấu hình tùy biến: Cho phép khắc tên (`isCustomizable`), số ký tự tối đa (`maxCustomTextLength`).
    - Cấu hình tài nguyên 3D: Checkbox kích hoạt AR (`arEnabled`), đường dẫn file `.glb`, `.usdz`.
  - **Chỉnh sửa sản phẩm & Quản lý Biến thể (`/admin/products/[id]`):**
    - Cập nhật thông tin chung, giá bán sàn, trạng thái bật/tắt bán (`isActive`).
    - Quản lý danh sách biến thể kích thước (6cm, 8cm, 10cm, 15cm...):
      - Cập nhật SKU duy nhất cho từng biến thể.
      - Cập nhật giá bán lẻ (VND) và giá vốn (`costPrice`).
      - Cập nhật số lượng tồn kho thực tế (`stock`) và đánh dấu đã kiểm kho (`isStockAudited`).
      - Bật/tắt cho phép đặt trước (`allowPreorder`).

---

### 5. Nhập Sản Phẩm Hàng Loạt (`/admin/bulk-upload`)
- **Mã nguồn:** `app/(dashboard)/admin/bulk-upload/page.tsx`, `server/routes/bulkUpload.js`, `server/controllers/bulkUpload.js`.
- **Chức năng chi tiết:**
  - Tải lên danh sách hàng loạt sản phẩm thông qua file bảng tính CSV / Excel.
  - Phân tích cú pháp (Parse CSV) an toàn, kiểm tra tính hợp lệ của từng dòng dữ liệu.
  - Tự động tạo bản ghi lô nhập (`bulk_upload_batch`) và danh sách các mục (`bulk_upload_item`).
  - Hiển thị lịch sử các lần nhập hàng loạt, số lượng sản phẩm thêm mới thành công và danh sách dòng bị lỗi nếu có.

---

### 6. Quản Lý Danh Mục (`/admin/categories`)
- **Mã nguồn:** `app/(dashboard)/admin/categories/page.tsx`, `app/(dashboard)/admin/categories/new/page.tsx`, `app/(dashboard)/admin/categories/[id]/page.tsx`, `server/routes/category.js`.
- **Chức năng chi tiết:**
  - Xem danh sách danh mục hiện có (Móc khóa 3D, Bảng tên, Quà tặng doanh nghiệp, Phụ kiện decor...).
  - Thêm mới danh mục với tên danh mục và slug thân thiện với đường dẫn web.
  - Chỉnh sửa tên hoặc xóa danh mục (có ràng buộc toàn vẹn dữ liệu, không cho xóa danh mục đang chứa sản phẩm).

---

### 7. Quản Lý Người Dùng & Phân Quyền (`/admin/users`)
- **Mã nguồn:** `app/(dashboard)/admin/users/page.tsx`, `app/(dashboard)/admin/users/new/page.tsx`, `app/(dashboard)/admin/users/[id]/page.tsx`, `server/routes/users.js`.
- **Chức năng chi tiết:**
  - Danh sách toàn bộ tài khoản người dùng đã đăng ký trên hệ thống.
  - Xem chi tiết: Tên, Email, Số điện thoại, Vai trò (`role`: `user` hoặc `admin`).
  - Thêm mới tài khoản người dùng hoặc quản trị viên từ trang admin.
  - Phân quyền tài khoản (Nâng cấp người dùng thành `admin` hoặc hạ cấp về `user`).
  - Đổi mật khẩu hoặc vô hiệu hóa tài khoản.

---

### 8. Quản Lý Đối Tác Xưởng In / Merchant (`/admin/merchant`)
- **Mã nguồn:** `app/(dashboard)/admin/merchant/page.tsx`, `app/(dashboard)/admin/merchant/new/page.tsx`, `app/(dashboard)/admin/merchant/[id]/page.tsx`, `server/routes/merchant.js`.
- **Chức năng chi tiết:**
  - Quản lý danh sách các xưởng in 3D đối tác gia công chế tác cho Craft3D.
  - Lưu trữ thông tin: Tên xưởng, Email liên hệ, Số điện thoại, Địa chỉ xưởng, Trạng thái hoạt động (`ACTIVE` / `INACTIVE`).
  - Thêm mới xưởng in đối tác, sửa thông tin hoặc chuyển đổi trạng thái hợp tác.

---

## III. PHÂN HỆ DỊCH VỤ NGẦM & HẠ TẦNG (BACKEND SERVICES)

### 1. Hệ Thống Email Outbox Bền Vững (Durable Email Outbox Pattern)
- **Mã nguồn:** `server/services/emailService.js`, `server/services/email/emailOutboxService.js`, `server/services/email/emailTemplates.js`, `server/prisma/schema.prisma` (`model EmailOutbox`).
- **Nguyên lý hoạt động:**
  - Thay vì gửi email trực tiếp qua SMTP (dễ gây nghẽn hoặc mất đơn hàng nếu mạng chập chờn), hệ thống lưu thông điệp email vào bảng `EmailOutbox` cùng Transaction MySQL với đơn hàng.
  - Tiến trình Background Worker tự động quét hàng đợi Outbox và gửi email đi qua Nodemailer.
  - Cơ chế tự động thử lại (Retry with Exponential Backoff) khi gặp sự cố mạng, có giới hạn tối đa 5 lần thử.
- **Các mẫu Email thông báo tự động cho khách:**
  1. *Email Xác nhận đơn hàng mới* (Đầy đủ danh sách sản phẩm, kích thước, chi tiết khắc tên, địa chỉ nhận hàng).
  2. *Email Hướng dẫn thanh toán SePay* (Kèm link mở trang thanh toán và thông tin VietQR).
  3. *Email Xác nhận thanh toán thành công* (Gửi ngay khi nhận Webhook SePay).
  4. *Email Cập nhật trạng thái:* Khi đơn chuyển sang Đang sản xuất in 3D, Đang giao hàng (kèm mã vận đơn), Đã giao thành công hoặc Hủy đơn hàng.

---

### 2. Cổng Thanh Toán SePay VietQR (SePay Payment Gateway)
- **Mã nguồn:** `server/routes/payments.js`, `server/controllers/payments.js`, `server/services/sepayService.js`.
- **Nguyên lý hoạt động:**
  - Tạo phiên thanh toán SePay Checkout Session chứa thông tin đơn hàng và mã bảo mật.
  - Tiếp nhận và xác thực Webhook / IPN từ SePay bằng Secret API Key.
  - Khớp tự động số tiền chuyển khoản với tổng tiền đơn hàng.
  - Khi thanh toán đủ: Tự động cập nhật `Customer_order.paymentStatus = 'PAID'`, cập nhật `Customer_order.status = 'CONFIRMED'`, lưu bản ghi `Payment`, kích hoạt Email thông báo và hoàn tất đơn hàng tự động.
  - Chống gian lận: Kiểm tra chữ ký webhook, chặn giả mạo trạng thái thanh toán.

---

### 3. Kiến Trúc Bảo Mật Zero-Trust & Phân Quyền
- **Frontend App Router Protection:**
  - Route Guard tại `app/(dashboard)/layout.tsx` chặn ngay từ Server Component nếu không có phiên Admin.
  - Trang `/checkout` tự động bảo vệ, chặn khách vãng lai và yêu cầu đăng nhập tài khoản trước khi đặt hàng.
- **Backend Zero-Trust API Proxy:**
  - Proxy route handler `app/api/admin/[...slug]/route.ts` xác thực Session Cookie từ client, kiểm tra nguồn gốc CSRF (`Origin` & `Host`), sau đó tự động tiêm `x-admin-key` khi gọi sang Express backend nội bộ.
  - Express backend kiểm tra khóa bí mật trên từng route admin, từ chối mọi truy cập trái phép.
- **Phòng chống tấn công:**
  - Băm mật khẩu bằng thuật toán Bcrypt.
  - Khử khuẩn dữ liệu chống XSS (DOMPurify trên Frontend & Backend).
  - Rate Limiting phân cấp cho từng nhóm API (đăng nhập, đăng ký, tra cứu đơn, tạo đơn, upload ảnh).
  - Sử dụng Idempotency Key chống bấm nút đặt hàng nhiều lần.
  - Xử lý lỗi tập trung `errorHandler.js` (không để lộ Stack Trace hoặc thông tin nhạy cảm của server ra client).

---

## TỔNG KẾT

Website **Craft3D** đã được xây dựng thành một nền tảng thương mại điện tử chuyên nghiệp, hoàn chỉnh cả về:
1. **Giao diện người dùng (Boutique Brand UI):** Thẩm mỹ cao, tối ưu trải nghiệm cá nhân hóa in 3D, mượt mà trên cả PC và điện thoại.
2. **Quy trình bán hàng (E-commerce Flow):** Xem sản phẩm $\rightarrow$ Tùy biến khắc tên & chọn kích thước $\rightarrow$ Thêm giỏ / Mua ngay $\rightarrow$ Đăng nhập an toàn $\rightarrow$ Đặt hàng COD / Chuyển khoản SePay $\rightarrow$ Tra cứu hành trình đơn hàng.
3. **Quản trị vận hành (Admin Operations):** Dashboard thống kê doanh thu, kiểm soát chi tiết chữ khắc in 3D, quy trình đổi trạng thái đơn, quản lý kho biến thể, theo dõi email outbox và đối soát tài chính.
4. **Hạ tầng & Bảo mật:** Chuẩn Zero-Trust, Transaction an toàn dữ liệu, chống gửi trùng và hệ thống email hàng đợi tin cậy.
