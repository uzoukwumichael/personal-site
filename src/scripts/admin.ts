// Tiny shared client helpers for the admin pages. Everything here is
// progressive polish on top of plain server-rendered forms.

let toastTimer: number | undefined;

export function toast(message: string, tone: 'ok' | 'error' | '' = 'ok'): void {
  let el = document.getElementById('admin-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'admin-toast';
    el.className = 'admin-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = message;
  (el as HTMLElement).dataset.tone = tone;
  el.classList.add('is-on');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el?.classList.remove('is-on'), 3800);
}

type ApiOptions = {
  method?: string;
  json?: unknown;
  body?: BodyInit;
  headers?: Record<string, string>;
  /** Set to false on the sign-in call so a 401 shows the server message instead of reloading the login page. */
  authRedirect?: boolean;
};

export async function api<T = unknown>(url: string, options: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...(options.headers || {}) };
  const init: RequestInit = {
    method: options.method || (options.json !== undefined ? 'POST' : 'GET'),
    credentials: 'same-origin',
    headers,
  };
  if (options.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(options.json);
  } else if (options.body !== undefined) {
    init.body = options.body;
  }

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error('Network error. Check your connection and try again.');
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (response.status === 401 && options.authRedirect !== false) {
    const next = encodeURIComponent(location.pathname + location.search);
    location.href = `/admin/login?next=${next}`;
    throw new Error('Session expired. Sign in again.');
  }

  const record = (data && typeof data === 'object' ? data : {}) as { ok?: boolean; error?: string };
  if (!response.ok || record.ok === false) {
    throw new Error(record.error || `Request failed (${response.status}).`);
  }
  return data as T;
}

export function initLogout(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-admin-logout]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        // Read the response body before navigating so the browser does not
        // cancel the logout request mid-flight.
        const res = await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
        await res.text();
      } catch {
        // Even if the call fails, send the browser back to the login screen.
      }
      location.href = '/admin/login';
    });
  });
}

export function confirmAction(message: string): boolean {
  return window.confirm(message);
}

// ---- Inline field validation -------------------------------------------------
// Forms keep working with a plain toast, but a short message under the field
// tells the owner exactly which input needs fixing and why.

function errorFor(field: HTMLElement): HTMLElement | null {
  const id = field.getAttribute('data-admin-error-for') || field.id || '';
  if (!id) return null;
  return field.closest('form')?.querySelector<HTMLElement>(`[data-admin-error="${CSS.escape(id)}"]`) ?? document.querySelector<HTMLElement>(`[data-admin-error="${CSS.escape(id)}"]`);
}

/** Show (or clear, with an empty message) an inline error for one field. */
export function setFieldError(field: HTMLElement | null, message: string): void {
  if (!field) return;
  const id = field.getAttribute('data-admin-error-for') || field.id || '';
  let errorEl = errorFor(field);
  if (!message) {
    field.removeAttribute('aria-invalid');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
    return;
  }
  if (!errorEl && id) {
    errorEl = document.createElement('p');
    errorEl.className = 'field-error';
    errorEl.id = `${id}-error`;
    errorEl.dataset.adminError = id;
    errorEl.setAttribute('role', 'alert');
    field.insertAdjacentElement('afterend', errorEl);
  }
  field.setAttribute('aria-invalid', 'true');
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    const describedBy = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (errorEl.id && !describedBy.includes(errorEl.id)) {
      describedBy.push(errorEl.id);
      field.setAttribute('aria-describedby', describedBy.join(' '));
    }
  }
}

export function clearFieldError(field: HTMLElement | null): void {
  setFieldError(field, '');
}

export function clearFieldErrors(scope: ParentNode = document): void {
  scope.querySelectorAll<HTMLElement>('[aria-invalid="true"]').forEach((field) => {
    field.removeAttribute('aria-invalid');
  });
  scope.querySelectorAll<HTMLElement>('[data-admin-error]').forEach((errorEl) => {
    errorEl.textContent = '';
    errorEl.hidden = true;
  });
}

const FLASH_KEY = 'um_admin_flash';

/** Queue a toast that survives a redirect to another admin page. */
export function flash(message: string, tone: 'ok' | 'error' = 'ok'): void {
  try {
    sessionStorage.setItem(FLASH_KEY, JSON.stringify({ message, tone }));
  } catch {
    // Storage can be blocked; the next page simply won't show the toast.
  }
}

export function consumeFlash(): void {
  try {
    const raw = sessionStorage.getItem(FLASH_KEY);
    if (!raw) return;
    sessionStorage.removeItem(FLASH_KEY);
    const parsed = JSON.parse(raw) as { message?: string; tone?: 'ok' | 'error' };
    if (parsed.message) window.setTimeout(() => toast(parsed.message as string, parsed.tone || 'ok'), 180);
  } catch {
    // Ignore malformed flash entries.
  }
}
