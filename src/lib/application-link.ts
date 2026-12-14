export const APPLICATION_URL = "https://unionnationaltaxsolution.com/application-page";

export function applicationLabel(locale: string) {
  return locale === "es" ? "Solicitar ahora" : "Apply now";
}

export function isGenericApplication(url?: string, label?: string) {
  if (!url || url === "#" || url === "#cta") {
    return /^(?:apply(?: now| today)?|(?:solicita|solicitar|aplica|aplicar)(?: ahora| hoy)?)$/i.test(label?.trim() ?? "");
  }
  const path = url.split(/[?#]/, 1)[0].replace(/\/$/, "");
  return path === APPLICATION_URL ||
    /^(?:https:\/\/(?:www\.)?unionnationaltax\.com)?(?:\/(?:en|es))?\/apply$/.test(path);
}
