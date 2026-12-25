<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bookings History - Khoja</title>
    <?php include '../../includes/headerLinks.php' ?>
</head>

<body>
    <div class="max-w-9xl mx-auto" id="admin-bookings-page">
        <?php RenderNavbar("adminBookings") ?>

        <section class="flex flex-col gap-6 py-8 page-container">
            <div class="head-container">
                <div class="flex flex-col w-full">
                    <div class="font-semibold text-4xl mt-2">Bookings History</div>
                    <div class="color-gray font-medium text-sm mt-1">
                        Monitor all traveler ride requests, active trips, completed rides, and cancellations across Khoja.
                    </div>
                </div>
            </div>

            <!-- Summary Stats -->
            <div class="grid sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
                <div class="bg-white border-gray rounded-2xl p-5 flex flex-col gap-2 shadow-sm">
                    <span class="text-xs color-gray font-semibold uppercase">Total Bookings</span>
                    <span id="admin-total-bookings" class="text-2xl font-bold text-black">0</span>
                </div>
                <div class="bg-white border-gray rounded-2xl p-5 flex flex-col gap-2 shadow-sm">
                    <span class="text-xs color-gray font-semibold uppercase">Active / Pending</span>
                    <span id="admin-active-bookings" class="text-2xl font-bold color-secondary">0</span>
                </div>
                <div class="bg-white border-gray rounded-2xl p-5 flex flex-col gap-2 shadow-sm">
                    <span class="text-xs color-gray font-semibold uppercase">Completed</span>
                    <span id="admin-completed-bookings" class="text-2xl font-bold text-success">0</span>
                </div>
                <div class="bg-white border-gray rounded-2xl p-5 flex flex-col gap-2 shadow-sm">
                    <span class="text-xs color-gray font-semibold uppercase">Cancelled / Rejected</span>
                    <span id="admin-closed-bookings" class="text-2xl font-bold color-warm">0</span>
                </div>
            </div>

            <!-- Status Filters -->
            <div class="flex flex-wrap gap-2" id="admin-bookings-filters">
                <button type="button" data-filter="all"
                    class="px-4 py-2 rounded-full border-gray text-xs font-semibold cursor-pointer active-category">
                    All
                </button>
                <button type="button" data-filter="completed"
                    class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold cursor-pointer">
                    Completed
                </button>
                <button type="button" data-filter="picked_up"
                    class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold cursor-pointer">
                    Picked Up
                </button>
                <button type="button" data-filter="accepted"
                    class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold cursor-pointer">
                    Accepted
                </button>
                <button type="button" data-filter="pending"
                    class="px-4 py-2 rounded-full border-gray bg-white text-black text-xs font-semibold cursor-pointer">
                    Pending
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

            <!-- Table Container -->
            <div id="admin-bookings-table-container" class="bg-white border-gray rounded-2xl p-6 shadow-sm overflow-x-auto">
                <div class="p-12 text-center color-gray text-sm">
                    Loading bookings history...
                </div>
            </div>
        </section>

        <?php Footer() ?>
    </div>

    <?php include '../../includes/footerlinks.php' ?>
</body>

</html>
