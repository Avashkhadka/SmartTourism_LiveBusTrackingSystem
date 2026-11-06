<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>User Profile - Khoja</title>
    <?php include '../../includes/headerLinks.php' ?>
</head>

<body>
    <div class="max-w-9xl mx-auto" id="profile-container">
        <?php RenderNavbar("profile") ?>

        <section class="flex flex-col gap-6 py-8 page-container">
            <div class="flex flex-col gap-2">
                <div class="font-semibold text-4xl mt-2">My Profile</div>
                <div class="color-gray font-medium text-sm">
                    View your account details, update your password, and manage your saved places.
                </div>
            </div>

            <div class="grid md:grid-cols-2 sm:grid-cols-1 gap-6 w-full">
                <!-- User Information Section -->
                <div class="bg-white p-6 border-gray rounded-2xl flex flex-col gap-5 shadow-sm">
                    <div class="flex justify-between items-center bg-secondary-light border-gray rounded-2xl p-4">
                        <div class="flex items-center gap-4">
                            <div id="profile-avatar"
                                class="h-14 w-14 rounded-full bg-secondary text-white font-bold text-xl flex justify-center items-center shadow-sm">
                                <?php echo strtoupper(substr($_SESSION['user_name'] ?? 'U', 0, 1)); ?>
                            </div>
                            <div class="flex flex-col gap-1">
                                <h2 id="profile-header-name" class="text-xl font-bold text-black">
                                    <?php echo htmlspecialchars($_SESSION['user_name'] ?? 'User'); ?>
                                </h2>
                                <span id="profile-header-email" class="text-xs color-gray font-medium">
                                    <?php echo htmlspecialchars($_SESSION['user_email'] ?? ''); ?>
                                </span>
                            </div>
                        </div>
                        <span id="profile-role-badge"
                            class="text-xs font-bold px-3 py-1 rounded-full bg-skin color-warm uppercase">
                            <?php echo htmlspecialchars($_SESSION['role'] ?? 'user'); ?>
                        </span>
                    </div>

                    <div id="profile-info-grid" class="grid sm:grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                        <div class="bgcolor-ternary border-gray rounded-xl p-3 flex items-center gap-3">
                            <div class="h-9 w-9 rounded-full bg-white border-gray flex justify-center items-center color-secondary">
                                <i class="fa-solid fa-user"></i>
                            </div>
                            <div class="flex flex-col">
                                <span class="color-gray text-xs">Full Name</span>
                                <span class="font-semibold text-black">
                                    <?php echo htmlspecialchars($_SESSION['user_name'] ?? 'Loading...'); ?>
                                </span>
                            </div>
                        </div>
                        <div class="bgcolor-ternary border-gray rounded-xl p-3 flex items-center gap-3">
                            <div class="h-9 w-9 rounded-full bg-white border-gray flex justify-center items-center color-secondary">
                                <i class="fa-solid fa-envelope"></i>
                            </div>
                            <div class="flex flex-col">
                                <span class="color-gray text-xs">Email</span>
                                <span class="font-semibold text-black">
                                    <?php echo htmlspecialchars($_SESSION['user_email'] ?? 'Loading...'); ?>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Change Password Section -->
                <div class="bg-white p-6 border-gray rounded-2xl flex flex-col gap-4 shadow-sm">
                    <div class="border-b-gray pb-3">
                        <h2 class="text-xl font-semibold text-black">Change Password</h2>
                    </div>

                    <form id="change-password-form" class="flex flex-col gap-3">
                        <?php
                        Input([
                            'id' => 'old_password',
                            'label' => 'Old Password',
                            'type' => 'password',
                            'placeholder' => 'Enter your current password',
                            'dclass' => 'w-full flex-col',
                        ]);

                        Input([
                            'id' => 'new_password',
                            'label' => 'New Password',
                            'type' => 'password',
                            'placeholder' => 'Minimum 8 characters',
                            'dclass' => 'w-full flex-col',
                        ]);

                        Input([
                            'id' => 'confirm_password',
                            'label' => 'Confirm New Password',
                            'type' => 'password',
                            'placeholder' => 'Re-enter new password',
                            'dclass' => 'w-full flex-col',
                        ]);
                        ?>

                        <div class="flex justify-end mt-2">
                            <button type="submit"
                                class="no-underline w-fit bg-secondary font-semibold py-2 px-6 border-none rounded-full nav-link-item-hover text-white">
                                Update Password
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <?php if (isset($_SESSION['role']) && $_SESSION['role'] === 'user') { ?>
                <!-- Saved Places Section -->
                <div class="flex flex-col gap-4 mt-2">
                    <div class="flex justify-between items-center">
                        <h2 class="text-2xl font-semibold text-black">Saved Places</h2>
                        <span id="saved-places-count" class="text-sm color-gray font-medium">0 Places</span>
                    </div>

                    <div id="saved-places-container" class="grid sm:grid-cols-1 md:grid-cols-3 gap-4">
                        <div class="w-full p-16 text-black rounded-lg text-lg text-center border-gray">
                            Loading saved places...
                        </div>
                    </div>
                </div>
            <?php } ?>
        </section>

        <?php Footer() ?>
    </div>

    <?php include '../../includes/footerlinks.php' ?>
</body>

</html>
