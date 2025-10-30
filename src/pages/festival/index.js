import { useCallback, useEffect, useRef, useState } from "react";
import Head from "next/head";
import Image from "next/image";
import { useRouter } from "next/router";

const USER_STORAGE_KEY = "fleeet-user";
const FESTIVAL_STORAGE_KEY = "fleeet-festival";
const REQUIRED_HEADERS = [
  "Film_ID",
  "Contact_Email",
  "Contact_Name",
  "Film_Title_Display",
  "Film_Title_Original",
  "Festival_Section",
];
const MAX_FILM_ID_LENGTH = 100;

export default function FestivalLanding() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [festival, setFestival] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isUploadInfoOpen, setIsUploadInfoOpen] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [parsedClients, setParsedClients] = useState([]);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [clients, setClients] = useState([]);
  const [clientsError, setClientsError] = useState("");
  const [isClientsLoading, setIsClientsLoading] = useState(false);
  const [hasLoadedClients, setHasLoadedClients] = useState(false);
  const [uploadHistory, setUploadHistory] = useState([]);
  const [historyError, setHistoryError] = useState("");
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false);
  const fileInputRef = useRef(null);

  const resetUploadState = () => {
    setSelectedFileName("");
    setParsedClients([]);
    setUploadError("");
    setUploadSuccess("");
    setIsParsingFile(false);
    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const openUploadInfo = () => {
    resetUploadState();
    setIsUploadInfoOpen(true);
  };
  const closeUploadInfo = () => {
    resetUploadState();
    setIsUploadInfoOpen(false);
  };

  const fetchFestivalClients = useCallback(async () => {
    if (!festival?.id) {
      return;
    }

    setIsClientsLoading(true);
    setClientsError("");

    try {
      const response = await fetch(
        `/api/festival-clients/get?festival_id=${festival.id}`
      );

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error || "Kunde inte hämta filmer.");
      }

      setClients(Array.isArray(payload.clients) ? payload.clients : []);
      setHasLoadedClients(true);
    } catch (error) {
      console.error("Failed to fetch festival films", error);
      setClientsError(error.message || "Kunde inte hämta filmer.");
      setHasLoadedClients(true);
    } finally {
      setIsClientsLoading(false);
    }
  }, [festival?.id]);

  const fetchFestivalUploadHistory = useCallback(async () => {
    if (!festival?.id) {
      return;
    }

    setIsHistoryLoading(true);
    setHistoryError("");

    try {
      const response = await fetch(
        `/api/festival-clients/history?festival_id=${festival.id}`
      );

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.success) {
        throw new Error(
          payload?.error || "Kunde inte hämta uppladdningshistoriken."
        );
      }

      setUploadHistory(Array.isArray(payload.history) ? payload.history : []);
      setHasLoadedHistory(true);
    } catch (error) {
      console.error("Failed to fetch festival upload history", error);
      setHistoryError(
        error.message || "Kunde inte hämta uppladdningshistoriken."
      );
      setUploadHistory([]);
      setHasLoadedHistory(true);
    } finally {
      setIsHistoryLoading(false);
    }
  }, [festival?.id]);

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(USER_STORAGE_KEY);
      window.sessionStorage.removeItem(FESTIVAL_STORAGE_KEY);
    }
    router.replace("/");
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedUser = window.sessionStorage.getItem(USER_STORAGE_KEY);
    const storedFestival = window.sessionStorage.getItem(FESTIVAL_STORAGE_KEY);

    if (!storedUser) {
      router.replace("/");
      return;
    }

    try {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
    } catch {
      router.replace("/");
      return;
    }

    if (!storedFestival) {
      router.replace("/");
      return;
    }

    try {
      const parsedFestival = JSON.parse(storedFestival);
      setFestival(parsedFestival);
    } catch {
      router.replace("/");
      return;
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    if (!festival?.id) {
      setClients([]);
      setClientsError("");
      setUploadHistory([]);
      setHistoryError("");
      setHasLoadedClients(false);
      setHasLoadedHistory(false);
      setIsClientsLoading(false);
      setIsHistoryLoading(false);
      return;
    }

    fetchFestivalClients();
    fetchFestivalUploadHistory();
  }, [festival?.id, fetchFestivalClients, fetchFestivalUploadHistory]);

  useEffect(() => {
    if (!isUploadInfoOpen) {
      return;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsUploadInfoOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isUploadInfoOpen]);

  if (loading) {
    return (
      <>
        <Head>
          <title>Festivalöversikt | Fleeet Film Upload</title>
        </Head>
        <main className="layout layout--landing">
          <section className="landing">
            <p>Laddar festivalinformation...</p>
          </section>
        </main>
      </>
    );
  }

  if (!festival) {
    return null;
  }

  const startDate = festival.start_date
    ? new Date(festival.start_date).toLocaleDateString("sv-SE")
    : "Ej satt";
  const endDate = festival.end_date
    ? new Date(festival.end_date).toLocaleDateString("sv-SE")
    : "Ej satt";
  const clientsCount = clients.length;
  const clientsCountText =
    clientsCount === 0
      ? "Ingen lista uppladdad ännu"
      : clientsCount === 1
      ? "1 film registrerad"
      : `${clientsCount} filmer registrerade`;
  const visibleClients = clients.slice(0, 8);
  const hasMoreClients = clients.length > visibleClients.length;

  const handleFileSelection = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFileName("");
      setParsedClients([]);
      return;
    }

    setUploadError("");
    setUploadSuccess("");
    setParsedClients([]);
    setSelectedFileName(file.name);
    setIsParsingFile(true);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const xlsxModule = await import("xlsx");
      const XLSX = xlsxModule?.default ?? xlsxModule;
      const workbook = XLSX.read(arrayBuffer, { type: "array" });
      const [firstSheetName] = workbook.SheetNames;

      if (!firstSheetName) {
        throw new Error("File does not contain any sheets.");
      }

      const worksheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        raw: true,
        defval: "",
      });

      if (!rows.length) {
        throw new Error("File is empty.");
      }

      const headerRow = rows[0].map((value) => String(value || "").trim());
      const normalizedHeaderRow = headerRow.map((value) => value.toLowerCase());
      const missingHeaders = REQUIRED_HEADERS.filter(
        (header) => !normalizedHeaderRow.includes(header.toLowerCase())
      );

      if (missingHeaders.length) {
        throw new Error(
          `Missing required columns: ${missingHeaders.join(", ")}`
        );
      }

      const headerIndexMap = {};
      headerRow.forEach((header, index) => {
        const normalized = String(header ?? "").trim().toLowerCase();
        if (!normalized) {
          return;
        }
        const variants = new Set([
          normalized,
          normalized.replace(/\s+/g, "_"),
          normalized.replace(/[\s_]+/g, ""),
        ]);
        variants.forEach((variant) => {
          if (variant && !(variant in headerIndexMap)) {
            headerIndexMap[variant] = index;
          }
        });
      });

      const getCellValue = (row, key) => {
        const variants = [
          key,
          key.replace(/_/g, " "),
          key.replace(/_/g, ""),
        ].map((value) => value.toLowerCase());

        for (const variant of variants) {
          const index = headerIndexMap[variant];
          if (index !== undefined) {
            return row[index] ?? "";
          }
        }
        return "";
      };

      const parsedRows = [];

      for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
        const row = rows[rowIndex];

        const filmId = String(getCellValue(row, "film_id") ?? "")
          .trim()
          .slice(0, MAX_FILM_ID_LENGTH);
        const contactEmail = String(getCellValue(row, "contact_email") ?? "").trim();
        const contactName = String(getCellValue(row, "contact_name") ?? "").trim();
        const filmTitleDisplay = String(
          getCellValue(row, "film_title_display") ?? ""
        ).trim();
        const filmTitleOriginal = String(
          getCellValue(row, "film_title_original") ?? ""
        ).trim();
        const festivalSection = String(
          getCellValue(row, "festival_section") ?? ""
        ).trim();

        const hasContent = [
          filmId,
          contactEmail,
          contactName,
          filmTitleDisplay,
          filmTitleOriginal,
          festivalSection,
        ].some((value) => value.length > 0);
        if (!hasContent) {
          continue;
        }

        if (
          !filmId ||
          !contactEmail ||
          !contactName ||
          !filmTitleDisplay ||
          !filmTitleOriginal ||
          !festivalSection
        ) {
          throw new Error(
            `Row ${
              rowIndex + 1
            } is missing one of the required fields (film_id, contact_email, contact_name, film_title_display, film_title_original, festival_section).`
          );
        }

        parsedRows.push({
          film_id: filmId,
          contact_email: contactEmail,
          contact_name: contactName,
          film_title_display: filmTitleDisplay,
          film_title_original: filmTitleOriginal,
          festival_section: festivalSection,
        });
      }

      if (!parsedRows.length) {
        throw new Error("No valid rows were found in the file.");
      }

      setParsedClients(parsedRows);
    } catch (error) {
      console.error("Failed to parse upload file", error);
      setUploadError(error.message || "Failed to read the selected file.");
      setSelectedFileName("");
      setParsedClients([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleUploadSubmit = async (event) => {
    event.preventDefault();

    if (!festival?.id) {
      setUploadError(
        "Festivalinformationen saknas. Ladda om sidan och försök igen."
      );
      return;
    }

    if (!parsedClients.length) {
      setUploadError(
        "Välj en fil och säkerställ att den går att läsa innan du laddar upp."
      );
      return;
    }

    setIsUploading(true);
    setUploadError("");
    setUploadSuccess("");

    try {
      const response = await fetch("/api/festival-clients/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          festival_id: festival.id,
          rows: parsedClients,
          uploader_id: user?.id ?? null,
          uploader_email: user?.email ?? null,
          file_name: selectedFileName || null,
        }),
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error || "Uppladdningen misslyckades.");
      }

      const uploadedCount = payload?.count ?? parsedClients.length;
      setUploadSuccess(
        `Klart! ${uploadedCount} filmer importerades och den tidigare filmlistan ersattes.`
      );
      setParsedClients([]);
      setSelectedFileName("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      fetchFestivalClients();
      fetchFestivalUploadHistory();
    } catch (error) {
      console.error("Failed to upload films", error);
      setUploadError(error.message || "Något gick fel vid uppladdningen.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <>
      <Head>
        <title>{festival.name ?? "Festival"} | Fleeet Film Upload</title>
        <meta
          name="description"
          content="Översikt av festivalens uppladdningsinformation."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <main className="layout layout--landing">
        <section className="landing">
          <header className="landing__masthead">
            <div className="landing__brand">
              <div className="landing__logo">
                {festival.logo ? (
                  <Image
                    src={`data:image/*;base64,${festival.logo}`}
                    alt={`Logotyp för ${festival.name ?? "festivalen"}`}
                    width={120}
                    height={120}
                    unoptimized
                    style={{
                      width: "100%",
                      height: "auto",
                      objectFit: "contain",
                    }}
                  />
                ) : (
                  <span>
                    {(festival.name ?? "Festival")[0]?.toUpperCase() ?? "F"}
                  </span>
                )}
              </div>
              <div>
                <p>Festivalportal</p>
                <h1>{festival.name ?? "Din festival"}</h1>
              </div>
            </div>
            <div className="landing__masthead-actions">
              {user?.email && (
                <p className="landing__subtitle">Inloggad som {user.email}</p>
              )}
              <button
                type="button"
                className="button-ghost"
                onClick={() => router.push("/?edit=1")}
              >
                Ändra festivalinfo
              </button>
              <button
                type="button"
                className="button-ghost button-ghost--danger"
                onClick={handleLogout}
              >
                Logga ut
              </button>
            </div>
          </header>

          <section className="landing__hero">
            <div className="landing__hero-text">
              <h2>Planera utskick till filmteam</h2>
              <p>
                Ladda upp filmlistan med kontaktuppgifter så tar vi hand om det
                fortsatta utskicket. Instruktionstexten nedan används som
                e-postmeddelande till varje uppladdare.
              </p>
              <div className="landing__hero-actions">
                <button
                  type="button"
                  className="landing__cta"
                  onClick={openUploadInfo}
                >
                  Upload CSV/Excel File
                </button>
                <span className="landing__hero-count">{clientsCountText}</span>
              </div>
              <p className="landing__note">
                En ny uppladdning ersätter alltid den tidigare filmlistan.
                Historiken visar vem som laddade upp senast.
              </p>
            </div>
          </section>

          <section className="landing__main">
            <article className="landing__card landing__card--clients landing__card--spotlight">
              <div className="landing__card-header">
                <h2>Filmer</h2>
                <button
                  type="button"
                  className="button-ghost landing__refresh"
                  onClick={() => fetchFestivalClients()}
                  disabled={isClientsLoading || !festival?.id}
                >
                  {isClientsLoading ? "Uppdaterar..." : "Uppdatera lista"}
                </button>
              </div>
              {!hasLoadedClients && isClientsLoading && (
                <p className="landing__note">Hämtar filmer...</p>
              )}
              {clientsError && <p className="form-error">{clientsError}</p>}
              {!isClientsLoading &&
                !clientsError &&
                hasLoadedClients &&
                clients.length === 0 && (
                  <p className="landing__note">
                    Ingen filmlista har laddats upp ännu. Ladda upp en fil så
                    visas posterna här.
                  </p>
                )}
              {!clientsError && visibleClients.length > 0 && (
                <>
                  <div
                    className="landing__clients-table"
                    role="table"
                    aria-label="Importerade filmer"
                  >
                    <div
                      className="landing__clients-row landing__clients-row--header"
                      role="row"
                    >
                      <span role="columnheader">Film-ID</span>
                      <span role="columnheader">Titel</span>
                      <span role="columnheader">Originaltitel</span>
                      <span role="columnheader">Sektion</span>
                      <span role="columnheader">Kontakt</span>
                      <span role="columnheader">E-post</span>
                    </div>
                    {visibleClients.map((film) => (
                      <div
                        className="landing__clients-row"
                        role="row"
                        key={film.id ?? film.film_id}
                      >
                        <span role="cell">{film.film_id}</span>
                        <span role="cell">{film.film_title_display}</span>
                        <span role="cell">{film.film_title_original}</span>
                        <span role="cell">{film.festival_section}</span>
                        <span role="cell">{film.contact_name}</span>
                        <span role="cell">{film.contact_email}</span>
                      </div>
                    ))}
                  </div>
                  <p className="landing__note">
                    Visar {visibleClients.length} av {clients.length} filmer.
                    {hasMoreClients &&
                      ` ${clients.length - visibleClients.length} ytterligare filmer visas efter export.`}
                  </p>
                </>
              )}
            </article>
            <div className="landing__subgrid">
              <article className="landing__card landing__card--history">
                <div className="landing__card-header">
                  <h2>Uppladdningshistorik</h2>
                  <button
                    type="button"
                    className="button-ghost landing__refresh"
                    onClick={() => fetchFestivalUploadHistory()}
                    disabled={isHistoryLoading || !festival?.id}
                  >
                    {isHistoryLoading ? "Hämtar..." : "Uppdatera"}
                  </button>
                </div>
                {!hasLoadedHistory && isHistoryLoading && (
                  <p className="landing__note">Hämtar historik...</p>
                )}
                {historyError && <p className="form-error">{historyError}</p>}
                {!isHistoryLoading &&
                  !historyError &&
                  hasLoadedHistory &&
                  uploadHistory.length === 0 && (
                    <p className="landing__note">
                      Ingen uppladdning har registrerats ännu. När en fil laddas
                      upp visas den här.
                    </p>
                  )}
                {!historyError && uploadHistory.length > 0 && (
                  <ul
                    className="landing__history"
                    aria-label="Tidigare uppladdningar"
                  >
                    {uploadHistory.map((entry) => {
                      const uploadDate = entry.created_at
                        ? new Date(entry.created_at).toLocaleString("sv-SE", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })
                        : "Okänt datum";
                      const parsedRowCount = Number(entry.row_count);
                      const rowCount = Number.isFinite(parsedRowCount)
                        ? parsedRowCount
                        : 0;
                      const rowCountText =
                        rowCount === 1 ? "1 film" : `${rowCount} filmer`;
                      const key =
                        entry.id ??
                        `${entry.created_at ?? "unknown"}-${
                          entry.file_name ?? "file"
                        }`;

                      return (
                        <li className="landing__history-item" key={key}>
                          <span className="landing__history-date">
                            {uploadDate}
                          </span>
                          <span className="landing__history-details">
                            {rowCountText}
                            {entry.file_name ? ` · ${entry.file_name}` : ""}
                          </span>
                          {entry.uploader_email && (
                            <span className="landing__history-meta">
                              Av {entry.uploader_email}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </article>
              <article className="landing__card landing__card--timeline">
                <h2>Festivalens tidslinje</h2>
                <ul className="landing__dates">
                  <li>
                    <span className="label">Öppning</span>
                    <span>{startDate}</span>
                  </li>
                  <li>
                    <span className="label">Stängning</span>
                    <span>{endDate}</span>
                  </li>
                </ul>
                <p className="landing__note">
                  Säkerställ att tidsfönstret täcker hela uppladdningsperioden
                  innan listan skickas ut.
                </p>
              </article>
              <article className="landing__card landing__card--email">
                <h2>E-post till uppladdare</h2>
                <p>
                  {festival.user_instructions?.trim() ||
                    "Ingen text har angetts ännu. Lägg till detaljerade instruktioner så att uppladdarna vet exakt hur de ska förbereda sina filmer."}
                </p>
                <p className="landing__note">
                  Texten skickas tillsammans med inloggningsinstruktioner när
                  CSV/Excel-filen laddas upp.
                </p>
              </article>
              <article className="landing__card landing__card--notes">
                <h2>Interna anteckningar</h2>
                <p>
                  {festival.client_instructions?.trim() ||
                    "Inga interna anteckningar tillagda. Kom ihåg att beskriva ev. särskilda logistiska steg för festivalteamet."}
                </p>
              </article>
            </div>
          </section>

          <footer className="landing__footer">
            <span>
              Behöver ni justera uppgifterna? Välj &ldquo;Ändra
              festivalinfo&rdquo; för att uppdatera uppgifterna innan utskick.
            </span>
            <span>
              {festival.name ?? "Festivalen"} · {startDate} – {endDate}
            </span>
          </footer>
        </section>
      </main>

      {isUploadInfoOpen && (
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="uploadRequirementsTitle"
        >
          <div className="modal__overlay" onClick={closeUploadInfo} />
          <div className="modal__dialog">
            <header className="modal__header">
              <h3 id="uploadRequirementsTitle">Required file columns</h3>
              <button
                type="button"
                className="modal__close"
                aria-label="Close"
                onClick={closeUploadInfo}
              >
                X
              </button>
            </header>
            <form className="modal__form" onSubmit={handleUploadSubmit}>
              <div className="modal__body">
                <p>
                  Make sure your CSV or Excel file keeps the header row exactly
                  as listed below:
                </p>
                <ul>
                  <li>
                    <code>Film_ID</code>
                  </li>
                  <li>
                    <code>Contact_Email</code>
                  </li>
                  <li>
                    <code>Contact_Name</code>
                  </li>
                  <li>
                    <code>Film_Title_Display</code>
                  </li>
                  <li>
                    <code>Film_Title_Original</code>
                  </li>
                  <li>
                    <code>Festival_Section</code>
                  </li>
                </ul>
                <p className="modal__note">
                  Include one row per film. Extra columns are ignored, but
                  missing required headers will block the upload.
                </p>
                <p className="modal__note">
                  <strong>Observera:</strong> Den senaste uppladdade filen
                  ersätter alltid tidigare filmlistor.
                </p>
                <label htmlFor="festival-client-upload">
                  Choose CSV or Excel file
                </label>
                <input
                  id="festival-client-upload"
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileSelection}
                  disabled={isParsingFile || isUploading}
                />
                {selectedFileName && (
                  <p className="modal__note">
                    Selected file: {selectedFileName}
                  </p>
                )}
                {isParsingFile && (
                  <p className="modal__note">Reading file, please wait...</p>
                )}
                {parsedClients.length > 0 && !isParsingFile && (
                  <div className="modal__preview">
                    <p>
                      Ready to upload <strong>{parsedClients.length}</strong>{" "}
                      {parsedClients.length === 1 ? "film" : "films"}.
                    </p>
                    <div
                      className="modal__preview-table"
                      role="table"
                      aria-label="Preview of parsed films"
                    >
                      <div
                        className="modal__preview-row modal__preview-row--header"
                        role="row"
                      >
                        <span role="columnheader">Film-ID</span>
                        <span role="columnheader">Titel</span>
                        <span role="columnheader">Originaltitel</span>
                        <span role="columnheader">Sektion</span>
                        <span role="columnheader">Kontakt</span>
                        <span role="columnheader">E-post</span>
                      </div>
                      {parsedClients.slice(0, 5).map((film, index) => (
                        <div
                          className="modal__preview-row"
                          role="row"
                          key={`${film.film_id}-${index}`}
                        >
                          <span role="cell">{film.film_id}</span>
                          <span role="cell">{film.film_title_display}</span>
                          <span role="cell">{film.film_title_original}</span>
                          <span role="cell">{film.festival_section}</span>
                          <span role="cell">{film.contact_name}</span>
                          <span role="cell">{film.contact_email}</span>
                        </div>
                      ))}
                      {parsedClients.length > 5 && (
                        <p className="modal__note">
                          Showing first 5 entries. {parsedClients.length - 5}{" "}
                          more {parsedClients.length - 5 === 1 ? "row" : "rows"}{" "}
                          will be uploaded.
                        </p>
                      )}
                    </div>
                  </div>
                )}
                {uploadError && <p className="form-error">{uploadError}</p>}
                {uploadSuccess && (
                  <p className="form-success">{uploadSuccess}</p>
                )}
              </div>
              <footer className="modal__footer">
                <button
                  type="button"
                  className="button-ghost"
                  onClick={closeUploadInfo}
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={
                    isParsingFile || isUploading || parsedClients.length === 0
                  }
                >
                  {isUploading ? "Uploading..." : "Upload films"}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
