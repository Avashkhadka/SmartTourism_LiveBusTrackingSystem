<?php
require_once __DIR__ . '/../services/generalFunction.php';
function handleBusRegistration($conn)
{

    $imagePaths = [];
    mysqli_begin_transaction($conn);
    try {

        $user_id = $_SESSION['user_id'];
        $bus_number = htmlspecialchars($_POST['bus_number']);
        $bus_type = $_POST['bus_type'];
        $total_seats = $_POST['total_seats'];
        $bus_fare = $_POST['bus_fare'] > 5 ? $_POST['bus_fare'] : 5;
        $insurance_number = $_POST['insurance_number'];
        $bill_book_no = $_POST['bill_book_no'];
        $operating_route = $_POST['operating_route'];

        $sql = "SELECT 
                d.bill_book_status,
                d.driving_license_status,
                d.insurance_document_status,
                CASE
                    WHEN d.bill_book_status = 'approved'
                    AND d.driving_license_status = 'approved'
                    AND d.insurance_document_status = 'approved'
                    THEN 'approved'
                    ELSE 'pending'
                END AS document_status
                FROM users u
                JOIN driver_documents d 
                ON u.user_id = d.user_id
                WHERE u.user_id = $user_id;";
        $res = mysqli_query($conn, $sql);
        if (!$res) {
            respondJson(400, "Something went wrong", ["code" => $sql]);
        }
        $userStatus = mysqli_fetch_assoc($res);
        if ($userStatus['document_status'] !== 'approved') {
            respondJson(400, "Your account is not accepted. Please submit your details and wait for approval.");
            return;
        }

        $sql = "SELECT * FROM bus where `bus_number` = '$bus_number'";
        $res = mysqli_query($conn, $sql);
        if (!$res) {
            respondJson(400, "Something went wrong", ["code" => $sql]);
        }
        if (mysqli_num_rows($res) > 0) {
            respondJson(409, "Bus with same number already exits.");
        }


        $fieldNames = ["busimg-0", "busimg-1", "busimg-2", "busimg-3", "busimg-4", "busimg-5"];
        $imagePaths = uploadImages("bus", $user_id, $bus_number, $fieldNames);


        if (!$bus_number || !$bus_type || !$total_seats || !$bus_fare || !$insurance_number || !$bill_book_no || !$operating_route) {
            respondJson(400, "Invalid Bus Data");
            return;
        }

        $imagePaths = json_encode($imagePaths);
        $stmt = mysqli_prepare($conn, "
        INSERT INTO bus(user_id, route_id,bus_number,vehicle_type, seat_capacity, bill_book_no,insurance_number,bus_image)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");

        mysqli_stmt_bind_param(
            $stmt,
            "iississs",
            $user_id,
            $operating_route,
            $bus_number,
            $bus_type,
            $total_seats,
            $bill_book_no,
            $insurance_number,
            $imagePaths
        );

        if (!mysqli_stmt_execute($stmt)) {
            throw new Exception(mysqli_stmt_error($stmt));
        }


        mysqli_stmt_close($stmt);
        mysqli_commit($conn);
        respondJson(200, "Bus submitted for verification.", ["path" => $imagePaths]);

    } catch (Exception $e) {
        mysqli_rollback($conn);        // undoes insertLocation / updateLocationImages
        deleteUploadedFiles($imagePaths); // removes any files that already hit disk

        respondJson(500, $e->getMessage());
    }









}

function handleRouteSave($conn)
{
    $routeName = $_POST["route_name"] ?? null;
    $distance = $_POST["distance"] ?? null;
    $totalStops = $_POST["total_stops"] ?? null;
    $routeStops = $_POST["route_stops"] ?? null;

    $routeStops = json_decode($routeStops, true);

    if (!$routeName || !$routeStops || count($routeStops) < 2) {
        respondJson(400, "Invalid Route Data");
        return;
    }

    $cleanStops = [];
    foreach ($routeStops as $index => $stop) {
        if (!isset($stop['lat'], $stop['lng'])) {
            continue;
        }
        $stopName = trim((string)($stop['name'] ?? ''));
        $cleanStops[] = [
            "lat" => (float) $stop['lat'],
            "lng" => (float) $stop['lng'],
            "name" => $stopName !== '' ? $stopName : ("Stop " . ($index + 1))
        ];
    }

    if (count($cleanStops) < 2) {
        respondJson(400, "Invalid Route Stops");
        return;
    }

    $routeStops = json_encode($cleanStops);

    $stmt = mysqli_prepare($conn, "
        INSERT INTO route(route_name, distance, total_stops, route_stops)
        VALUES (?, ?, ?, ?)
    ");

    mysqli_stmt_bind_param(
        $stmt,
        "sdis",
        $routeName,
        $distance,
        $totalStops,
        $routeStops
    );

    if (mysqli_stmt_execute($stmt)) {
        respondJson(200, "Route Saved Successfully");
    } else {
        respondJson(400, mysqli_error($conn));
    }

    mysqli_stmt_close($stmt);
}

function getRoutes($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
        exit;
    }
    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || !in_array($verifyUser->role, ["driver", "admin"], true)) {
        respondJson(401, "You dont have permission to Access available routes");
    }

    $sql = "SELECT * from route";

    $res = mysqli_query($conn, $sql);
    if ($res) {
        $data = $res->fetch_all(MYSQLI_ASSOC);
        respondJson(
            200,
            "Successifully fetched Route Data.",
            ["route" => $data]
        );
    } else {
        respondJson(400, mysqli_error($conn));
    }
}
function getBusData($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
        exit;
    }
    $verifyUser = checkLogin($authHeader);
    if ($verifyUser->role != "admin") {
        respondJson(401, "You dont have permission to Access bus requests");
        exit;
    }
    $sql = "SELECT b.*,u.name,u.email,u.phone,u.nationality,u.country,u.city,r.route_name,r.distance,r.total_stops,r.route_stops FROM bus b INNER JOIN users u ON b.user_id = u.user_id LEFT JOIN route r ON b.route_id = r.route_id WHERE b.status = 'PENDING' ORDER BY b.created_at DESC";
    $res = mysqli_query($conn, $sql);
    if ($res) {
        $data = $res->fetch_all(MYSQLI_ASSOC);
        foreach ($data as &$bus) {
            $bus["bus_image"] = json_decode($bus["bus_image"], true);
            $bus["route_stops"] = json_decode($bus["route_stops"], true);
        }
        respondJson(200, "Successfully fetched Bus Data.", ["data" => $data]);
    } else {
        respondJson(400, mysqli_error($conn));
    }
}

