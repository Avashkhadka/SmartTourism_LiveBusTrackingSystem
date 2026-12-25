import { AddText } from "../../utils/addText.js";
import { calculateDistance } from "../../utils/calculateDistance.js";
import { getUserLocation } from "../../utils/getUserLocation.js";
import { handleLoading } from "../../utils/handleLoading.js";
import { Toast } from "../../utils/toast.js";

const { BASEURL, SOCKETPATH } = window.CONFIG;
const STOP_PASS_TOLERANCE = 0.08;

class BusBooking {
    constructor() {
        let params = new URLSearchParams(window.location.search);

        this.buses = [];
        this.busDatas = null;

        this.locationId = params.get("location_id");
        this.lat = params.get("lat");
        this.lng = params.get("lng");
        this.eta = params.get("eta");
        this.est_fare = params.get("est_fare");
        this.entry_fee = params.get("entry_fee");
        this.how_to_reach = params.get("how_to_reach");
        this.urlUserLat = parseFloat(params.get("user_lat"));
        this.urlUserLng = parseFloat(params.get("user_lng"));

        AddText("#busEstEntryFeesl", this.entry_fee);
        AddText("#busETAsl", ` ${this.eta} min`);
        AddText("#busEstfairsl", `Rs ${this.est_fare}`);

        this.availableBusContainer = document.querySelector(".available_bus_container");
        this.busEstEntryFee = document.querySelector("#busEstEntryFeebs");
        this.bookSeatBtn = document.getElementById("confirm-book-seat-btn");
        this.filteredBuses = [];
        this.transferPlans = [];
        this.userCoords = null;
        this.pollTimer = null;
        this.init();
    }

    async init() {
        this.ActiveBus = (await this.handleSocket()) || [];
        console.log("Active Bus", this.ActiveBus);
        this.buses = this.ActiveBus;

        this.bookSeatBtn?.addEventListener("click", () => {
            this.handleBookSeat();
        });

        if (this.buses.length > 0) {
            if (Number.isFinite(this.urlUserLat) && Number.isFinite(this.urlUserLng)) {
                this.userCoords = { latitude: this.urlUserLat, longitude: this.urlUserLng };
            } else {
                try {
                    this.userCoords = await getUserLocation();
                } catch (err) {
                    console.error("Failed to get user location:", err);
                    Toast("Please allow location access to find buses heading towards your destination.", "Error");
                    setTimeout(() => {
                        window.history.back();
                    }, 2000);
                    return;
                }
            }

            this.busDatas = await this.fetchBusData();
            this.findBusToRoute(this.lat, this.lng);
        } else {
            Toast("No bus available", "Error");
            if (this.availableBusContainer) {
                this.availableBusContainer.innerHTML = `
                    <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray">
                        No bus available.
                    </div>
                `;
            }
            setTimeout(() => {
                window.history.back();
            }, 2000);
        }
    }

    findNearestStop(stops, lat, lng) {
        let bestIndex = -1;
        let minDist = Infinity;

        stops.forEach((stop, index) => {
            const d = calculateDistance(Number(stop.lat), Number(stop.lng), lat, lng);
            if (d < minDist) {
                minDist = d;
                bestIndex = index;
            }
        });

        return {
            index: bestIndex,
            distanceKm: minDist,
            stop: bestIndex >= 0 ? stops[bestIndex] : null,
        };
    }

    getContinuousRouteProgress(stops, lat, lng) {
        if (stops.length < 2) return 0;

        const cosLat = Math.cos((lat * Math.PI) / 180);
        const toXY = (pLat, pLng) => ({
            x: (pLng - lng) * cosLat,
            y: pLat - lat,
        });

        let bestSegDistSq = Infinity;
        let bestProgress = 0;

        for (let i = 0; i < stops.length - 1; i++) {
            const a = toXY(Number(stops[i].lat), Number(stops[i].lng));
            const b = toXY(Number(stops[i + 1].lat), Number(stops[i + 1].lng));

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const lenSq = dx * dx + dy * dy;

            let t = 0;
            if (lenSq > 0) {
                t = (-(a.x * dx + a.y * dy)) / lenSq;
                t = Math.max(0, Math.min(1, t));
            }

            const projX = a.x + t * dx;
            const projY = a.y + t * dy;
            const distSq = projX * projX + projY * projY;

            if (distSq < bestSegDistSq) {
                bestSegDistSq = distSq;
                bestProgress = i + t;
            }
        }

        return bestProgress;
    }

