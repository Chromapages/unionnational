import { headers } from 'next/headers';
import { portalConfig } from '@/lib/client-intake/config';
import { ClientIntake } from './ClientIntake';

export default async function ClientIntakePage() {
    const config = portalConfig();
    const available = config !== null && (await headers()).get('host') === config.origin.host;
    return <ClientIntake available={available} />;
}
