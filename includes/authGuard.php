<?php
session_start();
$currentPage = basename($_SERVER['PHP_SELF']);
$publicPages = [
    "index.php",
    "sign-in.php",
    "sign-up.php",
    "driver-sign-up.php",
    "otpPage.php",
    "forgot-password.php",
];

$driverPages = [
    "logout.php",
    "profile.php",
    "dashboard.php",
    "otpPage.php",
    "forgot-password.php",
    "document.php",
    "register-bus.php",
    "history.php",
    "route.php",
];
$customerPages = [
    "index.php",
    "logout.php",
    "discover.php",
    "live-map.php",
    "contribute.php",
    "booking.php",
    "profile.php",
    "view-location.php",
    "otpPage.php",
    "forgot-password.php",
    "book_seat.php",
    "pickup_route.php",
];
$adminPages = [
    "logout.php",
    "profile.php",
    "dashboard.php",
    "approval.php",
    "otpPage.php",
    "forgot-password.php",
    "route_builder.php",
    "bus_request.php",
    "bookings_history.php",
];

if (isset($_SESSION['isLogged_in']) and $_SESSION['isLogged_in'] == true) {
    if ($_SESSION['role'] == "driver") {
        ?>
        <script>
            localStorage.removeItem("locationDataAdmin")
            sessionStorage.removeItem("lastUpdatedTimeAdmin")  
        </script>
        <?php
        if (!in_array($currentPage, $driverPages)) {
            header("location: " . BASEURL . "pages/driver/dashboard.php");
            exit;
        }
    } else if ($_SESSION['role'] == "user") {
        ?>
            <script>
                localStorage.removeItem("locationDataAdmin")
                sessionStorage.removeItem("lastUpdatedTimeAdmin")  
            </script><?php
            if (!in_array($currentPage, $customerPages)) {
                header("location: " . BASEURL);
                exit;
            }
    } else if ($_SESSION['role'] == "admin") {
        ?>
                <script>
                    localStorage.removeItem("locationData")
                    sessionStorage.removeItem("lastUpdatedTime")  
                </script>
            <?php
            if (!in_array($currentPage, $adminPages)) {
                header("location: " . BASEURL . "pages/admin/dashboard.php");
                exit;
            }
    } else {
        session_destroy();

        header("Location: " . BASEURL . "pages/global/sign-in.php");
        exit;
    }

} else {
    if (!in_array($currentPage, $publicPages)) {
        header("location: " . BASEURL . "pages/global/sign-in.php");
    }

}

?>