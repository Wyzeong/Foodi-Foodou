import { icon } from "../icons.js";
import { getAllRecipes, RECIPE_CATEGORIES } from "../db.js";
import { escapeHTML } from "../ui.js";

// Sélection "À la une" : stable pendant la journée (même tirage jusqu'à demain),
// avec une préférence pour les recettes qui ont une photo.
function dailyPick(recipes, count) {
  const today = new Date();
  const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  const rand = (i) => {
    const x = Math.sin(seed * 9301 + i * 49297) * 233280;
    return x - Math.floor(x);
  };
  const shuffle = (arr) => arr.map((r, i) => [rand(i + 1), r]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const withPhoto = shuffle(recipes.filter((r) => r.image));
  const without = shuffle(recipes.filter((r) => !r.image));
  return withPhoto.concat(without).slice(0, count);
}

function categoryLabel(key) {
  const c = RECIPE_CATEGORIES.find((x) => x.key === key);
  return c ? c.label : "";
}

export async function renderHome(main, { navigate }) {
  const recipes = await getAllRecipes();
  const picks = dailyPick(recipes, 6);

  main.innerHTML = `
    <div class="home-hero">
      <span class="doodle-herb">${icon("herb")}</span>
      <h1>Foodi-Foodou</h1>
      <span class="stamp">le carnet de recettes de la famille</span>
      <div class="rule">${icon("carrot")}</div>
    </div>

    <form class="home-search" id="home-search" role="search">
      ${icon("search")}
      <input type="search" id="home-search-input" placeholder="Une recette, un ingrédient, une étiquette…" autocomplete="off" enterkeyhint="search" />
    </form>

    <div class="section-heading"><h2>Les rayons</h2><span class="hand">par où commencer ?</span></div>
    <div class="home-cats">
      ${RECIPE_CATEGORIES.map((c) => `<button class="home-cat" data-cat="${c.key}">${escapeHTML(c.label)}</button>`).join("")}
    </div>

    ${
      picks.length
        ? `<div class="section-heading"><h2>À la une</h2><span class="hand">du jour</span></div>
           <div class="feature-row">
             ${picks
               .map(
                 (r) => `
               <button class="feature-card" data-id="${r.id}">
                 <span class="photo">${r.image ? `<img src="${r.image}" alt="" loading="lazy">` : icon("herb")}</span>
                 <span class="info">
                   <h3>${escapeHTML(r.title)}</h3>
                   <span class="meta">${escapeHTML(categoryLabel(r.category))}${(r.tags || []).length ? " · " + (r.tags || []).slice(0, 2).map((t) => "#" + escapeHTML(t)).join(" ") : ""}</span>
                 </span>
               </button>`
               )
               .join("")}
           </div>`
        : ""
    }

    <div class="section-heading"><h2>Mon carnet</h2><span class="hand">tout est là</span></div>
    <div class="tile-grid">
      <button class="tile" data-go="week">
        <span class="tile-icon">${icon("calendar")}</span>
        <span class="tile-text">
          <h2>Menu de la semaine</h2>
          <p>Organiser les repas jour par jour</p>
        </span>
      </button>
      <button class="tile" data-go="recipes">
        <span class="tile-icon">${icon("book")}</span>
        <span class="tile-text">
          <h2>Trouver une recette</h2>
          <p>La bibliothèque, par rayon ou par étiquette</p>
        </span>
      </button>
      <button class="tile" data-go="settings">
        <span class="tile-icon">${icon("settings")}</span>
        <span class="tile-text">
          <h2>Paramètres</h2>
          <p>Sauvegarde, étiquettes, version</p>
        </span>
      </button>
    </div>
  `;

  main.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.dataset.go));
  });
  main.querySelectorAll(".home-cat").forEach((btn) => {
    btn.addEventListener("click", () => navigate("recipes", { cat: btn.dataset.cat }));
  });
  main.querySelectorAll(".feature-card").forEach((btn) => {
    btn.addEventListener("click", () => navigate("recipe-detail", { id: btn.dataset.id }));
  });
  main.querySelector("#home-search").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = main.querySelector("#home-search-input").value.trim();
    navigate("recipes", q ? { q } : {});
  });
}
