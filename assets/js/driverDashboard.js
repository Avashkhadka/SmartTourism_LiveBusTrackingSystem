import { AddText } from "../../utils/addText.js";
import { calculateDistance } from "../../utils/calculateDistance.js";
import { Toast } from "../../utils/toast.js";

const { BASEURL, SOCKETPATH } = window.CONFIG;
const headCardTitle = ["SHIFT STATUS", "NEXT TRIP"];

class DriverDashboard {
    constructor() {
        this.container = document.getElementById("drivers-dashboard");
        this.dashboardControls = document.getElementById("dashboard-control");
        this.cardContainer = document.getElementById("driver-dashboard-card-container");
        this.rideRequestsContainer = document.getElementById("ride-requests-container");
        this.rideRequestsCount = document.getElementById("ride-requests-count");
        this.nextStopContainer = document.getElementById("next-stop-container");
        this.nextStopNameElem = document.getElementById("next-stop-name");
        this.socket = null;
        this.watchId = null;
        this.busData = null;
        this.lastLat = null;
        this.lastLng = null;
        this.bookingPollTimer = null;
        this.bookings = [];
    }

    async init() {
        if (!this.container || !this.dashboardControls || !this.cardContainer) return;

        this.renderDriverCard();
        AddText("#head-card-driver-0", "Offline");
        AddText("#head-card-driver-1", "No Active Stop");

        try {
            let res = await this.fetchBusByDriver();
            this.busData = res.data?.[0] || null;

            this.socket = new WebSocket(SOCKETPATH);

            this.socket.onerror = (error) => {
                console.error("WebSocket error:", error);
                Toast("WebSocket connection error", "Error");
            };

            this.dashboardControls.addEventListener("click", (e) => {
                if (!this.busData) {
                    Toast("No bus assigned to this driver or Document is Pending", "Error");
                    return;
                }
                const button = e.target.closest("button");
                if (!button) return;

                switch (button.innerText.trim()) {
                    case "Edit Profile":
                        window.location.href = `${BASEURL}pages/global/profile.php`;
                        break;
                    case "Pause Shift":
                        this.pauseShift();
                        break;
                    case "Go Online":
                        this.goLive();
                        break;
                }
            });

            this.rideRequestsContainer?.addEventListener("click", (e) => {
                const button = e.target.closest("button[data-action]");
                if (!button) return;
                const bookingId = button.dataset.bookingId;
                const action = button.dataset.action;
                this.respondToBooking(bookingId, action);
            });

            await this.fetchDriverBookings();
            this.bookingPollTimer = setInterval(() => {
                this.fetchDriverBookings();
            }, 3000);
        } catch (err) {
            console.error("Dashboard error:", err);
            Toast("Failed to load driver dashboard", "Error");
        }
    }

    renderDriverCard() {
        this.cardContainer.innerHTML = headCardTitle.map((title, i) => /*html*/`
            <div class="border-gray bg-white p-4 flex flex-col gap-2 rounded-xl">
                <div class="color-gray font-medium">${title}</div>
                <div id='head-card-driver-${i}' class='font-bold text-2xl'></div>
                <div class='text-green-500 text-sm'> <span>On Duty</span> - <span>Live</span></div>
            </div>
        `).join("");
    }

    escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    async fetchDriverBookings() {
        try {
            const res = await fetch(`${BASEURL}api/main.php?action=getDriverBookings`, {
                method: "GET",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
            });

            if (!res.ok) return;
            const data = await res.json();
            if (data.status !== 200) return;

            this.bookings = Array.isArray(data.bookings) ? data.bookings : [];
            this.renderRideRequests();
            this.renderNextStopSection();
        } catch (err) {
            console.error("Failed to fetch driver bookings:", err);
        }
    }

