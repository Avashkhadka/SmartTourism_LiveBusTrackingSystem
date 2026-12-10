<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Khoja - Avash khadka</title>
    <?php include '../../includes/headerLinks.php' ?>
</head>

<body>
    <div class="max-w-9xl  mx-auto reveal" id="view_page_container">
        <?php RenderNavbar("") ?>
        <section class=" reveal flex flex-col gap-2 place-container">
            <div class="place-header">
                <div>Discover</div> / <div class="category-head head ">Temples</div> / <span
                    id="placeName-head-title">Mahabodhi Temple</span>
            </div>
            <div class="view-location-image-container mt-2">
                <div class="mainImage-container">
                    <img src="" class=" h-64 w-full object-cover " id="coverImage" alt="">
                    <div class="location-image-overlay">
                        <div class="location-category-head"> LIVE . <span class="category-head">TEMPLES</span></div>
                        <div class="location-image-footer">
                            <div><span id="current-image-index">00</span> / <span id="total-image-count">00</span></div>
                            <div>
                                <div id="prev-image-btn" class="cursor-pointer"> <i class="fa-solid fa-angle-left"></i> </div>
                                <div id="next-image-btn" class="cursor-pointer"> <i class="fa-solid fa-angle-right"></i> </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="image-secondary-container" id="secondary-images-container"></div>
            </div>
            <main class="mt-8 reveal ">
                <div>
                    <div
                        class="color-secondary text-xs rounded-full font-bold mb-2 py-2 px-4 w-fit text-center bg-secondary-25 category-head">
                    </div>
                    <div class="location-heading-title">

                    </div>
                    <div class="location-heading-sub text-sm mt-2 color-gray">
                        <span id="location-rating-summary"> <i class="fa-solid fa-star" style="color: #f59e0b;"></i> No reviews yet</span><span class="totalDistance"> km
                            away</span><span><i class="fa-regular fa-alarm-clock"></i> time</span><span><i
                                class="fa-solid fa-user-group" style="color:#5B3A8E;"></i> crowd</span>
                    </div>
                    <div class="mt-6 text-lg font-semibold mb-2">About this place</div>
                    <p class=" text-sm color-gray" id="location-description"></p>
                    <div class="mt-6 text-lg font-semibold mb-4">
                        What's special
                    </div>
                    <div class="">
                        <div>Best at sunrise</div>
                        <div>photospot</div>
                        <div>Easy access</div>
                        <div>Local Tip</div>
                    </div>
                    <div class="mt-6 text-lg font-semibold mb-4 ">How to get there</div>

                    <div id="map" class="h-80 w-full rounded-2xl border-gray"></div>

                    <!-- Reviews & Ratings Section -->
                    <div class="mt-8 bg-white border-gray rounded-2xl p-6 flex flex-col gap-5 shadow-sm">
                        <div class="flex justify-between items-center border-b-gray pb-3">
                            <h2 class="text-xl font-semibold text-black">Reviews & Ratings</h2>
                            <span id="reviews-avg-badge"
                                class="text-xs font-bold px-3 py-1 rounded-full bg-skin color-warm">
                                No reviews yet
                            </span>
                        </div>

                        <form id="location-review-form" class="bgcolor-ternary border-gray rounded-xl p-4 flex flex-col gap-3">
                            <div class="flex justify-between items-center flex-wrap gap-2">
                                <span class="text-sm font-semibold text-black">Rate this place</span>
                                <div id="review-star-picker" class="flex gap-2 text-lg cursor-pointer">
                                    <i class="fa-solid fa-star review-star" data-rating="1" style="color: #f59e0b;"></i>
                                    <i class="fa-solid fa-star review-star" data-rating="2" style="color: #f59e0b;"></i>
                                    <i class="fa-solid fa-star review-star" data-rating="3" style="color: #f59e0b;"></i>
                                    <i class="fa-solid fa-star review-star" data-rating="4" style="color: #f59e0b;"></i>
                                    <i class="fa-solid fa-star review-star" data-rating="5" style="color: #f59e0b;"></i>
                                </div>
                                <input type="hidden" id="review-rating-input" name="rating" value="5">
                            </div>

                            <textarea
                                id="review-comment"
                                name="comment"
                                rows="3"
                                placeholder="Share your experience about this place..."
                                class="w-full border-gray rounded-lg p-3 text-sm bg-white"
                                style="resize: vertical; outline: none;"
                            ></textarea>

                            <div class="flex justify-end">
                                <button type="submit"
                                    class="py-2 px-6 bg-secondary text-white text-sm font-semibold border-none rounded-full cursor-pointer nav-link-item-hover">
                                    Post Review
                                </button>
                            </div>
                        </form>

                        <div id="location-reviews-list" class="flex flex-col gap-3">
                            <div class="p-6 text-center color-gray border-gray rounded-xl text-sm">
                                Loading reviews...
                            </div>
                        </div>
                    </div>

                </div>
                <div class="reveal rounded-2xl border-gray p-6 side-form">
                    <div class="color-gray text-xs font-base">ENTRY PRICE</div>
                    <div class="mt-2 flex justify-between">
                        <div class="text-black font-bold text-2xl" id="busEstEntryFeevl"></div>
                        <div
                            class=" flex justify-center items-center py-2 px-4 rounded-full bg-success-light text-success font-semibold text-xs">
                            Open now</div>
                    </div>
                    <div class="border-gray w-full my-4 rounded-full"></div>
                    <div>
                        <div class="flex justify-between my-4">
                            <div class="color-gray text-xs font-medium">ETA</div>
                            <div class="font-bold text-sm" id="busETA"></div>
                        </div>
                        <div class="flex justify-between my-4">
                            <div class="color-gray text-xs font-medium">Fare</div>
                            <div class="font-bold text-sm" id="busEstfair"></div>
                        </div>
                    </div>
                    <div class="flex flex-col gap-4 mt-6">

                        <a id="bookNowAnchor" class="py-3 flex justify-center items-center  text-white bg-secondary gap-2 font-medium shadow rounded-full no-underline nav-link-item-hover">Book
                            seat now <i class="fa-solid fa-arrow-right"></i></a>
                        <a href=""
                            class="py-3 flex justify-center items-center no-underline text-gray-800 shadow border border-gray-200 border-solid nav-link-item-hover rounded-full hover-bg-ternary gap-2 bg-white font-medium"><i
                                class="fa-regular fa-heart"></i> Save
                            Place </a>


                    </div>
                </div>
            </main>
            <section class="mt-8">
                <div class="font-semibold text-3xl">You might also like</div>
                <div id="near_this_place" class="discover_card_container mt-4 reveal"></div>
            </section>
        </section>
        <?php Footer() ?>
    </div>


    <?php include '../../includes/footerlinks.php' ?>
</body>

</html>