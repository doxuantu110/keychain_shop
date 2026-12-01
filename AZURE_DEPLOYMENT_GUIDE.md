# HƯỚNG DẪN DEPLOY CRAFT3D E-COMMERCE LÊN MICROSOFT AZURE

Tài liệu này hướng dẫn từng bước triển khai hệ thống **Craft3D** (`D:\shop`) lên **Microsoft Azure**, tương thích 100% với kiến trúc Next.js 15 + Express + Prisma MySQL + Azure Blob Storage đã xây dựng sẵn trong mã nguồn.

---

## 1. Kiến trúc tổng thể trên Microsoft Azure

| Thành phần | Dịch vụ Azure đề xuất | Vai trò |
| :--- | :--- | :--- |
| **Frontend (Next.js 15)** | **Azure App Service** *(Linux, Node 20/22 LTS)* | Giao diện cửa hàng, Admin Dashboard, NextAuth (Google/Credentials), API Proxy bảo mật (`/api/admin/*`, `/api/customer-images`, `/api/my-orders`). |
| **Backend (Express + Prisma)** | **Azure App Service** *(Linux, Node 20/22 LTS)* | REST API (`server/app.js`), xử lý đơn hàng, SePay IPN Webhook, Email Outbox Worker, Storage Service. |
| **Database (MySQL)** | **Azure Database for MySQL - Flexible Server** | Lưu trữ dữ liệu sản phẩm, biến thể, đơn hàng, thanh toán, outbox email. |
| **Lưu trữ ảnh** | **Azure Storage Account (Blob Storage)** | • Container `craft3d-public` *(Public Blob Read)*: Ảnh sản phẩm.<br>• Container `craft3d-private` *(Private)*: Ảnh tùy chỉnh riêng tư của khách hàng. |

---

## 2. Chuẩn bị mã nguồn trước khi Deploy

### 2.1. Cài đặt Azure SDK ở Backend
Trong mã nguồn `server/services/storage/azureBlobAdapter.js` đã hỗ trợ sẵn Azure Blob Storage. Trước khi deploy backend, cài đặt 2 package chính thức tại `D:\shop\server`:

```powershell
cd D:\shop\server
npm install @azure/storage-blob @azure/identity
```

