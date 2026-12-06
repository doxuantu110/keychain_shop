const prisma = require("../utills/db");
const { asyncHandler, AppError } = require("../utills/errorHandler");
const { checkIsAdmin } = require("../middleware/auth");

const ALLOWED_EVENT_TYPES = new Set([
  "view_product",
  "ar_open",
  "ar_camera_open",
  "ar_launch",
  "ar_snapshot",
  "add_to_cart",
  "checkout_start",
  "order_placed",
  "payment_success",
  "order_delivered",
]);

const trackEvent = asyncHandler(async (req, res) => {
  const { sessionId, userId, productId, variantId, type, meta } = req.body || {};

  if (!type || typeof type !== "string" || !ALLOWED_EVENT_TYPES.has(type)) {
    throw new AppError("Invalid or unsupported event type", 400);
  }

  const safeSessionId =
    typeof sessionId === "string" && sessionId.trim().length > 0
      ? sessionId.trim().slice(0, 128)
      : "anonymous-session";

  const created = await prisma.event.create({
    data: {
      sessionId: safeSessionId,
      userId: typeof userId === "string" && userId.trim() ? userId.trim() : null,
      productId: typeof productId === "string" && productId.trim() ? productId.trim() : null,
      variantId: typeof variantId === "string" && variantId.trim() ? variantId.trim() : null,
      type,
      meta: meta && typeof meta === "object" && !Array.isArray(meta) ? meta : undefined,
    },
  });

  return res.status(201).json({ id: created.id, type: created.type });
});

const getArAnalyticsSummary = asyncHandler(async (req, res) => {
  const isAdmin = await checkIsAdmin(req);
  if (!isAdmin) {
    throw new AppError("Unauthorized", 401);
  }

  const arTypes = ["ar_open", "ar_camera_open", "ar_launch", "ar_snapshot"];
  const counts = await prisma.event.groupBy({
    by: ["type"],
    where: {
      type: { in: arTypes },
    },
    _count: {
      id: true,
    },
  });

  const summary = {
    ar_open: 0,
    ar_camera_open: 0,
    ar_launch: 0,
    ar_snapshot: 0,
  };

  for (const row of counts) {
    if (row.type in summary) {
      summary[row.type] = row._count.id;
    }
  }

  return res.status(200).json(summary);
});

module.exports = {
  trackEvent,
  getArAnalyticsSummary,
};
