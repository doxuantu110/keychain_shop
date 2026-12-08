const prisma = require("../utills/db");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { asyncHandler, AppError } = require("../utills/errorHandler");
const { checkIsAdmin } = require("../middleware/auth");
const emailOutboxService = require("../services/email/emailOutboxService");
const emailTemplates = require("../services/email/emailTemplates");

// Helper function to exclude password from user object
function excludePassword(user) {
  if (!user) return user;
  const { password, ...userWithoutPassword } = user;
  return userWithoutPassword;
}

const getAllUsers = asyncHandler(async (request, response) => {
  const isAdmin = await checkIsAdmin(request);
  if (!isAdmin) {
    throw new AppError("Yêu cầu quyền quản trị viên (Admin) để xem danh sách người dùng", 401);
  }

  const users = await prisma.user.findMany({});
  // Exclude password from all users
  const usersWithoutPasswords = users.map(user => excludePassword(user));
  return response.json(usersWithoutPasswords);
});

const createUser = asyncHandler(async (request, response) => {
  const { email, password, role } = request.body;

  // Basic validation
  if (!email || !password) {
    throw new AppError("Email and password are required", 400);
  }

  // Email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new AppError("Invalid email format", 400);
  }

  // Password validation
  if (password.length < 8) {
    throw new AppError("Password must be at least 8 characters long", 400);
  }

  // Security: Only verified Admin can create accounts with "admin" role
  const isAdmin = await checkIsAdmin(request);
  const assignedRole = (isAdmin && role) ? role : "user";

  const hashedPassword = await bcrypt.hash(password, 14);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      role: assignedRole,
    },
  });
  // Exclude password from response
  return response.status(201).json(excludePassword(user));
});

const updateUser = asyncHandler(async (request, response) => {
  const { id } = request.params;
  const { email, password, role } = request.body;

  if (!id) {
    throw new AppError("User ID is required", 400);
  }

  const existingUser = await prisma.user.findUnique({
    where: {
      id: id,
    },
  });

  if (!existingUser) {
    throw new AppError("User not found", 404);
  }

  // Prepare update data
  const updateData = {};
  if (email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new AppError("Invalid email format", 400);
    }
    updateData.email = email;
  }
  if (password) {
    if (password.length < 8) {
      throw new AppError("Password must be at least 8 characters long", 400);
    }
    updateData.password = await bcrypt.hash(password, 14);
  }
  if (role) {
    // Security: Only verified Admin can change user roles (prevent privilege escalation)
    const isAdmin = await checkIsAdmin(request);
    if (!isAdmin) {
      throw new AppError("Yêu cầu quyền quản trị viên (Admin) để thay đổi vai trò (role) người dùng", 403);
    }
    updateData.role = role;
  }

  const updatedUser = await prisma.user.update({
    where: {
      id: existingUser.id,
    },
    data: updateData,
  });

  // Exclude password from response
  return response.status(200).json(excludePassword(updatedUser));
});

const deleteUser = asyncHandler(async (request, response) => {
  const isAdmin = await checkIsAdmin(request);
  if (!isAdmin) {
    throw new AppError("Yêu cầu quyền quản trị viên (Admin) để xóa người dùng", 401);
  }

  const { id } = request.params;

  if (!id) {
    throw new AppError("User ID is required", 400);
  }

  const existingUser = await prisma.user.findUnique({
    where: {
      id: id,
    },
  });

  if (!existingUser) {
    throw new AppError("User not found", 404);
  }

  await prisma.user.delete({
    where: {
      id: id,
    },
  });
  return response.status(204).send();
});

const getUser = asyncHandler(async (request, response) => {
  const { id } = request.params;

  if (!id) {
    throw new AppError("User ID is required", 400);
  }

  const user = await prisma.user.findUnique({
    where: {
      id: id,
    },
  });
  
  if (!user) {
    throw new AppError("User not found", 404);
  }
  
  // Exclude password from response
  return response.status(200).json(excludePassword(user));
});

const getUserByEmail = asyncHandler(async (request, response) => {
  const { email } = request.params;

  if (!email) {
    throw new AppError("Email is required", 400);
  }

  const user = await prisma.user.findUnique({
    where: {
      email: email,
    },
  });
  
  if (!user) {
    throw new AppError("User not found", 404);
  }
  
  // Exclude password from response
  return response.status(200).json(excludePassword(user));
});

function getResetSecret() {
  const secret = process.env.NEXTAUTH_SECRET || process.env.ADMIN_API_KEY;
  if (!secret || secret.length < 16) {
    throw new AppError("Server password reset secret is not configured", 500);
  }
  return secret;
}