    hasBusPassedStop(busDirection, busProgress, stopIndex) {
        if (busDirection === "going") {
            return busProgress > stopIndex + STOP_PASS_TOLERANCE;
        }
        return busProgress < stopIndex - STOP_PASS_TOLERANCE;
    }

    canTravelBetween(busDirection, fromIndex, toIndex) {
        return busDirection === "going" ? toIndex > fromIndex : toIndex < fromIndex;
    }

    stopsMatchAsTransfer(stop1, stop2) {
        const distKm = calculateDistance(
            Number(stop1.lat),
            Number(stop1.lng),
            Number(stop2.lat),
            Number(stop2.lng)
        );

        const name1 = (stop1.name || "").trim().toLowerCase();
        const name2 = (stop2.name || "").trim().toLowerCase();
        const sameName = Boolean(name1 && name2 && name1 === name2);

        return {
            matched: distKm <= 0.35 || (sameName && distKm <= 0.8),
            transferDistKm: distKm,
        };
    }

    enrichActiveBuses(userLat, userLng, targetLat, targetLng) {
        return (this.busDatas || [])
            .map((bus) => {
                const stops = Array.isArray(bus.route_stops) ? bus.route_stops : [];
                const liveBus = this.buses.find(
                    (b) => String(b.busId.split("-")[1]) === String(bus.bus_id)
                );
                if (!liveBus || stops.length < 2) {
                    return null;
                }

                const pickup = this.findNearestStop(stops, userLat, userLng);
                const dropoff = this.findNearestStop(stops, targetLat, targetLng);
                const busNearest = this.findNearestStop(stops, Number(liveBus.lat), Number(liveBus.lng));
                const busProgress = this.getContinuousRouteProgress(
                    stops,
                    Number(liveBus.lat),
                    Number(liveBus.lng)
                );

                const busDirection = liveBus.direction === "coming" ? "coming" : "going";
                const distanceFromBus = calculateDistance(
                    Number(liveBus.lat),
                    Number(liveBus.lng),
                    userLat,
                    userLng
                );

                return {
                    ...bus,
                    stops,
                    distance: dropoff.distanceKm,
                    pickupDistanceKm: pickup.distanceKm,
                    distanceFromBus,
                    pickupIndex: pickup.index,
                    dropoffIndex: dropoff.index,
                    pickupStopName: pickup.stop?.name || `Stop ${pickup.index + 1}`,
                    dropoffStopName: dropoff.stop?.name || `Stop ${dropoff.index + 1}`,
                    busStopName: busNearest.stop?.name || `Stop ${busNearest.index + 1}`,
                    busDirection,
                    busProgress,
                };
            })
            .filter(Boolean);
    }

    findDirectBuses(enrichedBuses) {
        return enrichedBuses.filter((bus) => {
            if (bus.distance >= 0.5 || bus.distanceFromBus >= 30) return false;
            if (bus.pickupDistanceKm > 1.5) return false;
            if (bus.pickupIndex < 0 || bus.dropoffIndex < 0) return false;
            if (bus.pickupIndex === bus.dropoffIndex) return false;

            const neededDirection = bus.pickupIndex < bus.dropoffIndex ? "going" : "coming";
            if (bus.busDirection !== neededDirection) {
                return false;
            }

            return !this.hasBusPassedStop(bus.busDirection, bus.busProgress, bus.pickupIndex);
        });
    }

