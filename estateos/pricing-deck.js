const deck = document.querySelector("#pricing-cards");
const picker = document.querySelector(".pricing-picker");
const compact = matchMedia("screen and (max-width: 860px)");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let cards = [];
let buttons = [];

function cardPosition(index) {
    if (index === 0 || !cards[index]) return 0;
    if (index === cards.length - 1) return Math.max(0, deck.scrollWidth - deck.clientWidth);
    const bounds = deck.getBoundingClientRect();
    const card = cards[index].getBoundingClientRect();
    return deck.scrollLeft + card.left - bounds.left - (deck.clientWidth - card.width) / 2;
}

function updateSelection() {
    if (!compact.matches) return;
    let closest = 0;
    let distance = Infinity;
    cards.forEach((_, index) => {
        const gap = Math.abs(deck.scrollLeft - cardPosition(index));
        if (gap < distance) { distance = gap; closest = index; }
    });
    buttons.forEach((button, index) => {
        if (index === closest) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
    });
}

function syncLayout() {
    picker.hidden = !compact.matches || cards.length < 2;
    updateSelection();
}

function refreshCards() {
    cards = [...deck.querySelectorAll(".pricing-card")];
    buttons = [...picker.querySelectorAll("button")];
    buttons.forEach((button, index) => {
        button.addEventListener("click", () => {
            deck.scrollTo({ left: cardPosition(index), behavior: reduceMotion.matches ? "instant" : "smooth" });
        });
    });
    syncLayout();
}

if (deck && picker) {
    deck.addEventListener("scroll", updateSelection, { passive: true });
    compact.addEventListener("change", syncLayout);
    if ("ResizeObserver" in window) new ResizeObserver(updateSelection).observe(deck);
    window.addEventListener("estateos:plans-updated", refreshCards);
    deck.addEventListener("click", (event) => {
        const selected = event.target.closest?.(".plan-billing-switch button");
        if (!selected) return;
        const toggle = selected.closest(".plan-billing-switch");
        toggle.querySelectorAll("button").forEach((button) => {
            button.setAttribute("aria-pressed", String(button === selected));
            const panel = document.getElementById(button.getAttribute("aria-controls"));
            if (panel) panel.hidden = button !== selected;
        });
    });
    refreshCards();
}
