import { Toast } from "../../utils/toast.js";
import { LoadIntersectionObserver } from "./intersectionObserver.js";

const { BASEURL } = window.CONFIG;

export const LoadProfile = () => {
    const container = document.getElementById("profile-container");
    if (!container) return;

    fetchProfileInfo();
    if (document.getElementById("saved-places-container")) {
        fetchSavedPlaces();
    }
    handlePasswordChange();
};

const escapeHtml = (value) => {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
};

const getInitials = (name) => {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "U";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const renderInfoTile = (iconClass, label, value) => /*html*/ `
    <div class="bgcolor-ternary border-gray rounded-xl p-3 flex items-center gap-3">
        <div class="h-9 w-9 rounded-full bg-white border-gray flex justify-center items-center color-secondary shrink-0">
            <i class="${iconClass}"></i>
        </div>
        <div class="flex flex-col min-w-0">
            <span class="color-gray text-xs">${escapeHtml(label)}</span>
            <span class="font-semibold text-black truncate">${escapeHtml(value || "N/A")}</span>
        </div>
    </div>
`;

const fetchProfileInfo = async () => {
    const infoGrid = document.getElementById("profile-info-grid");
    const roleBadge = document.getElementById("profile-role-badge");
    const avatarElem = document.getElementById("profile-avatar");
    const headerName = document.getElementById("profile-header-name");
    const headerEmail = document.getElementById("profile-header-email");
    if (!infoGrid) return;

    try {
        const res = await fetch(`${BASEURL}api/main.php?action=getProfile`, {
            method: "GET",
            headers: {
                Authorization: localStorage.getItem("jwtToken") || "",
            },
        });

        if (res.status === 401) {
            Toast("Session expired. Please sign in again.", "Error");
            return;
        }

        const data = await res.json();
        if (data.status !== 200 || !data.user) {
            Toast(data.message || "Failed to load profile.", "Error");
            return;
        }

        const user = data.user;
        if (roleBadge) {
            roleBadge.textContent = user.role || "user";
        }
        if (avatarElem) {
            avatarElem.textContent = getInitials(user.name);
        }
        if (headerName) {
            headerName.textContent = user.name || "User";
        }
        if (headerEmail) {
            headerEmail.textContent = user.email || "";
        }

        const joinedDate = user.created_at ? user.created_at.split(" ")[0] : "N/A";

        infoGrid.innerHTML = [
            renderInfoTile("fa-solid fa-envelope", "Email", user.email),
            renderInfoTile("fa-solid fa-phone", "Phone", user.phone),
            renderInfoTile("fa-solid fa-flag", "Nationality", user.nationality),
            renderInfoTile("fa-solid fa-globe", "Country", user.country),
            renderInfoTile("fa-solid fa-location-dot", "City", user.city),
            renderInfoTile("fa-regular fa-calendar", "Member Since", joinedDate),
        ].join("");
    } catch (err) {
        console.error("Failed to fetch profile:", err);
        Toast("Failed to load profile information.", "Error");
    }
};

const handlePasswordChange = () => {
    const form = document.getElementById("change-password-form");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const formData = new FormData(form);
        const oldPassword = (formData.get("old_password") || "").toString();
        const newPassword = (formData.get("new_password") || "").toString();
        const confirmPassword = (formData.get("confirm_password") || "").toString();

        if (!oldPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
            Toast("Don't leave any password fields empty.", "Error");
            return;
        }

        if (newPassword.length < 8) {
            Toast("New password must be at least 8 characters.", "Error");
            return;
        }

        if (newPassword !== confirmPassword) {
            Toast("New passwords do not match.", "Error");
            return;
        }

        if (oldPassword === newPassword) {
            Toast("New password must be different from old password.", "Error");
            return;
        }

        formData.append("action", "changePassword");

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
                Toast(data.message || "Password changed successfully.", "Success");
                form.reset();
            } else {
                Toast(data.message || "Failed to update password.", "Error");
            }
        } catch (err) {
            console.error("Password update failed:", err);
            Toast("Something went wrong.", "Error");
        }
    });
};

