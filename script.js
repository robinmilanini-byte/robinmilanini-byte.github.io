// --- Theme switch (dark / light) ---
// The initial attribute is already set by the inline script in <head>, so this
// only handles user interaction and keeps the button state in sync.
const themeSwitch = document.getElementById("theme-switch");

const applyTheme = (theme, { persist = false } = {}) => {
  document.documentElement.setAttribute("data-theme", theme);

  if (persist) {
    try {
      localStorage.setItem("theme", theme);
    } catch (e) {
      /* storage blocked (private mode): the theme still applies for this page */
    }
  }

  if (themeSwitch) {
    const isDark = theme === "dark";
    themeSwitch.setAttribute("aria-pressed", String(isDark));
    themeSwitch.setAttribute(
      "aria-label",
      isDark ? "Activer le mode clair" : "Activer le mode sombre",
    );
  }
};

// Sync the button with the theme chosen before paint.
applyTheme(document.documentElement.getAttribute("data-theme") || "light");

if (themeSwitch) {
  themeSwitch.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark", { persist: true });
  });
}

// Follow the OS preference as long as the visitor has not chosen explicitly.
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
systemTheme.addEventListener("change", (e) => {
  let hasChoice = false;
  try {
    hasChoice = localStorage.getItem("theme") !== null;
  } catch (err) {
    hasChoice = true; // cannot read the choice, do not override the page
  }
  if (!hasChoice) applyTheme(e.matches ? "dark" : "light");
});

