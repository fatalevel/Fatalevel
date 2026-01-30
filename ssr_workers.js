const SS_PATTERN = /SS = ss, ([\d.]+), (\d+),encrypt-method=([\w-]+),password=([\w\d]+)/g;
const CITY_PATTERN = /"city":"([^"]+)"/;

async function decryptAesCbc(encryptedText, key, iv) {
    const encryptedBytes = Uint8Array.from(atob(encryptedText), c => c.charCodeAt(0));
    
    const cryptoKey = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(key),
        { name: "AES-CBC" },
        false,
        ["decrypt"]
    );

    const decrypted = await crypto.subtle.decrypt(
        {
            name: "AES-CBC",
            iv: new TextEncoder().encode(iv),
        },
        cryptoKey,
        encryptedBytes
    );

    const padValue = new Uint8Array(decrypted)[decrypted.byteLength - 1];
    return new TextDecoder().decode(decrypted.slice(0, -padValue));
}

function extractAndFormatData(decryptedData) {
    const results = [];
    let match;
    
    while ((match = SS_PATTERN.exec(decryptedData)) !== null) {
        const [_, ip, port, method, password] = match;
        const formatted = `${method}:${password}@${ip}:${port}`;
        const base64Encoded = btoa(formatted)
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/, '');

        const cityMatch = decryptedData.match(new RegExp(`${ip}.*?"city":"([^"]+)"`));
        const city = cityMatch ? cityMatch[1] : "Unknown";

        results.push(`ss://${base64Encoded}#${encodeURIComponent(city)}`);
    }

    return results;
}

async function fetchAndDecrypt() {
    const url = "http://cnc07api.cnc07.com/api/cnc07iuapis";
    const key = "1kv10h7t*C3f8c@$";
    const iv = "@$6l&bxb5n35c2w9";

    try {
        const response = await fetch(url);
        const data = await response.json();
        const decryptedData = await decryptAesCbc(data.servers, key, iv);
        return decryptedData ? extractAndFormatData(decryptedData) : [];
    } catch (error) {
        console.error('Error:', error);
        return [];
    }
}

addEventListener('fetch', event => {
    event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
    const results = await fetchAndDecrypt();
    return new Response(results.join('\n'), {
        headers: { 'Content-Type': 'text/plain' }
    });
}