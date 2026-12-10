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
            this.busDatas = await this.fetchBusData()

            this.findBusToRoute(this.lat, this.lng)
        } else {
            Toast("No bus Active", "Error")
            setTimeout(() => {
                window.history.back();
            }, 2000);
        }
    }

    async findBusToRoute(lat, lng) {
        const targetLat = parseFloat(lat);
        const targetLng = parseFloat(lng);
        const buses = this.busDatas
            .map(bus => {
                const distances = bus.route_stops.map(stop =>
                    calculateDistance(
                        stop.lat,
                        stop.lng,
                        targetLat,
                        targetLng
                    )
                );
                const busData = this.buses.find(b => b.busId.split("-")[1] === bus.bus_id);

                let distanceFromBus = calculateDistance(busData.lat, busData.lng, this.lat, this.lng);
                const distance = Math.min(...distances);
                console.log(distance)

                return {
                    ...bus,
                    distance,
                    distanceFromBus
                };
            })
            .filter((bus) => {  
                console.log(bus)
                // console.log(this.how_to_reach === "bus_walk")

                // if (this.how_to_reach === "bus_walk") { return bus.distance < 0.1 && bus.distanceFromBus < 30 }
                // else if (this.how_to_reach === "walking") { return bus.distance < 0.8 && bus.distanceFromBus < 30 }
                // else if (this.how_to_reach === "trek") { return bus.distance < 1.5 && bus.distanceFromBus < 30 }
                // else if (this.how_to_reach === "bus") { return bus.distance < 0.5 && bus.distanceFromBus < 30 }
                
                return bus.distance < 0.5 && bus.distanceFromBus < 30  
            });
        console.log(buses)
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
        let userCoords;
        try {
            userCoords = await getUserLocation();
        } catch (err) {
            console.error("Location access failed:", err);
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
                                            <span class="color-gray">${bus.route_name}</span>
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