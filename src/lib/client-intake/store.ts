import "server-only";
import { maxDocumentSize } from "./limits";
import { intakeRpc, portalStorageError } from "./rpc";

export type DocumentCategory = "w2" | "1099" | "prior-return" | "supporting";

export type CaseSummary = {
    id: string;
    taxYear: number;
    status: "draft" | "submitted";
    role: "client" | "preparer";
    clientName: string | null;
};

export type CaseDetails = {
    fullName: string;
    phone: string;
    email: string;
    street: string;
    city: string;
    region: string;
    postalCode: string;
    filingStatus: string;
    notes: string;
};

export type PortalDocument = {
    id: string;
    name: string;
    category: DocumentCategory;
    mime: string;
    size: number;
    /** Whether the bytes are available for portal download. */
    stored: boolean;
};

export type PortalCase = CaseSummary & { selfService?: boolean; details: CaseDetails | null; documents: PortalDocument[] };

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

type UploadedFile = { name: string; category: DocumentCategory; mime: string; bytes: Uint8Array };
type DownloadedFile = { name: string; mime: string; bytes: Uint8Array };

export function portalStore(config: { supabaseUrl: string; serviceKey: string }, userId: string) {
    const request = intakeRpc(config);
    const rpc = <T>(operation: string, args: Record<string, string> = {}) =>
        request<T>(operation, { ...args, p_user_id: userId });
    function writeDetails(operation: "save" | "submit_details", caseId: string, details: CaseDetails): Promise<boolean> {
        if (!uuid.test(caseId)) return Promise.resolve(false);
        return rpc(operation, {
            p_case_id: caseId,
            p_full_name: details.fullName,
            p_phone: details.phone,
            p_email: details.email,
            p_street: details.street,
            p_city: details.city,
            p_region: details.region,
            p_postal_code: details.postalCode,
            p_filing_status: details.filingStatus,
            p_notes: details.notes,
        });
    }

    return {
        start(taxYear: number): Promise<string | null> {
            return rpc("start", { p_tax_year: String(taxYear) });
        },
        list(): Promise<CaseSummary[]> {
            return rpc("list");
        },
        async case(caseId: string): Promise<PortalCase | null> {
            if (!uuid.test(caseId)) return null;
            return rpc("case", { p_case_id: caseId });
        },
        async save(caseId: string, details: CaseDetails): Promise<boolean> {
            return writeDetails("save", caseId, details);
        },
        async submit(caseId: string, details: CaseDetails): Promise<boolean> {
            return writeDetails("submit_details", caseId, details);
        },
        async upload(caseId: string, file: UploadedFile, macWorkerId?: string): Promise<boolean> {
            if (!uuid.test(caseId) || file.bytes.byteLength === 0 || file.bytes.byteLength > maxDocumentSize) return false;
            const { buffer, byteOffset, byteLength } = file.bytes;
            return rpc(macWorkerId ? "upload_for_mac" : "upload", {
                p_case_id: caseId,
                p_name: file.name,
                p_category: file.category,
                p_mime: file.mime,
                p_base64: Buffer.from(buffer, byteOffset, byteLength).toString("base64"),
                ...(macWorkerId ? { p_worker_id: macWorkerId } : {}),
            });
        },
        async remove(caseId: string, documentId: string): Promise<boolean> {
            if (!uuid.test(caseId) || !uuid.test(documentId)) return false;
            return rpc("remove", { p_case_id: caseId, p_document_id: documentId });
        },
        async download(caseId: string, documentId: string): Promise<DownloadedFile | null> {
            if (!uuid.test(caseId) || !uuid.test(documentId)) return null;
            const file = await rpc<{ name: string; mime: string; base64: string } | null>("download", {
                p_case_id: caseId,
                p_document_id: documentId,
            });
            if (file === null) return null;
            if (typeof file.base64 !== "string") throw portalStorageError();
            return { name: file.name, mime: file.mime, bytes: Buffer.from(file.base64, "base64") };
        },
    };
}
