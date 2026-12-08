const express = require("express");
const path = require('path');
// Load env from server/.env then fallback to project root .env
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const fileUpload = require("express-fileupload");
const productsRouter = require("./routes/products");
const productImagesRouter = require("./routes/productImages");
const categoryRouter = require("./routes/category");
const searchRouter = require("./routes/search");
const mainImageRouter = require("./routes/mainImages");
const customerImagesRouter = require("./routes/customerImages");
const userRouter = require("./routes/users");
const orderRouter = require("./routes/customer_orders");
const adminOrdersRouter = require("./routes/admin_orders");
const paymentsRouter = require("./routes/payments");
const slugRouter = require("./routes/slugs");
const variantsRouter = require("./routes/variants");
const orderProductRouter = require('./routes/customer_order_product');
// const wishlistRouter = require('./routes/wishlist');
const notificationsRouter = require('./routes/notifications');
const merchantRouter = require('./routes/merchant'); // Add this line
const bulkUploadRouter = require('./routes/bulkUpload');
const eventsRouter = require('./routes/events');
const modelAssetsRouter = require('./routes/modelAssets');
const shippingConfigRouter = require('./routes/shippingConfig');
var cors = require("cors");

// Import logging middleware
const { 
  addRequestId, 
  requestLogger, 
  errorLogger, 
  securityLogger 
} = require('./middleware/requestLogger');

// Import rate limiting middleware
const {
  generalLimiter,
  authLimiter,
  registerLimiter,
  userManagementLimiter,
  uploadLimiter,
  searchLimiter,
  orderLimiter,
  lookupLimiter,
} = require('./middleware/rateLimiter');

const {
  handleServerError
} = require('./utills/errorHandler');

const app = express();

// Security Headers Middleware (Audit 8: Defense in depth)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

// Trust proxy for accurate IP addresses
app.set('trust proxy', 1);

// Add request ID to all requests
app.use(addRequestId);

// Security logging (check for suspicious patterns)
app.use(securityLogger);

// Standard request logging
app.use(requestLogger);

// Error logging (only logs 4xx and 5xx responses)
app.use(errorLogger);

const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'https://craft3d.azurewebsites.net',
  'https://craft3d-web-23520973-evfhdga2cydbdrd8.eastasia-01.azurewebsites.net',
  process.env.NEXTAUTH_URL,
  process.env.FRONTEND_URL,
].filter(Boolean); // Remove undefined values

// CORS configuration with origin validation
const corsOptions = {
  origin: function (origin, callback) {

    if (!origin) return callback(null, true);
    

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    

    if (process.env.NODE_ENV === 'development' && origin.startsWith('http://localhost:')) {
      return callback(null, true);
    }
    
    // Reject other origins
    const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
    return callback(new Error(msg), false);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: [
    "Content-Type", 
    "Authorization", 
    "Idempotency-Key", 
    "idempotency-key", 
    "x-idempotency-key", 
    "x-admin-key", 
    "x-admin-token", 
    "x-user-email", 
    "x-user-id",
    "x-secret-key",
    "X-Secret-Key",
    "x-sepay-signature"
  ],
  credentials: true, // Allow cookies and authorization headers
};

// Apply general rate limiting to all routes
app.use(generalLimiter);

app.use(express.json());
app.use(cors(corsOptions));
app.use(fileUpload());

// Apply specific rate limiters to different route groups
app.use("/api/users", userManagementLimiter);
app.use("/api/search", searchLimiter);
app.use("/api/orders/lookup", lookupLimiter);
app.use("/api/orders", orderLimiter);
app.use("/api/order-product", orderLimiter);
app.use("/api/images", uploadLimiter);
app.use("/api/main-image", uploadLimiter);
app.use("/api/model-assets", uploadLimiter);
// app.use("/api/wishlist", wishlistLimiter);
// app.use("/api/products", productLimiter);
// app.use("/api/merchants", productLimiter);
app.use("/api/bulk-upload", uploadLimiter);

// Apply stricter rate limiting to authentication-related routes
app.use("/api/users/email", authLimiter); // For login attempts via email lookup 

// Apply admin rate limiting to admin routes


app.use("/api/products", productsRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/images", productImagesRouter);
app.use("/api/main-image", mainImageRouter);
app.use("/api/customer-images", customerImagesRouter);
app.use("/api/users", userRouter);
app.use("/api/search", searchRouter);
app.use("/api/orders", orderRouter);
app.use("/api/admin/orders", adminOrdersRouter);
app.use("/api/admin/products", productsRouter);
app.use("/api/admin/images", productImagesRouter);
app.use("/api/admin/categories", categoryRouter);
app.use("/api/admin/merchants", merchantRouter);
app.use("/api/admin/users", userRouter);
app.use("/api/admin/variants", variantsRouter);
app.use("/api/admin/bulk-upload", bulkUploadRouter);
app.use("/api/payments", paymentsRouter);
app.use('/api/order-product', orderProductRouter);
app.use("/api/slugs", slugRouter);
app.use("/api/variants", variantsRouter);
// app.use("/api/wishlist", wishlistRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/merchants", merchantRouter); 
app.use("/api/bulk-upload", bulkUploadRouter);
app.use("/api/events", eventsRouter);
app.use("/api/model-assets", modelAssetsRouter);
app.use("/api/shipping-config", shippingConfigRouter);
app.use("/api/admin/shipping-config", shippingConfigRouter);

// Health check endpoint (no rate limiting)
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    rateLimiting: 'enabled',
    requestId: req.reqId
  });
});

// Rate limit info endpoint
app.get('/rate-limit-info', (req, res) => {
  res.status(200).json({
    general: '100 requests per 15 minutes',
    auth: '5 login attempts per 15 minutes',
    register: '3 registrations per hour',
    upload: '10 uploads per 15 minutes',
    search: '30 searches per minute',
    orders: '15 order operations per 15 minutes',
    wishlist: '20 operations per 5 minutes',
    products: '60 requests per minute',
    requestId: req.reqId
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    requestId: req.reqId
  });
});

// Global error handler
app.use((err, req, res, next) => {
  handleServerError(err, res, `${req.method} ${req.path}`);
});

const PORT = process.env.PORT || 3001;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log('Rate limiting and request logging enabled for all endpoints');
    console.log('Logs are being written to server/logs/ directory');
  });
}

module.exports = app;
