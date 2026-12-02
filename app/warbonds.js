(() => {

let warbonds = [];
let liberationStatus = JSON.parse(localStorage.getItem("liberationStatus")) || {};
let medalsSpent      = JSON.parse(localStorage.getItem("medalsSpent"))      || {};

// --------------------------------------------------
// CONTROL STATE
// typeActive and libActive are Sets — empty means "all".
// Persisted to localStorage as JSON arrays.
// sortValue and sizeValue are always a single string.
// --------------------------------------------------
let sortValue  = localStorage.getItem("sort")     || "release-desc";
let sizeValue  = localStorage.getItem("cardSize") || "medium";
let viewValue  = localStorage.getItem("view") || "grid";
let typeActive = new Set(JSON.parse(localStorage.getItem("typeFilter") || "[]"));
let libActive  = new Set(JSON.parse(localStorage.getItem("libFilter")  || "[]"));

// --------------------------------------------------
// REFERENCES
// --------------------------------------------------
const grid         = document.getElementById("warbonds-grid");
const toggleTitle  = document.getElementById("toggleTitle");
const toggleMedals = document.getElementById("toggleMedals");
const percentage   = document.getElementById("percentage");
const searchInput  = document.getElementById("search");
const searchClear  = document.getElementById("search-clear");

const sortBtn = document.getElementById("sortBtn");
const typeBtn = document.getElementById("typeBtn");
const libBtn  = document.getElementById("libBtn");
const sizeBtn = document.getElementById("sizeBtn");
const viewBtn = document.getElementById("viewBtn");
const addBtn  = document.getElementById("addBtn");

// Reflect persisted filter-active state on buttons immediately
typeBtn.classList.toggle("active", typeActive.size > 0);
libBtn.classList.toggle("active",  libActive.size  > 0);

// --------------------------------------------------
// POPUP OPTIONS
// --------------------------------------------------
const SORT_OPTIONS = [
    { value: "release-desc", label: "Newest First"      },
    { value: "release-asc",  label: "Oldest First"      },
    { value: "title-asc",    label: "Title (A-Z)"       },
    { value: "title-desc",   label: "Title (Z-A)"       },
    { value: "type-asc",     label: "Type (A-Z)"        },
    { value: "type-desc",    label: "Type (Z-A)"        },
    { value: "medals-asc",   label: "Fewest Left"       },
    { value: "medals-desc",  label: "Most Left"         },
];

// Types are defined once in views.js (WARBOND_TYPES)
const TYPE_OPTIONS = WARBOND_TYPES.map(t => ({ value: t.toLowerCase(), label: t }));

const LIB_OPTIONS = [
    { value: "liberated",   label: "Liberated"   },
    { value: "liberating",  label: "Liberating"  },
    { value: "unliberated", label: "Unliberated" },
];

const SIZE_OPTIONS = [
    { value: "small",  label: "Small"  },
    { value: "medium", label: "Medium" },
    { value: "large",  label: "Large"  },
];

const VIEW_OPTIONS = [
    { value: "grid", label: "Grid" },
    { value: "list", label: "Compact" },
]

// --------------------------------------------------
// DATA
// --------------------------------------------------
loadWarbonds().then(data => {
    warbonds = data;
    applyCardSize(sizeValue);
    applyView(viewValue);
    render();
    if (!window.matchMedia("(pointer: coarse)").matches) searchInput?.focus();
});

// Re-read official + custom Warbonds after a custom one changes
async function reloadWarbonds() {
    warbonds = await loadWarbonds();
    render();
}

// --------------------------------------------------
// GENERIC CONTROL POPUP
// --------------------------------------------------
function showControlPopup({ anchor, options, multiSelect, isActive, onPick }) {
    const existing = document.querySelector(".status-menu[data-ctrl]");
    if (existing) {
        const wasThis = existing.dataset.ctrl === anchor.id;
        existing.remove();
        if (wasThis) return;
    }

    const menu = document.createElement("div");
    menu.className    = "status-menu";
    menu.dataset.ctrl = anchor.id;

    options.forEach(({ value, label }) => {
        const btn = document.createElement("button");
        btn.textContent = label;
        btn.className   = `status-option${isActive(value) ? " active" : ""}`;

        btn.addEventListener("click", e => {
            e.stopPropagation();
            onPick(value);
            if (multiSelect) {
                btn.className = `status-option${isActive(value) ? " active" : ""}`;
            } else {
                menu.remove();
            }
        });

        menu.appendChild(btn);
    });

    document.body.appendChild(menu);

    const ar = anchor.getBoundingClientRect();
    const mr = menu.getBoundingClientRect();
    let left = ar.left + ar.width / 2 - mr.width / 2;
    let top  = ar.bottom + 6;

    if (top + mr.height > window.innerHeight - 8) {
        top = ar.top - mr.height - 6;
    }

    left = Math.max(8, Math.min(left, window.innerWidth - mr.width - 8));

    menu.style.left = `${left}px`;
    menu.style.top  = `${top}px`;

    setTimeout(() => {
        document.addEventListener("click", function dismiss(e) {
            if (!menu.contains(e.target)) {
                menu.remove();
                document.removeEventListener("click", dismiss);
            }
        });
    }, 0);
}

// --------------------------------------------------
// CONTROL BUTTON WIRING
// --------------------------------------------------

sortBtn.addEventListener("click", () => {
    showControlPopup({
        anchor:      sortBtn,
        options:     SORT_OPTIONS,
        multiSelect: false,
        isActive:    v => v === sortValue,
        onPick: v => {
            sortValue = v;
            localStorage.setItem("sort", v);
            render();
        },
    });
});

typeBtn.addEventListener("click", () => {
    showControlPopup({
        anchor:      typeBtn,
        options:     TYPE_OPTIONS,
        multiSelect: true,
        isActive:    v => typeActive.has(v),
        onPick: v => {
            typeActive.has(v) ? typeActive.delete(v) : typeActive.add(v);
            typeBtn.classList.toggle("active", typeActive.size > 0);
            localStorage.setItem("typeFilter", JSON.stringify([...typeActive]));
            render();
        },
    });
});

libBtn.addEventListener("click", () => {
    showControlPopup({
        anchor:      libBtn,
        options:     LIB_OPTIONS,
        multiSelect: true,
        isActive:    v => libActive.has(v),
        onPick: v => {
            libActive.has(v) ? libActive.delete(v) : libActive.add(v);
            libBtn.classList.toggle("active", libActive.size > 0);
            localStorage.setItem("libFilter", JSON.stringify([...libActive]));
            render();
        },
    });
});

sizeBtn.addEventListener("click", () => {
    showControlPopup({
        anchor:      sizeBtn,
        options:     SIZE_OPTIONS,
        multiSelect: false,
        isActive:    v => v === sizeValue,
        onPick: v => {
            sizeValue = v;
            applyCardSize(v);
            localStorage.setItem("cardSize", v);
        },
    });
});

viewBtn.addEventListener("click", () => {
    showControlPopup({
        anchor:         viewBtn,
        options:        VIEW_OPTIONS,
        multiSelect:    false,
        isActive:       v => v === viewValue,
        onPick: v => {
            viewValue = v;
            applyView(v);
            localStorage.setItem("view", v);
        },
    });
});

// --------------------------------------------------
// CARD CREATION
// --------------------------------------------------
function createCard(item) {
    const status = liberationStatus[item.title];

    const card = document.createElement("div");
    card.className = `card${status ? ` ${status}` : ""}`;

    const imageWrapper = document.createElement("div");
    imageWrapper.className = "image-wrapper";

    const img = createCover(item);

    const stamp = document.createElement("div");
    stamp.className   = "stamp";
    stamp.textContent = "LIBERATED";

    const showShort = localStorage.getItem("showShortTitle") === "true";
    const title = document.createElement("h3");
    title.className   = `title${toggleTitle.checked ? "" : " hidden"}`;
    title.textContent = (showShort && item.short) ? item.short : item.title;

    // Medal badge — only rendered when medals-aiu is defined on the item
    if (item["medals-aiu"] != null) {
        const badge = document.createElement("div");
        badge.className = "medal-badge";
        if (!toggleMedals.checked) badge.classList.add("hidden");

        const medalImg = document.createElement("img");
        medalImg.src       = "./assets/medal.png";
        medalImg.alt       = "Medals";
        medalImg.className = "medal-icon";

        const spent = medalsSpent[item.title] || 0;
        const badgeText = document.createElement("span");
        badgeText.textContent = `${spent}/${item["medals-aiu"]}`;

        badge.append(medalImg, badgeText);
        imageWrapper.append(img, stamp, badge, title);
    } else {
        imageWrapper.append(img, stamp, title);
    }

    card.appendChild(imageWrapper);
    card.addEventListener("click", () => showWarbondModal(item));

    return card;
}

// Cover image, or a placeholder when a custom Warbond
// has no image or its linked image fails to load.
function createCover(item) {
    const placeholder = document.createElement("div");
    placeholder.className   = "cover-placeholder";
    placeholder.textContent = item.title;
    if (!item.cover) return placeholder;

    const img = document.createElement("img");
    img.src     = item.cover;
    img.alt     = item.title;
    img.loading = "lazy";
    img.addEventListener("error", () => img.replaceWith(placeholder), { once: true });
    return img;
}

// --------------------------------------------------
// WARBOND MODAL
// Replaces the old status-menu popup on card click.
// Shows status buttons and, if medals-aiu is defined,
// a medals-spent input below.
// --------------------------------------------------
function showWarbondModal(item) {
    // Close any open control popup first
    document.querySelector(".status-menu[data-ctrl]")?.remove();

    const container = document.createElement("div");
    container.className = "warbond-modal-content";

    // — Status section —
    const statusLabel = document.createElement("div");
    statusLabel.className   = "warbond-modal-section-label";
    statusLabel.textContent = "Status";
    container.appendChild(statusLabel);

    const statusRow = document.createElement("div");
    statusRow.className = "warbond-modal-status-row";

    const STATUS_OPTIONS = [
        { value: "unliberated", label: "Unliberated" },
        { value: "liberating",  label: "Liberating"  },
        { value: "liberated",   label: "Liberated"   },
    ];

    let currentStatus = liberationStatus[item.title] || "unliberated";
    const statusBtns = [];

    STATUS_OPTIONS.forEach(({ value, label }) => {
        const btn = document.createElement("button");
        btn.textContent = label;
        btn.className   = `status-option${currentStatus === value ? " active" : ""}`;

        btn.addEventListener("click", () => {
            if (value === "unliberated") {
                delete liberationStatus[item.title];
            } else {
                liberationStatus[item.title] = value;
            }
            currentStatus = value;
            localStorage.setItem("liberationStatus", JSON.stringify(liberationStatus));
            statusBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            render();
        });

        statusBtns.push(btn);
        statusRow.appendChild(btn);
    });

    container.appendChild(statusRow);

    // — Medals section (only when item has medals-aiu) —
    if (item["medals-aiu"] != null) {
        const medalsLabel = document.createElement("div");
        medalsLabel.className   = "warbond-modal-section-label";
        medalsLabel.textContent = "Medals Spent";
        container.appendChild(medalsLabel);

        const medalsRow = document.createElement("div");
        medalsRow.className = "warbond-modal-medals-row";

        const medalImg = document.createElement("img");
        medalImg.src       = "./assets/medal.png";
        medalImg.alt       = "Medals";
        medalImg.className = "medal-icon medal-icon-lg";

        const medalsInput = document.createElement("input");
        medalsInput.type        = "number";
        medalsInput.min         = "0";
        medalsInput.max         = String(item["medals-aiu"]);
        medalsInput.value       = String(medalsSpent[item.title] || 0);
        medalsInput.className   = "medals-input";
        medalsInput.placeholder = "0";

        const medalsSep = document.createElement("span");
        medalsSep.className   = "medals-sep";
        medalsSep.textContent = "/";

        const medalsTotal = document.createElement("span");
        medalsTotal.className   = "medals-total";
        medalsTotal.textContent = String(item["medals-aiu"]);

        function commitMedals() {
            const raw = parseInt(medalsInput.value, 10);
            const val = isNaN(raw) ? 0 : Math.max(0, Math.min(item["medals-aiu"], raw));
            medalsInput.value = String(val);
            if (val === 0) {
                delete medalsSpent[item.title];
            } else {
                medalsSpent[item.title] = val;
            }
            localStorage.setItem("medalsSpent", JSON.stringify(medalsSpent));
            render();
        }

        medalsInput.addEventListener("change", commitMedals);
        medalsInput.addEventListener("blur",   commitMedals);

        medalsRow.append(medalImg, medalsInput, medalsSep, medalsTotal);
        container.appendChild(medalsRow);
    }

    // — Custom Warbond section (edit / delete) —
    if (item.custom) {
        const customLabel = document.createElement("div");
        customLabel.className   = "warbond-modal-section-label";
        customLabel.textContent = "Custom Warbond";
        container.appendChild(customLabel);

        const customRow = document.createElement("div");
        customRow.className = "warbond-modal-status-row";

        const editBtn = document.createElement("button");
        editBtn.className   = "status-option";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", () => {
            overlay.remove();
            showWarbondForm(item);
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.className   = "status-option";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", () => {
            overlay.remove();
            confirmDeleteCustom(item);
        });

        customRow.append(editBtn, deleteBtn);
        container.appendChild(customRow);
    }

    const overlay = window.showModal({
        tag:     (item.short && localStorage.getItem("showShortTitle") === "true") ? item.short : item.title,
        content: container,
    });
}

