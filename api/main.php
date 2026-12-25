<?php
header("Content-Type: application/json");
include '../config/conn.php';
include '../services/driver.php';
include '../services/user.php';
include '../services/admin.php';
include '../services/bus.php';
include "../services/authFunctions.php";


// if ($_SERVER['REQUEST_METHOD'] === "POST") {
//     $action = $_POST['action'] ?? '';

//     switch ($action) {

//         default:
//             echo json_encode([
//                 "status" => 400,
//                 "message" => "Invalid action."
//             ]);
//             break;
//     }
// }



if ($_SERVER['REQUEST_METHOD'] === "GET") {
    $action = $_GET['action']??"";
    switch ($action) {
        case "get-driver-details":
            getDriverData($conn);
            break;

        case "actionOnDriver":
            actionOnDriver($conn);
            break;

        case "getdrivers":
            getDrivers($conn);
            break;

        case "getRoutes":
            getRoutes($conn);
            break;

        case "getbusrequests":
            getBusData($conn);
            break;

        case "getUserData":
            getUserBusData($conn);
            break;
        
        case "getDriverData":
            getDriverDocData($conn);
            break;
        

        case "manageRecord":
            manageRecord($conn);
            break;

        case "getActiveBusData":
            getActiveBusData($conn);
            break;

        case "getBusByDriverId":
            getBusByDriverId($conn);
            break;
        case "getUsers":
            getUsers($conn);
            break;

        case "getProfile":
            getProfile($conn);
            break;

        case "getSavedPlaces":
            getSavedPlaces($conn);
            break;

        case "getBookingStatus":
            getBookingStatus($conn);
            break;

        case "getDriverBookings":
            getDriverBookings($conn);
            break;

        case "getUserBookings":
            getUserBookings($conn);
            break;

        case "getLocationReviews":
            getLocationReviews($conn);
            break;

        case "getAllBookings":
            getAllBookings($conn);
            break;

        default:
            echo json_encode([
                "status" => 400,
                "message" => "Invalid action."
            ]);
            break;
    }
} else if ($_SERVER['REQUEST_METHOD'] === "POST") {
    $action = $_POST['action'] ?? '';
    switch ($action) {
        case "registerBus":
            handleBusRegistration($conn);
            break;
        
        case "saveRoute":
            handleRouteSave($conn);
            break;
        
        case "updateBus":
            updateBus($conn);
            break;

        case "changePassword":
            changePassword($conn);
            break;

        case "toggleSavedPlace":
            toggleSavedPlace($conn);
            break;

        case "createBooking":
            createBooking($conn);
            break;

        case "respondBooking":
            respondBooking($conn);
            break;

        case "cancelBooking":
            cancelBooking($conn);
            break;

        case "addLocationReview":
            addLocationReview($conn);
            break;

        case "verifyPickupOtp":
            verifyPickupOtp($conn);
            break;

        case "requestDropoffOtp":
            requestDropoffOtp($conn);
            break;

        case "completeRideByDriver":
            completeRideByDriver($conn);
            break;
        
        default:
            echo json_encode([
                "status" => 400,
                "message" => "Invalid action."
            ]);
            break;
    }

}