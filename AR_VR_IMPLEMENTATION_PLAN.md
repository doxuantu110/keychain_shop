# KẾ HOẠCH TRIỂN KHAI TÍNH NĂNG 3D & THỰC TẾ ẢO TĂNG CƯỜNG (AR/VR)
## CRAFT3D — BOUTIQUE BRAND STORE

- **Dự án:** Craft3D E-commerce (`D:\shop`)
- **Sản phẩm trọng tâm:** Móc khóa 3D thẻ bài & Phụ kiện in 3D cá nhân hóa
- **Mục tiêu:** Cho phép khách hàng xem mô hình 3D xoay 360 độ trên trình duyệt web và ướm thử mô hình thực tế ảo (AR) theo tỷ lệ 1:1 ngoài đời thực trên điện thoại thông minh (iOS & Android) mà không cần cài đặt thêm bất kỳ ứng dụng nào (App-less Web AR).

---

## I. MỤC TIÊU & YÊU CẦU NGHIỆP VỤ

### 1. Trải nghiệm người dùng (UX)
1. **Web AR không cần cài ứng dụng (Zero-Install / App-less):**
   - **Người dùng iOS (iPhone/iPad):** Bấm nút "Xem AR" $\rightarrow$ Tự động kích hoạt **Apple AR Quick Look** bằng camera gốc.
   - **Người dùng Android:** Bấm nút "Xem AR" $\rightarrow$ Tự động kích hoạt **Google Scene Viewer / WebXR** hiển thị mô hình trong không gian thực.
2. **Chuyển giao máy tính sang di động (Desktop-to-Mobile Handoff):**
   - Khi khách truy cập website bằng máy tính (PC / Laptop):
     - Hiển thị khung xem 3D trực quan xoay 360°, phóng to/thu nhỏ chi tiết bề mặt in 3D.
     - Cung cấp nút "Xem AR trên điện thoại" kèm **Mã QR động**. Khách chỉ cần dùng camera điện thoại quét mã QR là mở ngay chế độ AR trong không gian phòng.
3. **Kích thước vật lý chuẩn xác 1:1 (True-to-Scale):**
   - Mô hình 3D trong AR hiển thị đúng kích thước thực tế (6cm, 8cm, 10cm) giúp khách hàng dễ dàng ước lượng kích thước khi cầm trên tay hoặc móc vào balo, chìa khóa.
4. **Theo dõi dữ liệu tương tác (Analytics Tracking):**
   - Tự động ghi nhận các sự kiện `ar_open` (mở khung 3D) và `ar_launch` (bật camera AR) vào bảng `Event` trong cơ sở dữ liệu để đánh giá tỷ lệ chuyển đổi đơn hàng.

---

## II. HIỆN TRẠNG HỆ THỐNG & ĐIỂM KẾ THỪA

Hệ thống Craft3D hiện tại đã được chuẩn bị sẵn nền tảng kiến trúc hỗ trợ 3D/AR:

| Hạng mục | Vị trí mã nguồn | Trạng thái hiện tại | Công việc cần triển khai |
| :--- | :--- | :--- | :--- |
| **Database Schema** | `server/prisma/schema.prisma` | ✅ Đã có `arEnabled`, `glbUrl`, `usdzUrl` trên model `Product`; đã có sự kiện `ar_open`, `ar_launch` trên model `Event`. | Giữ nguyên, sẵn sàng sử dụng. |
| **Backend API** | `server/controllers/products.js`<br>`server/routes/products.js` | ✅ `createProduct` và `updateProduct` đã hỗ trợ nhận và lưu `arEnabled`, `glbUrl`, `usdzUrl`. | Bổ sung API ghi nhận tracking sự kiện `ar_launch`. |
| **TypeScript Types** | `types/product.ts` | ✅ Đã khai báo các trường `arEnabled`, `glbUrl`, `usdzUrl`. | Thêm khai báo JSX cho `<model-viewer>` trong `typings.d.ts`. |
| **Giao diện Client** | `components/ProductGallery.tsx`<br>`app/product/[productSlug]/page.tsx` | ⚠️ Đã có nút bấm "Trải nghiệm 3D / AR" nhưng mới chỉ hiển thị modal thông báo giới thiệu bản vẽ CAD. | Nhúng trình xem 3D thực thụ bằng `@google/model-viewer`. |
| **Giao diện Admin** | `app/(dashboard)/admin/products/` | ⚠️ Form thêm/sửa sản phẩm chưa có ô nhập URL file `.glb`, `.usdz` và checkbox `arEnabled`. | Bổ sung các input fields và khung xem trước 3D cho Admin. |

