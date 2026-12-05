export const maxDocumentSize = 5 * 1024 * 1024;
export const maxDocuments = 12;
export const documentCategories = {
    w2: 'W-2', '1099': '1099', 'prior-return': 'Prior tax return', supporting: 'Other supporting document',
} as const;
export const filingStatuses = [
    'Single', 'Married filing jointly', 'Married filing separately', 'Head of household',
    'Qualifying surviving spouse', 'Not sure',
] as const;
