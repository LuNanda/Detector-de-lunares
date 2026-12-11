(function () {
    "use strict";

    const MAX_ORIGINAL_MB = 8;
    const MAX_SIDE = 1024;
    const JPEG_QUALITY = 0.85;

    const imageInput = document.getElementById("imageInput");
    const filePicker = document.getElementById("filePicker");
    const analyzeBtn = document.getElementById("analyzeBtn");
    const loadingEl = document.getElementById("loading");
    const errorBox = document.getElementById("errorBox");
    const fileNameEl = document.getElementById("fileName");

    const statusBox = document.getElementById("statusBox");
    const statusTitle = document.getElementById("statusTitle");
    const statusText = document.getElementById("statusText");
    const confidenceText = document.getElementById("confidenceText");
    const secondPredText = document.getElementById("secondPredText");

    const extraSection = document.getElementById("extraSection");
    const extraInfo = document.getElementById("extraInfo");
    const toggleTipsBtn = document.getElementById("toggleTipsBtn");
    const tipsBox = document.getElementById("tipsBox");
    const resetBtn = document.getElementById("resetBtn");

    const previewImage = document.getElementById("previewImage");

    let imageBase64Raw = null;

    function showError(msg) {
        errorBox.textContent = msg;
        errorBox.style.display = "block";
    }

    function clearError() {
        errorBox.style.display = "none";
        errorBox.textContent = "";
    }

    function resetAll() {
        imageInput.value = "";
        analyzeBtn.disabled = true;
        imageBase64Raw = null;

        if (previewImage) {
            previewImage.removeAttribute("src");
            previewImage.style.display = "none";
        }

        if (fileNameEl) fileNameEl.textContent = "Ningún archivo seleccionado";

        statusBox.style.display = "none";
        statusBox.className = "status neutral";
        statusTitle.textContent = "Resultado";
        statusText.textContent = "";
        confidenceText.textContent = "";
        if (secondPredText) {
            secondPredText.style.display = "none";
            secondPredText.textContent = "";
        }

        extraSection.style.display = "none";
        extraInfo.innerHTML = "";
        tipsBox.style.display = "none";
        tipsBox.textContent = "";
        toggleTipsBtn.textContent = "Ver recomendaciones";

        clearError();
    }

    function normalizePredictions(data) {
        if (!data || typeof data !== "object") return [];

        if (Array.isArray(data.predictions)) {
            return data.predictions
                .map(function (p) {
                    return {
                        class: p.class || p.class_name || p.label || p.name || "",
                        class_id: typeof p.class_id !== "undefined" ? p.class_id : undefined,
                        confidence: typeof p.confidence === "number" ? p.confidence : Number(p.confidence)
                    };
                })
                .filter(function (p) {
                    return p.class && !Number.isNaN(p.confidence);
                });
        }

        if (data.predictions && typeof data.predictions === "object" && !Array.isArray(data.predictions)) {
            const obj = data.predictions;
            return Object.keys(obj)
                .map(function (k) {
                    const v = obj[k];
                    if (typeof v === "number") {
                        return { class: k, confidence: v };
                    }
                    if (v && typeof v === "object") {
                        const c = typeof v.confidence === "number" ? v.confidence : Number(v.confidence);
                        return { class: v.class || v.class_name || k, confidence: c };
                    }
                    return null;
                })
                .filter(function (p) {
                    return p && p.class && !Number.isNaN(p.confidence);
                });
        }

        if (Array.isArray(data)) {
            return data
                .map(function (p) {
                    return {
                        class: p.class || p.class_name || p.label || "",
                        confidence: typeof p.confidence === "number" ? p.confidence : Number(p.confidence)
                    };
                })
                .filter(function (p) {
                    return p.class && !Number.isNaN(p.confidence);
                });
        }

        return [];
    }

    function pickTopPredictions(preds) {
        if (!preds || preds.length === 0) return { top: null, second: null };
        const sorted = preds.slice().sort(function (a, b) {
            return (b.confidence || 0) - (a.confidence || 0);
        });
        return {
            top: sorted[0] || null,
            second: sorted[1] || null
        };
    }

    function getClassInfo(classKey) {
        if (!classKey) return null;
        const key = String(classKey).toLowerCase().trim();
        return typeof CLASS_MAP !== "undefined" ? CLASS_MAP[key] || null : null;
    }

    function toneToStatusClass(tone) {
        if (tone === "success") return "success";
        if (tone === "warning") return "warning";
        if (tone === "danger") return "danger";
        return "neutral";
    }

    function escapeHtml(str) {
        const div = document.createElement("div");
        div.textContent = str;
        return div.innerHTML;
    }

    function renderResult(topPred, secondPred) {
        statusBox.style.display = "block";
        extraSection.style.display = "block";

        if (!topPred || !topPred.class) {
            statusBox.className = "status neutral";
            statusTitle.textContent = "Resultado no disponible";
            statusText.textContent =
                "No se pudo interpretar la respuesta del modelo. Intente con otra imagen clara, bien iluminada y enfocada en la lesión.";
            confidenceText.textContent = "";
            if (secondPredText) {
                secondPredText.style.display = "none";
                secondPredText.textContent = "";
            }
            extraInfo.innerHTML =
                "<strong>Recomendaciones generales:</strong><ul style='margin:8px 0 0 18px; padding:0;'>" +
                "<li>Use buena iluminación natural y enfoque nítido.</li>" +
                "<li>Evite reflejos intensos y fotografías borrosas.</li>" +
                "<li>Si tiene dudas sobre un lunar o lesión, consulte a un dermatólogo.</li>" +
                "</ul>";
            toggleTipsBtn.style.display = "none";
            tipsBox.style.display = "none";
            return;
        }

        const conf = topPred.confidence;
        const confPct = (conf * 100).toFixed(1);
        const threshold = typeof CONFIDENCE_THRESHOLD !== "undefined" ? CONFIDENCE_THRESHOLD : 0.6;

        if (typeof conf === "number" && conf < threshold) {
            statusBox.className = "status neutral";
            statusTitle.textContent = "Resultado no concluyente";
            statusText.textContent =
                typeof GROUP_MESSAGES !== "undefined" && GROUP_MESSAGES["No concluyente"]
                    ? GROUP_MESSAGES["No concluyente"]
                    : "La confianza del modelo es baja. Se recomienda repetir la toma y consultar a un dermatólogo.";
            confidenceText.textContent = `Confianza: ${confPct}% (por debajo del umbral recomendado del ${(threshold * 100).toFixed(0)}%).`;

            if (secondPred && secondPred.class) {
                const info2 = getClassInfo(secondPred.class);
                const name2 = info2 ? info2.label : secondPred.class;
                if (secondPredText) {
                    secondPredText.style.display = "block";
                    secondPredText.textContent = `Otra posibilidad: ${name2} (${(secondPred.confidence * 100).toFixed(1)}%).`;
                }
            } else if (secondPredText) {
                secondPredText.style.display = "none";
                secondPredText.textContent = "";
            }

            const tips = [
                "Repita la fotografía con mejor luz, enfoque y sin desenfoque.",
                "Evite filtros, flash directo que genere reflejos y sombras fuertes.",
                "Si la lesión cambia o le genera preocupación, consulte a un dermatólogo."
            ];
            extraInfo.innerHTML =
                "<strong>Qué hacer ahora:</strong><ul style='margin:8px 0 0 18px; padding:0;'>" +
                tips.map(function (t) { return "<li>" + escapeHtml(t) + "</li>"; }).join("") +
                "</ul>";
            tipsBox.textContent = "Recomendaciones\n• " + tips.join("\n• ");
            toggleTipsBtn.style.display = "inline-block";
            return;
        }

        const info = getClassInfo(topPred.class);
        const group = info ? info.group : "No concluyente";
        const tone = info ? info.tone : "neutral";
        const fullName = info ? info.label : topPred.class;
        const groupMsg =
            typeof GROUP_MESSAGES !== "undefined" && GROUP_MESSAGES[group]
                ? GROUP_MESSAGES[group]
                : "Resultado orientativo. Consulte a un profesional de la salud si tiene dudas.";

        statusBox.className = "status " + toneToStatusClass(tone);
        statusTitle.textContent = `${group}: ${fullName}`;
        statusText.textContent = groupMsg;
        confidenceText.textContent = `Confianza: ${confPct}%.`;

        if (secondPred && secondPred.class) {
            const info2 = getClassInfo(secondPred.class);
            const name2 = info2 ? info2.label : secondPred.class;
            if (secondPredText) {
                secondPredText.style.display = "block";
                secondPredText.textContent = `Otra posibilidad: ${name2} (${(secondPred.confidence * 100).toFixed(1)}%).`;
            }
        } else if (secondPredText) {
            secondPredText.style.display = "none";
            secondPredText.textContent = "";
        }

        let extraHtml = "";
        if (group === "Benigna") {
            extraHtml =
                "<strong>Importante (no es un diagnóstico):</strong> " +
                "incluso si el patrón se asocia con un grupo benigno, no significa que esté sano ni que no tenga cáncer. " +
                "La única forma de confirmarlo es con evaluación médica. Observe cualquier cambio en el lunar o lesión (asimetría, bordes, color, diámetro, evolución) y acuda a un dermatólogo si cambia o le preocupa.";
        } else if (group === "Precáncer") {
            extraHtml =
                "<strong>Recomendación:</strong> se sugiere una consulta con un dermatólogo lo antes posible para valoración profesional. " +
                "Este resultado es orientativo y no sustituye una evaluación clínica.";
        } else if (group === "Alto riesgo") {
            extraHtml =
                "<strong>Recomendación:</strong> se recomienda una consulta con un dermatólogo lo antes posible para evaluación oportuna. " +
                "Este resultado es orientativo y no sustituye una evaluación clínica.";
        } else {
            extraHtml =
                "<strong>Recomendación:</strong> consulte a un dermatólogo si la lesión le preocupa o cambia. Este resultado es orientativo.";
        }
        extraInfo.innerHTML = extraHtml;

        const recs =
            info && Array.isArray(info.recommendations)
                ? info.recommendations
                : ["Consulte a un dermatólogo si tiene dudas o si la lesión cambia."];
        tipsBox.textContent = "Recomendaciones\n• " + recs.join("\n• ");
        toggleTipsBtn.style.display = "inline-block";
    }

    function resizeImageToBase64(file) {
        return new Promise(function (resolve, reject) {
            const objectUrl = URL.createObjectURL(file);
            const img = new Image();
            img.onload = function () {
                try {
                    let w = img.naturalWidth || img.width;
                    let h = img.naturalHeight || img.height;
                    const maxDim = Math.max(w, h);
                    if (maxDim > MAX_SIDE) {
                        const scale = MAX_SIDE / maxDim;
                        w = Math.round(w * scale);
                        h = Math.round(h * scale);
                    }
                    const canvas = document.createElement("canvas");
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext("2d");
                    ctx.drawImage(img, 0, 0, w, h);
                    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
                    const parts = dataUrl.split(",");
                    const base64 = parts.length > 1 ? parts[1] : parts[0];
                    URL.revokeObjectURL(objectUrl);
                    resolve(base64);
                } catch (e) {
                    URL.revokeObjectURL(objectUrl);
                    reject(e);
                }
            };
            img.onerror = function () {
                URL.revokeObjectURL(objectUrl);
                reject(new Error("No se pudo cargar la imagen para procesarla."));
            };
            img.src = objectUrl;
        });
    }

    function validateAndLoadFile(file) {
        clearError();
        statusBox.style.display = "none";
        extraSection.style.display = "none";
        if (secondPredText) {
            secondPredText.style.display = "none";
            secondPredText.textContent = "";
        }
        tipsBox.style.display = "none";
        toggleTipsBtn.textContent = "Ver recomendaciones";

        if (!file) {
            if (fileNameEl) fileNameEl.textContent = "Ningún archivo seleccionado";
            analyzeBtn.disabled = true;
            return;
        }

        if (!file.type || file.type.indexOf("image/") !== 0) {
            showError("El archivo seleccionado no es una imagen. Elija un archivo de tipo imagen (JPG, PNG, etc.).");
            imageInput.value = "";
            analyzeBtn.disabled = true;
            if (fileNameEl) fileNameEl.textContent = "Ningún archivo seleccionado";
            return;
        }

        const sizeMB = file.size / (1024 * 1024);
        if (sizeMB > MAX_ORIGINAL_MB) {
            showError(
                `La imagen pesa ${sizeMB.toFixed(2)} MB. Máximo permitido: ${MAX_ORIGINAL_MB} MB (se reducirá antes de enviar).`
            );
            imageInput.value = "";
            analyzeBtn.disabled = true;
            if (fileNameEl) fileNameEl.textContent = "Ningún archivo seleccionado";
            return;
        }

        if (fileNameEl) fileNameEl.textContent = file.name;

        const reader = new FileReader();
        reader.onload = function () {
            const dataUrl = reader.result;
            if (previewImage) {
                previewImage.src = dataUrl;
                previewImage.style.display = "block";
            }
        };
        reader.readAsDataURL(file);

        resizeImageToBase64(file)
            .then(function (b64) {
                imageBase64Raw = b64;
                analyzeBtn.disabled = false;
            })
            .catch(function () {
                showError("No se pudo procesar la imagen. Intente con otro archivo.");
                analyzeBtn.disabled = true;
                imageBase64Raw = null;
            });
    }

    imageInput.addEventListener("change", function () {
        const file = imageInput.files && imageInput.files[0] ? imageInput.files[0] : null;
        validateAndLoadFile(file);
    });

    if (filePicker) {
        ["dragenter", "dragover"].forEach(function (evt) {
            filePicker.addEventListener(evt, function (e) {
                e.preventDefault();
                e.stopPropagation();
                filePicker.classList.add("dragover");
            });
        });
        ["dragleave", "drop"].forEach(function (evt) {
            filePicker.addEventListener(evt, function (e) {
                e.preventDefault();
                e.stopPropagation();
                filePicker.classList.remove("dragover");
            });
        });
        filePicker.addEventListener("drop", function (e) {
            const dt = e.dataTransfer;
            if (!dt || !dt.files || dt.files.length === 0) return;
            validateAndLoadFile(dt.files[0]);
        });
    }

    analyzeBtn.addEventListener("click", async function () {
        if (!imageBase64Raw) return;

        clearError();
        loadingEl.style.display = "block";
        analyzeBtn.disabled = true;

        try {
            const response = await fetch("/.netlify/functions/analizar", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: imageBase64Raw
            });

            const text = await response.text().catch(function () {
                return "";
            });
            let data = null;
            if (text) {
                try {
                    data = JSON.parse(text);
                } catch (e) {
                    throw new Error("Respuesta no válida del servidor (HTTP " + response.status + ").");
                }
            }

            if (!response.ok) {
                const msg =
                    data && (data.error || data.message)
                        ? String(data.error || data.message)
                        : "Error del servidor (HTTP " + response.status + ").";
                throw new Error(msg);
            }

            console.log("Respuesta cruda de Roboflow (skin-cancer):", data);

            loadingEl.style.display = "none";

            const preds = normalizePredictions(data);
            console.log("Predicciones normalizadas:", preds);

            const top2 = pickTopPredictions(preds);
            renderResult(top2.top, top2.second);
        } catch (err) {
            loadingEl.style.display = "none";
            const msg = err && err.message ? err.message : String(err);
            showError("Error al consultar el modelo: " + msg);
        } finally {
            analyzeBtn.disabled = false;
        }
    });

    toggleTipsBtn.addEventListener("click", function () {
        const visible = tipsBox.style.display !== "none";
        tipsBox.style.display = visible ? "none" : "block";
        toggleTipsBtn.textContent = visible ? "Ver recomendaciones" : "Ocultar recomendaciones";
    });

    resetBtn.addEventListener("click", resetAll);

    resetAll();
})();
