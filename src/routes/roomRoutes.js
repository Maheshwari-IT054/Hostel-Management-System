const express = require('express');
const { getAllRooms, updateRoom } = require('../controllers/roomController');

const router = express.Router();

router.get('/', getAllRooms);
router.put('/:id', updateRoom);

module.exports = router;