    findTwoBusTransfers(enrichedBuses) {
        const plans = [];

        for (const bus1 of enrichedBuses) {
            // Leg 1 must pick up near the user and must not have passed user's pickup stop
            if (bus1.pickupDistanceKm > 2.5 || bus1.distanceFromBus >= 30) continue;
            if (bus1.pickupIndex < 0) continue;
            if (this.hasBusPassedStop(bus1.busDirection, bus1.busProgress, bus1.pickupIndex)) {
                continue;
            }

            for (const bus2 of enrichedBuses) {
                if (String(bus1.bus_id) === String(bus2.bus_id)) continue;

                // Leg 2 must drop near the destination
                if (bus2.distance >= 0.5 || bus2.distanceFromBus >= 30) continue;
                if (bus2.dropoffIndex < 0) continue;

                let bestCandidate = null;

                for (let idx1 = 0; idx1 < bus1.stops.length; idx1++) {
                    if (!this.canTravelBetween(bus1.busDirection, bus1.pickupIndex, idx1)) {
                        continue;
                    }

                    for (let idx2 = 0; idx2 < bus2.stops.length; idx2++) {
                        if (!this.canTravelBetween(bus2.busDirection, idx2, bus2.dropoffIndex)) {
                            continue;
                        }
                        if (this.hasBusPassedStop(bus2.busDirection, bus2.busProgress, idx2)) {
                            continue;
                        }

                        const match = this.stopsMatchAsTransfer(bus1.stops[idx1], bus2.stops[idx2]);
                        if (!match.matched) continue;

                        const totalStops =
                            Math.abs(idx1 - bus1.pickupIndex) +
                            Math.abs(bus2.dropoffIndex - idx2);
                        const score = match.transferDistKm * 10 + totalStops + bus1.pickupDistanceKm;

                        if (!bestCandidate || score < bestCandidate.score) {
                            bestCandidate = {
                                id: `${bus1.bus_id}-${bus2.bus_id}`,
                                bus1,
                                bus2,
                                pickup1Index: bus1.pickupIndex,
                                transfer1Index: idx1,
                                transfer2Index: idx2,
                                dropoff2Index: bus2.dropoffIndex,
                                pickup1Stop: bus1.stops[bus1.pickupIndex],
                                transfer1Stop: bus1.stops[idx1],
                                transfer2Stop: bus2.stops[idx2],
                                dropoff2Stop: bus2.stops[bus2.dropoffIndex],
                                transferDistKm: match.transferDistKm,
                                totalStops,
                                score,
                            };
                        }
                    }
                }

                if (bestCandidate) {
                    plans.push(bestCandidate);
                }
            }
        }

        return plans.sort((a, b) => a.score - b.score);
    }

    async findBusToRoute(lat, lng) {
        const targetLat = parseFloat(lat);
        const targetLng = parseFloat(lng);
        const userLat = this.userCoords.latitude;
        const userLng = this.userCoords.longitude;

        const enriched = this.enrichActiveBuses(userLat, userLng, targetLat, targetLng);
        const directBuses = this.findDirectBuses(enriched);
        const transferPlans = directBuses.length > 0 ? [] : this.findTwoBusTransfers(enriched);

        this.filteredBuses = directBuses;
        this.transferPlans = transferPlans;
        this.populateBus(directBuses, transferPlans);

        return { directBuses, transferPlans };
    }

    async handleBookSeat() {
        const selectedRadio = document.querySelector('input[name="availableBus"]:checked');
        if (!selectedRadio) {
            Toast("Please select a bus option first.", "Error");
            return;
        }

        const userCoords = this.userCoords || await getUserLocation().catch(() => null);
        if (!userCoords) {
            Toast("Please allow location access to determine your nearest pickup stop.", "Error");
            return;
        }

        const planType = selectedRadio.dataset.planType;

        if (planType === "transfer") {
            const plan = this.transferPlans.find((p) => p.id === selectedRadio.value);
            if (!plan) {
                Toast("Selected transfer route not found.", "Error");
                return;
            }
            await this.bookTwoBusTransfer(plan, userCoords);
            return;
        }

        const busId = selectedRadio.value;
        await this.bookSingleBus(busId, userCoords);
    }

