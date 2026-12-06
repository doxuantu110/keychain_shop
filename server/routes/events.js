const express = require("express");
const router = express.Router();
const { trackEvent, getArAnalyticsSummary } = require("../controllers/events");

router.post("/", trackEvent);
router.get("/ar-summary", getArAnalyticsSummary);

module.exports = router;
