(() => {
  const belongsTo = (host, domain) => host === domain || host.endsWith(`.${domain}`);
  const google = /^(?:www\.)?google\.(?:com|[a-z]{2}|(?:co|com)\.[a-z]{2})$/;
  const yahoo = /^(?:[a-z0-9-]+\.)*yahoo\.(?:com|[a-z]{2}|(?:co|com)\.[a-z]{2})$/;
  const validHost = /^(?=.{1,120}$)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/;
  const landingPath = /^\/(?:[a-z0-9-]+\/)*$/;

  function entryContext(analyticsAllowed) {
    try {
      const touch = JSON.parse(sessionStorage.getItem("ha_first_touch"));
      if (!touch || typeof touch.referrer !== "string") return null;
      const landing = analyticsAllowed && typeof touch.landing === "string" && landingPath.test(touch.landing) ? touch.landing.slice(0, 120) : "";
      let domain = "";
      if (touch.referrer) {
        const referrer = new URL(touch.referrer);
        if (!["http:", "https:"].includes(referrer.protocol) || !validHost.test(referrer.hostname)) return null;
        domain = referrer.hostname.replace(/^www\./, "");
      }
      const query = new URLSearchParams(analyticsAllowed && typeof touch.query === "string" ? touch.query : "");
      const ads = ["gclid", "gbraid", "wbraid"].some(key => query.getAll(key).some(value => value.trim())) ||
        /^(google|googleads|google_ads)$/i.test(query.get("utm_source")?.trim() || "") &&
        /^(cpc|ppc|paid|paidsearch)$/i.test(query.get("utm_medium")?.trim() || "");
      let source = "unknown";
      if (ads) source = "google_ads";
      else if (!domain) source = "direct";
      else if (google.test(domain)) source = "google_organic";
      else if (belongsTo(domain, "bing.com")) source = "bing";
      else if (yahoo.test(domain)) source = "yahoo";
      else if (belongsTo(domain, "duckduckgo.com")) source = "duckduckgo";
      else if (["ecosia.org", "yandex.com", "yandex.ru", "startpage.com", "qwant.com", "baidu.com", "search.brave.com", "search.aol.com", "seznam.cz"].some(name => belongsTo(domain, name))) source = "other_search";
      else if (!["ha-expert.com", "localhost"].includes(domain)) source = "referral";
      return { source, domain, landing, campaign: query.get("utm_campaign")?.trim() || "" };
    } catch { return null; }
  }

  function allowed(purpose) {
    if (window.HAExpertConsent) return window.HAExpertConsent.has(purpose);
    // The advanced support page does not load the consent UI. Respect the same
    // existing v2 decision without creating a second preference or a banner.
    try {
      const saved = JSON.parse(localStorage.getItem("ha_consent_v2"));
      return saved?.version === 2 && typeof saved.analytics === "boolean" &&
        typeof saved.marketing === "boolean" && saved[purpose] === true;
    } catch { return false; }
  }

  window.HAExpertContactAttribution = Object.freeze({ append(formData) {
    formData.set("entry_v", "1");
    const analyticsAllowed = allowed("analytics");
    const entry = entryContext(analyticsAllowed);
    if (!analyticsAllowed) {
      // The submitted message can carry the coarse source already used for contact handling.
      if (entry?.domain && entry.source !== "unknown") {
        formData.set("entry_contact_source", entry.source === "google_organic" ? "google" : entry.source);
      }
      return;
    }
    formData.set("entry_analytics", "true");
    if (!entry) return;
    formData.set("entry_source", entry.source);
    if (entry.domain && entry.source !== "unknown") formData.set("entry_domain", entry.domain);
    if (entry.landing) formData.set("entry_landing", entry.landing);
    if (entry.source === "google_ads" && allowed("marketing") && /^[0-9]{6,20}$/.test(entry.campaign)) {
      formData.set("entry_marketing", "true");
      formData.set("entry_campaign", entry.campaign);
    }
  } });
})();