function getUserBusData($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';

    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);

    if ($verifyUser->role != "driver") {
        respondJson(401, "You don't have permission to access bus data");
    }

    $user_id = $verifyUser->user_id;

    $stmt = mysqli_prepare($conn, "
    SELECT
        b.*,
        r.route_name,
        r.route_id,
        r.distance,
        r.total_stops
    FROM bus b
    LEFT JOIN route r
        ON b.route_id = r.route_id
    WHERE b.user_id = ?
    LIMIT 1
");

    mysqli_stmt_bind_param($stmt, "i", $user_id);
    mysqli_stmt_execute($stmt);

    $result = mysqli_stmt_get_result($stmt);
    if (!$result) {
        mysqli_stmt_close($stmt);
        respondJson(400, mysqli_error($conn));
    }

    $data = $result->fetch_all(MYSQLI_ASSOC);

    mysqli_stmt_close($stmt);
    if (empty($data)) {
        respondJson(404, "No bus data found");
    }

    foreach ($data as &$bus) {
        $bus["bus_image"] = json_decode($bus["bus_image"], true);
    }
    respondJson(
        200,
        "Successfully fetched Bus Data.",
        ["bus" => $data[0]]
    );
}

function updateBus($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';

    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);

    if ($verifyUser->role != "driver") {
        respondJson(401, "You don't have permission to update bus data");
    }

    $user_id = $verifyUser->user_id;

    $sql = "SELECT 
                d.bill_book_status,
                d.driving_license_status,
                d.insurance_document_status,
                CASE
                    WHEN d.bill_book_status = 'approved'
                    AND d.driving_license_status = 'approved'
                    AND d.insurance_document_status = 'approved'
                    THEN 'approved'
                    ELSE 'pending'
                END AS document_status
                FROM users u
                JOIN driver_documents d 
                ON u.user_id = d.user_id
                WHERE u.user_id = $user_id;";
    $res = mysqli_query($conn, $sql);
    if (!$res) {
        respondJson(400, "Something went wrong", ["code" => $sql]);
    }
    $userStatus = mysqli_fetch_assoc($res);
    if ($userStatus['document_status'] !== 'approved') {
        respondJson(400, "Your account is not accepted. Please wait for approval.");
        return;
    }

    $bus_number = $_POST['bus_number'] ?? '';
    $bus_type = $_POST['bus_type'] ?? '';
    $total_seats = $_POST['total_seats'] ?? '';
    $bus_fare = $_POST['bus_fare'] ?? 5;
    $insurance_number = $_POST['insurance_number'] ?? '';
    $bill_book_no = $_POST['bill_book_no'] ?? '';
    $operating_route = $_POST['operating_route'] ?? '';

    if (
        !$bus_number ||
        !$bus_type ||
        !$total_seats ||
        !$insurance_number ||
        !$bill_book_no ||
        !$operating_route
    ) {
        respondJson(400, "Invalid Bus Data");
    }

    $bus_fare = $bus_fare > 5 ? $bus_fare : 5;

    $stmt = mysqli_prepare($conn, "
        UPDATE bus
        SET
            route_id = ?,
            bus_number = ?,
            vehicle_type = ?,
            seat_capacity = ?,
            bill_book_no = ?,
            insurance_number = ?,
            status = 'pending'
        WHERE user_id = ?
    ");

    mysqli_stmt_bind_param(
        $stmt,
        "ississi",
        $operating_route,
        $bus_number,
        $bus_type,
        $total_seats,
        $bill_book_no,
        $insurance_number,
        $user_id
    );

    if (mysqli_stmt_execute($stmt)) {
        mysqli_stmt_close($stmt);

        respondJson(200, "Bus updated successfully.");
    }

    $error = mysqli_stmt_error($stmt);
    mysqli_stmt_close($stmt);

    respondJson(500, $error);
}

