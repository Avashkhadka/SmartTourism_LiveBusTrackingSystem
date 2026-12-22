import { calculateDistance } from "../../utils/calculateDistance.js";
import { Toast } from "../../utils/toast.js";

const { BASEURL } = window.CONFIG;

export const LoadPickupRoute = async () => {
    const container = document.getElementById("pickup-route-container");
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const bookingId = params.get("booking_id");

    if (!bookingId) {
        Toast("Booking ID missing.", "Error");
        window.location.href = `${BASEURL}pages/user/discover.php`;
        return;
    }

    try {
        const booking = await fetchBooking(bookingId);
        if (!booking) return;

        if (booking.booking_status === "completed") {
            Toast("This ride is already completed!", "Success");
            window.location.href = `${BASEURL}pages/user/booking.php`;
            return;
        }

        populateSummary(booking);
        updateStageUI(booking);
        bindCancelRide(booking.booking_id);
        bindPickupVerification(booking.booking_id);
        bindGenerateDropoffOtp(booking.booking_id);
        await renderWalkingMap(booking);

        const pollTimer = setInterval(async () => {
            const latest = await fetchBooking(bookingId, true);
            if (!latest) return;
            updateStageUI(latest);
            if (latest.booking_status === "completed") {
                clearInterval(pollTimer);
                Toast("Ride completed! Thank you for travelling with Khoja.", "Success");
                setTimeout(() => {
                    window.location.href = `${BASEURL}pages/user/booking.php`;
                }, 1200);
            }
        }, 3000);
    } catch (err) {
        console.error("Failed to load pickup route:", err);
        Toast("Failed to load walking route.", "Error");
    }
};

const fetchBooking = async (bookingId, silent = false) => {
    try {
        const res = await fetch(
            `${BASEURL}api/main.php?action=getBookingStatus&booking_id=${encodeURIComponent(bookingId)}`,
            {
                method: "GET",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
            }
        );

        if (res.status === 401) {
            if (!silent) Toast("Unauthorized. Please login again.", "Error");
            return null;
        }

        const data = await res.json();
        if (data.status !== 200 || !data.booking) {
            if (!silent) Toast(data.message || "Booking not found.", "Error");
            return null;
        }
        return data.booking;
    } catch (err) {
        console.error("Failed to fetch booking status:", err);
        return null;
    }
};

const populateSummary = (booking) => {
    const pickupStop = booking.pickup_stop || {};
    const dropoffStop = booking.dropoff_stop || {};

    document.getElementById("pickup-booking-id").textContent = `Booking #${booking.booking_id}`;
    document.getElementById("pickup-stop-title").textContent = pickupStop.name || "Nearest Bus Stop";
    document.getElementById("pickup-bus-number").textContent = booking.bus_number || "N/A";
    document.getElementById("pickup-route-name").textContent = booking.route_name || "N/A";
    document.getElementById("pickup-destination").textContent = booking.place_name || "N/A";
    document.getElementById("pickup-dropoff-stop").textContent = dropoffStop.name || "Destination Stop";
    document.getElementById("pickup-fare").textContent = `Rs ${booking.fare ?? "0"}`;
};

const updateStageUI = (booking) => {
    const statusBadge = document.getElementById("pickup-status-badge");
    const verifyForm = document.getElementById("verify-pickup-form");
    const dropoffSection = document.getElementById("dropoff-otp-section");
    const generateBtn = document.getElementById("generate-dropoff-otp-btn");
    const dropoffDisplayBox = document.getElementById("dropoff-otp-display-box");
    const dropoffCodeText = document.getElementById("user-dropoff-code-display");
    const cancelBtn = document.getElementById("cancel-ride-btn");

    if (booking.booking_status === "accepted") {
        if (statusBadge) statusBadge.textContent = "Booking Accepted — Waiting Pickup";
        if (verifyForm) verifyForm.style.display = "flex";
        if (dropoffSection) dropoffSection.style.display = "none";
        if (cancelBtn) cancelBtn.style.display = "flex";
    } else if (booking.booking_status === "picked_up") {
        if (statusBadge) statusBadge.textContent = "On Board — Picked Up";
        if (verifyForm) verifyForm.style.display = "none";
        if (dropoffSection) dropoffSection.style.display = "flex";
        if (cancelBtn) cancelBtn.style.display = "none";

        if (booking.dropoff_code) {
            if (generateBtn) generateBtn.style.display = "none";
            if (dropoffDisplayBox) dropoffDisplayBox.style.display = "flex";
            if (dropoffCodeText) dropoffCodeText.textContent = booking.dropoff_code;
        } else {
            if (generateBtn) generateBtn.style.display = "block";
            if (dropoffDisplayBox) dropoffDisplayBox.style.display = "none";
        }
    }
};

