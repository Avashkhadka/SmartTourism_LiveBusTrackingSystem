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

export const loadDiscoverpage = () => {
    if (discoverContainer) {
        fetchLocationData();
    }
};

const fetchLocationData = async () => {
    if (!discoverCardContainer) return;

    discoverCardContainer.style.display = "flex";

    try {
        let locationData =
            JSON.parse(localStorage.getItem("locationData")) || [];
        let lastUpdatedTime = parseInt(sessionStorage.getItem("lastUpdatedTime")) || 0;
        let buff = parseInt((new Date().getTime() - lastUpdatedTime) / (1000 * 60));
        let isNewLocation = false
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
            console.log(res)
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
            console.log(locationData)
            sessionStorage.setItem(
                "lastUpdatedTime",
                new Date().getTime()
            );
            isNewLocation = true
            console.log(isNewLocation)
        }


        const locations = Array.isArray(locationData)
            ? locationData
            : locationData.location || [];;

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
            try {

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

                const savedIds = await fetchSavedLocationIds();

                let html = "";
                let visibleCount = 0;

                locationArr.forEach((location) => {
                    if (location.distance >= 30) return;
                    visibleCount += 1;
                    const isSaved = savedIds.has(String(location.location_id));
                    html += Card(location, isSaved, { latitude, longitude });
                });

                const placesCountElem = document.getElementById("discover-places-count");
                if (placesCountElem) {
                    placesCountElem.textContent = `${visibleCount} ${visibleCount === 1 ? "Place" : "Places"}`;
                }

                discoverCardContainer.style.display = "grid";
                discoverCardContainer.innerHTML = html;


                // Add favorite listeners AFTER DOM is created
                const favButtons = document.querySelectorAll(
                    ".fav-svg-container"
                );

                favButtons.forEach((button) => {
                    button.addEventListener("click", async (event) => {
                        const targetBtn = event.currentTarget;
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
                                targetBtn.classList.toggle("active", Boolean(data.saved));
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
                });

                // Run AFTER cards are inserted
                LoadIntersectionObserver();
            } catch (error) {
                discoverCardContainer.style.display = "flex";

                discoverCardContainer.innerHTML = `
                    <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray">
                        Something went wrong
                    </div>
                `;

                console.error("Geolocation error:", error);
            }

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