document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector(".contact-form");
  const submitBtn = document.querySelector(".btn-submit");

  if (form && submitBtn) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      // Honeypot: a visitor never sees this field, so a filled one is a bot.
      // Drop the message here instead of spending a request on it.
      if (form.elements._gotcha && form.elements._gotcha.value.trim() !== "") {
        return;
      }

      // Swap the label while sending
      const originalBtnText = submitBtn.innerHTML;
      submitBtn.innerHTML = "<span>//</span>ENVOI EN COURS...";
      submitBtn.disabled = true;

      const formData = new FormData(form);

      try {
        const response = await fetch(form.action, {
          method: "POST",
          body: formData,
          headers: {
            Accept: "application/json",
          },
        });

        if (response.ok) {
          submitBtn.innerHTML = "<span>//</span>MESSAGE ENVOYÉ !";
          submitBtn.style.background = "#00ff00"; // Green to indicate success
          form.reset(); // Reset the form fields
        } else {
          throw new Error("Erreur lors de l’envoi");
        }
      } catch (error) {
        submitBtn.innerHTML = "<span>//</span>ERREUR, RÉESSAYEZ";
        submitBtn.style.background = "#ff0000"; // Red on error
      } finally {
        // Restore the button to its initial state after 4 seconds
        setTimeout(() => {
          submitBtn.innerHTML = originalBtnText;
          submitBtn.style.background = "";
          submitBtn.disabled = false;
        }, 4000);
      }
    });
  }

  // Project modal
  const modal = document.getElementById("project-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalTitleText = document.getElementById("modal-title-text");
  const modalImg = document.getElementById("modal-img");
  const modalDesc = document.getElementById("modal-desc");
  const modalTags = document.getElementById("modal-tags");
  const modalLink = document.getElementById("modal-link");
  const closeBtn = document.querySelector(".modal-close");
  const backdrop = document.querySelector(".modal-backdrop");
  const cards = document.querySelectorAll(".project-card");

  // Any value read from the markup is untrusted in principle, so a link has to
  // be http(s) and an image has to stay on this origin.
  const safeUrl = (value) => {
    try {
      const url = new URL(value, window.location.href);
      // The original value is returned, not the resolved URL, so the markup
      // keeps the path it was written with.
      return url.protocol === "https:" || url.protocol === "http:" ? value : null;
    } catch (e) {
      return null;
    }
  };

  const safeImageUrl = (value) => {
    if (!safeUrl(value)) return null;
    // Same origin only: a remote image would hand the visitor IP to a third party.
    const resolved = new URL(value, window.location.href);
    return resolved.origin === window.location.origin ? value : null;
  };

  if (modal) {
    cards.forEach((card) => {
      card.addEventListener("click", () => {
        const title = card.getAttribute("data-title") || "";
        const desc = card.getAttribute("data-desc");
        const tags = card.getAttribute("data-tags");
        const link = card.getAttribute("data-link");
        const imgSrc = card.getAttribute("data-img");

        // textContent, not innerHTML: the title can never be parsed as markup.
        // The decorative "//" stays in the static markup, untouched.
        if (modalTitleText) {
          modalTitleText.textContent = title;
        } else {
          modalTitle.textContent = title;
        }

        // Image display inside the modal
        const imgUrl = safeImageUrl(imgSrc);
        if (imgUrl && modalImg) {
          modalImg.src = imgUrl;
          modalImg.alt = `Aperçu du projet ${title}`;
          modalImg.style.display = "block";
        } else if (modalImg) {
          modalImg.style.display = "none"; // Hide the image when the project has none
        }

        modalDesc.textContent = desc;
        modalTags.textContent = tags;

        // Hide the button rather than letting an unexpected scheme through.
        const projectUrl = safeUrl(link);
        if (modalLink) {
          modalLink.style.display = projectUrl ? "" : "none";
          if (projectUrl) modalLink.href = projectUrl;
        }

        modal.classList.add("active");
      });
    });

    const closeModal = () => {
      modal.classList.remove("active");
    };

    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (backdrop) backdrop.addEventListener("click", closeModal);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("active")) {
        closeModal();
      }
    });
  }

  // Mobile menu (hamburger): the panel is position fixed, so it never
  // takes part in the desktop layout. The guard below keeps the block
  // inert on pages without the button (legal notice).
  const menuToggle = document.getElementById("menu-toggle");
  const menuPanel = document.querySelector(".menu-panel");
  const desktopQuery = window.matchMedia("(min-width: 1100px)");

  if (menuToggle && menuPanel) {
    const isMenuOpen = () => menuPanel.classList.contains("is-open");

    const setMenuOpen = (open) => {
      menuPanel.classList.toggle("is-open", open);
      document.body.classList.toggle("menu-open", open);
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute(
        "aria-label",
        open ? "Fermer le menu" : "Ouvrir le menu",
      );

      if (open) {
        const firstLink = menuPanel.querySelector("a");
        if (firstLink) firstLink.focus();
      }
    };

    menuToggle.addEventListener("click", () => setMenuOpen(!isMenuOpen()));

    // Picking a destination closes the panel; the anchor still scrolls
    // because the scroll lock is released during the same click.
    menuPanel.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isMenuOpen()) {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });

    // Going back to the desktop layout must never leave the overlay open.
    desktopQuery.addEventListener("change", (e) => {
      if (e.matches) setMenuOpen(false);
    });
  }

  // Active nav & dynamic ScrollSpy
  const btnContainer = document.getElementById("menu");

  if (btnContainer) {
    const btns = btnContainer.getElementsByClassName("selection");

    // Click handling
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function () {
        var current = btnContainer.getElementsByClassName("active");
        if (current.length > 0) {
          current[0].className = current[0].className.replace(" active", "");
        }
        this.className += " active";
      });
    }

    // Dynamic handling on scroll (IntersectionObserver)
    const sections = document.querySelectorAll("main section[id]");

    const observerOptions = {
      root: null,
      // Switches when the section reaches the upper third of the viewport
      rootMargin: "-30% 0px -50% 0px",
      threshold: 0,
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute("id");

          // Loop over every menu button
          Array.from(btns).forEach((btn) => {
            btn.classList.remove("active");
            // If the button href matches the id of the section in view
            if (btn.getAttribute("href") === `#${id}`) {
              btn.classList.add("active");
            }
          });
        }
      });
    }, observerOptions);

    // Observe every section of the main page
    sections.forEach((section) => {
      observer.observe(section);
    });
  }

  // Skills banner, built and looped from JS
  const skillsBanner = document.querySelector(".skills-banner");
  const skillsTrack = document.querySelector(".skills-track");

  if (skillsBanner && skillsTrack) {
    // Skills to display in the banner
    const skills = [
      "TypeScript",
      "JavaScript",
      "React",
      "HTML5 / CSS3",
      "Node.js / Express",
      "API REST",
      "PostgreSQL",
      "Redis",
      "Python",
      "C",
      "Java",
      "Docker / Compose",
      "GitHub Actions",
      "Linux",
      "nftables / UFW",
      "Git / GitHub",
      "Tests",
    ];

    // Build one group of skills
    const createSkillsGroup = () => {
      const group = document.createElement("div");
      group.className = "skills-group";
      skills.forEach((skill) => {
        const span = document.createElement("span");
        span.innerHTML = `<span class="dot"></span><span>//</span>${skill}`;
        group.appendChild(span);
      });
      return group;
    };

    // 4 groups are generated so the track is wide enough for a smooth loop
    for (let i = 0; i < 4; i++) {
      skillsTrack.appendChild(createSkillsGroup());
    }

    let currentX = 0;
    const speed = 3; // Scroll speed
    let isPaused = false;

    // Pause on mouse hover
    skillsBanner.addEventListener("mouseenter", () => {
      isPaused = true;
    });

    skillsBanner.addEventListener("mouseleave", () => {
      isPaused = false;
    });

    function animateBanner() {
      if (!isPaused) {
        currentX -= speed;
        const halfWidth = skillsTrack.scrollWidth / 2;

        // Past the halfway point, jump back to 0 smoothly
        if (Math.abs(currentX) >= halfWidth) {
          currentX = 0;
        }

        skillsTrack.style.transform = `translateX(${currentX}px)`;
      }
      requestAnimationFrame(animateBanner);
    }
    animateBanner();
  }
});

