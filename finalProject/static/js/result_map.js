(() => {
  function setStatus(el, text, isError = false) {
    if (!el) return;
    el.textContent = text;
    el.style.color = isError ? "#dc3545" : "#6c757d";
  }

  function formatCoord(value) {
    return Number.isFinite(value) ? value.toFixed(5) : "-";
  }

  async function fetchIpFallback() {
    // Lightweight IP-based geolocation fallback for browsers that block
    // navigator.geolocation on non-HTTPS origins (e.g., http://<LAN-IP>).
    try {
      const res = await fetch("https://ipapi.co/json/");
      if (!res.ok) return null;
      const data = await res.json();
      const lat = Number(data?.latitude);
      const lng = Number(data?.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { latitude: lat, longitude: lng, accuracy: 50000 }; // IP geo is coarse
      }
    } catch (_) {
      /* ignore */
    }
    return null;
  }

  function initResultMap() {
    const mapEl = document.getElementById("result-map");
    if (!mapEl) return;

    const statusEl = document.getElementById("result-map-status");
    const locateBtn = document.getElementById("result-map-locate");

    if (!window.L) {
      setStatus(statusEl, "Map failed to load (Leaflet missing).", true);
      return;
    }

    // If the results were re-rendered, the old map instance is tied to a dead DOM node.
    // Recreate a fresh map each time initResultMap runs.
    try {
      if (window.__resultMap && window.__resultMap.map) {
        window.__resultMap.map.remove();
      }
    } catch (_) {}

    const map = window.L.map(mapEl, {
      center: [0, 0],
      zoom: 2,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: false,
    });

    window.L.control.attribution({ prefix: false }).addTo(map);

    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const marker = window.L.marker([0, 0], { keyboard: false });
    const accuracyCircle = window.L.circle([0, 0], { radius: 0 });

    window.__resultMap = { map, marker, accuracyCircle };

    function setLocation(lat, lng, accuracyMeters) {
      marker.setLatLng([lat, lng]).addTo(map);
      accuracyCircle
        .setLatLng([lat, lng])
        .setRadius(Math.max(0, accuracyMeters || 0))
        .addTo(map);
      map.setView([lat, lng], 15, { animate: true });
      setStatus(
        statusEl,
        `Lat ${formatCoord(lat)}, Lng ${formatCoord(lng)}${accuracyMeters ? ` (+/-${Math.round(accuracyMeters)}m)` : ""}`
      );
    }

    function requestLocation() {
      if (!navigator.geolocation) {
        setStatus(statusEl, "Geolocation API unavailable; trying IP lookup...", true);
        fetchIpFallback().then((coords) => {
          if (coords) setLocation(coords.latitude, coords.longitude, coords.accuracy);
          else setStatus(statusEl, "Location unavailable. Please enable location or use HTTPS.", true);
        });
        return;
      }

      setStatus(statusEl, "Requesting location...");

      const options = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      };

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, accuracy } = pos.coords || {};
          setLocation(latitude, longitude, accuracy);
        },
        async (err) => {
          const msg =
            err && err.code === 1
              ? "Location permission denied."
              : err && err.code === 2
                ? "Location unavailable."
                : "Location request timed out.";

          // If the failure might be due to insecure context, try IP fallback.
          const insecureContext =
            typeof window !== "undefined" &&
            window.isSecureContext === false &&
            !/^https?:\/\/(localhost|127\.0\.0\.1)/.test(window.location.href);

          if (insecureContext) {
            setStatus(statusEl, `${msg} Trying IP lookup...`, true);
            const fallback = await fetchIpFallback();
            if (fallback) {
              setLocation(fallback.latitude, fallback.longitude, fallback.accuracy);
              return;
            }
          }

          setStatus(statusEl, msg + " (Tip: geolocation usually requires HTTPS.)", true);
        },
        options
      );
    }

    if (locateBtn) locateBtn.addEventListener("click", requestLocation);
    requestLocation();
  }

  // Expose for the upload page to call after it injects result HTML.
  window.initResultMap = initResultMap;
})();
