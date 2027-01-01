export const CATALOG_URL = "https://garudanbackend.yuvathy.in/api/v1/public/plans";

const count = (value) => new Intl.NumberFormat("en-IN").format(value);
const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
const numeric = (value) => value !== null && value !== undefined && String(value).trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : null;
const positiveInteger = (value) => Number.isInteger(numeric(value)) && numeric(value) > 0 ? numeric(value) : null;
const resourceLabels = { properties: "properties", users: "team seats", employees: "employees", leads: "leads", customers: "customers", appointments: "appointments" };
const words = (value) => String(value).replace(/_/g, " ");
const featureName = (value) => words(value).replace(/\b\w/g, (letter) => letter.toUpperCase());

export function planModel(plan, index = 0, featureCatalog = []) {
    if (!plan || typeof plan.name !== "string" || typeof plan.code !== "string" || !["trial", "per_user", "custom", "flat_rate"].includes(plan.pricing_model)) throw new Error("Invalid plan data");
    const days = positiveInteger(plan.trial_days);
    const minimum = positiveInteger(plan.minimum_users);
    const capacity = Object.entries(plan.limits || {}).flatMap(([code, raw]) => {
        const value = numeric(raw);
        if (!Number.isInteger(value) || value < -1) return [];
        const label = resourceLabels[code] || words(code);
        return [{ code, value, text: value === -1 ? `Unlimited ${label}` : `${count(value)} ${label}` }];
    });
    const featureLabels = new Map((Array.isArray(featureCatalog) ? featureCatalog : [])
        .filter((feature) => feature && typeof feature.code === "string" && typeof feature.name === "string" && feature.name.trim())
        .map(({ code, name }) => [code, name]));
    const features = Object.entries(plan.features || {}).filter(([, enabled]) => enabled === true)
        .map(([code]) => featureLabels.get(code) || featureName(code))
        .sort((left, right) => left.localeCompare(right));
    const model = { code: plan.code, name: plan.name, id: `catalog-plan-${index}`, days, minimum, capacity, features, billing: [], offers: [] };
    if (plan.pricing_model === "trial") {
        model.status = days === null ? "Trial details on request" : `${count(days)}-day trial`;
        model.primary = "Free";
        model.detail = model.status;
        model.description = days === null ? "Contact us to confirm the current trial duration." : `Explore EstateOS with a ${count(days)}-day trial.`;
        model.cta = days === null ? "Enquire about a trial" : `Start ${count(days)}-day trial`;
        model.offers.push({ "@type": "Offer", name: model.name, price: "0", priceCurrency: "INR", description: [model.description, ...capacity.map((item) => item.text)].join(" ") });
    } else if (plan.pricing_model === "custom") {
        model.status = "Tailored";
        model.primary = "Custom quote";
        model.detail = "Commercial terms agreed with your team";
        model.description = "A tailored plan for larger and integration-led operations.";
        model.cta = "Talk to sales";
    } else {
        const perUser = plan.pricing_model === "per_user";
        const annual = numeric(plan.checkout ? plan.checkout.annual_unit_amount : plan.price_yearly);
        const monthly = numeric(plan.checkout ? plan.checkout.monthly_unit_amount : plan.price_monthly);
        // Checkout settings take precedence; otherwise show saved plan billing options.
        const monthlyEnabled = plan.checkout ? plan.checkout.monthly_enabled === true : true;
        if (annual !== null && annual > 0) model.billing.push({ cycle: "yearly", label: "Annual", amount: annual, primary: money(annual / 12), suffix: perUser ? "per user / month" : "per month", detail: `${money(annual)}${perUser ? " per user" : ""} billed annually` });
        if (monthlyEnabled && monthly !== null && monthly > 0) model.billing.push({ cycle: "monthly", label: "Monthly", amount: monthly, primary: money(monthly), suffix: perUser ? "per user / month" : "per month", detail: "Billed monthly" });
        if (monthlyEnabled && monthly > 0 && annual > 0 && annual < monthly * 12) {
            const saving = Math.round((monthly * 12 - annual) * 100) / 100;
            model.annualSaving = { amount: saving, percent: Math.round(saving / (monthly * 12) * 100), perUser };
        }
        model.status = model.billing.length > 1 ? "Monthly or annual" : model.billing.length ? model.billing[0].cycle === "yearly" ? "Billed annually" : "Billed monthly" : "Pricing on request";
        model.primary = model.billing[0]?.primary || "Request pricing";
        model.detail = model.billing[0]?.detail || "Contact us for current pricing";
        model.description = "For teams ready to grow their real-estate operations.";
        model.cta = `Choose ${model.name}`;
        const checkoutMinimum = positiveInteger(plan.checkout?.minimum_seats);
        model.checkoutMinimum = checkoutMinimum !== null && checkoutMinimum !== minimum ? checkoutMinimum : null;
        model.offers = model.billing.map((option) => ({ "@type": "Offer", name: `${model.name} (${option.label})`, price: String(option.amount), priceCurrency: "INR", description: [option.detail, minimum ? `Minimum ${count(minimum)} users.` : "", ...capacity.map((item) => item.text)].filter(Boolean).join(" ") }));
    }
    model.pricingModel = plan.pricing_model;
    return model;
}