---

## III. KIẾN TRÚC KỸ THUẬT & CÔNG NGHỆ LỰA CHỌN

### 1. Thư viện Web AR: `@google/model-viewer`
- **Lý do lựa chọn:**
  - Thư viện Web Component chính thức từ Google, chuẩn W3C, dung lượng nhẹ.
  - Tích hợp sẵn cơ chế fallback thông minh: Tự nhận diện hệ điều hành (iOS Quick Look cho Apple, Scene Viewer cho Android).
  - Tự động hiển thị nút kích hoạt AR và sinh mã QR cho người dùng máy tính.
  - Hỗ trợ chiếu sáng môi trường chân thực (PBR Materials, HDRI lighting).

### 2. Định dạng file 3D tiêu chuẩn
1. **Định dạng `.glb` (glTF 2.0 Binary):**
   - Dùng cho trình duyệt web, PC canvas, Android Scene Viewer và kính VR (WebXR).
   - Nén Draco / Meshopt: Dung lượng tối ưu từ **1.5MB – 3.5MB** để đảm bảo tốc độ tải trang nhanh qua 4G/5G.
2. **Định dạng `.usdz` (Universal Scene Description Zipped):**
   - Định dạng độc quyền của Apple dành riêng cho iOS Quick Look.

---

## IV. BẢN ĐỒ THƯ MỤC CẤU HÌNH CHI TIẾT

```text
D:\shop\
├── public/
│   ├── models/                           <-- Chứa tệp 3D: keychain-the-bai.glb & .usdz
│   └── environments/                     <-- Chứa ảnh môi trường ánh sáng: studio.hdr
│
├── server/
│   ├── prisma/schema.prisma              <-- Schema cơ sở dữ liệu (đã có sẵn)
│   ├── controllers/products.js           <-- Controller lưu URL mô hình 3D
│   └── routes/analytics.js (Tạo mới)     <-- API lưu log sự kiện mở AR vào bảng Event
│
├── components/
│   ├── ModelViewer.tsx (Tạo mới)         <-- Trình xem 3D/AR tích hợp Google Model-Viewer
│   ├── ProductGallery.tsx                <-- Tích hợp chuyển đổi Ảnh 2D <-> Mô hình 3D
│   └── SingleProductDynamicFields.tsx   <-- Cập nhật scale mô hình theo size (6cm/8cm/10cm)
│
├── app/(dashboard)/admin/products/
│   ├── new/page.tsx                      <-- Thêm trường nhập .glb, .usdz, arEnabled
│   └── [id]/page.tsx                     <-- Chỉnh sửa URL mô hình 3D của sản phẩm
│
├── app/product/[productSlug]/
│   └── page.tsx                          <-- Truyền glbUrl, usdzUrl vào ProductGallery
│
├── types/
│   ├── product.ts                        <-- Đã có kiểu dữ liệu 3D
│   └── typings.d.ts                      <-- Khai báo JSX.IntrinsicElements['model-viewer']
│
└── next.config.mjs                       <-- Cấu hình Header CORS & MIME-Type cho file .glb/.usdz
```

---

## V. LỘ TRÌNH TRIỂN KHAI QUA 5 GIAI ĐOẠN

### GIAI ĐOẠN 1: CHUẨN BỊ TÀI NGUYÊN 3D & CẤU HÌNH SERVER
**Mục tiêu:** Chuẩn bị file 3D đúng quy chuẩn kỹ thuật và cấu hình web server cho phép tải tài nguyên 3D không bị lỗi CORS/MIME-type.

1. **Chuẩn hóa file 3D từ xưởng thiết kế CAD / Blender:**
   - Đơn vị đo (Units): Mét (Meters) — Tỷ lệ chuẩn 1:1 (vd: Móc khóa 8cm $\rightarrow$ Chiều dài trục Y/Z = `0.08m`).
   - Tối ưu lưới (Polygon Count): Dưới 50,000 polygons để chạy mượt trên điện thoại cấu hình tầm trung.
   - Vật liệu (PBR): Base Color (Albedo), Roughness, Metallic, Normal Map (giả lập vân lớp in 3D FDM 0.16mm).
   - Xuất 2 file:
     - `public/models/keychain-the-bai.glb`
     - `public/models/keychain-the-bai.usdz`
