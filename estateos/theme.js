(() => {
    const key = "estateos-theme";
    const systemTheme = matchMedia("(prefers-color-scheme: dark)");
    const darkPalette = document.getElementById("dark-palette");
    const themeColor = document.querySelector('meta[name="theme-color"]');
    let preference = "system";
    let select;

    function applyTheme(value) {
        preference = value === "light" || value === "dark" ? value : "system";
        const isDark = preference === "dark" || (preference === "system" && systemTheme.matches);

        darkPalette.media = preference === "system" ? systemTheme.media : (isDark ? "all" : "not all");
        document.documentElement.dataset.theme = isDark ? "dark" : "light";
        themeColor.media = "all";
        themeColor.content = isDark ? "#111426" : "#f8f7ff";
        if (select) select.value = preference;
    }

    function readPreference() {
        try {
            return localStorage.getItem(key);
        } catch {
            return preference;
        }
    }

    // Run in the head so the saved choice is applied before rendering the page.
    applyTheme(readPreference());

    systemTheme.addEventListener("change", () => {
        if (preference === "system") applyTheme("system");
    });

    window.addEventListener("storage", event => {
        if (event.key === key || event.key === null) applyTheme(readPreference());
    });
    window.addEventListener("pageshow", event => {
        if (event.persisted) applyTheme(readPreference());
    });

    document.addEventListener("DOMContentLoaded", () => {
        select = document.getElementById("site-theme");
        select.value = preference;
        select.closest("label").hidden = false;
        select.addEventListener("change", () => {
            applyTheme(select.value);
            try {
                localStorage.setItem(key, preference);
            } catch {
                // The current page still remembers the choice until navigation.
            }
        });
    });
})();
