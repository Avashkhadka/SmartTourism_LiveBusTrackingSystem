<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Khoja - Avash khadka</title>
    <?php include '../../includes/headerLinks.php' ?>
</head>

<body>
    <div class="max-w-9xl mx-auto" id="live-map-container">
        <?php RenderNavbar("live-map") ?>
        <section class="relative">
            <div class="absolute z-9999 bg-body border-gray shadow-lg rounded-2xl flex flex-col gap-3 p-4"
                style="top:1rem;left:1rem;width:17rem;max-height:75vh;overflow-y:auto;">
                <div class="flex gap-2">
                    <button class="bg-white py-2 px-3 border-gray rounded-lg text-xs font-semibold flex-1 cursor-pointer" id="center-map">Center</button>
                    <button class="bg-white py-2 px-3 border-gray rounded-lg text-xs font-semibold cursor-pointer" id="clear-track-btn" style="display:none;">Clear</button>
                </div>
                <div id="tracked-bus-panel" class="flex flex-col gap-2 text-xs color-gray">
                    <span>Click any bus on the map and press <strong>Track Route</strong> to view its Start → End track.</span>
                </div>
            </div>
            <div id="liveMap" class="relative h-screen"></div>
        </section>
        <?php Footer() ?>
    </div>
    <?php include '../../includes/footerlinks.php' ?>
</body>

</html>