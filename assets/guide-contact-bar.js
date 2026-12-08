(() => {
  const links = {
    pl: { href: "/pl/#kontakt", mobile: "Potrzebujesz pomocy? Napisz do mnie →" },
    en: { href: "/en/#contact", mobile: "Need help? Get in touch →" },
    dk: { href: "/dk/#kontakt", mobile: "Brug for hjælp? Kontakt mig gerne →" }
  };
  const path = location.pathname.replace(/\/index\.html$/, "/").replace(/\/?$/, "/");
  const language = path.match(/^\/(pl|en|dk)\//)?.[1];
  if (!language) return;

  const { href, mobile } = links[language];
  const mobileLayout = window.matchMedia("(max-width: 820px)");

  const mount = () => {
    const isIndex = document.body.classList.contains("guides-index-page");
    if (!document.body.classList.contains("knowledge-page") ||
        (!isIndex && !document.querySelector('meta[property="og:type"][content="article"]'))) return;
    const bar = document.createElement("a");
    bar.className = "btn-primary guide-contact-bar";
    bar.setAttribute("href", href);
    const icon = document.createElement("span");
    icon.className = "guide-contact-bar-icon";
    icon.setAttribute("aria-hidden", "true");
    bar.append(icon, mobile);

    const updateLayout = () => {
      document.body.classList.toggle("guide-contact-active", mobileLayout.matches);
      if (mobileLayout.matches) {
        if (!bar.isConnected) document.body.appendChild(bar);
      } else {
        bar.remove();
      }
    };

    window.addEventListener("click", (event) => {
      if (!event.isTrusted || !bar.contains(event.target)) return;
      if (!event.defaultPrevented && event.button === 0 &&
          !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        try {
          sessionStorage.setItem("ha_guide_contact", JSON.stringify({ path, expiresAt: Date.now() + 120000 }));
        } catch { /* The contact link still works without session storage. */ }
      }
      // Use the existing CTA event once, before the generic contact-link handler.
      event.stopPropagation();
      window.HAExpertAnalytics?.track("cta", {
        path, action_name: isIndex ? "guide_floating_contact:spis-poradnikow" : "guide_floating_contact",
        target_path: bar.pathname, section: bar.hash, element: "cta"
      });
    }, true);

    mobileLayout.addEventListener("change", updateLayout);
    updateLayout();
  };

  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = new URL("guide-contact-bar.css?v=3", document.currentScript.src).href;
  style.addEventListener("load", () => {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mount, { once: true });
    } else {
      mount();
    }
  }, { once: true });
  document.head.appendChild(style);
})();
