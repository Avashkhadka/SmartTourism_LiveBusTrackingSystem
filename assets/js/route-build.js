import { calculateDistance } from "../../utils/calculateDistance.js";
import { getUserLocation } from "../../utils/getUserLocation.js";
import { Toast } from "../../utils/toast.js";
const { BASEURL } = window.CONFIG;
class RouteBuilder {
    constructor() {
        this.map = null;
        this.mapClickData = null;
        this.marker = null;
        this.latElement = null;
        this.lngElement = null;
        this.mapStopPoints = [];
        this.markers = [];
        this.routeLine = null;
        this.totalDistance = 0;

        this.totalStopsElem = document.getElementById("totalStops")
        this.totalDistanceElem = document.getElementById("totalDistance")
        this.estTravelElem = document.getElementById("estTravel")
        this.stopsListsElem = document.getElementById("stopsLists")
        this.routeBuilderControl = document.getElementById("route-builder-control");
        this.operatingRouteElem = document.getElementById("operating_route");
        this.routes = [];
        this.mapReady = null;

        this.handleAction();
    }

    init() {
        this.mapReady = this.loadMap();
        this.fetchRoutes();
    }

    handleAction() {
        this.routeBuilderControl.addEventListener("click", (e) => {
            const button = e.target.closest("button");
            if (!button) return;

            const action = button.innerText.trim();
            if (action === "Undo") {
                this.undoPoint();
            }

            if (action === "Clear") {
                this.clearPoints();
            }

            if (action === "Save Route") {
                this.saveRoute();
            }
        });

        if (this.operatingRouteElem) {
            this.operatingRouteElem.addEventListener("change", (e) => {
                this.plotSelectedRoute(e.target.value);
            });
        }

        if (this.stopsListsElem) {
            this.stopsListsElem.addEventListener("input", (e) => {
                const input = e.target.closest(".stop-name-input");
                if (!input) return;
                const index = Number(input.dataset.index);
                if (this.mapStopPoints[index]) {
                    this.mapStopPoints[index].name = input.value;
                }
            });
        }
    }

    async fetchRoutes() {
        if (!this.operatingRouteElem) return;

        try {
            const res = await fetch(`${BASEURL}api/main.php?action=getRoutes`, {
                method: "GET",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
            });

            const data = await res.json();
            let optionHtml = `<option value="">Select Route</option>`;

            if (data.status === 200) {
                this.routes = Array.isArray(data.route) ? data.route : [];
                this.routes.forEach((route) => {
                    optionHtml += `
                        <option value="${route.route_id}">
                            ${route.route_name}
                        </option>
                    `;
                });
                this.operatingRouteElem.innerHTML = optionHtml;
            } else if (data.status === 401) {
                Toast("Unauthorized", "Error");
            } else {
                Toast(data.message || "Failed to load Routes", "Error");
            }
        } catch (err) {
            console.error("Error loading routes:", err);
            Toast("Failed to load Routes", "Error");
        }
    }

    async plotSelectedRoute(routeId) {
        await this.mapReady;
        if (!this.map) return;

        if (!routeId) {
            this.clearPoints();
            return;
        }

        const selectedRoute = this.routes.find(
            (route) => String(route.route_id) === String(routeId)
        );
        if (!selectedRoute) return;

        let stops = [];
        try {
            stops = typeof selectedRoute.route_stops === "string"
                ? JSON.parse(selectedRoute.route_stops)
                : selectedRoute.route_stops;
        } catch (err) {
            console.error("Failed to parse route stops:", err);
            Toast("Invalid route stops data", "Error");
            return;
        }

        if (!Array.isArray(stops) || stops.length === 0) {
            this.clearPoints();
            Toast("No stops found for this route", "Error");
            return;
        }

        this.clearPoints();

        stops.forEach((stop, index) => {
            const lat = parseFloat(stop.lat);
            const lng = parseFloat(stop.lng);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

            this.mapStopPoints.push({
                lat,
                lng,
                name: (stop.name || "").trim() || `Stop ${index + 1}`,
            });
            this.addMarker(lat, lng, this.mapStopPoints.length);
        });

        this.updateRouteVisuals();

        if (this.routeLine && this.mapStopPoints.length > 1) {
            this.map.fitBounds(this.routeLine.getBounds(), { padding: [30, 30] });
        } else if (this.mapStopPoints.length === 1) {
            this.map.setView([this.mapStopPoints[0].lat, this.mapStopPoints[0].lng], 14);
        }
    }


    async saveRoute() {
        const routeName = document.getElementById("route_name").value.trim();

        if (!routeName) {
            Toast("Enter route name", "Error");
            return;
        }

        if (this.mapStopPoints.length < 2) {
            Toast("Add at least 2 stops", "Error");
            return;
        }

        if (this.mapStopPoints.some((stop) => !stop.name || !stop.name.trim())) {
            Toast("Please enter a name for all stops", "Error");
            return;
        }

        const routeData = new FormData();

        routeData.append("action", "saveRoute");
        routeData.append("route_name", routeName);
        routeData.append("distance", this.totalDistance.toFixed(2));
        routeData.append("total_stops", this.mapStopPoints.length);
        routeData.append("est_travel", Math.round((this.totalDistance / 20) * 60));
        routeData.append("route_stops", JSON.stringify(this.mapStopPoints));

        try {
            const response = await fetch(`${BASEURL}api/main.php`, {
                method: "POST",

                body: routeData
            });

            const result = await response.json();
            if (result.status == 200) {
                Toast("Route saved successfully", "Success");
                this.clearPoints();
                document.getElementById("route_name").value = "";
                await this.fetchRoutes();
            } else {
                Toast(result.message || "Failed to save route", "Error");
            }
        } catch (err) {
            console.error("Save route failed:", err);
            Toast("Something went wrong", "Error");
        }
    }