// --------------------------------------------------
// CUSTOM WARBOND FORM
// Lets users add Warbonds the site doesn't have yet.
// Pass an existing custom item to edit it instead.
// The cover image is optional and can be a link, a
// pasted image (Ctrl+V), a dropped file, or an upload.
// Uploaded/pasted images are shrunk and stored as a
// data URL so they fit in localStorage.
// --------------------------------------------------
addBtn.addEventListener("click", () => showWarbondForm());

const COVER_MAX_WIDTH = 1024;

// Small helper: section label + field, appended to parent
function addField(parent, label, field) {
    const l = document.createElement("div");
    l.className   = "warbond-modal-section-label";
    l.textContent = label;
    parent.append(l, field);
    return field;
}

function makeInput(type, value, placeholder) {
    const input = document.createElement("input");
    input.type        = type;
    input.className   = "form-input";
    input.value       = value ?? "";
    input.placeholder = placeholder || "";
    input.autocomplete = "off";
    return input;
}

// Resize an image file and return it as a JPEG data URL
function imageFileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const scale  = Math.min(1, COVER_MAX_WIDTH / img.naturalWidth);
            const canvas = document.createElement("canvas");
            canvas.width  = Math.round(img.naturalWidth  * scale);
            canvas.height = Math.round(img.naturalHeight * scale);
            canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(); };
        img.src = url;
    });
}

