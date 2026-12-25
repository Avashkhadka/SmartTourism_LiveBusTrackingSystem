
import { LoadFunction } from "./adminDashboard.js";
import { LoadAdminBookings } from "./adminBookings.js";
import { LoadAuthHandler } from "./auth.js";
import { LoadBusBooking } from "./book_bus.js";
import { LoadBusApproval } from "./bus_request.js";
import { LoadContribute } from "./contirbute.js";
import { loadDiscoverpage } from "./discoverPage.js";
import { LoadDriverApproval } from "./driver-approvals.js";
import { LoadDriverDashboard } from "./driverDashboard.js";
import { LoadDriverHistory } from "./driverHistory.js";
import { LoadDriverRoute } from "./driverRoute.js";
import { loadDriverDocumentation } from "./driverdocument.js";
import { LoadDriversSignUp } from "./drivers-sign-up.js";
import { LoadIntersectionObserver } from "./intersectionObserver.js";
import { handleLiveMap } from "./livemap.js";
import { LoadLoationApproval } from "./location-approval.js";
import { HandleOtp } from "./otpPage.js";
import { LoadRegisterBus } from "./register-bus.js";
import { LoadRouteBuild } from "./route-build.js";
import { LoadProfile } from "./profile.js";
import { LoadPickupRoute } from "./pickupRoute.js";
import { LoadBookingHistory } from "./bookingHistory.js";
import { HandleViewLocation } from "./viewLocation.js";

document.addEventListener("DOMContentLoaded", () => {
    LoadAuthHandler();
    LoadDriversSignUp();
    loadDiscoverpage();
    handleLiveMap();
    LoadContribute();
    LoadLoationApproval();
    LoadDriverDashboard()
    LoadDriverHistory()
    LoadDriverRoute()
    loadDriverDocumentation()
    LoadDriverApproval();
    LoadRegisterBus();
    LoadRouteBuild();
    LoadBusApproval();
    LoadBusBooking();
    LoadFunction();
    LoadAdminBookings();
    HandleOtp()
    LoadProfile();
    LoadPickupRoute();
    LoadBookingHistory();

    LoadIntersectionObserver();
    HandleViewLocation();
});