    async loadMap() {
        let latitude = 27.7172;
        let longitude = 85.3240;

        try {
            const coords = await getUserLocation();
            latitude = coords.latitude;
            longitude = coords.longitude;
        } catch (err) {
            console.warn("Geolocation unavailable, using default coordinates:", err);
        }

        try {
            this.map = L.map("routeBuilderMap", {
                zoomControl: false,
            }).setView([latitude, longitude], 13);

            L.tileLayer("https://tiles.stadiamaps.com/tiles/outdoors/{z}/{x}/{y}{r}.png", {
                maxZoom: 19,
                attribution: "&copy; OpenStreetMap contributors",
            }).addTo(this.map);

            this.map.on("click", (e) => {
                this.mapClickData = e;
                this.handleMapClick();
            });
        } catch (err) {
            console.error("Failed to load map:", err);
        }
    }

    addMarker(lat, lng, stopNumber) {
        const marker = L.marker([lat, lng], {
            icon: L.divIcon({
                className: "route-marker",
                html: /*html*/`<div class="w-8 h-8 rounded-full bg-white flex justify-center items-center"><div class="w-6 h-6 rounded-full font-bold bg-secondary flex justify-center items-center text-white">${stopNumber}</div></div>`,
                iconSize: [30, 30],
                iconAnchor: [15, 15]
            })
        }).addTo(this.map);

        this.markers.push(marker);
    }

    updateRouteVisuals() {
        if (this.routeLine) {
            this.map.removeLayer(this.routeLine);
            this.routeLine = null;
        }

        if (this.mapStopPoints.length > 1) {
            this.routeLine = L.polyline(
                this.mapStopPoints.map(point => [point.lat, point.lng])
            ).addTo(this.map);
        }

        this.totalDistance = 0;
        for (let i = 1; i < this.mapStopPoints.length; i++) {
            const previous = this.mapStopPoints[i - 1];
            const current = this.mapStopPoints[i];
            this.totalDistance += calculateDistance(
                previous.lat,
                previous.lng,
                current.lat,
                current.lng
            );
        }

        this.handleUpdatedPoints();
    }

    handleMapClick() {
        const { lat, lng } = this.mapClickData.latlng;

        this.mapStopPoints.push({ lat, lng, name: "" });
        this.addMarker(lat, lng, this.mapStopPoints.length);
        this.updateRouteVisuals();
    }



    handleUpdatedPoints() {

        this.totalDistanceElem.innerText = `${this.totalDistance.toFixed(2)} km`;
        this.estTravelElem.innerText = `${Math.round((this.totalDistance / 20) * 60)} min`
        this.totalStopsElem.innerText = this.mapStopPoints.length;

        let listPointHtml = "";

        this.mapStopPoints.forEach((el, i) => {
            const safeName = String(el.name || "")
                .replace(/&/g, "&amp;")
                .replace(/"/g, "&quot;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");

            listPointHtml += /*html*/`
                <div class="grid md:grid-cols-3 sm:grid-cols-1 gap-4 items-center border-gray p-4 bg-white rounded-2xl">
                    <div class="flex gap-4 items-center">
                        <div
                            class="h-8 w-8 rounded-full text-white bg-secondary flex justify-center items-center font-bold shrink-0">
                            ${i + 1}</div>
                        <div class="flex flex-col gap-1">
                            <div class='text-base font-bold'>Stop ${i + 1}</div>
                            <div class="color-gray text-sm">${el.lat.toFixed(4)}, ${el.lng.toFixed(4)}</div>
                        </div>
                    </div>
                    <div class="flex flex-col gap-1">
                        <span class="text-xs color-gray">Coordinates</span>
                        <span class="text-sm font-medium text-black">${el.lat.toFixed(6)}, ${el.lng.toFixed(6)}</span>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="stop-name-${i}" class="text-xs color-gray">Stop Name</label>
                        <input
                            type="text"
                            id="stop-name-${i}"
                            data-index="${i}"
                            class="stop-name-input w-full"
                            placeholder="Enter stop name (e.g., Ratna Park)"
                            value="${safeName}"
                        >
                    </div>
                </div>
            `
        })

        this.stopsListsElem.innerHTML = listPointHtml

    }


    undoPoint() {
        if (this.mapStopPoints.length === 0) return;

        this.mapStopPoints.pop();

        const marker = this.markers.pop();
        if (marker) {
            this.map.removeLayer(marker);
        }

        this.updateRouteVisuals();
    }

    clearPoints() {
        this.markers.forEach(marker => {
            this.map.removeLayer(marker);
        });

        if (this.routeLine) {
            this.map.removeLayer(this.routeLine);
        }

        this.mapStopPoints = [];
        this.markers = [];
        this.routeLine = null;
        this.totalDistance = 0;
        this.stopsListsElem.innerHTML = "";
        this.totalDistanceElem.innerText = `0.00 km`;
        this.estTravelElem.innerText = `0 min`
        this.totalStopsElem.innerText = 0;
    }
}

export const LoadRouteBuild = () => {
    const container = document.getElementById("routeBuilder");
    if (!container) return;

    const routeBuilder = new RouteBuilder();
    routeBuilder.init();
};