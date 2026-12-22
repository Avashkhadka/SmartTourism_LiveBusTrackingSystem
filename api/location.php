<?php
header("Content-Type: application/json");
include '../config/conn.php';
include "../services/authFunctions.php";

$reqUri = $_SERVER['REQUEST_URI'];
$path = parse_url($reqUri, PHP_URL_PATH);

$route = explode("/", trim($path, "/"));
$headers = getallheaders();

$reqPath = end($route);
$GLOBALS['headers'] = getallheaders();

if (!isset($headers['Authorization'])) {
    http_response_code(400);
    echo json_encode(["error" => "No Authorization Code send"]);
    return;
}

switch ($reqPath) {
    case "getlocation":
        handleGetLocation($conn);
        break;
    case "getlocationbyid":
        handleGetLocationById($conn);
        break;
    default:
        http_response_code(400);
        echo json_encode(["error" => "use valid api end point"]);
        break;
}

function handleGetLocation($conn)
{
    $verifyUser = checkLogin($GLOBALS['headers']['Authorization']);
    if ($verifyUser) {
        $lim = 30;
        $offset = (int) isset($_GET['offset']) ? $_GET['offset'] - 1 : 0;
        if ($verifyUser->role == "user") {
            $sql = "SELECT 
                        l.*,
                        COALESCE(rv.average_rating, 0) AS average_rating,
                        COALESCE(rv.total_reviews, 0) AS total_reviews,
                        COALESCE(
                            JSON_ARRAYAGG(li.image_path),
                            JSON_ARRAY()
                        ) AS images
                    FROM location l
                    LEFT JOIN location_images li 
                        ON l.location_id = li.location_id
                    LEFT JOIN (
                        SELECT location_id, ROUND(AVG(rating), 1) AS average_rating, COUNT(*) AS total_reviews
                        FROM review
                        GROUP BY location_id
                    ) rv ON l.location_id = rv.location_id
                    WHERE l.status = 'approved'
                    GROUP BY l.location_id
                    LIMIT $lim OFFSET $offset;";
        } else if ($verifyUser->role == "admin") {
            $sql = "SELECT 
                        l.*,
                        u.name AS creator_name,
                        COALESCE(rv.average_rating, 0) AS average_rating,
                        COALESCE(rv.total_reviews, 0) AS total_reviews,
                        COALESCE(
                            JSON_ARRAYAGG(li.image_path),
                            JSON_ARRAY()
                        ) AS images
                    FROM location l
                    LEFT JOIN location_images li 
                        ON l.location_id = li.location_id
                    LEFT JOIN (
                        SELECT location_id, ROUND(AVG(rating), 1) AS average_rating, COUNT(*) AS total_reviews
                        FROM review
                        GROUP BY location_id
                    ) rv ON l.location_id = rv.location_id
                    LEFT JOIN users u
                        ON l.created_by = u.user_id
                    GROUP BY l.location_id
                    LIMIT $lim OFFSET $offset;";
        }
        $res = $conn->query($sql);
        if ($res) {
            $data = $res->fetch_all(MYSQLI_ASSOC);
            http_response_code(200);
            echo json_encode(["location" => $data]);
            return;
        } else {
            http_response_code(400);
            echo json_encode(["error" => "Failed to fetch location"]);
            return;
        }
        // $sql = 
    } else {
        http_response_code(401);
        echo json_encode(["error" => "U dont have access to use the resource", "b" => $verifyUser]);
        return;
    }
}

function handleGetLocationById($conn)
{
    $verifyUser = checkLogin($GLOBALS['headers']['Authorization']);
    if (!$verifyUser) {
        http_response_code(401);
        echo json_encode(["error" => "U dont have access to use the resource"]);
        return;
    }

    $locationId = isset($_GET['location_id']) ? (int) $_GET['location_id'] : 0;
    if ($locationId <= 0) {
        http_response_code(400);
        echo json_encode(["error" => "Valid location_id is required"]);
        return;
    }

    $whereStatus = $verifyUser->role === "user" ? "AND l.status = 'approved'" : "";
    $sql = "SELECT
                l.*,
                COALESCE(
                    JSON_ARRAYAGG(li.image_path),
                    JSON_ARRAY()
                ) AS images
            FROM location l
            LEFT JOIN location_images li
                ON l.location_id = li.location_id
            WHERE l.location_id = ? $whereStatus
            GROUP BY l.location_id
            LIMIT 1";

    $stmt = mysqli_prepare($conn, $sql);
    if (!$stmt) {
        http_response_code(500);
        echo json_encode(["error" => "Failed to prepare query"]);
        return;
    }

    mysqli_stmt_bind_param($stmt, "i", $locationId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $location = mysqli_fetch_assoc($res);
    mysqli_stmt_close($stmt);

    if (!$location) {
        http_response_code(404);
        echo json_encode(["error" => "Location not found"]);
        return;
    }

    $decodedImages = json_decode($location['images'] ?? '[]', true);
    $location['images'] = is_array($decodedImages)
        ? array_values(array_filter($decodedImages))
        : [];

    http_response_code(200);
    echo json_encode(["location" => $location]);
}

?>