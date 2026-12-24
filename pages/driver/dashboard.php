<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Khoja - Avash khadka</title>
    <?php include '../../includes/headerLinks.php' ?>
</head>

<body>
    <div class="max-w-9xl mx-auto " id="drivers-dashboard">
        <?php RenderNavbar("driverDashboard") ?>
        <section class="flex flex-col gap-4 py-8 page-container">
            <div class="reveal head-container ">
                <div class="flex flex-col w-full">

                    <div class="flex gap-2 items-center text-gray-600 font-medium tracking-widest-long py-2 px-2 w-fit rounded-full "
                        style="font-size: 10px;">
                        <span class="relative justify-center items-center flex w-4 h-4">
                            <span class="absolute  w-2 z-1 h-2 bg-secondary rounded-full"></span>
                            <span class="absolute  w-4 z-2 h-4 bg-secondary opacity-10 rounded-full"></span>
                        </span>
                        <div class="discover-title-sub ">
                            <p class="text-gray-500"><span id="DriverStatus" class="text-black">ON PAUSE</span> - <span id="DriverBusLabel">BUS</span> · <span id="DriverDirectionLabel" class="color-secondary font-semibold">GOING</span>
                            </p>

                        </div>
                    </div>
                    <div class="font-semibold  text-4xl mt-4"> <?php echo $_SESSION['user_name'] ?></div>
                    <div class="color-gray font-medium dashboard-driver-det">
                        <span><?php echo $_SESSION['user_email'] ?></span> ·
                        <span>License DL-2018-9341</span> ·
                        <span>0 trips</span> ·
                        <span>★ 5</span>
                    </div>
                </div>
                <div class="gap-2 main-control-dashboard justify-end items-center flex-wrap" id="dashboard-control">

                    <div class="flex items-center border border-gray-400 border-solid rounded-full p-1 bg-white" id="direction-toggle-group">
                        <button type="button" data-direction="going"
                            class="direction-btn py-1 px-3 rounded-full border-none bg-secondary text-white text-xs font-semibold cursor-pointer"
                            style="text-wrap: nowrap;">
                            Going
                        </button>
                        <button type="button" data-direction="coming"
                            class="direction-btn py-1 px-3 rounded-full border-none bg-transparent text-black text-xs font-semibold cursor-pointer"
                            style="text-wrap: nowrap;">
                            Coming
                        </button>
                    </div>

                    <button
                        class="no-underline w-fit text-gray-800 border font-semibold border-gray-400 py-2 px-3  border-solid rounded-full nav-link-item-hover hover-bg-ternary bg-body  font-medium  "
                        style="text-wrap: nowrap;">
                        Edit Profile
                    </button>
                    <button
                        class="no-underline w-fit text-gray-800 border font-semibold border-gray-400 py-2 px-3  border-solid rounded-full nav-link-item-hover hover-bg-ternary bg-body  font-medium  "
                        style="text-wrap: nowrap;">
                        Pause Shift
                    </button>

                    <button
                        class="no-underline w-fit text-gray-800 bg-secondary font-semibold  py-2 px-3 border-none rounded-full nav-link-item-hover text-white font-medium  "
                        style="text-wrap: nowrap;">
                        Go Online
                    </button>

                </div>
            </div>
            <div class="border-t-gray w-full "></div>

            <div class="gap-6" id="driver-dashboard-card-container">
                <div class=""></div>
                <div class=""></div>
                <div class=""></div>
                <div class=""></div>
            </div>

            <div class="flex flex-col md:flex-row gap-6 w-full mt-4" id="driver-booking-sections">
                <div class="flex-1 bg-white border-gray rounded-2xl p-6 flex flex-col gap-4 shadow-sm">
                    <div class="flex justify-between items-center border-b-gray pb-3">
                        <h2 class="text-xl font-semibold text-black">Ride Requests</h2>
                        <span id="ride-requests-count"
                            class="text-xs font-bold px-3 py-1 rounded-full bg-skin color-warm">0 Pending</span>
                    </div>
                    <div id="ride-requests-container" class="flex flex-col gap-3">
                        <div class="p-8 text-center color-gray border-gray rounded-xl text-sm">
                            Loading ride requests...
                        </div>
                    </div>
                </div>
                <div class=" flex flex-col gap-4">
                <div class="flex-1 bg-white border-gray rounded-2xl p-6 flex flex-col gap-4 shadow-sm">
                    <div class="flex justify-between items-center border-b-gray pb-3">
                        <h2 class="text-xl font-semibold text-black">Pickup List</h2>
                        <span id="pickup-list-count"
                            class="text-xs font-bold px-3 py-1 rounded-full bg-secondary-light color-secondary">0 Waiting</span>
                    </div>
                    <div id="pickup-list-container" class="flex flex-col gap-3">
                        <div class="p-8 text-center color-gray border-gray rounded-xl text-sm">
                            No passengers waiting for pickup.
                        </div>
                    </div>
                </div>

                <div class="flex-1 bg-white border-gray rounded-2xl p-6 flex flex-col gap-4 shadow-sm">
                    <div class="flex justify-between items-center border-b-gray pb-3">
                        <h2 class="text-xl font-semibold text-black">Drop-off List</h2>
                        <span id="dropoff-list-count"
                            class="text-xs font-bold px-3 py-1 rounded-full bg-success-light text-success">0 On Board</span>
                    </div>
                    <div id="dropoff-list-container" class="flex flex-col gap-3">
                        <div class="p-8 text-center color-gray border-gray rounded-xl text-sm">
                            No passengers on board.
                        </div>
                    </div>
                </div>
                </div>
            </div>

            <!-- <div class="bg-ternary w-full text-black gap-2" id="submission-approval-container">

                <!-- <div class='w-full p-16 text-black rounded-lg text-lg text-center border-gray'>
                    Loading Please wait...
                </div> -->



    </div>

    </section>
    <?php Footer() ?>

    </div>


    <?php include '../../includes/footerlinks.php' ?>
</body>

</html>