// --- Typing animation ---
const $ = (s, r = document) => [...r.querySelectorAll(s)],
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Setup: reserve the full text (invisible) to avoid layout jumps
$(".tw").forEach((e) => {
  const t = e.textContent.trim();
  e.textContent = "";
  const sr = document.createElement("span");
  sr.className = "sr";
  sr.textContent = t;
  const w = document.createElement("span"),
    v = document.createElement("span"),
    c = document.createElement("i"),
    h = document.createElement("span");
  w.setAttribute("aria-hidden", "true");
  c.className = "cur";
  h.className = "h";
  h.textContent = t;
  w.append(v, c, h);
  e.append(sr, w);
  e._ = { t, v, c, h };
});

async function type(e) {
  const { t, v, c, h } = e._,
    keep = e.hasAttribute("data-keep");
  if (reduce || !e.offsetParent) {
    v.textContent = t;
    h.textContent = "";
    if (keep) {
      c.style.display = "inline-block";
      e.classList.add("done");
    } else c.remove();
    return;
  }
  const sp = +e.dataset.speed || 8,
    n = +e.dataset.n || 2;
  c.style.display = "inline-block";
  for (let i = n; ; i += n) {
    const k = Math.min(i, t.length);
    v.textContent = t.slice(0, k);
    h.textContent = t.slice(k);
    if (k >= t.length) break;
    await sleep(sp);
  }
  if (keep) e.classList.add("done");
  else c.remove(); // only the name keeps a blinking cursor
}

const sc = $("#scroll")[0],
  secs = $("section"),
  links = $("nav a");
const io = new IntersectionObserver(
  (es) =>
    es.forEach(async (en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      const targets = $(".tw", en.target);
      // Content-heavy sections opt into a staggered wave: every line starts
      // almost at once instead of waiting for the previous one to finish, so
      // the whole block is readable in about a second.
      const stagger = +en.target.dataset.twStagger || 0;
      if (stagger > 0) {
        await Promise.all(
          targets.map((el, i) => sleep(i * stagger).then(() => type(el))),
        );
      } else {
        for (const e of targets) await type(e);
      }
    }),
  { root: sc, threshold: 0.05 },
);

document.querySelectorAll("main section").forEach((s) => io.observe(s));

// --- IntersectionObserver for the Fade In Up animations ---
  const fadeInUpElements = document.querySelectorAll('.fade-in-up');

  if (fadeInUpElements.length > 0) {
    const fadeObserverOptions = {
      root: document.getElementById('scroll'), // Use the portfolio scroll container
      rootMargin: '0px 0px -50px 0px',
      threshold: 0.15
    };

    const fadeObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target); // Do not fire again once animated
        }
      });
    }, fadeObserverOptions);

    fadeInUpElements.forEach((el) => fadeObserver.observe(el));
  }