const fetchSavedPlaces = async () => {
    const container = document.getElementById("saved-places-container");
    const countElem = document.getElementById("saved-places-count");
    if (!container) return;

    try {
        const res = await fetch(`${BASEURL}api/main.php?action=getSavedPlaces`, {
            method: "GET",
            headers: {
                Authorization: localStorage.getItem("jwtToken") || "",
            },
        });

        const data = await res.json();
        if (data.status !== 200) {
            container.className = "flex";
            container.innerHTML = `
                <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray">
                    ${escapeHtml(data.message || "Failed to load saved places.")}
                </div>
            `;
            return;
        }

        const places = Array.isArray(data.saved_places) ? data.saved_places : [];
        if (countElem) {
            countElem.textContent = `${places.length} ${places.length === 1 ? "Place" : "Places"}`;
        }

        if (places.length === 0) {
            container.className = "flex";
            container.innerHTML = `
                <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray bg-white">
                    No saved places yet. Click the heart icon on places in Discover to save them here.
                </div>
            `;
            return;
        }

        container.className = "grid sm:grid-cols-1 md:grid-cols-3 gap-4";
        container.innerHTML = places.map((place) => renderSavedPlaceCard(place)).join("");

        attachUnsaveListeners(container);
        LoadIntersectionObserver();
    } catch (err) {
        console.error("Failed to fetch saved places:", err);
        container.className = "flex";
        container.innerHTML = `
            <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray">
                Failed to load saved places.
            </div>
        `;
    }
};

const renderSavedPlaceCard = (place) => {
    const images = Array.isArray(place.images) ? place.images : [];
    const cover = images.length > 0 ? `${BASEURL}${images[0]}` : "";

    return /*html*/ `
        <article class="w-full reveal card rounded-2xl overflow-hidden shadow-lg bg-white" data-location-id="${place.location_id}">
            <div class="relative">
                ${cover ? `<img src="${escapeHtml(cover)}" loading="lazy" alt="${escapeHtml(place.place_name)}" class="w-full object-cover" style="height:230px">` : `<div class="w-full bg-ternary" style="height:230px"></div>`}
                <div class="absolute inset-0 h-full w-full p-4">
                    <div class="flex justify-between items-center">
                        <div class="bg-white py-2 px-4 block text-xs font-bold rounded-full">
                            ${escapeHtml(place.place_category)}
                        </div>
                        <div class="bg-white p-2 text-lg font-bold rounded-full flex justify-center items-center fav-svg-container active cursor-pointer" title="Remove from saved">
                            <svg class="h-4 w-4" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <g transform="translate(0 -1028.4)">
                                    <path d="m7 1031.4c-1.5355 0-3.0784 0.5-4.25 1.7-2.3431 2.4-2.2788 6.1 0 8.5l9.25 9.8 9.25-9.8c2.279-2.4 2.343-6.1 0-8.5-2.343-2.3-6.157-2.3-8.5 0l-0.75 0.8-0.75-0.8c-1.172-1.2-2.7145-1.7-4.25-1.7z" />
                                </g>
                            </svg>
                        </div>
                    </div>
                </div>
            </div>
            <div class="w-full p-6">
                <div class="flex justify-between items-center">
                    <h3 class="font-semibold text-md color-black">${escapeHtml(place.place_name)}</h3>
                    <span class="font-medium text-xs color-gray">${escapeHtml(place.city_region)}</span>
                </div>
                <p class="text-xs color-gray font-medium my-4">${escapeHtml(place.short_pitch)}</p>
                <div class="w-full mb-4" style="border: 1px solid var(--border-gray);"></div>
                <div class="justify-between flex items-center">
                    <span class="border-gray flex items-center bg-white py-1 h-8 px-3 text-xs rounded-full text-black font-medium">
                        Entry: Rs ${escapeHtml(place.entry_fee ?? "0.00")}
                    </span>
                    <a class="border-gray text-white px-4 py-1 h-10 flex items-center text-sm rounded-full cursor-pointer no-underline font-medium active-category"
                        href="${BASEURL}pages/user/view-location.php?location_id=${encodeURIComponent(place.location_id)}">
                        Details
                    </a>
                </div>
            </div>
        </article>
    `;
};

const attachUnsaveListeners = (container) => {
    container.querySelectorAll(".fav-svg-container").forEach((button) => {
        button.addEventListener("click", async (event) => {
            const targetBtn = event.currentTarget;
            const article = targetBtn.closest("article");
            if (!article || targetBtn.dataset.loading === "true") return;

            targetBtn.dataset.loading = "true";
            const locationId = article.dataset.locationId;

            try {
                const formData = new FormData();
                formData.append("action", "toggleSavedPlace");
                formData.append("location_id", locationId);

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
                    await fetchSavedPlaces();
                } else {
                    Toast(data.message || "Failed to update saved place.", "Error");
                }
            } catch (err) {
                console.error("Failed to remove saved place:", err);
                Toast("Something went wrong.", "Error");
            } finally {
                delete targetBtn.dataset.loading;
            }
        });
    });
};
