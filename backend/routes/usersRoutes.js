const express = require("express");
const router = express.Router();

const {
  getUsers,
  getDoctors,
  getPatientByIdNumber,
  getPatientsForDoctor,
  createEmployee,
  getUserById,
  updateUser,
  changePassword,
  deleteUser,
} = require("../controllers/usersController");

const { protect, allowRoles } = require("../middleWares/authMiddleware");

router.get("/", protect, allowRoles("manager"), getUsers);
router.get("/doctors", getDoctors);

router.get(
  "/patient-by-id-number/:idNumber",
  protect,
  allowRoles("manager", "doctor"),
  getPatientByIdNumber,
);

router.get(
  "/patients",
  protect,
  allowRoles("doctor", "manager"),
  getPatientsForDoctor,
);
router.post("/employees", protect, allowRoles("manager"), createEmployee);

router.put("/:id/password", protect, changePassword);

router.get("/:id", protect, getUserById);
router.put("/:id", protect, updateUser);
router.delete("/:id", protect, deleteUser);

module.exports = router;
