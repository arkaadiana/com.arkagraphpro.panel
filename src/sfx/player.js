(function (root) {
    'use strict';

    let audioEl = null;
    let activeId = '';
    let activeVolume = 0.8;
    let listenerFn = null;

    function hasLocalFile(filePath) {
        if (!filePath) return false;
        try {
            const nodeRequire = typeof root.require === 'function' ? root.require : (typeof require === 'function' ? require : null);
            if (!nodeRequire) return true;
            const fs = nodeRequire('fs');
            return fs.existsSync(filePath) && fs.statSync(filePath).size > 0;
        } catch (e) {
            return false;
        }
    }

    function toAudioSrc(item) {
        if (!item) return '';
        if (item.filePath && hasLocalFile(item.filePath)) {
            let norm = String(item.filePath).replace(/\\/g, '/');
            if (!norm.startsWith('/')) norm = '/' + norm;
            return 'file://' + encodeURI(norm).replace(/#/g, '%23').replace(/\?/g, '%3F');
        }
        return String(item.previewUrl || '');
    }

    function notify(progress) {
        if (typeof listenerFn === 'function') {
            listenerFn({
                activeId: activeId,
                progress: Number.isFinite(progress) ? progress : 0
            });
        }
    }

    function ensureAudio() {
        if (audioEl) return audioEl;
        if (typeof root.Audio !== 'function') return null;
        audioEl = new root.Audio();
        audioEl.preload = 'none';
        audioEl.volume = activeVolume;
        audioEl.addEventListener('timeupdate', function () {
            if (!audioEl || !activeId) return;
            const dur = audioEl.duration;
            const ratio = (Number.isFinite(dur) && dur > 0) ? Math.max(0, Math.min(1, audioEl.currentTime / dur)) : 0;
            notify(ratio);
        });
        audioEl.addEventListener('ended', function () {
            activeId = '';
            notify(0);
        });
        audioEl.addEventListener('error', function () {
            activeId = '';
            notify(0);
        });
        return audioEl;
    }

    function stop() {
        if (audioEl) {
            try {
                audioEl.pause();
                audioEl.removeAttribute('src');
                audioEl.load();
            } catch (e) {}
        }
        const hadActive = !!activeId;
        activeId = '';
        if (hadActive) notify(0);
    }

    function play(item, onUpdate) {
        if (typeof onUpdate === 'function') listenerFn = onUpdate;
        const src = toAudioSrc(item);
        if (!src) return false;
        const el = ensureAudio();
        if (!el) return false;
        try {
            el.pause();
            activeId = item.id;
            el.src = src;
            el.volume = activeVolume;
            const p = el.play();
            if (p && typeof p.catch === 'function') {
                p.catch(function () {
                    activeId = '';
                    notify(0);
                });
            }
            notify(0.02);
            return true;
        } catch (e) {
            activeId = '';
            notify(0);
            return false;
        }
    }

    function toggle(item, onUpdate) {
        if (typeof onUpdate === 'function') listenerFn = onUpdate;
        if (!item || !item.id) return;
        if (activeId === item.id) {
            stop();
        } else {
            play(item, onUpdate);
        }
    }

    function setVolume(vol) {
        const v = Number(vol);
        activeVolume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8;
        if (audioEl) {
            audioEl.volume = activeVolume;
        }
    }

    function setListener(fn) {
        listenerFn = typeof fn === 'function' ? fn : null;
    }

    function getActiveId() {
        return activeId;
    }

    root.ArkaGraphSfxPlayer = {
        play: play,
        stop: stop,
        toggle: toggle,
        setVolume: setVolume,
        setListener: setListener,
        getActiveId: getActiveId
    };
})(typeof window !== 'undefined' ? window : globalThis);
