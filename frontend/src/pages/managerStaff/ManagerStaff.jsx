import { useEffect, useState } from "react";
import { Mail, Phone, UserPlus, Search, CalendarDays } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import Sidebar from "../../components/sidebar/Sidebar";
import styles from "./managerStaff.module.css";

// Today's availability is separate from the employee account status.
const clinicClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jerusalem",
  weekday: "long",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const getClinicToday = (now = new Date()) => {
  const parts = Object.fromEntries(
    clinicClock.formatToParts(now).map(({ type, value }) => [type, value]),
  );

  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: parts.weekday,
    seconds:
      Number(parts.hour) * 3600 +
      Number(parts.minute) * 60 +
      Number(parts.second),
  };
};

const availabilityTimeToSeconds = (time) => {
  const match = String(time || "").match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return NaN;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] || 0);
  if (hours > 23 || minutes > 59 || seconds > 59) return NaN;
  return hours * 3600 + minutes * 60 + seconds;
};

const getTodayAvailability = (weeklySchedule, approvedRanges, today) => {
  const day = weeklySchedule.find((row) => row.day_name === today.weekday);
  const onLeave = approvedRanges.some(
    (range) => today.date >= range.start_date && today.date <= range.end_date,
  );

  if (onLeave) {
    return {
      status: "unavailable",
      label: "Unavailable",
      detail: `${today.weekday} · Approved time off`,
    };
  }

  if (today.weekday === "Saturday" || !day || Number(day.is_active) !== 1) {
    return {
      status: "unavailable",
      label: "Unavailable",
      detail: `${today.weekday} · Not working today`,
    };
  }

  const opening = availabilityTimeToSeconds(day.opening_time);
  const closing = availabilityTimeToSeconds(day.closing_time);
  if (
    !Number.isFinite(opening) ||
    !Number.isFinite(closing) ||
    closing <= opening
  ) {
    return {
      status: "unknown",
      label: "Unknown",
      detail: `${today.weekday} · Invalid working hours`,
    };
  }

  const hours = `${String(day.opening_time).slice(0, 5)} - ${String(day.closing_time).slice(0, 5)}`;
  if (today.seconds < opening || today.seconds >= closing) {
    return {
      status: "outsideHours",
      label: "Outside hours",
      detail: `${today.weekday} · ${hours}`,
    };
  }

  return {
    status: "available",
    label: "Available",
    detail: `${today.weekday} · ${hours}`,
  };
};

function usePagination(items, itemsPerPage) {
  const [requestedPage, setPage] = useState(1);
  const totalPages = Math.ceil(items.length / itemsPerPage);
  const page = Math.min(requestedPage, Math.max(1, totalPages));

  useEffect(() => {
    setPage((previous) => Math.min(previous, Math.max(1, totalPages)));
  }, [totalPages]);

  const start = (page - 1) * itemsPerPage;
  return {
    page,
    totalPages,
    setPage,
    items: items.slice(start, start + itemsPerPage),
  };
}

function Pagination({ pagination, label }) {
  const { page, totalPages, setPage } = pagination;
  if (totalPages <= 1) return null;

  return (
    <nav className={styles.pagination} aria-label={label}>
      <button
        type="button"
        className={styles.paginationArrow}
        aria-label="Previous page"
        disabled={page === 1}
        onClick={() => setPage(Math.max(1, page - 1))}
      >
        ‹
      </button>
      {Array.from({ length: totalPages }, (_, index) => {
        const pageNumber = index + 1;
        return (
          <button
            type="button"
            key={pageNumber}
            className={
              page === pageNumber
                ? `${styles.pageButton} ${styles.activePage}`
                : styles.pageButton
            }
            aria-label={`Page ${pageNumber}`}
            aria-current={page === pageNumber ? "page" : undefined}
            onClick={() => setPage(pageNumber)}
          >
            {pageNumber}
          </button>
        );
      })}
      <button
        type="button"
        className={styles.paginationArrow}
        aria-label="Next page"
        disabled={page === totalPages}
        onClick={() => setPage(Math.min(totalPages, page + 1))}
      >
        ›
      </button>
    </nav>
  );
}

