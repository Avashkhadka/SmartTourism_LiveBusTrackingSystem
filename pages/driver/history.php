<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ride History - Khoja</title>
    <?php include '../../includes/headerLinks.php' ?>
</head>

<body>
    <div class="max-w-9xl mx-auto" id="driver-history-page">
        <?php RenderNavbar("driverHistory") ?>

        <section class="flex flex-col gap-6 py-8 page-container">
            <div class="flex justify-between items-end flex-wrap gap-4">
                <div class="flex flex-col gap-2">
                    <div class="font-semibold text-4xl mt-2">Driver Ride History</div>
                    <div class="color-gray font-medium text-sm">
                        Review where you picked up passengers, when they dropped off, and who cancelled.
                    </div>
                </div>
                <span id="driver-history-count"
                    class="text-xs font-bold px-4 py-2 rounded-full bg-white border-gray color-gray">
                    0 Rides
                </span>
            </div>

            <div class="flex flex-wrap gap-2" id="driver-history-filters">
                <button type="button" data-filter="all"
                    class="px-4 py-2 rounded-full border-gray text-xs font-semibold cursor-pointer active-category">
                    All
                </button>
                <button type="button" data-filter="completed"
                    class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold cursor-pointer">
                    Completed
                </button>
                <button type="button" data-filter="cancelled"
                    class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold cursor-pointer">
                    Cancelled
                </button>
                <button type="button" data-filter="rejected"
                    class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold cursor-pointer">
                    Rejected
                </button>
            </div>

            <div id="driver-history-container" class="flex flex-col gap-4">
                <div class="p-12 text-center color-gray border-gray bg-white rounded-2xl text-sm">
                    Loading ride history...
                </div>
            </div>
        </section>

        <?php Footer() ?>
    </div>

    <?php include '../../includes/footerlinks.php' ?>
</body>

</html>
