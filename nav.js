// First-touch context for the contact form. sessionStorage only: no cookie, no identifier,
// nothing leaves the browser unless the visitor deliberately submits the contact form.
try {
  if (!window.sessionStorage.getItem("ha_first_touch")) {
    window.sessionStorage.setItem(
      "ha_first_touch",
      JSON.stringify({
        referrer: document.referrer || "",
        landing: window.location.pathname || "/",
        query: window.location.search || "",
      }),
    );
  }
} catch (error) {
  // sessionStorage unavailable (private mode or disabled) — attribution simply stays empty
}

const navStates = [];
const MOBILE_NAV_BREAKPOINT = 1328;
const navLanguage = {
  pl: { pricing: "#cennik", contact: "/pl/#kontakt", cta: "Napisz do mnie" },
  en: { pricing: "#pricing", contact: "/en/#contact", cta: "Get in touch" },
  da: { pricing: "#priser", contact: "/dk/#kontakt", cta: "Skriv til mig" },
}[document.documentElement.lang.split("-")[0].toLowerCase()];

// Both contact shortcuts use the same short-lived handoff and the latest click wins.
window.addEventListener("click", (event) => {
  const link = event.target.closest("header .nav > .nav-cta, header .nav .nav-mobile-menu-cta");
  if (!link || !navLanguage || !event.isTrusted || event.defaultPrevented || event.button !== 0 ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      (link.target && link.target !== "_self")) return;
  const normalizePath = (path) => path.replace(/\/index\.html$/, "/").replace(/\/?$/, "/");
  const path = normalizePath(location.pathname);
  const target = new URL(link.href, location.href);
  const destination = new URL(navLanguage.contact, location.origin);
  if (target.origin !== destination.origin || normalizePath(target.pathname) !== destination.pathname ||
      target.hash !== destination.hash || !path.startsWith(destination.pathname)) return;
  try {
    sessionStorage.setItem("ha_guide_contact", JSON.stringify({ type: "header", path, expiresAt: Date.now() + 120000 }));
  } catch { return; }
  const staysOnPage = target.pathname === location.pathname && target.search === location.search;
  const scrollsToAnchor = window.innerWidth <= MOBILE_NAV_BREAKPOINT && getAnchorTarget(link);
  if (staysOnPage || scrollsToAnchor) window.dispatchEvent(new Event("ha:header-contact"));
}, true);

const setNavContactContent = (link, label) => {
  const chatIcon = document.createElement("span");
  chatIcon.className = "nav-contact-icon";
  chatIcon.setAttribute("aria-hidden", "true");
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "→";
  link.replaceChildren(chatIcon, label, arrow);
};
const NAV_FORUM_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const NAV_FORUM_BASE_URL = "https://forum.ha-expert.com/";
const NAV_FORUM_GA4_ID = "G-085D9ZQG66";
const hasForumAnalyticsConsent = () => {
  return Boolean(window.HAExpertConsent && window.HAExpertConsent.has("analytics"));
};

const configureForumAnalytics = () => {
  if (typeof window.gtag !== "function") {
    return;
  }

  window.gtag("config", NAV_FORUM_GA4_ID, {
    send_page_view: false,
  });
};

const getForumCommunityLocale = () => {
  const locale = document.documentElement.lang.split("-")[0].toLowerCase();
  return locale === "dk" ? "da" : locale;
};

const getForumCommunityUrl = () => {
  const locale = getForumCommunityLocale();
  return `${NAV_FORUM_BASE_URL}?language=${encodeURIComponent(locale)}`;
};

const rememberNavForumCommunity = () => {
  const locale = getForumCommunityLocale();
  if (!["pl", "da", "en"].includes(locale)) {
    return;
  }

  const domain = window.location.hostname.endsWith("ha-expert.com")
    ? "; Domain=.ha-expert.com"
    : "";
  document.cookie = `ha_community=${locale}; Max-Age=${NAV_FORUM_COOKIE_MAX_AGE}; Path=/; SameSite=Lax${domain}${
    window.location.protocol === "https:" ? "; Secure" : ""
  }`;
};

