const applicationUrls = {
  en: "https://unionnationaltaxsolution.com/application-page",
  es: "https://unionnationaltaxsolution.com/application-es",
};

export function applicationUrl(locale: string) {
  return locale === "es" ? applicationUrls.es : applicationUrls.en;
}

export function applicationLabel(locale: string) {
  return locale === "es" ? "Solicitar ahora" : "Apply now";
}

export function isGenericApplication(url?: string, label?: string) {
  if (!url || url === "#" || url === "#cta") {
    return /^(?:apply(?: now| today)?|(?:solicita|solicitar|aplica|aplicar)(?: ahora| hoy)?)$/i.test(label?.trim() ?? "");
  }
  const path = url.split(/[?#]/, 1)[0].replace(/\/$/, "");
  return path === applicationUrls.en || path === applicationUrls.es ||
    /^(?:https:\/\/(?:www\.)?unionnationaltax\.com)?(?:\/(?:en|es))?\/apply$/.test(path);
}
