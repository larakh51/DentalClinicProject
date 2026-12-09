import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import DatePicker from "react-datepicker";
import { HebrewCalendar, flags } from "@hebcal/core";
import "react-datepicker/dist/react-datepicker.css";

import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import Sidebar from "../../components/sidebar/Sidebar";
import styles from "./bookAppointment.module.css";

const TIME_SLOTS = [
  "09:00",
  "09:10",
  "09:20",
  "09:30",
  "09:40",
  "09:50",
  "10:00",
  "10:10",
  "10:20",
  "10:30",
  "10:40",
  "10:50",
  "11:00",
  "11:10",
  "11:20",
  "11:30",
  "11:40",
  "11:50",
  "12:00",
  "12:10",
  "12:20",
  "12:30",
  "12:40",
  "12:50",
  "13:00",
  "13:10",
  "13:20",
  "13:30",
  "13:40",
  "13:50",
  "14:00",
  "14:10",
  "14:20",
  "14:30",
  "14:40",
  "14:50",
  "15:00",
  "15:10",
  "15:20",
  "15:30",
  "15:40",
  "15:50",
  "16:00",
  "16:10",
  "16:20",
  "16:30",
  "16:40",
  "16:50",
  "17:00",
  "17:10",
  "17:20",
  "17:30",
  "17:40",
  "17:50",
  "18:00",
  "18:10",
  "18:20",
  "18:30",
  "18:40",
  "18:50",
];

const CLINIC_CLOSING_TIME = "19:00";
const SHORT_DAY_CLOSING_TIME = "14:00";

const WEEK_DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const DOCTOR_INACTIVE_DAY_MESSAGE =
  "The selected doctor does not work on this day";

const weeklyTimeToSeconds = (time) => {
  const match = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(String(time || ""));
  if (!match || Number(match[1]) > 23) return NaN;
  return (
    Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] || 0)
  );
};

const DOCTOR_TIME_OFF_MESSAGE =
  "The selected doctor is on approved time off on this date";

// The API returns YYYY-MM-DD strings, so the comparisons are inclusive
// and independent of UTC/time-zone conversion.
const isDateInTimeOff = (date, ranges) =>
  Boolean(date) &&
  ranges.some((range) => date >= range.start_date && date <= range.end_date);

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

const isClosedIsraeliHolidayEvent = (event) => {
  const description = String(event.getDesc() || "").replaceAll("’", "'");

  return (
    Boolean(event.getFlags() & flags.CHAG) ||
    description === "Yom Kippur" ||
    description === "Yom HaAtzma'ut" ||
    description === "Yom HaAtzmaut"
  );
};

const isIsraeliHoliday = (date) => {
  const normalizedDate = normalizeCalendarDate(date);

  if (!normalizedDate) {
    return false;
  }

  const events = HebrewCalendar.getHolidaysOnDate(normalizedDate, true) || [];

  return events.some(isClosedIsraeliHolidayEvent);
};

const isIsraeliHolidayEve = (date) => {
  const normalizedDate = normalizeCalendarDate(date);

  if (!normalizedDate) {
    return false;
  }

  const nextDate = new Date(normalizedDate);
  nextDate.setDate(nextDate.getDate() + 1);

  return isIsraeliHoliday(nextDate);
};

