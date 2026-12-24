(function () {
    'use strict';
    window.AG = window.AG || {};

    window.AG.openExternalLink = function(url) {
        if (typeof window.cep !== 'undefined' && window.cep.util && window.cep.util.openURLInDefaultBrowser) {
            window.cep.util.openURLInDefaultBrowser(url);
        } else {
            window.open(url, '_blank');
        }
    };

    window.AG.initSecurity = function() {
        const wrap = document.getElementById('header-secure-wrap');
        if (!wrap) return;

        const signature = 'ARKAGRAPH-V3';
        const agLogoSvg = '<svg class="ag-logo-mark" viewBox="0 0 100 90" fill="currentColor" aria-hidden="true"><path d="M 41.0 6.8 L 37.9 10.4 L 37.0 13.1 L 35.6 14.5 L 34.7 17.6 L 33.4 19.0 L 32.9 21.2 L 31.6 22.6 L 30.2 26.1 L 28.9 27.5 L 28.0 30.2 L 26.2 32.4 L 25.8 35.6 L 24.9 37.4 L 25.3 38.7 L 27.1 39.6 L 29.8 42.8 L 31.1 43.2 L 32.5 44.6 L 33.4 46.8 L 35.6 49.5 L 36.1 53.5 L 36.5 53.5 L 39.2 50.8 L 39.7 49.0 L 41.5 47.2 L 46.9 37.8 L 49.1 35.6 L 50.4 35.6 L 51.3 36.9 L 51.8 39.6 L 52.7 40.5 L 53.6 43.2 L 60.3 55.8 L 62.6 62.1 L 64.4 64.3 L 64.8 66.1 L 67.1 69.7 L 67.5 71.9 L 68.4 72.8 L 71.6 79.6 L 71.6 80.5 L 73.8 83.6 L 76.0 84.5 L 87.3 84.5 L 90.9 83.2 L 94.0 78.7 L 94.0 70.6 L 91.3 65.7 L 90.0 64.3 L 89.1 61.6 L 87.7 60.3 L 87.3 58.0 L 85.5 55.8 L 84.6 53.1 L 83.2 51.7 L 82.8 49.9 L 81.0 47.7 L 80.1 45.0 L 78.7 43.7 L 73.3 32.0 L 71.6 29.7 L 71.1 27.5 L 69.8 26.1 L 68.9 23.4 L 67.5 22.1 L 63.9 14.5 L 62.6 13.1 L 62.1 11.3 L 59.4 7.7 L 56.7 5.9 L 45.5 5.5 Z"></path><path d="M 20.4 46.8 L 15.4 52.6 L 14.5 54.9 L 13.2 56.2 L 12.3 58.9 L 10.9 60.3 L 10.0 63.0 L 8.2 65.2 L 7.8 67.4 L 6.0 70.6 L 6.0 78.2 L 6.9 80.0 L 10.5 83.6 L 11.8 84.1 L 35.2 84.1 L 35.6 83.6 L 38.3 83.6 L 41.5 80.9 L 53.6 67.0 L 56.3 64.8 L 57.2 62.5 L 56.7 62.1 L 53.6 62.1 L 53.1 62.5 L 36.1 62.1 L 34.3 60.3 L 32.9 57.1 L 31.1 56.7 L 29.3 54.4 Z"></path></svg>';
        const logoContent = `${agLogoSvg}<span class="logo-brand">ARKA<span>GRAPH</span></span><span class="ag-pro-badge" style="margin-left:6px;font-size:9px;padding:2px 4px;border-radius:3px;border:1px solid;vertical-align:middle;font-weight:bold;letter-spacing:0.5px;">PRO</span>`;
        
        wrap.innerHTML = `
            <div style="display: flex; align-items: center; width: 100%;">
                <div>
                    <div id="logo" data-sig="${signature}">${logoContent}</div>
                    <div id="version">V3.0.0 // MOTION ARCHITECTURE</div>
                </div>
            </div>
        `;

        const canonicalLogoContent = document.getElementById('logo') ? document.getElementById('logo').innerHTML : logoContent;

        function verifyIntegrity() {
            const checkWrap = document.getElementById('header-secure-wrap');
            const checkLogo = document.getElementById('logo');
            let tampered = false;

            if (!checkWrap || !checkLogo) {
                tampered = true;
            } else {
                if (checkLogo.dataset.sig !== signature || checkLogo.innerHTML !== canonicalLogoContent) {
                    tampered = true;
                }
                const styles = window.getComputedStyle(checkWrap);
                if (styles.display === 'none' || styles.visibility === 'hidden' || styles.opacity === '0') {
                    tampered = true;
                }
            }
            if (tampered) triggerLockdown();
        }

        function triggerLockdown() {
            const canvasWrap = document.getElementById('canvas-wrap');
            const applyBtn = document.getElementById('btn-apply');
            const statusMsg = document.getElementById('status-msg');

            if (canvasWrap) {
                canvasWrap.style.filter = 'blur(10px) grayscale(100%)';
                canvasWrap.style.pointerEvents = 'none';
            }
            if (applyBtn) {
                applyBtn.disabled = true;
                applyBtn.innerText = 'TAMPER DETECTED';
                applyBtn.style.backgroundColor = '#ff3333';
                applyBtn.style.color = '#fff';
            }
            if (statusMsg) {
                statusMsg.textContent = 'LICENSE/CREDIT ERROR';
                statusMsg.className = 'err';
            }
        }

        const integrityTimer = setInterval(function () {
            if (!document.hidden) verifyIntegrity();
        }, 2500);
        window.addEventListener('unload', function () { clearInterval(integrityTimer); });
    };
})();
