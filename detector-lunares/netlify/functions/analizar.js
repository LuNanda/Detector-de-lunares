/**
 * Netlify Function: proxy a Roboflow para el modelo de clasificación de piel.
 * Solo acepta POST. Lee la clave desde ROBOFLOW_API_KEY (no se expone al cliente).
 */
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Método no permitido. Use POST." })
    };
  }

  const apiKey = process.env.ROBOFLOW_API_KEY;
  if (!apiKey || typeof apiKey !== "string" || apiKey.trim().length === 0) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Falta configurar ROBOFLOW_API_KEY" })
    };
  }

  let rawBody = "";
  if (event.isBase64Encoded && event.body) {
    rawBody = Buffer.from(event.body, "base64").toString("utf8");
  } else {
    rawBody = event.body || "";
  }

  const imageBase64 = typeof rawBody === "string" ? rawBody.trim() : "";
  if (!imageBase64) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "El cuerpo de la petición está vacío. Envíe la imagen en Base64." })
    };
  }

  // Límite de tamaño razonable (Base64 puede ser grande). Aprox. ~6 MB decodificados como límite alto.
  // Contamos caracteres: Base64 crece ~33%; 8_000_000 chars son ~6 MB binarios aprox. Ajuste conservador.
  const MAX_BASE64_CHARS = 10_000_000;
  if (imageBase64.length > MAX_BASE64_CHARS) {
    return {
      statusCode: 413,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "La imagen enviada es demasiado grande. Redúzcala e intente nuevamente." })
    };
  }

  const MODEL_URL =
    "https://serverless.roboflow.com/skin-cancer-detection-wfldq-80chw/5";

  try {
    const rfResponse = await fetch(MODEL_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: imageBase64
    });

    const text = await rfResponse.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch (parseErr) {
      return {
        statusCode: 502,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Respuesta inválida del servicio de análisis." })
      };
    }

    if (!rfResponse.ok) {
      return {
        statusCode: rfResponse.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error:
            data && (data.error || data.message)
              ? String(data.error || data.message).slice(0, 300)
              : "Error del servicio de análisis."
        })
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "No se pudo conectar con el servicio de análisis." })
    };
  }
};
