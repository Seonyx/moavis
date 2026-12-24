/*
  Homepage players. Without JavaScript the browser's own audio and video controls are shown
  and everything still works; this swaps in the designed ones. Nothing is downloaded until
  the visitor presses play.
*/
(function () {
    "use strict";

    const clock = (seconds) => {
        const s = Math.max(0, Math.round(seconds));
        return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    };

    const audio = document.querySelector(".player audio");
    const video = document.querySelector(".briefing video");

    if (audio) {
        const player = audio.closest(".player");
        const button = player.querySelector(".play-button");
        const wave = player.querySelector(".wave");
        const slider = wave.querySelector("input");
        const time = player.querySelector(".player-time");
        let length = Number(player.dataset.seconds) || 0;
        let dragging = false;

        const show = (seconds) => {
            const max = length || Number(slider.max);
            slider.value = seconds;
            wave.style.setProperty("--played", (seconds / max) * 100 + "%");
            slider.setAttribute("aria-valuetext", clock(seconds) + (length ? " of " + clock(length) : ""));
            // Total length until it starts, then the time left
            if (length) {
                time.textContent = seconds > 0 ? "-" + clock(length - seconds) : clock(length);
            }
        };

        const setPlaying = (playing) => {
            player.classList.toggle("is-playing", playing);
            button.setAttribute("aria-label", playing ? "Pause narration" : "Play narration");
        };

        button.addEventListener("click", () => {
            if (audio.paused) {
                audio.play().catch(() => setPlaying(false));
            } else {
                audio.pause();
            }
        });
        slider.addEventListener("input", () => {
            dragging = true;
            show(Number(slider.value));
        });
        slider.addEventListener("change", () => {
            dragging = false;
            audio.currentTime = Number(slider.value);
        });
        audio.addEventListener("durationchange", () => {
            if (Number.isFinite(audio.duration)) {
                length = audio.duration;
                slider.max = Math.round(length);
            }
        });
        audio.addEventListener("timeupdate", () => {
            if (!dragging) {
                show(audio.currentTime);
            }
        });
        audio.addEventListener("play", () => {
            setPlaying(true);
            if (video) {
                video.pause();
            }
        });
        audio.addEventListener("pause", () => setPlaying(false));
        audio.addEventListener("ended", () => {
            audio.currentTime = 0;
            show(0);
        });
        // If the file won't load, give back the browser's controls, which can say so
        audio.addEventListener("error", () => {
            audio.controls = true;
            player.querySelector(".player-controls").hidden = true;
        });

        show(0);
        audio.controls = false;
        player.querySelector(".player-controls").hidden = false;
    }

    if (video) {
        const section = video.closest(".briefing");
        const button = section.querySelector(".video-play");
        const badge = section.querySelector(".video-length");

        const setIdle = (idle) => {
            video.controls = !idle;
            button.hidden = !idle;
            if (badge) {
                badge.hidden = !idle;
            }
            section.classList.toggle("is-playing", !idle);
        };

        button.addEventListener("click", () => {
            setIdle(false);
            // On phones the video has just grown, so bring all of it into view
            video.focus({ preventScroll: true });
            video.scrollIntoView({ block: "nearest" });
            video.play().catch(() => {});
        });
        video.addEventListener("play", () => {
            if (audio) {
                audio.pause();
            }
        });
        // Back to the poster at the end, unless it is still filling the screen
        video.addEventListener("ended", () => {
            if (!document.fullscreenElement) {
                video.load();
                setIdle(true);
            }
        });

        setIdle(true);
    }
})();
