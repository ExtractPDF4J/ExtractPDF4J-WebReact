// Keep the deadline active until the JSON body has been fully consumed.
export async function extractionJSON(url, options, controller, timeoutMs = 190000) {
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (response.status === 429) {
      throw new Error("Service busy — another document is being processed. Please retry shortly.");
    }
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error("The extraction service returned an unexpected response. Please retry.");
    }
    const data = await response.json();
    return { response, data };
  } finally {
    clearTimeout(timeout);
  }
}
