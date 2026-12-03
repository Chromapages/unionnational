"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Alert, AlertDescription } from "@/components/ui/Alert";

const FRAME_ID = "unt-contact-calendar";
const RESIZER = "[iFrameSizer]";
const INIT = `${RESIZER}${FRAME_ID}:8:false:false:32:false:true:null:offset:null:null:0`;
const RESIZE = /^\[iFrameSizer\]unt-contact-calendar:(\d{1,5}):\d{1,5}:(?:init|resize|interval|size|mutationObserver|reset|resetPage|scroll|input)$/;

export function ContactCalendar({ url }: { url: string }) {
    const [attempt, setAttempt] = useState(0);
    return <CalendarFrame key={`${url}:${attempt}`} url={url} retry={() => setAttempt(current => current + 1)} />;
}

function CalendarFrame({ url, retry }: { url: string; retry: () => void }) {
    const t = useTranslations("ContactPage.MultiStepForm.schedule");
    const frame = useRef<HTMLIFrameElement>(null);
    const [height, setHeight] = useState<number | "loading" | "error">("loading");
    const origin = new URL(url).origin;

    useLayoutEffect(() => {
        const receive = (event: MessageEvent) => {
            const provider = frame.current?.contentWindow;
            if (!provider || event.source !== provider) return;
            // A script left by /book must not relay location parameters, sticky contact data, or URLs.
            event.stopImmediatePropagation();
            if (event.origin !== origin) return;
            if (event.data === "[iFrameResizerChild]Ready") {
                provider.postMessage(INIT, origin);
                return;
            }
            const resize = typeof event.data === "string" && RESIZE.exec(event.data);
            if (resize && Number(resize[1]) > 0) setHeight(Math.max(460, Math.min(Number(resize[1]) + 5, 1800)));
        };
        window.addEventListener("message", receive, true);
        return () => window.removeEventListener("message", receive, true);
    }, [origin]);

    useEffect(() => {
        if (height !== "loading") return;
        const timer = window.setTimeout(() => setHeight(value => value === "loading" ? "error" : value), 20_000);
        return () => window.clearTimeout(timer);
    }, [height]);

    return (
        <div className="relative mt-4" aria-busy={height === "loading"}>
            {height === "loading" && <p role="status" className="py-3 text-sm text-slate-700">{t("loading")}</p>}
            {height === "error" && (
                <Alert variant="destructive" role={undefined}>
                    <AlertDescription role="alert">{t("error")}</AlertDescription>
                    <Button unstyled type="button" onClick={retry} className="col-start-2 min-h-11 justify-self-start font-semibold text-brand-900 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900">{t("retry")}</Button>
                </Alert>
            )}
            <iframe
                ref={frame}
                id={FRAME_ID}
                src={url}
                title={t("iframeTitle")}
                height={typeof height === "number" ? height : 460}
                className={height === "error" ? "hidden" : height === "loading" ? "invisible absolute w-full border-0" : "block w-full border-0"}
                sandbox="allow-scripts allow-same-origin allow-forms"
                referrerPolicy="no-referrer"
                onLoad={() => frame.current?.contentWindow?.postMessage(INIT, origin)}
                onError={() => setHeight(value => value === "loading" ? "error" : value)}
            />
        </div>
    );
}
