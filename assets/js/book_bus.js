import { AddText } from "../../utils/addText.js";
import { calculateDistance } from "../../utils/calculateDistance.js";
import { getUserLocation } from "../../utils/getUserLocation.js";
import { handleLoading } from "../../utils/handleLoading.js";
import { Toast } from "../../utils/toast.js";

const { BASEURL, SOCKETPATH } = window.CONFIG;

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


        AddText("#busEstEntryFeesl", this.entry_fee);
        AddText("#busETAsl", ` ${this.eta} min`);
        AddText("#busEstfairsl", `Rs ${this.est_fare}`);

        this.availableBusContainer = document.querySelector(".available_bus_container");
        this.busEstEntryFee = document.querySelector("#busEstEntryFeebs");
        this.bookSeatBtn = document.getElementById("confirm-book-seat-btn");
        this.filteredBuses = [];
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
            try {
                this.userCoords = await getUserLocation();
            } catch (err) {
                console.error("Failed to get user location:", err);
                Toast("Please allow location access to find buses heading towards your destination.", "Error");
                this.populateBus([]);
                return;
            }

            this.busDatas = await this.fetchBusData();
            this.findBusToRoute(this.lat, this.lng);
        } else {
            Toast("No bus Active", "Error")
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

    async findBusToRoute(lat, lng) {
        const targetLat = parseFloat(lat);
        const targetLng = parseFloat(lng);
        const userLat = this.userCoords.latitude;
        const userLng = this.userCoords.longitude;
        const STOP_PASS_TOLERANCE = 0.08;

        const buses = this.busDatas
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
                    distance: dropoff.distanceKm,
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
            .filter((bus) => {
                if (!bus) return false;
                if (bus.distance >= 0.5 || bus.distanceFromBus >= 30) return false;
                if (bus.pickupIndex < 0 || bus.dropoffIndex < 0) return false;
                if (bus.pickupIndex === bus.dropoffIndex) return false;

                // Determine the direction the passenger needs to travel along the route stops
                const neededDirection = bus.pickupIndex < bus.dropoffIndex ? "going" : "coming";
                if (bus.busDirection !== neededDirection) {
                    return false;
                }

                // Ensure the bus has NOT already passed the passenger's pickup stop
                if (neededDirection === "going") {
                    return bus.busProgress <= bus.pickupIndex + STOP_PASS_TOLERANCE;
                }
                return bus.busProgress >= bus.pickupIndex - STOP_PASS_TOLERANCE;
            });

        console.log(buses);
        this.filteredBuses = buses;
        this.populateBus(buses);

        return buses;
    }

    async handleBookSeat() {
        const selectedRadio = document.querySelector('input[name="availableBus"]:checked');
        if (!selectedRadio) {
            Toast("Please select a bus first.", "Error");
            return;
        }

        const busId = selectedRadio.value;
        const userCoords = this.userCoords || await getUserLocation().catch(() => null);
        if (!userCoords) {
            Toast("Please allow location access to determine your nearest pickup stop.", "Error");
            return;
        }

        const formData = new FormData();
        formData.append("action", "createBooking");
        formData.append("bus_id", busId);
        formData.append("location_id", this.locationId || "");
        formData.append("user_lat", userCoords.latitude);
        formData.append("user_lng", userCoords.longitude);
        formData.append("fare", this.est_fare || "0");

        handleLoading(true, {
            message: "Waiting for driver to accept your booking...",
        });
        Toast("Sending booking request to driver...", "Success");

        try {
            const res = await fetch(`${BASEURL}api/main.php`, {
                method: "POST",
                headers: {
                    Authorization: localStorage.getItem("jwtToken") || "",
                },
                body: formData,
            });

            if (res.status === 401) {
                handleLoading(false);
                Toast("Unauthorized. Please login again.", "Error");
                return;
            }

            const data = await res.json();
            if (data.status !== 200 || !data.booking_id) {
                handleLoading(false);
                Toast(data.message || "Failed to send booking request.", "Error");
                return;
            }

            handleLoading(true, {
                message: "Waiting for driver to accept your booking...",
                cancelText: "Cancel Ride",
                onCancel: () => this.cancelPendingBooking(data.booking_id),
            });

            this.waitForDriverDecision(data.booking_id);
        } catch (err) {
            console.error("Create booking error:", err);
            handleLoading(false);
            Toast("Failed to send booking request.", "Error");
        }
    }

    async cancelPendingBooking(bookingId) {
        if (this.pollTimer) {
            clearInterval(this.pollTimer);
            this.pollTimer = null;
        }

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
            handleLoading(false);
            if (data.status === 200) {
                Toast(data.message || "Ride cancelled.", "Success");
            } else {
                Toast(data.message || "Could not cancel ride.", "Error");
            }
        } catch (err) {
            console.error("Failed to cancel ride:", err);
            handleLoading(false);
            Toast("Failed to cancel ride.", "Error");
        }
    }

    waitForDriverDecision(bookingId) {
        if (this.pollTimer) {
            clearInterval(this.pollTimer);
        }

        const checkStatus = async () => {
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
                    clearInterval(this.pollTimer);
                    this.pollTimer = null;
                    handleLoading(false);
                    Toast("Session expired. Please sign in again.", "Error");
                    return;
                }

                const data = await res.json();
                const status = data?.booking?.booking_status;

                if (status === "accepted") {
                    clearInterval(this.pollTimer);
                    this.pollTimer = null;
                    handleLoading(false);
                    Toast("Driver accepted your booking! Loading walking path...", "Success");
                    window.location.href = `${BASEURL}pages/user/pickup_route.php?booking_id=${encodeURIComponent(bookingId)}`;
                } else if (status === "rejected") {
                    clearInterval(this.pollTimer);
                    this.pollTimer = null;
                    handleLoading(false);
                    Toast("Driver rejected your booking request.", "Error");
                }
            } catch (err) {
                console.error("Error polling booking status:", err);
            }
        };

        this.pollTimer = setInterval(checkStatus, 2000);
        checkStatus();
    }

    async populateBus(buses) {
        this.availableBusContainer.innerHTML = "";
        console.log(this.buses);
        if (buses.length === 0) {

            this.availableBusContainer.innerHTML = `
                <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray" >
                    No bus available for this route.
                </div>
            `;
            return;
        } else {
            buses.forEach((bus, i) => {


                const busCard = document.createElement("div");
                busCard.classList.add("bus-card", "border", "rounded-lg");
                busCard.innerHTML =/*html*/`
                     <div class="available_bus_card flex shadow-md  w-full gap-4 rounded-3xl border-gray p-4">
                                <input type="radio" name="availableBus" id="bus_id_${i}" value="${bus.bus_id}">
                                <label for="bus_id_${i}" class="w-full">
                                    <div class="flex justify-between w-full">
                                        <div class="flex flex-col gap-2">
                                            <span class="font-bold">

                                               Bus Number: ${bus.bus_number || "N/A"}
                                            </span>
                                            <span class="color-gray">${bus.route_name} · ${bus.busDirection === "going" ? "Going" : "Coming"} (Near ${bus.busStopName})</span>
                                            <span class="text-xs color-gray">Pickup: ${bus.pickupStopName} → Drop: ${bus.dropoffStopName}</span>
                                        </div>
                                        <div class="flex flex-col gap-2 color-gray text-sm items-end ">
                                            <span class="font-semibold text-md text-white bg-secondary rounded-full w-fit px-6  text-center py-2">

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
            })
        }


    }

    async fetchBusData() {
        try {

            const activeBusId = this.buses.map((el) => {
                return el.busId.split("-")[1];
            })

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

}