const pool = require("../database/db");
const {
  sendAppointmentRequestEmail,
  sendAppointmentConfirmationEmail,
  sendAppointmentCancellationEmail,
} = require("../services/emailService");
const {
  AppointmentStatusError,
  authorizeStatusChange,
  changeAppointmentStatus,
} = require("../services/appointmentStatusService");

const { getDoctorWeeklySchedule } = require("./availabilityController");

let hebcalModulePromise;

const getHebcalModule = () => {
  if (!hebcalModulePromise) {
    hebcalModulePromise = import("@hebcal/core");
  }

  return hebcalModulePromise;
};

const formatSqlDate = (date) => {
  if (!date) return "";

  if (date instanceof Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  return String(date).split("T")[0];
};

const normalizeTime = (time) => {
  if (!time) return "";

  const value = String(time);

  if (value.length === 5) {
    return `${value}:00`;
  }

  return value;
};

const isValidSqlDate = (date) => {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(date || ""));
};

const normalizeCalendarDate = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return null;
  }

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    12,
    0,
    0,
    0,
  );
};

const isClosedIsraeliHolidayEvent = (event, flags) => {
  const description = String(event.getDesc() || "").replaceAll("’", "'");

  return (
    Boolean(event.getFlags() & flags.CHAG) ||
    description === "Yom Kippur" ||
    description === "Yom HaAtzma'ut" ||
    description === "Yom HaAtzmaut"
  );
};

const isIsraeliHoliday = async (date) => {
  const normalizedDate = normalizeCalendarDate(date);

  if (!normalizedDate) {
    return false;
  }

  const { HebrewCalendar, flags } = await getHebcalModule();

  const events = HebrewCalendar.getHolidaysOnDate(normalizedDate, true) || [];

  return events.some((event) => isClosedIsraeliHolidayEvent(event, flags));
};

const isIsraeliHolidayEve = async (date) => {
  const normalizedDate = normalizeCalendarDate(date);

  if (!normalizedDate) {
    return false;
  }

  const nextDate = new Date(normalizedDate);
  nextDate.setDate(nextDate.getDate() + 1);

  return isIsraeliHoliday(nextDate);
};

const getClinicClosingTimeForDate = async (date) => {
  const normalizedDate = normalizeCalendarDate(date);

  if (!normalizedDate) {
    return "19:00:00";
  }

  const isFriday = normalizedDate.getDay() === 5;
  const isHolidayEve = await isIsraeliHolidayEve(normalizedDate);

  if (isFriday || isHolidayEve) {
    return "14:00:00";
  }

  return "19:00:00";
};

const sendAppointmentNotification = async ({
  status,
  patientId,
  patientName,
  doctorName,
  date,
  time,
  treatmentType,
}) => {
  const [settingRows] = await pool.query(
    `SELECT setting_key, setting_value
     FROM clinic_settings
     WHERE setting_key IN ('email_notifications', 'clinic_name')`,
  );

  const settings = {};

  settingRows.forEach((row) => {
    settings[row.setting_key] = row.setting_value;
  });

  if (String(settings.email_notifications || "0") !== "1") {
    return;
  }

  const [patients] = await pool.query(
    `SELECT email, first_name, last_name
     FROM users
     WHERE id = ?
       AND role = 'patient'
     LIMIT 1`,
    [patientId],
  );

  if (patients.length === 0 || !patients[0].email) {
    return;
  }

  const patient = patients[0];

  const finalPatientName =
    `${patient.first_name || ""} ${patient.last_name || ""}`.trim() ||
    patientName ||
    "Patient";

  const clinicName = settings.clinic_name || "Dental Clinic";

  const formattedDate = formatSqlDate(date);
  const [year, month, day] = formattedDate.split("-");

  const displayDate =
    year && month && day ? `${day}/${month}/${year}` : formattedDate;

  const displayTime = normalizeTime(time).slice(0, 5);

  const sendNotification = {
    scheduled: sendAppointmentRequestEmail,
    confirmed: sendAppointmentConfirmationEmail,
    cancelled: sendAppointmentCancellationEmail,
  }[status];
  if (!sendNotification) return;

  await sendNotification({
    to: patient.email,
    clinicName,
    patientName: finalPatientName,
    doctorName,
    treatmentType,
    date: displayDate,
    time: displayTime,
  });
};