function BookAppointment() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const isPatient = user?.role === "patient";
  const isManager = user?.role === "manager";
  const isDoctor = user?.role === "doctor";

  const [doctors, setDoctors] = useState([]);
  const [treatmentTypes, setTreatmentTypes] = useState([]);
  const [bookedAppointments, setBookedAppointments] = useState([]);
  const [vatPercentage, setVatPercentage] = useState("18");

  const [doctorTimeOff, setDoctorTimeOff] = useState({
    doctorId: "",
    ranges: [],
    weeklySchedule: [],
    error: "",
    ready: false,
  });
  const [timeOffReload, setTimeOffReload] = useState(0);

  const [form, setForm] = useState({
    patientIdNumber: "",
    treatmentTypeId: "",
    doctorId: "",
    date: "",
    time: "",
    notes: "",
  });

  const [loadingData, setLoadingData] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const formatLocalDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  const isDoctorTimeOffReady =
    doctorTimeOff.doctorId === form.doctorId && doctorTimeOff.ready;

  const timeOffError =
    doctorTimeOff.doctorId === form.doctorId ? doctorTimeOff.error : "";

  const isDoctorOnTimeOff = (date) =>
    isDoctorTimeOffReady && isDateInTimeOff(date, doctorTimeOff.ranges);

  const getDoctorWorkingDay = (date) => {
    if (!date || !isDoctorTimeOffReady) return null;
    const dayName = WEEK_DAY_NAMES[new Date(`${date}T12:00:00`).getDay()];
    return doctorTimeOff.weeklySchedule.find((day) => day.day_name === dayName);
  };

  const isDoctorInactiveDay = (date) => {
    if (!date || !isDoctorTimeOffReady) return false;
    const day = getDoctorWorkingDay(date);
    return !day || Number(day.is_active) !== 1;
  };

  const isTimeOffBlockingSelection =
    Boolean(form.doctorId) &&
    (!isDoctorTimeOffReady ||
      isDoctorOnTimeOff(form.date) ||
      isDoctorInactiveDay(form.date));

  const today = formatLocalDate(new Date());

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const minimumBookingDate = formatLocalDate(tomorrow);

  const selectedDoctor = isDoctor
    ? {
        id: user?.id,
        first_name: user?.firstName,
        last_name: user?.lastName,
      }
    : doctors.find((doctor) => doctor.id === form.doctorId);

  const selectedTreatment = treatmentTypes.find(
    (treatment) => treatment.id === form.treatmentTypeId,
  );

  const isPatientSelected = isPatient || Boolean(form.patientIdNumber.trim());

  const isFormComplete =
    isPatientSelected &&
    form.treatmentTypeId &&
    form.doctorId &&
    form.date &&
    form.time;

  const vatRate = Number(vatPercentage || 0);

  const selectedTotalPrice = Number(selectedTreatment?.price || 0);

  const selectedBasePrice =
    vatRate > 0 ? selectedTotalPrice / (1 + vatRate / 100) : selectedTotalPrice;

  const selectedVatAmount = selectedTotalPrice - selectedBasePrice;

  const timeToMinutes = (time) => {
    if (!time) return 0;

    const cleanTime = String(time).slice(0, 5);
    const [hours, minutes] = cleanTime.split(":").map(Number);

    return hours * 60 + minutes;
  };

  const getSelectedDate = () => {
    if (!form.date) return null;

    const [year, month, day] = form.date.split("-").map(Number);

    return new Date(year, month - 1, day, 12, 0, 0, 0);
  };

  const getSelectedDay = () => {
    return getSelectedDate()?.getDay() ?? null;
  };

  const isClinicClosedOnSelectedDate = () => {
    const selectedDate = getSelectedDate();

    return (
      getSelectedDay() === 6 ||
      Boolean(selectedDate && isIsraeliHoliday(selectedDate))
    );
  };

  const getClinicClosingTime = () => {
    const selectedDate = getSelectedDate();

    if (
      getSelectedDay() === 5 ||
      Boolean(selectedDate && isIsraeliHolidayEve(selectedDate))
    ) {
      return SHORT_DAY_CLOSING_TIME;
    }

    return CLINIC_CLOSING_TIME;
  };

  const doesSlotEndAfterClosing = (slot) => {
    if (!selectedTreatment || !form.date) return false;

    const startMinutes = timeToMinutes(slot);

    const durationMinutes = Number(selectedTreatment.duration_minutes || 30);

    const endMinutes = startMinutes + durationMinutes;
    const closingMinutes = timeToMinutes(getClinicClosingTime());

    return endMinutes > closingMinutes;
  };

  const isPastSlot = (slot) => {
    if (!form.date) return false;

    if (form.date < today) return true;

    if (form.date === today) {
      const now = new Date();

      const currentTime = now.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });

      return slot <= currentTime;
    }

    return false;
  };

  const getSlotConflict = (slot) => {
    if (!selectedTreatment) return null;

    const newStart = timeToMinutes(slot);
    const duration = Number(selectedTreatment.duration_minutes || 30);
    const newEnd = newStart + duration;

    return bookedAppointments.find((appointment) => {
      if (String(appointment.status).toLowerCase() === "cancelled") {
        return false;
      }

      const existingStart = timeToMinutes(appointment.time);

      const existingEnd = appointment.end_time
        ? timeToMinutes(appointment.end_time)
        : existingStart + Number(appointment.duration_minutes || 30);

      return existingStart < newEnd && existingEnd > newStart;
    });
  };

  const isSlotBooked = (slot) => {
    return Boolean(getSlotConflict(slot));
  };

  const isOutsideDoctorWorkingHours = (slot) => {
    if (!form.date || !selectedTreatment || !isDoctorTimeOffReady) return false;
    const day = getDoctorWorkingDay(form.date);
    if (!day || Number(day.is_active) !== 1) return true;

    const start = weeklyTimeToSeconds(slot);
    const end = start + Number(selectedTreatment.duration_minutes || 30) * 60;
    const opening = weeklyTimeToSeconds(day.opening_time);
    const closing = weeklyTimeToSeconds(day.closing_time);

    return (
      ![start, end, opening, closing].every(Number.isFinite) ||
      end <= start ||
      closing <= opening ||
      start < opening ||
      end > closing
    );
  };

  const isSlotDisabled = (slot) => {
    return (
      isTimeOffBlockingSelection ||
      isOutsideDoctorWorkingHours(slot) ||
      isClinicClosedOnSelectedDate() ||
      isPastSlot(slot) ||
      isSlotBooked(slot) ||
      doesSlotEndAfterClosing(slot)
    );
  };

  const availableTimeSlots = TIME_SLOTS.filter((slot) => !isSlotDisabled(slot));

  useEffect(() => {
    const loadData = async () => {
      setLoadingData(true);
      setError("");

      try {
        const [doctorsRes, treatmentTypesRes, vatRes] = await Promise.all([
          api.get("/users/doctors"),
          api.get("/settings/treatment-types"),
          api.get("/settings/vat"),
        ]);

        setDoctors(Array.isArray(doctorsRes.data) ? doctorsRes.data : []);

        setTreatmentTypes(
          Array.isArray(treatmentTypesRes.data) ? treatmentTypesRes.data : [],
        );

        setVatPercentage(vatRes.data?.vat_percentage || "18");
      } catch (err) {
        console.log("Failed to load booking data", err.response?.data || err);

        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Failed to load booking data",
        );

        setDoctors([]);
        setTreatmentTypes([]);
        setVatPercentage("18");
      } finally {
        setLoadingData(false);
      }
    };

    loadData();
  }, []);

  useEffect(() => {
    if (!isDoctor || !user?.id) return;

    setForm((prev) => ({
      ...prev,
      doctorId: user.id,
    }));
  }, [isDoctor, user?.id]);

  // Load approved leave and weekly working hours for the selected doctor.
  useEffect(() => {
    const doctorId = form.doctorId;
    let ignore = false;

    setDoctorTimeOff({
      doctorId,
      ranges: [],
      weeklySchedule: [],
      error: "",
      ready: false,
    });

    if (!doctorId) return;

    const loadApprovedTimeOff = async () => {
      try {
        const [res, weeklyRes] = await Promise.all([
          api.get(
            `/appointments/doctor-time-off/${encodeURIComponent(doctorId)}`,
          ),
          api.get(
            `/availability/doctor/${encodeURIComponent(doctorId)}/weekly`,
          ),
        ]);

        if (!Array.isArray(res.data) || !Array.isArray(weeklyRes.data)) {
          throw new Error("Invalid doctor availability response");
        }

        if (!ignore) {
          setDoctorTimeOff({
            doctorId,
            ranges: res.data,
            weeklySchedule: weeklyRes.data,
            error: "",
            ready: true,
          });
        }
      } catch (err) {
        if (!ignore) {
          console.log("Failed to load approved time off", err);
          setDoctorTimeOff({
            doctorId,
            ranges: [],
            weeklySchedule: [],
            error: "Failed to load doctor availability. Please retry.",
            ready: false,
          });
        }
      }
    };

    loadApprovedTimeOff();

    return () => {
      ignore = true;
    };
  }, [form.doctorId, timeOffReload]);

  useEffect(() => {
    const loadBookedAppointments = async () => {
      if (!form.doctorId || !form.date) {
        setBookedAppointments([]);
        return;
      }

      setLoadingSlots(true);

      try {
        const params = new URLSearchParams({
          doctorId: form.doctorId,
          date: form.date,
        });

        const res = await api.get(`/appointments?${params.toString()}`);

        setBookedAppointments(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        console.log(
          "Failed to load booked appointments",
          err.response?.data || err,
        );

        setBookedAppointments([]);
      } finally {
        setLoadingSlots(false);
      }
    };

    loadBookedAppointments();
  }, [form.doctorId, form.date]);

  useEffect(() => {
    if (!form.time) return;

    if (isSlotDisabled(form.time)) {
      setForm((prev) => ({
        ...prev,
        time: "",
      }));
    }
  }, [bookedAppointments, form.treatmentTypeId, form.date, doctorTimeOff]);

  const handleDateChange = (date) => {
    if (date && isDoctorOnTimeOff(formatLocalDate(date))) {
      setError(DOCTOR_TIME_OFF_MESSAGE);
      setForm((prev) => ({ ...prev, date: "", time: "" }));
      return;
    }

    if (date && isDoctorInactiveDay(formatLocalDate(date))) {
      setError(DOCTOR_INACTIVE_DAY_MESSAGE);
      setForm((prev) => ({ ...prev, date: "", time: "" }));
      return;
    }

    if (
      error === DOCTOR_TIME_OFF_MESSAGE ||
      error === DOCTOR_INACTIVE_DAY_MESSAGE
    ) {
      setError("");
    }

    if (date?.getDay() === 6) {
      return;
    }

    if (date && isIsraeliHoliday(date)) {
      return;
    }

    if (
      error === "The clinic is closed on Saturday" ||
      error === "The clinic is closed on this holiday"
    ) {
      setError("");
    }

    setForm((prev) => ({
      ...prev,
      date: date ? formatLocalDate(date) : "",
      time: "",
    }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (
      name === "doctorId" &&
      (error === DOCTOR_TIME_OFF_MESSAGE ||
        error === DOCTOR_INACTIVE_DAY_MESSAGE)
    ) {
      setError("");
    }

    if (name === "date" && isDoctorOnTimeOff(value)) {
      setError(DOCTOR_TIME_OFF_MESSAGE);
      setForm((prev) => ({ ...prev, date: "", time: "" }));
      return;
    }

    if (name === "date" && isDoctorInactiveDay(value)) {
      setError(DOCTOR_INACTIVE_DAY_MESSAGE);
      setForm((prev) => ({ ...prev, date: "", time: "" }));
      return;
    }

    if (name === "date" && value) {
      const selectedDate = new Date(`${value}T12:00:00`);
      const selectedDay = selectedDate.getDay();

      if (selectedDay === 6) {
        setError("The clinic is closed on Saturday");

        setForm((prev) => ({
          ...prev,
          date: "",
          time: "",
        }));

        return;
      }

      if (isIsraeliHoliday(selectedDate)) {
        setError("The clinic is closed on this holiday");

        setForm((prev) => ({
          ...prev,
          date: "",
          time: "",
        }));

        return;
      }

      if (
        error === "The clinic is closed on Saturday" ||
        error === "The clinic is closed on this holiday"
      ) {
        setError("");
      }
    }

    setForm((prev) => {
      const nextForm = {
        ...prev,
        [name]: value,
      };

      if (["treatmentTypeId", "doctorId", "date"].includes(name)) {
        nextForm.time = "";
      }

      return nextForm;
    });
  };

  const formatPrice = (price) => {
    const numericPrice = Number(price || 0);

    if (numericPrice <= 0) return "";

    return ` - ₪${numericPrice.toFixed(2)} including VAT`;
  };

  const getCancelPath = () => {
    if (isManager) return "/manager-appointments";
    if (isDoctor) return "/doctor-schedule";

    return "/patient-dashboard";
  };

  const getSuccessPath = () => {
    if (isManager) return "/manager-appointments";
    if (isDoctor) return "/doctor-schedule";

    return "/my-appointments";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!user?.id) {
      setError("You must be logged in to book an appointment");
      return;
    }

    if (!isPatient && !form.patientIdNumber.trim()) {
      setError("Please enter the patient ID number");
      return;
    }

    if (!selectedTreatment) {
      setError("Please select a treatment type");
      return;
    }

    if (!selectedDoctor) {
      setError("Please select a doctor");
      return;
    }

    if (!isDoctorTimeOffReady) {
      setError("Please wait until doctor availability is loaded");
      return;
    }

    if (isDoctorOnTimeOff(form.date)) {
      setError(DOCTOR_TIME_OFF_MESSAGE);
      return;
    }

    if (isDoctorInactiveDay(form.date)) {
      setError(DOCTOR_INACTIVE_DAY_MESSAGE);
      return;
    }

    if (!form.date || !form.time) {
      setError("Please select date and time");
      return;
    }

    if (form.date < minimumBookingDate) {
      setError("Appointments cannot be booked for the same day");
      return;
    }

    if (getSelectedDay() === 6) {
      setError("The clinic is closed on Saturday");
      return;
    }

    const selectedDate = getSelectedDate();

    if (selectedDate && isIsraeliHoliday(selectedDate)) {
      setError("The clinic is closed on this holiday");
      return;
    }

    if (doesSlotEndAfterClosing(form.time)) {
      setError(
        `The appointment must end before the clinic closes at ${getClinicClosingTime()}`,
      );

      return;
    }

    if (isSlotDisabled(form.time)) {
      setError("This time slot is not available");
      return;
    }

    try {
      let appointmentPatient = {
        id: user.id,
        first_name: user.firstName,
        last_name: user.lastName,
      };

      if (!isPatient) {
        const patientRes = await api.get(
          `/users/patient-by-id-number/${encodeURIComponent(
            form.patientIdNumber.trim(),
          )}`,
        );

        appointmentPatient = patientRes.data;
      }

      await api.post("/appointments", {
        patientId: appointmentPatient.id,

        patientName: `${appointmentPatient.first_name} ${appointmentPatient.last_name}`,

        doctorId: form.doctorId,

        doctorName: `Dr. ${selectedDoctor.first_name} ${selectedDoctor.last_name}`,

        date: form.date,
        time: form.time,
        treatmentTypeId: form.treatmentTypeId,
        notes: form.notes,
      });

      setSuccess("Appointment request received. Awaiting confirmation.");

      setForm({
        patientIdNumber: "",
        treatmentTypeId: "",
        doctorId: isDoctor ? user.id : "",
        date: "",
        time: "",
        notes: "",
      });

      setBookedAppointments([]);

      setTimeout(() => {
        navigate(getSuccessPath());
      }, 1000);
    } catch (err) {
      console.log("BOOK APPOINTMENT ERROR:", err.response?.data || err);

      // A request may have been approved after the calendar was loaded.
      if (
        ["DOCTOR_ON_TIME_OFF", "DOCTOR_WEEKLY_UNAVAILABLE"].includes(
          err.response?.data?.code,
        )
      ) {
        setDoctorTimeOff((prev) => ({ ...prev, ready: false }));
        setTimeOffReload((prev) => prev + 1);
        setForm((prev) => ({ ...prev, time: "" }));
      }

      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to book appointment",
      );
    }
  };

  return (
    <div className={styles.page}>
      <Sidebar />

      <main className={styles.main}>
        <header className={styles.topBar}>
          <div className={styles.userCircle}>
            {user?.firstName?.[0]}
            {user?.lastName?.[0]}
          </div>
        </header>

        <section className={styles.content}>
          <div className={styles.pageHeader}>
            <h1>Book Appointment</h1>
            <p>Schedule your next dental visit</p>
          </div>

          <section className={styles.formCard}>
            <div className={styles.cardHeader}>
              <h2>Appointment Details</h2>

              <p>Fill in the information below to book your appointment</p>
            </div>

            {error && <div className={styles.errorBox}>{error}</div>}

            {success && <div className={styles.successBox}>{success}</div>}

            {loadingData && (
              <div className={styles.successBox}>Loading booking data...</div>
            )}

            {!loadingData && treatmentTypes.length === 0 && (
              <div className={styles.errorBox}>
                No treatment types found. Please add treatments from Manager
                Settings first.
              </div>
            )}

            <form onSubmit={handleSubmit} className={styles.form}>
              {!isPatient && (
                <div className={styles.field}>
                  <label>Patient ID Number *</label>

                  <input
                    type="text"
                    name="patientIdNumber"
                    value={form.patientIdNumber}
                    onChange={handleChange}
                    placeholder="Enter patient ID number"
                    required
                  />
                </div>
              )}

              <div className={styles.field}>
                <label>Treatment Type *</label>

                <select
                  name="treatmentTypeId"
                  value={form.treatmentTypeId}
                  onChange={handleChange}
                  required
                  disabled={loadingData || treatmentTypes.length === 0}
                >
                  <option value="">
                    {loadingData
                      ? "Loading treatment types..."
                      : "Select treatment type"}
                  </option>

                  {treatmentTypes.map((treatment) => (
                    <option key={treatment.id} value={treatment.id}>
                      {treatment.name} - {treatment.duration_minutes} min
                      {formatPrice(treatment.price)}
                    </option>
                  ))}
                </select>
              </div>

              {!isDoctor && (
                <div className={styles.field}>
                  <label>Select Doctor *</label>

                  <select
                    name="doctorId"
                    value={form.doctorId}
                    onChange={handleChange}
                    required
                    disabled={loadingData}
                  >
                    <option value="">Choose your preferred doctor</option>

                    {doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        Dr. {doctor.first_name} {doctor.last_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={styles.field}>
                <label>Select Date *</label>

                <DatePicker
                  selected={
                    form.date ? new Date(`${form.date}T00:00:00`) : null
                  }
                  onChange={handleDateChange}
                  minDate={new Date(`${minimumBookingDate}T00:00:00`)}
                  filterDate={(date) =>
                    date.getDay() !== 6 &&
                    !isIsraeliHoliday(date) &&
                    !isDoctorOnTimeOff(formatLocalDate(date)) &&
                    !isDoctorInactiveDay(formatLocalDate(date))
                  }
                  disabled={Boolean(form.doctorId) && !isDoctorTimeOffReady}
                  dateFormat="yyyy-MM-dd"
                  name="date"
                  required
                  wrapperClassName={styles.datePickerWrapper}
                />

                {form.doctorId && !isDoctorTimeOffReady && !timeOffError && (
                  <p>Loading doctor availability...</p>
                )}

                {timeOffError && (
                  <div className={styles.errorBox}>
                    {timeOffError}{" "}
                    <button
                      type="button"
                      onClick={() => setTimeOffReload((prev) => prev + 1)}
                    >
                      Retry
                    </button>
                  </div>
                )}

                {isDoctorTimeOffReady && isDoctorOnTimeOff(form.date) && (
                  <div className={styles.errorBox}>
                    {DOCTOR_TIME_OFF_MESSAGE}. Please select another date.
                  </div>
                )}
                {isDoctorInactiveDay(form.date) && (
                  <div className={styles.errorBox}>
                    {DOCTOR_INACTIVE_DAY_MESSAGE}. Please select another date.
                  </div>
                )}
              </div>

              <div className={styles.field}>
                <label>Select Time *</label>

                {form.date &&
                  getDoctorWorkingDay(form.date) &&
                  !isDoctorInactiveDay(form.date) && (
                    <p>
                      Doctor working hours:{" "}
                      {String(
                        getDoctorWorkingDay(form.date).opening_time,
                      ).slice(0, 5)}
                      {" - "}
                      {String(
                        getDoctorWorkingDay(form.date).closing_time,
                      ).slice(0, 5)}
                    </p>
                  )}

                <select
                  name="time"
                  value={form.time}
                  onChange={handleChange}
                  required
                  disabled={
                    loadingData ||
                    loadingSlots ||
                    isTimeOffBlockingSelection ||
                    !form.doctorId ||
                    !form.date ||
                    !form.treatmentTypeId
                  }
                >
                  <option value="">
                    {loadingSlots
                      ? "Loading available times..."
                      : "Choose time slot"}
                  </option>

                  {availableTimeSlots.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label>Additional Notes (Optional)</label>

                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  placeholder="Any special requirements or concerns..."
                />
              </div>

              {isFormComplete && (
                <div className={styles.summaryBox}>
                  <h3>Appointment Summary</h3>

                  <p>
                    <strong>Treatment:</strong> {selectedTreatment?.name}
                  </p>

                  <p>
                    <strong>Duration:</strong>{" "}
                    {selectedTreatment?.duration_minutes} minutes
                  </p>

                  <p>
                    <strong>Doctor:</strong> Dr. {selectedDoctor?.first_name}{" "}
                    {selectedDoctor?.last_name}
                  </p>

                  <p>
                    <strong>Date & Time:</strong>{" "}
                    {new Date(`${form.date}T00:00:00`).toLocaleDateString(
                      "en-GB",
                    )}{" "}
                    at {form.time}
                  </p>

                  {selectedTotalPrice > 0 && (
                    <>
                      <p>
                        <strong>Price before VAT:</strong> ₪
                        {selectedBasePrice.toFixed(2)}
                      </p>

                      <p>
                        <strong>VAT ({vatRate}%):</strong> ₪
                        {selectedVatAmount.toFixed(2)}
                      </p>

                      <p>
                        <strong>Total including VAT:</strong> ₪
                        {selectedTotalPrice.toFixed(2)}
                      </p>
                    </>
                  )}
                </div>
              )}

              <div className={styles.actions}>
                <button
                  type="submit"
                  className={styles.confirmBtn}
                  disabled={
                    loadingData ||
                    treatmentTypes.length === 0 ||
                    isTimeOffBlockingSelection
                  }
                >
                  <CalendarDays size={17} />
                  Request Appointment
                </button>

                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => navigate(getCancelPath())}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>

          {isPatient && (
            <section className={styles.infoCard}>
              <h3>📌 Important:</h3>

              <ul>
                <li>Please arrive 10 minutes before your appointment</li>

                <li>Bring your insurance card and ID</li>

                <li>Cancel at least 24 hours in advance to avoid fees</li>

                <li>Your request is scheduled and awaiting confirmation.</li>
                <li>
                  If email notifications are enabled, you will receive an email
                  when your request is received and another when it is
                  confirmed.
                </li>
              </ul>
            </section>
          )}
        </section>
      </main>
    </div>
  );
}

export default BookAppointment;
