import { http } from "./http";

function toMessage(data, status) {
  if (data && typeof data === "object") {
    if (typeof data.error === "string" && data.error.trim()) return data.error;
    if (typeof data.message === "string" && data.message.trim()) return data.message;
  }
  return `Request failed (${status})`;
}

async function ok(responsePromise) {
  const res = await responsePromise;
  if (res.status >= 400) throw new Error(toMessage(res.data, res.status));
  return res.data;
}

export async function getSystemStatus() {
  return ok(http.get("/system-status"));
}

export async function getAlerts() {
  return ok(http.get("/api/alerts"));
}

export async function deleteAlert(alertId) {
  if (!alertId) throw new Error("Missing alert id");
  return ok(http.delete(`/api/alerts/${alertId}`));
}

export async function recoverAlert(alertId) {
  if (!alertId) throw new Error("Missing alert id");
  return ok(http.post(`/api/alerts/${alertId}/recover`));
}

export async function unrecoverAlert(alertId) {
  if (!alertId) throw new Error("Missing alert id");
  return ok(http.post(`/api/alerts/${alertId}/unrecover`));
}

export async function uploadImage(file, meta = {}) {
  const formData = new FormData();
  formData.append("file", file);
  if (meta && meta.latitude != null && meta.longitude != null) {
    formData.append("latitude", meta.latitude);
    formData.append("longitude", meta.longitude);
    if (meta.location_accuracy != null) formData.append("location_accuracy", meta.location_accuracy);
    if (meta.location_source) formData.append("location_source", meta.location_source);
    if (meta.location_label) formData.append("location_label", meta.location_label);
  }
  return ok(http.post("/image-upload", formData));
}

export async function uploadVideo(file) {
  const formData = new FormData();
  formData.append("file", file);
  return ok(http.post("/video-upload", formData));
}

export async function liveCameraAction(payload) {
  return ok(
    http.post("/live-camera", payload, {
      headers: { "Content-Type": "application/json" },
    }),
  );
}
