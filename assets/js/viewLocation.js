import { Card } from "../../components/card.js";
import { Toast } from "../../utils/toast.js";
import { calculateDistance } from "../../utils/calculateDistance.js";
import { getUserLocation } from "../../utils/getUserLocation.js";

const { BASEURL } = window.CONFIG;

export const HandleViewLocation = async () => {
    const view_page_container = document.getElementById("view_page_container");
    if (!view_page_container) return;

    const locationTitle = document.getElementById("placeName-head-title");
    const locationHeadingTitle = document.querySelector(".location-heading-title");
    const categoryHead = document.querySelectorAll(".category-head");
    const totalDistance = document.querySelector(".totalDistance");
    const locationDescription = document.querySelector("#location-description");
    const busEstfair = document.querySelector("#busEstfair");
    const busETA = document.querySelector("#busETA");
    const near_this_place = document.querySelector("#near_this_place");
    const coverImage = document.querySelector("#coverImage");
    const bookNowAnchor = document.querySelector("#bookNowAnchor");
    const busEstEntryFee = document.querySelector("#busEstEntryFeevl");

    const params = new URLSearchParams(window.location.search);
    const location_id = parseInt(params.get("location_id"), 10);

    if (!location_id) {
        window.location.href = `${BASEURL}pages/user/discover.php`;
        return;
    }

    try {
        const cachedRaw = JSON.parse(localStorage.getItem("locationData") || "[]");
        const cachedLocations = Array.isArray(cachedRaw)
            ? cachedRaw
            : cachedRaw.location || [];

        const dbLocation = await fetchLocationById(location_id);
        const cachedMatch = cachedLocations.find((el) => Number(el.location_id) === location_id);
        const thisLocation = dbLocation || cachedMatch;

        if (!thisLocation) {
            Toast("Location not found.", "Error");
            window.location.href = `${BASEURL}pages/user/discover.php`;
            return;
        }

        const urlUserLat = parseFloat(params.get("user_lat"));
        const urlUserLng = parseFloat(params.get("user_lng"));
        let userCoords = Number.isFinite(urlUserLat) && Number.isFinite(urlUserLng)
            ? { latitude: urlUserLat, longitude: urlUserLng }
            : null;

        if (!userCoords) {
            try {
                userCoords = await getUserLocation();
            } catch {
                userCoords = null;
            }
        }

        let distanceKm = Number.isFinite(Number(cachedMatch?.distance))
            ? Number(cachedMatch.distance)
            : null;

        if (userCoords) {
            distanceKm = calculateDistance(
                userCoords.latitude,
                userCoords.longitude,
                Number(thisLocation.latitude),
                Number(thisLocation.longitude)
            );
        } else if (distanceKm === null) {
            distanceKm = 0;
        }

        locationTitle.innerText = thisLocation.place_name;
        locationHeadingTitle.innerText = thisLocation.place_name;
        categoryHead.forEach((element) => {
            if (element.classList.contains("head")) {
                element.innerText = thisLocation.place_category;
            } else {
                element.innerText = (thisLocation.place_category || "").toUpperCase();
            }
        });

        let images = [];
        try {
            images = Array.isArray(thisLocation.images)
                ? thisLocation.images
                : JSON.parse(thisLocation.images || "[]");
        } catch {
            images = [];
        }
        images = Array.isArray(images) ? images.filter(Boolean) : [];

        initGallery(images, thisLocation.place_name, coverImage);

        totalDistance.innerHTML = `<i class="fa-solid fa-map-pin" style="color: rgb(255, 0, 0);"></i> ${distanceKm.toFixed(2)} Km away`;
        locationDescription.textContent = thisLocation.short_pitch || "";

        const rawFee = String(thisLocation.entry_fee ?? "0");
        const entryFee = parseFloat(rawFee) === 0
            ? "Free"
            : `${rawFee.split(".")[0]} Rs`;

        const estimatedFare = parseInt(distanceKm < 5 ? "25" : String(5 * distanceKm), 10);
        const eta = Math.round((distanceKm / 20) * 60);

        busEstEntryFee.innerHTML = entryFee;
        busEstfair.innerText = `Rs ${estimatedFare}`;
        busETA.innerText = `${eta} min`;

        const how_to_reach = (thisLocation.how_to_reach || "")
            .toLowerCase()
            .split(/\s*\+\s*|\s+/)
            .filter(Boolean)
            .join("_");

        const userLocationQuery = userCoords
            ? `&user_lat=${encodeURIComponent(userCoords.latitude)}&user_lng=${encodeURIComponent(userCoords.longitude)}`
            : "";

        bookNowAnchor.href =
            `${BASEURL}pages/user/book_seat.php` +
            `?location_id=${thisLocation.location_id}` +
            `&lat=${thisLocation.latitude}` +
            `&lng=${thisLocation.longitude}` +
            `&eta=${eta}` +
            `&est_fare=${estimatedFare}` +
            `&entry_fee=${entryFee}` +
            `&how_to_reach=${how_to_reach}` +
            userLocationQuery;

        const map = L.map("map").setView([thisLocation.latitude, thisLocation.longitude], 13);

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).addTo(map);

        const coverImgHtml = images.length > 0
            ? `<img src="${BASEURL}${escapeHtml(images[0])}" alt="${escapeHtml(thisLocation.place_name)}" style="width:140px;height:80px;object-fit:cover;border-radius:8px;margin-bottom:4px;">`
            : "";

        const marker = L.marker([thisLocation.latitude, thisLocation.longitude]).addTo(map);
        marker.bindPopup(`
            <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
                ${coverImgHtml}
                <strong>${escapeHtml(thisLocation.place_name)}</strong>
            </div>
        `).openPopup();

        if (userCoords) {
            const userIcon = L.divIcon({
                className: "user-location-marker",
                html: `<div class="user-location-dot"><i class="fa-regular fa-circle-dot fa-beat" style="color: #4285f4;"></i></div>`,
                iconSize: [24, 24],
                iconAnchor: [12, 12],
            });

            const userMarker = L.marker([userCoords.latitude, userCoords.longitude], {
                icon: userIcon,
            }).addTo(map);
            userMarker.bindPopup("<strong>Your Current Location</strong>");

            map.fitBounds(
                L.latLngBounds([
                    [Number(thisLocation.latitude), Number(thisLocation.longitude)],
                    [userCoords.latitude, userCoords.longitude],
                ]),
                { padding: [45, 45] }
            );
        }

        const allLocations = cachedLocations.length > 0
            ? cachedLocations
            : await fetchAllLocationsFallback();

        const nearThisLocationArray = allLocations
            .filter((el) => Number(el.location_id) !== Number(thisLocation.location_id))
            .map((el) => {
                const distance = calculateDistance(
                    Number(thisLocation.latitude),
                    Number(thisLocation.longitude),
                    Number(el.latitude),
                    Number(el.longitude)
                );
                return { ...el, distance };
            })
            .sort((a, b) => a.distance - b.distance)
            .slice(0, 3);

        near_this_place.innerHTML = nearThisLocationArray
            .map((el) => Card(el, false, userCoords))
            .join("");

        initLocationReviews(thisLocation.location_id);
    } catch (err) {
        console.error(err);
    }
};

