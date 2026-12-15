"use client";

import { fetchPublicLead } from "@/lib/analytics/meta-public-lead";
import { useRef, useState } from "react";
import { useLocale } from "next-intl";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Mail, ArrowRight, ArrowLeft, Send, TrendingUp, Building, DollarSign, FileText, Calendar } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Alert, AlertDescription } from "@/components/ui/Alert";

interface Answer {
    questionId: number;
    answer: string | number;
    score: number;
}

const getQuestions = (es: boolean) => [
    {
        id: 1,
        question: es ? "¿Cuáles son los ingresos anuales de su negocio?" : "What's your annual business revenue?",
        options: [
            { label: es ? "Menos de $50,000" : "Under $50,000", value: "under50k", score: 1 },
            { label: "$50,000 - $150,000", value: "50k-150k", score: 2 },
            { label: "$150,000 - $500,000", value: "150k-500k", score: 3 },
            { label: "$500,000 - $1M", value: "500k-1m", score: 4 },
            { label: es ? "Más de $1 millón" : "Over $1M", value: "over1m", score: 5 },
        ],
        icon: DollarSign,
    },
    {
        id: 2,
        question: es ? "¿Qué estructura tiene su negocio?" : "What type of business structure do you have?",
        options: [
            { label: es ? "Empresa individual" : "Sole Proprietorship", value: "sole-prop", score: 1 },
            { label: es ? "LLC de un solo miembro" : "LLC (Single Member)", value: "single-llc", score: 2 },
            { label: es ? "LLC de varios miembros" : "LLC (Multi-Member)", value: "multi-llc", score: 3 },
            { label: "S-Corp", value: "scorp", score: 4 },
            { label: "C-Corp", value: "ccorp", score: 5 },
        ],
        icon: Building,
    },
    {
        id: 3,
        question: es ? "¿Tiene un plan fiscal por escrito para este año?" : "Do you have a written tax plan for the year?",
        options: [
            { label: es ? "No, solo declaro cuando vence el plazo" : "No, I file when due", value: "no", score: 1 },
            { label: es ? "Pienso en los impuestos de vez en cuando" : "I think about taxes occasionally", value: "sometimes", score: 2 },
            { label: es ? "Sí, lo reviso cada trimestre" : "Yes, I review quarterly", value: "quarterly", score: 4 },
            { label: es ? "Sí, planifico mis impuestos con anticipación" : "Yes, I have a proactive tax strategy", value: "proactive", score: 5 },
        ],
        icon: FileText,
    },
    {
        id: 4,
        question: es ? "¿Con qué frecuencia revisa los gastos del negocio?" : "How often do you review your business expenses?",
        options: [
            { label: es ? "Nunca" : "Never", value: "never", score: 1 },
            { label: es ? "Solo al preparar la declaración" : "At tax time only", value: "tax-time", score: 2 },
            { label: es ? "Cada trimestre" : "Quarterly", value: "quarterly", score: 4 },
            { label: es ? "Cada mes" : "Monthly", value: "monthly", score: 5 },
        ],
        icon: Calendar,
    },
    {
        id: 5,
        question: es ? "¿Aprovecha todas las deducciones de su negocio?" : "Are you currently maximizing business deductions?",
        options: [
            { label: es ? "No sé qué puedo deducir" : "I don't know what I can deduct", value: "no", score: 1 },
            { label: es ? "Aplico las deducciones habituales" : "I take the standard deductions", value: "standard", score: 2 },
            { label: es ? "Registro la mayoría de los gastos" : "I track most expenses", value: "most", score: 4 },
            { label: es ? "Sí, aprovecho todas las deducciones permitidas" : "Yes, I capture every legitimate deduction", value: "all", score: 5 },
        ],
        icon: TrendingUp,
    },
];

