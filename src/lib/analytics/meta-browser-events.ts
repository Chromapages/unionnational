type MetaBrowserEvent = { name: "PageView" | "Lead" }
    | { name: "ViewContent"; book: string }
    | { name: "Purchase"; amount: number; currency: "USD" };

export const META_ADD_TO_CART = "unt-meta-book-added";

export function sendMetaImage(pixelId: string, canonicalUrl: string, event: MetaBrowserEvent) {
    const params = new URLSearchParams({ id: pixelId, ev: event.name, dl: canonicalUrl, ts: String(Date.now()), noscript: "1" });
    if ("book" in event) {
        params.set("cd[content_type]", "product");
        params.set("cd[content_ids]", JSON.stringify([event.book]));
    }
    if (event.name === "Purchase") {
        params.set("cd[value]", (event.amount / 100).toFixed(2));
        params.set("cd[currency]", event.currency);
    }
    const src = `https://www.facebook.com/tr?${params}`;
    if (event.name === "Purchase") {
        // Keep the request in an empty document, away from the receipt URL and its contents.
        const frame = document.createElement("iframe");
        frame.hidden = true;
        frame.setAttribute("data-meta-purchase-frame", "");
        frame.referrerPolicy = "no-referrer";
        document.body.append(frame);
        const child = frame.contentDocument;
        if (!child?.body) { frame.remove(); return; }
        const pixel = child.createElement("img");
        pixel.alt = "";
        pixel.referrerPolicy = "no-referrer";
        child.body.append(pixel);
        pixel.src = src;
        window.setTimeout(() => frame.remove(), 10_000);
        return;
    }
    const pixel = new Image(1, 1);
    pixel.alt = "";
    pixel.hidden = true;
    pixel.referrerPolicy = "no-referrer";
    pixel.onload = pixel.onerror = () => pixel.remove();
    document.body.append(pixel);
    pixel.src = src;
}
