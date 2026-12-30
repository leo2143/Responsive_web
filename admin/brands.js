// Panel con todas las marcas: /admin
import { api } from "/admin/api.js";
import { slugify } from "/slug.js";

const $ = (id) => document.getElementById(id);

const dateFormat = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// onExpired: qué hacer si venció la sesión
let onExpired;

export async function showBrands(expired) {
  onExpired = expired;
  const { brands, canImport } = await api("/api/admin/brands");
  $("brands").hidden = false;
  $("brand-list").replaceChildren(...brands.map(renderBrand));
  $("brands-empty").hidden = brands.length > 0;
  $("import").hidden = !canImport;
}

function report(err, element) {
  if (err.status === 401) onExpired(err.message);
  else element.textContent = err.message;
}

function describe({ active, published, savedAt }) {
  if (!active) return "En pausa: nadie puede verla";
  if (!published) return "Sin publicar: guardá su contenido para que se vea";
  return `Publicada. Último cambio: ${dateFormat.format(savedAt)}`;
}

function renderBrand(brand) {
  const item = $("brand-template").content.firstElementChild.cloneNode(true);
  const find = (selector) => item.querySelector(selector);
  const url = `/${brand.slug}`;

  find("h2").textContent = brand.name;
  find(".brand-url").textContent = location.host + url;
  find(".brand-state").textContent = describe(brand);
  find(".brand-edit").href = `/admin/marcas/${brand.slug}`;
  find(".brand-edit").setAttribute("aria-label", `Editar ${brand.name}`);
  find(".brand-view").href = url;
  find(".brand-view").hidden = !(brand.active && brand.published);
  find("summary").setAttribute("aria-label", `Ajustes de ${brand.name}`);
  find("[name=slug]").value = brand.slug;
  find("[name=domains]").value = brand.domains.join(", ");
  find("[name=active]").checked = brand.active;

  find("form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const slug = form.slug.value.trim();
    if (slug !== brand.slug && brand.published && !confirm(`El link /${brand.slug} va a dejar de funcionar. ¿Cambiarlo?`)) return;
    const button = form.querySelector(".primary");
    button.disabled = true;
    find(".error").textContent = "";
    try {
      const { brand: updated } = await api(`/api/admin/brands?slug=${brand.slug}`, "PATCH", {
        slug,
        domains: form.domains.value.split(/[\s,]+/).filter(Boolean),
        active: form.active.checked,
      });
      item.replaceWith(renderBrand(updated));
    } catch (err) {
      report(err, find(".error"));
    } finally {
      button.disabled = false;
    }
  });
  return item;
}

const form = $("new-brand");
let slugEdited = false;

// El link se arma solo con el nombre, hasta que la persona lo cambie
form.elements.name.addEventListener("input", () => {
  if (!slugEdited) form.elements.slug.value = slugify(form.elements.name.value);
});
form.elements.slug.addEventListener("input", () => {
  slugEdited = form.elements.slug.value !== "";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector(".primary");
  button.disabled = true;
  $("new-brand-error").textContent = "";
  try {
    const { slug } = await api("/api/admin/brands", "POST", {
      name: form.elements.name.value,
      slug: form.elements.slug.value.trim(),
    });
    location.assign(`/admin/marcas/${slug}`);
  } catch (err) {
    report(err, $("new-brand-error"));
    button.disabled = false;
  }
});

$("import-button").addEventListener("click", async ({ currentTarget }) => {
  currentTarget.disabled = true;
  $("import-error").textContent = "";
  try {
    await api("/api/admin/brands", "POST", { import: true });
    await showBrands(onExpired);
  } catch (err) {
    report(err, $("import-error"));
  } finally {
    currentTarget.disabled = false;
  }
});