function el(doc, tag, className, text) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export function planCard(doc, model) {
    const card = el(doc, "article", `pricing-card${model.code === "essential" ? " pricing-card-featured" : ""}`);
    card.id = model.id;
    card.setAttribute("aria-labelledby", `${model.id}-title`);
    const topline = el(doc, "div", "plan-topline");
    const icon = el(doc, "span", "plan-icon", model.name.slice(0, 1));
    icon.setAttribute("aria-hidden", "true");
    topline.append(icon, el(doc, "span", "plan-status", model.status));
    const title = el(doc, "h3", "", model.name);
    title.id = `${model.id}-title`;
    card.append(topline, title, el(doc, "p", "plan-description", model.description));

    if (model.billing.length) {
        const toggle = el(doc, "div", "plan-billing-switch");
        toggle.setAttribute("role", "group");
        toggle.setAttribute("aria-label", `${model.name} billing period`);
        toggle.hidden = model.billing.length < 2;
        const prices = el(doc, "dl", "plan-price plan-price-options");
        prices.setAttribute("aria-live", "polite");
        prices.setAttribute("aria-atomic", "true");
        model.billing.forEach((option, index) => {
            const button = el(doc, "button", "", option.label);
            button.type = "button";
            button.dataset.billingCycle = option.cycle;
            button.setAttribute("aria-pressed", String(index === 0));
            button.setAttribute("aria-controls", `${model.id}-${option.cycle}-price`);
            toggle.append(button);
            const panel = el(doc, "div");
            panel.id = `${model.id}-${option.cycle}-price`;
            panel.hidden = index !== 0;
            const amount = el(doc, "dd");
            amount.append(el(doc, "strong", "", option.primary), el(doc, "span", "", option.suffix));
            panel.append(el(doc, "dt", "", option.detail), amount);
            prices.append(panel);
        });
        card.append(toggle, prices);
        if (model.annualSaving?.percent > 0) card.append(el(doc, "p", "plan-availability", `Save about ${model.annualSaving.percent}% with annual billing (${money(model.annualSaving.amount)}${model.annualSaving.perUser ? " per user" : ""} each year).`));
    } else {
        const price = el(doc, "div", "plan-price");
        price.append(el(doc, "strong", "", model.primary), el(doc, "span", "", model.detail));
        card.append(price);
    }

    const summary = el(doc, "div", "plan-summary");
    if (model.minimum !== null && model.pricingModel !== "trial") summary.append(el(doc, "span", "", `Minimum ${count(model.minimum)} users`));
    if (model.checkoutMinimum) summary.append(el(doc, "span", "", `Checkout minimum ${count(model.checkoutMinimum)} users`));
    for (const item of model.capacity) summary.append(el(doc, "span", "", item.text));
    if (!summary.children.length) summary.append(el(doc, "span", "", "Capacity confirmed with your team"));
    card.append(summary);
    if (model.features.length) {
        const details = el(doc, "details", "plan-includes");
        const list = el(doc, "ul");
        model.features.forEach((feature) => list.append(el(doc, "li", "", feature)));
        details.append(el(doc, "summary", "", "What’s included"), list);
        card.append(details);
    }
    const cta = el(doc, "a", model.code === "essential" ? "button plan-cta" : "pricing-button plan-cta", model.cta);
    cta.href = "#contact";
    cta.dataset.plan = model.name;
    cta.dataset.planModel = model.pricingModel;
    card.append(cta);
    return card;
}

