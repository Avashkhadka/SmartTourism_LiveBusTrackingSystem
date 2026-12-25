import { getUserLocation } from "../../utils/getUserLocation.js";
import { Toast } from "../../utils/toast.js";

const { BASEURL, SOCKETPATH } = window.CONFIG;
const busMarkers = new Map();
const availableBus = [];
let trackedBusId = null;
let trackedRouteLayer = null;

export const handleLiveMap = async () => {
    const liveMapContainer = document.getElementById("live-map-container");
    if (!liveMapContainer) return;

    const centerMap = document.getElementById("center-map");
    const clearTrackBtn = document.getElementById("clear-track-btn");
    let latitude = 27.7172;
    let longitude = 85.3240;

    try {
        const coords = await getUserLocation();
        latitude = coords.latitude;
        longitude = coords.longitude;
    } catch (err) {
        console.warn("Geolocation unavailable, using default coordinates:", err);
    }

    const map = handleMap(latitude, longitude);
    const buses = new Map();

    centerMap?.addEventListener("click", () => {
        map.flyTo([latitude, longitude], 15, {
            duration: 2,
        });
    });

    clearTrackBtn?.addEventListener("click", () => {
        clearTrackedRoute(map);
    });

    document.addEventListener("click", (e) => {
        const trackBtn = e.target.closest(".track-bus-route-btn");
        if (!trackBtn) return;
        const busId = trackBtn.dataset.busId;
        if (busId) {
            trackBusRoute(busId, map);
        }
    });

    handleSocket(buses, map);
};