function ManagerStaff() {
  const { user } = useAuth();

  const [staff, setStaff] = useState([]);
  const [appointmentCounts, setAppointmentCounts] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [editingEmployee, setEditingEmployee] = useState(null);

  const [editForm, setEditForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    role: "",
  });

  const [scheduleDoctor, setScheduleDoctor] = useState(null);
  const [doctorAppointments, setDoctorAppointments] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [weeklyAvailability, setWeeklyAvailability] = useState({
    doctorId: null,
    rows: [],
    loading: false,
    error: "",
  });
  const [error, setError] = useState("");

  // Time Off Requests - separate state from existing staff operations.
  const [timeOffRequests, setTimeOffRequests] = useState([]);
  const [timeOffLoading, setTimeOffLoading] = useState(true);
  const [timeOffError, setTimeOffError] = useState("");
  const [updatingTimeOffId, setUpdatingTimeOffId] = useState(null);

  // Daily availability for each dentist, without changing users.status.
  const [todayAvailabilityByDoctor, setTodayAvailabilityByDoctor] = useState(
    {},
  );

  const navigate = useNavigate();

  const loadAppointmentCounts = async () => {
    try {
      const res = await api.get("/appointments/doctor-counts");

      setAppointmentCounts(res.data || {});
    } catch (err) {
      console.log(
        "Failed to load appointment counts",
        err.response?.data || err,
      );
    }
  };

  useEffect(() => {
    const loadStaff = async () => {
      try {
        const res = await api.get("/users");
        setStaff(res.data || []);
      } catch (err) {
        console.log("Failed to load staff", err);
        setError("Failed to load staff");
        setStaff([]);
      }
    };

    loadStaff();
    loadAppointmentCounts();

    const appointmentCountInterval = setInterval(() => {
      loadAppointmentCounts();
    }, 2000);

    return () => {
      clearInterval(appointmentCountInterval);
    };
  }, []);

  // Time Off Requests - independent loading and status updates.
  const loadTimeOffRequests = async () => {
    setTimeOffLoading(true);
    setTimeOffError("");

    try {
      const res = await api.get("/availability/manager/time-off");
      setTimeOffRequests(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setTimeOffError(
        err.response?.data?.message || "Failed to load time off requests",
      );
    } finally {
      setTimeOffLoading(false);
    }
  };

  useEffect(() => {
    loadTimeOffRequests();
  }, []);

  const handleTimeOffStatus = async (requestId, status) => {
    setUpdatingTimeOffId(requestId);
    setTimeOffError("");

    try {
      const res = await api.patch(
        `/availability/manager/time-off/${encodeURIComponent(requestId)}/status`,
        { status },
      );

      setTimeOffRequests((prev) =>
        prev.map((request) =>
          request.id === requestId
            ? { ...request, status: res.data.status }
            : request,
        ),
      );
    } catch (err) {
      setTimeOffError(
        err.response?.data?.message || "Failed to update time off request",
      );
    } finally {
      setUpdatingTimeOffId(null);
    }
  };

  // Refresh independently of staff, appointment counts and the schedule modal.
  useEffect(() => {
    const doctorIds = staff
      .filter((employee) => employee.role === "doctor")
      .map((employee) => employee.id);

    let cancelled = false;
    let inFlight = false;

    const refreshTodayAvailability = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const entries = await Promise.all(
          doctorIds.map(async (doctorId) => {
            try {
              const encodedId = encodeURIComponent(doctorId);
              const [weeklyRes, leaveRes] = await Promise.all([
                api.get(`/availability/doctor/${encodedId}/weekly`, {
                  timeout: 10000,
                }),
                api.get(`/appointments/doctor-time-off/${encodedId}`, {
                  timeout: 10000,
                }),
              ]);

              if (
                !Array.isArray(weeklyRes.data) ||
                !Array.isArray(leaveRes.data)
              ) {
                throw new Error("Invalid availability response");
              }

              return [
                doctorId,
                getTodayAvailability(
                  weeklyRes.data,
                  leaveRes.data,
                  getClinicToday(),
                ),
              ];
            } catch {
              return [
                doctorId,
                {
                  status: "unknown",
                  label: "Unknown",
                  detail: "Unable to load availability",
                },
              ];
            }
          }),
        );
        if (!cancelled)
          setTodayAvailabilityByDoctor(Object.fromEntries(entries));
      } finally {
        inFlight = false;
      }
    };

    refreshTodayAvailability();
    const availabilityInterval = setInterval(refreshTodayAvailability, 60000);
    window.addEventListener("focus", refreshTodayAvailability);

    return () => {
      cancelled = true;
      clearInterval(availabilityInterval);
      window.removeEventListener("focus", refreshTodayAvailability);
    };
  }, [staff, timeOffRequests]);

  const filteredStaff = staff.filter((employee) => {
    const search = searchTerm.toLowerCase();

    const fullName = `${employee.first_name || ""} ${
      employee.last_name || ""
    }`.toLowerCase();

    const email = String(employee.email || "").toLowerCase();
    const phone = String(employee.phone || "").toLowerCase();
    const role = String(employee.role || "").toLowerCase();

    return (
      fullName.includes(search) ||
      email.includes(search) ||
      phone.includes(search) ||
      role.includes(search)
    );
  });

  const doctors = filteredStaff.filter(
    (employee) => employee.role === "doctor",
  );

  const managers = filteredStaff.filter(
    (employee) => employee.role === "manager",
  );

  const dentistsPagination = usePagination(doctors, 6);
  const managersPagination = usePagination(managers, 6);
  const timeOffPagination = usePagination(timeOffRequests, 5);
  const schedulePagination = usePagination(doctorAppointments, 7);

  const getInitials = (employee) => {
    const first = employee.first_name?.[0] || "";
    const last = employee.last_name?.[0] || "";

    return `${first}${last}`;
  };

  const openEditModal = (employee) => {
    setEditingEmployee(employee);

    setEditForm({
      firstName: employee.first_name || "",
      lastName: employee.last_name || "",
      email: employee.email || "",
      phone: employee.phone || "",
      role: employee.role || "",
    });
  };

  const closeEditModal = () => {
    setEditingEmployee(null);

    setEditForm({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      role: "",
    });
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;

    setEditForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();

    if (!editingEmployee?.id) return;

    try {
      await api.put(`/users/${editingEmployee.id}`, editForm);

      setStaff((prev) =>
        prev.map((employee) =>
          employee.id === editingEmployee.id
            ? {
                ...employee,
                first_name: editForm.firstName,
                last_name: editForm.lastName,
                email: editForm.email,
                phone: editForm.phone,
                role: editForm.role,
              }
            : employee,
        ),
      );

      closeEditModal();
    } catch (err) {
      console.log("Failed to update employee", err);

      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to update employee",
      );
    }
  };

  const openScheduleModal = async (doctor) => {
    setScheduleDoctor(doctor);
    schedulePagination.setPage(1);
    setWeeklyAvailability({
      doctorId: doctor.id,
      rows: [],
      loading: true,
      error: "",
    });
    setDoctorAppointments([]);
    setScheduleLoading(true);

    try {
      const res = await api.get(`/appointments?doctorId=${doctor.id}`);

      setDoctorAppointments(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.log("Failed to load doctor schedule", err);
      setError("Failed to load doctor schedule");
      setDoctorAppointments([]);
    } finally {
      setScheduleLoading(false);
    }
  };

  // Load weekly working days independently of the existing appointment list.
  useEffect(() => {
    const doctorId = scheduleDoctor?.id;
    if (!doctorId) return;
    let ignore = false;
    setWeeklyAvailability({ doctorId, rows: [], loading: true, error: "" });

    const loadWeeklyAvailability = async () => {
      try {
        const res = await api.get(
          `/availability/doctor/${encodeURIComponent(doctorId)}/weekly`,
        );
        if (!Array.isArray(res.data))
          throw new Error("Invalid weekly schedule");
        if (!ignore)
          setWeeklyAvailability({
            doctorId,
            rows: res.data,
            loading: false,
            error: "",
          });
      } catch (err) {
        if (!ignore)
          setWeeklyAvailability({
            doctorId,
            rows: [],
            loading: false,
            error:
              err.response?.data?.message ||
              "Failed to load weekly availability",
          });
      }
    };

    loadWeeklyAvailability();
    return () => {
      ignore = true;
    };
  }, [scheduleDoctor?.id]);

  const closeScheduleModal = () => {
    setScheduleDoctor(null);
    schedulePagination.setPage(1);
    setWeeklyAvailability({
      doctorId: null,
      rows: [],
      loading: false,
      error: "",
    });
    setDoctorAppointments([]);
    setScheduleLoading(false);
  };

  const formatDate = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleDateString("en-GB");
  };

  const formatTime = (time) => {
    if (!time) return "";

    return String(time).slice(0, 5);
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
          <div className={styles.headerRow}>
            <div>
              <h1>Staff Management</h1>
              <p>Manage clinic employees</p>
            </div>

            <button
              className={styles.addBtn}
              onClick={() => navigate("/manager-add-employee")}
            >
              <UserPlus size={17} />
              Add Employee
            </button>
          </div>

          <div className={styles.searchBox}>
            <Search size={19} />

            <input
              type="text"
              placeholder="Search staff..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                dentistsPagination.setPage(1);
                managersPagination.setPage(1);
              }}
            />
          </div>

          {error && <div className={styles.errorBox}>{error}</div>}

          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>Dentists</h2>
              <p>{doctors.length} active dentists</p>
            </div>

            {doctors.length === 0 ? (
              <div className={styles.emptyBox}>No dentists found</div>
            ) : (
              <div className={styles.doctorsGrid}>
                {dentistsPagination.items.map((doctor) => (
                  <div className={styles.employeeCard} key={doctor.id}>
                    <div className={styles.employeeTop}>
                      <div className={styles.avatar}>{getInitials(doctor)}</div>

                      <div>
                        <div className={styles.nameRow}>
                          <h3>
                            Dr. {doctor.first_name} {doctor.last_name}
                          </h3>

                          <span className={styles.activeBadge}>
                            {doctor.status || "active"}
                          </span>
                        </div>

                        <p>Dentist</p>
                      </div>
                    </div>

                    <div className={styles.contactInfo}>
                      <div>
                        <Mail size={17} />
                        <span>{doctor.email}</span>
                      </div>

                      <div>
                        <Phone size={17} />
                        <span>{doctor.phone || "Not provided"}</span>
                      </div>
                    </div>

                    <div className={styles.todayAvailability}>
                      <CalendarDays size={17} aria-hidden="true" />
                      <div className={styles.todayAvailabilityText}>
                        <strong>Today's Availability</strong>
                        <span>
                          {todayAvailabilityByDoctor[doctor.id]?.detail ||
                            "Loading availability..."}
                        </span>
                      </div>
                      <span
                        className={styles.todayAvailabilityBadge}
                        data-status={
                          todayAvailabilityByDoctor[doctor.id]?.status ||
                          "unknown"
                        }
                      >
                        {todayAvailabilityByDoctor[doctor.id]?.label ||
                          "Checking..."}
                      </span>
                    </div>

                    <div className={styles.appointmentCount}>
                      <div>
                        <CalendarDays size={17} />
                        <span>Total Appointments</span>
                      </div>

                      <strong>{appointmentCounts[doctor.id] || 0}</strong>
                    </div>

                    <div className={styles.actions}>
                      <button
                        className={styles.editBtn}
                        onClick={() => openEditModal(doctor)}
                      >
                        Edit
                      </button>

                      <button
                        className={styles.scheduleBtn}
                        onClick={() => openScheduleModal(doctor)}
                      >
                        View Schedule
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Pagination
              pagination={dentistsPagination}
              label="Dentists pages"
            />
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>Administrative Staff</h2>
              <p>{managers.length} managers</p>
            </div>

            {managers.length === 0 ? (
              <div className={styles.emptyBox}>No managers found</div>
            ) : (
              <div className={styles.adminList}>
                {managersPagination.items.map((manager) => (
                  <div className={styles.adminItem} key={manager.id}>
                    <div className={styles.adminLeft}>
                      <div
                        className={`${styles.avatar} ${styles.managerAvatar}`}
                      >
                        {getInitials(manager)}
                      </div>

                      <div>
                        <h3>
                          {manager.first_name} {manager.last_name}
                        </h3>

                        <p>{manager.email}</p>
                      </div>
                    </div>

                    <button
                      className={styles.smallEditBtn}
                      onClick={() => openEditModal(manager)}
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            )}
            <Pagination
              pagination={managersPagination}
              label="Administrative staff pages"
            />
          </section>

          {/* Time Off Requests - new section; existing staff sections unchanged. */}
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>Time Off Requests</h2>
              <p>
                {
                  timeOffRequests.filter(
                    (request) => request.status === "pending",
                  ).length
                }{" "}
                pending requests
              </p>
              <button
                type="button"
                className={styles.smallEditBtn}
                onClick={loadTimeOffRequests}
                disabled={timeOffLoading || updatingTimeOffId !== null}
              >
                Refresh
              </button>
            </div>

            {timeOffError && (
              <div className={styles.errorBox} role="alert">
                {timeOffError}
              </div>
            )}

            {timeOffLoading ? (
              <div className={styles.emptyBox}>Loading requests...</div>
            ) : timeOffRequests.length === 0 ? (
              <div className={styles.emptyBox}>
                {timeOffError
                  ? "Unable to display requests"
                  : "No time off requests found"}
              </div>
            ) : (
              <div className={styles.doctorsGrid}>
                {timeOffPagination.items.map((request) => (
                  <div className={styles.employeeCard} key={request.id}>
                    <div className={styles.employeeTop}>
                      <div className={styles.avatar}>
                        {getInitials(request)}
                      </div>
                      <div>
                        <div className={styles.nameRow}>
                          <h3>
                            Dr.{" "}
                            {`${request.first_name || ""} ${request.last_name || ""}`.trim() ||
                              request.doctor_id}
                          </h3>
                        </div>
                        <p>
                          Status: <strong>{request.status}</strong>
                        </p>
                      </div>
                    </div>

                    <div className={styles.contactInfo}>
                      <div>
                        <CalendarDays size={17} />
                        <span>From: {formatDate(request.start_date)}</span>
                      </div>
                      <div>
                        <CalendarDays size={17} />
                        <span>To: {formatDate(request.end_date)}</span>
                      </div>
                      <div>
                        <span style={{ overflowWrap: "anywhere" }}>
                          Reason: {request.reason || "Not provided"}
                        </span>
                      </div>
                    </div>

                    {request.status === "pending" && (
                      <div className={styles.actions}>
                        <button
                          type="button"
                          className={styles.editBtn}
                          disabled={
                            updatingTimeOffId !== null || timeOffLoading
                          }
                          onClick={() =>
                            handleTimeOffStatus(request.id, "approved")
                          }
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className={styles.scheduleBtn}
                          disabled={
                            updatingTimeOffId !== null || timeOffLoading
                          }
                          onClick={() =>
                            handleTimeOffStatus(request.id, "rejected")
                          }
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {!timeOffLoading && (
              <Pagination
                pagination={timeOffPagination}
                label="Time off requests pages"
              />
            )}
          </section>
        </section>

        {editingEmployee && (
          <div className={styles.modalOverlay}>
            <form className={styles.modalCard} onSubmit={handleUpdateEmployee}>
              <div className={styles.modalHeader}>
                <h2>Edit Employee</h2>

                <button type="button" onClick={closeEditModal}>
                  ×
                </button>
              </div>

              <div className={styles.formGrid}>
                <label>
                  First Name
                  <input
                    type="text"
                    name="firstName"
                    value={editForm.firstName}
                    onChange={handleEditChange}
                    required
                  />
                </label>

                <label>
                  Last Name
                  <input
                    type="text"
                    name="lastName"
                    value={editForm.lastName}
                    onChange={handleEditChange}
                    required
                  />
                </label>

                <label>
                  Email
                  <input
                    type="email"
                    name="email"
                    value={editForm.email}
                    onChange={handleEditChange}
                    required
                  />
                </label>

                <label>
                  Phone
                  <input
                    type="text"
                    name="phone"
                    value={editForm.phone}
                    onChange={handleEditChange}
                  />
                </label>

                <label>
                  Role
                  <select
                    name="role"
                    value={editForm.role}
                    onChange={handleEditChange}
                    required
                  >
                    <option value="doctor">Doctor</option>
                    <option value="manager">Manager</option>
                  </select>
                </label>
              </div>

              <div className={styles.modalActions}>
                <button type="button" onClick={closeEditModal}>
                  Cancel
                </button>

                <button type="submit">Save Changes</button>
              </div>
            </form>
          </div>
        )}

        {scheduleDoctor && (
          <div className={styles.modalOverlay}>
            <div className={styles.scheduleModalCard}>
              <div className={styles.modalHeader}>
                <h2>
                  Dr. {scheduleDoctor.first_name} {scheduleDoctor.last_name}{" "}
                  Schedule
                </h2>

                <button type="button" onClick={closeScheduleModal}>
                  ×
                </button>
              </div>

              {/* Weekly availability is read-only; existing appointments remain below. */}
              <section className={styles.card} style={{ marginBottom: 16 }}>
                <div className={styles.cardHeader}>
                  <h2>Weekly Availability</h2>
                  <p>Regular working days and hours</p>
                </div>
                {weeklyAvailability.doctorId !== scheduleDoctor.id ||
                weeklyAvailability.loading ? (
                  <div className={styles.emptyBox}>
                    Loading weekly availability...
                  </div>
                ) : weeklyAvailability.error ? (
                  <div className={styles.errorBox} role="alert">
                    {weeklyAvailability.error}
                  </div>
                ) : weeklyAvailability.rows.length === 0 ? (
                  <div className={styles.emptyBox}>No working days found</div>
                ) : (
                  <div className={styles.adminList}>
                    {weeklyAvailability.rows.map((day, index) => (
                      <div
                        className={styles.adminItem}
                        key={`${day.day_name}-${index}`}
                      >
                        <strong>{day.day_name}</strong>
                        <span>
                          {formatTime(day.opening_time)} -{" "}
                          {formatTime(day.closing_time)}
                        </span>
                        <span
                          className={styles.activeBadge}
                          style={
                            Number(day.is_active) === 1
                              ? undefined
                              : { backgroundColor: "#fee2e2", color: "#b91c1c" }
                          }
                        >
                          {Number(day.is_active) === 1 ? "Active" : "Inactive"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
              <h3>Appointments</h3>

              {scheduleLoading ? (
                <div className={styles.emptyBox}>Loading schedule...</div>
              ) : doctorAppointments.length === 0 ? (
                <div className={styles.emptyBox}>No appointments found</div>
              ) : (
                <div className={styles.scheduleTable}>
                  <div className={styles.scheduleTableHead}>
                    <span>Date</span>
                    <span>Time</span>
                    <span>Patient</span>
                    <span>Treatment</span>
                    <span>Status</span>
                  </div>

                  {schedulePagination.items.map((appointment) => (
                    <div
                      className={styles.scheduleTableRow}
                      key={appointment.id}
                    >
                      <span>{formatDate(appointment.date)}</span>

                      <span>{formatTime(appointment.time)}</span>

                      <span>
                        {appointment.patient_name || "Unknown patient"}
                      </span>

                      <span>
                        {appointment.treatment_type || "Not provided"}
                      </span>

                      <span
                        className={`${styles.scheduleStatus} ${
                          styles[appointment.status] || ""
                        }`}
                      >
                        {appointment.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {!scheduleLoading && (
                <Pagination
                  pagination={schedulePagination}
                  label="Doctor appointment schedule pages"
                />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default ManagerStaff;
