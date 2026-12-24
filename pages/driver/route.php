<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My Route - Khoja</title>
    <?php include '../../includes/headerLinks.php' ?>
</head>

<body>
    <div class="max-w-9xl mx-auto" id="driver-route-page">
        <?php RenderNavbar("driverRoute") ?>

        <section class="flex flex-col gap-6 py-8 page-container">
            <div class="flex justify-between items-end flex-wrap gap-4">
                <div class="flex flex-col gap-2">
                    <div class="flex items-center gap-2">
                        <span id="driver-route-direction-badge"
                            class="text-xs font-bold px-3 py-1 rounded-full bg-secondary-light color-secondary uppercase">
                            GOING
                        </span>
                        <span id="driver-route-bus-badge" class="text-xs color-gray font-medium"></span>
                    </div>
                    <div class="font-semibold text-4xl mt-1" id="driver-route-title">My Assigned Route</div>
                    <div class="color-gray font-medium text-sm" id="driver-route-subtitle">
                        View your assigned route start point, end point, and all stops along the way.
                    </div>
                </div>
            </div>

            <!-- Start / End / Distance / Stops Summary -->
            <div class="grid sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
                <div class="bg-white border-gray rounded-2xl p-5 flex flex-col gap-2 shadow-sm">
                    <span class="text-xs color-gray font-semibold uppercase">Start Point</span>
                    <span id="route-start-stop" class="text-lg font-bold color-secondary">--</span>
                    <span id="route-start-coords" class="text-xs color-gray">--</span>
                </div>

                <div class="bg-white border-gray rounded-2xl p-5 flex flex-col gap-2 shadow-sm">
                    <span class="text-xs color-gray font-semibold uppercase">End Point</span>
                    <span id="route-end-stop" class="text-lg font-bold text-black">--</span>
                    <span id="route-end-coords" class="text-xs color-gray">--</span>
                </div>

                <div class="bg-white border-gray rounded-2xl p-5 flex flex-col gap-2 shadow-sm">
                    <span class="text-xs color-gray font-semibold uppercase">Total Distance</span>
                    <span id="route-total-distance" class="text-lg font-bold text-black">--</span>
                    <span class="text-xs color-gray">Assigned route length</span>
                </div>

                <div class="bg-white border-gray rounded-2xl p-5 flex flex-col gap-2 shadow-sm">
                    <span class="text-xs color-gray font-semibold uppercase">Total Stops</span>
                    <span id="route-total-stops" class="text-lg font-bold text-black">--</span>
                    <span id="route-bus-info" class="text-xs color-gray">--</span>
                </div>
            </div>

            <!-- Map + Ordered Stops -->
            <div class="grid-main w-full">
                <div class="bg-white border-gray rounded-2xl p-4 shadow-sm w-full">
                    <div id="driverRouteMap" class="w-full rounded-2xl border-gray" style="height: 440px;"></div>
                </div>

                <div class="bg-white border-gray rounded-2xl p-6 flex flex-col gap-4 shadow-sm w-full">
                    <div class="flex justify-between items-center border-b-gray pb-3">
                        <h2 class="text-xl font-semibold text-black">Route Stops</h2>
                        <span id="route-stops-badge"
                            class="text-xs font-bold px-3 py-1 rounded-full bg-skin color-warm">0 Stops</span>
                    </div>
                    <div id="driver-route-stops-list" class="flex flex-col gap-3">
                        <div class="p-8 text-center color-gray border-gray rounded-xl text-sm">
                            Loading route details...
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
