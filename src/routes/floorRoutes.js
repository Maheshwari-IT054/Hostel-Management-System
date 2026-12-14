const express = require('express');
const { updateFloor } = require('../controllers/buildingController');

const router = express.Router();

router.put('/:id', updateFloor);

module.exports = router;