function createPasswordResetToken(user) {
  const secret = getResetSecret();
  const payload = Buffer.from(
    JSON.stringify({
      uid: user.id,
      exp: Date.now() + 15 * 60 * 1000, // 15 minutes
    }),
    "utf8"
  ).toString("base64url");

  const hmac = crypto
    .createHmac("sha256", `${secret}:${user.password || "OAUTH"}`)
    .update(payload)
    .digest("base64url");

  return `${payload}.${hmac}`;
}

function verifyPasswordResetToken(token, user) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return false;
  }
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;

  const secret = getResetSecret();
  const expectedSig = crypto
    .createHmac("sha256", `${secret}:${user.password || "OAUTH"}`)
    .update(payload)
    .digest("base64url");

  const bufSig = Buffer.from(sig, "utf8");
  const bufExpected = Buffer.from(expectedSig, "utf8");
  if (bufSig.length !== bufExpected.length || !crypto.timingSafeEqual(bufSig, bufExpected)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Boolean(parsed && parsed.uid === user.id && typeof parsed.exp === "number" && parsed.exp > Date.now());
  } catch {
    return false;
  }
}

/**
 * POST /api/users/forgot-password
 */
const forgotPassword = asyncHandler(async (request, response) => {
  const rawEmail = request.body?.email;
  if (!rawEmail || typeof rawEmail !== "string") {
    throw new AppError("Vui lòng nhập địa chỉ email", 400);
  }

  const cleanEmail = rawEmail.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    throw new AppError("Địa chỉ email không hợp lệ", 400);
  }

  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
    select: { id: true, email: true, name: true, lastname: true, password: true },
  });

  if (user) {
    const token = createPasswordResetToken(user);
    const frontendUrl = (
      process.env.FRONTEND_URL ||
      (process.env.NODE_ENV === "production"
        ? "https://craft3d.azurewebsites.net"
        : "http://localhost:3000")
    ).replace(/\/+$/, "");
    const resetLink = `${frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const displayName = user.name
      ? (user.lastname ? `${user.lastname} ${user.name}`.trim() : user.name)
      : "bạn";

    const htmlContent = emailTemplates.wrapLayout(
      "Đặt lại mật khẩu tài khoản Craft3D",
      `
        <p>Xin chào <strong>${displayName}</strong>,</p>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản <strong>${user.email}</strong> tại Craft3D.</p>
        <p>Nhấn vào nút bên dưới để tạo mật khẩu mới (liên kết có hiệu lực trong <strong>15 phút</strong>):</p>
        <div style="text-align: center; margin: 24px 0;">
          <a href="${resetLink}" style="display:inline-block;background-color:#E06D53;color:#ffffff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">
            Đặt lại mật khẩu
          </a>
        </div>
        <p style="font-size:12px;color:#6B7280;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này. Mật khẩu hiện tại của bạn vẫn được giữ nguyên.</p>
      `
    );

    if (emailOutboxService.transporter) {
      await emailOutboxService.transporter.sendMail({
        from: `"${emailOutboxService.fromName}" <${emailOutboxService.fromAddress}>`,
        to: user.email,
        subject: "[Craft3D] Yêu cầu đặt lại mật khẩu",
        html: htmlContent,
      });
    } else {
      console.warn(`[Auth] SMTP transporter not configured; password reset requested for ${emailOutboxService.maskEmail(user.email)}`);
    }
  }

  return response.status(200).json({
    message: "Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi đến hộp thư của bạn.",
  });
});

/**
 * POST /api/users/reset-password
 */
const resetPassword = asyncHandler(async (request, response) => {
  const { token, newPassword } = request.body || {};

  if (!token || typeof token !== "string" || !token.includes(".")) {
    throw new AppError("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn", 400);
  }

  if (!newPassword || typeof newPassword !== "string") {
    throw new AppError("Vui lòng nhập mật khẩu mới", 400);
  }

  const strongPwd =
    newPassword.length >= 8 &&
    /[A-Z]/.test(newPassword) &&
    /[a-z]/.test(newPassword) &&
    /\d/.test(newPassword) &&
    /[^A-Za-z0-9]/.test(newPassword);

  if (!strongPwd) {
    throw new AppError(
      "Mật khẩu mới phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt",
      400
    );
  }

  let uid = null;
  try {
    const [payload] = token.split(".");
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    uid = parsed?.uid;
  } catch {
    uid = null;
  }

  if (!uid || typeof uid !== "string") {
    throw new AppError("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn", 400);
  }

  const user = await prisma.user.findUnique({
    where: { id: uid },
    select: { id: true, email: true, password: true },
  });

  if (!user || !verifyPasswordResetToken(token, user)) {
    throw new AppError("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn", 400);
  }

  const hashedPassword = await bcrypt.hash(newPassword, 14);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashedPassword },
  });

  return response.status(200).json({
    message: "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.",
  });
});

module.exports = {
  createUser,
  updateUser,
  deleteUser,
  getUser,
  getAllUsers,
  getUserByEmail,
  forgotPassword,
  resetPassword,
};
