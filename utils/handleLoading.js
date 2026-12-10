export function handleLoading(isLoading, options = {}) {
    document.body.style.overflow = isLoading ? "hidden" : "auto";

    const existingOverlay = document.getElementById("loading-overlay");

    // If loading is finished, remove existing overlay
    if (!isLoading) {
        if (existingOverlay) {
            existingOverlay.close();
            existingOverlay.remove();
        }
        return;
    }

    // If an overlay already exists, update optional message/cancel handler or return
    if (existingOverlay) {
        if (options.message) {
            const msgEl = existingOverlay.querySelector("#loading-overlay-message");
            if (msgEl) msgEl.textContent = options.message;
        }
        if (typeof options.onCancel === "function") {
            let cancelBtn = existingOverlay.querySelector("#loading-overlay-cancel");
            if (!cancelBtn) {
                cancelBtn = document.createElement("button");
                cancelBtn.type = "button";
                cancelBtn.id = "loading-overlay-cancel";
                cancelBtn.className = "mt-4 px-6 py-2 rounded-full bg-white text-black font-semibold text-sm border-gray cursor-pointer nav-link-item-hover";
                cancelBtn.textContent = options.cancelText || "Cancel Ride";
                existingOverlay.appendChild(cancelBtn);
            }
            cancelBtn.onclick = options.onCancel;
        }
        return;
    }

    // Create loading overlay
    const loadingOverlay = document.createElement("dialog");

    loadingOverlay.id = "loading-overlay";
    loadingOverlay.className = "loading-overlay";

    loadingOverlay.innerHTML = `
        <div class="loading-spinner">
            <div class="loader"></div>
        </div>
        ${options.message ? `<p id="loading-overlay-message" style="margin-top: 4.5rem;" class="text-white text-sm font-semibold text-center">${options.message}</p>` : ""}
    `;

    if (typeof options.onCancel === "function") {
        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.id = "loading-overlay-cancel";
        cancelBtn.className = "mt-4 px-6 py-2 rounded-full bg-white text-black font-semibold text-sm border-gray cursor-pointer nav-link-item-hover";
        cancelBtn.textContent = options.cancelText || "Cancel Ride";
        cancelBtn.addEventListener("click", options.onCancel);
        loadingOverlay.appendChild(cancelBtn);
    }

    document.body.appendChild(loadingOverlay);

    loadingOverlay.showModal();
}