const fetchLocationById = async (locationId) => {
    try {
        const res = await fetch(
            `${BASEURL}api/location.php/getlocationbyid?location_id=${encodeURIComponent(locationId)}`,
            {
                method: "GET",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
            }
        );

        if (!res.ok) return null;
        const data = await res.json();
        return data.location || null;
    } catch (err) {
        console.error("Failed to fetch location from database:", err);
        return null;
    }
};

const fetchAllLocationsFallback = async () => {
    try {
        const res = await fetch(`${BASEURL}api/location.php/getlocation`, {
            method: "GET",
            headers: {
                Authorization: localStorage.getItem("jwtToken") || "",
            },
        });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data.location) ? data.location : [];
    } catch {
        return [];
    }
};

const initGallery = (images, placeName, coverImage) => {
    const secondaryContainer = document.getElementById("secondary-images-container");
    const currentIndexElem = document.getElementById("current-image-index");
    const totalCountElem = document.getElementById("total-image-count");
    const prevBtn = document.getElementById("prev-image-btn");
    const nextBtn = document.getElementById("next-image-btn");

    if (!secondaryContainer) return;

    if (images.length === 0) {
        secondaryContainer.innerHTML = "";
        if (currentIndexElem) currentIndexElem.textContent = "00";
        if (totalCountElem) totalCountElem.textContent = "00";
        return;
    }

    let currentIndex = 0;

    secondaryContainer.innerHTML = "";
    images.forEach((imgPath, index) => {
        const thumb = document.createElement("img");
        thumb.src = `${BASEURL}${imgPath}`;
        thumb.alt = `${placeName} photo ${index + 1}`;
        thumb.dataset.index = String(index);
        thumb.loading = "lazy";
        secondaryContainer.appendChild(thumb);
    });

    const thumbs = Array.from(secondaryContainer.querySelectorAll("img"));

    const showImage = (index) => {
        currentIndex = (index + images.length) % images.length;

        if (coverImage) {
            coverImage.src = `${BASEURL}${images[currentIndex]}`;
            coverImage.alt = `${placeName} photo ${currentIndex + 1}`;
        }

        if (currentIndexElem) {
            currentIndexElem.textContent = String(currentIndex + 1).padStart(2, "0");
        }
        if (totalCountElem) {
            totalCountElem.textContent = String(images.length).padStart(2, "0");
        }

        thumbs.forEach((thumb, idx) => {
            const isActive = idx === currentIndex;
            thumb.classList.toggle("active-thumb", isActive);
            if (isActive) {
                thumb.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }
        });
    };

    secondaryContainer.addEventListener("click", (e) => {
        const thumb = e.target.closest("img[data-index]");
        if (!thumb) return;
        showImage(Number(thumb.dataset.index));
    });

    nextBtn?.addEventListener("click", () => {
        showImage(currentIndex + 1);
    });

    prevBtn?.addEventListener("click", () => {
        showImage(currentIndex - 1);
    });

    showImage(0);
};

