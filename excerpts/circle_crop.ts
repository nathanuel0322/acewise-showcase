// Turn the user's crop selection into a small, round profile picture.
// From src/components/global/UploadImagePopup.tsx. Commented-out code removed.
//
// The crop box is drawn on the on-screen image, which is scaled down, so the
// coordinates are scaled back up to the photo's real size before drawing.
// Everything runs in the browser on an OffscreenCanvas, and the result is
// compressed to 0.75 MB or less before it is uploaded.

async function onDownloadCropClick() {
    const image = imgRef.current;
    if (!image || !completedCrop) {
        throw new Error("Image or crop data is missing");
    }

    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;

    const offscreen = new OffscreenCanvas(completedCrop.width * scaleX, completedCrop.height * scaleY);
    const ctx = offscreen.getContext("2d", { alpha: true });

    if (!ctx) {
        throw new Error("No 2d context");
    }

    // White background, so the corners outside the circle aren't black in a JPEG
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, offscreen.width, offscreen.height);

    // Circular mask
    ctx.save();
    ctx.beginPath();
    ctx.arc(
        offscreen.width / 2,
        offscreen.height / 2,
        Math.min(offscreen.width, offscreen.height) / 2,
        0,
        2 * Math.PI
    );
    ctx.closePath();
    ctx.clip();

    ctx.drawImage(
        image,
        completedCrop.x * scaleX,
        completedCrop.y * scaleY,
        completedCrop.width * scaleX,
        completedCrop.height * scaleY,
        0,
        0,
        offscreen.width,
        offscreen.height
    );

    ctx.restore();

    const blob = await offscreen.convertToBlob({
        type: "image/jpeg",
        quality: 0.5,
    });

    const compressedFile = await imageCompression(blob as File, { maxSizeMB: 0.75 });

    // Named after the user's id, so a new picture overwrites the old one in storage
    const metadata = await checkMetadata();
    return new File([compressedFile], `${metadata?.id}.jpeg`, { type: "image/jpeg" });
}
