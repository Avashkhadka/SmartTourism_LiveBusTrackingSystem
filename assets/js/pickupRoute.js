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
            Toast("Unauthorized. Please login again.", "Error");
            return;
        }

        const data = await res.json();
        if (data.status !== 200 || !data.booking) {
            Toast(data.message || "Booking not found.", "Error");
            return;
        }

        const booking = data.booking;
        if (booking.booking_status !== "accepted") {
            Toast(`Booking status is currently: ${booking.booking_status}`, "Error");
        }

        populateSummary(booking);
        bindCancelRide(booking.booking_id);
        bindCompleteRide(booking.booking_id);
        await renderWalkingMap(booking);
    } catch (err) {
        console.error("Failed to load pickup route:", err);
        Toast("Failed to load walking route.", "Error");
    }
};

const populateSummary = (booking) => {
    const pickupStop = booking.pickup_stop || {};
    const dropoffStop = booking.dropoff_stop || {};

    document.getElementById("pickup-booking-id").textContent = `Booking #${booking.booking_id}`;
    document.getElementById("pickup-stop-title").textContent = pickupStop.name || "Nearest Bus Stop";
    const otpElem = document.getElementById("pickup-ride-otp");
    if (otpElem) {
        otpElem.textContent = booking.ride_otp || "------";
    }
    document.getElementById("pickup-bus-number").textContent = booking.bus_number || "N/A";
    document.getElementById("pickup-route-name").textContent = booking.route_name || "N/A";
    document.getElementById("pickup-destination").textContent = booking.place_name || "N/A";
    document.getElementById("pickup-dropoff-stop").textContent = dropoffStop.name || "Destination Stop";
    document.getElementById("pickup-fare").textContent = `Rs ${booking.fare ?? "0"}`;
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

const bindCompleteRide = (bookingId) => {
    const form = document.getElementById("complete-ride-form");
    const codeInput = document.getElementById("dropoff-code-input");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const code = (codeInput?.value || "").trim();
        if (!code) {
            Toast("Please enter the drop-off code provided by your driver.", "Error");
            return;
        }

        const formData = new FormData();
        formData.append("action", "completeBooking");
        formData.append("booking_id", bookingId);
        formData.append("code", code);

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
                setTimeout(() => {
                    window.location.href = `${BASEURL}pages/user/booking.php`;
                }, 1000);
            } else {
                Toast(data.message || "Invalid drop-off code.", "Error");
            }
        } catch (err) {
            console.error("Failed to complete ride:", err);
            Toast("Something went wrong.", "Error");
        }
    });
};
