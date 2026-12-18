(() => {
  "use strict";

  // Each enhancement is independent; ordinary links remain usable without it.
  const setupLightbox = () => {
    const dialog = document.getElementById("lightbox");
    const image = document.getElementById("lightbox-image");
    const caption = document.getElementById("lightbox-caption");
    const imageWrap = dialog?.querySelector(".lightbox-image-wrap");
    const closeButton = dialog?.querySelector(".lightbox-close");
    const zoomButton = dialog?.querySelector(".lightbox-zoom");
    const previousButton = dialog?.querySelector(".lightbox-prev");
    const nextButton = dialog?.querySelector(".lightbox-next");
    const counter = document.getElementById("lightbox-counter");
    const figures = [...document.querySelectorAll("a[data-lightbox]")];
    if (!dialog || !image || !figures.length || typeof dialog.showModal !== "function") return;

    let activeIndex = 0;
    let previousFocus = null;
    let previousOverflow = "";
    const setZoom = (enabled) => {
      dialog.classList.toggle("is-zoomed", enabled);
      if (zoomButton) {
        zoomButton.setAttribute("aria-pressed", String(enabled));
        zoomButton.textContent = enabled ? "Fit to window" : "View at 100%";
      }
      if (imageWrap) {
        imageWrap.scrollTop = 0;
        imageWrap.scrollLeft = 0;
      }
    };
    const showFigure = (index) => {
      activeIndex = (index + figures.length) % figures.length;
      const link = figures[activeIndex];
      image.src = link.href;
      image.alt = link.querySelector("img")?.alt || "Expanded research figure";
      if (caption) caption.textContent = link.dataset.caption || image.alt;
      if (counter) counter.textContent = `${activeIndex + 1} / ${figures.length}`;
      setZoom(false);
    };
    figures.forEach((link, index) => {
      link.addEventListener("click", (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        previousFocus = document.activeElement;
        previousOverflow = document.body.style.overflow;
        showFigure(index);
        dialog.showModal();
        document.body.style.overflow = "hidden";
        closeButton?.focus({ preventScroll: true });
      });
    });
    closeButton?.addEventListener("click", () => dialog.close());
    zoomButton?.addEventListener("click", () => setZoom(!dialog.classList.contains("is-zoomed")));
    previousButton?.addEventListener("click", () => showFigure(activeIndex - 1));
    nextButton?.addEventListener("click", () => showFigure(activeIndex + 1));
    [previousButton, nextButton].forEach((button) => {
      if (button) button.disabled = figures.length < 2;
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      document.body.style.overflow = previousOverflow;
      setZoom(false);
      image.removeAttribute("src");
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    });
    dialog.addEventListener("keydown", (event) => {
      if ((event.key === "ArrowRight" || event.key === "ArrowLeft") && !dialog.classList.contains("is-zoomed")) {
        event.preventDefault();
        showFigure(activeIndex + (event.key === "ArrowRight" ? 1 : -1));
      } else if (event.key === "Escape") {
        event.preventDefault();
        dialog.close();
      }
    });
  };

  const addArrowNavigation = (buttons, activate) => {
    buttons.forEach((button, index) => {
      button.addEventListener("keydown", (event) => {
        let nextIndex;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % buttons.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + buttons.length) % buttons.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = buttons.length - 1;
        else return;
        event.preventDefault();
        activate(buttons[nextIndex]);
        buttons[nextIndex].focus();
      });
    });
  };

  const setupSampleViewer = () => {
    const choices = document.querySelector(".sample-choices");
    const image = document.getElementById("featured-sample");
    const name = document.getElementById("featured-name");
    const buttons = [...choices.querySelectorAll("button")];
    const select = (button) => {
      const label = button.getAttribute("aria-label");
      image.dataset.tile = button.dataset.tile;
      image.setAttribute("aria-label", "Generated " + label.toLowerCase());
      name.textContent = label;
      buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        image.animate([{ opacity: 0.65 }, { opacity: 1 }], { duration: 180 });
      }
    };
    buttons.forEach((button) => button.addEventListener("click", () => select(button)));
    addArrowNavigation(buttons, select);
    choices.hidden = false;
  };

  const setupPrefixViewer = () => {
    const choices = document.querySelector(".prefix-choices");
    const strip = document.querySelector(".prefix-strip");
    const buttons = [...choices.querySelectorAll("button")];
    const images = strip.querySelectorAll("img[data-prefix]");
    const select = (button) => {
      const subject = button.dataset.subject;
      strip.setAttribute("aria-label", `Generation stages for the ${subject} example`);
      const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      images.forEach((image, index) => {
        const prefix = image.dataset.prefix;
        image.src = `./media/${subject}-${prefix}.jpg`;
        image.alt = `${button.textContent} example decoded from the first ${prefix} sampled tokens`;
        if (animate) {
          image.animate([{ opacity: .45, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }],
            { duration: 220, delay: index * 40, fill: "backwards" });
        }
      });
      buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    };
    buttons.forEach((button) => button.addEventListener("click", () => select(button)));
    addArrowNavigation(buttons, select);
    choices.hidden = false;
  };

  const setupHierarchy = () => {
    const buttons = [...document.querySelectorAll("button[data-level]")];
    const grid = document.getElementById("hierarchy-grid");
    if (!buttons.length || !grid) return;
    const levels = [
      {
        name: "Global context", grid: 1, tokens: 16, total: 16, steps: 16, cells: 1,
        description: "16 global tokens cover the whole image and are predicted one at a time.",
      },
      {
        name: "Coarse regions", grid: 2, tokens: 32, total: 48, steps: 17, cells: 4,
        description: "32 additional tokens are assigned directly to 4 coarse regions and predicted in parallel, conditioned on the global tokens.",
      },
      {
        name: "Regional structure", grid: 4, tokens: 64, total: 112, steps: 18, cells: 16,
        description: "64 additional tokens are assigned directly to 16 regions and predicted in parallel, conditioned on all coarser groups.",
      },
      {
        name: "Fine detail", grid: 8, tokens: 128, total: 240, steps: 19, cells: 64,
        description: "128 additional tokens are assigned directly to 64 fine regions and predicted in parallel, completing the 240-token sequence.",
      },
    ];
    const activate = (button) => {
      const level = levels[Number(button.dataset.level)];
      if (!level) return;
      buttons.forEach((item) => {
        const selected = item === button;
        item.setAttribute("aria-pressed", String(selected));
        item.tabIndex = selected ? 0 : -1;
      });
      grid.style.setProperty("--grid", level.grid);
      document.getElementById("level-per-cell").textContent = level.tokens / level.cells;
      ["name", "description", "tokens", "total", "steps", "cells"].forEach((key) => {
        const element = document.getElementById(`level-${key}`);
        if (element) element.textContent = level[key];
      });
    };
    buttons.forEach((button) => button.addEventListener("click", () => activate(button)));
    addArrowNavigation(buttons, activate);
    activate(buttons.find((button) => button.getAttribute("aria-pressed") === "true") || buttons[0]);
  };

  const setupResultTabs = () => {
    const tabs = [...document.querySelectorAll("[data-result-tab]")];
    const panels = [...document.querySelectorAll("[data-result-panel]")];
    if (!tabs.length || !panels.length) return;
    const activate = (tab) => {
      tabs.forEach((item) => {
        const selected = item === tab;
        item.setAttribute("aria-selected", String(selected));
        item.tabIndex = selected ? 0 : -1;
      });
      panels.forEach((panel) => {
        panel.hidden = panel.dataset.resultPanel !== tab.dataset.resultTab;
      });
    };
    tabs.forEach((tab) => tab.addEventListener("click", () => activate(tab)));
    addArrowNavigation(tabs, activate);
    activate(tabs.find((tab) => tab.getAttribute("aria-selected") === "true") || tabs[0]);
  };

  const setupFilmPlayer = () => {
    const controls = document.querySelector(".film-switch");
    const buttons = [...controls.querySelectorAll("button")];
    const films = [...document.querySelectorAll("[data-film-panel]")];
    const select = (button) => {
      buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      films.forEach((film) => {
        film.hidden = film.dataset.filmPanel !== button.dataset.film;
        if (film.hidden) film.querySelector("video").pause();
      });
    };
    buttons.forEach((button) => button.addEventListener("click", () => select(button)));
    addArrowNavigation(buttons, select);
    select(buttons[0]);
    controls.hidden = false;
  };

  const setupIntervention = () => {
    const slider = document.getElementById("swap-stage");
    const image = document.getElementById("swap-image");
    const states = [
      "All four groups are sampled.",
      "The reference global group changes the composition.",
      "The 2 × 2 group brings the valley closer to the reference.",
      "The 4 × 4 group restores more of the slopes and vegetation.",
      "All four groups are reference-encoded. The result is the full reconstruction.",
    ];
    const update = () => {
      const index = slider.valueAsNumber;
      image.style.backgroundPositionX = (20 * index) + "%";
      image.setAttribute("aria-label", states[index]);
      document.getElementById("swap-count").value = index + " / 4";
      document.getElementById("swap-state").textContent = states[index];
      slider.setAttribute("aria-valuetext", index + " of 4 reference-encoded groups. " + states[index]);
    };
    slider.disabled = false;
    slider.addEventListener("input", update);
    update();
  };

  const setupNavigation = () => {
    const links = [...document.querySelectorAll(".nav-links a")];
    const sections = links.map((link) => document.querySelector(link.hash));
    let scheduled = false;
    const update = () => {
      // Include the anchor clearance beneath the sticky navigation.
      const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 2;
      let current = null;
      for (const section of sections) {
        if (section.getBoundingClientRect().top > offset) break;
        current = section;
      }
      links.forEach((link) => {
        if (current && link.hash === "#" + current.id) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      scheduled = false;
    };
    const schedule = () => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
  };

  document.querySelectorAll("[data-copy]").forEach((button) => {
    const code = button.closest(".code-panel").querySelector("code");
    let reset;
    button.hidden = false;
    button.addEventListener("click", async () => {
      clearTimeout(reset);
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = "Copied";
      } catch {
        // Plain HTTP or browser permissions may prevent clipboard access.
        window.getSelection().selectAllChildren(code);
        button.textContent = "Copy manually";
      }
      reset = setTimeout(() => { button.textContent = "Copy"; }, 2500);
    });
  });

  const quickStart = document.getElementById("quick-start");
  if (location.hash === "#quick-start") quickStart.open = true;
  document.querySelector('a[href="#quick-start"]').addEventListener("click", () => {
    quickStart.open = true;
  });

  setupSampleViewer();
  setupLightbox();
  setupPrefixViewer();
  setupHierarchy();
  setupResultTabs();
  setupFilmPlayer();
  setupIntervention();
  setupNavigation();
})();
