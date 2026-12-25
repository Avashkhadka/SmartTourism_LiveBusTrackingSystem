import { Card } from "../../components/card.js";
import { Toast } from "../../utils/toast.js";
import { calculateDistance } from "../../utils/calculateDistance.js";
import { LoadIntersectionObserver } from "./intersectionObserver.js";
import { getUserLocation } from "../../utils/getUserLocation.js";

const { BASEURL } = window.CONFIG;

const discoverContainer = document.getElementById("discover-container");
const discoverCardContainer = document.querySelector(
    ".discover_card_container"
);

const discoverState = {
    places: [],
    savedIds: new Set(),
    userCoords: null,
    category: "All",
    search: "",
    sortBy: "",
    currentPage: 1,
    perPage: 3,
};


export const loadDiscoverpage = () => {
    if (discoverContainer) {
        bindDiscoverFilters();
        bindPagination();
        bindFavoriteDelegation();
        fetchLocationData();
    }
};

const normalizeCategory = (value) => {
    const clean = String(value || "").trim().toLowerCase();
    if (clean === "temples") return "temple";
    if (clean === "lakes") return "lake";
    return clean;
};

const parseVibeText = (vibe) => {
    try {
        const arr = Array.isArray(vibe) ? vibe : JSON.parse(vibe || "[]");
        return Array.isArray(arr) ? arr.join(" ") : "";
    } catch {
        return String(vibe || "");
    }
};

const bindDiscoverFilters = () => {
    const searchBox = document.getElementById("search_box");
    const sortSelect = document.getElementById("search-select");
    const categoryContainer = document.getElementById("discover-category-filters");

    searchBox?.addEventListener("input", (e) => {
        discoverState.search = e.target.value.trim().toLowerCase();
        discoverState.currentPage = 1;
        renderFilteredLocations();
    });

    sortSelect?.addEventListener("change", (e) => {
        discoverState.sortBy = e.target.value;
        discoverState.currentPage = 1;
        renderFilteredLocations();
    });

    categoryContainer?.addEventListener("click", (e) => {
        const pill = e.target.closest(".search-category");
        if (!pill) return;

        discoverState.category = pill.textContent.trim();
        discoverState.currentPage = 1;

        categoryContainer.querySelectorAll(".search-category").forEach((el) => {
            el.classList.toggle("active-category", el === pill);
        });

        renderFilteredLocations();
    });
};

const bindPagination = () => {
    const paginationElem = document.getElementById("discover-pagination");
    if (!paginationElem) return;

    paginationElem.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-page]");
        if (!btn || btn.disabled) return;

        const targetPage = Number(btn.dataset.page);
        if (!Number.isFinite(targetPage) || targetPage === discoverState.currentPage) return;

        discoverState.currentPage = targetPage;
        renderFilteredLocations();
        discoverCardContainer?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
};

const bindFavoriteDelegation = () => {
    if (!discoverCardContainer) return;

    discoverCardContainer.addEventListener("click", async (event) => {
        const targetBtn = event.target.closest(".fav-svg-container");
        if (!targetBtn) return;

        const article = targetBtn.closest("article");
        if (!article || targetBtn.dataset.loading === "true") return;

        const locationId = article.dataset.locationId;
        targetBtn.dataset.loading = "true";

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

            if (res.status === 401) {
                Toast("Please login again to save places.", "Error");
                return;
            }

            const data = await res.json();
            if (data.status === 200) {
                const isSaved = Boolean(data.saved);
                targetBtn.classList.toggle("active", isSaved);
                if (isSaved) {
                    discoverState.savedIds.add(String(locationId));
                } else {
                    discoverState.savedIds.delete(String(locationId));
                }
                Toast(data.message, "Success");
            } else {
                Toast(data.message || "Failed to update saved place.", "Error");
            }
        } catch (err) {
            console.error("Failed to toggle saved place:", err);
            Toast("Something went wrong.", "Error");
        } finally {
            delete targetBtn.dataset.loading;
        }
    });
};

