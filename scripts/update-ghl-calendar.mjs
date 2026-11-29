#!/usr/bin/env node
/**
 * scripts/update-ghl-calendar.mjs
 * Utility to verify and update GoHighLevel / Agent CRM calendar parameters.
 */
import fs from 'node:fs';
import path from 'node:path';

const envLocalPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
    const envContent = fs.readFileSync(envLocalPath, 'utf8');
    for (const line of envContent.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const [key, ...values] = trimmed.split('=');
        if (key && values.length) {
            process.env[key.trim()] = values.join('=').trim();
        }
    }
}

const token = process.env.GHL_API_KEY || process.env.GHL_TOKEN;
if (!token) {
    console.error('Error: GHL_API_KEY or GHL_TOKEN not set in environment or .env.local');
    process.exit(1);
}

const calendarId = process.env.GHL_CALENDAR_ID || 'sBGopjvf9OdyrfgWqOJx';
const baseUrl = 'https://services.leadconnectorhq.com/calendars';

const fetchCalendar = async () => {
    const res = await fetch(`${baseUrl}/${calendarId}`, {
        headers: {
            'Authorization': `Bearer ${token}`,
            'Version': '2021-04-15',
            'Accept': 'application/json',
        },
    });
    if (!res.ok) {
        throw new Error(`Failed to fetch calendar: ${res.status} ${res.statusText}`);
    }
    const data = await res.json();
    return data.calendar;
};

const updateCalendar = async (currentCalendar) => {
    const payload = {
        ...currentCalendar,
        name: 'Tax Strategy Call (30 min)',
        description: 'Tax Strategy Call (30 min)',
        slotDuration: 30,
        slotDurationUnit: 'mins',
        slotInterval: 30,
        slotIntervalUnit: 'mins',
        allowBookingFor: 3,
        allowBookingForUnit: 'months',
    };
    delete payload.id;
    delete payload.locationId;
    delete payload.formSubmitRedirectUrl;

    const res = await fetch(`${baseUrl}/${calendarId}`, {
        method: 'PUT',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Version': '2021-04-15',
            'Content-Type': 'application/json',
            'Accept': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Failed to update calendar: ${res.status} ${res.statusText} - ${errText}`);
    }
    const data = await res.json();
    return data.calendar;
};

const main = async () => {
    const isApply = process.argv.includes('--apply');
    console.log(`Checking GoHighLevel calendar ${calendarId}...`);
    const calendar = await fetchCalendar();
    console.log('Current Settings:', {
        id: calendar.id,
        name: calendar.name,
        slotDuration: `${calendar.slotDuration} ${calendar.slotDurationUnit}`,
        slotInterval: `${calendar.slotInterval} ${calendar.slotIntervalUnit}`,
        allowBookingFor: `${calendar.allowBookingFor} ${calendar.allowBookingForUnit}`,
    });

    if (isApply) {
        console.log('Applying update to 30 minutes...');
        const updated = await updateCalendar(calendar);
        console.log('Updated Settings:', {
            id: updated.id,
            name: updated.name,
            slotDuration: `${updated.slotDuration} ${updated.slotDurationUnit}`,
            slotInterval: `${updated.slotInterval} ${updated.slotIntervalUnit}`,
            allowBookingFor: `${updated.allowBookingFor} ${updated.allowBookingForUnit}`,
        });
        console.log('GoHighLevel calendar updated successfully.');
    } else {
        console.log('Run with --apply to apply changes if needed.');
    }
};

main().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
