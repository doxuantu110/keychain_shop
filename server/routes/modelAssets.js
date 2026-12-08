const express = require("express");
const router = express.Router();
const { uploadModelAsset } = require("../controllers/modelAssets");

router.post("/", uploadModelAsset);

module.exports = router;