const renderFilteredLocations = () => {
    if (!discoverCardContainer) return;

    const selectedCat = normalizeCategory(discoverState.category);
    const query = discoverState.search;

    let filtered = discoverState.places.filter((location) => {
        if (location.distance >= 30) return false;

        if (selectedCat && selectedCat !== "all") {
            const locCat = normalizeCategory(location.place_category);
            if (locCat !== selectedCat) return false;
        }

        if (query) {
            const haystack = [
                location.place_name,
                location.place_category,
                location.short_pitch,
                location.city_region,
                location.nearest_landmark,
                parseVibeText(location.vibe),
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            if (!haystack.includes(query)) return false;
        }

        return true;
    });

    if (discoverState.sortBy === "Nearest First") {
        filtered = [...filtered].sort((a, b) => a.distance - b.distance);
    } else if (discoverState.sortBy === "Highest Rated") {
        filtered = [...filtered].sort((a, b) => {
            const ratingDiff = Number(b.average_rating || 0) - Number(a.average_rating || 0);
            if (ratingDiff !== 0) return ratingDiff;
            const reviewDiff = Number(b.total_reviews || 0) - Number(a.total_reviews || 0);
            if (reviewDiff !== 0) return reviewDiff;
            return a.distance - b.distance;
        });
    } else {
        // Default "Popular": highest review count & rating, then nearest
        filtered = [...filtered].sort((a, b) => {
            const reviewDiff = Number(b.total_reviews || 0) - Number(a.total_reviews || 0);
            if (reviewDiff !== 0) return reviewDiff;
            const ratingDiff = Number(b.average_rating || 0) - Number(a.average_rating || 0);
            if (ratingDiff !== 0) return ratingDiff;
            return a.distance - b.distance;
        });
    }

    const placesCountElem = document.getElementById("discover-places-count");
    if (placesCountElem) {
        placesCountElem.textContent = `${filtered.length} ${filtered.length === 1 ? "Place" : "Places"}`;
    }

    if (filtered.length === 0) {
        discoverCardContainer.style.display = "flex";
        discoverCardContainer.innerHTML = `
            <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray bg-white">
                No places match your filter.
            </div>
        `;
        renderPagination(0, 1);
        return;
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / discoverState.perPage));
    discoverState.currentPage = Math.min(Math.max(1, discoverState.currentPage), totalPages);
    const startIdx = (discoverState.currentPage - 1) * discoverState.perPage;
    const pageItems = filtered.slice(startIdx, startIdx + discoverState.perPage);

    discoverCardContainer.style.display = "grid";
    discoverCardContainer.innerHTML = pageItems
        .map((location) => {
            const isSaved = discoverState.savedIds.has(String(location.location_id));
            return Card(location, isSaved, discoverState.userCoords);
        })
        .join("");

    renderPagination(filtered.length, totalPages);
    LoadIntersectionObserver();
};

const renderPagination = (totalItems, totalPages) => {
    const paginationElem = document.getElementById("discover-pagination");
    if (!paginationElem) return;

    if (totalItems <= discoverState.perPage || totalPages <= 1) {
        paginationElem.innerHTML = "";
        return;
    }

    const current = discoverState.currentPage;
    const prevDisabled = current <= 1;
    const nextDisabled = current >= totalPages;

    let html = `
        <button
            type="button"
            data-page="${current - 1}"
            ${prevDisabled ? "disabled" : ""}
            class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold ${prevDisabled ? "opacity-50" : "cursor-pointer hover-bg-ternary"}">
            Prev
        </button>
    `;

    for (let page = 1; page <= totalPages; page++) {
        const isActive = page === current;
        html += `
            <button
                type="button"
                data-page="${page}"
                class="h-6 w-6 rounded-full text-xs font-bold cursor-pointer ${isActive ? "bg-secondary text-white border-none" : "bg-white text-black border-gray hover-bg-ternary"}">
                ${page}
            </button>
        `;
    }

    html += `
        <button
            type="button"
            data-page="${current + 1}"
            ${nextDisabled ? "disabled" : ""}
            class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold ${nextDisabled ? "opacity-50" : "cursor-pointer hover-bg-ternary"}">
            Next
        </button>
    `;

    paginationElem.innerHTML = html;
};

