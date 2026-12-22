<?php

createDB();

include 'conn.php';
if (!$conn) {
    die("connection error ..." . mysqli_connect_error());
} else {
    TableUser($conn);
    createAdmin($conn);
    createDriverDocuments($conn);
    createRouteTable($conn);
    createBusTable($conn);
    createLocationTable($conn);
    createSavedPlaceTable($conn);
    createBookingTable($conn);
    createReviewTable($conn);
    // populateInitialLocationData($conn);
    // addLocationInformation($conn);
}



function createDB()
{
    $conn = mysqli_connect("localhost", "root", "");
    $sql = "CREATE DATABASE IF NOT EXISTS stabns";
    $res = mysqli_query($conn, $sql);
    if ($res) {
        echo "<br> Database Created Successfully!!! ";
    }

}

function TableUser($conn)
{
    $sql = "CREATE TABLE IF NOT EXISTS users 
            (
            user_id int PRIMARY KEY AUTO_INCREMENT,
            name varchar(255) not null,
            email varchar(255) not null unique,
            nationality varchar(255) not null,
            country varchar(255) not null,
            city varchar(255) not null,
            phone bigint unique not null,
            password varchar(255) not null,
            profile_image varchar(255) not null,
            role varchar(255) not null,
            created_at TIMESTAMP default current_timestamp
            );";
    $res = mysqli_query($conn, $sql);
    if ($res) {
        echo "<br> User Table Created Successfully!!! ";
    }
}

function createAdmin($conn)
{
    $pwh = password_hash("@Admin123", PASSWORD_DEFAULT);

    $sql = "INSERT IGNORE INTO users (name,email,nationality,country,city,phone,password,profile_image,role) values('Admin','admin@gmail.com','Nepali','Nepal','Kathmandu','9841286400','$pwh','assets/profiles/admin.png','admin')";
    $res = mysqli_query($conn, $sql);
    if ($res) {
        echo "<br> Admin Created Successfully!!! ";
    }
}




function createDriverDocuments($conn)
{
    $sql = "CREATE TABLE  if not exists  driver_documents(

        document_id INT AUTO_INCREMENT PRIMARY KEY,

        user_id INT NOT NULL,
        license_number VARCHAR(100) NOT NULL UNIQUE,
        license_type VARCHAR(50) NOT NULL,
        license_issue_date DATE NOT NULL,
        license_expiry_date DATE NOT NULL,
        issuing_office VARCHAR(255) NOT NULL,
        year_of_experience INT NOT NULL,

        bill_book_front_photo VARCHAR(255)  default Null,
        bill_book_back_photo VARCHAR(255) default Null,
        bill_book_status VARCHAR(255) DEFAULT 'missing', 

        driving_license_front_photo VARCHAR(255) default Null,
        driving_license_back_photo VARCHAR(255)  default Null,
        driving_license_status VARCHAR(255) DEFAULT 'missing', 

        insurance_document_front_photo VARCHAR(255) default Null,
        insurance_document_back_photo  VARCHAR(255)  default Null,
        insurance_document_status VARCHAR(255) DEFAULT 'missing', 


        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,


        FOREIGN KEY (user_id) REFERENCES users(user_id)
    )";


    $res = mysqli_query($conn, $sql);

    if ($res) {
        echo "<br>Driver Documents Table Created Successfully!!!";
    } else {
        echo "<br>Error Creating Driver Documents Table: " . mysqli_error($conn);
    }
}

function createRouteTable($conn)
{
    $sql = "CREATE TABLE IF NOT EXISTS route(
        route_id INT AUTO_INCREMENT PRIMARY KEY,
        route_name VARCHAR(255) DEFAULT NULL,
        distance DECIMAL(10,2) DEFAULT NULL,
        total_stops INT DEFAULT NULL,
        route_stops JSON DEFAULT NULL
    )";

    $res = mysqli_query($conn, $sql);
    if ($res) {
        echo "<br>Route Table Created Successfully!!!";
    } else {
        echo "<br>Error Creating Route Table: " . mysqli_error($conn);
    }
}
function createBusTable($conn)
{
    $sql = "CREATE TABLE IF NOT EXISTS bus(
        bus_id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT DEFAULT NULL,
        route_id INT DEFAULT NULL,
        bus_number VARCHAR(100) DEFAULT NULL,
        vehicle_type VARCHAR(100) DEFAULT NULL,
        seat_capacity INT DEFAULT NULL,
        current_latitude DECIMAL(10,8) DEFAULT NULL,
        current_longitude DECIMAL(11,8) DEFAULT NULL,
        bill_book_no VARCHAR(100) DEFAULT NULL,
        insurance_number VARCHAR(100) DEFAULT NULL,
        bus_image JSON DEFAULT NULL,
        status VARCHAR(50) DEFAULT 'PENDING',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (user_id) REFERENCES users(user_id),
        FOREIGN KEY (route_id) REFERENCES route(route_id)
    )";

    $res = mysqli_query($conn, $sql);
    if ($res) {
        echo "<br>Bus Table Created Successfully!!!";
    } else {
        echo "<br>Error Creating Bus Table: " . mysqli_error($conn);
    }
}





