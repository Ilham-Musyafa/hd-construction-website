/**
 * HD Construction — Client Interactions
 * Implements responsive Popover navbar measurement, portfolio filtering,
 * native <dialog> lightbox with closedby fallback, active section indicator,
 * and WhatsApp quick consultation builder.
 */

const WHATSAPP_NUMBER = '6287758084305';

// Conditional Popover polyfill only when native support is absent
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
}

/* --------------------------------------------------------------------------
   1. Responsive Navigation (Inline vs Native Popover via ResizeObserver)
   -------------------------------------------------------------------------- */
const header = document.getElementById('site-header');
const headerInner = document.getElementById('header-inner');
const siteMenu = document.getElementById('site-menu');
let lastCollapsedWidth = 0;

function syncNavbarLayout() {
  if (!header || !headerInner || !siteMenu) return;

  const currentWidth = header.clientWidth;
  const currentlyWide = header.classList.contains('is-wide');

  // Avoid thrashing while collapsed unless header grew wider
  if (!currentlyWide && lastCollapsedWidth > 0 && currentWidth <= lastCollapsedWidth) {
    return;
  }

  const wasOpenPopover = !currentlyWide && siteMenu.matches(':popover-open');

  header.classList.add('is-measuring');
  header.classList.add('is-wide');
  siteMenu.removeAttribute('popover');

  const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth + 1;

  if (fitsInline) {
    lastCollapsedWidth = 0;
  } else {
    header.classList.remove('is-wide');
    siteMenu.setAttribute('popover', 'auto');
    lastCollapsedWidth = currentWidth;
    if (wasOpenPopover && typeof siteMenu.showPopover === 'function') {
      try {
        siteMenu.showPopover();
      } catch {
        // Ignore if already open
      }
    }
  }

  requestAnimationFrame(() => {
    header.classList.remove('is-measuring');
  });
}

if (header && headerInner && siteMenu) {
  syncNavbarLayout();
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => syncNavbarLayout());
    ro.observe(header);
  } else {
    window.addEventListener('resize', syncNavbarLayout);
  }

  // Sync Menu / Tutup state when mobile popover opens or closes
  const menuBtn = document.getElementById('menu-button');
  const iconOpen = menuBtn?.querySelector('.icon-open');
  const iconClose = menuBtn?.querySelector('.icon-close');
  const menuLabel = menuBtn?.querySelector('.menu-label');

  siteMenu.addEventListener('toggle', (event) => {
    const isOpen = event.newState === 'open';
    menuBtn?.setAttribute('aria-expanded', String(isOpen));
    if (iconOpen) iconOpen.hidden = isOpen;
    if (iconClose) iconClose.hidden = !isOpen;
    if (menuLabel) menuLabel.textContent = isOpen ? 'Tutup' : 'Menu';
  });

  // Close mobile popover smoothly when clicking a section link
  siteMenu.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link && !header.classList.contains('is-wide') && siteMenu.hasAttribute('popover')) {
      if (typeof siteMenu.hidePopover === 'function') {
        try {
          siteMenu.hidePopover();
        } catch {
          // Ignore if already closed
        }
      }
    }
  });
}

/* --------------------------------------------------------------------------
   2. Active Navigation Section Indicator (aria-current="page")
   -------------------------------------------------------------------------- */
const navLinks = Array.from(document.querySelectorAll('.nav-link'));
const trackedSections = navLinks
  .map((link) => {
    const id = link.getAttribute('href')?.slice(1);
    return id ? { link, el: document.getElementById(id) } : null;
  })
  .filter((item) => item && item.el);

if ('IntersectionObserver' in window && trackedSections.length > 0) {
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      for (const item of trackedSections) {
        if (item.el === visible.target) {
          item.link.setAttribute('aria-current', 'page');
        } else {
          item.link.removeAttribute('aria-current');
        }
      }
    },
    { rootMargin: '-25% 0px -60% 0px', threshold: [0.1, 0.35, 0.6] }
  );

  for (const item of trackedSections) {
    sectionObserver.observe(item.el);
  }
}

/* --------------------------------------------------------------------------
   3. Portfolio Category Filter & Native <dialog> Lightbox
   -------------------------------------------------------------------------- */
const portfolioGrid = document.getElementById('portfolio-grid');
const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));
const portfolioCards = Array.from(document.querySelectorAll('.portfolio-card'));

