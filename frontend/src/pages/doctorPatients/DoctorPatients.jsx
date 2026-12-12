import { useEffect, useRef, useState } from "react";
import { Search, CalendarDays, AlertCircle, Clock3 } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import Sidebar from "../../components/sidebar/Sidebar";
import styles from "./doctorPatients.module.css";

const PATIENTS_PER_PAGE = 6;
const HISTORY_PER_PAGE = 5;

const MEDICAL_LIST_FIELDS = [
  ["allergies", "Allergies"],
  ["conditions", "Medical Conditions"],
  ["medications", "Current Medications"],
];
const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const listToDraft = (list) => ({
  mode: !Array.isArray(list) ? "unknown" : list.length ? "recorded" : "none",
  text: Array.isArray(list) ? list.join("\n") : "",
});
const makeDraft = (record) => ({
  bloodType: record?.blood_type || "",
  notes: record?.notes || "",
  ...Object.fromEntries(
    MEDICAL_LIST_FIELDS.map(([key]) => [key, listToDraft(record?.[key])]),
  ),
});
const listLabel = (list) =>
  !Array.isArray(list)
    ? "Not recorded"
    : list.length
      ? list.join(", ")
      : "None reported";

function MedicalRecordEditor({ patientId, onSaved }) {
  const [record, setRecord] = useState(null);
  const [draft, setDraft] = useState(() => makeDraft(null));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [retry, setRetry] = useState(0);
  const endpoint = `/medical-records/patient/${encodeURIComponent(patientId)}`;

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setLoadError("");
    api
      .get(endpoint)
      .then((res) => {
        if (ignore) return;
        if (!res.data || !("medicalRecord" in res.data))
          throw new Error("Invalid response");
        const next = res.data.medicalRecord;
        setRecord(next);
        setDraft(makeDraft(next));
      })
      .catch((err) => {
        if (!ignore)
          setLoadError(
            err.response?.data?.message || "Failed to load medical record",
          );
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [endpoint, retry]);

  const saveRecord = async (event) => {
    event.preventDefault();
    if (saving || loading || loadError) return;
    setSaveError("");
    setMessage("");
    const body = {
      bloodType: draft.bloodType || null,
      notes: draft.notes.trim() || null,
    };
    for (const [key, label] of MEDICAL_LIST_FIELDS) {
      const field = draft[key];
      body[key] =
        field.mode === "unknown"
          ? null
          : field.mode === "none"
            ? []
            : [
                ...new Set(
                  field.text
                    .split(/\r?\n/)
                    .map((item) => item.trim())
                    .filter(Boolean),
                ),
              ];
      if (field.mode === "recorded" && !body[key].length) {
        setSaveError(
          `Enter at least one item for ${label}, or choose another status.`,
        );
        return;
      }
    }
    setSaving(true);
    try {
      const res = await api.post(endpoint, body);
      if (!res.data?.medicalRecord) throw new Error("Missing saved record");
      const next = res.data.medicalRecord;
      setRecord(next);
      setDraft(makeDraft(next));
      setEditing(false);
      setMessage("Medical record saved successfully");
      onSaved(patientId, next);
    } catch (err) {
      setSaveError(
        err.response?.data?.message || "Failed to save medical record",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={styles.medicalSection}>
      <div className={styles.appointmentsHeader}>
        <h3>Medical Record</h3>
        {!loading && !loadError && !editing && (
          <button
            type="button"
            className={styles.detailsBtn}
            onClick={() => {
              setDraft(makeDraft(record));
              setMessage("");
              setSaveError("");
              setEditing(true);
            }}
          >
            Edit Medical Record
          </button>
        )}
      </div>
      {loading ? (
        <div className={styles.modalEmpty}>Loading medical record...</div>
      ) : loadError ? (
        <div className={styles.modalError} role="alert">
          {loadError}{" "}
          <button
            type="button"
            className={styles.medicalSecondaryBtn}
            onClick={() => setRetry((n) => n + 1)}
          >
            Retry
          </button>
        </div>
      ) : editing ? (
        <form className={styles.medicalForm} onSubmit={saveRecord}>
          <fieldset disabled={saving} className={styles.medicalFields}>
            <label>
              Blood Type
              <select
                value={draft.bloodType}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, bloodType: e.target.value }))
                }
              >
                <option value="">Not recorded</option>
                {BLOOD_TYPES.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
            {MEDICAL_LIST_FIELDS.map(([key, label]) => (
              <div className={styles.medicalListField} key={key}>
                <label>
                  {label}
                  <select
                    value={draft[key].mode}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        [key]: { ...prev[key], mode: e.target.value },
                      }))
                    }
                  >
                    <option value="unknown">Not recorded</option>
                    <option value="none">None reported</option>
                    <option value="recorded">Recorded items</option>
                  </select>
                </label>
                {draft[key].mode === "recorded" && (
                  <label>
                    One item per line
                    <textarea
                      rows={3}
                      required
                      value={draft[key].text}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], text: e.target.value },
                        }))
                      }
                    />
                  </label>
                )}
              </div>
            ))}
            <label>
              Doctor's Notes
              <textarea
                rows={4}
                maxLength={10000}
                value={draft.notes}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, notes: e.target.value }))
                }
              />
            </label>
          </fieldset>
          {saveError && (
            <div className={styles.modalError} role="alert">
              {saveError}
            </div>
          )}
          <div className={styles.medicalActions}>
            <button
              type="button"
              className={styles.medicalSecondaryBtn}
              disabled={saving}
              onClick={() => {
                setDraft(makeDraft(record));
                setEditing(false);
                setSaveError("");
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.detailsBtn}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Medical Record"}
            </button>
          </div>
        </form>
      ) : (
        <div className={styles.medicalSummary}>
          {!record && (
            <p className={styles.medicalHint}>
              No medical record has been created yet.
            </p>
          )}
          <div>
            <span>Blood Type</span>
            <strong>{record?.blood_type || "Not recorded"}</strong>
          </div>
          {MEDICAL_LIST_FIELDS.map(([key, label]) => (
            <div key={key}>
              <span>{label}</span>
              <strong>{listLabel(record?.[key])}</strong>
            </div>
          ))}
          <div>
            <span>Doctor's Notes</span>
            <strong>{record?.notes || "No notes recorded"}</strong>
          </div>
          {message && (
            <p className={styles.medicalSuccess} role="status">
              {message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function DoctorPatients() {
  const { user } = useAuth();

  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientAppointments, setPatientAppointments] = useState([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const detailsRequest = useRef(0);

  const [error, setError] = useState("");

  useEffect(() => {
    const loadPatients = async () => {
      if (!user?.id) return;

      try {
        const res = await api.get(`/users/patients?doctorId=${user.id}`);
        setPatients(res.data || []);
      } catch (err) {
        console.log("Failed to load patients", err);
        setError("Failed to load patients");
        setPatients([]);
      }
    };

    loadPatients();
  }, [user]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const getInitials = (patient) => {
    const first = patient.first_name?.[0] || "";
    const last = patient.last_name?.[0] || "";

    return `${first}${last}`;
  };

  const formatDate = (date) => {
    if (!date) return "Not provided";

    return new Date(date).toLocaleDateString("en-GB");
  };

  const formatTime = (time) => {
    if (!time) return "Not provided";

    return String(time).slice(0, 5);
  };

  const openPatientDetails = async (patient) => {
    const requestId = ++detailsRequest.current;
    setSelectedPatient(patient);
    setHistoryPage(1);
    setPatientAppointments([]);
    setDetailsError("");
    setDetailsLoading(true);

    try {
      const res = await api.get("/appointments", {
        params: {
          patientId: patient.id,
          doctorId: user.id,
        },
      });

      if (requestId !== detailsRequest.current) return;
      setPatientAppointments(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (requestId !== detailsRequest.current) return;
      console.log(
        "Failed to load patient appointments",
        err.response?.data || err,
      );

      setDetailsError(
        err.response?.data?.message ||
          "Failed to load patient appointment details",
      );

      setPatientAppointments([]);
    } finally {
      if (requestId === detailsRequest.current) setDetailsLoading(false);
    }
  };

  const closePatientDetails = () => {
    detailsRequest.current += 1;
    setSelectedPatient(null);
    setHistoryPage(1);
    setPatientAppointments([]);
    setDetailsError("");
    setDetailsLoading(false);
  };

  const handleMedicalRecordSaved = (patientId, record) => {
    const hasAllergies = Array.isArray(record.allergies)
      ? Number(record.allergies.length > 0)
      : null;
    setPatients((prev) =>
      prev.map((patient) =>
        patient.id === patientId
          ? { ...patient, has_allergies: hasAllergies }
          : patient,
      ),
    );
    setSelectedPatient((prev) =>
      prev?.id === patientId ? { ...prev, has_allergies: hasAllergies } : prev,
    );
  };

  const historyTotalPages = Math.max(
    1,
    Math.ceil(patientAppointments.length / HISTORY_PER_PAGE),
  );
  const activeHistoryPage = Math.min(historyPage, historyTotalPages);
  const historyStart = (activeHistoryPage - 1) * HISTORY_PER_PAGE;
  const paginatedHistory = patientAppointments.slice(
    historyStart,
    historyStart + HISTORY_PER_PAGE,
  );

  useEffect(() => {
    setHistoryPage((prev) => Math.min(prev, historyTotalPages));
  }, [historyTotalPages]);

  const filteredPatients = patients.filter((patient) => {
    const fullName = `${patient.first_name} ${patient.last_name}`.toLowerCase();

    const email = patient.email?.toLowerCase() || "";
    const search = searchTerm.toLowerCase();

    return fullName.includes(search) || email.includes(search);
  });

  const totalPages = Math.ceil(filteredPatients.length / PATIENTS_PER_PAGE);

  const firstPatientIndex = (currentPage - 1) * PATIENTS_PER_PAGE;

  const lastPatientIndex = firstPatientIndex + PATIENTS_PER_PAGE;

  const paginatedPatients = filteredPatients.slice(
    firstPatientIndex,
    lastPatientIndex,
  );

  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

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
            <h1>Patient List</h1>
            <p>View and manage patient information</p>
          </div>

          <section className={styles.searchCard}>
            <div className={styles.searchBox}>
              <Search size={20} />

              <input
                type="text"
                placeholder="Search patients by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </section>

          {error && <div className={styles.errorBox}>{error}</div>}

          {filteredPatients.length === 0 ? (
            <div className={styles.emptyBox}>No patients found</div>
          ) : (
            <>
              <section className={styles.patientsGrid}>
                {paginatedPatients.map((patient) => (
                  <div className={styles.patientCard} key={patient.id}>
                    <div className={styles.patientHeader}>
                      <div className={styles.avatar}>
                        {getInitials(patient)}
                      </div>

                      <div>
                        <h2>
                          {patient.first_name} {patient.last_name}
                        </h2>

                        <p>{patient.email}</p>
                      </div>
                    </div>

                    <div className={styles.infoRow}>
                      <div className={styles.infoLeft}>
                        <CalendarDays size={17} />
                        <span>Appointments</span>
                      </div>

                      <strong>{patient.appointments_count || 0}</strong>
                    </div>

                    {Number(patient.has_allergies) === 1 && (
                      <div className={styles.allergyRow}>
                        <AlertCircle size={16} />
                        <span>Has allergies</span>
                      </div>
                    )}

                    <button
                      type="button"
                      className={styles.detailsBtn}
                      onClick={() => openPatientDetails(patient)}
                    >
                      View Details
                    </button>
                  </div>
                ))}
              </section>

              {totalPages > 1 && (
                <div className={styles.pagination}>
                  <button
                    type="button"
                    className={styles.paginationArrow}
                    disabled={currentPage === 1}
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(prev - 1, 1))
                    }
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
                          currentPage === pageNumber
                            ? `${styles.pageButton} ${styles.activePage}`
                            : styles.pageButton
                        }
                        onClick={() => setCurrentPage(pageNumber)}
                      >
                        {pageNumber}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    className={styles.paginationArrow}
                    disabled={currentPage === totalPages}
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                    }
                  >
                    ›
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {selectedPatient && (
          <div className={styles.modalOverlay}>
            <div className={styles.detailsModal}>
              <div className={styles.modalHeader}>
                <div className={styles.modalPatient}>
                  <div className={styles.avatar}>
                    {getInitials(selectedPatient)}
                  </div>

                  <div>
                    <h2>
                      {selectedPatient.first_name} {selectedPatient.last_name}
                    </h2>

                    <p>Patient Details</p>
                  </div>
                </div>

                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={closePatientDetails}
                >
                  ×
                </button>
              </div>

              <div className={styles.detailsList}>
                <div>
                  <span>Email</span>

                  <strong>{selectedPatient.email || "Not provided"}</strong>
                </div>

                <div>
                  <span>Phone</span>

                  <strong>{selectedPatient.phone || "Not provided"}</strong>
                </div>

                <div>
                  <span>Total Appointments</span>

                  <strong>{patientAppointments.length}</strong>
                </div>

                <div>
                  <span>Allergies</span>

                  <strong>
                    {selectedPatient.has_allergies == null
                      ? "Not recorded"
                      : Number(selectedPatient.has_allergies) === 1
                        ? "Yes"
                        : "No"}
                  </strong>
                </div>
              </div>

              <MedicalRecordEditor
                key={`${user?.id}-${selectedPatient.id}`}
                patientId={selectedPatient.id}
                onSaved={handleMedicalRecordSaved}
              />

              <div className={styles.appointmentsSection}>
                <div className={styles.appointmentsHeader}>
                  <h3>Appointment & Treatment History</h3>

                  <span>{patientAppointments.length} records</span>
                </div>

                {detailsLoading ? (
                  <div className={styles.modalEmpty}>
                    Loading appointment details...
                  </div>
                ) : detailsError ? (
                  <div className={styles.modalError}>{detailsError}</div>
                ) : patientAppointments.length === 0 ? (
                  <div className={styles.modalEmpty}>No appointments found</div>
                ) : (
                  <div className={styles.appointmentsList}>
                    {paginatedHistory.map((appointment, index) => (
                      <div
                        className={styles.appointmentItem}
                        key={appointment.id}
                      >
                        <div className={styles.appointmentItemHeader}>
                          <div>
                            <span className={styles.appointmentNumber}>
                              Appointment {historyStart + index + 1}
                            </span>

                            <h4>
                              {appointment.treatment_type ||
                                "Treatment not provided"}
                            </h4>
                          </div>

                          <span
                            className={`${styles.appointmentStatus} ${
                              styles[appointment.status] || ""
                            }`}
                          >
                            {appointment.status || "scheduled"}
                          </span>
                        </div>

                        <div className={styles.appointmentDetailsGrid}>
                          <div>
                            <CalendarDays size={16} />

                            <span>
                              <small>Date</small>
                              <strong>{formatDate(appointment.date)}</strong>
                            </span>
                          </div>

                          <div>
                            <Clock3 size={16} />

                            <span>
                              <small>Time</small>

                              <strong>
                                {formatTime(appointment.time)}

                                {appointment.end_time
                                  ? ` - ${formatTime(appointment.end_time)}`
                                  : ""}
                              </strong>
                            </span>
                          </div>

                          <div>
                            <span>
                              <small>Duration</small>

                              <strong>
                                {appointment.duration_minutes
                                  ? `${appointment.duration_minutes} minutes`
                                  : "Not provided"}
                              </strong>
                            </span>
                          </div>
                        </div>

                        <div className={styles.treatmentDetails}>
                          <div>
                            <span>Treatment Type</span>

                            <strong>
                              {appointment.treatment_type || "Not provided"}
                            </strong>
                          </div>

                          <div>
                            <span>Notes</span>

                            <strong>{appointment.notes || "No notes"}</strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {!detailsLoading && !detailsError && (
                  <>
                    {historyTotalPages > 1 && (
                      <nav
                        className={styles.pagination}
                        aria-label="Patient appointment history pages"
                      >
                        <button
                          type="button"
                          className={styles.paginationArrow}
                          aria-label="Previous page"
                          disabled={activeHistoryPage === 1}
                          onClick={() =>
                            setHistoryPage((prev) => Math.max(prev - 1, 1))
                          }
                        >
                          ‹
                        </button>
                        {Array.from(
                          { length: historyTotalPages },
                          (_, index) => {
                            const pageNumber = index + 1;
                            return (
                              <button
                                type="button"
                                key={pageNumber}
                                className={
                                  activeHistoryPage === pageNumber
                                    ? `${styles.pageButton} ${styles.activePage}`
                                    : styles.pageButton
                                }
                                aria-current={
                                  activeHistoryPage === pageNumber
                                    ? "page"
                                    : undefined
                                }
                                onClick={() => setHistoryPage(pageNumber)}
                              >
                                {pageNumber}
                              </button>
                            );
                          },
                        )}
                        <button
                          type="button"
                          className={styles.paginationArrow}
                          aria-label="Next page"
                          disabled={activeHistoryPage === historyTotalPages}
                          onClick={() =>
                            setHistoryPage((prev) =>
                              Math.min(prev + 1, historyTotalPages),
                            )
                          }
                        >
                          ›
                        </button>
                      </nav>
                    )}
                  </>
                )}
              </div>

              <div className={styles.modalActions}>
                <button type="button" onClick={closePatientDetails}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default DoctorPatients;