const getForumLinkLocation = (link) => {
  if (link.closest(".nav-mobile-only")) {
    return "primary_navigation_mobile";
  }

  if (link.closest(".nav-desktop-only")) {
    return "primary_navigation_desktop";
  }

  return "other";
};

const trackForumClick = (event, link) => {
  rememberNavForumCommunity();

  if (!hasForumAnalyticsConsent() || typeof window.gtag !== "function") {
    return;
  }

  const opensInCurrentTab =
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    (!link.target || link.target === "_self");
  let navigationCompleted = false;
  const continueNavigation = () => {
    if (!opensInCurrentTab || navigationCompleted) {
      return;
    }

    navigationCompleted = true;
    window.location.assign(link.href);
  };

  if (opensInCurrentTab) {
    event.preventDefault();
    window.setTimeout(continueNavigation, 300);
  }

  window.gtag("event", "forum_click", {
    send_to: NAV_FORUM_GA4_ID,
    forum_language: getForumCommunityLocale(),
    device_type: window.innerWidth <= MOBILE_NAV_BREAKPOINT ? "mobile" : "desktop",
    link_location: getForumLinkLocation(link),
    source_path: window.location.pathname,
    transport_type: "beacon",
    event_callback: continueNavigation,
  });
};

const bindForumLinks = () => {
  document.querySelectorAll(".forum-community-link").forEach((link) => {
    link.href = getForumCommunityUrl();

    if (link.dataset.forumTrackingBound === "true") {
      return;
    }

    link.dataset.forumTrackingBound = "true";
    link.addEventListener("click", (event) => trackForumClick(event, link));
  });
};

const ensureDesktopForumLinks = () => {
  document.querySelectorAll(".nav > nav > ul").forEach((list) => {
    const demoItem = Array.from(list.children).find((item) =>
      item.querySelector("a[href*='/demo/']"),
    );

    if (!list.querySelector(".nav-mobile-only .forum-community-link")) {
      const mobileItem = document.createElement("li");
      const mobileLink = document.createElement("a");
      mobileItem.className = "nav-mobile-only";
      mobileLink.className = "forum-community-link";
      mobileLink.href = getForumCommunityUrl();
      mobileLink.textContent = "💬 Forum HA Expert";
      mobileItem.append(mobileLink);
      list.insertBefore(mobileItem, demoItem || null);
    }

    if (list.querySelector(".forum-desktop-link")) {
      return;
    }

    const forumItem = document.createElement("li");
    const forumLink = document.createElement("a");
    forumItem.className = "nav-desktop-only";
    forumLink.className = "forum-community-link forum-desktop-link";
    forumLink.href = getForumCommunityUrl();
    forumLink.setAttribute("aria-label", "Forum HA Expert");
    forumLink.textContent = "Forum";
    forumItem.append(forumLink);
    list.insertBefore(forumItem, demoItem || null);
  });

  bindForumLinks();
};

configureForumAnalytics();
ensureDesktopForumLinks();

if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

const welcomeLogo = document.querySelector("header .logo");
welcomeLogo?.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey ||
      event.metaKey || event.shiftKey) return;

  const language = document.documentElement.lang.split("-")[0].toLowerCase();
  try {
    sessionStorage.setItem("ha_welcome_language", language === "da" ? "dk" : language);
  } catch {}

  if (window.location.pathname === "/") {
    event.preventDefault();
    closeAllMobileMenus();
    window.scrollTo({ top: 0, behavior: "instant" });
  }
});

const closeAllMobileMenus = () => {
  navStates.forEach(({ closeMenu }) => closeMenu());
};

const syncHeaderState = () => {
  const header = document.querySelector("header");
  if (!header) {
    return;
  }

  header.classList.toggle("scrolled", window.scrollY > 24);
};

const normalizePathname = (pathname) => {
  if (!pathname) {
    return "/";
  }

  const normalized = pathname
    .replace(/\/index\.html$/, "/")
    .replace(/\/{2,}/g, "/");

  if (normalized === "") {
    return "/";
  }

  if (normalized !== "/" && normalized.endsWith("/")) {
    return normalized.slice(0, -1);
  }

  return normalized;
};

