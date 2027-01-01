const motion = matchMedia("screen and (prefers-reduced-motion: no-preference)");

if ("IntersectionObserver" in window && "animate" in Element.prototype) {
    const animations = new Set();
    const layout = matchMedia("(max-width: 860px)");
    let keyboardNavigation = false;

    function play(element, frames, duration, delay = 0) {
        const animation = element.animate(frames, {
            duration,
            delay,
            easing: "cubic-bezier(.2,.75,.25,1)",
            fill: "backwards"
        });
        animations.add(animation);
        return animation.finished.catch(() => {}).finally(() => animations.delete(animation));
    }

    function finishEntrances() {
        for (const animation of animations) animation.cancel();
    }

    async function revealHeading(heading) {
        // Preserve emphasis and explicit line breaks. Restore the original nodes after playback.
        const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        while (walker.nextNode()) {
            if (walker.currentNode.data.trim()) textNodes.push(walker.currentNode);
        }

        const words = [];
        const label = heading.innerText.replace(/\s+/g, " ").trim();
        const temporaryLabel = !heading.hasAttribute("aria-label") && !heading.hasAttribute("aria-labelledby");
        if (temporaryLabel) heading.setAttribute("aria-label", label);

        const runs = textNodes.map(node => {
            const run = document.createElement("span");
            for (const token of node.data.match(/\s+|\S+/g)) {
                if (!token.trim()) {
                    run.append(token);
                    continue;
                }
                const word = document.createElement("span");
                word.className = "home-title-word";
                word.textContent = token;
                run.append(word);
                words.push(word);
            }
            node.replaceWith(run);
            return { run, node };
        });

        const stagger = Math.min(62, 270 / Math.max(1, words.length - 1));
        try {
            await Promise.all(words.map((word, index) => play(word, [
                { top: ".24em", opacity: .3 },
                { top: "-.035em", opacity: 1, offset: .78 },
                { top: "0em", opacity: 1 }
            ], 430, index * stagger)));
        } finally {
            for (const { run, node } of runs) run.replaceWith(node);
            if (temporaryLabel) heading.removeAttribute("aria-label");
        }
    }

    const entrances = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.intersectionRatio < .18) continue;
            const target = entry.target;
            entrances.unobserve(target);
            if (!motion.matches || keyboardNavigation || target.matches(":focus-within")) continue;

            if (target.hasAttribute("data-word-reveal")) {
                void revealHeading(target);
            } else {
                const delay = layout.matches ? 0 : Number(target.dataset.rise);
                void play(target, [
                    { transform: "translateY(14px)", opacity: .6 },
                    { transform: "none", opacity: 1 }
                ], 520, delay);
            }
        }
    }, { rootMargin: "-80px 0px -22px 0px", threshold: .18 });

    document.querySelectorAll("[data-word-reveal], [data-rise]").forEach(target => entrances.observe(target));

    document.addEventListener("keydown", event => {
        if (event.key === "Tab") {
            keyboardNavigation = true;
            finishEntrances();
        }
    });
    document.addEventListener("focusin", finishEntrances);
    const resumePointerMotion = () => { keyboardNavigation = false; };
    window.addEventListener("pointerdown", resumePointerMotion, { passive: true });
    window.addEventListener("wheel", resumePointerMotion, { passive: true });
    window.addEventListener("beforeprint", finishEntrances);
    window.addEventListener("pagehide", finishEntrances);
    motion.addEventListener("change", finishEntrances);
}
