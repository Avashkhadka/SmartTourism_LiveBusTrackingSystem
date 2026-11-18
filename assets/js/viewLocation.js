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

        let distanceKm = Number.isFinite(Number(cachedMatch?.distance))
            ? Number(cachedMatch.distance)
            : null;

        if (distanceKm === null) {
            try {
                const { latitude, longitude } = await getUserLocation();
                distanceKm = calculateDistance(
                    latitude,
                    longitude,
                    Number(thisLocation.latitude),
                    Number(thisLocation.longitude)
                );
            } catch {
                distanceKm = 0;
            }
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

        bookNowAnchor.href =
            `${BASEURL}pages/user/book_seat.php` +
            `?location_id=${thisLocation.location_id}` +
            `&lat=${thisLocation.latitude}` +
            `&lng=${thisLocation.longitude}` +
            `&eta=${eta}` +
            `&est_fare=${estimatedFare}` +
            `&entry_fee=${entryFee}` +
            `&how_to_reach=${how_to_reach}`;

        const map = L.map("map").setView([thisLocation.latitude, thisLocation.longitude], 13);

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).addTo(map);

        const marker = L.marker([thisLocation.latitude, thisLocation.longitude]).addTo(map);
        marker.bindPopup(thisLocation.place_name).openPopup();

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
            .map((el) => Card(el))
            .join("");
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