// Notifications are attempted only after the database operation succeeds.
// An SMTP/settings failure must not turn a saved appointment into an API error.
const notifyAppointmentSafely = async (status, details) => {
  try {
    await sendAppointmentNotification({ status, ...details });
  } catch (error) {
    console.error("APPOINTMENT EMAIL ERROR:", status, error.message);
  }
};

const notifyStatusTransition = async (previousStatus, status, details) => {
  if (
    (previousStatus === "scheduled" && status === "confirmed") ||
    (["scheduled", "confirmed"].includes(previousStatus) &&
      status === "cancelled")
  ) {
    await notifyAppointmentSafely(status, details);
  }
};

const getDoctorAppointmentCounts = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         doctor_id,
         COUNT(*) AS total_appointments
       FROM appointments
       WHERE doctor_id IS NOT NULL
       GROUP BY doctor_id`,
    );

    const appointmentCounts = {};

    rows.forEach((row) => {
      appointmentCounts[row.doctor_id] = Number(row.total_appointments || 0);
    });

    res.json(appointmentCounts);
  } catch (error) {
    console.error("GET DOCTOR APPOINTMENT COUNTS ERROR:", error);

    res.status(500).json({
      message: "Failed to get doctor appointment counts",
      error: error.sqlMessage || error.message,
    });
  }
};

const getAppointments = async (req, res) => {
  try {
    const { doctorId, patientId, date, fromDate, toDate } = req.query;

    if (date && !isValidSqlDate(date)) {
      return res.status(400).json({
        message: "Invalid date format",
      });
    }

    if (fromDate && !isValidSqlDate(fromDate)) {
      return res.status(400).json({
        message: "Invalid fromDate format",
      });
    }

    if (toDate && !isValidSqlDate(toDate)) {
      return res.status(400).json({
        message: "Invalid toDate format",
      });
    }

    if (fromDate && toDate && fromDate > toDate) {
      return res.status(400).json({
        message: "fromDate must be before toDate",
      });
    }

    let sql = `
      SELECT
        a.id,
        a.patient_id,
        a.doctor_id,
        a.date,
        a.time,
        a.end_time,
        a.duration_minutes,
        a.treatment_type_id,
        a.treatment_type,
        a.status,
        a.notes,

        COALESCE(
          a.patient_name,
          CONCAT(patient.first_name, ' ', patient.last_name)
        ) AS patient_name,

        COALESCE(
          a.doctor_name,
          CONCAT('Dr. ', doctor.first_name, ' ', doctor.last_name)
        ) AS doctor_name

      FROM appointments a
      LEFT JOIN users patient
        ON a.patient_id = patient.id
      LEFT JOIN users doctor
        ON a.doctor_id = doctor.id
      WHERE 1=1
    `;

    const params = [];

    if (doctorId) {
      sql += " AND a.doctor_id = ?";
      params.push(doctorId);
    }

    if (patientId) {
      sql += " AND a.patient_id = ?";
      params.push(patientId);
    }

    if (date) {
      sql += " AND a.date = ?";
      params.push(date);
    }

    if (fromDate) {
      sql += " AND a.date >= ?";
      params.push(fromDate);
    }

    if (toDate) {
      sql += " AND a.date <= ?";
      params.push(toDate);
    }

    sql += " ORDER BY a.date DESC, a.time DESC";

    const [appointments] = await pool.query(sql, params);

    res.json(appointments);
  } catch (error) {
    console.error("GET APPOINTMENTS ERROR:", error);

    res.status(500).json({
      message: "Failed to get appointments",
      error: error.sqlMessage || error.message,
    });
  }
};

// Approved time off: return only the dates needed by the booking calendar.
const getDoctorApprovedTimeOff = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const [ranges] = await pool.query(
      `SELECT DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
              DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date
       FROM doctor_time_off
       WHERE doctor_id = ? AND status = 'approved'
       ORDER BY start_date ASC`,
      [doctorId],
    );

    res.json(ranges);
  } catch (error) {
    console.error("GET APPROVED TIME OFF ERROR:", error);
    res.status(500).json({ message: "Failed to load doctor availability" });
  }
};

const isDoctorOnApprovedTimeOff = async (doctorId, date) => {
  const [requests] = await pool.query(
    `SELECT id
     FROM doctor_time_off
     WHERE doctor_id = ?
       AND status = 'approved'
       AND ? BETWEEN start_date AND end_date
     LIMIT 1`,
    [doctorId, date],
  );

  return requests.length > 0;
};

// Weekly schedule is an additional restriction; clinic rules still apply.
const WEEK_DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const weeklyTimeToSeconds = (time) => {
  const match = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(String(time || ""));
  if (!match || Number(match[1]) > 23) return NaN;
  return (
    Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] || 0)
  );
};

const getWeeklyAvailabilityError = async (
  doctorId,
  date,
  startTime,
  endTime,
) => {
  const schedule = await getDoctorWeeklySchedule(doctorId);
  const dayName = WEEK_DAY_NAMES[new Date(`${date}T12:00:00`).getDay()];
  const day = schedule.find((row) => row.day_name === dayName);

  if (!day || Number(day.is_active) !== 1) {
    return "The selected doctor does not work on this day";
  }

  const opening = weeklyTimeToSeconds(day.opening_time);
  const closing = weeklyTimeToSeconds(day.closing_time);
  const start = weeklyTimeToSeconds(startTime);
  const end = weeklyTimeToSeconds(endTime);

  if (
    ![opening, closing, start, end].every(Number.isFinite) ||
    closing <= opening ||
    end <= start ||
    start < opening ||
    end > closing
  ) {
    return `The appointment must be within the doctor's working hours (${String(day.opening_time || "").slice(0, 5)} - ${String(day.closing_time || "").slice(0, 5)})`;
  }

  return null;
};

