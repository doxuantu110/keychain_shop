const express = require("express");
const router = express.Router();
const { requireInternalUser } = require("../middleware/auth");
const { uploadLimiter } = require("../middleware/rateLimiter");
const {
  uploadCustomerImage,
  streamCustomerImage,
} = require("../controllers/customerImages");

router.post("/", uploadLimiter, requireInternalUser, uploadCustomerImage);
router.get("/stream", requireInternalUser, streamCustomerImage);

module.exports = router;
