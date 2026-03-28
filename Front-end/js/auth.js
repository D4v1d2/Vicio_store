async function sendAuthRequest(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || 'No se pudo completar la solicitud.');
  }

  return data;
}

function updateFeedback(message, isError = false) {
  const feedback = document.getElementById('auth-feedback');
  if (!feedback) return;

  feedback.textContent = message;
  feedback.classList.toggle('auth-feedback-error', isError);
  feedback.classList.toggle('auth-feedback-success', !isError);
}

function getRedirectTarget() {
  const params = new URLSearchParams(window.location.search);
  return params.get('redirect') || '/';
}

const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(loginForm);

    try {
      const result = await sendAuthRequest('/api/auth/login', {
        email: formData.get('email'),
        password: formData.get('password')
      });

      updateFeedback(result.message, false);
      window.setTimeout(() => {
        window.location.href = getRedirectTarget();
      }, 700);
    } catch (error) {
      updateFeedback(error.message, true);
    }
  });
}

const registerForm = document.getElementById('register-form');
if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(registerForm);

    try {
      const result = await sendAuthRequest('/api/auth/register', {
        nombre: formData.get('nombre'),
        apellido: formData.get('apellido'),
        telefono: formData.get('telefono'),
        email: formData.get('email'),
        password: formData.get('password')
      });

      updateFeedback(result.message, false);
      window.setTimeout(() => {
        window.location.href = getRedirectTarget();
      }, 700);
    } catch (error) {
      updateFeedback(error.message, true);
    }
  });
}
