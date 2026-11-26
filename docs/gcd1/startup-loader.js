/* Engine-local download adapter. No service worker or hosting headers required. */
(() => {
    'use strict';
    const manifest = JSON.parse(document.getElementById('startup-files').textContent);
    const nativeFetch = window.fetch.bind(window);
    const progress = new Map();
    let fallback = false;
    const total = Object.values(manifest).reduce((sum, file) => sum + file.packed, 0);
    const stage = () => document.getElementById('status-stage');

    function update() {
        if (fallback) return;
        const loaded = [...progress.values()].reduce((sum, bytes) => sum + bytes, 0);
        const bar = document.getElementById('status-progress');
        if (bar) { bar.max = total; bar.value = loaded; }
        if (stage()) stage().textContent = loaded >= total
            ? 'Spieldateien vorbereiten …'
            : 'Spieldateien laden · ' + (loaded / 1e6).toFixed(1) + ' / ' + (total / 1e6).toFixed(1) + ' MB';
    }

    async function storage() {
        try { return window.caches ? await caches.open('gcd1-startup-v1') : null; }
        catch (_) { return null; } // Private browsing and embedded pages may deny storage.
    }

    async function readDownload(response, name, expected) {
        if (!response.body) return response.arrayBuffer();
        const reader = response.body.getReader();
        const chunks = [];
        let size = 0;
        while (true) {
            const {done, value} = await reader.read();
            if (done) break;
            chunks.push(value);
            size += value.byteLength;
            progress.set(name, Math.min(size, expected));
            update();
        }
        const buffer = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength; }
        return buffer.buffer;
    }

    function valid(buffer, name, file) {
        const bytes = new Uint8Array(buffer);
        const magic = name.endsWith('.wasm') ? [0, 97, 115, 109] : [71, 68, 80, 67];
        return buffer.byteLength === file.raw && magic.every((byte, i) => bytes[i] === byte);
    }

    async function download(name) {
        const file = manifest[name];
        if (!file) return nativeFetch(name);
        if (typeof DecompressionStream !== 'function') {
            fallback = true;
            return nativeFetch(name + '?v=' + file.version);
        }
        const url = new URL(name + '.gz?v=' + file.version, document.baseURI).href;
        let cache;
        try {
            cache = await storage();
            let response = cache ? await cache.match(url) : null;
            const cached = !!response;
            if (!response) response = await nativeFetch(url);
            if (!response.ok) throw new Error('Compressed download unavailable');
            const packed = await readDownload(response, name, file.packed);
            const signature = new Uint8Array(packed, 0, Math.min(2, packed.byteLength));
            // Some hosts automatically decode .gz responses. Accept both forms.
            const decoded = signature[0] === 31 && signature[1] === 139
                ? await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
                : packed;
            if (!valid(decoded, name, file)) throw new Error('Invalid game download');
            if (cache && !cached) {
                try {
                    await cache.put(url, new Response(packed));
                    const current = new URL(url);
                    for (const old of await cache.keys()) {
                        const previous = new URL(old.url);
                        if (previous.origin === current.origin && previous.pathname === current.pathname && previous.href !== url) await cache.delete(old);
                    }
                } catch (_) { /* Quota is optional. */ }
            }
            progress.set(name, file.packed);
            update();
            return new Response(decoded, {headers: {
                'Content-Type': name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream',
                'Content-Length': String(decoded.byteLength)
            }});
        } catch (_) {
            if (cache) { try { await cache.delete(url); } catch (_) { /* Storage is optional. */ } }
            fallback = true;
            if (stage()) stage().textContent = 'Spieldateien laden …';
            return nativeFetch(name + '?v=' + file.version);
        }
    }

    window.GCDStartup = {
        fetch: download,
        engineProgress(current, size) {
            if (fallback) {
                const bar = document.getElementById('status-progress');
                if (bar && size > 0) { bar.max = size; bar.value = current; }
            }
            if (current >= size && size > 0 && stage()) stage().textContent = 'Stadt wird vorbereitet …';
        }
    };
})();