    async createBookingRequest({ busId, userLat, userLng, fare, pickupStopIndex = null, dropoffStopIndex = null }) {
        const formData = new FormData();
        formData.append("action", "createBooking");
        formData.append("bus_id", busId);
        formData.append("location_id", this.locationId || "");
        formData.append("user_lat", userLat);
        formData.append("user_lng", userLng);
        formData.append("fare", fare);
        if (pickupStopIndex !== null) {
            formData.append("pickup_stop_index", String(pickupStopIndex));
        }
        if (dropoffStopIndex !== null) {
            formData.append("dropoff_stop_index", String(dropoffStopIndex));
        }

        const res = await fetch(`${BASEURL}api/main.php`, {
            method: "POST",
            headers: {
                Authorization: localStorage.getItem("jwtToken") || "",
            },
            body: formData,
        });

        if (res.status === 401) {
            throw new Error("UNAUTHORIZED");
        }

        const data = await res.json();
        if (data.status !== 200 || !data.booking_id) {
            throw new Error(data.message || "Failed to send booking request.");
        }
        return data.booking_id;
    }

    async bookSingleBus(busId, userCoords) {
        handleLoading(true, {
            message: "Waiting for driver to accept your booking...",
        });
        Toast("Sending booking request to driver...", "Success");

        try {
            const bookingId = await this.createBookingRequest({
                busId,
                userLat: userCoords.latitude,
                userLng: userCoords.longitude,
                fare: this.est_fare || "0",
            });

            handleLoading(true, {
                message: "Waiting for driver to accept your booking...",
                cancelText: "Cancel Ride",
                onCancel: () => this.cancelPendingBookings([bookingId]),
            });

            this.waitForDriverDecisions([bookingId]);
        } catch (err) {
            console.error("Create booking error:", err);
            handleLoading(false);
            Toast(
                err.message === "UNAUTHORIZED"
                    ? "Unauthorized. Please login again."
                    : (err.message || "Failed to send booking request."),
                "Error"
            );
        }
    }

    async bookTwoBusTransfer(plan, userCoords) {
        handleLoading(true, {
            message: "Sending 2-bus transfer requests to both drivers...",
        });
        Toast("Sending booking requests to both drivers...", "Success");

        try {
            const totalFare = Number(this.est_fare || 0);
            const leg1Fare = totalFare > 0 ? Math.max(10, Math.round(totalFare / 2)) : 25;
            const leg2Fare = totalFare > 0 ? Math.max(10, totalFare - leg1Fare) : 25;

            const bookingId1 = await this.createBookingRequest({
                busId: plan.bus1.bus_id,
                userLat: userCoords.latitude,
                userLng: userCoords.longitude,
                fare: leg1Fare,
                pickupStopIndex: plan.pickup1Index,
                dropoffStopIndex: plan.transfer1Index,
            });

            const bookingId2 = await this.createBookingRequest({
                busId: plan.bus2.bus_id,
                userLat: Number(plan.transfer2Stop.lat),
                userLng: Number(plan.transfer2Stop.lng),
                fare: leg2Fare,
                pickupStopIndex: plan.transfer2Index,
                dropoffStopIndex: plan.dropoff2Index,
            });

            const bookingIds = [bookingId1, bookingId2];
            handleLoading(true, {
                message: "Waiting for both Bus 1 & Bus 2 drivers to accept...",
                cancelText: "Cancel Ride",
                onCancel: () => this.cancelPendingBookings(bookingIds),
            });

            this.waitForDriverDecisions(bookingIds);
        } catch (err) {
            console.error("Transfer booking error:", err);
            handleLoading(false);
            Toast(
                err.message === "UNAUTHORIZED"
                    ? "Unauthorized. Please login again."
                    : (err.message || "Failed to send transfer booking requests."),
                "Error"
            );
        }
    }

    async cancelPendingBookings(bookingIds) {
        if (this.pollTimer) {
            clearInterval(this.pollTimer);
            this.pollTimer = null;
        }

        try {
            await Promise.all(
                bookingIds.map((bookingId) => {
                    const formData = new FormData();
                    formData.append("action", "cancelBooking");
                    formData.append("booking_id", bookingId);
                    return fetch(`${BASEURL}api/main.php`, {
                        method: "POST",
                        headers: {
                            Authorization: localStorage.getItem("jwtToken") || "",
                        },
                        body: formData,
                    });
                })
            );
            handleLoading(false);
            Toast("Ride cancelled.", "Success");
        } catch (err) {
            console.error("Failed to cancel ride:", err);
            handleLoading(false);
            Toast("Failed to cancel ride.", "Error");
        }
    }

