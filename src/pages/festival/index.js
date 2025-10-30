import { useCallback, useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import { useRouter } from 'next/router';

const USER_STORAGE_KEY = 'fleeet-user';
const FESTIVAL_STORAGE_KEY = 'fleeet-festival';
const REQUIRED_HEADERS = ['Email', 'Contact Person', 'Production Name', 'Number of Films', 'Last Date'];

export default function FestivalLanding() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [festival, setFestival] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isUploadInfoOpen, setIsUploadInfoOpen] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [parsedClients, setParsedClients] = useState([]);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [clients, setClients] = useState([]);
  const [clientsError, setClientsError] = useState('');
  const [isClientsLoading, setIsClientsLoading] = useState(false);
  const [hasLoadedClients, setHasLoadedClients] = useState(false);
  const [uploadHistory, setUploadHistory] = useState([]);
  const [historyError, setHistoryError] = useState('');
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false);
  const fileInputRef = useRef(null);

  const resetUploadState = () => {
    setSelectedFileName('');
    setParsedClients([]);
    setUploadError('');
    setUploadSuccess('');
    setIsParsingFile(false);
    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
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
    setClientsError('');

    try {
      const response = await fetch(`/api/festival-clients/get?festival_id=${festival.id}`);

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error || 'Kunde inte hämta deltagare.');
      }

      setClients(Array.isArray(payload.clients) ? payload.clients : []);
      setHasLoadedClients(true);
    } catch (error) {
      console.error('Failed to fetch festival clients', error);
      setClientsError(error.message || 'Kunde inte hämta deltagare.');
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
    setHistoryError('');

    try {
      const response = await fetch(`/api/festival-clients/history?festival_id=${festival.id}`);

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error || 'Kunde inte hämta uppladdningshistoriken.');
      }

      setUploadHistory(Array.isArray(payload.history) ? payload.history : []);
      setHasLoadedHistory(true);
    } catch (error) {
      console.error('Failed to fetch festival upload history', error);
      setHistoryError(error.message || 'Kunde inte hämta uppladdningshistoriken.');
      setUploadHistory([]);
      setHasLoadedHistory(true);
    } finally {
      setIsHistoryLoading(false);
    }
  }, [festival?.id]);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(USER_STORAGE_KEY);
      window.sessionStorage.removeItem(FESTIVAL_STORAGE_KEY);
    }
    router.replace('/');
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const storedUser = window.sessionStorage.getItem(USER_STORAGE_KEY);
    const storedFestival = window.sessionStorage.getItem(FESTIVAL_STORAGE_KEY);

    if (!storedUser) {
      router.replace('/');
      return;
    }

    try {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
    } catch {
      router.replace('/');
      return;
    }

    if (!storedFestival) {
      router.replace('/');
      return;
    }

    try {
      const parsedFestival = JSON.parse(storedFestival);
      setFestival(parsedFestival);
    } catch {
      router.replace('/');
      return;
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    if (!festival?.id) {
      setClients([]);
      setClientsError('');
      setUploadHistory([]);
      setHistoryError('');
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
      if (event.key === 'Escape') {
        setIsUploadInfoOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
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

  const startDate = festival.start_date ? new Date(festival.start_date).toLocaleDateString('sv-SE') : 'Ej satt';
  const endDate = festival.end_date ? new Date(festival.end_date).toLocaleDateString('sv-SE') : 'Ej satt';
  const clientsCount = clients.length;
  const clientsCountText =
    clientsCount === 0
      ? 'Ingen lista uppladdad ännu'
      : clientsCount === 1
        ? '1 deltagare upplagd'
        : `${clientsCount} deltagare upplagda`;
  const visibleClients = clients.slice(0, 8);
  const hasMoreClients = clients.length > visibleClients.length;

  const handleFileSelection = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFileName('');
      setParsedClients([]);
      return;
    }

    setUploadError('');
    setUploadSuccess('');
    setParsedClients([]);
    setSelectedFileName(file.name);
    setIsParsingFile(true);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const xlsxModule = await import('xlsx');
      const XLSX = xlsxModule?.default ?? xlsxModule;
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const [firstSheetName] = workbook.SheetNames;

      if (!firstSheetName) {
        throw new Error('File does not contain any sheets.');
      }

      const worksheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: true, defval: '' });

      if (!rows.length) {
        throw new Error('File is empty.');
      }

      const headerRow = rows[0].map((value) => String(value || '').trim());
      const normalizedHeaderRow = headerRow.map((value) => value.toLowerCase());
      const missingHeaders = REQUIRED_HEADERS.filter(
        (header) => !normalizedHeaderRow.includes(header.toLowerCase())
      );

      if (missingHeaders.length) {
        throw new Error(`Missing required columns: ${missingHeaders.join(', ')}`);
      }

      const headerIndexMap = {};
      headerRow.forEach((header, index) => {
        const normalized = header.toLowerCase();
        if (normalized && !(normalized in headerIndexMap)) {
          headerIndexMap[normalized] = index;
        }
      });

      const toIsoDate = (value) => {
        if (!value && value !== 0) return null;
        if (value instanceof Date) {
          return value.toISOString().split('T')[0];
        }
        if (typeof value === 'number') {
          const parsed = XLSX.SSF?.parse_date_code?.(value);
          if (parsed && parsed.y && parsed.m && parsed.d) {
            const utcDate = new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d));
            return utcDate.toISOString().split('T')[0];
          }
        }
        const trimmed = String(value).trim();
        if (!trimmed) return null;
        const parsed = new Date(trimmed);
        if (Number.isNaN(parsed.getTime())) {
          return null;
        }
        return parsed.toISOString().split('T')[0];
      };

      const parsedRows = [];

      for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
        const row = rows[rowIndex];
        const emailRaw = row[headerIndexMap['email']] ?? '';
        const contactPersonRaw = row[headerIndexMap['contact person']] ?? '';
        const productionNameRaw = row[headerIndexMap['production name']] ?? '';
        const filmsRaw = row[headerIndexMap['number of films']] ?? '';
        const lastDateRaw = row[headerIndexMap['last date']];

        const email = String(emailRaw ?? '').trim();
        const contactPerson = String(contactPersonRaw ?? '').trim();
        const productionName = String(productionNameRaw ?? '').trim();
        const filmsText = filmsRaw === undefined || filmsRaw === null ? '' : String(filmsRaw).trim();

        const numberOfFilmsParsed = (() => {
          if (typeof filmsRaw === 'number' && Number.isFinite(filmsRaw)) {
            return Math.max(0, Math.trunc(filmsRaw));
          }
          if (!filmsText) {
            return 0;
          }
          const normalized = filmsText.replace(',', '.');
          const parsedFloat = Number.parseFloat(normalized);
          if (Number.isNaN(parsedFloat) || parsedFloat < 0) {
            return 0;
          }
          return Math.trunc(parsedFloat);
        })();
        const lastDate = toIsoDate(lastDateRaw);

        const hasContent = [email, contactPerson, productionName, filmsText, lastDate]
          .some((value) => (value ?? '').toString().trim().length > 0);
        if (!hasContent) {
          continue;
        }

        if (!email || !contactPerson || !productionName || !lastDate) {
          throw new Error(`Row ${rowIndex + 1} is missing required values or has an invalid date.`);
        }

        parsedRows.push({
          email,
          contact_person: contactPerson,
          production_name: productionName,
          number_of_films: numberOfFilmsParsed,
          last_date: lastDate,
        });
      }

      if (!parsedRows.length) {
        throw new Error('No valid rows were found in the file.');
      }

      setParsedClients(parsedRows);
    } catch (error) {
      console.error('Failed to parse upload file', error);
      setUploadError(error.message || 'Failed to read the selected file.');
      setSelectedFileName('');
      setParsedClients([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleUploadSubmit = async (event) => {
    event.preventDefault();

    if (!festival?.id) {
      setUploadError('Festivalinformationen saknas. Ladda om sidan och försök igen.');
      return;
    }

    if (!parsedClients.length) {
      setUploadError('Välj en fil och säkerställ att den går att läsa innan du laddar upp.');
      return;
    }

    setIsUploading(true);
    setUploadError('');
    setUploadSuccess('');

    try {
      const response = await fetch('/api/festival-clients/bulk-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        throw new Error(payload?.error || 'Uppladdningen misslyckades.');
      }

      const uploadedCount = payload?.count ?? parsedClients.length;
      setUploadSuccess(`Klart! ${uploadedCount} deltagare importerades och den tidigare listan ersattes.`);
      setParsedClients([]);
      setSelectedFileName('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      fetchFestivalClients();
      fetchFestivalUploadHistory();
    } catch (error) {
      console.error('Failed to upload clients', error);
      setUploadError(error.message || 'Något gick fel vid uppladdningen.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <>
      <Head>
        <title>{festival.name ?? 'Festival'} | Fleeet Film Upload</title>
        <meta name="description" content="Översikt av festivalens uppladdningsinformation." />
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
                    alt={`Logotyp för ${festival.name ?? 'festivalen'}`}
                    width={120}
                    height={120}
                    unoptimized
                    style={{ width: '100%', height: 'auto', objectFit: 'contain' }}
                  />
                ) : (
                  <span>{(festival.name ?? 'Festival')[0]?.toUpperCase() ?? 'F'}</span>
                )}
              </div>
              <div>
                <p>Festivalportal</p>
                <h1>{festival.name ?? 'Din festival'}</h1>
              </div>
            </div>
            <div className="landing__masthead-actions">
              {user?.email && <p className="landing__subtitle">Inloggad som {user.email}</p>}
              <button type="button" className="button-ghost" onClick={() => router.push('/?edit=1')}>
                Ändra festivalinfo
              </button>
              <button type="button" className="button-ghost button-ghost--danger" onClick={handleLogout}>
                Logga ut
              </button>
            </div>
          </header>

          <section className="landing__hero">
            <div className="landing__hero-text">
              <h2>Planera utskick till uppladdare</h2>
              <p>
                Ladda upp listan över deltagande filmskapare så tar vi hand om det fortsatta utskicket.
                Instruktionstexten nedan används som e-postmeddelande till varje uppladdare.
              </p>
              <div className="landing__hero-actions">
                <button type="button" className="landing__cta" onClick={openUploadInfo}>
                  Upload CSV/Excel File
                </button>
                <span className="landing__hero-count">{clientsCountText}</span>
              </div>
              <p className="landing__note">
                En ny uppladdning ersätter alltid den tidigare deltagarlistan. Historiken visar vem som laddade upp senast.
              </p>
            </div>
          </section>

          <section className="landing__main">
            <article className="landing__card landing__card--clients landing__card--spotlight">
              <div className="landing__card-header">
                <h2>Deltagare</h2>
                <button
                  type="button"
                  className="button-ghost landing__refresh"
                  onClick={() => fetchFestivalClients()}
                  disabled={isClientsLoading || !festival?.id}
                >
                  {isClientsLoading ? 'Uppdaterar...' : 'Uppdatera lista'}
                </button>
              </div>
              {!hasLoadedClients && isClientsLoading && (
                <p className="landing__note">Hämtar deltagare...</p>
              )}
              {clientsError && (
                <p className="form-error">{clientsError}</p>
              )}
              {!isClientsLoading && !clientsError && hasLoadedClients && clients.length === 0 && (
                <p className="landing__note">
                  Ingen deltagarlista har laddats upp ännu. Ladda upp en fil så visas kontakterna här.
                </p>
              )}
              {!clientsError && visibleClients.length > 0 && (
                <>
                  <div className="landing__clients-table" role="table" aria-label="Importerade deltagare">
                    <div className="landing__clients-row landing__clients-row--header" role="row">
                      <span role="columnheader">Email</span>
                      <span role="columnheader">Kontakt</span>
                      <span role="columnheader">Produktion</span>
                      <span role="columnheader">Filmer</span>
                      <span role="columnheader">Deadline</span>
                    </div>
                    {visibleClients.map((client) => (
                      <div className="landing__clients-row" role="row" key={client.id ?? client.email}>
                        <span role="cell">{client.email}</span>
                        <span role="cell">{client.contact_person}</span>
                        <span role="cell">{client.production_name}</span>
                        <span role="cell">{client.number_of_films}</span>
                        <span role="cell">{client.last_date || 'Ej satt'}</span>
                      </div>
                    ))}
                  </div>
                  <p className="landing__note">
                    Visar {visibleClients.length} av {clients.length} deltagare.
                    {hasMoreClients && ` ${clients.length - visibleClients.length} ytterligare visas efter export.`}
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
                    {isHistoryLoading ? 'Hämtar...' : 'Uppdatera'}
                  </button>
                </div>
                {!hasLoadedHistory && isHistoryLoading && (
                  <p className="landing__note">Hämtar historik...</p>
                )}
                {historyError && (
                  <p className="form-error">{historyError}</p>
                )}
                {!isHistoryLoading && !historyError && hasLoadedHistory && uploadHistory.length === 0 && (
                  <p className="landing__note">
                    Ingen uppladdning har registrerats ännu. När en fil laddas upp visas den här.
                  </p>
                )}
                {!historyError && uploadHistory.length > 0 && (
                  <ul className="landing__history" aria-label="Tidigare uppladdningar">
                    {uploadHistory.map((entry) => {
                      const uploadDate = entry.created_at
                        ? new Date(entry.created_at).toLocaleString('sv-SE', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : 'Okänt datum';
                      const parsedRowCount = Number(entry.row_count);
                      const rowCount = Number.isFinite(parsedRowCount) ? parsedRowCount : 0;
                      const rowCountText = rowCount === 1 ? '1 kontakt' : `${rowCount} kontakter`;
                      const key = entry.id ?? `${entry.created_at ?? 'unknown'}-${entry.file_name ?? 'file'}`;

                      return (
                        <li className="landing__history-item" key={key}>
                          <span className="landing__history-date">{uploadDate}</span>
                          <span className="landing__history-details">
                            {rowCountText}
                            {entry.file_name ? ` · ${entry.file_name}` : ''}
                          </span>
                          {entry.uploader_email && (
                            <span className="landing__history-meta">Av {entry.uploader_email}</span>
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
                  Säkerställ att tidsfönstret täcker hela uppladdningsperioden innan listan skickas ut.
                </p>
              </article>
              <article className="landing__card landing__card--email">
                <h2>E-post till uppladdare</h2>
                <p>
                  {festival.user_instructions?.trim() || 'Ingen text har angetts ännu. Lägg till detaljerade instruktioner så att uppladdarna vet exakt hur de ska förbereda sina filmer.'}
                </p>
                <p className="landing__note">
                  Texten skickas tillsammans med inloggningsinstruktioner när CSV/Excel-filen laddas upp.
                </p>
              </article>
              <article className="landing__card landing__card--notes">
                <h2>Interna anteckningar</h2>
                <p>
                  {festival.client_instructions?.trim() || 'Inga interna anteckningar tillagda. Kom ihåg att beskriva ev. särskilda logistiska steg för festivalteamet.'}
                </p>
              </article>
            </div>
          </section>

          <footer className="landing__footer">
            <span>Behöver ni justera uppgifterna? Välj &ldquo;Ändra festivalinfo&rdquo; för att uppdatera uppgifterna innan utskick.</span>
            <span>{festival.name ?? 'Festivalen'} · {startDate} – {endDate}</span>
          </footer>
        </section>
      </main>

      {isUploadInfoOpen && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="uploadRequirementsTitle">
          <div className="modal__overlay" onClick={closeUploadInfo} />
          <div className="modal__dialog">
            <header className="modal__header">
              <h3 id="uploadRequirementsTitle">Required file columns</h3>
              <button type="button" className="modal__close" aria-label="Close" onClick={closeUploadInfo}>
                X
              </button>
            </header>
            <form className="modal__form" onSubmit={handleUploadSubmit}>
              <div className="modal__body">
                <p>Make sure your CSV or Excel file keeps the header row exactly as listed below:</p>
                <ul>
                  <li><code>Email</code></li>
                  <li><code>Contact Person</code></li>
                  <li><code>Production Name</code></li>
                  <li><code>Number of Films</code></li>
                  <li><code>Last Date</code></li>
                </ul>
                <p className="modal__note">
                  Include one row per participant. Extra columns are ignored, but missing required headers will block the upload.
                </p>
                <p className="modal__note">
                  <strong>Observera:</strong> Den senaste uppladdade filen ersätter alltid tidigare deltagarlistor.
                </p>
                <label htmlFor="festival-client-upload">Choose CSV or Excel file</label>
                <input
                  id="festival-client-upload"
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileSelection}
                  disabled={isParsingFile || isUploading}
                />
                {selectedFileName && (
                  <p className="modal__note">Selected file: {selectedFileName}</p>
                )}
                {isParsingFile && <p className="modal__note">Reading file, please wait...</p>}
                {parsedClients.length > 0 && !isParsingFile && (
                  <div className="modal__preview">
                    <p>
                      Ready to upload <strong>{parsedClients.length}</strong>{' '}
                      {parsedClients.length === 1 ? 'participant' : 'participants'}.
                    </p>
                    <div className="modal__preview-table" role="table" aria-label="Preview of parsed clients">
                      <div className="modal__preview-row modal__preview-row--header" role="row">
                        <span role="columnheader">Email</span>
                        <span role="columnheader">Contact Person</span>
                        <span role="columnheader">Production</span>
                        <span role="columnheader">Films</span>
                        <span role="columnheader">Last Date</span>
                      </div>
                      {parsedClients.slice(0, 5).map((client, index) => (
                        <div className="modal__preview-row" role="row" key={`${client.email}-${index}`}>
                          <span role="cell">{client.email}</span>
                          <span role="cell">{client.contact_person}</span>
                          <span role="cell">{client.production_name}</span>
                          <span role="cell">{client.number_of_films}</span>
                          <span role="cell">{client.last_date}</span>
                        </div>
                      ))}
                      {parsedClients.length > 5 && (
                        <p className="modal__note">
                          Showing first 5 entries. {parsedClients.length - 5} more{' '}
                          {parsedClients.length - 5 === 1 ? 'row' : 'rows'} will be uploaded.
                        </p>
                      )}
                    </div>
                  </div>
                )}
                {uploadError && <p className="form-error">{uploadError}</p>}
                {uploadSuccess && <p className="form-success">{uploadSuccess}</p>}
              </div>
              <footer className="modal__footer">
                <button type="button" className="button-ghost" onClick={closeUploadInfo}>
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isParsingFile || isUploading || parsedClients.length === 0}
                >
                  {isUploading ? 'Uploading...' : 'Upload participants'}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
