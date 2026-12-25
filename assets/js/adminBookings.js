import { Toast } from "../../utils/toast.js";

const { BASEURL } = window.CONFIG;

export const LoadAdminBookings = () => {
    const page = document.getElementById("admin-bookings-page");
    if (!page) return;

    let allBookings = [];
    let activeFilter = "all";
    let dataTableInstance = null;

    const tableContainer = document.getElementById("admin-bookings-table-container");
    const filterBar = document.getElementById("admin-bookings-filters");

    const escapeHtml = (value) => {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case "completed":
                return `<span class="px-3 py-1 rounded-full text-xs font-bold uppercase bg-success-light text-success">Completed</span>`;
            case "picked_up":
                return `<span class="px-3 py-1 rounded-full text-xs font-bold uppercase bg-secondary-light color-secondary">Picked Up</span>`;
            case "accepted":
                return `<span class="px-3 py-1 rounded-full text-xs font-bold uppercase bg-success-light text-success">Accepted</span>`;
            case "pending":
                return `<span class="px-3 py-1 rounded-full text-xs font-bold uppercase bg-skin color-warm">Pending</span>`;
            case "cancelled":
                return `<span class="px-3 py-1 rounded-full text-xs font-bold uppercase bg-skin color-warm">Cancelled</span>`;
            case "rejected":
                return `<span class="px-3 py-1 rounded-full text-xs font-bold uppercase bg-secondary-25 color-secondary">Rejected</span>`;
            default:
                return `<span class="px-3 py-1 rounded-full text-xs font-bold uppercase bgcolor-ternary color-gray">${escapeHtml(status)}</span>`;
        }
    };

    const updateSummaryCounts = () => {
        const total = allBookings.length;
        const active = allBookings.filter((b) => ["pending", "accepted", "picked_up"].includes(b.booking_status)).length;
        const completed = allBookings.filter((b) => b.booking_status === "completed").length;
        const closed = allBookings.filter((b) => ["cancelled", "rejected"].includes(b.booking_status)).length;

        document.getElementById("admin-total-bookings").textContent = String(total);
        document.getElementById("admin-active-bookings").textContent = String(active);
        document.getElementById("admin-completed-bookings").textContent = String(completed);
        document.getElementById("admin-closed-bookings").textContent = String(closed);
    };

    const renderTable = () => {
        if (!tableContainer) return;

        const filtered = activeFilter === "all"
            ? allBookings
            : allBookings.filter((bk) => bk.booking_status === activeFilter);

        if (dataTableInstance) {
            dataTableInstance.destroy();
            dataTableInstance = null;
        }

        if (filtered.length === 0) {
            tableContainer.innerHTML = `
                <div class="p-12 text-center color-gray text-sm">
                    No bookings found for this filter.
                </div>
            `;
            return;
        }

        tableContainer.innerHTML = `
            <table id="admin-bookings-table" class="w-full border-collapse">
                <thead>
                    <tr class="border-b border-gray-200" style="background-color: #FAF8F3">
                        <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">ID & Date</th>
                        <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Passenger</th>
                        <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Bus & Driver</th>
                        <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Destination</th>
                        <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Pickup → Drop-off</th>
                        <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Fare</th>
                        <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        `;

        const tbody = document.querySelector("#admin-bookings-table tbody");

        filtered.forEach((bk) => {
            const tr = document.createElement("tr");
            tr.className = "border-b border-gray-100 hover:bg-[#fff1ea] transition-colors duration-150";

            const pickupName = bk.pickup_stop?.name || "N/A";
            const dropoffName = bk.dropoff_stop?.name || "N/A";
            const timingLine = bk.dropped_at
                ? `Dropped: ${bk.dropped_at}`
                : bk.picked_up_at
                    ? `Picked: ${bk.picked_up_at}`
                    : "Not boarded";

            tr.innerHTML = `
                <td class="px-4 py-3 text-xs">
                    <div class="font-bold text-black">#${bk.booking_id}</div>
                    <div class="color-gray">${escapeHtml(bk.booking_date || "")}</div>
                </td>
                <td class="px-4 py-3 text-xs">
                    <div class="font-semibold text-black">${escapeHtml(bk.passenger_name)}</div>
                    <div class="color-gray">${escapeHtml(bk.passenger_phone || bk.passenger_email || "")}</div>
                </td>
                <td class="px-4 py-3 text-xs">
                    <div class="font-semibold text-black">${escapeHtml(bk.bus_number)} (${escapeHtml(bk.route_name || "Route")})</div>
                    <div class="color-gray">Driver: ${escapeHtml(bk.driver_name)}</div>
                </td>
                <td class="px-4 py-3 text-xs">
                    <div class="font-semibold text-black">${escapeHtml(bk.place_name)}</div>
                    <div class="color-gray">${escapeHtml(bk.city_region || "")}</div>
                </td>
                <td class="px-4 py-3 text-xs">
                    <div class="font-medium text-black">${escapeHtml(pickupName)} → ${escapeHtml(dropoffName)}</div>
                    <div class="color-gray">${escapeHtml(timingLine)}</div>
                </td>
                <td class="px-4 py-3 text-xs font-bold text-black">
                    Rs ${escapeHtml(bk.fare ?? "0")}
                </td>
                <td class="px-4 py-3 text-xs">
                    ${getStatusBadge(bk.booking_status)}
                </td>
            `;

            tbody.appendChild(tr);
        });

        dataTableInstance = $("#admin-bookings-table").DataTable({
            pageLength: 10,
            lengthMenu: [10, 25, 50, 100],
            searching: true,
            ordering: true,
            responsive: true,
            order: [[0, "desc"]],
        });
    };

    const fetchAllBookings = async () => {
        try {
            const res = await fetch(`${BASEURL}api/main.php?action=getAllBookings`, {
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
                Toast(data.message || "Failed to load bookings history.", "Error");
                return;
            }

            allBookings = Array.isArray(data.bookings) ? data.bookings : [];
            updateSummaryCounts();
            renderTable();
        } catch (err) {
            console.error("Failed to fetch admin bookings:", err);
            Toast("Failed to load bookings history.", "Error");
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

        renderTable();
    });

    fetchAllBookings();
};
