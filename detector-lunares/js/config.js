// Configuración de clasificación de piel (sin credenciales en el navegador).
// La llamada a Roboflow se hace a través de la Netlify Function /.netlify/functions/analizar.

// Umbral: si la confianza de la predicción principal es menor a este valor, mostrar "Resultado no concluyente".
const CONFIDENCE_THRESHOLD = 0.60;

// Clases del modelo (Roboflow): mapeo a información para la UI.
const CLASS_MAP = {
    akiec: {
        key: "akiec",
        label: "Queratosis actínica / carcinoma intraepitelial",
        group: "Precáncer",
        tone: "warning",
        recommendations: [
            "Se sugiere una evaluación dermatológica prioritaria para confirmar el diagnóstico.",
            "Evite la automedicación y proteja la zona del sol (fotoprotección).",
            "Si nota cambios rápidos (sangrado, costras persistentes, crecimiento), acuda cuanto antes."
        ]
    },
    bcc: {
        key: "bcc",
        label: "Carcinoma basocelular",
        group: "Alto riesgo",
        tone: "danger",
        recommendations: [
            "Recomiende consulta con un dermatólogo lo antes posible para valoración clínica.",
            "No raspe ni intente tratar la lesión en casa.",
            "Acuda a atención si observa sangrado, ulceración o crecimiento reciente."
        ]
    },
    mel: {
        key: "mel",
        label: "Melanoma",
        group: "Alto riesgo",
        tone: "danger",
        recommendations: [
            "Se recomienda una consulta dermatológica lo antes posible para evaluación urgente.",
            "Evite exponer la lesión al sol sin protección y no la manipule.",
            "Si hay sangrado, dolor intenso o cambios rápidos, busque atención médica pronta."
        ]
    },
    nv: {
        key: "nv",
        label: "Nevus melanocítico (lunar común)",
        group: "Benigna",
        tone: "success",
        recommendations: [
            "Realice controles periódicos y observe la regla ABCDE (asimetría, bordes, color, diámetro, evolución).",
            "Consulte a un dermatólogo si el lunar cambia de tamaño, forma, color, pica, duele o sangra.",
            "Mantenga fotoprotección y evite la exposición solar excesiva."
        ]
    },
    bkl: {
        key: "bkl",
        label: "Lesión benigna tipo queratosis",
        group: "Benigna",
        tone: "success",
        recommendations: [
            "Puede tratarse de una lesión benigna; de todos modos, vigile cambios con el tiempo.",
            "Consulte a un dermatólogo si aparece crecimiento, sangrado, prurito persistente o duda diagnóstica.",
            "La fotoprotección ayuda a cuidar la piel a largo plazo."
        ]
    },
    df: {
        key: "df",
        label: "Dermatofibroma",
        group: "Benigna",
        tone: "success",
        recommendations: [
            "Generalmente benigna; observe si cambia de forma, tamaño o síntomas.",
            "Consulte a un dermatólogo si hay dolor, crecimiento rápido o incertidumbre sobre la lesión.",
            "No la manipule ni intente extraerla por cuenta propia."
        ]
    },
    vasc: {
        key: "vasc",
        label: "Lesión vascular",
        group: "Benigna",
        tone: "success",
        recommendations: [
            "Suele ser benigna, pero vigile sangrados o cambios repentinos.",
            "Consulte a un dermatólogo si aumenta de tamaño, duele o sangra con frecuencia.",
            "Evite traumatismos en la zona cuando sea posible."
        ]
    }
};

const GROUP_MESSAGES = {
    "Benigna": "Según el análisis automatizado, el patrón se asocia con un grupo frecuentemente benigno, pero esto no garantiza que sea inofensivo en su caso.",
    "Precáncer": "Según el análisis automatizado, el patrón se asocia con un grupo de precáncer que requiere valoración profesional.",
    "Alto riesgo": "Según el análisis automatizado, el patrón se asocia con un grupo de mayor riesgo que requiere atención dermatológica oportuna.",
    "No concluyente": "La confianza del modelo es baja para esta imagen. Se recomienda repetir la toma y consultar a un dermatólogo."
};
