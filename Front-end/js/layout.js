(function mountSharedLayout() {
  const LOGO_SRC = '/Logo/logo_vicio.png';

  function isVisibleElement(element) {
    return Boolean(element) && !element.classList.contains('account-button-hidden') && !element.hidden;
  }

  function createMenuIcon() {
    const icon = document.createElement('span');
    icon.className = 'layout-menu-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<span></span><span></span><span></span>';
    return icon;
  }

  function createLogoImage() {
    const image = document.createElement('img');
    image.className = 'brand-logo';
    image.src = LOGO_SRC;
    image.alt = 'Vicio Store';
    return image;
  }

  function ensureSidebarShell() {
    let sidebar = document.querySelector('.layout-sidebar');
    if (sidebar) {
      return sidebar;
    }

    sidebar = document.createElement('aside');
    sidebar.className = 'layout-sidebar';
    sidebar.setAttribute('aria-hidden', 'true');
    sidebar.innerHTML = `
      <div class="layout-sidebar-backdrop" data-layout-close="true"></div>
      <div class="layout-sidebar-panel" role="dialog" aria-modal="true" aria-label="Menu lateral"></div>
    `;

    sidebar.addEventListener('click', (event) => {
      if (event.target instanceof HTMLElement && event.target.dataset.layoutClose === 'true') {
        closeSidebar();
      }
    });

    document.body.appendChild(sidebar);
    return sidebar;
  }

  function closeSidebar() {
    const sidebar = document.querySelector('.layout-sidebar');
    const toggle = document.querySelector('.layout-menu-toggle[aria-expanded="true"]');

    if (!sidebar) {
      return;
    }

    document.body.classList.remove('sidebar-open');
    sidebar.classList.remove('layout-sidebar-open');
    sidebar.setAttribute('aria-hidden', 'true');

    if (toggle) {
      toggle.setAttribute('aria-expanded', 'false');
    }
  }

  function buildLinkData(elements) {
    const seen = new Set();

    return elements
      .filter((element) => isVisibleElement(element))
      .map((element) => ({
        href: element.getAttribute('href'),
        label: element.textContent.replace(/\s+/g, ' ').trim()
      }))
      .filter((item) => item.href && item.label)
      .filter((item) => {
        const key = `${item.href}|${item.label}`;
        if (seen.has(key)) {
          return false;
        }

        seen.add(key);
        return true;
      });
  }

  function buildLinksMarkup(links) {
    return links.map((link) => `<a class="layout-sidebar-link" href="${link.href}">${link.label}</a>`).join('');
  }

  function renderSidebar(topbar) {
    const sidebar = ensureSidebarShell();
    const panel = sidebar.querySelector('.layout-sidebar-panel');
    const brandName = topbar.querySelector('.brand-name')?.textContent?.trim() || 'Vicio Store';
    const brandSubtitle = topbar.querySelector('.brand-subtitle')?.textContent?.trim() || 'Boutique online';
    const agePill = topbar.querySelector('.age-pill')?.textContent?.trim() || '';
    const sessionStatus = topbar.querySelector('.account-status')?.textContent?.trim() || '';
    const navLinks = buildLinkData([...topbar.querySelectorAll('.topbar-actions a[href]')]);
    const accountLinks = buildLinkData([...topbar.querySelectorAll('.account-bar a[href]')]);
    const logoutButton = topbar.querySelector('.account-bar button');
    const fallbackLinks = navLinks.length ? navLinks : [{ href: '/', label: 'Inicio' }, { href: '/checkout.html', label: 'Checkout' }];

    panel.innerHTML = `
      <div class="layout-sidebar-head">
        <div class="layout-sidebar-brand">
          <img src="${LOGO_SRC}" alt="Vicio Store" />
          <div class="layout-sidebar-meta">
            <strong>${brandName}</strong>
            <span>${brandSubtitle}</span>
          </div>
        </div>
        <button class="layout-sidebar-close" type="button" aria-label="Cerrar menu" data-layout-close="true">×</button>
      </div>
      ${
        agePill || sessionStatus
          ? `
            <div class="layout-sidebar-status">
              ${agePill ? `<span class="layout-sidebar-chip">${agePill}</span>` : ''}
              ${sessionStatus ? `<span>${sessionStatus}</span>` : ''}
            </div>
          `
          : ''
      }
      <section class="layout-sidebar-section">
        <span class="layout-sidebar-label">Explorar</span>
        <nav class="layout-sidebar-nav">
          ${buildLinksMarkup(fallbackLinks)}
        </nav>
      </section>
      ${
        accountLinks.length
          ? `
            <section class="layout-sidebar-section">
              <span class="layout-sidebar-label">Cuenta</span>
              <nav class="layout-sidebar-nav">
                ${buildLinksMarkup(accountLinks)}
              </nav>
            </section>
          `
          : ''
      }
      ${
        isVisibleElement(logoutButton)
          ? `
            <section class="layout-sidebar-section">
              <span class="layout-sidebar-label">Sesion</span>
              <button class="layout-sidebar-action" type="button" data-layout-logout="true">Salir</button>
            </section>
          `
          : ''
      }
    `;

    panel.querySelector('[data-layout-logout="true"]')?.addEventListener('click', () => {
      logoutButton?.click();
      closeSidebar();
    });
  }

  function openSidebar(topbar, toggle) {
    renderSidebar(topbar);

    const sidebar = ensureSidebarShell();
    document.body.classList.add('sidebar-open');
    sidebar.classList.add('layout-sidebar-open');
    sidebar.setAttribute('aria-hidden', 'false');
    toggle.setAttribute('aria-expanded', 'true');
  }

  function enhanceTopbar(topbar) {
    const brand = topbar.querySelector('.brand-lockup');
    if (!brand) {
      return;
    }

    brand.querySelector('.brand-mark')?.remove();

    if (!brand.querySelector('.brand-logo')) {
      const logo = createLogoImage();
      const textBlock = brand.querySelector('div');
      if (textBlock) {
        brand.insertBefore(logo, textBlock);
      } else {
        brand.appendChild(logo);
      }
    }

    let toggle = brand.querySelector('.layout-menu-toggle');
    if (!toggle) {
      toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'layout-menu-toggle';
      toggle.setAttribute('aria-label', 'Abrir menu lateral');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.appendChild(createMenuIcon());
      brand.prepend(toggle);
    }

    toggle.addEventListener('click', () => {
      const isOpen = document.body.classList.contains('sidebar-open');
      if (isOpen) {
        closeSidebar();
        return;
      }

      openSidebar(topbar, toggle);
    });
  }

  function enhanceAuthCard() {
    const authShell = document.querySelector('.auth-shell');
    const authCard = document.querySelector('.auth-card');

    if (!authShell || !authCard || authShell.querySelector('.auth-brand')) {
      return;
    }

    const authBrand = document.createElement('div');
    authBrand.className = 'auth-brand';
    authBrand.innerHTML = `
      <img src="${LOGO_SRC}" alt="Vicio Store" />
      <div class="auth-brand-copy">
        <strong>Vicio Store</strong>
        <span>Boutique nocturna con acceso privado, checkout limpio y una identidad visual propia.</span>
      </div>
    `;

    authShell.insertBefore(authBrand, authCard);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeSidebar();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.topbar').forEach(enhanceTopbar);
    enhanceAuthCard();
  });
})();