function showWarbondForm(existing = null) {
    document.querySelector(".status-menu[data-ctrl]")?.remove();

    const form = document.createElement("div");
    form.className = "warbond-modal-content";

    // — Text fields —
    const titleInput   = addField(form, "Title *",     makeInput("text", existing?.title, "eg. Ironclad Democracy"));
    const shortInput   = addField(form, "Short Title", makeInput("text", existing?.short, "Optional, eg. ODST"));
    titleInput.maxLength = 80;
    shortInput.maxLength = 20;

    // — Type (button row, like the status picker) —
    let typeValue = existing?.type || "Premium";
    const typeRow = document.createElement("div");
    typeRow.className = "warbond-modal-status-row";
    WARBOND_TYPES.forEach(t => {
        const btn = document.createElement("button");
        btn.textContent = t;
        btn.className   = `status-option${t === typeValue ? " active" : ""}`;
        btn.addEventListener("click", () => {
            typeValue = t;
            typeRow.querySelectorAll(".status-option").forEach(b => b.classList.toggle("active", b === btn));
        });
        typeRow.appendChild(btn);
    });
    addField(form, "Type *", typeRow);

    // Dates are stored as YYYY/MM/DD to match warbonds.json; date inputs use YYYY-MM-DD
    const now   = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const releaseInput = addField(form, "Release Date *",
        makeInput("date", existing ? existing.release.replace(/\//g, "-") : today));

    const medalsInput = addField(form, "Total Medal Cost",
        makeInput("number", existing?.["medals-aiu"], "Optional, medals to unlock everything"));
    medalsInput.min = "0";

    const aliasInput = addField(form, "Search Aliases",
        makeInput("text", (existing?.aliases || []).join(", "), "Optional, comma separated"));

    // — Cover image —
    let coverValue = existing?.cover || "";

    const coverBox = document.createElement("div");
    coverBox.className = "cover-drop";
    coverBox.tabIndex  = 0;

    const coverUrl = makeInput("url", coverValue.startsWith("data:") ? "" : coverValue, "Paste an image link");

    const fileInput = document.createElement("input");
    fileInput.type   = "file";
    fileInput.accept = "image/*";
    fileInput.hidden = true;

    const clearBtn = document.createElement("button");
    clearBtn.className   = "status-option";
    clearBtn.textContent = "Remove Image";

    function updatePreview() {
        coverBox.innerHTML = "";
        clearBtn.hidden = !coverValue;
        if (!coverValue) {
            coverBox.textContent = "Optional // Click to upload, drop, or paste an image (Ctrl+V)";
            return;
        }
        const img = document.createElement("img");
        img.src = coverValue;
        img.alt = "Cover preview";
        img.addEventListener("error", () => { coverBox.textContent = "Image could not be loaded"; }, { once: true });
        coverBox.appendChild(img);
    }

    async function useImageFile(file) {
        if (!file || !file.type.startsWith("image/")) return;
        try {
            coverValue = await imageFileToDataUrl(file);
            coverUrl.value = "";
            updatePreview();
        } catch {
            coverBox.textContent = "Image could not be read";
        }
    }

    coverUrl.addEventListener("input", () => {
        coverValue = coverUrl.value.trim();
        updatePreview();
    });
    coverBox.addEventListener("click", () => fileInput.click());
    coverBox.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
    fileInput.addEventListener("change", () => { useImageFile(fileInput.files[0]); fileInput.value = ""; });
    coverBox.addEventListener("dragover",  e => { e.preventDefault(); coverBox.classList.add("dragging"); });
    coverBox.addEventListener("dragleave", () => coverBox.classList.remove("dragging"));
    coverBox.addEventListener("drop", e => {
        e.preventDefault();
        coverBox.classList.remove("dragging");
        useImageFile(e.dataTransfer.files[0]);
    });
    clearBtn.addEventListener("click", () => {
        coverValue = "";
        coverUrl.value = "";
        updatePreview();
    });

    // Paste an image anywhere while the form is open. Text pastes
    // into inputs behave normally. Listener removes itself once
    // the form is gone, like the "/" search shortcut.
    document.addEventListener("paste", function onPaste(e) {
        if (!document.body.contains(form)) {
            document.removeEventListener("paste", onPaste);
            return;
        }
        const file = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith("image/"));
        if (file) {
            e.preventDefault();
            useImageFile(file);
        }
    });

    addField(form, "Cover Image", coverBox);
    const coverControls = document.createElement("div");
    coverControls.className = "cover-controls";
    coverControls.append(coverUrl, clearBtn, fileInput);
    form.appendChild(coverControls);
    updatePreview();

    // — Error + save —
    const error = document.createElement("p");
    error.className = "form-error";

    const saveBtn = document.createElement("button");
    saveBtn.className   = "modal-close";
    saveBtn.textContent = existing ? "Save Changes" : "Add Warbond";

    form.append(error, saveBtn);

    saveBtn.addEventListener("click", () => {
        const title  = titleInput.value.trim();
        const medals = medalsInput.value.trim();

        const fail = msg => { error.textContent = msg; };

        if (!title) return fail("Title is required.");
        const taken = warbonds.some(w =>
            w.title.toLowerCase() === title.toLowerCase() && w.title !== existing?.title);
        if (taken) return fail("A Warbond with that title already exists.");
        if (!releaseInput.value) return fail("Release date is required.");
        if (medals && !/^\d+$/.test(medals)) return fail("Medal cost must be a whole number.");
        if (coverValue && !/^(https?:|data:image\/)/i.test(coverValue)) {
            return fail("Image link must start with http:// or https://");
        }

        const aliases = aliasInput.value.split(",").map(a => a.trim().toLowerCase()).filter(Boolean);
        const item = {
            title,
            ...(shortInput.value.trim() && { short: shortInput.value.trim() }),
            type:    typeValue,
            release: releaseInput.value.replace(/-/g, "/"),
            ...(aliases.length && { aliases }),
            ...(coverValue && { cover: coverValue }),
            ...(medals && { "medals-aiu": parseInt(medals, 10) }),
        };

        const list = getCustomWarbonds();
        const index = existing ? list.findIndex(w => w.title === existing.title) : -1;
        if (index >= 0) list[index] = item;
        else            list.push(item);

        try {
            saveCustomWarbonds(list);
        } catch {
            return fail("Not enough storage for this image. Try a smaller image or an image link instead.");
        }

        // Progress is keyed by title, so carry it over on rename
        // and keep medals spent within the (possibly new) total.
        if (existing) moveProgress(existing.title, title, item["medals-aiu"]);

        overlay.remove();
        reloadWarbonds();
    });

    const overlay = window.showModal({
        tag:        existing ? `Edit // ${existing.title}` : "New Warbond",
        content:    form,
        closeLabel: "Cancel",
    });
    titleInput.focus();
}

function moveProgress(oldTitle, newTitle, medalsTotal) {
    if (oldTitle !== newTitle) {
        if (liberationStatus[oldTitle]) liberationStatus[newTitle] = liberationStatus[oldTitle];
        if (medalsSpent[oldTitle])      medalsSpent[newTitle]      = medalsSpent[oldTitle];
        delete liberationStatus[oldTitle];
        delete medalsSpent[oldTitle];
    }
    if (medalsTotal == null) delete medalsSpent[newTitle];
    else if (medalsSpent[newTitle] > medalsTotal) medalsSpent[newTitle] = medalsTotal;

    localStorage.setItem("liberationStatus", JSON.stringify(liberationStatus));
    localStorage.setItem("medalsSpent",      JSON.stringify(medalsSpent));
}

function confirmDeleteCustom(item) {
    window.showConfirm({
        tag:          "Custom Warbond",
        message:      `Delete "${item.title}" and its progress? This cannot be undone.`,
        confirmLabel: "Delete",
        onConfirm:    () => {
            saveCustomWarbonds(getCustomWarbonds().filter(w => w.title !== item.title));
            delete liberationStatus[item.title];
            delete medalsSpent[item.title];
            localStorage.setItem("liberationStatus", JSON.stringify(liberationStatus));
            localStorage.setItem("medalsSpent",      JSON.stringify(medalsSpent));
            reloadWarbonds();
        },
    });
}

// --------------------------------------------------
// RENDER
// --------------------------------------------------
function render() {
    grid.innerHTML = "";
    let filtered = [...warbonds];

    if (typeActive.size > 0) {
        filtered = filtered.filter(w => typeActive.has(w.type.toLowerCase()));
    }

    if (libActive.size > 0) {
        filtered = filtered.filter(w => {
            const s = liberationStatus[w.title] || "unliberated";
            return libActive.has(s);
        });
    }

    const query = searchInput.value.trim().toLowerCase();
    if (query) {
        filtered = filtered.filter(w =>
            w.title.toLowerCase().includes(query) ||
            (w.aliases || []).some(a => a.toLowerCase().includes(query))
        );
    }

    // Sort
    const lastDash   = sortValue.lastIndexOf("-");
    const field      = sortValue.slice(0, lastDash);
    const direction  = sortValue.slice(lastDash + 1);

    filtered.sort((a, b) => {
        if (field === "medals") {
            // Items without medals-aiu always sort to the end
            const aiu = a["medals-aiu"];
            const biu = b["medals-aiu"];
            if (aiu == null && biu == null) return 0;
            if (aiu == null) return 1;
            if (biu == null) return -1;
            const aR = aiu - (medalsSpent[a.title] || 0);
            const bR = biu - (medalsSpent[b.title] || 0);
            return direction === "asc" ? aR - bR : bR - aR;
        }

        const result = field === "release"
            ? new Date(a[field]) - new Date(b[field])
            : a[field].toLowerCase().localeCompare(b[field].toLowerCase());
        return direction === "asc" ? result : -result;
    });

    if (filtered.length === 0) {
        const msg = document.createElement("div");
        msg.className = "no-results";
        msg.textContent = query === atob("MTc3NzExOTI1OA==")
            ? atob("b2ggeW91IHN3ZWV0IHN1bW1lciBjaGlsZA==")
            : "Signal Lost..."
        grid.appendChild(msg);
    } else {
        const fragment = document.createDocumentFragment();
        filtered.forEach(item => fragment.appendChild(createCard(item)));
        grid.appendChild(fragment);
    }

    updatePercentage();
}

// --------------------------------------------------
// PERCENTAGE BAR
// --------------------------------------------------
function updatePercentage() {
    const total           = warbonds.length;
    const liberatedCount  = Object.values(liberationStatus).filter(s => s === "liberated").length;
    const liberatingCount = Object.values(liberationStatus).filter(s => s === "liberating").length;
    const pct             = total === 0 ? 0 : Math.round((liberatedCount / total) * 100);

    percentage.textContent =
        `${pct}% Liberated // ${liberatedCount} of ${total} Warbonds` +
        (liberatingCount > 0 ? ` // ${liberatingCount} Active ${liberatingCount === 1 ? "Front" : "Fronts"}` : "");

    document.title = `${pct}% // Warbond Tracker`;
}

// --------------------------------------------------
// CARD SIZE
// --------------------------------------------------
function applyCardSize(size) {
    grid.classList.remove("grid-small", "grid-medium", "grid-large");
    grid.classList.add(`grid-${size}`);
}

// --------------------------------------------------
// CARD SIZE
// --------------------------------------------------
function applyView(view) {
    grid.classList.toggle("grid-list", view === "list");
}

// --------------------------------------------------
// SHOW TITLE
// --------------------------------------------------
toggleTitle.checked = localStorage.getItem("showTitle") === "true";

toggleTitle.addEventListener("change", () => {
    localStorage.setItem("showTitle", toggleTitle.checked);
    document.querySelectorAll(".title").forEach(t =>
        t.classList.toggle("hidden", !toggleTitle.checked)
    );
});

// --------------------------------------------------
// SHOW MEDALS
// --------------------------------------------------
toggleMedals.checked = localStorage.getItem("showMedals") === "true";

toggleMedals.addEventListener("change", () => {
    localStorage.setItem("showMedals", String(toggleMedals.checked));
    document.querySelectorAll(".medal-badge").forEach(b =>
        b.classList.toggle("hidden", !toggleMedals.checked)
    );
});

// --------------------------------------------------
// SEARCH
// --------------------------------------------------
let searchDebounce;
searchInput.addEventListener("input", () => {
    searchClear.classList.toggle("visible", searchInput.value.length > 0);
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(render, 150);
});

searchClear.addEventListener("click", e => {
    e.stopPropagation();
    searchInput.value = "";
    searchClear.classList.remove("visible");
    searchInput.focus();
    render();
});

// --------------------------------------------------
// KEYBOARD SHORTCUT — / to focus search
// --------------------------------------------------
document.addEventListener("keydown", function focusSearch(e) {
    if (e.key !== "/") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!document.getElementById("search")) {
        document.removeEventListener("keydown", focusSearch);
        return;
    }
    const active = document.activeElement;
    if (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT") return;
    e.preventDefault();
    searchInput.focus();
});

})();