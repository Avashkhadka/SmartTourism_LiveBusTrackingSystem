import { Toast } from "../../utils/toast.js";

const { BASEURL } = window.CONFIG;

export const LoadBookingHistory = () => {
    const container = document.getElementById("user-bookings-container");
    if (!container) return;

    fetchUserBookings();
    bindBookingActions(container);
    setInterval(fetchUserBookings, 5000);
};

const escapeHtml = (value) => {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
};

const fetchUserBookings = async () => {
    const activeContainer = document.getElementById("active-bookings-container");
    const pastContainer = document.getElementById("past-bookings-container");
    if (!activeContainer || !pastContainer) return;

    try {
        const res = await fetch(`${BASEURL}api/main.php?action=getUserBookings`, {
            method: "GET",
            headers: {
                Authorization: localStorage.getItem("jwtToken") || "",
            },
        });

        if (res.status === 401) {
            Toast("Session expired. Please login again.", "Error");
            return;
        }

        const data = await res.json();
        if (data.status !== 200) {
            Toast(data.message || "Failed to load bookings.", "Error");
            return;
        }

        const bookings = Array.isArray(data.bookings) ? data.bookings : [];
        const currentBookings = bookings.filter((b) =>
            ["accepted", "picked_up", "pending"].includes(b.booking_status)
        );
        const pastBookings = bookings.filter((b) =>
            !["accepted", "picked_up", "pending"].includes(b.booking_status)
        );

        renderActiveBookings(activeContainer, currentBookings);
        renderPastBookings(pastContainer, pastBookings);
    } catch (err) {
        console.error("Failed to fetch booking history:", err);
    }
};

const renderActiveBookings = (container, bookings) => {
    const countElem = document.getElementById("active-bookings-count");
    if (countElem) {
        countElem.textContent = `${bookings.length} Active`;
    }

    if (bookings.length === 0) {
        container.className = "flex";
        container.innerHTML = `
            <div class="w-full p-12 text-black rounded-2xl text-sm text-center border-gray bg-white">
                No active or pending bookings right now.
            </div>
        `;
        return;
    }

    container.className = "grid sm:grid-cols-1 md:grid-cols-2 gap-4";
    container.innerHTML = bookings.map((bk) => {
        const isAccepted = bk.booking_status === "accepted";
        const isPickedUp = bk.booking_status === "picked_up";
        const isActive = isAccepted || isPickedUp;
        const pickupUrl = `${BASEURL}pages/user/pickup_route.php?booking_id=${encodeURIComponent(bk.booking_id)}`;
        const pickupStop = bk.pickup_stop?.name || "Nearest Bus Stop";
        const dropoffStop = bk.dropoff_stop?.name || "Destination Stop";
        const dateStr = bk.booking_date ? bk.booking_date.split(" ")[0] : "";

        const statusBadge = isPickedUp
            ? `<span class="text-xs font-bold px-3 py-1 rounded-full bg-success-light text-success uppercase">On Board</span>`
            : isAccepted
                ? `<span class="text-xs font-bold px-3 py-1 rounded-full bg-success-light text-success uppercase">Active Ride</span>`
                : `<span class="text-xs font-bold px-3 py-1 rounded-full bg-skin color-warm uppercase">Pending Driver</span>`;

        return /*html*/`
            <article
                class="bg-white border-gray rounded-2xl p-5 shadow-sm flex flex-col gap-4 ${isActive ? "cursor-pointer nav-link-item-hover active-booking-card" : ""}"
                ${isActive ? `data-pickup-url="${escapeHtml(pickupUrl)}"` : ""}
            >
                <div class="flex justify-between items-start gap-2">
                    <div class="flex flex-col gap-1">
                        <div class="flex items-center gap-2">
                            ${statusBadge}
                            <span class="text-xs color-gray">#${bk.booking_id}</span>
                        </div>
                        <h3 class="text-lg font-bold text-black mt-1">${escapeHtml(bk.place_name)}</h3>
                        <span class="text-xs color-gray">${escapeHtml(bk.route_name || "Bus Route")} · Bus ${escapeHtml(bk.bus_number)}</span>
                    </div>
                    <div class="text-right flex flex-col gap-1">
                        <span class="text-base font-bold color-secondary">Rs ${escapeHtml(bk.fare ?? "0")}</span>
                        <span class="text-xs color-gray">${escapeHtml(dateStr)}</span>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-3 text-xs">
                    <div class="bgcolor-ternary border-gray rounded-xl p-3 flex flex-col gap-1">
                        <span class="color-gray">Pickup Stop</span>
                        <span class="font-semibold text-black">${escapeHtml(pickupStop)}</span>
                    </div>
                    <div class="bgcolor-ternary border-gray rounded-xl p-3 flex flex-col gap-1">
                        <span class="color-gray">Exit Stop</span>
                        <span class="font-semibold text-black">${escapeHtml(dropoffStop)}</span>
                    </div>
                </div>

                ${isPickedUp && bk.dropoff_code ? `
                    <div class="bg-secondary-light border-gray rounded-xl px-4 py-2 flex justify-between items-center text-xs">
                        <span class="color-gray font-medium">Drop-off OTP (Share with Driver)</span>
                        <span class="font-bold text-sm color-secondary">${escapeHtml(bk.dropoff_code)}</span>
                    </div>
                ` : ""}

                <div class="flex justify-between items-center gap-2 pt-2 border-t-gray">
                    <span class="text-xs color-gray">
                        Driver: <strong class="text-black">${escapeHtml(bk.driver_name)}</strong> (${escapeHtml(bk.driver_phone)})
                    </span>
                    <div class="flex items-center gap-2">
                        ${isActive ? `
                            <a href="${escapeHtml(pickupUrl)}"
                                class="px-4 py-2 rounded-full bg-secondary text-white text-xs font-semibold no-underline">
                                ${isPickedUp ? "Manage Drop-off" : "Open Walking Map"} <i class="fa-solid fa-arrow-right"></i>
                            </a>
                        ` : ""}
                        ${!isPickedUp ? `
                            <button
                                type="button"
                                data-cancel-booking-id="${bk.booking_id}"
                                class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold cursor-pointer hover-bg-ternary">
                                Cancel Ride
                            </button>
                        ` : ""}
                    </div>
                </div>
            </article>
        `;
    }).join("");
};

