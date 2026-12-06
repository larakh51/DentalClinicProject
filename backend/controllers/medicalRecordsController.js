const pool = require("../database/db");
const { randomBytes } = require("crypto");

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const LIST_FIELDS = ["allergies", "conditions", "medications"];

// A JSON null means not recorded; [] means explicitly reported as none.
// JSON.stringify(null) stores the JSON text "null", not SQL NULL.
const normalizeList = (value) => {
  if (value === null) return null;
  if (
    !Array.isArray(value) ||
    value.length > 100 ||
    value.some(
      (item) => typeof item !== "string" || !item.trim() || item.length > 500,
    )
  ) {
    throw new Error(
      "Expected a list of up to 100 non-empty text items (500 characters each), or null",
    );
  }
  return [...new Set(value.map((item) => item.trim()))];
};

const parseStoredList = (value) =>
  normalizeList(typeof value === "string" ? JSON.parse(value) : value);

const serializeRecord = (row) => {
  if (!row) return null;
  return {
    ...row,
    allergies: parseStoredList(row.allergies),
    conditions: parseStoredList(row.conditions),
    medications: parseStoredList(row.medications),
  };
};

// A doctor may access the medical record only when linked to this patient
// through at least one non-cancelled appointment. Managers retain read access.
const checkAccess = async (req, res, write = false) => {
  const { patientId } = req.params;
  const actor = req.user;
  if (
    !actor ||
    (write && actor.role !== "doctor") ||
    !["patient", "doctor", "manager"].includes(actor.role) ||
    (actor.role === "patient" && actor.id !== patientId)
  ) {
    res.status(403).json({ message: "Access denied" });
    return false;
  }
  if (actor.role === "doctor") {
    const [links] = await pool.query(
      `SELECT id FROM appointments
       WHERE patient_id = ? AND doctor_id = ? AND status <> 'cancelled'
       LIMIT 1`,
      [patientId, actor.id],
    );
    if (!links.length) {
      res.status(403).json({
        message: "Access denied: patient is not assigned to this doctor",
      });
      return false;
    }
  }
  const [patients] = await pool.query(
    "SELECT id FROM users WHERE id = ? AND role = 'patient' LIMIT 1",
    [patientId],
  );
  if (!patients.length) {
    res.status(404).json({ message: "Patient not found" });
    return false;
  }
  return true;
};

const getMedicalRecordByPatient = async (req, res) => {
  try {
    if (!(await checkAccess(req, res))) return;
    const { patientId } = req.params;
    const [records] = await pool.query(
      "SELECT * FROM medical_records WHERE patient_id = ?",
      [patientId],
    );
    const [treatments] = await pool.query(
      `SELECT * FROM treatments WHERE patient_id = ? ORDER BY date DESC`,
      [patientId],
    );
    res.json({ medicalRecord: serializeRecord(records[0]), treatments });
  } catch (error) {
    console.error("GET MEDICAL RECORD ERROR:", error);
    res.status(500).json({ message: "Failed to get medical record" });
  }
};

const createOrUpdateMedicalRecord = async (req, res) => {
  try {
    if (!(await checkAccess(req, res, true))) return;
    const { patientId } = req.params;
    const body = req.body || {};
    const { bloodType, notes } = body;
    // This form sends all five fields explicitly, so a missing field cannot
    // accidentally erase existing medical information.
    if (bloodType !== null && !BLOOD_TYPES.includes(bloodType)) {
      return res.status(400).json({ message: "Invalid blood type" });
    }
    if (notes !== null && (typeof notes !== "string" || notes.length > 10000)) {
      return res.status(400).json({ message: "Invalid medical notes" });
    }
    let lists;
    try {
      lists = LIST_FIELDS.map((field) => normalizeList(body[field]));
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }
    const id = "mr" + randomBytes(9).toString("hex");
    const [result] = await pool.query(
      `INSERT INTO medical_records
       (id, patient_id, allergies, conditions, medications, blood_type, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         allergies = VALUES(allergies), conditions = VALUES(conditions),
         medications = VALUES(medications), blood_type = VALUES(blood_type),
         notes = VALUES(notes)`,
      [
        id,
        patientId,
        ...lists.map((list) => JSON.stringify(list)),
        bloodType,
        notes === null ? null : notes.trim() || null,
      ],
    );
    const [records] = await pool.query(
      "SELECT * FROM medical_records WHERE patient_id = ?",
      [patientId],
    );
    return res.status(result.affectedRows === 1 ? 201 : 200).json({
      message: "Medical record saved successfully",
      medicalRecord: serializeRecord(records[0]),
    });
  } catch (error) {
    console.error("SAVE MEDICAL RECORD ERROR:", error);
    res.status(500).json({ message: "Failed to save medical record" });
  }
};

module.exports = { getMedicalRecordByPatient, createOrUpdateMedicalRecord };
