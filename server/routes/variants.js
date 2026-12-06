const express = require("express");
const router = express.Router();
const {
  getVariantsByProductId,
  getVariantById,
  checkVariantStock,
  createVariant,
  deleteVariant,
} = require("../controllers/variants");

router.post("/", createVariant);
router.get("/product/:productId", getVariantsByProductId);
router.post("/check-stock", checkVariantStock);
router.get("/:id", getVariantById);
router.delete("/:id", deleteVariant);

module.exports = router;

