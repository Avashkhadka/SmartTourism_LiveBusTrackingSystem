<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Walk to Pickup Stop - Khoja</title>
    <?php include '../../includes/headerLinks.php' ?>
</head>

<body>
    <div class="max-w-9xl mx-auto" id="pickup-route-container">
        <?php RenderNavbar("booking") ?>

        <section class="py-8 page-container">
            <div class="max-w-6xl w-full mx-auto flex flex-col gap-6">
                <div class="flex flex-col items-center text-center gap-2">
                    <div class="flex items-center justify-center gap-2">
                        <span id="pickup-status-badge" class="text-xs font-bold px-3 py-1 rounded-full bg-success-light text-success uppercase">
                            Booking Accepted
                        </span>
                        <span id="pickup-booking-id" class="text-xs color-gray font-medium"></span>
                    </div>
                    <div class="font-semibold text-4xl mt-1">Walk to Your Pickup Bus Stop</div>
                    <div class="color-gray text-sm font-medium">
                        Follow the walking path below to reach your assigned bus stop on time.
                    </div>
                </div>

                <div class="grid-main w-full">
                    <div class="bg-white border-gray rounded-2xl p-4 shadow-sm w-full">
                        <div id="pickupWalkMap" class="w-full rounded-2xl border-gray" style="height: 460px;"></div>
                    </div>

                    <div class="bg-white border-gray rounded-2xl p-6 flex flex-col gap-4 shadow-sm side-form w-full">
                        <h2 class="text-xl font-semibold text-black border-b-gray pb-3">Ride & Pickup Details</h2>

                        <div class="bgcolor-ternary border-gray rounded-xl p-4 flex flex-col gap-1">
                            <span class="text-xs color-gray">Pickup Bus Stop</span>
                            <span id="pickup-stop-title" class="text-lg font-bold color-secondary">Loading...</span>
                        </div>

                        <!-- Stage 1: Verify Pickup OTP from Driver -->
                        <form id="verify-pickup-form" class="bg-secondary-light border-gray rounded-xl p-4 flex flex-col gap-2">
                            <label for="pickup-otp-input" class="text-xs font-semibold text-black">
                                Enter Pickup OTP (from Driver)
                            </label>
                            <div class="flex gap-2">
                                <input
                                    type="text"
                                    id="pickup-otp-input"
                                    name="otp"
                                    placeholder="Enter pickup OTP"
                                    class="w-full bg-white text-sm"
                                >
                                <button type="submit"
                                    class="px-4 py-2 bg-secondary text-white text-xs font-semibold border-none rounded-lg cursor-pointer"
                                    style="text-wrap: nowrap;">
                                    Verify Pickup
                                </button>
                            </div>
                        </form>

                        <!-- Stage 2: On Board - Complete Ride & Show Drop-off OTP -->
                        <div id="dropoff-otp-section" class="bg-secondary-light border-gray rounded-xl p-4 flex flex-col gap-3" style="display: none;">
                            <div class="flex flex-col gap-1">
                                <span class="text-xs font-semibold text-black">You are on board!</span>
                                <span class="text-xs color-gray">Click Complete Ride at your destination to generate a drop-off OTP for the driver.</span>
                            </div>

                            <button type="button" id="generate-dropoff-otp-btn"
                                class="py-2 px-4 bg-secondary text-white text-xs font-semibold border-none rounded-full cursor-pointer nav-link-item-hover">
                                Complete Ride (Generate Drop-off OTP)
                            </button>

                            <div id="dropoff-otp-display-box" class="bg-white border-gray rounded-xl p-3 flex justify-between items-center" style="display: none;">
                                <span class="text-xs color-gray font-medium">Share Drop-off OTP with Driver</span>
                                <span id="user-dropoff-code-display" class="text-lg font-bold color-secondary">------</span>
                            </div>
                        </div>

                        <div class="flex justify-between text-sm py-2 border-b-gray">
                            <span class="color-gray">Walking Distance</span>
                            <span id="walk-distance" class="font-semibold text-black">--</span>
                        </div>

                        <div class="flex justify-between text-sm py-2 border-b-gray">
                            <span class="color-gray">Est. Walk Time</span>
                            <span id="walk-duration" class="font-semibold text-black">--</span>
                        </div>

                        <div class="flex justify-between text-sm py-2 border-b-gray">
                            <span class="color-gray">Bus Number</span>
                            <span id="pickup-bus-number" class="font-semibold text-black">--</span>
                        </div>

                        <div class="flex justify-between text-sm py-2 border-b-gray">
                            <span class="color-gray">Route</span>
                            <span id="pickup-route-name" class="font-semibold text-black">--</span>
                        </div>

                        <div class="flex justify-between text-sm py-2 border-b-gray">
                            <span class="color-gray">Destination</span>
                            <span id="pickup-destination" class="font-semibold text-black">--</span>
                        </div>

                        <div class="flex justify-between text-sm py-2 border-b-gray">
                            <span class="color-gray">Exit Stop</span>
                            <span id="pickup-dropoff-stop" class="font-semibold text-black">--</span>
                        </div>

                        <div class="flex justify-between text-sm py-2">
                            <span class="color-gray">Bus Fare</span>
                            <span id="pickup-fare" class="font-bold text-black">--</span>
                        </div>

                        <div class="flex flex-col gap-3 mt-2">
                            <a href="<?php echo BASEURL ?>pages/user/live-map.php"
                                class="py-3 flex justify-center items-center text-white bg-secondary gap-2 font-medium shadow rounded-full no-underline nav-link-item-hover">
                                Open Live Bus Map <i class="fa-solid fa-arrow-right"></i>
                            </a>

                            <button type="button" id="cancel-ride-btn"
                                class="py-3 flex justify-center items-center text-gray-800 shadow border border-gray-200 border-solid nav-link-item-hover rounded-full hover-bg-ternary gap-2 bg-white font-medium cursor-pointer">
                                <i class="fa-solid fa-xmark"></i> Cancel Ride
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <?php Footer() ?>
    </div>

    <?php include '../../includes/footerlinks.php' ?>
</body>

</html>
