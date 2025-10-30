import { useEffect, useState, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';

const USER_STORAGE_KEY = 'fleeet-user';
const FESTIVAL_STORAGE_KEY = 'fleeet-festival';
const TOKEN_STORAGE_KEY = 'fleeet-token';

function base64UrlDecode(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);

  if (typeof window !== 'undefined' && typeof window.atob === 'function') {
    return window.atob(padded);
  }

  return Buffer.from(padded, 'base64').toString('utf8');
}

function decodeJwtPayload(rawToken) {
  if (!rawToken) return null;
  const parts = rawToken.split('.');
  if (parts.length < 2) return null;

  try {
    return JSON.parse(base64UrlDecode(parts[1]));
  } catch {
    return null;
  }
}

function isTokenValid(rawToken) {
  const payload = decodeJwtPayload(rawToken);
  if (!payload?.exp) return false;
  return payload.exp * 1000 > Date.now();
}

const initialFestivalForm = {
  name: '',
  start_date: '',
  end_date: '',
  client_instructions: '',
  user_instructions: '',
};

export default function Home() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [festival, setFestival] = useState(null);
  const [token, setToken] = useState(null);
  const [loginError, setLoginError] = useState('');
  const [loginForm, setLoginForm] = useState({
    email: '',
    password: ''
  });
  const [festivalForm, setFestivalForm] = useState({ ...initialFestivalForm });
  const [logoFileName, setLogoFileName] = useState('');
  const [logoBase64, setLogoBase64] = useState('');
  const [festivalError, setFestivalError] = useState('');

  const persistUser = useCallback((userData) => {
    setUser(userData);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
    }
  }, []);

  const persistFestival = useCallback((festivalData) => {
    setFestival(festivalData);
    if (typeof window !== 'undefined') {
      if (festivalData) {
        window.sessionStorage.setItem(FESTIVAL_STORAGE_KEY, JSON.stringify(festivalData));
      } else {
        window.sessionStorage.removeItem(FESTIVAL_STORAGE_KEY);
      }
    }
  }, []);

  const persistToken = useCallback((tokenValue) => {
    setToken(tokenValue);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, tokenValue);
    }
  }, []);

  const resetFestivalDraft = useCallback(() => {
    setFestivalForm({ ...initialFestivalForm });
    setLogoFileName('');
    setLogoBase64('');
  }, []);

  const fetchFestivalById = useCallback(async (festivalId, tokenValue) => {
    if (!festivalId) {
      return { festival: null, notFound: true };
    }

    setFestivalError('');

    try {
      const options = tokenValue
        ? {
            headers: {
              Authorization: `Bearer ${tokenValue}`,
            },
          }
        : undefined;

      const response = await fetch(`/api/festivals/get?id=${festivalId}`, options);

      if (response.status === 404) {
        return { festival: null, notFound: true };
      }

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.success || !payload?.festival) {
        throw new Error(payload?.error || 'Kunde inte hämta festivaldata.');
      }

      return { festival: payload.festival, notFound: false };
    } catch (error) {
      console.error('Failed to fetch festival data', error);
      setFestivalError(error.message || 'Kunde inte hämta festivaldata.');
      return { festival: null, notFound: false };
    }
  }, []);

  useEffect(() => {
    if (!router.isReady || typeof window === 'undefined') return;

    let cancelled = false;

    const bootstrap = async () => {
      let storedUser = null;
      let storedFestival = null;

      const rawToken = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
      const rawUser = window.sessionStorage.getItem(USER_STORAGE_KEY);
      const rawFestival = window.sessionStorage.getItem(FESTIVAL_STORAGE_KEY);

      const hasValidToken = rawToken ? isTokenValid(rawToken) : false;

      if (hasValidToken) {
        setToken(rawToken);
      } else if (rawToken) {
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      }

      if (rawUser) {
        try {
          storedUser = JSON.parse(rawUser);
        } catch {
          window.sessionStorage.removeItem(USER_STORAGE_KEY);
        }
      }

      if (rawFestival) {
        try {
          storedFestival = JSON.parse(rawFestival);
        } catch {
          window.sessionStorage.removeItem(FESTIVAL_STORAGE_KEY);
        }
      }

      if (!hasValidToken) {
        if (cancelled) return;
        setIsAuthenticated(false);
        setUser(null);
        setFestival(null);
        setToken(null);
        resetFestivalDraft();
        window.sessionStorage.removeItem(USER_STORAGE_KEY);
        window.sessionStorage.removeItem(FESTIVAL_STORAGE_KEY);
        return;
      }

      if (storedUser) {
        setUser(storedUser);
        setIsAuthenticated(true);
      }

      if (router.query.edit === '1') {
        if (storedFestival) {
          setFestival(storedFestival);
          setFestivalForm({
            name: storedFestival.name ?? '',
            start_date: storedFestival.start_date ?? '',
            end_date: storedFestival.end_date ?? '',
            client_instructions: storedFestival.client_instructions ?? '',
            user_instructions: storedFestival.user_instructions ?? '',
          });
          return;
        }

        if (storedUser?.festivalId) {
          const result = await fetchFestivalById(storedUser.festivalId, rawToken);
          if (cancelled) return;

          if (result.festival) {
            persistFestival(result.festival);
            setFestivalForm({
              name: result.festival.name ?? '',
              start_date: result.festival.start_date ?? '',
              end_date: result.festival.end_date ?? '',
              client_instructions: result.festival.client_instructions ?? '',
              user_instructions: result.festival.user_instructions ?? '',
            });
          } else {
            persistFestival(null);
            resetFestivalDraft();
          }
        } else {
          setFestival(null);
          resetFestivalDraft();
        }
        return;
      }

      if (storedFestival) {
        setFestival(storedFestival);
        router.replace('/festival');
        return;
      }

      if (storedUser?.festivalId) {
        const result = await fetchFestivalById(storedUser.festivalId, rawToken);
        if (cancelled) return;

        if (result.festival) {
          persistFestival(result.festival);
          router.replace('/festival');
          return;
        }

        persistFestival(null);
        resetFestivalDraft();
        return;
      }

      persistFestival(null);
      resetFestivalDraft();
    };

    bootstrap();

    return () => {
      cancelled = true;
    };
  }, [router, fetchFestivalById, persistFestival, resetFestivalDraft]);

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUser(null);
    setFestival(null);
    setToken(null);
    resetFestivalDraft();
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(USER_STORAGE_KEY);
      window.sessionStorage.removeItem(FESTIVAL_STORAGE_KEY);
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    router.replace('/');
  };

  const handleLoginChange = (event) => {
    const { name, value } = event.target;
    setLoginForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    setLoginError('');

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm)
      });

      const data = await response.json();

      if (!response.ok) {
        setLoginError(data.error || 'Login failed');
        return;
      }

      if (!data.token) {
        setLoginError('Login failed: no session token returned.');
        return;
      }

      if (!data.user) {
        setLoginError('Login failed: missing user data.');
        return;
      }

      persistToken(data.token);
      persistUser(data.user);
      setIsAuthenticated(true);
      setFestivalError('');

      const userFestivalId = data.user?.festivalId;

      if (userFestivalId) {
        const result = await fetchFestivalById(userFestivalId, data.token);

        if (result.festival) {
          persistFestival(result.festival);
          resetFestivalDraft();
          router.push('/festival');
          return;
        }

        if (!result.festival && !result.notFound && data.festival) {
          persistFestival(data.festival);
          resetFestivalDraft();
          router.push('/festival');
          return;
        }

        persistFestival(null);
        resetFestivalDraft();
        return;
      }

      if (data.festival) {
        persistFestival(data.festival);
        resetFestivalDraft();
        router.push('/festival');
        return;
      }

      persistFestival(null);
      resetFestivalDraft();
    } catch (error) {
      setLoginError('Unexpected error during login. Please try again.');
    }
  };

  const handleFestivalChange = (event) => {
    const { name, value } = event.target;
    setFestivalForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleLogoFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      setLogoFileName('');
      setLogoBase64('');
      return;
    }

    setLogoFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        const [, base64 = ''] = result.split(',');
        setLogoBase64(base64 || '');
      }
    };

    reader.readAsDataURL(file);
  };

  const handleFestivalSubmit = async (event) => {
    event.preventDefault();

    setFestivalError('');

    if (!user) {
      setFestivalError('Inloggningssession saknas. Logga in igen och försök på nytt.');
      return;
    }
    if (!token || !isTokenValid(token)) {
      const sessionExpiredMessage = 'Din session har gått ut. Logga in igen och försök på nytt.';
      setFestivalError(sessionExpiredMessage);
      setLoginError(sessionExpiredMessage);
      handleLogout();
      return;
    }

    const isEditingExistingFestival = router.query?.edit === '1' && festival?.id;

    try {
      const endpoint = isEditingExistingFestival ? '/api/festivals/update' : '/api/festivals/create';
      const method = isEditingExistingFestival ? 'PUT' : 'POST';

      const payload = {
        ...festivalForm,
        userId: user.id,
      };

      if (isEditingExistingFestival) {
        payload.id = festival.id;
      }

      if (logoBase64) {
        payload.logo = logoBase64;
      }

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ||
            (isEditingExistingFestival
              ? 'Kunde inte uppdatera festivalen.'
              : 'Kunde inte skapa festivalen.')
        );
      }

      persistFestival(data.festival);
      resetFestivalDraft();
      router.push('/festival');
    } catch (error) {
      setFestivalError(
        error.message ||
          (isEditingExistingFestival
            ? 'Ett oväntat fel uppstod vid uppdateringen av festivalen.'
            : 'Ett oväntat fel uppstod vid skapandet av festivalen.')
      );
    }
  };

  return (
    <>
      <Head>
        <title>Fleeet Film Upload</title>
        <meta name="description" content="Manage festival upload details" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <main className="layout layout--centered">
        <section>
          <h1>Fleeet Film Upload Portal</h1>
          {!isAuthenticated ? (
            <div>
              <h2>Logga in</h2>
              <p>Använd inloggningsuppgifterna du fått av Fleeet.</p>
              <form onSubmit={handleLoginSubmit}>
                <label htmlFor="email">E-post</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={loginForm.email}
                  onChange={handleLoginChange}
                  placeholder="Email"
                />

                <label htmlFor="password">Lösenord</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  value={loginForm.password}
                  onChange={handleLoginChange}
                  placeholder="Password"
                />

                {loginError && <p className="form-error">{loginError}</p>}

                <button type="submit">Logga in</button>
              </form>
              <p className="form-hint">
                Demo-konto: festival@example.com / securepassword
              </p>
            </div>
          ) : (
            <div>
              <h2>Festival Information</h2>
              {router.query?.edit === '1' && festival?.name && (
                <p className="form-hint">Du redigerar festivalen {festival.name}.</p>
              )}
              <p>Fyll i detaljerna nedan så att filmskapare vet vad som gäller för uppladdning.</p>
              <form onSubmit={handleFestivalSubmit}>
                <label htmlFor="festivalName">Festivalnamn</label>
                <input
                  id="festivalName"
                  name="name"
                  type="text"
                  required
                  value={festivalForm.name}
                  onChange={handleFestivalChange}
                  placeholder="Gothenburg Film Festival"
                />

                <label htmlFor="logoFile">Logotyp (ladda upp fil)</label>
                <input id="logoFile" name="logoFile" type="file" accept="image/*" onChange={handleLogoFileChange} />
                {logoFileName && <p className="form-hint">Vald fil: {logoFileName}</p>}

                <label htmlFor="clientInstructions">Instruktioner till festivalteamet</label>
                <textarea
                  id="clientInstructions"
                  name="client_instructions"
                  rows={3}
                  value={festivalForm.client_instructions}
                  onChange={handleFestivalChange}
                  placeholder="Interna anteckningar eller instruktioner för festivalteamet."
                />

                <label htmlFor="userInstructions">Instruktioner till uppladdaren</label>
                <textarea
                  id="userInstructions"
                  name="user_instructions"
                  rows={4}
                  required
                  value={festivalForm.user_instructions}
                  onChange={handleFestivalChange}
                  placeholder="Beskriv format, storlekar, leveranskrav etc."
                />

                <div className="grid">
                  <div>
                    <label htmlFor="uploadStart">Uppladdning öppnar</label>
                    <input
                      id="uploadStart"
                      name="start_date"
                      type="date"
                      className="date-input"
                      required
                      value={festivalForm.start_date}
                      onChange={handleFestivalChange}
                    />
                  </div>
                  <div>
                    <label htmlFor="uploadEnd">Uppladdning stänger</label>
                    <input
                      id="uploadEnd"
                      name="end_date"
                      type="date"
                      className="date-input"
                      required
                      value={festivalForm.end_date}
                      onChange={handleFestivalChange}
                    />
                  </div>
                </div>

                <button type="submit">Spara festivaldata</button>
              </form>

              {festivalError && <p className="form-error">{festivalError}</p>}
              <div className="form-footer">
                <button type="button" className="button-ghost button-ghost--danger" onClick={handleLogout}>
                  Logga ut
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
