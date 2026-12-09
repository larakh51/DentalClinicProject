const express = require("express");
const router = express.Router();
const { protect } = require("../middleWares/authMiddleware");

const {
  getAppointments,
  getDoctorAppointmentCounts,
  getDoctorApprovedTimeOff,
  createAppointment,
  updateAppointment,
  updateAppointmentStatus,
} = require("../controllers/appointmentsController");

router.get("/doctor-counts", getDoctorAppointmentCounts);

// Only approved date ranges are exposed; no leave reasons or request details.
router.get("/doctor-time-off/:doctorId", protect, getDoctorApprovedTimeOff);

router.get("/", getAppointments);
router.post("/", protect, createAppointment);
router.put("/:id", protect, updateAppointment);

router.patch("/:id/status", protect, updateAppointmentStatus);

module.exports = router;