### 2.2. Cho phép `next/image` tải ảnh từ Azure Blob Storage
Mở [next.config.mjs](file:///D:/shop/next.config.mjs) và bổ sung `*.blob.core.windows.net` vào `images.remotePatterns`:

```javascript
images: {
  remotePatterns: [
    { protocol: "https", hostname: "placehold.co", port: "" },
    { protocol: "https", hostname: "*.blob.core.windows.net", port: "" },
  ],
},
```

### 2.3. Kiểm tra Build Local trước khi đẩy lên Azure
```powershell
cd D:\shop
npx tsc --noEmit
npm run build
```

---

## 3. Khởi tạo tài nguyên trên Azure Portal

### Bước 1: Tạo Resource Group
- Vào Azure Portal $\rightarrow$ **Resource groups** $\rightarrow$ **Create**.
- Tên gợi ý: `rg-craft3d-prod`, Region: **Southeast Asia (Singapore)** (tối ưu độ trễ về Việt Nam).

### Bước 2: Tạo Azure Database for MySQL - Flexible Server
1. Tạo **Azure Database for MySQL - Flexible Server** (tên ví dụ: `craft3d-mysql`).
2. Tạo database tên `singitronic_nextjs` (hoặc `craft3d_prod`).
3. Tại mục **Networking**:
   - Bật **Allow public access from any Azure service within Azure to this server** (hoặc dùng Private Endpoint/VNet nếu nâng cao).
   - Thêm IP máy cá nhân tạm thời nếu bạn cần chạy `prisma migrate deploy` từ máy local.
4. Chuỗi kết nối chuẩn Prisma (bắt buộc SSL):
   ```text
   mysql://<USER>:<PASSWORD>@craft3d-mysql.mysql.database.azure.com:3306/singitronic_nextjs?sslaccept=strict
   ```

### Bước 3: Tạo Azure Storage Account & 2 Containers
1. Tạo **Storage account** (tên ví dụ: `craft3dstorage`, Performance: Standard, Redundancy: LRS).
2. Vào **Data storage $\rightarrow$ Containers**, tạo 2 containers riêng biệt:
   - **`craft3d-public`**:
     - Public access level: **Blob (anonymous read access for blobs only)**.
     - Dùng cho ảnh sản phẩm (`public/products/{uuid}.{ext}`).
   - **`craft3d-private`**:
     - Public access level: **Private (no anonymous access)**.
     - Dùng cho ảnh tùy chỉnh khách hàng (`private/customer-custom/{userId}/{uuid}.{ext}`).
3. Nếu dùng **Managed Identity** *(khuyên dùng)*:
   - Sau khi tạo App Service Backend ở Bước 4, vào **Identity** của App Service $\rightarrow$ bật **System assigned = On**.
   - Vào **Storage account** $\rightarrow$ **Access Control (IAM)** $\rightarrow$ **Add role assignment** $\rightarrow$ gán quyền **Storage Blob Data Contributor** cho Managed Identity của App Service Backend.

### Bước 4: Tạo 2 Azure App Service (Backend & Frontend)
1. **App Service Backend** (vd: `craft3d-api`, Runtime: **Node 20 LTS** hoặc **22 LTS**, OS: Linux):
   - Startup Command: `npm start` (hoặc `node app.js`).
   - Root directory khi deploy: thư mục `server/` (hoặc cấu hình GitHub Actions build trong `server/`).
2. **App Service Frontend** (vd: `craft3d-web`, Runtime: **Node 20 LTS** hoặc **22 LTS**, OS: Linux):
   - Startup Command: `npm run start`.

---

## 4. Cấu hình Biến môi trường (Environment Variables)

> **Tuyệt đối không commit file `.env` lên Git.** Khai báo toàn bộ trong mục **Settings $\rightarrow$ Environment variables** của từng Azure App Service.

### 4.1. Biến môi trường cho Backend (`craft3d-api`)
```env
NODE_ENV=production
PORT=8080
DATABASE_URL=mysql://<USER>:<PASSWORD>@<HOST>.mysql.database.azure.com:3306/singitronic_nextjs?sslaccept=strict

# URL Frontend để cấu hình CORS & link trong Email
FRONTEND_URL=https://craft3d-web.azurewebsites.net
NEXTAUTH_URL=https://craft3d-web.azurewebsites.net

# Khóa bảo mật giao tiếp Server-to-Server (trùng khớp với Frontend, >= 16 ký tự)
ADMIN_API_KEY=<random_secret_min_32_chars>
INTERNAL_API_SECRET=<same_or_separate_random_secret_min_32_chars>
NEXTAUTH_SECRET=<same_nextauth_secret_as_frontend>

# Storage Azure Blob
STORAGE_PROVIDER=azure
AZURE_STORAGE_ACCOUNT_NAME=craft3dstorage
AZURE_STORAGE_CONTAINER_PUBLIC=craft3d-public
AZURE_STORAGE_CONTAINER_PRIVATE=craft3d-private
# Chỉ dùng Connection String nếu KHÔNG bật Managed Identity:
# AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;...

# SePay Payment Gateway
SEPAY_ENV=production
SEPAY_MERCHANT_ID=<your_sepay_merchant_id>
SEPAY_SECRET_KEY=<your_sepay_secret_key>

# Email SMTP (Nodemailer + Outbox Worker)
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=<your_smtp_email>
MAIL_PASSWORD=<your_smtp_app_password>
MAIL_FROM_ADDRESS=<your_smtp_email>
MAIL_FROM_NAME=Craft3D Boutique Store
```

### 4.2. Biến môi trường cho Frontend (`craft3d-web`)
```env
NODE_ENV=production
DATABASE_URL=mysql://<USER>:<PASSWORD>@<HOST>.mysql.database.azure.com:3306/singitronic_nextjs?sslaccept=strict

# URL Backend
NEXT_PUBLIC_API_BASE_URL=https://craft3d-api.azurewebsites.net
INTERNAL_API_BASE_URL=https://craft3d-api.azurewebsites.net

# NextAuth & Zero-Trust Proxy Secret (KHÔNG dùng NEXT_PUBLIC_)
NEXTAUTH_URL=https://craft3d-web.azurewebsites.net
NEXTAUTH_SECRET=<same_nextauth_secret_as_backend>
ADMIN_API_KEY=<same_admin_api_key_as_backend>
INTERNAL_API_SECRET=<same_internal_api_secret_as_backend>

# Google OAuth (nếu sử dụng đăng nhập Google)
GOOGLE_CLIENT_ID=<your_google_client_id>
GOOGLE_CLIENT_SECRET=<your_google_client_secret>
```

---

## 5. Chạy Database Migration lên Azure MySQL

Trước khi mở website cho người dùng, chạy migration một lần từ máy local (hoặc trong CI/CD pipeline) trỏ tới `DATABASE_URL` của Azure MySQL:

```powershell
cd D:\shop\server
# Gán biến DATABASE_URL của Azure MySQL trong phiên terminal hiện tại
$env:DATABASE_URL="mysql://<USER>:<PASSWORD>@<HOST>.mysql.database.azure.com:3306/singitronic_nextjs?sslaccept=strict"

npx prisma migrate deploy
npx prisma generate
```

*(Nếu cần tạo tài khoản Admin đầu tiên trên Azure MySQL, đăng ký tài khoản trên web rồi chạy SQL: `UPDATE User SET role = 'admin' WHERE email = 'admin@yourdomain.com';`)*

---

## 6. Cấu hình Webhook SePay & Google OAuth cho Domain Azure

1. **SePay Dashboard:**
   - Cập nhật **IPN / Webhook URL** thành:
     `https://craft3d-api.azurewebsites.net/api/payments/sepay/ipn`
   - Cập nhật Success / Cancel / Error URL trỏ về `https://craft3d-web.azurewebsites.net/order-confirmation/...`.
2. **Google Cloud Console (OAuth 2.0):**
   - **Authorized JavaScript origins:** `https://craft3d-web.azurewebsites.net`
   - **Authorized redirect URIs:** `https://craft3d-web.azurewebsites.net/api/auth/callback/google`

---

## 7. Triển khai Code (GitHub Actions hoặc Azure CLI)

### Cách nhanh bằng Azure CLI (`az webapp up`)
```powershell
# Đăng nhập Azure
az login

# 1. Deploy Backend (trong thư mục D:\shop\server)
cd D:\shop\server
az webapp up --name craft3d-api --resource-group rg-craft3d-prod --runtime "NODE:20-lts"

# 2. Deploy Frontend (trong thư mục D:\shop)
cd D:\shop
az webapp up --name craft3d-web --resource-group rg-craft3d-prod --runtime "NODE:20-lts"
```

*(Khuyên dùng **Deployment Center $\rightarrow$ GitHub Actions** trên Azure Portal để tự động build `npx prisma generate && npm run build` mỗi khi push code lên nhánh `main`.)*

---

## 8. Checklist kiểm tra sau khi Deploy

- [ ] Truy cập `https://craft3d-api.azurewebsites.net/health` trả về `200 OK`.
- [ ] Trang chủ & `/shop` hiển thị đầy đủ sản phẩm và ảnh.
- [ ] Đăng nhập Credentials & Google OAuth hoạt động bình thường.
- [ ] Vào `/admin/products`: thử upload 1 ảnh mới $\rightarrow$ kiểm tra ảnh được lưu vào container `craft3d-public` trên Azure Blob và hiển thị trên web.
- [ ] Đặt thử đơn hàng bật `allowCustomImage = true` $\rightarrow$ kiểm tra ảnh khách upload nằm trong container `craft3d-private` (không truy cập được trực tiếp bằng URL public, chỉ chủ sở hữu và Admin xem được qua `/api/customer-images`).
- [ ] Test luồng đặt hàng COD & SePay VietQR + kiểm tra email xác nhận đơn hàng.
