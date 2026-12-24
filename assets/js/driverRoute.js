import { Toast } from "../../utils/toast.js";

const { BASEURL } = window.CONFIG;

export const LoadDriverRoute = async () => {
    const page = document.getElementById("driver-route-page");
    if (!page) return;

    const escapeHtml = (value) => {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    };

    try {
        const res = await fetch(`${BASEURL}api/main.php?action=getBusByDriverId`, {
            method: "GET",
            headers: {
                Authorization: localStorage.getItem("jwtToken") || "",
            },
        });

        if (res.status === 401) {
            Toast("Unauthorized. Please login again.", "Error");
            return;
        }

        const result = await res.json();
        const bus = result?.data?.[0];

        if (!bus) {
            renderEmptyState("No approved bus or assigned route found for your account yet.");
            return;
        }

        const stops = Array.isArray(bus.route_stops) ? bus.route_stops : [];
        if (stops.length === 0) {
            renderEmptyState("Your assigned route has no stops configured yet.");
            return;
        }

        const direction = localStorage.getItem("driverRouteDirection") === "coming" ? "coming" : "going";
        const firstStop = stops[0];
        const lastStop = stops[stops.length - 1];
        const startStop = direction === "coming" ? lastStop : firstStop;
        const endStop = direction === "coming" ? firstStop : lastStop;
        const startName = startStop?.name || (direction === "coming" ? `Stop ${stops.length}` : "Stop 1");
        const endName = endStop?.name || (direction === "coming" ? "Stop 1" : `Stop ${stops.length}`);

        document.getElementById("driver-route-title").textContent = bus.route_name || "Assigned Route";
        document.getElementById("driver-route-bus-badge").textContent =
            `${bus.bus_number || "Bus"} · ${bus.vehicle_type || ""}`;
        document.getElementById("driver-route-direction-badge").textContent =
            direction === "going"
                ? `GOING (${startName} → ${endName})`
                : `COMING (${startName} → ${endName})`;

        document.getElementById("route-start-stop").textContent = startName;
        document.getElementById("route-start-coords").textContent =
            `${Number(startStop.lat).toFixed(4)}, ${Number(startStop.lng).toFixed(4)}`;

        document.getElementById("route-end-stop").textContent = endName;
        document.getElementById("route-end-coords").textContent =
            `${Number(endStop.lat).toFixed(4)}, ${Number(endStop.lng).toFixed(4)}`;

        document.getElementById("route-total-distance").textContent = `${bus.distance ?? "0"} km`;
        document.getElementById("route-total-stops").textContent = String(stops.length);
        document.getElementById("route-bus-info").textContent = `${bus.seat_capacity ?? "--"} seats`;
        document.getElementById("route-stops-badge").textContent = `${stops.length} Stops`;

        const orderedStops = direction === "coming" ? [...stops].reverse() : stops;
        renderStopsList(orderedStops, escapeHtml);
        renderRouteMap(orderedStops, escapeHtml);
    } catch (err) {
        console.error("Failed to load driver route:", err);
        Toast("Failed to load assigned route.", "Error");
    }
};

const renderEmptyState = (message) => {
    const listElem = document.getElementById("driver-route-stops-list");
    if (listElem) {
        listElem.innerHTML = `
            <div class="p-8 text-center color-gray border-gray rounded-xl text-sm">
                ${message}
            </div>
        `;
    }
};

const renderStopsList = (orderedStops, escapeHtml) => {
    const listElem = document.getElementById("driver-route-stops-list");
    if (!listElem) return;

    listElem.innerHTML = orderedStops.map((stop, idx) => {
        const isStart = idx === 0;
        const isEnd = idx === orderedStops.length - 1;
        const stopName = stop.name || `Stop ${idx + 1}`;

        const roleBadge = isStart
            ? `<span class="text-xs font-bold px-2 py-1 rounded-full bg-success-light text-success">START</span>`
            : isEnd
                ? `<span class="text-xs font-bold px-2 py-1 rounded-full bg-secondary-25 color-secondary">END</span>`
                : "";

        return /*html*/`
            <div class="bgcolor-ternary border-gray rounded-xl p-3 flex justify-between items-center gap-3">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="h-7 w-7 rounded-full bg-secondary text-white text-xs font-bold flex justify-center items-center shrink-0">
                        ${idx + 1}
                    </div>
                    <div class="flex flex-col min-w-0">
                        <span class="font-semibold text-sm text-black truncate">${escapeHtml(stopName)}</span>
                        <span class="text-xs color-gray">${Number(stop.lat).toFixed(4)}, ${Number(stop.lng).toFixed(4)}</span>
                    </div>
                </div>
                ${roleBadge}
            </div>
        `;
    }).join("");
};

const renderRouteMap = (orderedStops, escapeHtml) => {
    const mapElem = document.getElementById("driverRouteMap");
    if (!mapElem || !orderedStops.length) return;

    const first = orderedStops[0];
    const map = L.map("driverRouteMap", { zoomControl: false })
        .setView([Number(first.lat), Number(first.lng)], 13);

    L.tileLayer("https://tiles.stadiamaps.com/tiles/outdoors/{z}/{x}/{y}{r}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const latLngs = [];

    orderedStops.forEach((stop, idx) => {
        const lat = Number(stop.lat);
        const lng = Number(stop.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        latLngs.push([lat, lng]);
        const stopName = stop.name || `Stop ${idx + 1}`;
        const label = idx === 0
            ? `Start: ${stopName}`
            : idx === orderedStops.length - 1
                ? `End: ${stopName}`
                : `Stop ${idx + 1}: ${stopName}`;

        const marker = L.marker([lat, lng], {
            icon: L.divIcon({
                className: "route-marker",
                html: `<div class="w-8 h-8 rounded-full bg-white flex justify-center items-center shadow"><div class="w-6 h-6 rounded-full font-bold bg-secondary flex justify-center items-center text-white text-xs">${idx + 1}</div></div>`,
                iconSize: [30, 30],
                iconAnchor: [15, 15],
            }),
        }).addTo(map);

        marker.bindPopup(`<strong>${escapeHtml(label)}</strong>`);
    });

    if (latLngs.length > 1) {
        const routeLine = L.polyline(latLngs, { color: "#ff5a1f", weight: 4 }).addTo(map);
        map.fitBounds(routeLine.getBounds(), { padding: [35, 35] });
    }
};
