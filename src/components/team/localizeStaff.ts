const spanishRoles = new Map([
  ["Customer Service", "Atención al cliente"],
  ["Client Relations", "Relaciones con clientes"],
  ["Senior Bookkeeper", "Especialista sénior en contabilidad"],
  ["Payroll & Bookkeeping", "Nómina y contabilidad"],
  ["Client Relations Director & Paralegal", "Directora de relaciones con clientes y asistente legal"],
  ["Senior Tax Accountant", "Contadora fiscal sénior"],
  ["Director of Restaurant Operations", "Director de operaciones de restaurantes"],
  ["Sales and Marketing Manager", "Gerente de ventas y marketing"],
]);

export function localizeStaff<T extends { role: string; credentials?: string }>(members: T[], locale: string): T[] {
  return members.map(person => {
    const es = locale === "es";
    const role = es ? spanishRoles.get(person.role) ?? person.role : person.role;
    if (person.role === "Client Relations Director & Paralegal" && person.credentials === "Paralegal, Notary Public") {
      return { ...person, role, credentials: es ? "Notaria pública" : "Notary Public" };
    }
    return { ...person, role };
  });
}