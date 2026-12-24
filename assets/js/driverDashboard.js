import { AddText } from "../../utils/addText.js";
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
        this.pickupListContainer = document.getElementById("pickup-list-container");
        this.pickupListCount = document.getElementById("pickup-list-count");
        this.dropoffListContainer = document.getElementById("dropoff-list-container");
        this.dropoffListCount = document.getElementById("dropoff-list-count");
        this.socket = null;
        this.watchId = null;
        this.busData = null;
        this.lastLat = null;
        this.lastLng = null;
        this.bookingPollTimer = null;
        this.bookings = [];
        this.direction = localStorage.getItem("driverRouteDirection") === "coming" ? "coming" : "going";
        this.directionToggleGroup = document.getElementById("direction-toggle-group");
    }

    async init() {
        if (!this.container || !this.dashboardControls || !this.cardContainer) return;

        this.renderDriverCard();
        AddText("#head-card-driver-0", "Offline");
        AddText("#head-card-driver-1", "No Active Stop");
        this.updateDirectionUI();

        try {
            let res = await this.fetchBusByDriver();
            this.busData = res.data?.[0] || null;
            this.updateRouteDirectionLabels();

            this.socket = new WebSocket(SOCKETPATH);

            this.socket.onerror = (error) => {
                console.error("WebSocket error:", error);
                Toast("WebSocket connection error", "Error");
            };

            this.dashboardControls.addEventListener("click", (e) => {
                const dirBtn = e.target.closest("button[data-direction]");
                if (dirBtn) {
                    this.setDirection(dirBtn.dataset.direction);
                    return;
                }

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

            this.dropoffListContainer?.addEventListener("submit", (e) => {
                const form = e.target.closest(".dropoff-otp-form");
                if (!form) return;
                e.preventDefault();
                const bookingId = form.dataset.bookingId;
                const otpInput = form.querySelector("input[name='dropoff_otp']");
                this.completeRide(bookingId, otpInput?.value || "");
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
            this.renderPickupList();

            if (!this.dropoffListContainer?.contains(document.activeElement)) {
                this.renderDropoffList();
            }

            const nextAccepted = this.bookings.find((b) => b.booking_status === "accepted");
            const nextPickedUp = this.bookings.find((b) => b.booking_status === "picked_up");
            if (nextAccepted) {
                AddText("#head-card-driver-1", nextAccepted.pickup_stop?.name || "Pickup");
            } else if (nextPickedUp) {
                AddText("#head-card-driver-1", nextPickedUp.dropoff_stop?.name || "Drop-off");
            } else {
                AddText("#head-card-driver-1", "No Active Stop");
            }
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

    renderPickupList() {
        if (!this.pickupListContainer) return;

        const pickupBookings = this.bookings.filter(
            (bk) => bk.booking_status === "accepted"
        );

        if (this.pickupListCount) {
            this.pickupListCount.textContent = `${pickupBookings.length} Waiting`;
        }

        if (pickupBookings.length === 0) {
            this.pickupListContainer.innerHTML = `
                <div class="p-8 text-center color-gray border-gray rounded-xl text-sm">
                    No passengers waiting for pickup.
                </div>
            `;
            return;
        }

        this.pickupListContainer.innerHTML = pickupBookings.map((bk) => {
            const pickupName = bk.pickup_stop?.name || "Pickup Stop";

            return /*html*/`
                <div class="bg-secondary-light border-gray rounded-xl p-4 flex justify-between items-center gap-3">
                    <div class="flex flex-col gap-1 min-w-0">
                        <span class="font-bold text-black text-base">${this.escapeHtml(bk.passenger_name)}</span>
                        <span class="text-xs color-gray">${this.escapeHtml(bk.passenger_phone)}</span>
                        <span class="text-xs font-medium text-black">
                            <i class="fa-solid fa-location-dot color-secondary"></i>
                            Pickup: <strong>${this.escapeHtml(pickupName)}</strong>
                        </span>
                        <span class="text-xs color-gray">To: ${this.escapeHtml(bk.place_name)}</span>
                    </div>

                    <div class="bg-white border-gray rounded-xl px-4 py-3 flex flex-col items-center shrink-0">
                        <span class="text-xs color-gray font-medium">Pickup OTP</span>
                        <span class="text-lg font-bold color-secondary">${this.escapeHtml(bk.ride_otp || "------")}</span>
                    </div>
                </div>
            `;
        }).join("");
    }

    renderDropoffList() {
        if (!this.dropoffListContainer) return;

        const dropoffBookings = this.bookings.filter(
            (bk) => bk.booking_status === "picked_up"
        );

        if (this.dropoffListCount) {
            this.dropoffListCount.textContent = `${dropoffBookings.length} On Board`;
        }

        if (dropoffBookings.length === 0) {
            this.dropoffListContainer.innerHTML = `
                <div class="p-8 text-center color-gray border-gray rounded-xl text-sm">
                    No passengers on board.
                </div>
            `;
            return;
        }

        this.dropoffListContainer.innerHTML = dropoffBookings.map((bk) => {
            const dropoffName = bk.dropoff_stop?.name || "Drop-off Stop";
            const pickupName = bk.pickup_stop?.name || "Pickup Stop";

            return /*html*/`
                <div class="bgcolor-ternary border-gray rounded-xl p-4 flex flex-col gap-3">
                    <div class="flex justify-between items-start gap-2">
                        <div class="flex flex-col gap-1">
                            <span class="font-bold text-black text-base">${this.escapeHtml(bk.passenger_name)}</span>
                            <span class="text-xs color-gray">Picked up at: ${this.escapeHtml(pickupName)}</span>
                            <span class="text-xs font-medium text-black">
                                <i class="fa-solid fa-flag-checkered color-secondary"></i>
                                Drop-off: <strong>${this.escapeHtml(dropoffName)}</strong> (${this.escapeHtml(bk.place_name)})
                            </span>
                        </div>
                        <span class="text-xs font-bold px-3 py-1 rounded-full bg-white border-gray color-secondary">
                            Rs ${this.escapeHtml(bk.fare ?? "0")}
                        </span>
                    </div>

                    <form class="dropoff-otp-form flex gap-2 items-center" data-booking-id="${bk.booking_id}">
                        <input
                            type="text"
                            name="dropoff_otp"
                            placeholder="Enter Drop-off OTP"
                            class="w-full bg-white text-sm"
                        >
                        <button
                            type="submit"
                            class="px-4 py-2 rounded-lg border-none bg-secondary text-white text-xs font-semibold cursor-pointer nav-link-item-hover"
                            style="text-wrap: nowrap;">
                            Stop Ride
                        </button>
                    </form>
                </div>
            `;
        }).join("");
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

    async completeRide(bookingId, otp) {
        const trimmedOtp = otp.trim();
        if (!trimmedOtp) {
            Toast("Please enter the drop-off OTP from the passenger.", "Error");
            return;
        }

        const formData = new FormData();
        formData.append("action", "completeRideByDriver");
        formData.append("booking_id", bookingId);
        formData.append("otp", trimmedOtp);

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
                Toast(data.message || "Ride completed!", "Success");
                await this.fetchDriverBookings();
            } else {
                Toast(data.message || "Invalid drop-off OTP.", "Error");
            }
        } catch (err) {
            console.error("Failed to complete ride:", err);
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


    setDirection(direction) {
        if (direction !== "going" && direction !== "coming") return;
        this.direction = direction;
        localStorage.setItem("driverRouteDirection", direction);
        this.updateDirectionUI();

        if (this.watchId !== null && this.lastLat !== null && this.lastLng !== null && this.busData) {
            this.sendLocation(this.lastLat, this.lastLng, "Active");
        }
        Toast(`Route direction set to ${direction === "going" ? "Going" : "Coming"}`, "Success");
    }

    updateRouteDirectionLabels() {
        const busLabel = document.getElementById("DriverBusLabel");
        if (busLabel && this.busData) {
            busLabel.textContent = this.busData.bus_number || `BUS-${this.busData.bus_id}`;
        }

        const stops = Array.isArray(this.busData?.route_stops) ? this.busData.route_stops : [];
        const firstStop = stops[0]?.name || "Start";
        const lastStop = stops[stops.length - 1]?.name || "End";

        const goingBtn = this.directionToggleGroup?.querySelector('button[data-direction="going"]');
        const comingBtn = this.directionToggleGroup?.querySelector('button[data-direction="coming"]');

        if (goingBtn && stops.length >= 2) {
            goingBtn.textContent = `Going (${firstStop} → ${lastStop})`;
        }
        if (comingBtn && stops.length >= 2) {
            comingBtn.textContent = `Coming (${lastStop} → ${firstStop})`;
        }

        this.updateDirectionUI();
    }

    updateDirectionUI() {
        const dirLabel = document.getElementById("DriverDirectionLabel");
        const stops = Array.isArray(this.busData?.route_stops) ? this.busData.route_stops : [];
        const firstStop = stops[0]?.name || "";
        const lastStop = stops[stops.length - 1]?.name || "";

        if (dirLabel) {
            if (stops.length >= 2) {
                dirLabel.textContent = this.direction === "going"
                    ? `GOING (${firstStop} → ${lastStop})`
                    : `COMING (${lastStop} → ${firstStop})`;
            } else {
                dirLabel.textContent = this.direction.toUpperCase();
            }
        }

        this.directionToggleGroup?.querySelectorAll("button[data-direction]").forEach((btn) => {
            const isActive = btn.dataset.direction === this.direction;
            btn.classList.toggle("bg-secondary", isActive);
            btn.classList.toggle("text-white", isActive);
            btn.classList.toggle("bg-transparent", !isActive);
            btn.classList.toggle("text-black", !isActive);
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
            direction: this.direction,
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
