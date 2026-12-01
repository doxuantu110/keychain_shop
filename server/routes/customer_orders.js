const express = require('express');

const router = express.Router();

const { requireInternalUser } = require('../middleware/auth');
const {
    getCustomerOrder,
    createCustomerOrder,
    updateCustomerOrder,
    deleteCustomerOrder,
    getAllOrders,
    lookupCustomerOrder,
    getMyOrders
  } = require('../controllers/customer_orders');

  router.route('/')
  .get(getAllOrders)
  .post(createCustomerOrder);

  // GET /api/orders/my-orders - Authenticated user's own orders
  router.get('/my-orders', requireInternalUser, getMyOrders);

  // POST /api/orders/lookup - Secure order lookup via request body (Audit 3)
  router.post('/lookup', lookupCustomerOrder);

  router.route('/:id')
  .get(getCustomerOrder)
  .put(updateCustomerOrder) 
  .delete(deleteCustomerOrder); 


  module.exports = router;