const renderPastBookings = (container, bookings) => {
    const countElem = document.getElementById("past-bookings-count");
    if (countElem) {
        countElem.textContent = `${bookings.length} Past`;
    }

    if (bookings.length === 0) {
        container.className = "flex";
        container.innerHTML = `
            <div class="w-full p-12 text-black rounded-2xl text-sm text-center border-gray bg-white">
                No past bookings yet.
            </div>
        `;
        return;
    }

    container.className = "grid sm:grid-cols-1 md:grid-cols-3 gap-4";
    container.innerHTML = bookings.map((bk) => {
        const pickupStop = bk.pickup_stop?.name || "Pickup Stop";
        const dropoffStop = bk.dropoff_stop?.name || "Exit Stop";
        const dateStr = bk.booking_date ? bk.booking_date.split(" ")[0] : "";
        const isCancelled = bk.booking_status === "cancelled";
        const isCompleted = bk.booking_status === "completed";

        const badgeClass = isCompleted
            ? "bg-success-light text-success"
            : isCancelled
                ? "bg-skin color-warm"
                : "bg-secondary-25 color-secondary";

        return /*html*/`
            <article class="bg-white border-gray rounded-2xl p-5 shadow-sm flex flex-col gap-3">
                <div class="flex justify-between items-center">
                    <span class="text-xs font-bold px-3 py-1 rounded-full uppercase ${badgeClass}">
                        ${escapeHtml(bk.booking_status)}
                    </span>
                    <span class="text-xs color-gray">${escapeHtml(dateStr)}</span>
                </div>

                <div>
                    <h3 class="text-base font-bold text-black">${escapeHtml(bk.place_name)}</h3>
                    <span class="text-xs color-gray">${escapeHtml(bk.route_name || "Route")} · Bus ${escapeHtml(bk.bus_number)}</span>
                </div>

                <div class="bgcolor-ternary border-gray rounded-xl p-3 text-xs flex flex-col gap-1">
                    <div><span class="color-gray">Pickup:</span> <span class="font-semibold text-black">${escapeHtml(pickupStop)}</span></div>
                    <div><span class="color-gray">Exit:</span> <span class="font-semibold text-black">${escapeHtml(dropoffStop)}</span></div>
                </div>

                <div class="flex justify-between items-center text-xs pt-2 border-t-gray">
                    <span class="color-gray">Booking #${bk.booking_id}</span>
                    <span class="font-bold text-black">Rs ${escapeHtml(bk.fare ?? "0")}</span>
                </div>
            </article>
        `;
    }).join("");
};

const bindBookingActions = (container) => {
    container.addEventListener("click", async (e) => {
        const cancelBtn = e.target.closest("button[data-cancel-booking-id]");
        if (cancelBtn) {
            e.stopPropagation();
            const bookingId = cancelBtn.dataset.cancelBookingId;
            if (!bookingId || cancelBtn.disabled) return;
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

                const data = await res.json();
                if (data.status === 200) {
                    Toast(data.message || "Ride cancelled.", "Success");
                    await fetchUserBookings();
                } else {
                    Toast(data.message || "Could not cancel ride.", "Error");
                    cancelBtn.disabled = false;
                }
            } catch (err) {
                console.error("Failed to cancel booking:", err);
                Toast("Something went wrong.", "Error");
                cancelBtn.disabled = false;
            }
            return;
        }

        if (e.target.closest("a, button")) return;

        const activeCard = e.target.closest(".active-booking-card[data-pickup-url]");
        if (activeCard) {
            window.location.href = activeCard.dataset.pickupUrl;
        }
    });
};
