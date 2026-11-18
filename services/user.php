<?php

function getAuthenticatedUser($conn)
{
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (!$authHeader) {
        respondJson(401, "Authorization required");
    }

    $verifyUser = checkLogin($authHeader);
    if (!$verifyUser || empty($verifyUser->user_id)) {
        respondJson(401, "Invalid or expired token");
    }

    return $verifyUser;
}

function getProfile($conn)
{
    $verifyUser = getAuthenticatedUser($conn);
    $userId = (int) $verifyUser->user_id;

    $stmt = mysqli_prepare(
        $conn,
        "SELECT user_id, name, email, nationality, country, city, phone, profile_image, role, created_at FROM users WHERE user_id = ? LIMIT 1"
    );

    if (!$stmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($stmt, "i", $userId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $user = mysqli_fetch_assoc($res);
    mysqli_stmt_close($stmt);

    if (!$user) {
        respondJson(404, "User not found");
    }

    respondJson(200, "Profile fetched successfully.", ["user" => $user]);
}

function changePassword($conn)
{
    $verifyUser = getAuthenticatedUser($conn);
    $userId = (int) $verifyUser->user_id;

    $oldPassword = $_POST['old_password'] ?? '';
    $newPassword = $_POST['new_password'] ?? '';
    $confirmPassword = $_POST['confirm_password'] ?? '';

    if (!trim($oldPassword) || !trim($newPassword)) {
        respondJson(400, "Old password and new password are required.");
    }

    if (strlen($newPassword) < 8) {
        respondJson(400, "New password must be at least 8 characters.");
    }

    if ($confirmPassword !== '' && $newPassword !== $confirmPassword) {
        respondJson(400, "New password and confirm password do not match.");
    }

    if ($oldPassword === $newPassword) {
        respondJson(400, "New password must be different from old password.");
    }

    $stmt = mysqli_prepare($conn, "SELECT password FROM users WHERE user_id = ? LIMIT 1");
    if (!$stmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($stmt, "i", $userId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $user = mysqli_fetch_assoc($res);
    mysqli_stmt_close($stmt);

    if (!$user) {
        respondJson(404, "User not found.");
    }

    if (!password_verify($oldPassword, $user['password'])) {
        respondJson(400, "Incorrect old password.");
    }

    $hashedPassword = password_hash($newPassword, PASSWORD_DEFAULT);
    $updateStmt = mysqli_prepare($conn, "UPDATE users SET password = ? WHERE user_id = ?");
    if (!$updateStmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($updateStmt, "si", $hashedPassword, $userId);

    if (mysqli_stmt_execute($updateStmt)) {
        mysqli_stmt_close($updateStmt);
        respondJson(200, "Password changed successfully.");
    } else {
        $error = mysqli_stmt_error($updateStmt);
        mysqli_stmt_close($updateStmt);
        respondJson(500, $error ?: "Failed to update password.");
    }
}

function toggleSavedPlace($conn)
{
    $verifyUser = getAuthenticatedUser($conn);
    if ($verifyUser->role !== "user") {
        respondJson(403, "Only traveler accounts can save places.");
    }
    $userId = (int) $verifyUser->user_id;
    $locationId = isset($_POST['location_id']) ? (int) $_POST['location_id'] : 0;

    if ($locationId <= 0) {
        respondJson(400, "Valid location ID is required.");
    }

    $checkStmt = mysqli_prepare(
        $conn,
        "SELECT saved_id FROM saved_place WHERE user_id = ? AND location_id = ? LIMIT 1"
    );
    if (!$checkStmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($checkStmt, "ii", $userId, $locationId);
    mysqli_stmt_execute($checkStmt);
    $res = mysqli_stmt_get_result($checkStmt);
    $existing = mysqli_fetch_assoc($res);
    mysqli_stmt_close($checkStmt);

    if ($existing) {
        $deleteStmt = mysqli_prepare(
            $conn,
            "DELETE FROM saved_place WHERE user_id = ? AND location_id = ?"
        );
        if (!$deleteStmt) {
            respondJson(500, mysqli_error($conn));
        }
        mysqli_stmt_bind_param($deleteStmt, "ii", $userId, $locationId);
        if (mysqli_stmt_execute($deleteStmt)) {
            mysqli_stmt_close($deleteStmt);
            respondJson(200, "Removed from saved places.", [
                "saved" => false,
                "location_id" => $locationId
            ]);
        } else {
            $error = mysqli_stmt_error($deleteStmt);
            mysqli_stmt_close($deleteStmt);
            respondJson(500, $error ?: "Failed to remove saved place.");
        }
    }

    $insertStmt = mysqli_prepare(
        $conn,
        "INSERT INTO saved_place (location_id, user_id) VALUES (?, ?)"
    );
    if (!$insertStmt) {
        respondJson(500, mysqli_error($conn));
    }
    mysqli_stmt_bind_param($insertStmt, "ii", $locationId, $userId);

    if (mysqli_stmt_execute($insertStmt)) {
        $savedId = mysqli_insert_id($conn);
        mysqli_stmt_close($insertStmt);
        respondJson(200, "Place saved successfully.", [
            "saved" => true,
            "saved_id" => $savedId,
            "location_id" => $locationId
        ]);
    } else {
        $error = mysqli_stmt_error($insertStmt);
        mysqli_stmt_close($insertStmt);
        respondJson(500, $error ?: "Failed to save place.");
    }
}

function getSavedPlaces($conn)
{
    $verifyUser = getAuthenticatedUser($conn);
    if ($verifyUser->role !== "user") {
        respondJson(403, "Only traveler accounts can access saved places.");
    }
    $userId = (int) $verifyUser->user_id;

    $sql = "SELECT
                sp.saved_id,
                sp.location_id,
                sp.user_id,
                sp.created_at AS saved_at,
                l.place_name,
                l.short_pitch,
                l.place_category,
                l.city_region,
                l.nearest_landmark,
                l.entry_fee,
                l.latitude,
                l.longitude,
                COALESCE(
                    JSON_ARRAYAGG(li.image_path),
                    JSON_ARRAY()
                ) AS images
            FROM saved_place sp
            INNER JOIN location l ON sp.location_id = l.location_id
            LEFT JOIN location_images li ON l.location_id = li.location_id
            WHERE sp.user_id = ?
            GROUP BY sp.saved_id, l.location_id
            ORDER BY sp.saved_id DESC";

    $stmt = mysqli_prepare($conn, $sql);
    if (!$stmt) {
        respondJson(500, mysqli_error($conn));
    }

    mysqli_stmt_bind_param($stmt, "i", $userId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $places = $res ? $res->fetch_all(MYSQLI_ASSOC) : [];
    mysqli_stmt_close($stmt);

    foreach ($places as &$place) {
        $decodedImages = json_decode($place['images'] ?? '[]', true);
        $place['images'] = is_array($decodedImages)
            ? array_values(array_filter($decodedImages))
            : [];
    }

    respondJson(200, "Saved places fetched successfully.", [
        "saved_places" => $places
    ]);
}
