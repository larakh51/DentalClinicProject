const express = require("express");
const router = express.Router();

const {
  getMyAvailability,
  updateMyAvailability,
  getMyTimeOff,
  createTimeOffRequest,
  getAllTimeOffRequests,
  updateTimeOffStatus,
  getDoctorWeeklyAvailability,
} = require("../controllers/availabilityController");

const { protect, allowRoles } = require("../middleWares/authMiddleware");

router.get("/me", protect, allowRoles("doctor"), getMyAvailability);
router.put("/me", protect, allowRoles("doctor"), updateMyAvailability);

router.get("/time-off", protect, allowRoles("doctor"), getMyTimeOff);
router.post("/time-off", protect, allowRoles("doctor"), createTimeOffRequest);

// Time Off Requests - manager only.
router.get(
  "/manager/time-off",
  protect,
  allowRoles("manager"),
  getAllTimeOffRequests,
);
router.patch(
  "/manager/time-off/:id/status",
  protect,
  allowRoles("manager"),
  updateTimeOffStatus,
);

// Only working days/hours are exposed to authenticated clinic users.
router.get(
  "/doctor/:doctorId/weekly",
  protect,
  allowRoles("patient", "doctor", "manager"),
  getDoctorWeeklyAvailability,
);

module.exports = router;