function getBusByDriverId($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
        exit;
    }
    $verifyUser = checkLogin($authHeader);
    if ($verifyUser->role != "driver") {
        respondJson(401, "You dont have permission to Access bus requests");
        exit;
    }
    $user_id = $verifyUser->user_id;

    $sql = "SELECT b.*,u.name,u.email,u.phone,u.nationality,u.country,u.city,r.route_name,r.distance,r.total_stops,r.route_stops FROM bus b INNER JOIN users u ON b.user_id = u.user_id LEFT JOIN route r ON b.route_id = r.route_id where b.status ='approved' and b.user_id =$user_id";
    $res = mysqli_query($conn, $sql);
    if ($res) {
        $data = $res->fetch_all(MYSQLI_ASSOC);
        foreach ($data as &$bus) {
            $bus["route_stops"] = json_decode($bus["route_stops"], true);
        }
        respondJson(200, "Successfully fetched Bus Data.", ["data" => $data]);
    } else {
        respondJson(400, mysqli_error($conn));
    }

}
function getActiveBusData($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
        exit;
    }
    $verifyUser = checkLogin($authHeader);
    if ($verifyUser->role != "user") {
        respondJson(401, "You dont have permission to Access bus requests");
        exit;
    }
    $activeBusId = $_GET['activeBusId'];

    $sql = "SELECT b.*,u.name,u.email,u.phone,u.nationality,u.country,u.city,r.route_name,r.distance,r.total_stops,r.route_stops FROM bus b INNER JOIN users u ON b.user_id = u.user_id LEFT JOIN route r ON b.route_id = r.route_id where b.status ='approved' and b.bus_id in ($activeBusId)";
    $res = mysqli_query($conn, $sql);
    if ($res) {
        $data = $res->fetch_all(MYSQLI_ASSOC);
        foreach ($data as &$bus) {
            $bus["route_stops"] = json_decode($bus["route_stops"], true);
        }
        respondJson(200, "Successfully fetched Bus Data.", ["bus" => $data]);
    } else {
        respondJson(400, mysqli_error($conn));
    }
}

function haversineDistanceKm($lat1, $lon1, $lat2, $lon2)
{
    $earthRadius = 6371;
    $dLat = deg2rad($lat2 - $lat1);
    $dLon = deg2rad($lon2 - $lon1);
    $a = sin($dLat / 2) * sin($dLat / 2) +
        cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
        sin($dLon / 2) * sin($dLon / 2);
    $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
    return $earthRadius * $c;
}

function findNearestStop($stops, $targetLat, $targetLng)
{
    if (!is_array($stops) || empty($stops)) {
        return null;
    }

    $bestStop = null;
    $minDist = PHP_FLOAT_MAX;

    foreach ($stops as $index => $stop) {
        if (!isset($stop['lat'], $stop['lng'])) {
            continue;
        }
        $stopLat = (float) $stop['lat'];
        $stopLng = (float) $stop['lng'];
        $dist = haversineDistanceKm((float) $targetLat, (float) $targetLng, $stopLat, $stopLng);
        if ($dist < $minDist) {
            $minDist = $dist;
            $stopName = trim((string)($stop['name'] ?? ''));
            $bestStop = [
                "index" => (int) $index,
                "lat" => $stopLat,
                "lng" => $stopLng,
                "name" => $stopName !== '' ? $stopName : ("Stop " . ($index + 1)),
                "distance_km" => round($dist, 3)
            ];
        }
    }

    return $bestStop;
}

