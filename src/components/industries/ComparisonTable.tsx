import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";

export function ComparisonTable({ locale, rows }: {
    locale: string;
    rows: [topic: string, record: string, review: string][];
}) {
    const es = locale === "es";
    const labels = es ? ["Tema", "Qué preparar", "Qué revisamos"] : ["Topic", "What to bring", "What we review"];
    return (
        <section className="mx-auto max-w-5xl px-5 py-12 sm:px-8 lg:py-20">
            <h2 id="consultation-prep" className="mb-6 font-heading text-3xl font-bold leading-tight text-brand-950 sm:text-5xl">
                {es ? "Cómo preparar su consulta" : "Preparing for your consultation"}
            </h2>
            <p className="mb-6 text-slate-700">
                {es ? "Tenga estos datos a mano. No envíe documentos fiscales por el formulario público."
                    : "Have these details handy. Keep tax documents out of the public inquiry form."}
            </p>
            <Table aria-labelledby="consultation-prep" className="min-w-[32rem] table-fixed"
                containerProps={{ tabIndex: 0, role: "region", "aria-labelledby": "consultation-prep", className: "rounded-xl border border-slate-200" }}>
                <TableHeader>
                    <TableRow className="bg-brand-950">
                        {labels.map(label => <TableHead key={label} scope="col" className="p-4 font-bold text-white">{label}</TableHead>)}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rows.map(([topic, record, review]) => (
                        <TableRow key={topic}>
                            <TableHead scope="row" className="whitespace-normal p-4 font-bold text-brand-950">{topic}</TableHead>
                            <TableCell className="whitespace-normal p-4 text-slate-700">{record}</TableCell>
                            <TableCell className="whitespace-normal bg-gold-50 p-4 text-brand-950">{review}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </section>
    );
}
