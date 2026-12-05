import React from 'react';
import { createRoot } from 'react-dom/client';
import { NextIntlClientProvider } from 'next-intl';
import { VideoPlayer } from '@/components/ui/VideoPlayer';
import messages from '@/messages/en.json';

createRoot(document.getElementById('root')!).render(
    <NextIntlClientProvider locale="en" messages={messages}>
        <main style={{ maxWidth: 760, margin: '32px auto', background: '#123', color: 'white', padding: 24 }}>
            <h1>Synthetic video control check</h1>
            <p>No real media or customer information. Check the speed menu and keyboard focus only.</p>
            <VideoPlayer src="/synthetic-no-media.mp4" />
        </main>
    </NextIntlClientProvider>
);
