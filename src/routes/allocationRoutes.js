const express = require('express');
const {
  getAllocations,
  allocateStudent,
  vacateAllocation,
} = require('../controllers/allocationController');

const router = express.Router();

router.get('/', getAllocations);
router.post('/', allocateStudent);
router.post('/:id/vacate', vacateAllocation);

module.exports = router;