export function TaxHealthScore() {
    const locale = useLocale();
    const es = locale === "es";
    const questions = getQuestions(es);
    const submissionId = useRef(crypto.randomUUID());
    const inFlight = useRef(false);
    const [currentQuestion, setCurrentQuestion] = useState(0);
    const [answers, setAnswers] = useState<Answer[]>([]);
    const [email, setEmail] = useState("");
    const [name, setName] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isComplete, setIsComplete] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [showResults, setShowResults] = useState(false);

    const totalScore = answers.reduce((sum, a) => sum + a.score, 0);
    const maxScore = questions.reduce((sum, q) => sum + Math.max(...q.options.map(o => o.score)), 0);
    const percentage = Math.round((totalScore / maxScore) * 100);

    const handleAnswer = (option: { label: string; value: string; score: number }) => {
        const newAnswers = [...answers];
        newAnswers[currentQuestion] = {
            questionId: questions[currentQuestion].id,
            answer: option.value,
            score: option.score,
        };
        setAnswers(newAnswers);
    };

    const handleNext = () => {
        if (currentQuestion < questions.length - 1) {
            setCurrentQuestion(currentQuestion + 1);
        }
    };

    const handlePrev = () => {
        if (currentQuestion > 0) {
            setCurrentQuestion(currentQuestion - 1);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (inFlight.current) return;
        inFlight.current = true;
        setIsSubmitting(true);
        setSubmitError(null);

        const firstName = name.trim().split(" ")[0] || "";
        const lastName = name.trim().split(" ").slice(1).join(" ") || "";

        try {
            const response = await fetchPublicLead("/api/survey", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    firstName,
                    lastName,
                    email,
                    phone: "",
                    answers,
                    score: percentage,
                    lead_magnet_type: "PROACTIVE_CFO_ASSESSMENT",
                    locale,
                    source_page: window.location.pathname,
                    submission_id: submissionId.current,
                }),
            });

            const result = await response.json();
            if (!response.ok || result.success !== true) throw new Error("Survey delivery failed");
            setIsComplete(true);
        } catch {
            setSubmitError(es ? "No pudimos enviar sus respuestas. Se conservan aquí. Vuelva a intentarlo." : "We couldn't send your answers. They are still here; please try again.");
        } finally {
            inFlight.current = false;
            setIsSubmitting(false);
        }
    };

    const getScoreLabel = () => {
        if (percentage >= 80) return { label: es ? "Excelente" : "Excellent", color: "text-green-600", bg: "bg-green-100" };
        if (percentage >= 60) return { label: es ? "Bien" : "Good", color: "text-blue-600", bg: "bg-blue-100" };
        if (percentage >= 40) return { label: es ? "Necesita mejorar" : "Needs Work", color: "text-amber-600", bg: "bg-amber-100" };
        return { label: es ? "Situación crítica" : "Critical", color: "text-red-600", bg: "bg-red-100" };
    };

    const scoreLabel = getScoreLabel();
    const currentQ = questions[currentQuestion];
    const CurrentIcon = currentQ.icon;

    if (isComplete) {
        return (
            <section className="w-full bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto rounded-3xl">
                <div className="text-center">
                    <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
                        <Check className="w-10 h-10 text-green-600" />
                    </div>
                    <h2 className="text-3xl font-black text-brand-900 mb-2">{es ? "¡Evaluación completada!" : "Assessment Complete!"}</h2>
                    <p className="text-slate-600 mb-8">{es ? "Recibimos sus respuestas. No se ha confirmado el envío del correo." : "Your answers were received. Email delivery has not been confirmed."}</p>

                    <div className="bg-white rounded-2xl p-8 border border-slate-200 max-w-md mx-auto mb-8">
                        <div className={`text-5xl font-black ${scoreLabel.color} mb-2`}>{percentage}%</div>
                        <div className={`inline-block px-4 py-1 rounded-full ${scoreLabel.bg} ${scoreLabel.color} font-bold`}>
                            {scoreLabel.label}
                        </div>
                        <p className="text-slate-500 mt-4">
                            {es ? `Su puntuación se basa en ${answers.length} respuestas.` : `Your tax health score is based on ${answers.length} responses.`}
                        </p>
                    </div>

                    <Button asChild unstyled><Link href={es ? "/es/contact" : "/contact"} className="inline-flex items-center gap-2 px-8 py-4 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl transition-all">
                        {es ? "Comentar mis resultados" : "Discuss Your Results"} <ArrowRight className="w-5 h-5" />
                    </Link></Button>
                </div>
            </section>
        );
    }

    return (
        <section className="w-full bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto rounded-3xl">
            {/* Progress */}
            <div className="mb-8">
                <div className="flex justify-between text-sm font-medium text-slate-500 mb-2">
                    <span>{es ? "Pregunta" : "Question"} {currentQuestion + 1} {es ? "de" : "of"} {questions.length}</span>
                    <span>{Math.round(((currentQuestion) / questions.length) * 100)}% {es ? "completado" : "complete"}</span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <motion.div 
                        className="h-full bg-brand-600"
                        initial={{ width: 0 }}
                        animate={{ width: `${((currentQuestion + 1) / questions.length) * 100}%` }}
                    />
                </div>
            </div>

            <AnimatePresence mode="wait">
                <motion.div
                    key={currentQuestion}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="bg-white rounded-3xl p-4 sm:p-8 border border-slate-200 shadow-xl"
                >
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 rounded-xl bg-brand-100 flex items-center justify-center">
                            <CurrentIcon className="w-6 h-6 text-brand-600" />
                        </div>
                        <span className="text-slate-600 font-medium">{es ? "Pregunta" : "Question"} {currentQuestion + 1}</span>
                    </div>

                    <h2 className="text-2xl font-bold text-brand-900 mb-8">{currentQ.question}</h2>

                    <div className="space-y-3 mb-8">
                        {currentQ.options.map((option, i) => (
                            <Button unstyled type="submit"
                                key={i}
                                aria-pressed={answers[currentQuestion]?.answer === option.value}
                                onClick={() => handleAnswer(option)}
                                className={`w-full p-4 rounded-xl border-2 text-left font-medium transition-all ${
                                    answers[currentQuestion]?.answer === option.value
                                        ? "border-brand-600 bg-brand-50 text-brand-900"
                                        : "border-slate-200 hover:border-slate-300 text-slate-700"
                                }`}
                            >
                                {option.label}
                            </Button>
                        ))}
                    </div>

                    <div className="flex flex-wrap gap-3 justify-between">
                        <Button unstyled type="submit"
                            onClick={handlePrev}
                            disabled={currentQuestion === 0}
                            className="flex items-center gap-2 px-6 py-3 text-slate-500 font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:text-slate-700"
                        >
                            <ArrowLeft className="w-4 h-4" /> {es ? "Anterior" : "Previous"}
                        </Button>

                        {currentQuestion === questions.length - 1 ? (
                            <Button unstyled type="submit"
                                onClick={() => setShowResults(true)}
                                disabled={answers.length !== questions.length}
                                className="flex items-center gap-2 px-8 py-3 bg-gold-500 hover:bg-gold-600 text-brand-900 font-bold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {es ? "Continuar" : "See Results"} <Send className="w-4 h-4" />
                            </Button>
                        ) : (
                            <Button unstyled type="submit"
                                onClick={handleNext}
                                disabled={!answers[currentQuestion]}
                                className="flex items-center gap-2 px-8 py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {es ? "Siguiente" : "Next"} <ArrowRight className="w-4 h-4" />
                            </Button>
                        )}
                    </div>
                </motion.div>
            </AnimatePresence>

            {/* Email Capture Modal */}
            <AnimatePresence>
                {showResults && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
                    >
                        <motion.div
                            initial={{ scale: 0.9 }}
                            animate={{ scale: 1 }}
                            className="bg-white rounded-3xl max-h-full overflow-y-auto p-5 sm:p-8 max-w-md w-full"
                        >
                            <h3 className="text-2xl font-bold text-brand-900 mb-2">{es ? "Obtener resultados" : "Get Your Results"}</h3>
                            <p className="text-slate-600 mb-6">{es ? "Ingrese su nombre y correo para solicitar su informe fiscal." : "Enter your email to request your detailed tax health report."}</p>

                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label htmlFor="cfo-name" className="block text-sm font-semibold text-slate-700 mb-2">{es ? "Nombre" : "First Name"}</label>
                                    <Input unstyled id="cfo-name"
                                        type="text"
                                        required
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 outline-none"
                                        placeholder="John"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="cfo-email" className="block text-sm font-semibold text-slate-700 mb-2">{es ? "Correo de la empresa" : "Business Email"}</label>
                                    <Input unstyled id="cfo-email"
                                        type="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 outline-none"
                                        placeholder="john@business.com"
                                    />
                                </div>
                                {submitError && <Alert variant="destructive"><AlertDescription>{submitError}</AlertDescription></Alert>}
                                <Button unstyled
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="w-full py-4 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {isSubmitting ? (es ? "Enviando…" : "Sending...") : <>{submitError ? (es ? "Volver a intentar" : "Retry Request") : (es ? "Ver resultados" : "View Results")} <Mail className="w-4 h-4" /></>}
                                </Button>
                            </form>
                            <Button unstyled type="submit"
                                onClick={() => setShowResults(false)}
                                className="w-full mt-4 text-slate-500 font-medium hover:text-slate-700"
                            >
                                {es ? "Ahora no" : "Skip for now"}
                            </Button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </section>
    );
}