const renderWalkingMap = async (booking) => {
    const userCoord = booking.user_coordinate || {};
    const pickupStop = booking.pickup_stop || {};

    const userLat = parseFloat(userCoord.lat);
    const userLng = parseFloat(userCoord.lng);
    const stopLat = parseFloat(pickupStop.lat);
    const stopLng = parseFloat(pickupStop.lng);

    if (!Number.isFinite(userLat) || !Number.isFinite(userLng) || !Number.isFinite(stopLat) || !Number.isFinite(stopLng)) {
        Toast("Invalid coordinates for walking path.", "Error");
        return;
    }

    const map = L.map("pickupWalkMap").setView([userLat, userLng], 15);

    L.tileLayer("https://tiles.stadiamaps.com/tiles/outdoors/{z}/{x}/{y}{r}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const userIcon = L.divIcon({
        className: "user-location-marker",
        html: `<div class="user-location-dot"><i class="fa-regular fa-circle-dot fa-beat" style="color: #4285f4;"></i></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
    });

    const stopIcon = L.divIcon({
        className: "route-marker",
        html: `<div class="w-8 h-8 rounded-full bg-white flex justify-center items-center shadow"><div class="w-6 h-6 rounded-full bg-secondary flex justify-center items-center text-white text-xs"><i class="fa-solid fa-bus"></i></div></div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
    });

    L.marker([userLat, userLng], { icon: userIcon })
        .addTo(map)
        .bindPopup("Your Current Location")
        .openPopup();

    L.marker([stopLat, stopLng], { icon: stopIcon })
        .addTo(map)
        .bindPopup(`Pickup Stop: ${pickupStop.name || "Bus Stop"}`);

    let walkingLayer = null;
    let walkDistKm = calculateDistance(userLat, userLng, stopLat, stopLng);
    let walkMinutes = Math.max(1, Math.round((walkDistKm / 5) * 60));

    try {
        const osrmUrl = `https://router.project-osrm.org/route/v1/foot/${userLng},${userLat};${stopLng},${stopLat}?overview=full&geometries=geojson`;
        const routeRes = await fetch(osrmUrl);
        if (routeRes.ok) {
            const routeData = await routeRes.json();
            const route = routeData?.routes?.[0];
            if (route?.geometry?.coordinates?.length) {
                const latLngs = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
                walkingLayer = L.polyline(latLngs, {
                    color: "#ff5a1f",
                    weight: 5,
                    dashArray: "8, 8",
                }).addTo(map);
                walkDistKm = route.distance / 1000;
                walkMinutes = Math.max(1, Math.round(route.duration / 60));
            }
        }
    } catch (err) {
        console.warn("OSRM walking route unavailable, using direct path fallback:", err);
    }

    if (!walkingLayer) {
        walkingLayer = L.polyline(
            [
                [userLat, userLng],
                [stopLat, stopLng],
            ],
            {
                color: "#ff5a1f",
                weight: 5,
                dashArray: "8, 8",
            }
        ).addTo(map);
    }

    document.getElementById("walk-distance").textContent = `${walkDistKm.toFixed(2)} km`;
    document.getElementById("walk-duration").textContent = `${walkMinutes} min`;

    map.fitBounds(walkingLayer.getBounds(), { padding: [45, 45] });
};

const bindCancelRide = (bookingId) => {
    const cancelBtn = document.getElementById("cancel-ride-btn");
    if (!cancelBtn) return;

    cancelBtn.addEventListener("click", async () => {
        if (cancelBtn.disabled) return;
        cancelBtn.disabled = true;

        try {
            const formData = new FormData();
            formData.append("action", "cancelBooking");
            formData.append("booking_id", bookingId);

            const res = await fetch(`${BASEURL}api/main.php`, {
                method: "POST",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
                body: formData,
            });

            if (res.status === 401) {
                Toast("Unauthorized. Please login again.", "Error");
                cancelBtn.disabled = false;
                return;
            }

            const data = await res.json();
            if (data.status === 200) {
                Toast(data.message || "Ride cancelled successfully.", "Success");
                setTimeout(() => {
                    window.location.href = `${BASEURL}pages/user/discover.php`;
                }, 1000);
            } else {
                Toast(data.message || "Failed to cancel ride.", "Error");
                cancelBtn.disabled = false;
            }
        } catch (err) {
            console.error("Failed to cancel ride:", err);
            Toast("Something went wrong.", "Error");
            cancelBtn.disabled = false;
        }
    });
};

const bindPickupVerification = (bookingId) => {
    const form = document.getElementById("verify-pickup-form");
    const otpInput = document.getElementById("pickup-otp-input");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const otp = (otpInput?.value || "").trim();
        if (!otp) {
            Toast("Please enter the pickup OTP shown by your driver.", "Error");
            return;
        }

        const formData = new FormData();
        formData.append("action", "verifyPickupOtp");
        formData.append("booking_id", bookingId);
        formData.append("otp", otp);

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
                Toast(data.message || "Pickup verified!", "Success");
                updateStageUI({ booking_status: "picked_up", dropoff_code: null });
            } else {
                Toast(data.message || "Invalid pickup OTP.", "Error");
            }
        } catch (err) {
            console.error("Failed to verify pickup OTP:", err);
            Toast("Something went wrong.", "Error");
        }
    });
};

const bindGenerateDropoffOtp = (bookingId) => {
    const btn = document.getElementById("generate-dropoff-otp-btn");
    if (!btn) return;

    btn.addEventListener("click", async () => {
        if (btn.disabled) return;
        btn.disabled = true;

        const formData = new FormData();
        formData.append("action", "requestDropoffOtp");
        formData.append("booking_id", bookingId);

        try {
            const res = await fetch(`${BASEURL}api/main.php`, {
                method: "POST",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
                body: formData,
            });

            const data = await res.json();
            if (data.status === 200 && data.dropoff_code) {
                Toast(data.message || "Drop-off OTP generated!", "Success");
                updateStageUI({
                    booking_status: "picked_up",
                    dropoff_code: data.dropoff_code,
                });
            } else {
                Toast(data.message || "Failed to generate drop-off OTP.", "Error");
                btn.disabled = false;
            }
        } catch (err) {
            console.error("Failed to generate drop-off OTP:", err);
            Toast("Something went wrong.", "Error");
            btn.disabled = false;
        }
    });
};
