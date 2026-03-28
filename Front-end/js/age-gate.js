(function mountAgeGate() {
  const storageKey = 'vicio-age-confirmed';
  const confirmationDate = window.localStorage.getItem(storageKey);

  if (confirmationDate) {
    document.body.classList.remove('age-gate-active');
    return;
  }

  document.body.classList.add('age-gate-active');

  const overlay = document.createElement('div');
  overlay.className = 'age-gate-overlay';
  overlay.innerHTML = `
    <div class="age-gate-card" role="dialog" aria-modal="true" aria-labelledby="age-gate-title">
      <p class="age-gate-kicker">Adults only</p>
      <h1 id="age-gate-title">Este sitio es solo para personas mayores de edad.</h1>
      <p class="age-gate-copy">
        Antes de continuar necesitamos que confirmes que tienes 18 anos o mas.
        El contenido, productos y comunicacion de la tienda estan dirigidos solo a publico adulto.
      </p>
      <div class="age-gate-actions">
        <button class="button button-primary" type="button" id="age-confirm-button">Si, soy mayor de edad</button>
        <button class="button button-secondary" type="button" id="age-exit-button">No, salir</button>
      </div>
      <p class="age-gate-note">Al continuar confirmas que cumples con la edad minima requerida para ver este sitio.</p>
    </div>
  `;

  document.body.appendChild(overlay);

  const confirmButton = overlay.querySelector('#age-confirm-button');
  const exitButton = overlay.querySelector('#age-exit-button');

  confirmButton?.addEventListener('click', () => {
    window.localStorage.setItem(storageKey, new Date().toISOString());
    document.body.classList.remove('age-gate-active');
    overlay.remove();
  });

  exitButton?.addEventListener('click', () => {
    overlay.querySelector('.age-gate-card').innerHTML = `
      <p class="age-gate-kicker">Acceso restringido</p>
      <h1 id="age-gate-title">No puedes continuar en este sitio.</h1>
      <p class="age-gate-copy">
        Esta tienda esta reservada para personas adultas. Puedes cerrar esta pestana o volver mas tarde.
      </p>
    `;
  });
})();