2. **Cấu hình `next.config.mjs`:**
   - Cấu hình header MIME-Type và CORS để iOS Safari và Android Scene Viewer truy xuất file an toàn:
     ```javascript
     /** @type {import('next').NextConfig} */
     const nextConfig = {
       async headers() {
         return [
           {
             source: '/models/:path*',
             headers: [
               { key: 'Access-Control-Allow-Origin', value: '*' },
               { key: 'Content-Type', value: 'model/gltf-binary' },
             ],
           },
         ];
       },
     };
     ```
3. **Cập nhật TypeScript definitions (`typings.d.ts`):**
   - Đăng ký Web Component `<model-viewer>` vào JSX compiler để Next.js không báo lỗi type.

---

### GIAI ĐOẠN 2: XÂY DỰNG TRÌNH XEM 3D/AR (`components/ModelViewer.tsx`)
**Mục tiêu:** Tạo component độc lập, an toàn với Next.js SSR, hỗ trợ đầy đủ các thao tác xoay, zoom và kích hoạt AR.

1. **Cài đặt thư viện:**
   ```bash
   pnpm add @google/model-viewer
   ```
2. **Xây dựng `components/ModelViewer.tsx`:**
   - Sử dụng `next/dynamic` với tùy chọn `{ ssr: false }` để đảm bảo Web Component chỉ khởi tạo trên trình duyệt client.
   - Thuộc tính cấu hình quan trọng:
     - `src={glbUrl}`: Đường dẫn file GLB.
     - `ios-src={usdzUrl}`: Đường dẫn file USDZ cho iOS Quick Look.
     - `ar`: Bật tính năng thực tế ảo.
     - `ar-modes="webxr scene-viewer quick-look"`: Thứ tự ưu tiên kích hoạt AR trên từng hệ điều hành.
     - `ar-scale="auto"`: Giữ nguyên tỷ lệ thực tế 1:1 của mô hình.
     - `camera-controls`: Cho phép người dùng chạm/chuột xoay 360 độ và phóng to thu nhỏ.
     - `auto-rotate`: Tự động quay chậm khi mới mở giúp thu hút thị giác.
     - `shadow-intensity="1"` & `environment-image="neutral"`: Tạo bóng đổ thực tế trên sàn nhà hoặc mặt bàn.
3. **Modal Handoff mã QR cho Desktop:**
   - Khi người dùng bấm nút AR trên máy tính PC/Mac, trình xem tự động mở hộp thoại chứa mã QR để khách quét bằng camera điện thoại và chuyển tiếp trải nghiệm AR tức thì.

---

### GIAI ĐOẠN 3: TÍCH HỢP VÀO TRANG CHI TIẾT SẢN PHẨM (PRODUCT DETAIL)
**Mục tiêu:** Kết nối tính năng 3D/AR vào trải nghiệm mua sắm thực tế của khách hàng tại `/product/[productSlug]`.

1. **Cập nhật `components/ProductGallery.tsx`:**
   - Bổ sung nút chuyển đổi tab linh hoạt: **[Ảnh thực tế (3 ảnh)]** $\leftrightarrow$ **[Chế độ 3D Tương tác]**.
   - Khi khách chọn chế độ 3D, hiển thị `ModelViewer` ngay trong khung gallery thay vì chỉ mở popup tạm thời.
2. **Đồng bộ với Biến thể Kích thước (`components/SingleProductDynamicFields.tsx`):**
   - Khi khách chọn kích thước **6cm**, **8cm** hoặc **10cm**, gửi tham số tỷ lệ (scale) sang `ModelViewer` để kích thước mô hình 3D trong AR phóng to/thu nhỏ tương ứng với kích thước thật mà khách sẽ nhận được.
3. **Tích hợp Tracking Analytics:**
   - Khi khách kích hoạt AR (`ar_open` / `ar_launch`), gửi API POST đến backend để ghi log vào bảng `Event`, phục vụ đo lường tỷ lệ khách xem AR so với số lượng đặt hàng thành công.

---