const escapeHtml = (value) => {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
};

const initLocationReviews = (locationId) => {
    const form = document.getElementById("location-review-form");
    const starPicker = document.getElementById("review-star-picker");
    const ratingInput = document.getElementById("review-rating-input");
    const commentInput = document.getElementById("review-comment");

    const updateStarColors = (selectedRating) => {
        if (!starPicker) return;
        starPicker.querySelectorAll(".review-star").forEach((star) => {
            const val = Number(star.dataset.rating);
            star.style.color = val <= selectedRating ? "#f59e0b" : "#d1d5db";
        });
    };

    if (starPicker && ratingInput) {
        updateStarColors(Number(ratingInput.value || 5));
        starPicker.addEventListener("click", (e) => {
            const star = e.target.closest(".review-star");
            if (!star) return;
            const rating = Number(star.dataset.rating);
            ratingInput.value = String(rating);
            updateStarColors(rating);
        });
    }

    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const rating = Number(ratingInput?.value || 0);
            const comment = (commentInput?.value || "").trim();

            if (rating < 1 || rating > 5) {
                Toast("Please select a rating between 1 and 5.", "Error");
                return;
            }
            if (!comment) {
                Toast("Please write a review comment.", "Error");
                return;
            }

            const formData = new FormData();
            formData.append("action", "addLocationReview");
            formData.append("location_id", locationId);
            formData.append("rating", String(rating));
            formData.append("comment", comment);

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
                    Toast(data.message || "Review submitted.", "Success");
                    if (commentInput) commentInput.value = "";
                    if (ratingInput) ratingInput.value = "5";
                    updateStarColors(5);
                    await fetchLocationReviews(locationId);
                } else {
                    Toast(data.message || "Failed to post review.", "Error");
                }
            } catch (err) {
                console.error("Failed to post review:", err);
                Toast("Something went wrong.", "Error");
            }
        });
    }

    fetchLocationReviews(locationId);
};

const fetchLocationReviews = async (locationId) => {
    const listElem = document.getElementById("location-reviews-list");
    const avgBadge = document.getElementById("reviews-avg-badge");
    const ratingSummary = document.getElementById("location-rating-summary");
    if (!listElem) return;

    try {
        const res = await fetch(
            `${BASEURL}api/main.php?action=getLocationReviews&location_id=${encodeURIComponent(locationId)}`,
            {
                method: "GET",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
            }
        );

        const data = await res.json();
        if (data.status !== 200) {
            listElem.innerHTML = `<div class="p-6 text-center color-gray border-gray rounded-xl text-sm">Failed to load reviews.</div>`;
            return;
        }

        const reviews = Array.isArray(data.reviews) ? data.reviews : [];
        const avg = data.average_rating || 0;
        const total = data.total_reviews || 0;

        if (avgBadge) {
            avgBadge.textContent = total > 0
                ? `★ ${avg} (${total} ${total === 1 ? "review" : "reviews"})`
                : "No reviews yet";
        }
        if (ratingSummary) {
            ratingSummary.innerHTML = total > 0
                ? `<i class="fa-solid fa-star" style="color: #f59e0b;"></i> ${avg} (${total})`
                : `<i class="fa-solid fa-star" style="color: #f59e0b;"></i> No reviews yet`;
        }

        if (reviews.length === 0) {
            listElem.innerHTML = `
                <div class="p-6 text-center color-gray border-gray rounded-xl text-sm">
                    No reviews yet. Be the first to review this place!
                </div>
            `;
            return;
        }

        listElem.innerHTML = reviews.map((rv) => {
            const ratingNum = Math.max(1, Math.min(5, Number(rv.rating) || 0));
            const starsHtml = Array.from({ length: 5 }, (_, idx) =>
                `<i class="fa-solid fa-star" style="color: ${idx < ratingNum ? "#f59e0b" : "#d1d5db"}; font-size: 12px;"></i>`
            ).join("");
            const dateStr = rv.created_at ? rv.created_at.split(" ")[0] : "";

            return /*html*/`
                <div class="border-gray rounded-xl p-4 flex flex-col gap-2 bg-white">
                    <div class="flex justify-between items-center gap-2">
                        <div class="flex items-center gap-2">
                            <div class="h-8 w-8 rounded-full bg-secondary text-white text-xs font-bold flex justify-center items-center">
                                ${escapeHtml((rv.reviewer_name || "U").slice(0, 1).toUpperCase())}
                            </div>
                            <div class="flex flex-col">
                                <span class="font-semibold text-sm text-black">${escapeHtml(rv.reviewer_name)}</span>
                                <span class="text-xs color-gray">${escapeHtml(dateStr)}</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-1">${starsHtml}</div>
                    </div>
                    <p class="text-sm color-gray">${escapeHtml(rv.comment)}</p>
                </div>
            `;
        }).join("");
    } catch (err) {
        console.error("Failed to fetch location reviews:", err);
        listElem.innerHTML = `<div class="p-6 text-center color-gray border-gray rounded-xl text-sm">Failed to load reviews.</div>`;
    }
};
