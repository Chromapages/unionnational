import { permanentRedirect } from "next/navigation";

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    permanentRedirect(`/${locale}/legal/privacy-policy`);
}