    renderRideRequests() {
        if (!this.rideRequestsContainer) return;

        const pendingBookings = this.bookings.filter(
            (bk) => bk.booking_status === "pending"
        );

        if (this.rideRequestsCount) {
            this.rideRequestsCount.textContent = `${pendingBookings.length} Pending`;
        }

        if (pendingBookings.length === 0) {
            this.rideRequestsContainer.innerHTML = `
                <div class="p-8 text-center color-gray border-gray rounded-xl text-sm">
                    No pending ride requests.
                </div>
            `;
            return;
        }

        this.rideRequestsContainer.innerHTML = pendingBookings.map((bk) => {
            const pickupName = bk.pickup_stop?.name || "Nearest Stop";
            const dropoffName = bk.dropoff_stop?.name || "Destination Stop";
            const fare = bk.fare ?? "0";

            return /*html*/`
                <div class="bgcolor-ternary border-gray rounded-xl p-4 flex flex-col gap-3">
                    <div class="flex justify-between items-start gap-2">
                        <div class="flex flex-col gap-1">
                            <span class="font-bold text-black text-base">${this.escapeHtml(bk.passenger_name)}</span>
                            <span class="text-xs color-gray">${this.escapeHtml(bk.passenger_phone)}</span>
                        </div>
                        <span class="text-sm font-bold px-3 py-1 rounded-full bg-white border-gray color-secondary">
                            Rs ${this.escapeHtml(fare)}
                        </span>
                    </div>

                    <div class="grid grid-cols-2 gap-3 text-xs">
                        <div class="bg-white border-gray rounded-lg p-2 flex flex-col gap-1">
                            <span class="color-gray">Pickup Stop</span>
                            <span class="font-semibold text-black">${this.escapeHtml(pickupName)}</span>
                        </div>
                        <div class="bg-white border-gray rounded-lg p-2 flex flex-col gap-1">
                            <span class="color-gray">Drop-off (${this.escapeHtml(bk.place_name)})</span>
                            <span class="font-semibold text-black">${this.escapeHtml(dropoffName)}</span>
                        </div>
                    </div>

                    <div class="flex justify-end gap-2">
                        <button
                            type="button"
                            data-action="rejected"
                            data-booking-id="${bk.booking_id}"
                            class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold cursor-pointer nav-link-item-hover">
                            Reject
                        </button>
                        <button
                            type="button"
                            data-action="accepted"
                            data-booking-id="${bk.booking_id}"
                            class="px-4 py-2 rounded-full border-none bg-secondary text-white text-xs font-semibold cursor-pointer nav-link-item-hover">
                            Accept
                        </button>
                    </div>
                </div>
            `;
        }).join("");
    }