function createBooking($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "user") {
        respondJson(401, "Only traveler accounts can book a seat.");
    }

    $userId = (int) $verifyUser->user_id;
    $busId = isset($_POST['bus_id']) ? (int) $_POST['bus_id'] : 0;
    $locationId = isset($_POST['location_id']) ? (int) $_POST['location_id'] : 0;
    $userLat = isset($_POST['user_lat']) ? (float) $_POST['user_lat'] : null;
    $userLng = isset($_POST['user_lng']) ? (float) $_POST['user_lng'] : null;
    $fare = isset($_POST['fare']) && is_numeric($_POST['fare']) ? (float) $_POST['fare'] : 0;

    if ($busId <= 0 || $locationId <= 0 || $userLat === null || $userLng === null) {
        respondJson(400, "Missing required booking details.");
    }

    $busStmt = mysqli_prepare($conn, "
        SELECT b.bus_id, b.bus_number, r.route_id, r.route_name, r.route_stops
        FROM bus b
        LEFT JOIN route r ON b.route_id = r.route_id
        WHERE b.bus_id = ? AND b.status = 'approved'
        LIMIT 1
    ");
    mysqli_stmt_bind_param($busStmt, "i", $busId);
    mysqli_stmt_execute($busStmt);
    $busRes = mysqli_stmt_get_result($busStmt);
    $bus = mysqli_fetch_assoc($busRes);
    mysqli_stmt_close($busStmt);

    if (!$bus) {
        respondJson(404, "Selected bus not found or not approved.");
    }

    $locStmt = mysqli_prepare($conn, "SELECT location_id, place_name, latitude, longitude FROM location WHERE location_id = ? LIMIT 1");
    mysqli_stmt_bind_param($locStmt, "i", $locationId);
    mysqli_stmt_execute($locStmt);
    $locRes = mysqli_stmt_get_result($locStmt);
    $location = mysqli_fetch_assoc($locRes);
    mysqli_stmt_close($locStmt);

    if (!$location) {
        respondJson(404, "Destination location not found.");
    }

    $routeStops = json_decode($bus['route_stops'] ?? '[]', true);
    $pickupStopIndex = isset($_POST['pickup_stop_index']) && is_numeric($_POST['pickup_stop_index'])
        ? (int) $_POST['pickup_stop_index']
        : null;
    $dropoffStopIndex = isset($_POST['dropoff_stop_index']) && is_numeric($_POST['dropoff_stop_index'])
        ? (int) $_POST['dropoff_stop_index']
        : null;

    if ($pickupStopIndex !== null && isset($routeStops[$pickupStopIndex]['lat'], $routeStops[$pickupStopIndex]['lng'])) {
        $ps = $routeStops[$pickupStopIndex];
        $psName = trim((string)($ps['name'] ?? ''));
        $pickupStop = [
            "index" => $pickupStopIndex,
            "lat" => (float) $ps['lat'],
            "lng" => (float) $ps['lng'],
            "name" => $psName !== '' ? $psName : ("Stop " . ($pickupStopIndex + 1)),
            "distance_km" => round(haversineDistanceKm($userLat, $userLng, (float) $ps['lat'], (float) $ps['lng']), 3)
        ];
    } else {
        $pickupStop = findNearestStop($routeStops, $userLat, $userLng);
    }

    if ($dropoffStopIndex !== null && isset($routeStops[$dropoffStopIndex]['lat'], $routeStops[$dropoffStopIndex]['lng'])) {
        $ds = $routeStops[$dropoffStopIndex];
        $dsName = trim((string)($ds['name'] ?? ''));
        $dropoffStop = [
            "index" => $dropoffStopIndex,
            "lat" => (float) $ds['lat'],
            "lng" => (float) $ds['lng'],
            "name" => $dsName !== '' ? $dsName : ("Stop " . ($dropoffStopIndex + 1)),
            "distance_km" => round(haversineDistanceKm((float) $location['latitude'], (float) $location['longitude'], (float) $ds['lat'], (float) $ds['lng']), 3)
        ];
    } else {
        $dropoffStop = findNearestStop($routeStops, $location['latitude'], $location['longitude']);
    }

    if ($fare <= 0) {
        $distKm = haversineDistanceKm($userLat, $userLng, (float) $location['latitude'], (float) $location['longitude']);
        $fare = $distKm < 5 ? 25 : round(5 * $distKm, 2);
    }

    $userCoordinateJson = json_encode(["lat" => $userLat, "lng" => $userLng]);
    $pickupStopJson = json_encode($pickupStop);
    $dropoffStopJson = json_encode($dropoffStop);

    $insertStmt = mysqli_prepare($conn, "
        INSERT INTO booking (user_id, bus_id, location_id, booking_status, user_coordinate, fare, pickup_stop, dropoff_stop)
        VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)
    ");
    if (!$insertStmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param(
        $insertStmt,
        "iiisdss",
        $userId,
        $busId,
        $locationId,
        $userCoordinateJson,
        $fare,
        $pickupStopJson,
        $dropoffStopJson
    );

    if (mysqli_stmt_execute($insertStmt)) {
        $bookingId = mysqli_insert_id($conn);
        mysqli_stmt_close($insertStmt);
        respondJson(200, "Booking request sent to driver.", [
            "booking_id" => $bookingId,
            "booking_status" => "pending",
            "fare" => $fare,
            "pickup_stop" => $pickupStop,
            "dropoff_stop" => $dropoffStop
        ]);
    } else {
        $err = mysqli_stmt_error($insertStmt);
        mysqli_stmt_close($insertStmt);
        respondJson(500, $err ?: "Failed to create booking.");
    }
}

function getBookingStatus($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "user") {
        respondJson(401, "Unauthorized");
    }

    $userId = (int) $verifyUser->user_id;
    $bookingId = isset($_GET['booking_id']) ? (int) $_GET['booking_id'] : 0;

    if ($bookingId <= 0) {
        respondJson(400, "Valid booking_id is required.");
    }

    $stmt = mysqli_prepare($conn, "
        SELECT
            bk.*,
            b.bus_number,
            b.vehicle_type,
            du.name AS driver_name,
            du.phone AS driver_phone,
            r.route_name,
            r.route_stops,
            l.place_name,
            l.latitude AS location_latitude,
            l.longitude AS location_longitude
        FROM booking bk
        INNER JOIN bus b ON bk.bus_id = b.bus_id
        INNER JOIN users du ON b.user_id = du.user_id
        LEFT JOIN route r ON b.route_id = r.route_id
        INNER JOIN location l ON bk.location_id = l.location_id
        WHERE bk.booking_id = ? AND bk.user_id = ?
        LIMIT 1
    ");
    mysqli_stmt_bind_param($stmt, "ii", $bookingId, $userId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $booking = mysqli_fetch_assoc($res);
    mysqli_stmt_close($stmt);

    if (!$booking) {
        respondJson(404, "Booking not found.");
    }

    unset($booking['ride_otp']);
    if ($booking['booking_status'] !== 'picked_up') {
        unset($booking['dropoff_code']);
    }
    $booking['user_coordinate'] = json_decode($booking['user_coordinate'] ?? 'null', true);
    $booking['pickup_stop'] = json_decode($booking['pickup_stop'] ?? 'null', true);
    $booking['dropoff_stop'] = json_decode($booking['dropoff_stop'] ?? 'null', true);
    $booking['route_stops'] = json_decode($booking['route_stops'] ?? '[]', true);

    respondJson(200, "Booking fetched successfully.", ["booking" => $booking]);
}

function getDriverBookings($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "driver") {
        respondJson(401, "Only drivers can access ride requests.");
    }

    $driverUserId = (int) $verifyUser->user_id;

    $stmt = mysqli_prepare($conn, "
        SELECT
            bk.*,
            u.name AS passenger_name,
            u.phone AS passenger_phone,
            u.email AS passenger_email,
            b.bus_number,
            r.route_id,
            r.route_name,
            r.route_stops,
            l.place_name,
            l.latitude AS location_latitude,
            l.longitude AS location_longitude
        FROM booking bk
        INNER JOIN bus b ON bk.bus_id = b.bus_id
        INNER JOIN users u ON bk.user_id = u.user_id
        LEFT JOIN route r ON b.route_id = r.route_id
        INNER JOIN location l ON bk.location_id = l.location_id
        WHERE b.user_id = ?
        ORDER BY bk.booking_id DESC
    ");
    mysqli_stmt_bind_param($stmt, "i", $driverUserId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $bookings = $res ? $res->fetch_all(MYSQLI_ASSOC) : [];
    mysqli_stmt_close($stmt);

    foreach ($bookings as &$bk) {
        if ($bk['booking_status'] !== 'accepted') {
            unset($bk['ride_otp']);
        }
        unset($bk['dropoff_code']);
        $bk['user_coordinate'] = json_decode($bk['user_coordinate'] ?? 'null', true);
        $bk['route_stops'] = json_decode($bk['route_stops'] ?? '[]', true);
        $bk['pickup_stop'] = json_decode($bk['pickup_stop'] ?? 'null', true);
        $bk['dropoff_stop'] = json_decode($bk['dropoff_stop'] ?? 'null', true);

        if (!$bk['pickup_stop'] && is_array($bk['user_coordinate']) && isset($bk['user_coordinate']['lat'], $bk['user_coordinate']['lng'])) {
            $bk['pickup_stop'] = findNearestStop($bk['route_stops'], $bk['user_coordinate']['lat'], $bk['user_coordinate']['lng']);
        }
        if (!$bk['dropoff_stop']) {
            $bk['dropoff_stop'] = findNearestStop($bk['route_stops'], $bk['location_latitude'], $bk['location_longitude']);
        }
    }

    respondJson(200, "Driver bookings fetched successfully.", ["bookings" => $bookings]);
}

function respondBooking($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "driver") {
        respondJson(401, "Only drivers can respond to ride requests.");
    }

    $driverUserId = (int) $verifyUser->user_id;
    $bookingId = isset($_POST['booking_id']) ? (int) $_POST['booking_id'] : 0;
    $status = $_POST['status'] ?? '';

    if ($bookingId <= 0 || !in_array($status, ["accepted", "rejected"], true)) {
        respondJson(400, "Valid booking_id and status (accepted/rejected) are required.");
    }

    $infoStmt = mysqli_prepare($conn, "
        SELECT bk.bus_id, bk.location_id
        FROM booking bk
        INNER JOIN bus b ON bk.bus_id = b.bus_id
        WHERE bk.booking_id = ? AND b.user_id = ?
        LIMIT 1
    ");
    if (!$infoStmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($infoStmt, "ii", $bookingId, $driverUserId);
    mysqli_stmt_execute($infoStmt);
    $infoRes = mysqli_stmt_get_result($infoStmt);
    $bookingInfo = mysqli_fetch_assoc($infoRes);
    mysqli_stmt_close($infoStmt);

    if (!$bookingInfo) {
        respondJson(404, "Booking not found.");
    }

    if ($status === "accepted") {
        $rideOtp = (string) random_int(100000, 999999);

        $stmt = mysqli_prepare($conn, "
            UPDATE booking bk
            INNER JOIN bus b ON bk.bus_id = b.bus_id
            SET bk.booking_status = 'accepted', bk.ride_otp = ?, bk.dropoff_code = NULL
            WHERE bk.booking_id = ? AND b.user_id = ?
        ");
        if (!$stmt) {
            respondJson(500, mysqli_error($conn));
        }

        mysqli_stmt_bind_param($stmt, "sii", $rideOtp, $bookingId, $driverUserId);
        if (mysqli_stmt_execute($stmt)) {
            mysqli_stmt_close($stmt);
            respondJson(200, "Booking accepted successfully.", [
                "booking_id" => $bookingId,
                "booking_status" => "accepted",
                "ride_otp" => $rideOtp
            ]);
        } else {
            $err = mysqli_stmt_error($stmt);
            mysqli_stmt_close($stmt);
            respondJson(500, $err ?: "Failed to accept booking.");
        }
    }

    $stmt = mysqli_prepare($conn, "
        UPDATE booking bk
        INNER JOIN bus b ON bk.bus_id = b.bus_id
        SET bk.booking_status = ?
        WHERE bk.booking_id = ? AND b.user_id = ?
    ");
    if (!$stmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($stmt, "sii", $status, $bookingId, $driverUserId);
    if (mysqli_stmt_execute($stmt)) {
        $affected = mysqli_stmt_affected_rows($stmt);
        mysqli_stmt_close($stmt);
        if ($affected === 0) {
            respondJson(404, "Booking not found or already updated.");
        }
        respondJson(200, "Booking " . $status . " successfully.", [
            "booking_id" => $bookingId,
            "booking_status" => $status
        ]);
    } else {
        $err = mysqli_stmt_error($stmt);
        mysqli_stmt_close($stmt);
        respondJson(500, $err ?: "Failed to update booking.");
    }
}

function verifyPickupOtp($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "user") {
        respondJson(401, "Only traveler accounts can verify pickup OTP.");
    }

    $userId = (int) $verifyUser->user_id;
    $bookingId = isset($_POST['booking_id']) ? (int) $_POST['booking_id'] : 0;
    $otp = trim((string) ($_POST['otp'] ?? ''));

    if ($bookingId <= 0 || $otp === '') {
        respondJson(400, "Booking ID and pickup OTP are required.");
    }

    $stmt = mysqli_prepare($conn, "
        SELECT booking_id, ride_otp, booking_status
        FROM booking
        WHERE booking_id = ? AND user_id = ?
        LIMIT 1
    ");
    if (!$stmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($stmt, "ii", $bookingId, $userId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $booking = mysqli_fetch_assoc($res);
    mysqli_stmt_close($stmt);

    if (!$booking) {
        respondJson(404, "Booking not found.");
    }

    if ($booking['booking_status'] !== 'accepted') {
        respondJson(400, "Booking is not awaiting pickup verification.");
    }

    $expectedOtp = (string) ($booking['ride_otp'] ?? '');
    if ($expectedOtp === '' || !hash_equals($expectedOtp, $otp)) {
        respondJson(400, "Invalid pickup OTP. Please check the OTP shown on the driver's pickup list.");
    }

    $updateStmt = mysqli_prepare($conn, "
        UPDATE booking
        SET booking_status = 'picked_up', picked_up_at = NOW()
        WHERE booking_id = ? AND user_id = ?
    ");
    if (!$updateStmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($updateStmt, "ii", $bookingId, $userId);
    if (mysqli_stmt_execute($updateStmt)) {
        mysqli_stmt_close($updateStmt);
        respondJson(200, "Pickup verified! You are now on board.", [
            "booking_id" => $bookingId,
            "booking_status" => "picked_up"
        ]);
    } else {
        $err = mysqli_stmt_error($updateStmt);
        mysqli_stmt_close($updateStmt);
        respondJson(500, $err ?: "Failed to verify pickup OTP.");
    }
}

function requestDropoffOtp($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "user") {
        respondJson(401, "Only traveler accounts can generate a drop-off code.");
    }

    $userId = (int) $verifyUser->user_id;
    $bookingId = isset($_POST['booking_id']) ? (int) $_POST['booking_id'] : 0;

    if ($bookingId <= 0) {
        respondJson(400, "Valid booking_id is required.");
    }

    $stmt = mysqli_prepare($conn, "
        SELECT booking_id, bus_id, location_id, dropoff_code, booking_status
        FROM booking
        WHERE booking_id = ? AND user_id = ?
        LIMIT 1
    ");
    if (!$stmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($stmt, "ii", $bookingId, $userId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $booking = mysqli_fetch_assoc($res);
    mysqli_stmt_close($stmt);

    if (!$booking) {
        respondJson(404, "Booking not found.");
    }

    if ($booking['booking_status'] !== 'picked_up') {
        respondJson(400, "You must verify pickup before completing the ride.");
    }

    $dropoffCode = !empty($booking['dropoff_code']) ? $booking['dropoff_code'] : null;

    if (!$dropoffCode) {
        // Share the same drop-off code for riders on the same bus dropping at the same location
        $sharedStmt = mysqli_prepare($conn, "
            SELECT dropoff_code
            FROM booking
            WHERE bus_id = ? AND location_id = ? AND booking_status = 'picked_up' AND dropoff_code IS NOT NULL
            LIMIT 1
        ");
        if ($sharedStmt) {
            $bId = (int) $booking['bus_id'];
            $lId = (int) $booking['location_id'];
            mysqli_stmt_bind_param($sharedStmt, "ii", $bId, $lId);
            mysqli_stmt_execute($sharedStmt);
            $sharedRes = mysqli_stmt_get_result($sharedStmt);
            $sharedRow = mysqli_fetch_assoc($sharedRes);
            mysqli_stmt_close($sharedStmt);
            if (!empty($sharedRow['dropoff_code'])) {
                $dropoffCode = $sharedRow['dropoff_code'];
            }
        }
    }

    if (!$dropoffCode) {
        $dropoffCode = (string) random_int(100000, 999999);
    }

    $updateStmt = mysqli_prepare($conn, "
        UPDATE booking
        SET dropoff_code = ?
        WHERE booking_id = ? AND user_id = ?
    ");
    if (!$updateStmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($updateStmt, "sii", $dropoffCode, $bookingId, $userId);
    if (mysqli_stmt_execute($updateStmt)) {
        mysqli_stmt_close($updateStmt);
        respondJson(200, "Drop-off code generated. Share this code with your driver.", [
            "booking_id" => $bookingId,
            "dropoff_code" => $dropoffCode
        ]);
    } else {
        $err = mysqli_stmt_error($updateStmt);
        mysqli_stmt_close($updateStmt);
        respondJson(500, $err ?: "Failed to generate drop-off code.");
    }
}

function completeRideByDriver($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "driver") {
        respondJson(401, "Only drivers can complete a drop-off.");
    }

    $driverUserId = (int) $verifyUser->user_id;
    $bookingId = isset($_POST['booking_id']) ? (int) $_POST['booking_id'] : 0;
    $otp = trim((string) ($_POST['otp'] ?? ''));

    if ($bookingId <= 0 || $otp === '') {
        respondJson(400, "Booking ID and drop-off OTP are required.");
    }

    $stmt = mysqli_prepare($conn, "
        SELECT bk.booking_id, bk.dropoff_code, bk.booking_status
        FROM booking bk
        INNER JOIN bus b ON bk.bus_id = b.bus_id
        WHERE bk.booking_id = ? AND b.user_id = ?
        LIMIT 1
    ");
    if (!$stmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($stmt, "ii", $bookingId, $driverUserId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $booking = mysqli_fetch_assoc($res);
    mysqli_stmt_close($stmt);

    if (!$booking) {
        respondJson(404, "Booking not found.");
    }

    if ($booking['booking_status'] !== 'picked_up') {
        respondJson(400, "Passenger is not currently on board.");
    }

    $expectedCode = (string) ($booking['dropoff_code'] ?? '');
    if ($expectedCode === '') {
        respondJson(400, "Passenger has not clicked Complete Ride to generate a drop-off code yet.");
    }

    if (!hash_equals($expectedCode, $otp)) {
        respondJson(400, "Invalid drop-off OTP.");
    }

    $updateStmt = mysqli_prepare($conn, "
        UPDATE booking bk
        INNER JOIN bus b ON bk.bus_id = b.bus_id
        SET bk.booking_status = 'completed', bk.dropped_at = NOW()
        WHERE bk.booking_id = ? AND b.user_id = ?
    ");
    if (!$updateStmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($updateStmt, "ii", $bookingId, $driverUserId);
    if (mysqli_stmt_execute($updateStmt)) {
        mysqli_stmt_close($updateStmt);
        respondJson(200, "Ride completed and stopped!", [
            "booking_id" => $bookingId,
            "booking_status" => "completed"
        ]);
    } else {
        $err = mysqli_stmt_error($updateStmt);
        mysqli_stmt_close($updateStmt);
        respondJson(500, $err ?: "Failed to complete ride.");
    }
}

function cancelBooking($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "user") {
        respondJson(401, "Only traveler accounts can cancel a ride.");
    }

    $userId = (int) $verifyUser->user_id;
    $bookingId = isset($_POST['booking_id']) ? (int) $_POST['booking_id'] : 0;

    if ($bookingId <= 0) {
        respondJson(400, "Valid booking_id is required.");
    }

    $stmt = mysqli_prepare($conn, "
        UPDATE booking
        SET booking_status = 'cancelled'
        WHERE booking_id = ? AND user_id = ? AND booking_status IN ('pending', 'accepted')
    ");
    if (!$stmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($stmt, "ii", $bookingId, $userId);
    if (mysqli_stmt_execute($stmt)) {
        $affected = mysqli_stmt_affected_rows($stmt);
        mysqli_stmt_close($stmt);
        if ($affected === 0) {
            respondJson(404, "Active booking not found or already closed.");
        }
        respondJson(200, "Ride cancelled successfully.", [
            "booking_id" => $bookingId,
            "booking_status" => "cancelled"
        ]);
    } else {
        $err = mysqli_stmt_error($stmt);
        mysqli_stmt_close($stmt);
        respondJson(500, $err ?: "Failed to cancel ride.");
    }
}

function getUserBookings($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "user") {
        respondJson(401, "Only traveler accounts can view booking history.");
    }

    $userId = (int) $verifyUser->user_id;

    $stmt = mysqli_prepare($conn, "
        SELECT
            bk.*,
            b.bus_number,
            b.vehicle_type,
            du.name AS driver_name,
            du.phone AS driver_phone,
            r.route_name,
            l.place_name,
            l.place_category,
            l.city_region
        FROM booking bk
        INNER JOIN bus b ON bk.bus_id = b.bus_id
        INNER JOIN users du ON b.user_id = du.user_id
        LEFT JOIN route r ON b.route_id = r.route_id
        INNER JOIN location l ON bk.location_id = l.location_id
        WHERE bk.user_id = ?
        ORDER BY bk.booking_id DESC
    ");
    if (!$stmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($stmt, "i", $userId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $bookings = $res ? $res->fetch_all(MYSQLI_ASSOC) : [];
    mysqli_stmt_close($stmt);

    foreach ($bookings as &$bk) {
        unset($bk['ride_otp']);
        if ($bk['booking_status'] !== 'picked_up') {
            unset($bk['dropoff_code']);
        }
        $bk['user_coordinate'] = json_decode($bk['user_coordinate'] ?? 'null', true);
        $bk['pickup_stop'] = json_decode($bk['pickup_stop'] ?? 'null', true);
        $bk['dropoff_stop'] = json_decode($bk['dropoff_stop'] ?? 'null', true);
    }

    respondJson(200, "User bookings fetched successfully.", [
        "bookings" => $bookings
    ]);
}

function getAllBookings($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || $verifyUser->role !== "admin") {
        respondJson(401, "Only admins can view all bookings history.");
    }

    $sql = "
        SELECT
            bk.*,
            pu.name AS passenger_name,
            pu.phone AS passenger_phone,
            pu.email AS passenger_email,
            b.bus_number,
            b.vehicle_type,
            du.name AS driver_name,
            du.phone AS driver_phone,
            r.route_name,
            l.place_name,
            l.city_region
        FROM booking bk
        INNER JOIN users pu ON bk.user_id = pu.user_id
        INNER JOIN bus b ON bk.bus_id = b.bus_id
        INNER JOIN users du ON b.user_id = du.user_id
        LEFT JOIN route r ON b.route_id = r.route_id
        INNER JOIN location l ON bk.location_id = l.location_id
        ORDER BY bk.booking_id DESC
    ";

    $res = mysqli_query($conn, $sql);
    if (!$res) {
        respondJson(500, mysqli_error($conn));
    }

    $bookings = $res->fetch_all(MYSQLI_ASSOC);
    foreach ($bookings as &$bk) {
        unset($bk['ride_otp'], $bk['dropoff_code']);
        $bk['user_coordinate'] = json_decode($bk['user_coordinate'] ?? 'null', true);
        $bk['pickup_stop'] = json_decode($bk['pickup_stop'] ?? 'null', true);
        $bk['dropoff_stop'] = json_decode($bk['dropoff_stop'] ?? 'null', true);
    }

    respondJson(200, "All bookings fetched successfully.", [
        "bookings" => $bookings
    ]);
}
?>