const getAnchorTarget = (link) => {
  const href = link.getAttribute("href");
  if (!href) {
    return null;
  }

  const targetUrl = new URL(href, window.location.href);
  const currentPath = normalizePathname(window.location.pathname);
  const targetPath = normalizePathname(targetUrl.pathname);
  const samePageAnchor =
    targetUrl.origin === window.location.origin &&
    targetPath === currentPath &&
    targetUrl.hash;

  if (!samePageAnchor) {
    return null;
  }

  return document.querySelector(targetUrl.hash);
};

const scrollToAnchorTarget = (target, behavior = "smooth") => {
  if (target.id === "top") {
    window.scrollTo({ top: 0, behavior });
    return;
  }

  target.scrollIntoView({
    behavior,
    block: "start",
  });
};

const runAfterLayoutSettles = (callback) => {
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      callback();
      window.setTimeout(callback, 140);
    });
  });
};

const stabilizeInitialView = async () => {
  const hash = window.location.hash;
  const serviceAnchor = { "/pl/": "#uslugi", "/en/": "#services", "/dk/": "#ydelser" }[window.location.pathname];
  if (window.innerWidth > MOBILE_NAV_BREAKPOINT && hash !== serviceAnchor) {
    syncHeaderState();
    return;
  }

  const target = hash ? document.querySelector(hash) : null;
  let lastAlignedScrollY = window.scrollY;
  // Manual history restoration also applies when returning to the offer via Back.
  if (hash === serviceAnchor) await document.fonts.ready;

  runAfterLayoutSettles(() => {
    if (window.location.hash !== hash || window.scrollY !== lastAlignedScrollY ||
        document.body.classList.contains("mobile-menu-open")) {
      return;
    }

    if (target) {
      scrollToAnchorTarget(target, "instant");
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    lastAlignedScrollY = window.scrollY;
    syncHeaderState();
  });
};

const handleMobileNavigation = (event, link) => {
  if (window.innerWidth > MOBILE_NAV_BREAKPOINT || event.defaultPrevented ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }

  const target = getAnchorTarget(link);
  if (!target) {
    closeAllMobileMenus();
    return;
  }

  event.preventDefault();
  closeAllMobileMenus();

  runAfterLayoutSettles(() => {
    scrollToAnchorTarget(target);
    window.history.replaceState(null, "", `#${target.id}`);
    syncHeaderState();
  });
};

const stabilizeDesktopNavWidths = () => {
  if (!document.body.classList.contains("pl-home-bg-test")) {
    return;
  }

  const links = document.querySelectorAll(
    "nav > ul > li > a",
  );

  links.forEach((link) => {
    link.style.minWidth = "";
  });

  if (window.innerWidth <= MOBILE_NAV_BREAKPOINT) {
    return;
  }

  links.forEach((link) => {
    const previousInlineWeight = link.style.fontWeight;
    const previousInlineTransition = link.style.transition;
    link.style.transition = "none";
    link.style.fontWeight = "700";
    const reservedWidth = Math.ceil(link.getBoundingClientRect().width);
    link.style.fontWeight = previousInlineWeight;
    link.getBoundingClientRect();
    link.style.transition = previousInlineTransition;
    link.style.minWidth = `${reservedWidth}px`;
  });
};

const initDesktopSectionNavigation = () => {
  const primaryNav = document.querySelector("#primary-nav");
  if (!primaryNav || !document.body.classList.contains("pl-home-bg-test")) {
    return;
  }

  if (document.body.classList.contains("knowledge-page") &&
      document.querySelector('meta[property="og:type"][content="article"]')) {
    const guideIndex = document.querySelector("main .demo-back-link");
    const guideIndexLink = Array.from(primaryNav.querySelectorAll(":scope > ul > li > a"))
      .find((link) => link.href === guideIndex?.href);

    if (guideIndexLink) {
      const syncGuideIndex = () => {
        guideIndexLink.classList.toggle("is-section-active", window.innerWidth > MOBILE_NAV_BREAKPOINT);
      };
      syncGuideIndex();
      window.addEventListener("resize", syncGuideIndex);
    }
  }

  const homeLogo = document.querySelector(".nav > .logo");
  const headerContact = primaryNav.parentElement.querySelector(":scope > .nav-cta");
  const localContactHash = headerContact?.dataset.desktopContact;
  const localContactTarget = localContactHash && document.getElementById(localContactHash.slice(1));
  if (localContactTarget) {
    headerContact.addEventListener("click", (event) => {
      if (window.innerWidth <= MOBILE_NAV_BREAKPOINT || event.defaultPrevented ||
          event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }

      event.preventDefault();
      if (window.location.hash === localContactHash) {
        scrollToAnchorTarget(localContactTarget);
      } else {
        window.location.hash = localContactHash;
      }
    });
  }

  const sectionLinks = Array.from(
    primaryNav.querySelectorAll(
      ":scope > ul > li:not(.nav-mobile-cta-item, .nav-contact-item) > a:is([href*='#'], [data-home-section])",
    ),
  )
    .map((link) => {
      const { homeSection } = link.dataset;
      const target = homeSection ? document.getElementById(homeSection) : getAnchorTarget(link);

      if (target && homeSection) {
        link.addEventListener("click", (event) => {
          if (window.innerWidth <= MOBILE_NAV_BREAKPOINT || event.defaultPrevented ||
              event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
          }

          event.preventDefault();
          if (window.location.hash === `#${homeSection}`) {
            scrollToAnchorTarget(target);
          } else {
            window.location.hash = homeSection;
          }
        });
      }

      return target ? { link, target } : null;
    })
    .filter(Boolean);

  const contactTarget = localContactTarget || (headerContact && getAnchorTarget(headerContact));
  if (contactTarget) {
    sectionLinks.push({ link: headerContact, target: contactTarget });
  }

  if (!sectionLinks.length) {
    return;
  }

  let frameRequested = false;

  const setActiveLink = (activeLink = null, activateLogo = false) => {
    sectionLinks.forEach(({ link }) => {
      const isActive = link === activeLink;
      link.classList.toggle("is-section-active", isActive);

      if (isActive) {
        link.setAttribute("aria-current", "location");
      } else if (link.getAttribute("aria-current") === "location") {
        link.removeAttribute("aria-current");
      }
    });

    if (homeLogo) {
      homeLogo.classList.toggle("is-section-active", activateLogo);

      if (activateLogo && window.location.pathname === "/") {
        homeLogo.setAttribute("aria-current", "location");
      } else if (homeLogo.getAttribute("aria-current") === "location") {
        homeLogo.removeAttribute("aria-current");
      }
    }
  };

  const syncActiveSection = () => {
    frameRequested = false;

    if (window.innerWidth <= MOBILE_NAV_BREAKPOINT) {
      setActiveLink();
      return;
    }

    const headerHeight =
      document.querySelector("header")?.getBoundingClientRect().height || 0;
    const probePosition =
      window.scrollY +
      headerHeight +
      Math.max(80, (window.innerHeight - headerHeight) * 0.3);
    const orderedSections = sectionLinks
      .map((item) => ({
        ...item,
        top: item.target.getBoundingClientRect().top + window.scrollY,
      }))
      .sort((first, second) => first.top - second.top);
    const activeSection = orderedSections.reduce(
      (current, item) => (item.top <= probePosition ? item : current),
      null,
    );

    const contactHasEnded = activeSection?.link === headerContact &&
      activeSection.target.getBoundingClientRect().bottom + window.scrollY <= probePosition;
    setActiveLink(contactHasEnded ? null : activeSection?.link, !localContactTarget && !activeSection);
  };

  const requestSectionSync = () => {
    if (frameRequested) {
      return;
    }

    frameRequested = true;
    window.requestAnimationFrame(syncActiveSection);
  };

  window.addEventListener("scroll", requestSectionSync, { passive: true });
  window.addEventListener("resize", requestSectionSync);
  window.addEventListener("load", requestSectionSync);
  window.addEventListener("pageshow", requestSectionSync);
  requestSectionSync();
};

stabilizeDesktopNavWidths();
if (document.fonts?.ready) {
  document.fonts.ready.then(stabilizeDesktopNavWidths);
}
window.addEventListener("resize", stabilizeDesktopNavWidths);

document.querySelectorAll(".nav").forEach((nav) => {
  const toggle = nav.querySelector(".nav-toggle");
  if (!toggle) {
    return;
  }

  const primaryNav = nav.querySelector(":scope > nav");
  const header = nav.closest("header");
  if (!primaryNav || !header) {
    return;
  }

  const primaryList = primaryNav.querySelector(":scope > ul");
  const primaryCta = nav.querySelector(":scope > .nav-cta");
  if (primaryNav.id) {
    toggle.setAttribute("aria-controls", primaryNav.id);
  }

  if (primaryList && primaryCta && navLanguage) {
    const contactLink = Array.from(primaryList.querySelectorAll(":scope > li > a"))
      .find((link) => link.href === primaryCta.href);
    contactLink?.parentElement.classList.add("nav-contact-item");

    const pricingLink = primaryList.querySelector(
      `:scope > li > a[href$="${navLanguage.pricing}"]`,
    );
    const contactItem = pricingLink?.parentElement.nextElementSibling;
    if (contactItem?.querySelector(`:scope > a[href="${navLanguage.contact}"]`)) {
      contactItem.classList.add("nav-desktop-only");
    }

    const mobileCtaItem = document.createElement("li");
    const mobileCta = document.createElement("a");
    mobileCtaItem.className = "nav-mobile-cta-item";
    mobileCta.className = "nav-mobile-menu-cta";
    mobileCta.href = navLanguage.contact;
    setNavContactContent(primaryCta, navLanguage.cta);
    setNavContactContent(mobileCta, navLanguage.cta);
    mobileCtaItem.append(mobileCta);
    primaryList.append(mobileCtaItem);
  }

  let pageScrollY;
  const updateMenuTop = () => {
    primaryNav.style.setProperty("--mobile-menu-top", `${header.getBoundingClientRect().bottom}px`);
  };
  const headerObserver = new ResizeObserver(updateMenuTop);
  const restorePageScroll = () => {
    if (pageScrollY !== undefined && window.scrollY !== pageScrollY) {
      window.scrollTo({ top: pageScrollY, behavior: "instant" });
    }
  };

  const closeMenu = (restoreFocus = false) => {
    if (pageScrollY === undefined) {
      return;
    }

    headerObserver.disconnect();
    nav.classList.remove("menu-open");
    document.body.classList.remove("mobile-menu-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
    toggle.innerHTML = '<span aria-hidden="true">☰</span>';
    restorePageScroll();
    pageScrollY = undefined;

    if (restoreFocus) {
      toggle.focus({ preventScroll: true });
    }
  };

  const openMenu = () => {
    pageScrollY = window.scrollY;
    window.scrollTo({ top: pageScrollY, behavior: "instant" });
    nav.classList.add("menu-open");
    document.body.classList.add("mobile-menu-open");
    updateMenuTop();
    headerObserver.observe(header);
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close menu");
    toggle.innerHTML = '<span aria-hidden="true">✕</span>';
  };

  navStates.push({ nav, closeMenu });

  toggle.addEventListener("click", () => {
    if (nav.classList.contains("menu-open")) {
      closeMenu(true);
    } else {
      closeAllMobileMenus();
      openMenu();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > MOBILE_NAV_BREAKPOINT) {
      closeMenu();
    } else if (pageScrollY !== undefined) {
      updateMenuTop();
      window.requestAnimationFrame(restorePageScroll);
    }
  });
});

initDesktopSectionNavigation();

document.addEventListener("keydown", (event) => {
  const state = navStates.find(({ nav }) => nav.classList.contains("menu-open"));
  if (!state || event.defaultPrevented) {
    return;
  }

  if (event.key === "Escape") {
    state.closeMenu(true);
  } else if (event.key === "Tab") {
    const controls = Array.from(state.nav.querySelectorAll("a[href], button"))
      .filter((control) => control.getClientRects().length && control.tabIndex >= 0);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

document.addEventListener("click", (event) => {
  const link = event.target.closest(".nav.menu-open a[href]:not([role='button'])");
  if (link && !event.defaultPrevented && !event.metaKey && !event.ctrlKey &&
      !event.shiftKey && !event.altKey) {
    closeAllMobileMenus();
  }
});

document.querySelectorAll("a[href*='#']").forEach((link) => {
  link.addEventListener("click", (event) => {
    handleMobileNavigation(event, link);
  });
});

const refreshMobileBottomBar = () => {
  if (window.innerWidth > 820) {
    return;
  }

  document.querySelectorAll(".mobile-bottom-bar").forEach((bar) => {
    bar.style.transform = "translateY(1px)";
    window.requestAnimationFrame(() => {
      bar.style.transform = "translateY(0)";
    });
  });
};

window.addEventListener("load", refreshMobileBottomBar);
window.addEventListener("pageshow", refreshMobileBottomBar);
window.addEventListener("resize", refreshMobileBottomBar);
window.addEventListener("load", stabilizeInitialView);
window.addEventListener("pageshow", stabilizeInitialView);

(() => {
  if (!["pl", "en", "da"].includes(document.documentElement.lang.split("-")[0].toLowerCase())) return;
  // Shared mobile state for PL/EN/DK; desktop markers and menu structure stay unchanged.
  const mobileNav = document.querySelector('#primary-nav');
  const cleanPath = path => path.replace(/index\.html$/, '').replace(/\/?$/, '/');
  const pagePath = cleanPath(window.location.pathname);
  const homePath = `/${pagePath.split("/")[1]}/`;
  let mobileFrame = false;
  const syncMobileCurrent = () => {
    mobileFrame = false;
    const mobileLinks = mobileNav ? Array.from(mobileNav.querySelectorAll('a[href]')).filter(link => !link.matches('[role="button"], .nav-mobile-menu-cta') && !link.closest('.nav-desktop-only')) : [];
    mobileLinks.forEach(link => link.removeAttribute('data-mobile-current'));
    if (window.innerWidth > 1328) return;
    const links = mobileLinks.map(link => ({ link, url: new URL(link.href, window.location.href) }))
      .filter(({ url }) => url.origin === window.location.origin);
    let active;
    if (pagePath === homePath) {
      const headerHeight = document.querySelector('header')?.getBoundingClientRect().height || 0;
      const probe = window.scrollY + headerHeight + Math.max(80, (window.innerHeight - headerHeight) * 0.3);
      active = links.filter(({ url }) => cleanPath(url.pathname) === pagePath && url.hash)
        .map(item => ({ ...item, target: document.getElementById(decodeURIComponent(item.url.hash.slice(1))) }))
        .filter(item => item.target)
        .map(item => ({ ...item, top: item.target.getBoundingClientRect().top + window.scrollY }))
        .sort((a, b) => a.top - b.top)
        .reduce((current, item) => item.top <= probe ? item : current, null);
    } else {
      active = links.filter(({ url }) => !url.hash && cleanPath(url.pathname) !== homePath && pagePath.startsWith(cleanPath(url.pathname)))
        .sort((a, b) => b.url.pathname.length - a.url.pathname.length)[0];
    }
    active?.link.setAttribute('data-mobile-current', 'true');
  };
  const requestMobileCurrent = () => {
    if (!mobileFrame) {
      mobileFrame = true;
      window.requestAnimationFrame(syncMobileCurrent);
    }
  };
  window.addEventListener('scroll', requestMobileCurrent, { passive: true });
  window.addEventListener('resize', requestMobileCurrent);
  window.addEventListener('load', requestMobileCurrent);
  window.addEventListener('pageshow', requestMobileCurrent);
  window.addEventListener('hashchange', requestMobileCurrent);
  document.querySelector('.nav-toggle')?.addEventListener('click', requestMobileCurrent);
  requestMobileCurrent();

})();
