/* ============================================================
   Verity Dental Studio — interaction layer
   Progressive enhancement: every block is usable without JS.
   ============================================================ */

(() => {
  "use strict";

  const doc = document;
  const root = doc.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  const $ = (selector, scope = doc) => scope.querySelector(selector);
  const $$ = (selector, scope = doc) => Array.from(scope.querySelectorAll(selector));

  /* ----------------------------------------------------------
     Scroll progress + header state + hero parallax
     A single rAF loop keeps all scroll-driven properties in sync.
  ---------------------------------------------------------- */

  const header = $("[data-header]");
  const progressBar = $(".scroll-progress span");
  const heroMedia = $("[data-hero-media]");
  const caseVisual = $("[data-compare]");

  let scrollQueued = false;
  let lastScrollY = window.scrollY;

  function renderScrollState() {
    const y = window.scrollY;

    if (header) {
      const menuVisible = doc.body.classList.contains("menu-open");

      /* Retreat while reading down; return as soon as the reader looks up. */
      if (y > 460 && y > lastScrollY + 1 && !menuVisible) {
        header.classList.add("is-hidden");
      } else if (y < lastScrollY - 1 || y < 160 || menuVisible) {
        header.classList.remove("is-hidden");
      }

      header.classList.toggle("is-scrolled", y > 28);
    }

    if (progressBar) {
      const max = doc.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressBar.style.width = `${progress * 100}%`;
    }

    /* Parallax: only the background moves, and only while the hero is near
       the viewport. The text keeps its normal reading position. */
    if (heroMedia && !reduceMotion && y < window.innerHeight * 1.25) {
      heroMedia.style.transform = `translate3d(0, ${y * 0.22}px, 0)`;
    }

    /* The case photo drifts a few pixels inside its frame — enough to feel
       alive without ever losing the before/after alignment. */
    if (caseVisual && !reduceMotion) {
      const rect = caseVisual.getBoundingClientRect();
      if (rect.bottom > -80 && rect.top < window.innerHeight + 80) {
        const centerOffset = rect.top + rect.height / 2 - window.innerHeight / 2;
        const shift = Math.max(-12, Math.min(12, centerOffset * -0.035));
        caseVisual.style.setProperty("--case-shift", `${shift}px`);
      }
    }

    lastScrollY = y;
    scrollQueued = false;
  }

  function onScroll() {
    if (!scrollQueued) {
      scrollQueued = true;
      window.requestAnimationFrame(renderScrollState);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  renderScrollState();

  /* ----------------------------------------------------------
     Reveal on scroll
  ---------------------------------------------------------- */

  const revealItems = $$("[data-reveal]");

  revealItems.forEach((item) => {
    const delay = Number(item.dataset.delay || 0);
    item.style.setProperty("--reveal-delay", `${delay}ms`);
  });

  /* Once an element has entered, the reveal attributes are removed so that
     hover transitions (lift, background, shadow) return to their own timing. */
  function settleReveal(element) {
    const delay = Number(element.dataset.delay || 0);
    window.setTimeout(() => {
      element.removeAttribute("data-reveal");
      element.style.removeProperty("--reveal-delay");
    }, 1000 + delay + 120);
  }

  if ("IntersectionObserver" in window && !reduceMotion) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
          settleReveal(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -7% 0px" }
    );

    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => {
      item.classList.add("is-visible");
      item.removeAttribute("data-reveal");
      item.style.removeProperty("--reveal-delay");
    });
  }

  /* ----------------------------------------------------------
     Trust numbers count up the first time they are seen
  ---------------------------------------------------------- */

  const trustValues = $$(".trust__value");

  if (trustValues.length && "IntersectionObserver" in window && !reduceMotion) {
    const countUp = (element) => {
      const node = element.firstChild;
      if (!node || node.nodeType !== Node.TEXT_NODE) return;

      const raw = node.nodeValue.trim();
      const target = Number.parseFloat(raw.replace(",", "."));
      if (!Number.isFinite(target)) return;

      const decimals = raw.includes(",") ? 1 : 0;
      const duration = 1500;
      const start = performance.now();

      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const value = target * eased;
        node.nodeValue = decimals
          ? value.toFixed(1).replace(".", ",")
          : String(Math.round(value));
        if (t < 1) window.requestAnimationFrame(tick);
      };

      window.requestAnimationFrame(tick);
    };

    const numberObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          countUp(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.6 }
    );

    trustValues.forEach((value) => numberObserver.observe(value));
  }

  /* ----------------------------------------------------------
     Mobile menu
  ---------------------------------------------------------- */

  const menu = $("[data-mobile-menu]");
  const menuToggle = $("[data-menu-toggle]");
  const menuLinks = menu ? $$("a", menu) : [];
  let menuOpen = false;
  let menuReturnFocus = null;

  function openMenu() {
    if (!menu || !menuToggle) return;
    menuOpen = true;
    menuReturnFocus = doc.activeElement;
    menu.classList.add("is-open");
    menu.setAttribute("aria-hidden", "false");
    menuToggle.setAttribute("aria-expanded", "true");
    doc.body.classList.add("menu-open");
    window.setTimeout(() => {
      const firstLink = $("a", menu);
      if (firstLink) firstLink.focus({ preventScroll: true });
    }, 120);
  }

  function closeMenu(returnFocus = true) {
    if (!menu || !menuToggle) return;
    menuOpen = false;
    menu.classList.remove("is-open");
    menu.setAttribute("aria-hidden", "true");
    menuToggle.setAttribute("aria-expanded", "false");
    doc.body.classList.remove("menu-open");
    if (returnFocus && menuReturnFocus instanceof HTMLElement) {
      menuReturnFocus.focus({ preventScroll: true });
    }
  }

  if (menuToggle && menu) {
    menuToggle.addEventListener("click", () => {
      menuOpen ? closeMenu() : openMenu();
    });

    menuLinks.forEach((link) => {
      link.addEventListener("click", () => closeMenu(false));
    });

    doc.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menuOpen) {
        closeMenu();
        return;
      }

      if (event.key !== "Tab" || !menuOpen) return;

      const focusable = $$("a, button", menu).filter(
        (el) => !el.hasAttribute("disabled") && el.offsetParent !== null
      );
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && doc.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && doc.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener("resize", () => {
      if (menuOpen && window.innerWidth > 1180) closeMenu(false);
    });
  }

  /* ----------------------------------------------------------
     Magnetic buttons
     The button is displaced a fraction of the cursor offset, never
     enough to break its affordance. Reset uses the same easing.
  ---------------------------------------------------------- */

  if (finePointer && !reduceMotion) {
    $$("[data-magnetic]").forEach((element) => {
      let frame = 0;

      element.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "mouse") return;
        const rect = element.getBoundingClientRect();
        const x = event.clientX - (rect.left + rect.width / 2);
        const y = event.clientY - (rect.top + rect.height / 2);
        const max = 9;

        window.cancelAnimationFrame(frame);
        frame = window.requestAnimationFrame(() => {
          element.style.transform = `translate3d(${Math.max(-max, Math.min(max, x * 0.12))}px, ${Math.max(-max, Math.min(max, y * 0.2))}px, 0)`;
        });
      });

      element.addEventListener("pointerleave", () => {
        window.cancelAnimationFrame(frame);
        element.style.transform = "translate3d(0, 0, 0)";
      });
    });
  }

  /* ----------------------------------------------------------
     Vertical philosophy carousel
  ---------------------------------------------------------- */

  const carousel = $("[data-carousel]");

  if (carousel) {
    const track = $("[data-carousel-track]", carousel);
    const slides = $$(".vertical-carousel__slide", carousel);
    const prev = $("[data-carousel-prev]", carousel);
    const next = $("[data-carousel-next]", carousel);
    const current = $("[data-carousel-current]", carousel);
    const dotsWrap = $("[data-carousel-dots]", carousel);

    if (track && slides.length) {
      let index = 0;
      let autoplayTimer = null;
      let isPaused = false;

      const dots = slides.map((_, i) => {
        const button = doc.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", `Показать кадр ${i + 1}`);
        button.addEventListener("click", () => {
          goTo(i, true);
          restartAutoplay();
        });
        if (dotsWrap) dotsWrap.appendChild(button);
        return button;
      });

      function paint() {
        track.style.transform = `translate3d(0, -${index * 100}%, 0)`;

        slides.forEach((slide, i) => {
          slide.classList.toggle("is-active", i === index);
          slide.setAttribute("aria-hidden", i === index ? "false" : "true");
        });

        dots.forEach((dot, i) => {
          dot.classList.toggle("is-active", i === index);
          dot.setAttribute("aria-current", i === index ? "true" : "false");
        });

        if (current) current.textContent = String(index + 1).padStart(2, "0");
      }

      function goTo(nextIndex, fromUser = false) {
        index = (nextIndex + slides.length) % slides.length;
        paint();
        if (fromUser) restartAutoplay();
      }

      function startAutoplay() {
        if (reduceMotion || autoplayTimer) return;
        autoplayTimer = window.setInterval(() => {
          if (!isPaused && !doc.hidden) goTo(index + 1);
        }, 6500);
      }

      function stopAutoplay() {
        if (!autoplayTimer) return;
        window.clearInterval(autoplayTimer);
        autoplayTimer = null;
      }

      function restartAutoplay() {
        stopAutoplay();
        startAutoplay();
      }

      if (prev) prev.addEventListener("click", () => goTo(index - 1, true));
      if (next) next.addEventListener("click", () => goTo(index + 1, true));

      carousel.addEventListener("mouseenter", () => {
        isPaused = true;
      });
      carousel.addEventListener("mouseleave", () => {
        isPaused = false;
      });
      carousel.addEventListener("focusin", () => {
        isPaused = true;
      });
      carousel.addEventListener("focusout", (event) => {
        if (!carousel.contains(event.relatedTarget)) isPaused = false;
      });

      doc.addEventListener("visibilitychange", () => {
        if (doc.hidden) stopAutoplay();
        else if (!reduceMotion) startAutoplay();
      });

      paint();
      startAutoplay();
    }
  }

  /* ----------------------------------------------------------
     Technology rail
  ---------------------------------------------------------- */

  const techTrack = $("[data-tech-track]");
  const techPrev = $("[data-tech-prev]");
  const techNext = $("[data-tech-next]");
  const techProgress = $("[data-tech-progress]");

  if (techTrack) {
    const cards = $$(".tech-card", techTrack);

    function updateTechProgress() {
      if (!techProgress) return;
      const max = techTrack.scrollWidth - techTrack.clientWidth;
      const value = max > 0 ? techTrack.scrollLeft / max : 0;
      techProgress.style.width = `${Math.max(0, Math.min(1, value)) * 100}%`;
    }

    function moveTech(direction) {
      const card = cards[0];
      const gap = 14;
      const distance = card ? card.getBoundingClientRect().width + gap : techTrack.clientWidth * 0.8;
      techTrack.scrollBy({
        left: distance * direction,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    }

    if (techPrev) techPrev.addEventListener("click", () => moveTech(-1));
    if (techNext) techNext.addEventListener("click", () => moveTech(1));

    techTrack.addEventListener("scroll", () => {
      window.requestAnimationFrame(updateTechProgress);
    }, { passive: true });

    window.addEventListener("resize", updateTechProgress, { passive: true });
    updateTechProgress();

    /* Mouse wheel over the horizontal rail should feel natural on desktop:
       translate vertical wheel into horizontal movement only when the rail
       can still scroll in that direction. */
    if (finePointer) {
      techTrack.addEventListener(
        "wheel",
        (event) => {
          if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
          const max = techTrack.scrollWidth - techTrack.clientWidth;
          const atStart = techTrack.scrollLeft <= 0 && event.deltaY < 0;
          const atEnd = techTrack.scrollLeft >= max - 1 && event.deltaY > 0;
          if (atStart || atEnd) return;
          event.preventDefault();
          techTrack.scrollLeft += event.deltaY;
        },
        { passive: false }
      );

      /* The card catches a little of the cursor's light. */
      techTrack.addEventListener(
        "pointermove",
        (event) => {
          if (event.pointerType !== "mouse") return;
          const card = event.target instanceof Element
            ? event.target.closest(".tech-card")
            : null;
          if (!card) return;

          const rect = card.getBoundingClientRect();
          card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
          card.style.setProperty("--my", `${event.clientY - rect.top}px`);
          card.classList.add("is-glowing");
        },
        { passive: true }
      );

      techTrack.addEventListener("pointerleave", () => {
        cards.forEach((card) => card.classList.remove("is-glowing"));
      });

      /* Physical drag: the rail follows the hand, then snaps on release. */
      let dragging = false;
      let dragged = false;
      let startX = 0;
      let startLeft = 0;
      let pointerId = null;

      techTrack.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        dragging = true;
        dragged = false;
        startX = event.clientX;
        startLeft = techTrack.scrollLeft;
        pointerId = event.pointerId;
      });

      techTrack.addEventListener("pointermove", (event) => {
        if (!dragging || event.pointerId !== pointerId) return;
        const distance = event.clientX - startX;

        if (!dragged && Math.abs(distance) > 4) {
          dragged = true;
          techTrack.classList.add("is-dragging");
          if (techTrack.setPointerCapture) {
            techTrack.setPointerCapture(pointerId);
          }
        }

        if (dragged) techTrack.scrollLeft = startLeft - distance;
      });

      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        if (dragged) {
          window.setTimeout(() => techTrack.classList.remove("is-dragging"), 60);
        }
      };

      techTrack.addEventListener("pointerup", endDrag);
      techTrack.addEventListener("pointercancel", endDrag);
      window.addEventListener("pointerup", endDrag, { passive: true });
    }
  }

  /* ----------------------------------------------------------
     Before / after comparison
  ---------------------------------------------------------- */

  const compare = $("[data-compare]");

  if (compare) {
    const range = $("[data-compare-range]", compare);

    function updateCompare(value) {
      const safe = Math.max(0, Math.min(100, Number(value)));
      compare.style.setProperty("--pos", `${safe}%`);
      if (range) {
        range.setAttribute("aria-valuetext", `${Math.round(safe)}%: до и после`);
      }
    }

    if (range) {
      updateCompare(range.value);
      range.addEventListener("input", (event) => updateCompare(event.target.value));

      /* A single, gentle opening gesture: the handle glides left and back
         the first time the case is fully in view. Any touch cancels it. */
      if (!reduceMotion && "IntersectionObserver" in window) {
        let peekDone = false;
        let peekCancelled = false;

        const cancelPeek = () => {
          peekCancelled = true;
        };

        range.addEventListener("pointerdown", cancelPeek, { passive: true });
        range.addEventListener("input", cancelPeek, { passive: true });

        const peekObserver = new IntersectionObserver(
          (entries, observer) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting || peekDone) return;
              peekDone = true;
              observer.disconnect();

              const from = Number(range.value);
              const to = Math.max(16, from - 15);
              const duration = 2600;
              const start = performance.now();

              const step = (now) => {
                if (peekCancelled) return;

                const t = Math.min(1, (now - start) / duration);
                const phase = t < 0.5 ? t * 2 : (1 - t) * 2;
                const eased =
                  phase < 0.5
                    ? 2 * phase * phase
                    : 1 - Math.pow(-2 * phase + 2, 2) / 2;
                const value = from + (to - from) * eased;

                range.value = String(value);
                updateCompare(value);

                if (t < 1) {
                  window.requestAnimationFrame(step);
                } else {
                  range.value = String(from);
                  updateCompare(from);
                }
              };

              window.setTimeout(() => {
                if (!peekCancelled) window.requestAnimationFrame(step);
              }, 450);
            });
          },
          { threshold: 0.5 }
        );

        peekObserver.observe(compare);
      }
    }
  }

  /* ----------------------------------------------------------
     Booking form
     Validation is intentionally calm: errors appear after interaction,
     explain the next step and never block typing.
  ---------------------------------------------------------- */

  const form = $("[data-form]");

  if (form) {
    const nameInput = $("#name", form);
    const phoneInput = $("#phone", form);
    const serviceInput = $("#service", form);
    const dateInput = $("#date", form);
    const consentInput = $('input[name="consent"]', form);
    const success = $("[data-form-success]", form);
    const submit = $('button[type="submit"]', form);
    const touched = new Set();

    const today = new Date();
    const isoToday = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    if (dateInput) dateInput.min = isoToday;

    function setFieldState(control, message, valid) {
      const field = control.closest(".field");

      if (field) {
        field.classList.toggle("is-invalid", !valid);
        field.classList.toggle("is-valid", valid && control.value.trim() !== "");
        const error = $(".field__error", field);
        if (error) error.textContent = valid ? "" : message;
      }

      control.setAttribute("aria-invalid", valid ? "false" : "true");
      return valid;
    }

    function setConsentState(valid) {
      const error = $("#consent-error", form);
      const label = consentInput ? consentInput.closest(".consent") : null;

      if (error) error.textContent = valid ? "" : "Подтвердите согласие на обработку данных";
      if (label) label.classList.toggle("is-invalid", !valid);
      if (consentInput) consentInput.setAttribute("aria-invalid", valid ? "false" : "true");
      return valid;
    }

    function validateName(showMessage = true) {
      if (!nameInput) return true;
      const value = nameInput.value.trim();
      const valid = value.length >= 2;
      if (!showMessage) return valid;
      return setFieldState(nameInput, "Пожалуйста, укажите имя — хотя бы два символа", valid);
    }

    function validatePhone(showMessage = true) {
      if (!phoneInput) return true;
      const digits = phoneInput.value.replace(/\D/g, "");
      const valid = digits.length === 11;
      if (!showMessage) return valid;
      return setFieldState(phoneInput, "Введите номер телефона полностью", valid);
    }

    function validateService(showMessage = true) {
      if (!serviceInput) return true;
      const valid = serviceInput.value !== "";
      if (!showMessage) return valid;
      return setFieldState(serviceInput, "Выберите направление — это поможет подготовиться", valid);
    }

    function validateDate(showMessage = true) {
      if (!dateInput) return true;
      if (!dateInput.value) return true;
      const valid = dateInput.value >= isoToday;
      if (!showMessage) return valid;
      return setFieldState(dateInput, "Выберите сегодняшнюю или будущую дату", valid);
    }

    function validateConsent(showMessage = true) {
      if (!consentInput) return true;
      const valid = consentInput.checked;
      if (!showMessage) return valid;
      return setConsentState(valid);
    }

    function validateAll() {
      const results = [
        validateName(true),
        validatePhone(true),
        validateService(true),
        validateDate(true),
        validateConsent(true),
      ];
      return results.every(Boolean);
    }

    function formatPhone(value) {
      let digits = value.replace(/\D/g, "");
      if (!digits) return "";

      if (digits[0] === "8") digits = `7${digits.slice(1)}`;
      if (digits[0] !== "7") digits = `7${digits}`;
      digits = digits.slice(0, 11);

      let result = "+7";
      if (digits.length > 1) result += ` (${digits.slice(1, 4)}`;
      if (digits.length >= 5) result += `) ${digits.slice(4, 7)}`;
      if (digits.length >= 8) result += `-${digits.slice(7, 9)}`;
      if (digits.length >= 10) result += `-${digits.slice(9, 11)}`;
      return result;
    }

    if (phoneInput) {
      phoneInput.addEventListener("input", () => {
        phoneInput.value = formatPhone(phoneInput.value);
        /* Do not scold anyone mid-number: re-validate only after the field
           has been visited once. */
        if (touched.has("phone")) validatePhone();
      });
      phoneInput.addEventListener("blur", () => {
        touched.add("phone");
        validatePhone();
      });
    }

    if (nameInput) {
      nameInput.addEventListener("input", () => {
        if (touched.has("name")) validateName();
      });
      nameInput.addEventListener("blur", () => {
        touched.add("name");
        validateName();
      });
    }

    if (serviceInput) {
      serviceInput.addEventListener("change", () => {
        touched.add("service");
        validateService();
      });
      serviceInput.addEventListener("blur", () => {
        if (serviceInput.value) touched.add("service");
        validateService();
      });
    }

    if (dateInput) {
      dateInput.addEventListener("change", () => {
        touched.add("date");
        validateDate();
      });
      dateInput.addEventListener("blur", () => {
        touched.add("date");
        validateDate();
      });
    }

    if (consentInput) {
      consentInput.addEventListener("change", () => {
        touched.add("consent");
        validateConsent();
      });
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      touched.add("name");
      touched.add("phone");
      touched.add("service");
      touched.add("date");
      touched.add("consent");

      const valid = validateAll();

      if (!valid) {
        const firstInvalid = $(".is-invalid input, .is-invalid select, [aria-invalid='true']", form);
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      if (submit) {
        submit.disabled = true;
        const text = $("span", submit);
        if (text) text.textContent = "Отправляем…";
      }

      /* Demo submission: replace with a real endpoint when connected. */
      window.setTimeout(() => {
        form.reset();
        touched.clear();
        $$(".field", form).forEach((field) => field.classList.remove("is-invalid", "is-valid"));
        $$(".consent", form).forEach((label) => label.classList.remove("is-invalid"));
        $$("[aria-invalid]", form).forEach((el) => el.setAttribute("aria-invalid", "false"));
        $$(".field__error", form).forEach((el) => {
          el.textContent = "";
        });

        if (success) {
          success.tabIndex = -1;
          success.hidden = false;
          form.classList.add("is-sent");
          success.focus({ preventScroll: true });
        }

        if (submit) {
          submit.disabled = false;
          const text = $("span", submit);
          if (text) text.textContent = "Отправить заявку";
        }
      }, 850);
    });
  }

  /* ----------------------------------------------------------
     Smooth in-page navigation (respects reduced motion)
  ---------------------------------------------------------- */

  $$('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const id = link.getAttribute("href");
      if (!id) return;
      if (id === "#") {
        event.preventDefault();
        return;
      }
      const target = doc.querySelector(id);
      if (!target) return;

      event.preventDefault();
      const headerOffset = header ? header.getBoundingClientRect().height : 0;
      const top = target.getBoundingClientRect().top + window.scrollY - headerOffset + 1;

      window.scrollTo({
        top,
        behavior: reduceMotion ? "auto" : "smooth",
      });

      if (window.history && window.history.pushState) {
        window.history.pushState(null, "", id);
      }
    });
  });

  /* ----------------------------------------------------------
     Accordions (services and FAQ)
     Panels stay in the DOM so the grid-row transition can animate;
     `inert` keeps collapsed content out of the tab order and the
     accessibility tree.
  ---------------------------------------------------------- */

  $$("[data-accordion]").forEach((group) => {
    const items = $$("[data-accordion-item]", group);

    const controllers = items.map((item) => {
      const trigger = $("[data-accordion-trigger]", item);
      const panel = $("[data-accordion-panel]", item);

      const setState = (open) => {
        item.classList.toggle("is-open", open);
        if (trigger) trigger.setAttribute("aria-expanded", String(open));
        if (panel) {
          panel.toggleAttribute("inert", !open);
          panel.setAttribute("aria-hidden", String(!open));
        }
      };

      return { item, trigger, setState };
    });

    controllers.forEach((controller) => {
      controller.setState(false);
      if (!controller.trigger) return;

      controller.trigger.addEventListener("click", () => {
        const willOpen = !controller.item.classList.contains("is-open");

        if (willOpen && group.dataset.accordion === "single") {
          controllers.forEach((other) => {
            if (other !== controller) other.setState(false);
          });
        }

        controller.setState(willOpen);
      });
    });
  });

  /* ----------------------------------------------------------
     Scrollspy for the desktop navigation
  ---------------------------------------------------------- */

  const nav = $("[data-scrollspy]");

  if (nav && "IntersectionObserver" in window) {
    const links = $$('a[href^="#"]', nav);
    const sections = new Map();

    links.forEach((link) => {
      const section = doc.querySelector(link.getAttribute("href"));
      if (section) sections.set(section, link);
    });

    const setActive = (active) => {
      links.forEach((link) => {
        const isActive = link === active;
        link.classList.toggle("is-active", isActive);
        if (isActive) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    };

    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(sections.get(entry.target));
        });
      },
      { rootMargin: "-42% 0px -52% 0px", threshold: 0 }
    );

    sections.forEach((_, section) => spy.observe(section));
  }

  /* ----------------------------------------------------------
     Sticky mobile actions
     Shown after the hero, hidden over the footer so it never covers
     the booking form.
  ---------------------------------------------------------- */

  const ctaBar = $("[data-cta-bar]");
  const siteFooter = $(".footer");

  if (ctaBar) {
    let footerVisible = false;
    let ctaQueued = false;

    function updateCtaBar() {
      const show =
        window.innerWidth <= 700 &&
        window.scrollY > window.innerHeight * 0.65 &&
        !footerVisible;

      ctaBar.classList.toggle("is-visible", show);
      ctaBar.toggleAttribute("inert", !show);
      ctaBar.setAttribute("aria-hidden", String(!show));
      ctaQueued = false;
    }

    function queueCtaUpdate() {
      if (ctaQueued) return;
      ctaQueued = true;
      window.requestAnimationFrame(updateCtaBar);
    }

    if (siteFooter && "IntersectionObserver" in window) {
      const footerObserver = new IntersectionObserver(
        (entries) => {
          footerVisible = entries[0].isIntersecting;
          updateCtaBar();
        },
        { threshold: 0.02 }
      );

      footerObserver.observe(siteFooter);
    }

    window.addEventListener("scroll", queueCtaUpdate, { passive: true });
    window.addEventListener("resize", queueCtaUpdate, { passive: true });
    updateCtaBar();
  }

  /* ----------------------------------------------------------
     Footer year (keeps the copyright current without editing markup)
  ---------------------------------------------------------- */

  const year = String(new Date().getFullYear());
  $$(".footer__bottom p").forEach((el) => {
    if (el.textContent.includes("Verity Dental Studio")) {
      el.textContent = `© ${year} Verity Dental Studio`;
    }
  });
})();