export function renderCatalog(doc, payload) {
    if (!payload?.success || !Array.isArray(payload.data?.plans) || payload.data.plans.length > 100) throw new Error("Invalid catalogue response");
    const models = payload.data.plans.map((plan, index) => planModel(plan, index, payload.data.feature_catalog));
    const deck = doc.getElementById("pricing-cards");
    const picker = doc.querySelector(".pricing-picker-buttons");
    deck.replaceChildren(...models.map((model) => planCard(doc, model)));
    picker.replaceChildren(...models.map((model) => {
        const button = el(doc, "button", "", model.name);
        button.type = "button";
        button.setAttribute("aria-controls", model.id);
        return button;
    }));
    const trial = models.find((model) => model.pricingModel === "trial");
    const summary = trial ? [trial.description, ...trial.capacity.map((item) => item.text)].join(" ") : "Contact us for current trial availability and plan capacity.";
    doc.querySelectorAll("[data-trial-summary]").forEach((node) => { node.textContent = summary; });
    const schema = doc.getElementById("software-schema");
    if (schema) {
        const application = JSON.parse(schema.textContent);
        application.offers = models.flatMap((model) => model.offers);
        schema.textContent = JSON.stringify(application);
    }
    deck.setAttribute("aria-busy", "false");
    const status = doc.getElementById("pricing-status");
    status.textContent = models.length ? "Current plan details loaded." : "No plans are currently published. Contact our team for current availability.";
    doc.defaultView?.dispatchEvent(new doc.defaultView.CustomEvent("estateos:plans-updated"));
    return models;
}

export async function loadCatalog(doc, fetcher, signal) {
    const response = await fetcher(CATALOG_URL, { credentials: "omit", cache: "no-cache", signal });
    if (!response.ok) throw new Error("Plan catalogue unavailable");
    return renderCatalog(doc, await response.json());
}

export function showUnavailable(doc) {
    const deck = doc.getElementById("pricing-cards");
    const card = el(doc, "article", "pricing-card pricing-fallback");
    card.append(el(doc, "h3", "", "Let’s find the right plan for your team."), el(doc, "p", "plan-description", "Contact our team to confirm current trial duration, team seats, property capacity and pricing."));
    const link = el(doc, "a", "pricing-button plan-cta", "Talk to our team ↗");
    link.href = "#contact";
    card.append(link);
    deck.replaceChildren(card);
    deck.setAttribute("aria-busy", "false");
    doc.querySelector(".pricing-picker-buttons").replaceChildren();
    doc.querySelectorAll("[data-trial-summary]").forEach((node) => { node.textContent = "Contact us for current trial availability, duration and plan capacity."; });
    const schema = doc.getElementById("software-schema");
    if (schema) { const data = JSON.parse(schema.textContent); delete data.offers; schema.textContent = JSON.stringify(data); }
    doc.getElementById("pricing-status").textContent = "Current plan details are unavailable. Please contact our team or try again.";
    doc.defaultView?.dispatchEvent(new doc.defaultView.CustomEvent("estateos:plans-updated"));
}

if (typeof window !== "undefined" && document.getElementById("pricing-cards")) {
    let pending = null;
    let loadedAt = 0;
    const load = () => {
        if (pending) return pending;
        const retry = document.getElementById("retry-plans");
        if (retry) { retry.hidden = false; retry.disabled = true; }
        document.getElementById("pricing-cards").setAttribute("aria-busy", "true");
        document.getElementById("pricing-status").textContent = "Loading current plan details…";
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 8000);
        pending = loadCatalog(document, window.fetch.bind(window), controller.signal).then(() => { loadedAt = Date.now(); }).catch(() => {
            showUnavailable(document);
        }).finally(() => { window.clearTimeout(timeout); if (retry) retry.disabled = false; pending = null; });
        return pending;
    };
    document.getElementById("retry-plans")?.addEventListener("click", load);
    // Refresh only on an actual return to the page, never on an interval.
    window.addEventListener("pageshow", (event) => { if (event.persisted && Date.now() - loadedAt > 60_000) load(); });
    load();
}