    waitForDriverDecisions(bookingIds) {
        if (this.pollTimer) {
            clearInterval(this.pollTimer);
        }

        const checkStatuses = async () => {
            try {
                const results = await Promise.all(
                    bookingIds.map(async (id) => {
                        const res = await fetch(
                            `${BASEURL}api/main.php?action=getBookingStatus&booking_id=${encodeURIComponent(id)}`,
                            {
                                method: "GET",
                                headers: {
                                    Authorization: localStorage.getItem("jwtToken") || "",
                                },
                            }
                        );
                        if (res.status === 401) {
                            throw new Error("UNAUTHORIZED");
                        }
                        const data = await res.json();
                        return { id, status: data?.booking?.booking_status };
                    })
                );

                const rejected = results.find((r) => r.status === "rejected");
                if (rejected) {
                    clearInterval(this.pollTimer);
                    this.pollTimer = null;
                    const others = results.filter((r) => r.id !== rejected.id && r.status === "pending").map((r) => r.id);
                    if (others.length > 0) {
                        await this.cancelPendingBookings(others);
                    } else {
                        handleLoading(false);
                    }
                    Toast("Driver rejected your booking request.", "Error");
                    return;
                }

                const allAccepted = results.every((r) => r.status === "accepted");
                if (allAccepted) {
                    clearInterval(this.pollTimer);
                    this.pollTimer = null;
                    handleLoading(false);
                    Toast(
                        bookingIds.length > 1
                            ? "Both buses accepted! Opening your first pickup route..."
                            : "Driver accepted your booking! Loading walking path...",
                        "Success"
                    );
                    window.location.href = `${BASEURL}pages/user/pickup_route.php?booking_id=${encodeURIComponent(bookingIds[0])}`;
                }
            } catch (err) {
                if (err.message === "UNAUTHORIZED") {
                    clearInterval(this.pollTimer);
                    this.pollTimer = null;
                    handleLoading(false);
                    Toast("Session expired. Please sign in again.", "Error");
                    return;
                }
                console.error("Error polling booking status:", err);
            }
        };

        this.pollTimer = setInterval(checkStatuses, 2000);
        checkStatuses();
    }

