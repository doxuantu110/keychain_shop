const express = require("express");
const router = express.Router();
const { asyncHandler, AppError } = require("../utills/errorHandler");
const { checkIsAdmin } = require("../middleware/auth");
const {
  getShippingConfig,
  updateShippingConfig,
} = require("../services/shippingSettingsService");

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const config = await getShippingConfig();
    return res.status(200).json(config);
  })
);

router.put(
  "/",
  asyncHandler(async (req, res) => {
    const isAdmin = await checkIsAdmin(req);
    if (!isAdmin) {
      throw new AppError("Unauthorized", 401);
    }

    const { standardFee, freeShippingThreshold, useProvinceRates, innerCityFee, innerCityProvinces } =
      req.body || {};

    if (standardFee !== undefined && (isNaN(Number(standardFee)) || Number(standardFee) < 0)) {
      throw new AppError("Phí ship tiêu chuẩn không hợp lệ", 400);
    }
    if (
      freeShippingThreshold !== undefined &&
      (isNaN(Number(freeShippingThreshold)) || Number(freeShippingThreshold) < 0)
    ) {
      throw new AppError("Ngưỡng miễn phí ship không hợp lệ", 400);
    }

    const updated = await updateShippingConfig({
      standardFee,
      freeShippingThreshold,
      useProvinceRates,
      innerCityFee,
      innerCityProvinces,
    });

    return res.status(200).json(updated);
  })
);

module.exports = router;
