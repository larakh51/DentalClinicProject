import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CalendarDays,
  FileText,
  Pill,
  Stethoscope,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import Sidebar from "../../components/sidebar/Sidebar";
import styles from "./medicalRecords.module.css";

const TREATMENTS_PER_PAGE = 5;

function MedicalRecords() {
  const { user } = useAuth();

  const [medicalData, setMedicalData] = useState(null);
  const [retry, setRetry] = useState(0);
  const [treatmentPage, setTreatmentPage] = useState(1);
  const patientId = user?.id;
  const current = medicalData?.patientId === patientId ? medicalData : null;
  const record = current?.record;
  const treatments = current?.treatments || [];
  const loading = !current || current.loading;
  const error = current?.error || "";

  const totalTreatmentPages = Math.ceil(
    treatments.length / TREATMENTS_PER_PAGE,
  );
  const currentTreatmentPage = Math.min(
    treatmentPage,
    Math.max(totalTreatmentPages, 1),
  );
  const firstTreatmentIndex = (currentTreatmentPage - 1) * TREATMENTS_PER_PAGE;
  const paginatedTreatments = treatments.slice(
    firstTreatmentIndex,
    firstTreatmentIndex + TREATMENTS_PER_PAGE,
  );

  useEffect(() => {
    setTreatmentPage(1);
  }, [patientId]);

  useEffect(() => {
    if (!loading && treatmentPage !== currentTreatmentPage) {
      setTreatmentPage(currentTreatmentPage);
    }
  }, [loading, treatmentPage, currentTreatmentPage]);

  useEffect(() => {
    if (!patientId) return;
    let ignore = false;
    setMedicalData({
      patientId,
      loading: true,
      error: "",
      record: null,
      treatments: [],
    });
    const loadMedicalData = async () => {
      try {
        const res = await api.get(
          `/medical-records/patient/${encodeURIComponent(patientId)}`,
        );
        if (
          !res.data ||
          !("medicalRecord" in res.data) ||
          !Array.isArray(res.data.treatments)
        ) {
          throw new Error("Invalid medical record response");
        }
        if (!ignore)
          setMedicalData({
            patientId,
            loading: false,
            error: "",
            record: res.data.medicalRecord,
            treatments: res.data.treatments,
          });
      } catch (err) {
        if (!ignore)
          setMedicalData({
            patientId,
            loading: false,
            error:
              err.response?.data?.message || "Failed to load medical record",
            record: null,
            treatments: [],
          });
      }
    };
    loadMedicalData();
    return () => {
      ignore = true;
    };
  }, [patientId, retry]);

  const formatDate = (date) => {
    if (!date) return "";
    return new Date(date).toLocaleDateString("en-GB");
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
            <h1>Medical Record</h1>
            <p>Your dental health information (read-only)</p>
          </div>

          {loading ? (
            <section className={styles.infoCard} role="status">
              Loading medical record...
            </section>
          ) : error ? (
            <section className={styles.infoCard} role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => setRetry((n) => n + 1)}>
                Retry
              </button>
            </section>
          ) : (
            <>
              {!record && (
                <section className={styles.infoCard}>
                  <p className={styles.emptyText}>
                    No medical record has been created yet.
                  </p>
                </section>
              )}
              <section className={styles.summaryGrid}>
                <div className={styles.summaryCard}>
                  <div className={styles.summaryHeader}>
                    <div className={styles.iconPink}>
                      <Activity size={22} />
                    </div>

                    <div>
                      <h3>Blood Type</h3>
                      <p>Blood group information</p>
                    </div>
                  </div>

                  <strong>{record?.blood_type || "Not recorded"}</strong>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryHeader}>
                    <div className={styles.iconPurple}>
                      <FileText size={22} />
                    </div>

                    <div>
                      <h3>Total Treatments</h3>
                      <p>Dental procedures completed</p>
                    </div>
                  </div>

                  <strong>{treatments.length}</strong>
                </div>
              </section>

              <section className={styles.infoCard}>
                <div className={styles.cardHeader}>
                  <AlertCircle size={20} className={styles.redIcon} />
                  <div>
                    <h2>Allergies</h2>
                    <p>Known allergic reactions</p>
                  </div>
                </div>

                <div className={styles.tags}>
                  {Array.isArray(record?.allergies) &&
                  record.allergies.length > 0 ? (
                    record.allergies.map((item) => (
                      <span className={styles.redTag} key={item}>
                        {item.trim()}
                      </span>
                    ))
                  ) : (
                    <p className={styles.emptyText}>
                      {Array.isArray(record?.allergies)
                        ? "No allergies reported"
                        : "Not recorded"}
                    </p>
                  )}
                </div>
              </section>

              <section className={styles.infoCard}>
                <div className={styles.cardHeader}>
                  <Activity size={20} className={styles.orangeIcon} />
                  <div>
                    <h2>Medical Conditions</h2>
                    <p>Current and past conditions</p>
                  </div>
                </div>

                <div className={styles.tags}>
                  {Array.isArray(record?.conditions) &&
                  record.conditions.length > 0 ? (
                    record.conditions.map((item) => (
                      <span className={styles.orangeTag} key={item}>
                        {item.trim()}
                      </span>
                    ))
                  ) : (
                    <p className={styles.emptyText}>
                      {Array.isArray(record?.conditions)
                        ? "No conditions reported"
                        : "Not recorded"}
                    </p>
                  )}
                </div>
              </section>

              <section className={styles.infoCard}>
                <div className={styles.cardHeader}>
                  <Pill size={20} className={styles.blueIcon} />
                  <div>
                    <h2>Current Medications</h2>
                    <p>Active prescriptions and supplements</p>
                  </div>
                </div>

                {Array.isArray(record?.medications) &&
                record.medications.length > 0 ? (
                  <div className={styles.tags}>
                    {record.medications.map((item) => (
                      <span className={styles.blueTag} key={item}>
                        {item.trim()}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className={styles.emptyText}>
                    {Array.isArray(record?.medications)
                      ? "No current medications"
                      : "Not recorded"}
                  </p>
                )}
              </section>

              <section className={styles.infoCard}>
                <div className={styles.cardHeader}>
                  <Stethoscope size={20} className={styles.darkIcon} />
                  <div>
                    <h2>Doctor's Notes</h2>
                    <p>Additional medical information</p>
                  </div>
                </div>

                <p className={styles.noteText}>
                  {record?.notes || "No notes recorded"}
                </p>
              </section>

              <section className={styles.infoCard}>
                <div className={styles.treatmentHeader}>
                  <div>
                    <h2>Treatment History</h2>
                    <p>Past dental procedures</p>
                  </div>
                </div>

                <div className={styles.treatmentList}>
                  {treatments.length === 0 ? (
                    <p className={styles.emptyText}>No treatments found</p>
                  ) : (
                    paginatedTreatments.map((treatment) => (
                      <div className={styles.treatmentItem} key={treatment.id}>
                        <div>
                          <h3>{treatment.description}</h3>

                          <div className={styles.dateLine}>
                            <CalendarDays size={16} />
                            <span>{formatDate(treatment.date)}</span>
                          </div>

                          {treatment.materials && (
                            <p>Materials: {treatment.materials}</p>
                          )}
                        </div>

                        <span className={styles.price}>₪{treatment.cost}</span>
                      </div>
                    ))
                  )}
                </div>

                {totalTreatmentPages > 1 && (
                  <nav
                    className={styles.pagination}
                    aria-label="Treatment history pagination"
                  >
                    <button
                      type="button"
                      className={styles.paginationArrow}
                      aria-label="Previous page"
                      disabled={currentTreatmentPage === 1}
                      onClick={() =>
                        setTreatmentPage(Math.max(currentTreatmentPage - 1, 1))
                      }
                    >
                      ‹
                    </button>

                    {Array.from({ length: totalTreatmentPages }, (_, index) => {
                      const pageNumber = index + 1;

                      return (
                        <button
                          type="button"
                          key={pageNumber}
                          aria-label={`Page ${pageNumber}`}
                          aria-current={
                            currentTreatmentPage === pageNumber
                              ? "page"
                              : undefined
                          }
                          className={
                            currentTreatmentPage === pageNumber
                              ? `${styles.pageButton} ${styles.activePage}`
                              : styles.pageButton
                          }
                          onClick={() => setTreatmentPage(pageNumber)}
                        >
                          {pageNumber}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      className={styles.paginationArrow}
                      aria-label="Next page"
                      disabled={currentTreatmentPage === totalTreatmentPages}
                      onClick={() =>
                        setTreatmentPage(
                          Math.min(
                            currentTreatmentPage + 1,
                            totalTreatmentPages,
                          ),
                        )
                      }
                    >
                      ›
                    </button>
                  </nav>
                )}
              </section>
            </>
          )}
          <section className={styles.noticeBox}>
            <strong>Note:</strong> This is a read-only view of your medical
            record. If you notice any errors or need to update information,
            please contact the clinic or speak with your dentist during your
            next visit.
          </section>
        </section>
      </main>
    </div>
  );
}

export default MedicalRecords;
