// Upload a file straight from the browser to Backblaze B2.
// From src/GlobalFunctions.tsx. Logging and commented-out code removed;
// the bucket's public address is replaced with FILE_BASE_URL.
//
// The Netlify function only hands out a short-lived upload URL and token,
// so the file itself never passes through our server. B2 checks the
// SHA-1 we send against the bytes it receives and rejects a corrupt upload.

export async function uploadFileToBackblaze({
    file,
    fileName,
    folderType,
}: {
    file: File;
    fileName: string;
    folderType: string;
}): Promise<{ link?: string }> {
    try {
        const metadata = await checkMetadata();
        const sha1Checksum = await calculateSHA1(await readFileContent(file));

        const detailsResponse = await fetch(`${baseUrl}/uploaddetails`);
        if (!detailsResponse.ok) {
            throw new Error("Failed to get upload details");
        }
        const responseText = await detailsResponse.json();

        // B2 keeps every version of a file name, so delete the old one first:
        // a re-uploaded profile picture replaces the last one instead of piling up.
        const listData = await fetch(`${baseUrl}/listfilenames?fileName=${encodeURIComponent(fileName)}`);
        if (listData.ok) {
            const listDataJson = await listData.json();
            for (let i = 0; i < listDataJson.files.length; i++) {
                if (listDataJson.files[i].fileName === fileName) {
                    const deleteResponse = await fetch(`${baseUrl}/deletefile`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            fileName: fileName,
                            fileId: listDataJson.files[i].fileId,
                        }),
                    });
                    if (!deleteResponse.ok) {
                        throw new Error("Failed to delete file");
                    }
                }
            }
        }

        const uploadResponse = await fetch(responseText.uploadUrl, {
            method: "POST",
            headers: {
                Authorization: responseText.uploadAuthorizationToken,
                "X-Bz-File-Name": fileName,
                "Content-Type": file.type,
                "Content-Length": file.size.toString(),
                "X-Bz-Content-Sha1": sha1Checksum,
            },
            body: file,
        });

        if (uploadResponse.ok) {
            const data = await uploadResponse.json();
            const filelink = `${FILE_BASE_URL}/${data.fileName}`;

            if (folderType === "profileimages") {
                // Keep the auth metadata and the role's profile row in step.
                await supabase.auth.updateUser({ data: { imgurl: filelink } });
                const table = getTableName(metadata?.role);
                if (table) {
                    const { error } = await supabase
                        .from(table)
                        .update({ imgurl: filelink })
                        .match({ email: metadata?.email });
                    if (error) {
                        throw new Error("Error inserting file into database");
                    }
                }
            }
            return { link: filelink };
        } else {
            throw new Error("File upload failed");
        }
    } catch (error) {
        console.error("Error during file upload:", error);
        return {};
    }
}