const createAppointment = async (req, res) => {
  try {
    const {
      patientId,
      patientName,
      doctorId,
      doctorName,
      date,
      time,
      treatmentTypeId,
      treatmentType,
      notes,
    } = req.body;

    if (!patientId || !doctorId || !date || !time) {
      return res.status(400).json({
        message: "Missing required fields",
      });
    }

    const actor = req.user;
    if (
      !actor ||
      !(
        actor.role === "manager" ||
        (actor.role === "patient" && actor.id === patientId) ||
        (actor.role === "doctor" && actor.id === doctorId)
      )
    ) {
      return res
        .status(403)
        .json({ message: "You cannot book this appointment" });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const appointmentDate = new Date(`${date}T00:00:00`);
    appointmentDate.setHours(0, 0, 0, 0);

    if (Number.isNaN(appointmentDate.getTime()) || appointmentDate <= today) {
      return res.status(400).json({
        message: "Appointments cannot be booked for the same day",
      });
    }

    if (appointmentDate.getDay() === 6) {
      return res.status(400).json({
        message: "The clinic is closed on Saturday",
      });
    }

    if (await isIsraeliHoliday(appointmentDate)) {
      return res.status(400).json({
        message: "The clinic is closed on this holiday",
      });
    }

    let finalTreatmentType = treatmentType || null;
    let durationMinutes = 30;
    let finalTreatmentTypeId = treatmentTypeId || null;
    let bookedPrice = null;

    if (treatmentTypeId) {
      const [types] = await pool.query(
        `SELECT id, name, duration_minutes, price
         FROM treatment_types
         WHERE id = ?
           AND status = 'active'`,
        [treatmentTypeId],
      );

      if (types.length === 0) {
        return res.status(400).json({
          message: "Invalid treatment type",
        });
      }

      finalTreatmentType = types[0].name;
      durationMinutes = Number(types[0].duration_minutes || 30);
      finalTreatmentTypeId = types[0].id;
      bookedPrice = Number(types[0].price || 0);
    }

    if (!finalTreatmentType) {
      return res.status(400).json({
        message: "Treatment type is required",
      });
    }

    const [vatSettings] = await pool.query(
      `SELECT setting_value
       FROM clinic_settings
       WHERE setting_key = 'vat_percentage'
       LIMIT 1`,
    );

    const currentVatPercentage = Number(vatSettings[0]?.setting_value ?? 18);

    const bookedVatPercentage = Number.isFinite(currentVatPercentage)
      ? currentVatPercentage
      : 18;

    const [[endResult]] = await pool.query(
      `SELECT ADDTIME(
         ?,
         SEC_TO_TIME(? * 60)
       ) AS endTime`,
      [time, durationMinutes],
    );

    const endTime = endResult.endTime;

    const clinicClosingTime =
      await getClinicClosingTimeForDate(appointmentDate);

    if (String(endTime).slice(0, 8) > clinicClosingTime) {
      return res.status(400).json({
        message: `The appointment must end before the clinic closes at ${clinicClosingTime.slice(
          0,
          5,
        )}`,
      });
    }

    const [conflicts] = await pool.query(
      `SELECT id, time, end_time
       FROM appointments
       WHERE doctor_id = ?
         AND date = ?
         AND status != 'cancelled'
         AND time < ?
         AND COALESCE(
           end_time,
           ADDTIME(
             time,
             SEC_TO_TIME(
               COALESCE(duration_minutes, 30) * 60
             )
           )
         ) > ?`,
      [doctorId, date, endTime, time],
    );

    if (conflicts.length > 0) {
      return res.status(409).json({
        message: "This doctor is not available during the selected time",
      });
    }

    // Recheck approved leave on the server, even if the calendar is stale.
    if (await isDoctorOnApprovedTimeOff(doctorId, date)) {
      return res.status(409).json({
        code: "DOCTOR_ON_TIME_OFF",
        message: "The selected doctor is on approved time off on this date",
      });
    }

    const weeklyError = await getWeeklyAvailabilityError(
      doctorId,
      date,
      time,
      endTime,
    );
    if (weeklyError) {
      return res.status(409).json({
        code: "DOCTOR_WEEKLY_UNAVAILABLE",
        message: weeklyError,
      });
    }

    const id = `a${Date.now()}`;

    await pool.query(
      `INSERT INTO appointments
       (
         id,
         patient_id,
         patient_name,
         doctor_id,
         doctor_name,
         date,
         time,
         end_time,
         duration_minutes,
         treatment_type_id,
         treatment_type,
         booked_price,
         booked_vat_percentage,
         status,
         notes
       )
       VALUES (
         ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
         'scheduled',
         ?
       )`,
      [
        id,
        patientId,
        patientName || null,
        doctorId,
        doctorName || null,
        date,
        time,
        endTime,
        durationMinutes,
        finalTreatmentTypeId,
        finalTreatmentType,
        bookedPrice,
        bookedVatPercentage,
        notes || null,
      ],
    );

    await notifyAppointmentSafely("scheduled", {
      patientId,
      patientName,
      doctorName,
      date,
      time,
      treatmentType: finalTreatmentType,
    });

    res.status(201).json({
      message: "Appointment created successfully",
      id,
    });
  } catch (error) {
    console.error("CREATE APPOINTMENT ERROR:", error);

    res.status(500).json({
      message: "Failed to create appointment",
      error: error.sqlMessage || error.message,
    });
  }
};

const updateAppointment = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      date,
      time,
      treatment_type,
      treatmentType,
      treatmentTypeId,
      status,
      notes,
    } = req.body;

    const [appointments] = await pool.query(
      "SELECT * FROM appointments WHERE id = ?",
      [id],
    );

    if (appointments.length === 0) {
      return res.status(404).json({
        message: "Appointment not found",
      });
    }

    const appointment = appointments[0];

    // PUT edits appointment details, so only staff may use it.
    if (!req.user || !["doctor", "manager"].includes(req.user.role)) {
      return res
        .status(403)
        .json({ message: "You cannot edit this appointment" });
    }
    authorizeStatusChange(req.user, appointment, status || appointment.status);

    const finalDate = date
      ? formatSqlDate(date)
      : formatSqlDate(appointment.date);

    const finalTime = time
      ? normalizeTime(time)
      : normalizeTime(appointment.time);

    let finalTreatmentType =
      treatmentType !== undefined
        ? treatmentType
        : treatment_type !== undefined
          ? treatment_type
          : appointment.treatment_type;

    let finalTreatmentTypeId =
      treatmentTypeId !== undefined
        ? treatmentTypeId
        : appointment.treatment_type_id;

    let durationMinutes = Number(appointment.duration_minutes || 30);

    if (finalTreatmentTypeId) {
      const [types] = await pool.query(
        `SELECT id, name, duration_minutes
         FROM treatment_types
         WHERE id = ?`,
        [finalTreatmentTypeId],
      );

      if (types.length > 0) {
        finalTreatmentType = types[0].name;

        durationMinutes = Number(types[0].duration_minutes || 30);

        finalTreatmentTypeId = types[0].id;
      }
    }

    const [[endResult]] = await pool.query(
      `SELECT ADDTIME(
         ?,
         SEC_TO_TIME(? * 60)
       ) AS endTime`,
      [finalTime, durationMinutes],
    );

    const endTime = endResult.endTime;

    const finalStatus = status || appointment.status || "scheduled";

    const allowedStatuses = [
      "scheduled",
      "completed",
      "cancelled",
      "confirmed",
    ];

    if (!allowedStatuses.includes(finalStatus)) {
      return res.status(400).json({
        message: "Invalid appointment status",
      });
    }

    const finalAppointmentDate = new Date(`${finalDate}T00:00:00`);

    if (finalStatus !== "cancelled" && finalAppointmentDate.getDay() === 6) {
      return res.status(400).json({
        message: "The clinic is closed on Saturday",
      });
    }

    if (
      finalStatus !== "cancelled" &&
      (await isIsraeliHoliday(finalAppointmentDate))
    ) {
      return res.status(400).json({
        message: "The clinic is closed on this holiday",
      });
    }

    if (finalStatus !== "cancelled") {
      const clinicClosingTime =
        await getClinicClosingTimeForDate(finalAppointmentDate);

      if (String(endTime).slice(0, 8) > clinicClosingTime) {
        return res.status(400).json({
          message: `The appointment must end before the clinic closes at ${clinicClosingTime.slice(
            0,
            5,
          )}`,
        });
      }
    }

    if (finalStatus === "completed") {
      const [[completionCheck]] = await pool.query(
        `SELECT TIMESTAMP(?, ?) <= NOW() AS can_complete`,
        [finalDate, finalTime],
      );

      if (!Number(completionCheck.can_complete)) {
        return res.status(400).json({
          message:
            "The appointment cannot be completed before its scheduled date and time",
        });
      }
    }

    if (finalStatus !== "cancelled") {
      const [conflicts] = await pool.query(
        `SELECT id, time, end_time
         FROM appointments
         WHERE doctor_id = ?
           AND date = ?
           AND id != ?
           AND status != 'cancelled'
           AND time < ?
           AND COALESCE(
             end_time,
             ADDTIME(
               time,
               SEC_TO_TIME(
                 COALESCE(duration_minutes, 30) * 60
               )
             )
           ) > ?`,
        [appointment.doctor_id, finalDate, id, endTime, finalTime],
      );

      if (conflicts.length > 0) {
        return res.status(409).json({
          message: "This doctor is not available during the selected time",
        });
      }
    }

    const isDurationChanging =
      durationMinutes !== Number(appointment.duration_minutes || 30);

    // Block rescheduling/reactivation into approved leave, but keep existing
    // appointments editable and do not prevent cancellation or completion.
    const isActiveStatus = ["scheduled", "confirmed"].includes(finalStatus);
    const isRescheduling =
      finalDate !== formatSqlDate(appointment.date) ||
      finalTime !== normalizeTime(appointment.time);
    const isReactivating = !["scheduled", "confirmed"].includes(
      appointment.status,
    );

    if (
      isActiveStatus &&
      (isRescheduling || isReactivating || isDurationChanging) &&
      (await isDoctorOnApprovedTimeOff(appointment.doctor_id, finalDate))
    ) {
      return res.status(409).json({
        code: "DOCTOR_ON_TIME_OFF",
        message: "The selected doctor is on approved time off on this date",
      });
    }

    // Preserve existing appointments, but validate moves, reactivations and
    // changes in duration that would occupy a different time range.
    if (
      isActiveStatus &&
      (isRescheduling || isReactivating || isDurationChanging)
    ) {
      const weeklyError = await getWeeklyAvailabilityError(
        appointment.doctor_id,
        finalDate,
        finalTime,
        endTime,
      );
      if (weeklyError) {
        return res.status(409).json({
          code: "DOCTOR_WEEKLY_UNAVAILABLE",
          message: weeklyError,
        });
      }
    }

    const [updateResult] = await pool.query(
      `UPDATE appointments
       SET date = ?,
           time = ?,
           end_time = ?,
           duration_minutes = ?,
           treatment_type_id = ?,
           treatment_type = ?,
           status = ?,
           notes = ?
       WHERE id = ? AND status = ?`,
      [
        finalDate,
        finalTime,
        endTime,
        durationMinutes,
        finalTreatmentTypeId || null,
        finalTreatmentType || null,
        finalStatus,
        notes !== undefined ? notes || null : appointment.notes,
        id,
        appointment.status,
      ],
    );

    if (updateResult.affectedRows === 0 && finalStatus !== appointment.status) {
      return res.status(409).json({
        message: "Appointment status changed. Please refresh and try again.",
      });
    }
    // Some SQL drivers report zero affected rows for an unchanged edit.
    // Never send a notification for a failed conditional update.
    if (updateResult.affectedRows > 0) {
      await notifyStatusTransition(appointment.status, finalStatus, {
        patientId: appointment.patient_id,
        patientName: appointment.patient_name,
        doctorName: appointment.doctor_name,
        date: finalDate,
        time: finalTime,
        treatmentType: finalTreatmentType,
      });
    } else {
      const [currentRows] = await pool.query(
        "SELECT status FROM appointments WHERE id = ?",
        [id],
      );
      if (currentRows[0]?.status !== finalStatus) {
        return res.status(409).json({
          message: "Appointment status changed. Please refresh and try again.",
        });
      }
    }

    res.json({
      message: "Appointment updated successfully",
    });
  } catch (error) {
    if (error instanceof AppointmentStatusError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("UPDATE APPOINTMENT ERROR:", error);

    res.status(500).json({
      message: "Failed to update appointment",
      error: error.sqlMessage || error.message,
    });
  }
};

const updateAppointmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (status === "completed") {
      const [appointments] = await pool.query(
        `SELECT
           id,
           TIMESTAMP(date, time) <= NOW() AS can_complete
         FROM appointments
         WHERE id = ?`,
        [id],
      );

      if (appointments.length === 0) {
        return res.status(404).json({
          message: "Appointment not found",
        });
      }

      if (!Number(appointments[0].can_complete)) {
        return res.status(400).json({
          message:
            "The appointment cannot be completed before its scheduled date and time",
        });
      }
    }

    const result = await changeAppointmentStatus({
      database: pool,
      appointmentId: id,
      nextStatus: status,
      actor: req.user,
    });

    if (result.transition) {
      const { previousStatus, details } = result.transition;
      await notifyStatusTransition(previousStatus, result.status, details);
    }

    return res.json({
      message: "Appointment status updated successfully",
      appointment: { id: result.id, status: result.status },
    });
  } catch (error) {
    if (error instanceof AppointmentStatusError) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error("UPDATE APPOINTMENT STATUS ERROR:", error);

    return res.status(500).json({
      message: "Failed to update appointment status",
    });
  }
};

module.exports = {
  getAppointments,
  getDoctorAppointmentCounts,
  getDoctorApprovedTimeOff,
  createAppointment,
  updateAppointment,
  updateAppointmentStatus,
};