### GIAI ĐOẠN 4: NÂNG CẤP GIAO DIỆN QUẢN TRỊ ADMIN (ADMIN PRODUCTS)
**Mục tiêu:** Cho phép quản trị viên chủ động kích hoạt hoặc thay đổi file 3D cho bất kỳ sản phẩm nào trong tương lai mà không cần can thiệp vào code.

1. **Cập nhật `app/(dashboard)/admin/products/new/page.tsx` & `[id]/page.tsx`:**
   - Thêm khối cấu hình **"Tích hợp Mô Hình 3D & AR"**:
     - Toggle: `Kích hoạt AR (arEnabled)`.
     - Input text: `Đường dẫn file .GLB (Android & Web)`.
     - Input text: `Đường dẫn file .USDZ (Apple iOS)`.
   - Nút `Kiểm tra mô hình 3D`: Mở cửa sổ popup xem trước mô hình 3D ngay trong admin trước khi lưu.
2. **Tích hợp vào bảng danh sách `components/DashboardProductTable.tsx`:**
   - Hiển thị badge nhận diện `[AR 3D]` bên cạnh các sản phẩm đã cấu hình mô hình 3D để dễ dàng theo dõi danh mục.

---

### GIAI ĐOẠN 5: KIỂM THỬ THỰC TẾ & TỐI ƯU HÓA (QA & TESTING CHECKLIST)

| Thiết bị / Môi trường | Tiêu chí kiểm thử | Kết quả mong đợi |
| :--- | :--- | :--- |
| **iPhone (iOS Safari 15+)** | Chạm nút "Xem AR" | Mở trực tiếp Apple AR Quick Look, quét mặt phẳng bàn và đặt móc khóa theo tỷ lệ 1:1, xoay lật bằng 2 ngón tay. |
| **Android (Chrome / Samsung Internet)** | Chạm nút "Xem AR" | Mở Google Scene Viewer, hiển thị móc khóa nổi trên mặt phẳng không gian thực. |
| **Máy tính (Chrome, Edge, Firefox, Safari)** | Khung 3D trong Gallery | Xoay 360 độ mượt mà $\ge$ 55 FPS; bấm nút AR xuất hiện mã QR để quét điện thoại. |
| **Mạng di động 4G / 5G** | Tốc độ tải tệp 3D | Tải và sẵn sàng hiển thị trong vòng $\le$ 2.5 giây. |
| **Fallback (Thiết bị cũ không hỗ trợ WebXR)** | Không có cảm biến AR | Hiển thị thông báo thân thiện và tự động quay về khung 3D 360 độ thông thường, không gây sập trang. |

---

## VI. BƯỚC MỞ RỘNG (PHASE 6 - TÙY CHỌN CAO CẤP): 3D REAL-TIME CUSTOMIZER

Sau khi hoàn thành 5 giai đoạn cốt lõi trên, hệ thống có thể nâng cấp thêm tính năng **Khắc tên 3D thời gian thực (Live 3D Engraving)**:
1. Khi khách nhập chữ vào ô **Nội dung khắc tên** và chọn **Font chữ**:
   - Hệ thống tự động tạo một Canvas Dynamic Texture chứa dòng chữ của khách.
   - Gán texture này lên bề mặt phẳng phía sau của móc khóa 3D.
2. Khách hàng nhìn thấy chữ khắc của mình hiển thị trực tiếp trên mô hình 3D xoay 360° trước khi bấm Đặt hàng.
3. Khi khách bấm Đặt hàng, hệ thống chụp lại một bức ảnh snapshot 3D (`snapshotSource`) lưu kèm đơn hàng gửi vào Admin để thợ in gia công đúng góc nhìn của khách.

---

## VII. TIẾN ĐỘ THỜI GIAN DỰ KIẾN (TIMELINE)

- **Giai đoạn 1 (Assets & Server Config):** 1 ngày làm việc.
- **Giai đoạn 2 (Component ModelViewer 3D/AR):** 1.5 ngày làm việc.
- **Giai đoạn 3 (Tích hợp Product Detail & Variant Scale):** 1.5 ngày làm việc.
- **Giai đoạn 4 (Admin Product 3D Management):** 1 ngày làm việc.
- **Giai đoạn 5 (Kiểm thử thực tế iOS/Android & Tinh chỉnh):** 1 ngày làm việc.
- **Tổng thời gian dự kiến:** **5 - 6 ngày làm việc** để hoàn thiện toàn bộ tính năng và sẵn sàng chạy trên môi trường thực tế.
