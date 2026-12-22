import { Toast } from "../../utils/toast.js";

const { BASEURL } = window.CONFIG;

export const LoadDriverHistory = () => {
    const page = document.getElementById("driver-history-page");
    if (!page) return;

    let allHistory = [];
    let activeFilter = "all";

    const container = document.getElementById("driver-history-container");
    const countElem = document.getElementById("driver-history-count");
    const filterBar = document.getElementById("driver-history-filters");

    const escapeHtml = (value) => {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    };

    const renderHistory = () => {
        if (!container) return;

        const filtered = activeFilter === "all"
            ? allHistory
            : allHistory.filter((bk) => bk.booking_status === activeFilter);

        if (countElem) {
            countElem.textContent = `${filtered.length} ${filtered.length === 1 ? "Ride" : "Rides"}`;
        }

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="p-12 text-center color-gray border-gray bg-white rounded-2xl text-sm">
                    No rides found for this filter.
                </div>
            `;
            return;
        }

        container.innerHTML = filtered.map((bk) => {
            const pickupName = bk.pickup_stop?.name || "N/A";
            const dropoffName = bk.dropoff_stop?.name || bk.place_name || "N/A";
            const pickedAt = bk.picked_up_at || "Not picked up";
            const droppedAt = bk.dropped_at || "Not dropped off";

            let statusText = "Completed";
            let badgeClass = "bg-success-light text-success";
            let outcomeText = "Completed normally";

            if (bk.booking_status === "cancelled") {
                statusText = "Cancelled";
                badgeClass = "bg-skin color-warm";
                outcomeText = `Cancelled by Passenger (${escapeHtml(bk.passenger_name)})`;
            } else if (bk.booking_status === "rejected") {
                statusText = "Rejected";
                badgeClass = "bg-secondary-25 color-secondary";
                outcomeText = "Rejected by Driver";
            }

            return /*html*/`
                <div class="bg-white border-gray rounded-2xl p-5 flex flex-col gap-4 shadow-sm">
                    <div class="flex justify-between items-center flex-wrap gap-2">
                        <div class="flex items-center gap-2">
                            <span class="text-xs font-bold px-3 py-1 rounded-full uppercase ${badgeClass}">
                                ${statusText}
                            </span>
                            <span class="font-bold text-black text-base">${escapeHtml(bk.passenger_name)}</span>
                            <span class="text-xs color-gray">#${bk.booking_id} · ${escapeHtml(bk.passenger_phone)}</span>
                        </div>
                        <span class="text-base font-bold color-secondary">Rs ${escapeHtml(bk.fare ?? "0")}</span>
                    </div>

                    <div class="grid sm:grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div class="bgcolor-ternary border-gray rounded-xl p-3 flex flex-col gap-1">
                            <span class="color-gray">Picked Up Location & Time</span>
                            <span class="font-semibold text-black">${escapeHtml(pickupName)}</span>
                            <span class="color-gray">${escapeHtml(pickedAt)}</span>
                        </div>
                        <div class="bgcolor-ternary border-gray rounded-xl p-3 flex flex-col gap-1">
                            <span class="color-gray">Dropped Location & Time</span>
                            <span class="font-semibold text-black">${escapeHtml(dropoffName)} (${escapeHtml(bk.place_name)})</span>
                            <span class="color-gray">${escapeHtml(droppedAt)}</span>
                        </div>
                        <div class="bgcolor-ternary border-gray rounded-xl p-3 flex flex-col gap-1">
                            <span class="color-gray">Cancellation / Outcome</span>
                            <span class="font-semibold text-black">${outcomeText}</span>
                            <span class="color-gray">Booked: ${escapeHtml(bk.booking_date || "")}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join("");
    };

    const fetchHistory = async () => {
        try {
            const res = await fetch(`${BASEURL}api/main.php?action=getDriverBookings`, {
                method: "GET",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
            });

            if (res.status === 401) {
                Toast("Unauthorized. Please login again.", "Error");
                return;
            }

            const data = await res.json();
            if (data.status !== 200) {
                Toast(data.message || "Failed to load ride history.", "Error");
                return;
            }

            const bookings = Array.isArray(data.bookings) ? data.bookings : [];
            allHistory = bookings.filter((bk) =>
                ["completed", "cancelled", "rejected"].includes(bk.booking_status)
            );
            renderHistory();
        } catch (err) {
            console.error("Failed to fetch driver history:", err);
            Toast("Failed to load ride history.", "Error");
        }
    };

    filterBar?.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-filter]");
        if (!btn) return;
        activeFilter = btn.dataset.filter;

        filterBar.querySelectorAll("button[data-filter]").forEach((el) => {
            const isActive = el === btn;
            el.classList.toggle("active-category", isActive);
            el.classList.toggle("bg-white", !isActive);
            el.classList.toggle("text-black", !isActive);
        });

        renderHistory();
    });

    fetchHistory();
};