function setBusData(bus) {
    if (!availableBus.includes(bus)) {
        availableBus.push(bus);
    }
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

async function fetchBusData() {
    try {
        const activeBusId = availableBus.map((el) => el.split("-")[1]).filter(Boolean);
        if (activeBusId.length === 0) return [];

        const res = await fetch(`${BASEURL}api/main.php?action=getActiveBusData&activeBusId=${activeBusId.join(",")}`, {
            method: "GET",
            headers: {
                Authorization: localStorage.getItem("jwtToken") || "",
            },
        });

        if (res.status === 401) {
            Toast(res.statusText, "Error");
            setTimeout(() => {
                window.location.href = "../global/logout.php";
            }, 2000);
            return [];
        }

        if (!res.ok) {
            Toast(res.statusText, "Error");
            return [];
        }

        const busData = await res.json();
        return Array.isArray(busData.bus) ? busData.bus : [];
    } catch (err) {
        console.log(err);
        Toast("Failed to fetch bus data.", "Error");
        return [];
    }
}

function handleSocket(buses, map) {
    try {
        const socket = new WebSocket(SOCKETPATH);
        let socketTimer = null;

        socket.onmessage = (event) => {
            if (socketTimer) clearTimeout(socketTimer);

            const busesData = JSON.parse(event.data);

            for (const [busId] of buses) {
                if (!busesData.some((bus) => bus.busId === busId)) {
                    removeBusFromMap(busId, map, buses);
                }
            }

            for (const bus of busesData) {
                if (bus.status === "Active") {
                    buses.set(bus.busId, bus);
                } else {
                    removeBusFromMap(bus.busId, map, buses);
                }
            }

            for (const [busId, busData] of buses) {
                if (busData.status === "Active") {
                    setBusData(busId);
                    PopulateMap(busId, busData, map);
                }
            }
        };
    } catch (err) {
        console.log("failed to connect with socket");
    }
}

function removeBusFromMap(busId, map, buses) {
    const busDetails = busMarkers.get(busId);
    if (busDetails?.marker) {
        map.removeLayer(busDetails.marker);
        busMarkers.delete(busId);
    }
    buses.delete(busId);
    if (trackedBusId === busId) {
        clearTrackedRoute(map);
    }
}

function getOrderedRouteInfo(busDetails, direction) {
    const rawStops = Array.isArray(busDetails?.route_stops) ? busDetails.route_stops : [];
    const isComing = direction === "coming";
    const stops = isComing ? [...rawStops].reverse() : rawStops;

    const startName = stops[0]?.name || "Start";
    const endName = stops[stops.length - 1]?.name || "End";

    return {
        stops,
        isComing,
        directionLabel: isComing ? "End → Start (Coming)" : "Start → End (Going)",
        pathLabel: stops.length >= 2 ? `${startName} → ${endName}` : (busDetails?.route_name || "Route"),
    };
}

function buildBusPopupHtml(busId, busDetails, liveBusData) {
    const direction = liveBusData?.direction === "coming" ? "coming" : "going";
    const routeInfo = getOrderedRouteInfo(busDetails, direction);

    return `
        <div class="flex flex-col gap-2 px-2 py-2">
            <span>
                <strong>Bus Number:</strong> ${escapeHtml(busDetails.bus_number)}
            </span>
            <span>
                <strong>Contact Number:</strong> ${escapeHtml(busDetails.phone)}
            </span>
            <span>
                <strong>No of Seats:</strong> ${escapeHtml(busDetails.seat_capacity)}
            </span>
            <span>
                <strong>Total Stops:</strong> ${escapeHtml(busDetails.total_stops)}
            </span>
            <span>
                <strong>Bus Route:</strong> ${escapeHtml(busDetails.route_name)}
            </span>
            <span>
                <strong>Direction:</strong> ${escapeHtml(routeInfo.directionLabel)} (${escapeHtml(routeInfo.pathLabel)})
            </span>
            <button
                type="button"
                data-bus-id="${escapeHtml(busId)}"
                class="track-bus-route-btn text-xs text-white font-semibold rounded-full bg-secondary border-none py-2 px-6 cursor-pointer">
                Track Route (${routeInfo.isComing ? "End → Start" : "Start → End"})
            </button>
        </div>
    `;
}

async function PopulateMap(busId, busData, map) {
    const position = [busData.lat, busData.lng];
    const existing = busMarkers.get(busId);

    if (!existing) {
        const busIcon = L.divIcon({
            className: "user-location-marker",
            html: `<div class="bus-location-dot"><i class="fa-solid fa-bus-simple fa-beat" style="color: rgb(255, 255, 255);"></i></div>`,
            iconSize: [20, 20],
            iconAnchor: [10, 10],
        });

        const marker = L.marker(position, { icon: busIcon }).addTo(map);
        busMarkers.set(busId, { marker, busDetails: null, liveData: busData });

        const allBusDetails = await fetchBusData();
        const filtered = allBusDetails.find((el) => String(el.bus_id) === String(busId.split("-")[1]));
        if (!filtered) return;

        marker.bindPopup(buildBusPopupHtml(busId, filtered, busData));
        busMarkers.set(busId, { marker, busDetails: filtered, liveData: busData });
    } else {
        existing.marker.setLatLng(position);
        const prevDirection = existing.liveData?.direction;
        existing.liveData = busData;

        if (existing.busDetails && prevDirection !== busData.direction) {
            existing.marker.setPopupContent(buildBusPopupHtml(busId, existing.busDetails, busData));
            if (trackedBusId === busId) {
                trackBusRoute(busId, map, false);
            }
        }
    }
}

function trackBusRoute(busId, map, fitMap = true) {
    const entry = busMarkers.get(busId);
    if (!entry?.busDetails) {
        Toast("Bus route details not loaded yet.", "Error");
        return;
    }

    const direction = entry.liveData?.direction === "coming" ? "coming" : "going";
    const routeInfo = getOrderedRouteInfo(entry.busDetails, direction);

    if (routeInfo.stops.length === 0) {
        Toast("No route stops available for this bus.", "Error");
        return;
    }

    if (trackedRouteLayer) {
        map.removeLayer(trackedRouteLayer);
        trackedRouteLayer = null;
    }

    trackedBusId = busId;
    trackedRouteLayer = L.layerGroup().addTo(map);

    const latLngs = [];
    routeInfo.stops.forEach((stop, index) => {
        const lat = Number(stop.lat);
        const lng = Number(stop.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        latLngs.push([lat, lng]);
        const stopName = stop.name || `Stop ${index + 1}`;
        const tag = index === 0
            ? "START"
            : index === routeInfo.stops.length - 1
                ? "END"
                : `Stop ${index + 1}`;

        const stopMarker = L.marker([lat, lng], {
            icon: L.divIcon({
                className: "route-marker",
                html: `<div class="w-7 h-7 rounded-full bg-white flex justify-center items-center shadow"><div class="w-5 h-5 rounded-full font-bold bg-secondary flex justify-center items-center text-white text-xs">${index + 1}</div></div>`,
                iconSize: [28, 28],
                iconAnchor: [14, 14],
            }),
        }).addTo(trackedRouteLayer);

        stopMarker.bindPopup(`<strong>${escapeHtml(tag)}:</strong> ${escapeHtml(stopName)}`);
    });

    if (latLngs.length > 1) {
        const line = L.polyline(latLngs, {
            color: "#ff5a1f",
            weight: 4,
            opacity: 0.9,
        }).addTo(trackedRouteLayer);

        if (fitMap) {
            map.fitBounds(line.getBounds(), { padding: [50, 50] });
        }
    }

    renderTrackedPanel(entry.busDetails, routeInfo);
}

function renderTrackedPanel(busDetails, routeInfo) {
    const panel = document.getElementById("tracked-bus-panel");
    const clearBtn = document.getElementById("clear-track-btn");
    if (clearBtn) clearBtn.style.display = "block";
    if (!panel) return;

    const stopsHtml = routeInfo.stops.map((stop, idx) => {
        const isStart = idx === 0;
        const isEnd = idx === routeInfo.stops.length - 1;
        const stopName = stop.name || `Stop ${idx + 1}`;
        const badge = isStart
            ? `<span class="font-bold text-success">START</span>`
            : isEnd
                ? `<span class="font-bold color-secondary">END</span>`
                : `<span class="color-gray">${idx + 1}</span>`;

        return `
            <div class="bg-white border-gray rounded-lg px-2 py-1 flex justify-between items-center gap-2">
                <span class="text-black font-medium truncate">${escapeHtml(stopName)}</span>
                ${badge}
            </div>
        `;
    }).join("");

    panel.innerHTML = `
        <div class="bg-secondary-light border-gray rounded-xl p-2 flex flex-col gap-1">
            <span class="font-bold text-black">${escapeHtml(busDetails.bus_number)} · ${escapeHtml(busDetails.route_name)}</span>
            <span class="color-secondary font-semibold">${escapeHtml(routeInfo.directionLabel)}</span>
            <span class="text-black">${escapeHtml(routeInfo.pathLabel)}</span>
        </div>
        <div class="flex flex-col gap-1">${stopsHtml}</div>
    `;
}

function clearTrackedRoute(map) {
    if (trackedRouteLayer) {
        map.removeLayer(trackedRouteLayer);
        trackedRouteLayer = null;
    }
    trackedBusId = null;

    const clearBtn = document.getElementById("clear-track-btn");
    const panel = document.getElementById("tracked-bus-panel");
    if (clearBtn) clearBtn.style.display = "none";
    if (panel) {
        panel.innerHTML = `<span>Click any bus on the map and press <strong>Track Route</strong> to view its Start → End track.</span>`;
    }
}

function handleMap(latitude, longitude) {
    var map = L.map("liveMap", { zoomControl: false }).setView([latitude, longitude], 13);

    L.tileLayer(
        "https://tiles.stadiamaps.com/tiles/outdoors/{z}/{x}/{y}{r}.png",
        {
            maxZoom: 19,
            attribution: "Tiles &copy; Esri",
        }
    ).addTo(map);

    const userIcon = L.divIcon({
        className: "user-location-marker",
        html: `<div class="user-location-dot"><i class="fa-regular fa-circle-dot fa-beat" style="color: #4285f4;"></i></div>`,
        iconSize: [20, 20],
        iconAnchor: [30, 10],
    });

    L.marker([latitude, longitude], {
        icon: userIcon,
    }).addTo(map);

    return map;
}