const portfolioItems = portfolioCards.map((card, index) => {
  const img = card.querySelector('img');
  const cat = card.querySelector('.portfolio-cat')?.textContent?.trim() || '';
  const title = card.querySelector('h3')?.textContent?.trim() || '';
  const desc = card.querySelector('.portfolio-meta p')?.textContent?.trim() || '';
  return {
    index,
    category: card.dataset.category || 'all',
    src: img?.getAttribute('src') || '',
    alt: img?.getAttribute('alt') || title,
    cat,
    title,
    desc,
  };
});

let visibleIndices = portfolioItems.map((item) => item.index);
const portfolioMoreWrap = document.getElementById('portfolio-more-wrap');
const portfolioToggleBtn = document.getElementById('portfolio-toggle-btn');

if (portfolioToggleBtn && portfolioGrid) {
  portfolioToggleBtn.addEventListener('click', () => {
    const collapsed = portfolioGrid.classList.toggle('is-mobile-collapsed');
    portfolioToggleBtn.setAttribute('aria-expanded', String(!collapsed));
    portfolioToggleBtn.textContent = collapsed ? 'Lihat Semua Karya (12)' : 'Tampilkan Lebih Ringkas';
  });
}

for (const btn of filterButtons) {
  btn.addEventListener('click', () => {
    const filter = btn.dataset.filter || 'all';
    for (const b of filterButtons) {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    }

    if (portfolioGrid) {
      portfolioGrid.classList.toggle('is-bento', filter === 'all');
      if (filter !== 'all') {
        portfolioGrid.classList.remove('is-mobile-collapsed');
      } else if (portfolioToggleBtn?.getAttribute('aria-expanded') !== 'true') {
        portfolioGrid.classList.add('is-mobile-collapsed');
      }
    }

    if (portfolioMoreWrap) {
      portfolioMoreWrap.hidden = filter !== 'all';
    }

    visibleIndices = [];
    for (const card of portfolioCards) {
      const match = filter === 'all' || card.dataset.category === filter;
      card.hidden = !match;
      if (match) {
        const idx = Number(card.querySelector('.portfolio-trigger')?.dataset.index);
        if (!Number.isNaN(idx)) visibleIndices.push(idx);
      }
    }
  });
}

/* --------------------------------------------------------------------------
   3b. Accessible Mobile Horizontal Snap Carousels (Services & Videos)
   -------------------------------------------------------------------------- */
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function initCarousel(root) {
  const track = root.querySelector('.carousel-track');
  const slides = Array.from(track?.children || []);
  const prevBtnEl = root.querySelector('[data-direction="previous"]');
  const nextBtnEl = root.querySelector('[data-direction="next"]');
  const markersEl = root.querySelector('.carousel-markers');
  const statusEl = root.querySelector('.carousel-status');

  if (!track || slides.length < 2) return;

  const markers = slides.map((slide, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'carousel-marker';
    btn.setAttribute('aria-label', slide.dataset.markerName || `Ke slide ${idx + 1}`);
    if (idx === 0) btn.setAttribute('aria-current', 'true');
    btn.addEventListener('click', () => scrollToSlide(idx));
    markersEl?.appendChild(btn);
    return btn;
  });

  let activeIndex = 0;
  let settledIndex = 0;
  let rafId = 0;
  let settleTimer = 0;

  function nearestIndex() {
    const trackLeft = track.getBoundingClientRect().left;
    let best = 0;
    let minDist = Infinity;
    slides.forEach((slide, i) => {
      const dist = Math.abs(slide.getBoundingClientRect().left - trackLeft);
      if (dist < minDist) {
        minDist = dist;
        best = i;
      }
    });
    return best;
  }

  function setActiveMarker(idx) {
    if (idx === activeIndex && markers[idx]?.getAttribute('aria-current') === 'true') return;
    activeIndex = idx;
    markers.forEach((m, i) => {
      if (i === idx) m.setAttribute('aria-current', 'true');
      else m.removeAttribute('aria-current');
    });
  }

  function scrollToSlide(targetIdx) {
    const wrapped = (targetIdx + slides.length) % slides.length;
    const slide = slides[wrapped];
    if (!slide) return;
    setActiveMarker(wrapped);
    const delta = slide.getBoundingClientRect().left - track.getBoundingClientRect().left;
    track.scrollBy({
      left: delta,
      behavior: reducedMotion.matches ? 'auto' : 'smooth',
    });
  }

  function handleSettled() {
    const idx = nearestIndex();
    setActiveMarker(idx);
    if (idx !== settledIndex) {
      settledIndex = idx;
      if (statusEl) {
        statusEl.textContent = `Slide ${idx + 1} dari ${slides.length}`;
      }
    }
  }

  prevBtnEl?.addEventListener('click', () => scrollToSlide(activeIndex - 1));
  nextBtnEl?.addEventListener('click', () => scrollToSlide(activeIndex + 1));

  track.addEventListener(
    'scroll',
    () => {
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          setActiveMarker(nearestIndex());
        });
      }
      if (!('onscrollend' in window)) {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(handleSettled, 140);
      }
    },
    { passive: true }
  );

  if ('onscrollend' in window) {
    track.addEventListener('scrollend', handleSettled);
  }
}

