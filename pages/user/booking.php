<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My Bookings - Khoja</title>
    <?php include '../../includes/headerLinks.php' ?>
</head>

<body>
    <div class="max-w-9xl mx-auto" id="user-bookings-container">
        <?php RenderNavbar("booking") ?>

        <section class="flex flex-col gap-6 py-8 page-container">
            <div class="flex flex-col gap-2">
                <div class="font-semibold text-4xl mt-2">My Bookings</div>
                <div class="color-gray font-medium text-sm">
                    Track your current active rides (click an active booking to open your walking route) and view your past trip history.
                </div>
            </div>

            <!-- Current / Active Bookings -->
            <div class="flex flex-col gap-4">
                <div class="flex justify-between items-center">
                    <h2 class="text-2xl font-semibold text-black">Current & Active Bookings</h2>
                    <span id="active-bookings-count" class="text-sm color-gray font-medium">0 Active</span>
                </div>

                <div id="active-bookings-container" class="grid sm:grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="w-full p-12 text-black rounded-2xl text-sm text-center border-gray bg-white">
                        Loading current bookings...
                    </div>
                </div>
            </div>

            <!-- Past Bookings -->
            <div class="flex flex-col gap-4 mt-4">
                <div class="flex justify-between items-center">
                    <h2 class="text-2xl font-semibold text-black">Past Bookings</h2>
                    <span id="past-bookings-count" class="text-sm color-gray font-medium">0 Past</span>
                </div>

                <div id="past-bookings-container" class="grid sm:grid-cols-1 md:grid-cols-3 gap-4">
                    <div class="w-full p-12 text-black rounded-2xl text-sm text-center border-gray bg-white">
                        Loading past bookings...
                    </div>
                </div>
            </div>
        </section>

        <?php Footer() ?>
    </div>

    <?php include '../../includes/footerlinks.php' ?>
</body>

</html>