const fetchLocationData = async () => {
    if (!discoverCardContainer) return;

    discoverCardContainer.style.display = "flex";

    try {
        let locationData =
            JSON.parse(localStorage.getItem("locationData")) || [];
        let lastUpdatedTime = parseInt(sessionStorage.getItem("lastUpdatedTime")) || 0;
        let buff = parseInt((new Date().getTime() - lastUpdatedTime) / (1000 * 60));
        let isNewLocation = false;
        const missingRatingCache = Array.isArray(locationData) && locationData.some((item) => item.average_rating === undefined);
        if (locationData.length === 0 || buff >= 15 || missingRatingCache) {
            const res = await fetch(
                `${BASEURL}api/location.php/getlocation`,
                {
                    method: "GET",
                    headers: {
                        Authorization:
                            localStorage.getItem("jwtToken") || "",
                    },
                }
            );
            if (res.status === 401) {
                Toast(res.statusText, "Error");

                setTimeout(() => {
                    window.location.href = "../global/logout.php";
                }, 2000);

                return;
            }

            if (!res.ok) {
                Toast(res.statusText, "Error");
                return;
            }

            locationData = await res.json();

            localStorage.setItem(
                "locationData",
                JSON.stringify(locationData.location)
            );
            sessionStorage.setItem(
                "lastUpdatedTime",
                new Date().getTime()
            );
            isNewLocation = true;
        }

        const locations = Array.isArray(locationData)
            ? locationData
            : locationData.location || [];

        if (!locations.length) {
            discoverCardContainer.innerHTML = `
                <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray">
                    No locations found.
                </div>
            `;
            return;
        }

        try {
            const { latitude, longitude } = await getUserLocation();
            updateUserLocationBadge(latitude, longitude);

            const locationArr = locations
                .map((location) => ({
                    ...location,
                    distance: calculateDistance(
                        latitude,
                        longitude,
                        Number(location.latitude),
                        Number(location.longitude)
                    ),
                }))
                .sort((a, b) => a.distance - b.distance);

            if (isNewLocation) {
                localStorage.setItem(
                    "locationData",
                    JSON.stringify(locationArr)
                );
            }

            discoverState.userCoords = { latitude, longitude };
            discoverState.places = locationArr;
            discoverState.savedIds = await fetchSavedLocationIds();

            renderFilteredLocations();
        } catch (error) {
            discoverCardContainer.style.display = "flex";
            discoverCardContainer.innerHTML = `
                <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray">
                    Please allow permission to access your location...
                </div>
            `;
            console.error("Geolocation error:", error);
        }
    } catch (err) {
        discoverCardContainer.style.display = "flex";
        discoverCardContainer.innerHTML = `
            <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray">
                Failed to load data...
            </div>
        `;
        console.error(err);
    }
};

const fetchSavedLocationIds = async () => {
    try {
        const res = await fetch(`${BASEURL}api/main.php?action=getSavedPlaces`, {
            method: "GET",
            headers: {
                Authorization: localStorage.getItem("jwtToken") || "",
            },
        });

        if (!res.ok) return new Set();
        const data = await res.json();
        if (data.status !== 200 || !Array.isArray(data.saved_places)) {
            return new Set();
        }
        return new Set(data.saved_places.map((item) => String(item.location_id)));
    } catch (err) {
        console.error("Failed to fetch saved places:", err);
        return new Set();
    }
};

const updateUserLocationBadge = async (latitude, longitude) => {
    const locElem = document.getElementById("user-current-location");
    if (!locElem) return;

    const coordsText = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    locElem.innerHTML = `<i class="fa-solid fa-location-crosshairs color-secondary"></i><span></span>`;
    const textSpan = locElem.querySelector("span");
    textSpan.textContent = `Your Location: ${coordsText}`;

    try {
        const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}`
        );
        if (!res.ok) return;
        const geo = await res.json();
        const addr = geo?.address || {};
        const placeLabel = addr.suburb || addr.neighbourhood || addr.city || addr.town || addr.village || addr.county;
        if (placeLabel) {
            textSpan.textContent = `Your Location: ${placeLabel} (${coordsText})`;
        }
    } catch {
        // Keep coordinate display if reverse geocoding fails
    }
};
