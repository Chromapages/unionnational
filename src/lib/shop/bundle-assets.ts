import "server-only";
import { CONSTRUCTION_BLUEPRINT_SLUG, SCORP_PLAYBOOK_SLUG } from "./commerce";
import { open, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";

export type BundleFormat = "pdf" | "audio";

// Only operator-provisioned, immutable files outside the web application.
export async function openBundleAsset(slug: string, edition: string, language: string, format: BundleFormat) {
    const root = process.env.SHOP_PRIVATE_BOOK_ROOT;
    if (!root || !isAbsolute(root) || ![SCORP_PLAYBOOK_SLUG, CONSTRUCTION_BLUEPRINT_SLUG].includes(slug)
        || !/^[A-Za-z0-9_-]{1,200}$/.test(edition) || !["en", "es"].includes(language)
        || !["pdf", "audio"].includes(format)) throw new Error("Book unavailable");
    const base = await realpath(root);
    const app = await realpath(process.cwd());
    const rel = relative(app, base);
    if (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep)) throw new Error("Private directory required");
    const path = join(base, slug, edition, language, format === "pdf" ? "book.pdf" : "book.mp3");
    if (await realpath(path) !== path) throw new Error("Unexpected asset path");
    const file = await open(path, "r");
    try {
        const stat = await file.stat();
        if (!stat.isFile() || stat.size < 5) throw new Error("Missing book");
        const prefix = Buffer.alloc(5);
        await file.read(prefix, 0, prefix.length, 0);
        if (format === "pdf" ? prefix.toString() !== "%PDF-" :
            prefix.toString("ascii", 0, 3) !== "ID3" && !(prefix[0] === 255 && (prefix[1] & 224) === 224)) {
            throw new Error("Unexpected file format");
        }
        return { file, size: stat.size };
    } catch (error) {
        await file.close();
        throw error;
    }
}

export async function bundleAssetsReady(slug: string, edition: string, language: string) {
    try {
        for (const format of ["pdf", "audio"] as const) {
            const asset = await openBundleAsset(slug, edition, language, format);
            await asset.file.close();
        }
        return true;
    } catch { return false; }
}
