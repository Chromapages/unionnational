// Display translations only. Keep the original scoring inputs and CRM values.
const labels: Record<string, string> = {
    "Under $100K": "Menos de $100,000",
    "No, we don&apos;t track job-by-job": "No, no llevamos un registro por obra",
    "Partially / Inconsistent": "En parte, sin regularidad",
    "Yes, fully automated": "Sí, de forma automática",
    "Never / We just check bank balance": "Nunca, solo consultamos el saldo bancario",
    "Monthly / Quarterly": "Cada mes o trimestre",
    "Weekly / Real-time": "Cada semana o en tiempo real",
    "Guesswork / Based on intuition": "Nos guiamos por la intuición",
    "Mostly accurate, but we miss things": "Suelen ser precisos, pero se nos escapan detalles",
    "Highly accurate / Data-driven": "Muy precisos, basados en datos",
    "Never / Only at tax time": "Solo al declarar impuestos o nunca",
    "Annually / Semi-annually": "Cada año o semestre",
    "Monthly / Proactive": "Cada mes, con anticipación",
    "High Risk": "Riesgo alto",
    "Profit Leaks Present": "Posibles pérdidas de margen",
    "Strong Foundation": "Base sólida",
    "General contractor": "Contratista general",
    "HVAC": "Climatización (HVAC)",
    "Roofing": "Techos",
    "Plumbing": "Plomería",
    "Electrical": "Electricidad",
    "Concrete": "Concreto",
    "Landscaping": "Jardinería",
    "Remodeling": "Remodelación",
    "Other": "Otro",
    "Job Costing": "Costos por obra",
    "Cash Flow": "Flujo de caja",
    "Estimating": "Presupuestos",
    "Margin Fade": "Reducción del margen",
    "Change Orders": "Órdenes de cambio",
    "Subcontractor Control": "Control de subcontratistas",
    "Scaling Chaos": "Crecimiento desorganizado",
    "Weekly Reviews": "Revisiones semanales",
    "Systems & Documentation": "Sistemas y documentación",
    "Yes": "Sí",
    "Usually": "Casi siempre",
    "Sometimes": "A veces",
    "Somewhat": "En parte",
    "Using old data": "Uso datos anteriores",
    "Starting": "Estoy empezando",
    "High Intent": "Alta afinidad con el programa",
    "Good Fit": "Buena afinidad con el programa",
    "Nurture": "Aspectos por desarrollar",
    "Low Fit": "Afinidad limitada con el programa",
    "Cash Flow Forecasting": "Proyección del flujo de caja",
    "Estimating Accuracy": "Precisión del presupuesto",
    "Change Order Control": "Control de cambios",
    "Cash Flow Pressure": "Problemas de liquidez",
    "Revenue Band": "Ingresos anuales",
    "Cash Flow Visibility": "Control del flujo de caja",
    "Financial Reviews": "Revisión financiera",
    "Secure Results": "Sus resultados",
    "Your Business": "Su empresa",
    "Your Financial Health": "Salud financiera",
    "Your Info + Results": "Datos y resultados"
};

export function constructionLabel(locale: string, value: string) {
    if (locale === "es" && Object.hasOwn(labels, value)) return labels[value];
    return value.replace("&apos;", "'");
}

export function constructionError(locale: string, message: string) {
    if (locale !== "es") return message;
    if (message.startsWith("Too many attempts")) return "Espere un minuto antes de volver a intentarlo.";
    if (message.startsWith("Please review")) return "Revise sus respuestas y vuelva a intentarlo.";
    return "No se pudo enviar la evaluación. Sus respuestas siguen aquí. Vuelva a intentarlo.";
}
