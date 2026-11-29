import type { MetadataRoute } from "next";
import messages from "@/messages/en.json";

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: messages.Header.defaultCompanyName,
        short_name: messages.Header.defaultCompanyName,
        description: messages.ConsumerHome.seo.description,
        lang: "en",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#0D2E2B",
        theme_color: "#0D2E2B",
        icons: [
            { src: "/icon-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
            { src: "/icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        ],
    };
}
