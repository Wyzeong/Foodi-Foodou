import { icon } from "../icons.js";
import { getAllRecipes, getAllSearchTags, RECIPE_CATEGORIES } from "../db.js";
import { escapeHTML } from "../ui.js";

function byTitleAlpha(a, b) {
  return a.title.localeCompare(b.title, "fr");
}

function cardHTML(r) {
  const cat = RECIPE_CATEGORIES.find((c) => c.key === r.category);
  const tags = (r.tags || []).slice(0, 2).map((t) => "#" + escapeHTML(t)).join(" ");
  return `
    <button class="recipe-card" data-id="${r.id}">
      <span class="thumb">${r.image ? `<img src="${r.image}" alt="" loading="lazy">` : icon("herb")}</span>
      <span class="info">
        <h3>${escapeHTML(r.title)}</h3>
        <span class="meta">${escapeHTML(cat ? cat.label : "")}${tags ? " · " + tags : ""}</span>
      </span>
    </button>`;
}

export async function renderRecipes(main, { navigate, params = {} }) {
  const [allRecipes, searchTags] = await Promise.all([getAllRecipes(), getAllSearchTags()]);

  // Rayons : les catégories connues + "Autres" pour d'anciennes données sans catégorie.
  const known = new Set(RECIPE_CATEGORIES.map((c) => c.key));
  const sections = RECIPE_CATEGORIES.map((c) => ({ key: c.key, label: c.label }));
  if (allRecipes.some((r) => !known.has(r.category))) sections.push({ key: "autre", label: "Autres" });
  const sectionOf = (r) => (known.has(r.category) ? r.category : "autre");

  let activeCategory = sections.some((s) => s.key === params.cat) ? params.cat : ""; // "" = tout
  let query = params.q || "";
  let activeTag = null;

  main.innerHTML = `
    <div class="home-search recipes-search">
      ${icon("search")}
      <input type="search" id="search-input" placeholder="Nom, ingrédient, étiquette…" value="${escapeHTML(query)}" autocomplete="off" />
    </div>

    <div class="chip-row" id="category-tabs">
      <button class="chip ${activeCategory ? "" : "active"}" data-cat="">Tout</button>
      ${sections.map((s) => `<button class="chip ${s.key === activeCategory ? "active" : ""}" data-cat="${s.key}">${s.label}</button>`).join("")}
    </div>

    ${
      searchTags.length
        ? `<div class="tag-filter">
             <span class="hand">étiquettes</span>
             <div class="chip-row chip-row-tags" id="tag-filter-row">
               <button class="chip chip-tag active" data-tag="">Toutes</button>
               ${searchTags.map((t) => `<button class="chip chip-tag" data-tag="${escapeHTML(t.toLowerCase())}">#${escapeHTML(t)}</button>`).join("")}
             </div>
           </div>`
        : ""
    }

    <div id="recipes-container"></div>
  `;

  const container = main.querySelector("#recipes-container");
  const categoryTabs = main.querySelector("#category-tabs");
  const searchInput = main.querySelector("#search-input");
  const tagFilterRow = main.querySelector("#tag-filter-row");

  function matches(r) {
    if (activeTag) {
      const hasTag = (r.tags || []).some((t) => String(t).toLowerCase() === activeTag);
      const hasIng = (r.ingredients || []).some((i) => String(i.name).toLowerCase() === activeTag);
      if (!hasTag && !hasIng) return false;
    }
    const q = query.trim().toLowerCase();
    if (q) {
      const inTitle = r.title.toLowerCase().includes(q);
      const inTags = (r.tags || []).some((t) => String(t).toLowerCase().includes(q));
      const inIng = (r.ingredients || []).some((i) => i.name && i.name.toLowerCase().includes(q));
      if (!inTitle && !inTags && !inIng) return false;
    }
    return true;
  }

  function draw() {
    const filtered = allRecipes.filter(matches).sort(byTitleAlpha);
    let html = "";
    if (!filtered.length) {
      html = `<div class="empty-state">${icon("herb")}<p>${
        allRecipes.length ? "Aucune recette ne correspond à ta recherche." : "Ton carnet est vide — touche le + pour écrire ta première recette."
      }</p></div>`;
    } else if (activeCategory) {
      html = `<div class="recipe-grid">${filtered.filter((r) => sectionOf(r) === activeCategory).map(cardHTML).join("")}</div>`;
      if (!filtered.some((r) => sectionOf(r) === activeCategory)) {
        html = `<div class="empty-state">${icon("herb")}<p>Aucune recette dans ce rayon pour l'instant.</p></div>`;
      }
    } else {
      // Vue "Tout" : un chapitre par rayon, façon table des matières d'un livre de cuisine.
      for (const s of sections) {
        const list = filtered.filter((r) => sectionOf(r) === s.key);
        if (!list.length) continue;
        html += `
          <div class="chapter-heading"><h2>${s.label}</h2><span class="hand">${list.length} recette${list.length > 1 ? "s" : ""}</span></div>
          <div class="recipe-grid">${list.map(cardHTML).join("")}</div>`;
      }
    }
    container.innerHTML = html;
    container.querySelectorAll("[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => navigate("recipe-detail", { id: btn.dataset.id }));
    });
  }

  categoryTabs.querySelectorAll("[data-cat]").forEach((chip) => {
    chip.addEventListener("click", () => {
      activeCategory = chip.dataset.cat || "";
      categoryTabs.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      draw();
    });
  });

  searchInput.addEventListener("input", (e) => {
    query = e.target.value;
    draw();
  });

  if (tagFilterRow) {
    tagFilterRow.querySelectorAll("[data-tag]").forEach((chip) => {
      chip.addEventListener("click", () => {
        activeTag = chip.dataset.tag || null;
        tagFilterRow.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        draw();
      });
    });
  }

  draw();

  const fab = document.createElement("button");
  fab.className = "fab";
  fab.innerHTML = icon("plus");
  fab.setAttribute("aria-label", "Nouvelle recette");
  fab.addEventListener("click", () => navigate("recipe-edit", { id: null }));
  main.appendChild(fab);
}
