const express = require('express');
const {
  getAllBuildings,
  getBuildingFloors,
  updateBuilding,
} = require('../controllers/buildingController');

const router = express.Router();

router.get('/', getAllBuildings);
router.get('/:id/floors', getBuildingFloors);
router.put('/:id', updateBuilding);

module.exports = router;
