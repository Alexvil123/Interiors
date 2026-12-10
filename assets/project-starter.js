/* Native radio buttons support pointer, touch and keyboard selection. */
(() => {
 function upgradeStarter() {
  const band = document.querySelector(".gx-cta");
  const panel = band?.querySelector(".gx-cta-inner");
  if (!panel) return false;
  if (band.classList.contains("gx-project-starter")) return true;

  const rooms = [
    {id:"full-home",label:"Full Home",scope:"Full Home Interiors",button:"Plan my home",description:"Living, kitchen, bedrooms and storage, brought together in one considered plan."},
    {id:"living-room",label:"Living Room",scope:"Living Room Interiors",button:"Plan my living room",description:"TV walls, seating, display shelves and lighting, designed around everyday living."},
    {id:"kitchen",label:"Kitchen",scope:"Modular Kitchen",button:"Plan my kitchen",description:"Cabinetry, worktops and lighting, planned around the way you cook."},
    {id:"bedroom",label:"Bedroom",scope:"Bedroom Interiors",button:"Plan my bedroom",description:"Headboards, bedside details and fitted storage for a room that feels restful."},
    {id:"wardrobes",label:"Wardrobes",scope:"Wardrobes & Storage",button:"Plan my storage",description:"Hanging space, drawers and dressing details, arranged around what you own."}
  ];

  const title = panel.querySelector(".gx-cta-title");
  const kicker = panel.querySelector(".gx-cta-kicker");
  const actions = panel.querySelector(".gx-cta-actions");
  const primary = actions?.querySelector(".gx-cta-main");
  if (!title || !kicker || !actions || !primary) return false;
  band.classList.add("gx-project-starter");
  band.id = "project-starter";

  const subtitle = document.createElement("p");
  subtitle.className = "gx-project-subtitle";
  subtitle.textContent = "Choose a space to begin your project brief.";
  panel.querySelector(".gx-cta-text")?.replaceWith(subtitle);

  const choices = document.createElement("fieldset");
  choices.className = "gx-project-choices";
  const legend = document.createElement("legend");
  legend.textContent = "Choose a space for your project";
  choices.append(legend);

  const description = document.createElement("p");
  description.className = "gx-project-description";
  description.id = "gx-project-description";
  description.setAttribute("role","status");
  description.setAttribute("aria-live","polite");
  description.setAttribute("aria-atomic","true");

  const update = room => {
    description.textContent = room.description;
    const query = new URLSearchParams({scope:room.scope});
    primary.href = "/contact/?" + query.toString() + "#brief";
    primary.replaceChildren(document.createTextNode(room.button + " "));
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden","true");
    arrow.textContent = "↗";
    primary.append(arrow);
  };

  for (const room of rooms) {
    const label = document.createElement("label");
    label.className = "gx-project-choice";
    const input = document.createElement("input");
    input.type = "radio";
    input.className = "gx-choice-input";
    input.name = "gx-project-room";
    input.value = room.id;
    input.checked = room.id === "kitchen";
    input.setAttribute("aria-describedby","gx-project-description");
    const card = document.createElement("span");
    card.className = "gx-project-card";
    const image = document.createElement("img");
    image.src = "/assets/images/starter-" + room.id + ".jpg";
    image.alt = "";
    image.width = 768;
    image.height = 576;
    image.loading = "lazy";
    image.decoding = "async";
    const name = document.createElement("span");
    name.className = "gx-project-label font-serif";
    name.textContent = room.label;
    const check = document.createElement("span");
    check.className = "gx-project-check";
    check.setAttribute("aria-hidden","true");
    check.textContent = "✓";
    card.append(image,name,check);
    label.append(input,card);
    choices.append(label);
    input.addEventListener("change", () => {
      if (input.checked) update(room);
    });
  }

  panel.insertBefore(choices,actions);
  panel.insertBefore(description,actions);
  update(rooms.find(room => room.id === "kitchen"));

  // Keep the existing downstream pinned scenes aligned after the panel grows.
  let frame = 0;
  const refresh = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => dispatchEvent(new Event("resize")));
  };
  new ResizeObserver(refresh).observe(panel);
  refresh();
  if (location.hash === "#project-starter") {
    requestAnimationFrame(() => {
      const offset = -(document.querySelector(".galaxy-nav")?.getBoundingClientRect().height || 80) - 18;
      if (window.__gxLenis) window.__gxLenis.scrollTo(band,{immediate:true,force:true,offset});
      else band.scrollIntoView({block:"start",behavior:"instant"});
    });
  }
  return true;
 }
 if (upgradeStarter()) return;
 const observer = new MutationObserver(() => {
   if (upgradeStarter()) observer.disconnect();
 });
 observer.observe(document.body,{childList:true,subtree:true});
})();
