/* ==========================================================================
   Elysees Dream Beach Hotel — main.js
   Vanilla JS, no dependencies. Every behaviour is progressive enhancement:
   the page stays readable and every link works with JavaScript disabled.

   Modules:
   1. Header state + back-to-top
   2. Mobile menu
   3. Scroll-spy for the primary navigation
   4. Scroll reveal
   5. Tabs (rooms filter, activities switcher)
   6. Steppers (adults / kids) + custom glass dropdown for #hs-guests
   7. Room CTA → preselect room type in the request form
   8. Hero search → copy dates into the request form and scroll to it
   9. Request form validation + optional POST endpoint
   10. Custom calendar popup driven by the native date inputs
   ========================================================================== */

(() => {
  'use strict';

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = () => reduceQuery.matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ------------------------------------------------------------------------
     0. Locale: language, direction, week start, month/weekday names, UI strings
     Works for ru (LTR), en (LTR) and ar (RTL, Egypt — week starts on Saturday).
     The page declares <html lang="ar" dir="rtl" data-week-start="6">.
     ------------------------------------------------------------------------ */
  const LANG = (document.documentElement.lang || 'ru').slice(0, 2).toLowerCase();
  const IS_RTL = window.getComputedStyle(document.documentElement).direction === 'rtl';
  const WEEK_START = (() => {
    const attr = document.documentElement.dataset.weekStart;
    if (attr !== undefined && attr !== '') return ((Number(attr) % 7) + 7) % 7;
    return LANG === 'ar' ? 6 : 1; // 0 = Sunday … 6 = Saturday
  })();

  const MESSAGES = {
    ru: {
      menuOpen: 'Открыть меню',
      menuClose: 'Закрыть меню',
      name: 'Укажите имя',
      email: 'Проверьте email',
      phone: 'Укажите телефон',
      room: 'Выберите тип номера',
      dateIn: 'Выберите дату заезда',
      dateOut: 'Выберите дату отъезда',
      dateOutEarly: 'Дата отъезда не раньше заезда',
      consent: 'Нужно согласие',
      calDialog: 'Выбор даты',
      calPrev: 'Предыдущий месяц',
      calNext: 'Следующий месяц',
      calGrid: 'Дни месяца',
    },
    en: {
      menuOpen: 'Open menu',
      menuClose: 'Close menu',
      name: 'Enter your name',
      email: 'Check the email address',
      phone: 'Enter a phone number',
      room: 'Choose a room type',
      dateIn: 'Choose a check-in date',
      dateOut: 'Choose a check-out date',
      dateOutEarly: 'Check-out must be after check-in',
      consent: 'Consent is required',
      calDialog: 'Choose a date',
      calPrev: 'Previous month',
      calNext: 'Next month',
      calGrid: 'Days of the month',
    },
    ar: {
      menuOpen: 'افتح القائمة',
      menuClose: 'أغلق القائمة',
      name: 'يرجى إدخال الاسم',
      email: 'تحقق من البريد الإلكتروني',
      phone: 'يرجى إدخال رقم الهاتف',
      room: 'اختر نوع الغرفة',
      dateIn: 'اختر تاريخ الوصول',
      dateOut: 'اختر تاريخ المغادرة',
      dateOutEarly: 'تاريخ المغادرة يجب أن يكون بعد تاريخ الوصول',
      consent: 'الموافقة مطلوبة',
      calDialog: 'اختيار التاريخ',
      calPrev: 'الشهر السابق',
      calNext: 'الشهر التالي',
      calGrid: 'أيام الشهر',
    },
  };
  const T = MESSAGES[LANG] || MESSAGES.ru;

  const INTL_LOCALE = { ru: 'ru-RU', en: 'en-GB', ar: 'ar-EG' }[LANG] || LANG;
  const capitalize = (text) => text.charAt(0).toLocaleUpperCase(INTL_LOCALE) + text.slice(1);
  const monthNames = Array.from({ length: 12 }, (_, m) =>
    capitalize(new Intl.DateTimeFormat(INTL_LOCALE, { month: 'long' }).format(new Date(2024, m, 1)))
  );
  // Arabic weekday short names are full words (الثلاثاء…), so Arabic uses the narrow form (ث، ر، خ…).
  const weekdayNames = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(2024, 0, 7 + ((WEEK_START + i) % 7)); // 7 Jan 2024 is a Sunday
    return capitalize(
      new Intl.DateTimeFormat(INTL_LOCALE, { weekday: LANG === 'ar' ? 'narrow' : 'short' }).format(day)
    );
  });

  /* ------------------------------------------------------------------------
     1. Header state + back-to-top
     ------------------------------------------------------------------------ */
  const header = $('.header');
  const toTop = $('#to-top');
  let ticking = false;

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      const y = window.scrollY;
      if (header) header.classList.toggle('header--scrolled', y > 16);
      if (toTop) toTop.hidden = y < 800;
      ticking = false;
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' });
    });
  }

  /* ------------------------------------------------------------------------
     2. Mobile menu
     ------------------------------------------------------------------------ */
  const burger = $('.burger');
  const menu = $('#mobile-menu');

  if (burger && menu) {
    const setMenu = (open, returnFocus = true) => {
      menu.hidden = !open;
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? T.menuClose : T.menuOpen);
      document.body.classList.toggle('is-locked', open);
      if (open) {
        const first = $('a', menu);
        if (first) first.focus({ preventScroll: true });
      } else if (returnFocus) {
        burger.focus({ preventScroll: true });
      }
    };

    burger.addEventListener('click', () => setMenu(menu.hidden));
    $$('a', menu).forEach((link) => link.addEventListener('click', () => setMenu(false, false)));

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !menu.hidden) setMenu(false);
    });

    // Close if the viewport grows into the desktop layout while the menu is open.
    window.matchMedia('(min-width: 769px)').addEventListener('change', (event) => {
      if (event.matches && !menu.hidden) setMenu(false, false);
    });
  }

  /* ------------------------------------------------------------------------
     3. Scroll-spy: highlights the nav link of the section in view
     ------------------------------------------------------------------------ */
  const navLinks = $$('.nav__link[href^="#"]');
  const spySections = navLinks
    .map((link) => document.getElementById(link.getAttribute('href').slice(1)))
    .filter(Boolean);

  if (spySections.length && 'IntersectionObserver' in window) {
    const visible = new Set();
    const setActive = (id) => {
      navLinks.forEach((link) => {
        const active = link.getAttribute('href') === `#${id}`;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };

    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        });
        const current = spySections.find((section) => visible.has(section.id));
        setActive(current ? current.id : '');
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 }
    );

    spySections.forEach((section) => spy.observe(section));
  }

  /* ------------------------------------------------------------------------
     4. Scroll reveal
     ------------------------------------------------------------------------ */
  // Hero is above the fold: never hide it behind a reveal transition (also keeps
  // backdrop-filter glass stable — ancestor opacity/transform breaks it in Chromium).
  const heroReveal = $$('.hero [data-reveal]');
  heroReveal.forEach((item) => item.classList.add('is-revealed'));
  const revealItems = $$('[data-reveal]').filter((item) => !item.closest('.hero'));

  // Stagger children inside [data-reveal-group].
  $$('[data-reveal-group]').forEach((group) => {
    $$('[data-reveal]', group).forEach((item, index) => {
      item.style.setProperty('--reveal-delay', `${Math.min(index, 5) * 70}ms`);
    });
  });

  if (revealItems.length && 'IntersectionObserver' in window && !reduce()) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add('is-revealed'));
  }

  /* ------------------------------------------------------------------------
     5. Tabs (roving tabindex + arrow keys)
     ------------------------------------------------------------------------ */
  const wireTabs = (tabs, onSelect) => {
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => onSelect(tab));
      tab.addEventListener('keydown', (event) => {
        const index = tabs.indexOf(tab);
        let next = null;
        if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
        else if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
        else if (event.key === 'Home') next = tabs[0];
        else if (event.key === 'End') next = tabs[tabs.length - 1];
        if (!next) return;
        event.preventDefault();
        onSelect(next);
        next.focus();
      });
    });
  };

  /* Rooms filter */
  const roomTabs = $$('#rooms [role="tab"]');
  const rooms = $$('#rooms-grid .room');
  const roomsGrid = $('#rooms-grid');

  if (roomTabs.length && roomsGrid) {
    wireTabs(roomTabs, (tab) => {
      const filter = tab.dataset.filter;
      roomTabs.forEach((item) => {
        const selected = item === tab;
        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;
      });
      roomsGrid.setAttribute('aria-labelledby', tab.id);
      rooms.forEach((room) => {
        const type = room.dataset.type;
        const show = filter === 'all' || type === filter || (filter === 'family' && type === 'deluxe');
        room.hidden = !show;
      });
    });
  }

  /* Activities switcher */
  const actTabs = $$('#activities [role="tab"]');
  const actPanels = $$('.activities__panel');

  if (actTabs.length) {
    const selectAct = (tab) => {
      actTabs.forEach((item) => {
        const selected = item === tab;
        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;
      });
      actPanels.forEach((panel) => {
        panel.hidden = panel.id !== `panel-${tab.dataset.panel}`;
      });
    };
    actPanels.forEach((panel, index) => {
      if (index > 0) panel.hidden = true;
    });
    wireTabs(actTabs, selectAct);
  }

  /* ------------------------------------------------------------------------
     6. Steppers
     ------------------------------------------------------------------------ */
  const counts = { adults: 2, kids: 0 };
  const limits = { adults: [1, 6], kids: [0, 4] };

  const syncStepper = (key) => {
    const output = document.getElementById(key);
    if (output) output.textContent = String(counts[key]);
    // Hidden inputs used by the WordPress theme so the counts reach admin-post.php.
    const hidden = document.getElementById(`f-${key}`);
    if (hidden) hidden.value = String(counts[key]);
    $$(`.stepper__btn[data-step="${key}"]`).forEach((button) => {
      const belowMin = Number(button.dataset.dir) < 0 && counts[key] <= limits[key][0];
      const aboveMax = Number(button.dataset.dir) > 0 && counts[key] >= limits[key][1];
      button.disabled = belowMin || aboveMax;
    });
  };

  $$('.stepper__btn').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.step;
      if (!(key in counts)) return;
      const next = counts[key] + Number(button.dataset.dir);
      counts[key] = Math.min(limits[key][1], Math.max(limits[key][0], next));
      syncStepper(key);
    });
  });
  syncStepper('adults');
  syncStepper('kids');

  /* ------------------------------------------------------------------------
     6b. Custom glass dropdown for the hero "Гости" select (#hs-guests)
     The native <select> stays in the form (value submission, no-JS fallback);
     JS adds a frosted-glass listbox with mouse, touch and full keyboard support.
     ------------------------------------------------------------------------ */
  const CHECK_SVG = '<svg class="hero-select__check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  function enhanceGlassSelect(select) {
    const wrapper = select.closest('.hero-field');
    const control = select.closest('.hero-field__control');
    if (!wrapper || !control) return;

    const label = wrapper.querySelector('.hero-field__label');
    const labelId = label ? (label.id = label.id || `${select.id}-label`) : '';
    const valueId = `${select.id}-value`;
    const listId = `${select.id}-list`;

    // Trigger: shows the current value and the chevron inside the glass field
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'hero-select__trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', listId);
    if (labelId) trigger.setAttribute('aria-labelledby', `${labelId} ${valueId}`);

    const valueEl = document.createElement('span');
    valueEl.className = 'hero-select__value';
    valueEl.id = valueId;
    trigger.appendChild(valueEl);

    const chevron = control.querySelector('.hero-field__icon');
    if (chevron) {
      chevron.classList.remove('hero-field__icon');
      chevron.classList.add('hero-select__chev');
      trigger.appendChild(chevron);
    }

    // Native select: visually hidden, still submitted with the form
    select.classList.add('hero-select__native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    // Listbox
    const menu = document.createElement('ul');
    menu.className = 'hero-select__menu';
    menu.id = listId;
    menu.setAttribute('role', 'listbox');
    if (labelId) menu.setAttribute('aria-labelledby', labelId);

    const options = Array.from(select.options).map((opt, index) => {
      const option = document.createElement('li');
      option.className = 'hero-select__option';
      option.id = `${select.id}-opt-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('tabindex', '-1');
      const text = document.createElement('span');
      text.textContent = opt.textContent.trim();
      option.appendChild(text);
      option.insertAdjacentHTML('beforeend', CHECK_SVG);
      option.addEventListener('click', () => choose(index, true));
      menu.appendChild(option);
      return option;
    });

    control.appendChild(trigger);
    wrapper.appendChild(menu);
    wrapper.classList.add('hero-select');

    const isOpen = () => wrapper.classList.contains('is-open');

    const sync = () => {
      const index = Math.max(0, select.selectedIndex);
      valueEl.textContent = select.options[index] ? select.options[index].textContent.trim() : '';
      options.forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
    };

    const open = (focusIndex) => {
      wrapper.classList.remove('hero-select--up');
      wrapper.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');

      // Flip the menu upward when the viewport has no room below the field (small phones)
      const rect = wrapper.getBoundingClientRect();
      const menuHeight = menu.offsetHeight;
      const spaceBelow = window.innerHeight - rect.bottom - 16;
      const spaceAbove = rect.top - 16;
      if (spaceBelow < menuHeight && spaceAbove > menuHeight) wrapper.classList.add('hero-select--up');

      const index = typeof focusIndex === 'number' ? focusIndex : Math.max(0, select.selectedIndex);
      const target = options[index] || options[0];
      if (target) target.focus({ preventScroll: true });
    };

    const close = (refocus) => {
      if (!isOpen()) return;
      wrapper.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      if (refocus) trigger.focus({ preventScroll: true });
    };

    function choose(index, refocus) {
      select.selectedIndex = index;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
      close(refocus);
    }

    trigger.addEventListener('click', () => (isOpen() ? close(true) : open()));
    trigger.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        open();
      }
    });

    menu.addEventListener('keydown', (event) => {
      const current = options.indexOf(document.activeElement);
      let next = null;

      if (event.key === 'ArrowDown') next = (current + 1) % options.length;
      else if (event.key === 'ArrowUp') next = (current - 1 + options.length) % options.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = options.length - 1;
      else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (current >= 0) choose(current, true);
        return;
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
      } else if (event.key === 'Tab') {
        close(false);
        return;
      }

      if (next !== null) {
        event.preventDefault();
        options[next].focus({ preventScroll: true });
      }
    });

    // Close on outside click/tap or when focus leaves the component
    document.addEventListener('pointerdown', (event) => {
      if (isOpen() && !wrapper.contains(event.target)) close(false);
    });
    wrapper.addEventListener('focusout', () => {
      window.setTimeout(() => {
        if (isOpen() && !wrapper.contains(document.activeElement)) close(false);
      }, 0);
    });

    // Keep in sync if the native select is changed programmatically (e.g. preselect)
    select.addEventListener('change', sync);

    sync();
  }

  $$('.hero-search select').forEach(enhanceGlassSelect);

  /* ------------------------------------------------------------------------
     7–9. Forms
     ------------------------------------------------------------------------ */
  const form = $('#booking-form');
  const heroForm = $('#hero-search');
  const fIn = $('#f-in');
  const fOut = $('#f-out');
  const consent = $('#f-consent');
  const statusBox = $('#success');
  const submitBtn = $('#submit-btn');

  const today = new Date().toISOString().slice(0, 10);
  if (fIn) fIn.min = today;
  if (fOut) fOut.min = today;

  const rules = {
    'f-name': (value) => value.trim().length >= 2 || T.name,
    'f-email': (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || T.email,
    'f-phone': (value) => /^\+?[0-9\s()-]{8,}$/.test(value) || T.phone,
    'f-type': (value) => !!value || T.room,
    'f-in': (value) => !!value || T.dateIn,
    'f-out': (value) => {
      if (!value) return T.dateOut;
      if (fIn && fIn.value && value <= fIn.value) return T.dateOutEarly;
      return true;
    },
  };
  const errIds = {
    'f-name': 'e-name',
    'f-email': 'e-email',
    'f-phone': 'e-phone',
    'f-type': 'e-room',
    'f-in': 'e-in',
    'f-out': 'e-out',
  };

  function validateField(id) {
    const el = document.getElementById(id);
    const err = document.getElementById(errIds[id]);
    if (!el || !err) return true;
    const result = rules[id](el.value);
    const message = result === true ? '' : result;
    err.textContent = message;
    el.setAttribute('aria-invalid', String(!!message));
    return !message;
  }

  if (form) {
    if (fIn) {
      fIn.addEventListener('change', () => {
        fOut.min = fIn.value || today;
        if (fOut.value && fOut.value <= fIn.value) fOut.value = '';
        if (fOut.getAttribute('aria-invalid') === 'true') validateField('f-out');
      });
    }

    Object.keys(rules).forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('blur', () => validateField(id));
      el.addEventListener('input', () => {
        if (el.getAttribute('aria-invalid') === 'true') validateField(id);
      });
    });

    if (fOut) fOut.addEventListener('change', () => validateField('f-out'));

    if (consent) {
      consent.addEventListener('change', () => {
        const err = document.getElementById('e-consent');
        if (err) err.textContent = consent.checked ? '' : T.consent;
        consent.setAttribute('aria-invalid', String(!consent.checked));
      });
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (statusBox) statusBox.hidden = true;

      let firstInvalid = null;
      Object.keys(rules).forEach((id) => {
        if (!validateField(id) && !firstInvalid) firstInvalid = document.getElementById(id);
      });

      if (consent && !consent.checked) {
        const err = document.getElementById('e-consent');
        if (err) err.textContent = T.consent;
        consent.setAttribute('aria-invalid', 'true');
        firstInvalid = firstInvalid || consent;
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      // Static preview (no backend): say so plainly instead of faking a success state.
      if (!form.dataset.endpoint) {
        if (statusBox) {
          statusBox.hidden = false;
          statusBox.scrollIntoView({ block: 'nearest', behavior: reduce() ? 'auto' : 'smooth' });
        }
        return;
      }

      // WordPress (or any backend): a real POST to data-endpoint (admin-post.php).
      form.setAttribute('action', form.dataset.endpoint);
      form.setAttribute('method', 'post');
      if (submitBtn) {
        submitBtn.classList.add('is-loading');
        submitBtn.setAttribute('aria-busy', 'true');
        submitBtn.disabled = true;
      }
      HTMLFormElement.prototype.submit.call(form);
    });
  }

  /* Room card CTA → preselect room type */
  $$('.room__foot a[data-room]').forEach((button) => {
    button.addEventListener('click', () => {
      const select = $('#f-type');
      if (!select) return;
      const map = { Deluxe: 'Deluxe', Standard: 'Standard', Family: 'Family', Apartment: 'Apartment' };
      select.value = map[button.dataset.room] || '';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      if (select.getAttribute('aria-invalid') === 'true') validateField('f-type');
    });
  });

  /* Hero search → copy dates into the request form and scroll to it */
  if (heroForm) {
    const hsIn = $('#hs-in');
    const hsOut = $('#hs-out');

    heroForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const inVal = hsIn.value;
      const outVal = hsOut.value;

      if (inVal && outVal && outVal <= inVal) {
        hsOut.setCustomValidity(T.dateOutEarly);
        heroForm.reportValidity();
        return;
      }
      hsOut.setCustomValidity('');

      if (fIn && inVal) {
        fIn.value = inVal;
        fIn.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (fOut && outVal) fOut.value = outVal;

      const booking = $('#booking');
      if (booking) booking.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth' });
    });
  }

  /* ------------------------------------------------------------------------
     10. Custom calendar popup (driven by the native date inputs)
     ------------------------------------------------------------------------ */
  // Month and weekday names come from Intl (see block 0): ru / en / ar-EG.
  const CAL_PAIRS = { 'hs-in': 'hs-out', 'hs-out': 'hs-in', 'f-in': 'f-out', 'f-out': 'f-in' };
  const pad2 = (n) => String(n).padStart(2, '0');
  const toIso = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const fromIso = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const calState = { input: null, cal: null, viewY: 0, viewM: 0 };

  const hsIn = $('#hs-in');
  const hsOut = $('#hs-out');

  if (hsIn && hsOut) {
    hsIn.min = today;
    hsOut.min = today;

    hsIn.addEventListener('change', () => {
      const picked = fromIso(hsIn.value);
      const base = fromIso(today);
      hsOut.min = toIso(picked && addDays(picked, 1) > base ? addDays(picked, 1) : base);
      if (hsOut.value && hsOut.value <= hsIn.value) hsOut.value = '';
      hsOut.setCustomValidity('');
    });

    hsOut.addEventListener('change', () => hsOut.setCustomValidity(''));
  }

  function calBounds(input) {
    const base = fromIso(input.min) || fromIso(today);
    let min = base > fromIso(today) ? base : fromIso(today);
    if (/out$/.test(input.id)) {
      const partner = document.getElementById(CAL_PAIRS[input.id]);
      const partnerValue = partner ? fromIso(partner.value) : null;
      if (partnerValue) {
        const after = addDays(partnerValue, 1);
        if (after > min) min = after;
      }
    }
    return { min };
  }

  function ensureCal() {
    if (calState.cal) return calState.cal;
    const cal = document.createElement('div');
    cal.className = 'calendar';
    cal.setAttribute('role', 'dialog');
    cal.setAttribute('aria-label', T.calDialog);
    cal.hidden = true;
    cal.innerHTML =
      '<div class="calendar__head">' +
      `<button type="button" class="calendar__btn" data-nav="-1" aria-label="${T.calPrev}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>` +
      '<p class="calendar__title" aria-live="polite"></p>' +
      `<button type="button" class="calendar__btn" data-nav="1" aria-label="${T.calNext}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>` +
      '</div>' +
      '<div class="calendar__week" aria-hidden="true">' + weekdayNames.map((w) => `<span>${w}</span>`).join('') + '</div>' +
      `<div class="calendar__grid" role="grid" aria-label="${T.calGrid}"></div>`;
    document.body.appendChild(cal);
    cal.addEventListener('click', onCalClick);
    cal.addEventListener('keydown', onCalKey);
    calState.cal = cal;
    return cal;
  }

  function renderCal() {
    const { cal, input } = calState;
    if (!cal || !input) return;
    const monthName = monthNames[calState.viewM];
    const monthSpoken = LANG === 'ru' ? monthName.toLowerCase() : monthName;
    $('.calendar__title', cal).textContent = `${monthName} ${calState.viewY}`;
    const grid = $('.calendar__grid', cal);
    const first = new Date(calState.viewY, calState.viewM, 1);
    const lead = (first.getDay() - WEEK_START + 7) % 7;
    const total = new Date(calState.viewY, calState.viewM + 1, 0).getDate();
    const { min } = calBounds(input);
    const partner = document.getElementById(CAL_PAIRS[input.id] || '');
    const isOut = /out$/.test(input.id);
    const startV = isOut ? fromIso(partner && partner.value) : fromIso(input.value);
    const endV = isOut ? fromIso(input.value) : fromIso(partner && partner.value);
    const selIso = input.value;
    let html = '';

    for (let i = 0; i < lead; i++) html += '<span class="calendar__blank" aria-hidden="true"></span>';
    for (let d = 1; d <= total; d++) {
      const date = new Date(calState.viewY, calState.viewM, d);
      const iso = toIso(date);
      const cls = ['calendar__daybtn'];
      if (iso === selIso) cls.push('is-selected');
      if (startV && endV && iso === toIso(startV)) cls.push('is-start');
      if (startV && endV && iso === toIso(endV)) cls.push('is-end');
      if (startV && endV && date > startV && date < endV) cls.push('is-in-range');
      if (iso === today) cls.push('is-today');
      const off = date < min;
      html +=
        `<button type="button" class="${cls.join(' ')}" data-date="${iso}"${off ? ' disabled' : ''} aria-label="${d} ${monthSpoken} ${calState.viewY}" aria-pressed="${iso === selIso}"${iso === today ? ' aria-current="date"' : ''}>${d}</button>`;
    }
    grid.innerHTML = html;
  }

  function focusCalDay(iso) {
    const { cal } = calState;
    if (!cal) return;
    const target = cal.querySelector(`[data-date="${iso}"]`);
    if (target && !target.disabled) {
      target.focus({ preventScroll: true });
      return;
    }
    const first = cal.querySelector('.calendar__daybtn:not(:disabled)');
    if (first) first.focus({ preventScroll: true });
  }

  function showCalMonth(y, m, day) {
    calState.viewY = y;
    calState.viewM = m;
    renderCal();
    const total = new Date(y, m + 1, 0).getDate();
    const d = new Date(y, m, Math.min(Math.max(day || 1, 1), total));
    const { min } = calBounds(calState.input);
    if (d < min) focusCalDay(toIso(min));
    else focusCalDay(toIso(d));
  }

  function placeCal() {
    const { cal, input } = calState;
    if (!cal || !input || cal.hidden) return;
    const rect = input.getBoundingClientRect();
    const cw = cal.offsetWidth;
    const ch = cal.offsetHeight;
    // clientWidth/Height match the fixed-positioning containing block (excludes scrollbars)
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    // Align the popup to the field's inline-start edge: left in LTR, right in RTL.
    const edge = IS_RTL ? vw - rect.right : rect.left;
    const offset = Math.min(Math.max(8, edge), Math.max(8, vw - cw - 8));
    let top = rect.bottom + 8;
    if (top + ch > vh - 8) top = Math.max(8, rect.top - ch - 8);
    if (IS_RTL) {
      cal.style.left = 'auto';
      cal.style.right = `${offset}px`;
    } else {
      cal.style.right = 'auto';
      cal.style.left = `${offset}px`;
    }
    cal.style.top = `${top}px`;
  }

  function openCal(input) {
    const cal = ensureCal();
    const todayD = fromIso(today);
    const { min } = calBounds(input);
    const picked = fromIso(input.value);
    const base = picked && picked >= todayD ? picked : min;
    calState.input = input;
    calState.viewY = base.getFullYear();
    calState.viewM = base.getMonth();
    cal.hidden = false;
    cal.style.visibility = 'hidden';
    cal.style.left = '0px';
    cal.style.right = 'auto';
    cal.style.top = '0px';
    renderCal();
    placeCal();
    cal.style.visibility = '';
    const firstOfView = new Date(calState.viewY, calState.viewM, 1);
    focusCalDay(toIso(picked && picked >= min ? picked : (min > firstOfView ? min : firstOfView)));
  }

  function closeCal(refocus) {
    const { cal, input } = calState;
    if (!cal || cal.hidden) return;
    cal.hidden = true;
    if (refocus && input) input.focus({ preventScroll: true });
  }

  function chooseDate(iso) {
    const { input } = calState;
    if (!input) return;
    const partner = document.getElementById(CAL_PAIRS[input.id] || '');
    input.value = iso;
    input.setCustomValidity('');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    if (partner) partner.setCustomValidity('');
    const isOut = /out$/.test(input.id);
    closeCal(false);
    if (!isOut && partner && !partner.value) {
      openCal(partner);
      return;
    }
    input.focus({ preventScroll: true });
  }

  function onCalClick(event) {
    const nav = event.target.closest('[data-nav]');
    if (nav) {
      const d = new Date(calState.viewY, calState.viewM + Number(nav.dataset.nav), 1);
      showCalMonth(d.getFullYear(), d.getMonth(), 1);
      return;
    }
    const day = event.target.closest('[data-date]');
    if (day && !day.disabled) chooseDate(day.dataset.date);
  }

  function onCalKey(event) {
    const day = event.target.closest('[data-date]');
    if (event.key === 'Escape') {
      event.preventDefault();
      closeCal(true);
      return;
    }
    if (!day) return;
    const d = fromIso(day.dataset.date);
    const offset = (d.getDay() - WEEK_START + 7) % 7;
    let next = null;
    // Arrows follow the visual direction: in RTL the next day lies to the left.
    if (event.key === 'ArrowLeft') next = addDays(d, IS_RTL ? 1 : -1);
    else if (event.key === 'ArrowRight') next = addDays(d, IS_RTL ? -1 : 1);
    else if (event.key === 'ArrowUp') next = addDays(d, -7);
    else if (event.key === 'ArrowDown') next = addDays(d, 7);
    else if (event.key === 'Home') next = addDays(d, -offset);
    else if (event.key === 'End') next = addDays(d, 6 - offset);
    else if (event.key === 'PageUp') next = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    else if (event.key === 'PageDown') next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    if (!next) return;
    event.preventDefault();
    showCalMonth(next.getFullYear(), next.getMonth(), next.getDate());
  }

  // .date — inputs of the request form, .hero-date — inputs of the hero glass card
  const DATE_WRAP = '.date, .hero-date';

  $$('input[type="date"]').forEach((input) => {
    input.addEventListener('click', () => openCal(input));
    input.addEventListener('keydown', (event) => {
      if (event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault();
        openCal(input);
      }
    });
    const wrap = input.closest(DATE_WRAP);
    const btn = wrap ? wrap.querySelector('button') : null;
    if (btn) {
      btn.addEventListener('click', () => {
        if (calState.input === input && calState.cal && !calState.cal.hidden) closeCal(true);
        else openCal(input);
      });
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (!calState.cal || calState.cal.hidden) return;
    if (calState.cal.contains(event.target) || event.target.closest(DATE_WRAP)) return;
    closeCal(false);
  });

  document.addEventListener('focusin', (event) => {
    if (!calState.cal || calState.cal.hidden) return;
    if (calState.cal.contains(event.target) || event.target.closest(DATE_WRAP)) return;
    closeCal(false);
  });

  window.addEventListener('scroll', () => {
    if (calState.cal && !calState.cal.hidden) placeCal();
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (calState.cal && !calState.cal.hidden) placeCal();
  });
})();