function createLocationTable($conn)
{
    $sql = " CREATE TABLE IF NOT EXISTS location (
        location_id INT AUTO_INCREMENT PRIMARY KEY,

        place_name VARCHAR(100) NOT NULL,
        short_pitch TEXT NOT NULL,
        place_category VARCHAR(50) NOT NULL,

        latitude DECIMAL(10,8) NOT NULL,
        longitude DECIMAL(11,8) NOT NULL,
        city_region VARCHAR(100) NOT NULL,
        nearest_landmark VARCHAR(255),

        opening_hours TIME,
        closing_hours TIME,
        best_time_to_visit VARCHAR(100),
        entry_fee DECIMAL(10,2) DEFAULT 0.00,
        how_to_reach TEXT,

        amenities JSON,
        vibe JSON,

        contribute_aggrement BOOLEAN NOT NULL DEFAULT FALSE,

        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',

        created_by INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (created_by)
            REFERENCES users(user_id)
    );

    CREATE TABLE IF NOT EXISTS location_images (
        image_id INT AUTO_INCREMENT PRIMARY KEY,

        location_id INT NOT NULL,
        image_path VARCHAR(255) NOT NULL,

        FOREIGN KEY (location_id)
            REFERENCES location(location_id)
            ON DELETE CASCADE
    );
    ";

    $res = mysqli_multi_query($conn, $sql);

    if ($res) {
        while (mysqli_more_results($conn) && mysqli_next_result($conn)) {
            $extraResult = mysqli_store_result($conn);
            if ($extraResult) {
                mysqli_free_result($extraResult);
            }
        }
        echo "<br>Location and its Image Table Created Successfully!!!";
    } else {
        echo "<br>Error: " . mysqli_error($conn);
    }
}

function createSavedPlaceTable($conn)
{
    $sql = "CREATE TABLE IF NOT EXISTS saved_place(
        saved_id INT AUTO_INCREMENT PRIMARY KEY,
        location_id INT NOT NULL,
        user_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        UNIQUE KEY unique_saved_place (user_id, location_id),
        FOREIGN KEY (location_id) REFERENCES location(location_id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    )";

    $res = mysqli_query($conn, $sql);
    if ($res) {
        echo "<br>Saved Place Table Created Successfully!!!";
    } else {
        echo "<br>Error Creating Saved Place Table: " . mysqli_error($conn);
    }
}

function createBookingTable($conn)
{
    $sql = "CREATE TABLE IF NOT EXISTS booking(
        booking_id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        bus_id INT NOT NULL,
        location_id INT NOT NULL,
        booking_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        booking_status ENUM('pending', 'accepted', 'picked_up', 'rejected', 'cancelled', 'completed') DEFAULT 'pending',
        user_coordinate JSON NOT NULL,
        fare DECIMAL(10,2) DEFAULT NULL,
        pickup_stop JSON DEFAULT NULL,
        dropoff_stop JSON DEFAULT NULL,
        ride_otp VARCHAR(10) DEFAULT NULL,
        dropoff_code VARCHAR(10) DEFAULT NULL,
        picked_up_at TIMESTAMP NULL DEFAULT NULL,
        dropped_at TIMESTAMP NULL DEFAULT NULL,

        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
        FOREIGN KEY (bus_id) REFERENCES bus(bus_id) ON DELETE CASCADE,
        FOREIGN KEY (location_id) REFERENCES location(location_id) ON DELETE CASCADE
    )";

    $res = mysqli_query($conn, $sql);
    if ($res) {
        echo "<br>Booking Table Created Successfully!!!";
    } else {
        echo "<br>Error Creating Booking Table: " . mysqli_error($conn);
    }
}

function createReviewTable($conn)
{
    $sql = "CREATE TABLE IF NOT EXISTS review(
        review_id INT AUTO_INCREMENT PRIMARY KEY,
        location_id INT NOT NULL,
        user_id INT NOT NULL,
        rating TINYINT NOT NULL,
        comment TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (location_id) REFERENCES location(location_id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    )";

    $res = mysqli_query($conn, $sql);
    if ($res) {
        echo "<br>Review Table Created Successfully!!!";
    } else {
        echo "<br>Error Creating Review Table: " . mysqli_error($conn);
    }
}
function populateInitialLocationData($conn)
{

    $jsonPath = __DIR__ . "/../assets/data/InitialLocationData.json";
    if (!file_exists($jsonPath)) {
        die("locations.json not found.");
    }

    $locations = json_decode(file_get_contents($jsonPath), true);

    $count = 0;

    foreach ($locations as $loc) {

        $name = $conn->real_escape_string($loc['name']);
        $description = $conn->real_escape_string($loc['description']);
        $latitude = $loc['latitude'];
        $longitude = $loc['longitude'];
        $category = $conn->real_escape_string($loc['category']);
        $famous_for = $conn->real_escape_string($loc['famous_for']);
        $image = $conn->real_escape_string(json_encode($loc['image']));
        $status = $conn->real_escape_string($loc['status']);

        $sql = "INSERT INTO location
                (name, description, latitude, longitude, category, famous_for, image, status, created_by)
                VALUES (
                    '$name',
                    '$description',
                     $latitude,
                     $longitude,
                    '$category',
                    '$famous_for',
                    '$image',
                    '$status',
                    '1'
                )";

        if (mysqli_query($conn, $sql)) {
            $count++;
        } else {
            echo "Error: " . $conn->error . "<br>";
        }
    }
}



?>