    async populateBus(directBuses, transferPlans = []) {
        this.availableBusContainer.innerHTML = "";
        console.log("Direct:", directBuses, "Transfers:", transferPlans);

        if (directBuses.length === 0 && transferPlans.length === 0) {
            this.availableBusContainer.innerHTML = `
                <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray">
                    No bus available for this route.
                </div>
            `;
            Toast("No bus available for this route.", "Error");
            setTimeout(() => {
                window.history.back();
            }, 2000);
            return;
        }

        directBuses.forEach((bus, i) => {
            const busCard = document.createElement("div");
            busCard.classList.add("bus-card", "border", "rounded-lg");
            busCard.innerHTML = /*html*/`
                <div class="available_bus_card flex shadow-md w-full gap-4 rounded-3xl border-gray p-4">
                    <input type="radio" name="availableBus" id="bus_id_${i}" value="${bus.bus_id}" data-plan-type="direct">
                    <label for="bus_id_${i}" class="w-full cursor-pointer">
                        <div class="flex justify-between w-full">
                            <div class="flex flex-col gap-2">
                                <span class="font-bold">
                                    Bus Number: ${bus.bus_number || "N/A"}
                                </span>
                                <span class="color-gray">${bus.route_name} · ${bus.busDirection === "going" ? "Going" : "Coming"} (Near ${bus.busStopName})</span>
                                <span class="text-xs color-gray">Pickup: ${bus.pickupStopName} → Drop: ${bus.dropoffStopName}</span>
                            </div>
                            <div class="flex flex-col gap-2 color-gray text-sm items-end">
                                <span class="font-semibold text-md text-white bg-secondary rounded-full w-fit px-6 text-center py-2">
                                    ${Math.round((bus.distanceFromBus / 20) * 60)} min
                                </span>
                                <span>
                                    ${bus.seat_capacity} seats | ${bus.vehicle_type}
                                </span>
                            </div>
                        </div>
                    </label>
                </div>
            `;
            this.availableBusContainer.appendChild(busCard);
        });

        transferPlans.forEach((plan, i) => {
            const p1Name = plan.pickup1Stop?.name || `Stop ${plan.pickup1Index + 1}`;
            const t1Name = plan.transfer1Stop?.name || `Stop ${plan.transfer1Index + 1}`;
            const t2Name = plan.transfer2Stop?.name || `Stop ${plan.transfer2Index + 1}`;
            const d2Name = plan.dropoff2Stop?.name || `Stop ${plan.dropoff2Index + 1}`;

            const transferCard = document.createElement("div");
            transferCard.classList.add("bus-card", "border", "rounded-lg");
            transferCard.innerHTML = /*html*/`
                <div class="available_bus_card flex shadow-md w-full gap-4 rounded-3xl border-gray p-4">
                    <input type="radio" name="availableBus" id="transfer_id_${i}" value="${plan.id}" data-plan-type="transfer">
                    <label for="transfer_id_${i}" class="w-full cursor-pointer flex flex-col gap-3">
                        <div class="flex justify-between items-center w-full">
                            <span class="text-xs font-bold px-3 py-1 rounded-full bg-skin color-warm uppercase">
                                2-Bus Transfer (1 Exchange)
                            </span>
                            <span class="text-xs color-gray">
                                Transfer at <strong>${t1Name}</strong>
                            </span>
                        </div>

                        <div class="grid sm:grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div class="bgcolor-ternary border-gray rounded-xl p-3 flex flex-col gap-1">
                                <span class="font-bold text-black">1. Bus ${plan.bus1.bus_number || "N/A"} (${plan.bus1.route_name})</span>
                                <span class="color-gray">${plan.bus1.busDirection === "going" ? "Going" : "Coming"} · Near ${plan.bus1.busStopName}</span>
                                <span class="text-black font-medium">Take from <strong>${p1Name}</strong> → <strong>${t1Name}</strong></span>
                            </div>
                            <div class="bgcolor-ternary border-gray rounded-xl p-3 flex flex-col gap-1">
                                <span class="font-bold text-black">2. Bus ${plan.bus2.bus_number || "N/A"} (${plan.bus2.route_name})</span>
                                <span class="color-gray">${plan.bus2.busDirection === "going" ? "Going" : "Coming"} · Near ${plan.bus2.busStopName}</span>
                                <span class="text-black font-medium">Transfer at <strong>${t2Name}</strong> → <strong>${d2Name}</strong></span>
                            </div>
                        </div>
                    </label>
                </div>
            `;
            this.availableBusContainer.appendChild(transferCard);
        });
    }

    async fetchBusData() {
        try {
            const activeBusId = this.buses.map((el) => {
                return el.busId.split("-")[1];
            });

            const res = await fetch(`${BASEURL}api/main.php?action=getActiveBusData&activeBusId=${activeBusId.join(",")}`, {
                method: "GET",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || ""
                }
            });

            if (res.status === 401) {
                Toast(res.statusText, "Error");

                setTimeout(() => {
                    window.location.href = "../global/logout.php";
                }, 2000);

                return [];
            }

            if (!res.ok) {
                Toast(res.statusText, "Error");
                return [];
            }

            const busData = await res.json();

            return busData.bus;
        } catch (err) {
            console.log(err);
            Toast("Failed to fetch bus requests.", "Error");
            return [];
        }
    }

    async handleSocket() {
        try {
            const socket = new WebSocket(SOCKETPATH);
            const buses = await new Promise((resolve, reject) => {
                socket.onopen = () => console.log("Socket connected");

                socket.onmessage = (event) => {
                    const bus = JSON.parse(event.data);
                    const Activebus = bus.filter(el => el.status === "Active");
                    socket.close();
                    resolve(Activebus);
                };

                socket.onerror = () => reject(new Error("Socket connection failed"));
            });

            return buses;
        } catch (err) {
            console.log("failed to connect with socket");
        }
    }
}

export const LoadBusBooking = async () => {
    const container = document.getElementById("bookBusContainer");
    if (!container) return;

    new BusBooking();
};