    renderNextStopSection() {
        if (!this.nextStopContainer) return;

        // Strictly include only approved bookings
        const approvedBookings = this.bookings.filter(
            (bk) => bk.booking_status === "accepted"
        );

        if (approvedBookings.length === 0) {
            if (this.nextStopNameElem) {
                this.nextStopNameElem.textContent = "No active stop";
            }
            AddText("#head-card-driver-1", "No Active Stop");
            this.nextStopContainer.innerHTML = `
                <div class="p-8 text-center color-gray border-gray rounded-xl text-sm">
                    No approved passengers yet.
                </div>
            `;
            return;
        }

        const routeStops = Array.isArray(this.busData?.route_stops)
            ? this.busData.route_stops
            : (approvedBookings[0]?.route_stops || []);

        const stopMap = new Map();

        const getStopKey = (stop, fallbackLabel) => {
            if (stop && Number.isInteger(stop.index)) return `idx-${stop.index}`;
            const name = stop?.name || fallbackLabel;
            return `name-${name}`;
        };

        const ensureStopEntry = (stop, fallbackLabel) => {
            const key = getStopKey(stop, fallbackLabel);
            if (!stopMap.has(key)) {
                stopMap.set(key, {
                    key,
                    index: Number.isInteger(stop?.index) ? stop.index : 9999,
                    name: stop?.name || fallbackLabel,
                    lat: Number(stop?.lat),
                    lng: Number(stop?.lng),
                    entering: [],
                    exiting: [],
                    dropoffCodes: new Map(),
                });
            }
            return stopMap.get(key);
        };

        approvedBookings.forEach((bk) => {
            if (bk.pickup_stop) {
                const entry = ensureStopEntry(bk.pickup_stop, "Pickup Stop");
                entry.entering.push(bk.passenger_name);
            }
            if (bk.dropoff_stop) {
                const entry = ensureStopEntry(bk.dropoff_stop, "Drop-off Stop");
                entry.exiting.push(bk.passenger_name);
                if (bk.dropoff_code) {
                    const locLabel = bk.place_name || entry.name;
                    entry.dropoffCodes.set(locLabel, bk.dropoff_code);
                }
            }
        });

        const activeStops = Array.from(stopMap.values()).sort((a, b) => a.index - b.index);

        let nextStop = activeStops[0];
        if (this.lastLat !== null && this.lastLng !== null && activeStops.length > 0) {
            let bestDist = Infinity;
            activeStops.forEach((stop) => {
                if (Number.isFinite(stop.lat) && Number.isFinite(stop.lng)) {
                    const dist = calculateDistance(this.lastLat, this.lastLng, stop.lat, stop.lng);
                    if (dist < bestDist) {
                        bestDist = dist;
                        nextStop = stop;
                    }
                }
            });
        } else if (routeStops.length > 0 && activeStops.length > 0) {
            nextStop = activeStops[0];
        }

        if (this.nextStopNameElem) {
            this.nextStopNameElem.textContent = nextStop.name;
        }
        AddText("#head-card-driver-1", nextStop.name);

        const renderPassengerPills = (names, emptyText) => {
            if (!names.length) {
                return `<span class="text-xs color-gray">${emptyText}</span>`;
            }
            return names.map((name) => `
                <span class="px-3 py-1 rounded-full bg-white border-gray text-xs font-semibold text-black">
                    ${this.escapeHtml(name)}
                </span>
            `).join("");
        };

        const otherStops = activeStops.filter((stop) => stop.key !== nextStop.key);

        const renderDropoffCodes = (codesMap) => {
            if (!codesMap || codesMap.size === 0) return "";
            const rows = Array.from(codesMap.entries()).map(([locName, code]) => `
                <div class="bg-white border-gray rounded-lg px-3 py-2 flex justify-between items-center text-xs">
                    <span class="color-gray">Drop-off Code (${this.escapeHtml(locName)})</span>
                    <span class="font-bold text-sm color-secondary">${this.escapeHtml(code)}</span>
                </div>
            `).join("");
            return `<div class="flex flex-col gap-2 mt-1">${rows}</div>`;
        };

        this.nextStopContainer.innerHTML = /*html*/`
            <div class="bg-secondary-light border-gray rounded-xl p-4 flex flex-col gap-3">
                <div class="flex justify-between items-center">
                    <span class="text-xs font-semibold color-gray uppercase">Current / Next Stop</span>
                    <span class="text-sm font-bold color-secondary">${this.escapeHtml(nextStop.name)}</span>
                </div>

                <div class="flex flex-col gap-2">
                    <span class="text-xs font-semibold text-black">
                        <i class="fa-solid fa-arrow-right-to-bracket color-secondary"></i> Entering Bus
                    </span>
                    <div class="flex flex-wrap gap-2">
                        ${renderPassengerPills(nextStop.entering, "No passengers entering here")}
                    </div>
                </div>

                <div class="flex flex-col gap-2">
                    <span class="text-xs font-semibold text-black">
                        <i class="fa-solid fa-arrow-right-from-bracket color-warm"></i> Exiting Bus
                    </span>
                    <div class="flex flex-wrap gap-2">
                        ${renderPassengerPills(nextStop.exiting, "No passengers exiting here")}
                    </div>
                    ${renderDropoffCodes(nextStop.dropoffCodes)}
                </div>
            </div>

            ${otherStops.length > 0 ? `
                <div class="flex flex-col gap-2">
                    <span class="text-xs font-semibold color-gray uppercase">Other Approved Stops</span>
                    ${otherStops.map((stop) => `
                        <div class="bgcolor-ternary border-gray rounded-xl p-3 flex flex-col gap-2 text-xs">
                            <span class="font-bold text-black">${this.escapeHtml(stop.name)}</span>
                            <div class="flex flex-wrap gap-2">
                                <span class="color-gray">Enter:</span>
                                <span>${stop.entering.length ? stop.entering.map((n) => this.escapeHtml(n)).join(", ") : "None"}</span>
                                <span class="color-gray">| Exit:</span>
                                <span>${stop.exiting.length ? stop.exiting.map((n) => this.escapeHtml(n)).join(", ") : "None"}</span>
                            </div>
                            ${renderDropoffCodes(stop.dropoffCodes)}
                        </div>
                    `).join("")}
                </div>
            ` : ""}
        `;
    }

