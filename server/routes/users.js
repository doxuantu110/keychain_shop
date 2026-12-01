const express = require('express');

const router = express.Router();
const { authLimiter } = require('../middleware/rateLimiter');

const {
    getUser,
    createUser,
    updateUser,
    deleteUser,
    getAllUsers, 
    getUserByEmail,
    forgotPassword,
    resetPassword
  } = require('../controllers/users');

  router.post('/forgot-password', authLimiter, forgotPassword);
  router.post('/reset-password', authLimiter, resetPassword);

  router.route('/')
  .get(getAllUsers)
  .post(createUser);

  router.route('/:id')
  .get(getUser)
  .put(updateUser) 
  .delete(deleteUser);

  router.route('/email/:email')
  .get(getUserByEmail);


  module.exports = router;