for (const carouselRoot of document.querySelectorAll('.mobile-carousel')) {
  initCarousel(carouselRoot);
}

// Native <dialog> Lightbox
const dialog = document.getElementById('portfolio-dialog');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxCat = document.getElementById('lightbox-cat');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxDesc = document.getElementById('lightbox-desc');
const lightboxCounter = document.getElementById('lightbox-counter');
const prevBtn = document.getElementById('lightbox-prev');
const nextBtn = document.getElementById('lightbox-next');

let currentVisiblePos = 0;

function renderLightbox(pos) {
  if (!visibleIndices.length) return;
  currentVisiblePos = (pos + visibleIndices.length) % visibleIndices.length;
  const item = portfolioItems[visibleIndices[currentVisiblePos]];
  if (!item) return;

  lightboxImg.src = item.src;
  lightboxImg.alt = item.alt;
  lightboxCat.textContent = item.cat;
  lightboxTitle.textContent = item.title;
  lightboxDesc.textContent = item.desc;
  lightboxCounter.textContent = `${currentVisiblePos + 1} / ${visibleIndices.length}`;
}

if (portfolioGrid && dialog) {
  portfolioGrid.addEventListener('click', (event) => {
    const trigger = event.target.closest('.portfolio-trigger');
    if (!trigger) return;
    const itemIndex = Number(trigger.dataset.index);
    const pos = visibleIndices.indexOf(itemIndex);
    renderLightbox(pos >= 0 ? pos : 0);
    dialog.showModal();
  });

  prevBtn?.addEventListener('click', () => renderLightbox(currentVisiblePos - 1));
  nextBtn?.addEventListener('click', () => renderLightbox(currentVisiblePos + 1));

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') renderLightbox(currentVisiblePos - 1);
    if (event.key === 'ArrowRight') renderLightbox(currentVisiblePos + 1);
  });

  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });

  // Fallback for closedby="any" where HTMLDialogElement.prototype.closedBy is absent
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, el) => {
      const r = el.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dialog)) {
        dialog.close();
      }
    });
  }
}

/* --------------------------------------------------------------------------
   4. Quick WhatsApp Consultation Form
   -------------------------------------------------------------------------- */
const waForm = document.getElementById('whatsapp-form');
const formError = document.getElementById('form-error');

if (waForm) {
  waForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = document.getElementById('client-name')?.value.trim() || '';
    const service = document.getElementById('client-service')?.value.trim() || '';
    const location = document.getElementById('client-location')?.value.trim() || '';
    const notes = document.getElementById('client-notes')?.value.trim() || '';

    if (!name || !location) {
      if (formError) {
        formError.textContent = 'Mohon lengkapi Nama Lengkap dan Lokasi Proyek Anda terlebih dahulu.';
        formError.hidden = false;
      }
      return;
    }

    if (formError) {
      formError.hidden = true;
      formError.textContent = '';
    }

    const lines = [
      'Halo HD Construction, saya ingin berkonsultasi mengenai proyek:',
      `• Nama: ${name}`,
      `• Layanan: ${service}`,
      `• Lokasi Proyek: ${location}`,
    ];
    if (notes) {
      lines.push(`• Detail / Luas: ${notes}`);
    }
    lines.push('', 'Mohon informasinya. Terima kasih.');

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  });
}