    async respondToBooking(bookingId, status) {
        const formData = new FormData();
        formData.append("action", "respondBooking");
        formData.append("booking_id", bookingId);
        formData.append("status", status);

        try {
            const res = await fetch(`${BASEURL}api/main.php`, {
                method: "POST",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
                body: formData,
            });

            const data = await res.json();
            if (data.status === 200) {
                Toast(data.message, "Success");
                await this.fetchDriverBookings();
            } else {
                Toast(data.message || "Failed to update booking.", "Error");
            }
        } catch (err) {
            console.error("Failed to respond to booking:", err);
            Toast("Something went wrong.", "Error");
        }
    }

    fetchBusByDriver() {
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open("GET", `${BASEURL}api/main.php?action=getBusByDriverId`, true);
            xhr.setRequestHeader("Authorization", localStorage.getItem("jwtToken"));
            xhr.setRequestHeader("Content-Type", "application/json");

            xhr.onload = () => {
                if (xhr.status === 200) {
                    try {
                        resolve(JSON.parse(xhr.responseText));
                    } catch {
                        reject("Invalid JSON response");
                    }
                } else reject(xhr.responseText);
            };

            xhr.onerror = () => reject("Request failed");
            xhr.send();
        });
    }


    sendLocation(lat, lng, status) {
        if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
            Toast("WebSocket is not connected", "Error");
            return;
        }

        const data = {
            busId: `BUS-${this.busData.bus_id}`,
            lat,
            lng,
            status: status,
        };

        this.socket.send(JSON.stringify(data));
        console.log("Location sent:", data);
    }

    goLive() {
        if (this.watchId !== null) {
            Toast("Already Online", "Success");
            return;
        }

        if (!navigator.geolocation) {
            Toast("Geolocation is not supported by this browser.", "Error");
            return;
        }

        let locationReceived = false;

        this.watchId = navigator.geolocation.watchPosition(
            pos => {
                this.lastLat = pos.coords.latitude;
                this.lastLng = pos.coords.longitude;

                if (!locationReceived) {
                    locationReceived = true;
                    Toast("You are now online", "Success");
                    AddText("#DriverStatus", "ON DUTY");
                    AddText("#head-card-driver-0", "Online");
                    console.log("Driver went online. Watch ID:", this.watchId);
                }

                this.renderNextStopSection();

                this.sendLocation(
                    pos.coords.latitude,
                    pos.coords.longitude,
                    "Active"
                );
            },
            err => {
                console.error("GPS error:", err.code, err.message);
                if (err.code === 1)
                    Toast("Location permission denied", "Error");
                else if (err.code === 2)
                    console.log("Location temporarily unavailable. Waiting...");
                else if (err.code === 3)
                    console.log("GPS timeout. Waiting for next location...");
            },
            {
                enableHighAccuracy: false,
                maximumAge: 0,
                timeout: 5000
            }
        );
    }

    pauseShift() {
        if (this.watchId === null) {
            Toast("Driver is already offline", "Error");
            return;
        }

        this.sendLocation(
            this.lastLat,
            this.lastLng,
            "Pause"
        );

        navigator.geolocation.clearWatch(this.watchId);
        this.watchId = null;

        Toast("Shift paused", "Success");
        AddText("#DriverStatus", "ON PAUSE");
        AddText("#head-card-driver-0", "Offline");

        console.log("Location tracking stopped");
    }
}

const driverDashboard = new DriverDashboard();

export const LoadDriverDashboard = async () => {
    await driverDashboard.init();
};
